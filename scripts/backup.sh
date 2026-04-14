#!/usr/bin/env bash
set -euo pipefail

# ─── WorldCup-Poll Database Backup ──────────────────────
# Creates a compressed pg_dump and manages hourly/daily/weekly rotation.
# Designed to be run via cron every hour.
# Uses flock to prevent concurrent runs.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -f "${SCRIPT_DIR}/backup.env" ]; then
  echo "ERROR: ${SCRIPT_DIR}/backup.env not found."
  echo "Create it from the template:  cp ${SCRIPT_DIR}/backup.env.example ${SCRIPT_DIR}/backup.env"
  echo "Then edit it with your settings."
  exit 1
fi

source "${SCRIPT_DIR}/backup.env"

LOCK_FILE="${BACKUP_DIR}/.backup.lock"
TIMESTAMP="$(date +%Y-%m-%d_%H-%M)"
DATE_TODAY="$(date +%Y-%m-%d)"
WEEK_LABEL="$(date +%Y-W%V)"

HOURLY_DIR="${BACKUP_DIR}/hourly"
DAILY_DIR="${BACKUP_DIR}/daily"
WEEKLY_DIR="${BACKUP_DIR}/weekly"
LOG_FILE="${BACKUP_DIR}/backup.log"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG_FILE"
}

# ── 1. Ensure directories exist ─────────────────────────
mkdir -p "$HOURLY_DIR" "$DAILY_DIR" "$WEEKLY_DIR"

# ── 2. Acquire lock (prevent concurrent runs) ───────────
exec 200>"$LOCK_FILE"
if ! flock -n 200; then
  log "SKIPPED: Another backup is already running"
  exit 0
fi

# ── 3. Run pg_dump ───────────────────────────────────────
DUMP_FILE="${HOURLY_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

log "Starting backup → ${DUMP_FILE}"

if docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists | gzip > "$DUMP_FILE"; then
  DUMP_SIZE="$(du -h "$DUMP_FILE" | cut -f1)"
  log "Dump complete (${DUMP_SIZE}): ${DUMP_FILE}"
else
  log "ERROR: pg_dump failed!"
  rm -f "$DUMP_FILE"
  exit 1
fi

# ── 4. Verify dump integrity ────────────────────────────
if ! gzip -t "$DUMP_FILE" 2>/dev/null; then
  log "ERROR: Backup file is corrupt (gzip integrity check failed), removing"
  rm -f "$DUMP_FILE"
  exit 1
fi

DUMP_SIZE_BYTES="$(stat -c%s "$DUMP_FILE" 2>/dev/null || stat -f%z "$DUMP_FILE" 2>/dev/null)"
if [ "$DUMP_SIZE_BYTES" -lt 100 ]; then
  log "ERROR: Backup file suspiciously small (${DUMP_SIZE_BYTES} bytes), removing"
  rm -f "$DUMP_FILE"
  exit 1
fi

log "Integrity check passed"

# ── 5. Promote to daily (one per day) ───────────────────
DAILY_FILE="${DAILY_DIR}/${DB_NAME}_${DATE_TODAY}.sql.gz"
if [ ! -f "$DAILY_FILE" ]; then
  cp "$DUMP_FILE" "$DAILY_FILE"
  log "Promoted daily backup: ${DAILY_FILE}"
fi

# ── 6. Promote to weekly (one per week) ─────────────────
WEEKLY_FILE="${WEEKLY_DIR}/${DB_NAME}_${WEEK_LABEL}.sql.gz"
if [ ! -f "$WEEKLY_FILE" ]; then
  cp "$DUMP_FILE" "$WEEKLY_FILE"
  log "Promoted weekly backup: ${WEEKLY_FILE}"
fi

# ── 7. Rotate old backups ───────────────────────────────
rotate() {
  local dir="$1"
  local keep="$2"
  local label="$3"

  local count
  count="$(find "$dir" -name "*.sql.gz" -type f | wc -l | tr -d ' ')"

  if [ "$count" -gt "$keep" ]; then
    local to_delete=$((count - keep))
    log "Rotating ${label}: removing ${to_delete} old backup(s) (keeping ${keep})"
    find "$dir" -name "*.sql.gz" -type f -print0 | \
      xargs -0 ls -t | \
      tail -n "$to_delete" | \
      xargs rm -f
  fi
}

rotate "$HOURLY_DIR" "$HOURLY_RETENTION" "hourly"
rotate "$DAILY_DIR" "$DAILY_RETENTION" "daily"
rotate "$WEEKLY_DIR" "$WEEKLY_RETENTION" "weekly"

log "Backup complete ✓"
