#!/bin/bash
# Database backup using credentials from .env (plain Laravel / local MySQL)

set -e

ENV_FILE="${1:-.env}"
BACKUP_DIR="$(pwd)"

if [ ! -f "$ENV_FILE" ]; then
    echo "Environment file not found: $ENV_FILE" >&2
    exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_DATABASE:-sikaf}"
DB_USER="${DB_USERNAME:-root}"
DB_PASSWORD="${DB_PASSWORD:-}"

DATE=$(date +%Y-%m-%d)
BACKUP_FILE="$BACKUP_DIR/${DB_NAME}_backup_$DATE.sql.gz"

echo "Backing up ${DB_NAME} from ${DB_HOST}:${DB_PORT} ..."

mysqldump \
    --host="$DB_HOST" \
    --port="$DB_PORT" \
    --user="$DB_USER" \
    --password="$DB_PASSWORD" \
    --no-tablespaces \
    --max_allowed_packet=512M \
    "$DB_NAME" | gzip > "$BACKUP_FILE"

echo "Backup complete: $BACKUP_FILE"
