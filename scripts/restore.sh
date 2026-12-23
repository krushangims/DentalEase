#!/bin/bash
# HIPAA-compliant database restore script
# Usage: ./restore.sh /path/to/backup.sql.gz
# § 164.308(a)(7)(ii)(B) — Disaster Recovery Plan

set -euo pipefail

BACKUP_FILE="${1:-}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-medai_db}"
DB_USER="${DB_USER:-medai_user}"
ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"

if [ -z "${BACKUP_FILE}" ]; then
    echo "Usage: $0 <backup_file>"
    echo "Available backups:"
    ls -la "${BACKUP_DIR:-/backups}/${DB_NAME}_"* 2>/dev/null || echo "  No backups found"
    exit 1
fi

echo "[$(date)] Starting restore from ${BACKUP_FILE}..."

# Decrypt if encrypted
RESTORE_FILE="${BACKUP_FILE}"
if [[ "${BACKUP_FILE}" == *.enc ]]; then
    if [ -z "${ENCRYPTION_KEY}" ]; then
        echo "ERROR: Backup is encrypted but BACKUP_ENCRYPTION_KEY not set"
        exit 1
    fi
    RESTORE_FILE="${BACKUP_FILE%.enc}"
    openssl enc -aes-256-cbc -d -pbkdf2 \
        -in "${BACKUP_FILE}" \
        -out "${RESTORE_FILE}" \
        -pass "pass:${ENCRYPTION_KEY}"
    echo "[$(date)] Backup decrypted"
fi

# Restore
gunzip -c "${RESTORE_FILE}" | PGPASSWORD = os.getenv("PASSWORD", "") pg_restore \
    -h "${DB_HOST}" \
    -p "${DB_PORT}" \
    -U "${DB_USER}" \
    -d "${DB_NAME}" \
    --clean \
    --if-exists

echo "[$(date)] Restore complete from ${BACKUP_FILE}"

# Cleanup temp decrypted file
if [[ "${BACKUP_FILE}" == *.enc ]] && [ -f "${RESTORE_FILE}" ]; then
    rm "${RESTORE_FILE}"
fi

# Log for audit
echo "$(date +%Y%m%d_%H%M%S),RESTORE,${BACKUP_FILE},success" >> "${BACKUP_DIR:-/backups}/backup_audit.log"
