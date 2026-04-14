#!/usr/bin/env bash
set -euo pipefail

# ─── WorldCup-Poll Backup Sync ──────────────────────────
# Syncs the local backup directory to a remote host.
# Uses rsync if available, falls back to scp.
# Designed to be run via cron after backup.sh.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -f "${SCRIPT_DIR}/backup.env" ]; then
  echo "ERROR: ${SCRIPT_DIR}/backup.env not found."
  echo "Create it from the template:  cp ${SCRIPT_DIR}/backup.env.example ${SCRIPT_DIR}/backup.env"
  echo "Then edit it with your settings."
  exit 1
fi

source "${SCRIPT_DIR}/backup.env"

LOG_FILE="${BACKUP_DIR}/backup.log"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] [sync] $*" | tee -a "$LOG_FILE"
}

SSH_OPTS="-i ${SSH_KEY_PATH} -o StrictHostKeyChecking=accept-new -o ConnectTimeout=10"

# ── 1. Verify local backup dir exists ───────────────────
if [ ! -d "$BACKUP_DIR" ]; then
  log "ERROR: Local backup directory does not exist: ${BACKUP_DIR}"
  exit 1
fi

# ── 2. Verify remote host is reachable ──────────────────
if ! ssh ${SSH_OPTS} "${REMOTE_USER}@${REMOTE_HOST}" "echo ok" &>/dev/null; then
  log "ERROR: Cannot reach remote host ${REMOTE_USER}@${REMOTE_HOST}"
  exit 1
fi

# ── 3. Ensure remote directory structure exists ─────────
ssh ${SSH_OPTS} "${REMOTE_USER}@${REMOTE_HOST}" \
  "mkdir -p ${REMOTE_BACKUP_DIR}/{hourly,daily,weekly}"

# ── 4. Sync backups ─────────────────────────────────────
log "Starting sync to ${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BACKUP_DIR}"

if command -v rsync &>/dev/null; then
  rsync -avz --delete \
    -e "ssh ${SSH_OPTS}" \
    "${BACKUP_DIR}/hourly/" \
    "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BACKUP_DIR}/hourly/"

  rsync -avz --delete \
    -e "ssh ${SSH_OPTS}" \
    "${BACKUP_DIR}/daily/" \
    "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BACKUP_DIR}/daily/"

  rsync -avz --delete \
    -e "ssh ${SSH_OPTS}" \
    "${BACKUP_DIR}/weekly/" \
    "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BACKUP_DIR}/weekly/"

  log "Sync complete (rsync)"
else
  log "rsync not found, falling back to scp"

  scp ${SSH_OPTS} -r \
    "${BACKUP_DIR}/hourly/" \
    "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BACKUP_DIR}/"

  scp ${SSH_OPTS} -r \
    "${BACKUP_DIR}/daily/" \
    "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BACKUP_DIR}/"

  scp ${SSH_OPTS} -r \
    "${BACKUP_DIR}/weekly/" \
    "${REMOTE_USER}@${REMOTE_HOST}:${REMOTE_BACKUP_DIR}/"

  log "Sync complete (scp)"
fi

# ── 5. Verify latest backup exists on remote ────────────
LATEST_LOCAL="$(find "${BACKUP_DIR}/hourly" -name "*.sql.gz" -type f -print0 | xargs -0 ls -t | head -1)"

if [ -n "$LATEST_LOCAL" ]; then
  LATEST_FILENAME="$(basename "$LATEST_LOCAL")"
  if ssh ${SSH_OPTS} "${REMOTE_USER}@${REMOTE_HOST}" \
    "test -f ${REMOTE_BACKUP_DIR}/hourly/${LATEST_FILENAME}"; then
    log "Verified: ${LATEST_FILENAME} exists on remote host"
  else
    log "WARNING: Latest backup ${LATEST_FILENAME} NOT found on remote host"
  fi
fi
