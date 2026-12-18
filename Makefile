.PHONY: help install dev serve build migrate fresh seed test queue websockets cache-clear optimize db-backup check

APP_ENV_FILE ?= .env

help:
	@echo "EyeChake - Laravel management commands (no Docker)"
	@echo ""
	@echo "  make install      - Install PHP and JS dependencies, generate app key"
	@echo "  make dev          - Start Vite dev server (hot reload)"
	@echo "  make serve        - Start Laravel development server (http://localhost:8000)"
	@echo "  make build        - Build production frontend assets"
	@echo "  make migrate      - Run database migrations"
	@echo "  make fresh        - Reset database and seed (DESTRUCTIVE)"
	@echo "  make seed         - Run database seeders"
	@echo "  make test         - Run PHPUnit tests"
	@echo "  make queue        - Start queue worker"
	@echo "  make websockets   - Start Laravel Websockets server"
	@echo "  make cache-clear  - Clear config/route/view/cache"
	@echo "  make optimize     - Cache config/routes/views for production"
	@echo "  make db-backup    - Dump database using credentials from $(APP_ENV_FILE)"
	@echo "  make check        - Check environment and routes"

install:
	composer install
	npm install
	@test -f .env || cp .env.example .env
	php artisan key:generate

dev:
	npm run dev

serve:
	php artisan serve

build:
	npm run build

migrate:
	php artisan migrate

fresh:
	php artisan migrate:fresh --seed

seed:
	php artisan db:seed

test:
	php artisan test

queue:
	php artisan queue:work --tries=3 --timeout=60

websockets:
	php artisan websockets:serve

cache-clear:
	php artisan optimize:clear

optimize:
	php artisan config:cache
	php artisan route:cache
	php artisan view:cache

db-backup:
	@bash backup_sikaf.sh

check:
	php artisan --version
	php artisan route:list --path=api
