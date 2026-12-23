#!/bin/bash
# HIPAA-compliant database backup script
# Schedule with cron: 0 2 * * * /app/scripts/backup.sh
# § 164.308(a)(7) — Contingency Plan

set -euo pipefail

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-medai_db}"
DB_USER="${DB_USER:-medai_user}"
BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

# Create backup directory
mkdir -p "${BACKUP_DIR}"

echo "[$(date)] Starting HIPAA-compliant backup of ${DB_NAME}..."

# Dump and compress
PGPASSWORD = os.getenv("PASSWORD", "") pg_dump \
    -h "${DB_HOST}" \
    -p "${DB_PORT}" \
    -U "${DB_USER}" \
    -d "${DB_NAME}" \
    --format=custom \
    --compress=9 \
    | gzip > "${BACKUP_FILE}"

# Encrypt backup if key is set
if [ -n "${ENCRYPTION_KEY}" ]; then
    openssl enc -aes-256-cbc -salt -pbkdf2 \
        -in "${BACKUP_FILE}" \
        -out "${BACKUP_FILE}.enc" \
        -pass "pass:${ENCRYPTION_KEY}"
    rm "${BACKUP_FILE}"
    BACKUP_FILE="${BACKUP_FILE}.enc"
    echo "[$(date)] Backup encrypted with AES-256"
fi

# Verify backup
if [ -f "${BACKUP_FILE}" ]; then
    SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
    echo "[$(date)] Backup successful: ${BACKUP_FILE} (${SIZE})"
else
    echo "[$(date)] ERROR: Backup failed!"
    exit 1
fi

# Cleanup old backups
find "${BACKUP_DIR}" -name "${DB_NAME}_*" -mtime +${RETENTION_DAYS} -delete
echo "[$(date)] Cleaned backups older than ${RETENTION_DAYS} days"

# Log for audit trail
echo "${TIMESTAMP},${BACKUP_FILE},${SIZE},success" >> "${BACKUP_DIR}/backup_audit.log"
