#!/usr/bin/env bash
set -euo pipefail

# ─── WorldCup-Poll Backup Cron Setup ────────────────────
# Installs crontab entries for automated hourly backups
# and remote sync. Idempotent — safe to run multiple times.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -f "${SCRIPT_DIR}/backup.env" ]; then
  echo "❌ ${SCRIPT_DIR}/backup.env not found."
  echo ""
  echo "Create it from the template:"
  echo "  cp ${SCRIPT_DIR}/backup.env.example ${SCRIPT_DIR}/backup.env"
  echo ""
  echo "Then edit it with your actual values (backup dir, remote host, etc.)."
  exit 1
fi

source "${SCRIPT_DIR}/backup.env"

BACKUP_SCRIPT="${SCRIPT_DIR}/backup.sh"
SYNC_SCRIPT="${SCRIPT_DIR}/backup-sync.sh"
CRON_MARKER="# worldcup-poll-backup"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# ── 1. Make scripts executable ───────────────────────────
chmod +x "$BACKUP_SCRIPT" "$SYNC_SCRIPT" "${SCRIPT_DIR}/restore.sh"

# ── 2. Create backup directory ───────────────────────────
mkdir -p "${BACKUP_DIR}"/{hourly,daily,weekly}
echo -e "${GREEN}✅ Backup directory ready: ${BACKUP_DIR}${NC}"

# ── 3. Remove existing worldcup backup cron entries ──────
EXISTING_CRON="$(crontab -l 2>/dev/null || true)"
CLEANED_CRON="$(echo "$EXISTING_CRON" | grep -v "$CRON_MARKER" || true)"

# ── 4. Add new cron entries ──────────────────────────────
#   - PATH ensures docker/rsync/ssh are found in cron's minimal environment
#   - Backup runs at the top of every hour
#   - Sync runs 5 minutes after the backup
CRON_PATH="PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
NEW_CRON="${CLEANED_CRON}
${CRON_PATH} ${CRON_MARKER}
0 * * * * ${BACKUP_SCRIPT} >> ${BACKUP_DIR}/cron.log 2>&1 ${CRON_MARKER}
5 * * * * ${SYNC_SCRIPT} >> ${BACKUP_DIR}/cron.log 2>&1 ${CRON_MARKER}"

echo "$NEW_CRON" | crontab -

echo -e "${GREEN}✅ Cron jobs installed${NC}"
echo ""
echo "  Installed cron schedule:"
echo -e "  ${YELLOW}0 * * * *${NC}  → backup.sh   (every hour at :00)"
echo -e "  ${YELLOW}5 * * * *${NC}  → backup-sync.sh (every hour at :05)"
echo ""

# ── 5. Run a test backup ────────────────────────────────
echo "Running initial test backup..."
if bash "$BACKUP_SCRIPT"; then
  echo ""
  echo -e "${GREEN}✅ Test backup successful!${NC}"
else
  echo ""
  echo -e "${YELLOW}⚠️  Test backup failed — check your backup.env configuration${NC}"
  exit 1
fi

# ── 6. Summary ───────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN}🎉 Backup system configured!${NC}"
echo ""
echo "  Local backups:   ${BACKUP_DIR}/"
echo "  Remote sync:     ${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BACKUP_DIR}/"
echo "  Schedule:        Every hour (backup at :00, sync at :05)"
echo "  Retention:       ${HOURLY_RETENTION} hourly / ${DAILY_RETENTION} daily / ${WEEKLY_RETENTION} weekly"
echo ""
echo "  Useful commands:"
echo "    • List backups:     ${SCRIPT_DIR}/restore.sh --list"
echo "    • List remote:      ${SCRIPT_DIR}/restore.sh --list-remote"
echo "    • Restore latest:   ${SCRIPT_DIR}/restore.sh --latest"
echo "    • View logs:        tail -f ${BACKUP_DIR}/backup.log"
echo "    • View cron:        crontab -l"
echo "    • Manual backup:    ${BACKUP_SCRIPT}"
echo "    • Manual sync:      ${SYNC_SCRIPT}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
