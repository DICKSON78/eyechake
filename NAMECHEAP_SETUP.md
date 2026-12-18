# EyeChake Namecheap VPS Setup (plain Laravel)

The application runs directly on a Namecheap VPS with PHP-FPM, local MySQL and Nginx.
Docker is not used, and the database is **not** on Contabo — `DB_HOST=127.0.0.1` on this
server. For shared/cPanel hosting, use `DEPLOYMENT_INSTRUCTIONS.md` instead.

## Server prerequisites

```bash
sudo apt update
sudo apt install -y php8.3-fpm php8.3-mysql php8.3-mbstring php8.3-xml php8.3-curl php8.3-zip \
    mysql-server nginx composer git supervisor
```

Adjust the PHP version to match the server (Laravel 9 needs PHP 8.0.2+). The web server's
document root must be `/var/www/eyechake/public` (see `nginx.conf`).

## First-time setup

```bash
sudo mkdir -p /var/www
cd /var/www
sudo git clone https://github.com/GhostWire619/eyechake.git eyechake
cd eyechake

sudo composer install --no-dev --optimize-autoloader
sudo npm ci --legacy-peer-deps && sudo npm run build

sudo cp .env.server .env
sudo php artisan key:generate
# Edit .env: APP_URL=https://sikafeyecare.com, DB_HOST=127.0.0.1,
#           DB_DATABASE, DB_USERNAME, DB_PASSWORD for the local Namecheap MySQL
```

Create the database and user locally:

```sql
CREATE DATABASE sikaf CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sikaf_user'@'localhost' IDENTIFIED BY 'use-a-strong-password';
GRANT ALL PRIVILEGES ON sikaf.* TO 'sikaf_user'@'localhost';
FLUSH PRIVILEGES;
```

Import the migration dump, then finalize:

```bash
sudo gunzip -c sikaf_contabo_live_2026-11-29.sql.gz | sudo mysql -u <user> -p <db>
sudo php artisan migrate --force
sudo php artisan storage:link
sudo php artisan optimize

sudo chown -R www-data:www-data storage bootstrap/cache
sudo chmod -R 775 storage bootstrap/cache
sudo systemctl reload nginx
```

> Never run seeders on this database — they overwrite users and privileges.

## Updates

```bash
cd /var/www/eyechake
git pull origin master
composer install --no-dev --optimize-autoloader
npm ci --legacy-peer-deps && npm run build
php artisan migrate --force
php artisan optimize:clear && php artisan optimize
php artisan queue:restart
```

`./deploy.sh` performs the same steps with a timestamped backup of the current release.
On shared hosting there is no `sudo`/systemd; use the upload steps in
`DEPLOYMENT_INSTRUCTIONS.md` instead.

## Daily operations

```bash
# Health and logs
curl https://sikafeyecare.com/api/health
tail -f storage/logs/laravel.log
sudo tail -f /var/log/nginx/error.log

# Queue / scheduler
sudo supervisorctl status
sudo supervisorctl restart eyechake-queue:*
sudo systemctl status cron

# Database backup (uses .env credentials; DB now lives on this server)
./backup_sikaf.sh
```

Supervisor and cron configuration examples are in `DEPLOYMENT_INSTRUCTIONS.md`.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| 500 error | `storage/logs/laravel.log`, file permissions, `php artisan optimize:clear` |
| Database error | `DB_*` in `.env`, MySQL service status, database exists on this server |
| Stale frontend | `npm run build`, browser cache, `public/build/manifest.json`, `public/hot` must be absent |
| Notifications not live | `BROADCAST_DRIVER`, WebSocket process, firewall on port 6001 |
| Old data still showing | DNS still points to Contabo; update `@`/`www` A records in Namecheap |

## Git workflow

1. Develop locally and commit to a feature branch.
2. Merge into `master` and push.
3. On the Namecheap VPS run `./deploy.sh` (or the commands under "Updates").

Keep `.env`, backups and uploaded files out of Git (see `.gitignore`).
