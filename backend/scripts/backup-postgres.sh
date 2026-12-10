#!/usr/bin/env sh
set -eu

CONTAINER_NAME="${CONTAINER_NAME:-college_erp_postgres}"
DB_USER="${DB_USER:-erp_user}"
DB_NAME="${DB_NAME:-college_erp}"
BACKUP_DIR="${BACKUP_DIR:-$(dirname "$0")/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.dump"

docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -Fc "$DB_NAME" > "$BACKUP_FILE"

if [ ! -s "$BACKUP_FILE" ]; then
  echo "Backup failed: $BACKUP_FILE is empty" >&2
  exit 1
fi

find "$BACKUP_DIR" -name "${DB_NAME}_*.dump" -type f -mtime +"$RETENTION_DAYS" -delete
echo "Backup created: $BACKUP_FILE"
