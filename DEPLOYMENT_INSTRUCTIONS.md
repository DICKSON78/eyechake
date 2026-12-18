# EyeChake Deployment Instructions (Namecheap, no Docker)

The application **and** its MySQL database both live on Namecheap. Contabo is no longer
part of the runtime: `DB_HOST=127.0.0.1` on the Namecheap account. Nothing in this project
requires Docker.

## Prepared migration files (already in this repo)

| File | Purpose |
| --- | --- |
| `sikaf_contabo_live_2026-11-29.sql.gz` | Fresh dump pulled from the live Contabo database (77 tables, 19 users, 10,675 patients, 19,032 consultations) to import into Namecheap MySQL |
| `public/build/` | Production React/Vite assets, already built |
| `.env.production` | Production template pointing at local Namecheap MySQL |
| `.env.server` | Same, for VPS-style installs |

The build was created with `npm run build`; `public/hot` was removed so Laravel serves
`public/build/manifest.json` instead of the Vite dev server.

## Requirements on Namecheap

- PHP 8.0.2+ (8.1/8.2 recommended) with `pdo_mysql`, `mbstring`, `xml`, `curl`, `zip`, `gd`
- Composer (or upload a locally built `vendor/` directory)
- MySQL 5.7+ / MariaDB on the same hosting account
- SSH access is strongly recommended (needed for `php artisan` commands)
- Document root must be the Laravel `public/` directory

## Option A — Namecheap shared hosting (cPanel)

### 1. Create the database

In cPanel → **MySQL Databases**:

1. Create a database (cPanel prefixes the name, e.g. `namecheap_sikaf`).
2. Create a user with a strong password.
3. Add the user to the database with **ALL PRIVILEGES**.
4. Write down the full prefixed database name, user and password.

### 2. Import the data

Upload `sikaf_contabo_live_2026-11-29.sql.gz` and import it with **phpMyAdmin**
(select the new database → Import), or via SSH:

```bash
gunzip -c sikaf_contabo_live_2026-11-29.sql.gz | mysql -u <db_user> -p <db_name>
```

The dump contains no `CREATE DATABASE`/`USE` statements, so it imports into any name.

### 3. Upload the application

Preferred: upload the whole project to a folder outside `public_html`, e.g. `~/eyechake`,
then change the domain's document root to `~/eyechake/public` (cPanel → Domains →
Document Root, if available).

If the document root cannot be changed:

1. Upload the project to `~/eyechake`.
2. Copy the contents of `~/eyechake/public/` into `~/public_html/`.
3. Edit `~/public_html/index.php` so the two paths point at the uploaded project:

```php
require __DIR__.'/../eyechake/vendor/autoload.php';
$app = require_once __DIR__.'/../eyechake/bootstrap/app.php';
```

4. Copy `~/eyechake/public/.htaccess` to `~/public_html/.htaccess` (keep it!).

### 4. Configure the environment

```bash
cd ~/eyechake
cp .env.production .env
```

Edit `.env` and set:

```dotenv
APP_ENV=production
APP_URL=https://sikafeyecare.com
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=<full prefixed database name>
DB_USERNAME=<full prefixed user name>
DB_PASSWORD=<strong password>
```

Shared hosting usually cannot run long-lived queue workers. If you cannot run a worker,
set `QUEUE_CONNECTION=sync` in `.env` so mail/background jobs are processed inline.
The scheduler can still run through cPanel cron (see below).

### 5. Install dependencies and finalize

With SSH + Composer:

```bash
cd ~/eyechake
composer install --no-dev --optimize-autoloader
chmod -R 775 storage bootstrap/cache
php artisan migrate --force
php artisan storage:link
php artisan optimize
```

Without Composer: run `composer install --no-dev --optimize-autoloader` locally, upload
the resulting `vendor/` folder, then run the `php artisan` commands over SSH. If SSH is
unavailable, ask Namecheap support how to run one-off PHP scripts; do **not** run seeders.

> Never run `db:seed` on this database — seeders overwrite users and privileges.

### 6. DNS and SSL

In Namecheap → Domain List → **Manage DNS**, point the `@` and `www` A records to the IP
given by Namecheap for your hosting package. Remove the old `62.171.159.62` record.
Enable the free SSL certificate (AutoSSL / Let's Encrypt) and force HTTPS.

## Option B — Namecheap VPS / Cloud

Use the same dump and `.env.server` (again: `DB_HOST=127.0.0.1`), then follow
`NAMECHEAP_SETUP.md`. In short:

```bash
sudo apt update
sudo apt install -y php8.3-fpm php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl php8.3-zip \
    mysql-server nginx composer git supervisor
git clone https://github.com/GhostWire619/eyechake.git /var/www/eyechake
cd /var/www/eyechake
composer install --no-dev --optimize-autoloader
npm ci --legacy-peer-deps && npm run build
cp .env.server .env          # edit DB_* and APP_URL
gunzip -c sikaf_contabo_live_2026-11-29.sql.gz | mysql -u <user> -p <db>
php artisan migrate --force
php artisan storage:link
php artisan optimize
sudo chown -R www-data:www-data storage bootstrap/cache
sudo systemctl reload nginx
```

The example Nginx config is in `nginx.conf`; its document root is `/var/www/eyechake/public`.
`./deploy.sh` automates later updates on a VPS (it never runs seeders).

## Background services

VPS: queue worker and scheduler examples are in `NAMECHEAP_SETUP.md` (Supervisor + cron).

Shared hosting: add one cPanel cron entry:

```
* * * * * cd /home/<cpanel-user>/eyechake && /usr/bin/php artisan schedule:run >> /dev/null 2>&1
```

Long-running `queue:work` processes are normally blocked on shared hosting; use
`QUEUE_CONNECTION=sync` there.

## Verify after migration

```bash
curl https://sikafeyecare.com/api/health
# expect: {"status":"healthy","database":"connected",...}
```

Checklist:

- [ ] `/api/health` reports `database: connected`
- [ ] `/login` loads and `tech` / `tech` works (change this password immediately after go-live)
- [ ] Dashboards/reports show data
- [ ] File uploads and PDF generation work
- [ ] DNS A records point to Namecheap, old Contabo record removed
- [ ] SSL active and HTTPS forced
- [ ] Backups configured (`./backup_sikaf.sh` uses the Namecheap DB credentials in `.env`)

## Rollback

Keep the Contabo server and the dump untouched until every checklist item passes. To roll
back DNS, point the A records back to the previous IP. No data is deleted from Contabo by
this repository.
