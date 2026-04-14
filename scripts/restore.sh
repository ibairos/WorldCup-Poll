#!/usr/bin/env bash
set -euo pipefail

# ─── WorldCup-Poll Database Restore ─────────────────────
# Restores the database from a backup file.
#
# Usage:
#   ./restore.sh <backup-file.sql.gz>
#   ./restore.sh --latest                  # Restore from latest hourly backup
#   ./restore.sh --remote <backup-file>    # Fetch from remote host, then restore
#   ./restore.sh --list                    # List available local backups

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -f "${SCRIPT_DIR}/backup.env" ]; then
  echo "ERROR: ${SCRIPT_DIR}/backup.env not found."
  echo "Create it from the template:  cp ${SCRIPT_DIR}/backup.env.example ${SCRIPT_DIR}/backup.env"
  echo "Then edit it with your settings."
  exit 1
fi

source "${SCRIPT_DIR}/backup.env"

SSH_OPTS="-i ${SSH_KEY_PATH} -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

usage() {
  echo "Usage:"
  echo "  $0 <backup-file.sql.gz>        Restore from a local backup file"
  echo "  $0 --latest                     Restore from latest hourly backup"
  echo "  $0 --remote <filename>          Fetch backup from remote host, then restore"
  echo "  $0 --list                       List available local backups"
  echo "  $0 --list-remote                List available remote backups"
  exit 1
}

list_backups() {
  local base_dir="$1"
  local label="$2"

  echo ""
  echo -e "${GREEN}═══ ${label} Backups ═══${NC}"
  for tier in weekly daily hourly; do
    local dir="${base_dir}/${tier}"
    if [ -d "$dir" ]; then
      local count
      count="$(find "$dir" -name "*.sql.gz" -type f 2>/dev/null | wc -l | tr -d ' ')"
      echo ""
      echo -e "  ${YELLOW}${tier}/${NC} (${count} files):"
      if [ "$count" -gt 0 ]; then
        find "$dir" -name "*.sql.gz" -type f -print0 | \
          xargs -0 ls -lt | \
          awk '{printf "    %-8s %s %s %s  %s\n", $5, $6, $7, $8, $NF}'
      else
        echo "    (none)"
      fi
    fi
  done
  echo ""
}

# ── Parse arguments ──────────────────────────────────────
if [ $# -eq 0 ]; then
  usage
fi

case "$1" in
  --list)
    list_backups "$BACKUP_DIR" "Local"
    exit 0
    ;;
  --list-remote)
    echo ""
    echo -e "${GREEN}═══ Remote Backups (${REMOTE_USER}@${REMOTE_HOST}) ═══${NC}"
    for tier in weekly daily hourly; do
      echo ""
      echo -e "  ${YELLOW}${tier}/${NC}:"
      ssh ${SSH_OPTS} "${REMOTE_USER}@${REMOTE_HOST}" \
        "ls -lht ${REMOTE_BACKUP_DIR}/${tier}/*.sql.gz 2>/dev/null | awk '{printf \"    %-8s %s %s %s  %s\n\", \$5, \$6, \$7, \$8, \$NF}'" \
        2>/dev/null || echo "    (none or unreachable)"
    done
    echo ""
    exit 0
    ;;
  --latest)
    BACKUP_FILE="$(find "${BACKUP_DIR}/hourly" -name "*.sql.gz" -type f -print0 2>/dev/null | xargs -0 ls -t 2>/dev/null | head -1)"
    if [ -z "$BACKUP_FILE" ]; then
      echo -e "${RED}ERROR: No hourly backups found in ${BACKUP_DIR}/hourly${NC}"
      exit 1
    fi
    echo -e "${GREEN}Using latest backup: ${BACKUP_FILE}${NC}"
    ;;
  --remote)
    if [ $# -lt 2 ]; then
      echo -e "${RED}ERROR: --remote requires a filename argument${NC}"
      echo "  Example: $0 --remote hourly/worldcup_poll_2026-04-14_15-00.sql.gz"
      exit 1
    fi
    REMOTE_FILE="${REMOTE_BACKUP_DIR}/$2"
    LOCAL_TMP="/tmp/$(basename "$2")"

    echo "Fetching ${REMOTE_FILE} from ${REMOTE_USER}@${REMOTE_HOST}..."
    scp ${SSH_OPTS} "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_FILE}" "$LOCAL_TMP"
    BACKUP_FILE="$LOCAL_TMP"
    echo -e "${GREEN}Downloaded to: ${BACKUP_FILE}${NC}"
    ;;
  -h|--help)
    usage
    ;;
  *)
    BACKUP_FILE="$1"
    ;;
esac

# ── Validate backup file ────────────────────────────────
if [ ! -f "$BACKUP_FILE" ]; then
  echo -e "${RED}ERROR: Backup file not found: ${BACKUP_FILE}${NC}"
  exit 1
fi

FILE_SIZE="$(du -h "$BACKUP_FILE" | cut -f1)"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${YELLOW}⚠️  DATABASE RESTORE${NC}"
echo ""
echo "  File:      ${BACKUP_FILE}"
echo "  Size:      ${FILE_SIZE}"
echo "  Database:  ${DB_NAME}"
echo "  Container: ${DB_CONTAINER}"
echo ""
echo -e "${RED}  This will DROP and RECREATE the database!${NC}"
echo "  All current data will be replaced with the backup."
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

read -rp "Type 'yes' to confirm restore: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
  echo "Restore cancelled."
  exit 0
fi

# ── Create a safety backup before restoring ──────────────
echo ""
echo "Creating safety backup of current database..."
SAFETY_FILE="${BACKUP_DIR}/pre-restore_$(date +%Y-%m-%d_%H-%M).sql.gz"
mkdir -p "$BACKUP_DIR"

if docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists | gzip > "$SAFETY_FILE"; then
  echo -e "${GREEN}Safety backup saved: ${SAFETY_FILE}${NC}"
else
  echo -e "${YELLOW}WARNING: Could not create safety backup (database may be empty)${NC}"
fi

# ── Restore ──────────────────────────────────────────────
echo ""
echo "Restoring database..."

RESTORE_LOG="$(mktemp)"
set +e
gunzip -c "$BACKUP_FILE" | docker exec -i "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" --quiet --single-transaction > "$RESTORE_LOG" 2>&1
RESTORE_EXIT=$?
set -e

ERRORS="$(grep -i -E "^(ERROR|FATAL)" "$RESTORE_LOG" || true)"
rm -f "$RESTORE_LOG"

if [ $RESTORE_EXIT -ne 0 ]; then
  echo -e "${RED}❌ Restore failed (exit code ${RESTORE_EXIT})${NC}"
  if [ -n "$ERRORS" ]; then
    echo ""
    echo "Errors:"
    echo "$ERRORS" | head -10
  fi
  echo ""
  echo "You can restore the safety backup:"
  echo "  $0 ${SAFETY_FILE}"
  exit 1
fi

if [ -n "$ERRORS" ]; then
  echo -e "${YELLOW}⚠️  Restore completed with warnings:${NC}"
  echo "$ERRORS" | head -10
else
  echo -e "${GREEN}✅ Database restored successfully from: $(basename "$BACKUP_FILE")${NC}"
fi

echo ""
echo "If something went wrong, you can restore the safety backup:"
echo "  $0 ${SAFETY_FILE}"
