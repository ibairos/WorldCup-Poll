#!/usr/bin/env bash
set -euo pipefail

# ─── Extract original CHAMPION picks from a pre-remediation backup ────────────
#
# Context: the 2026-06 bracket-wiring correction (commit 0aebf83, dated
# 2026-06-16) HARD-DELETED every poll's R16→Final bracket and its CHAMPION /
# RUNNER_UP / THIRD_PLACE tournament picks (see
# scripts/remediate-bracket-predictions.ts). The only piece worth recovering for
# the refill is each poll's originally-predicted CHAMPION team — and that lives
# only in a backup taken BEFORE the remediation.
#
# Because the R32/R16 wiring was wrong before 2026-06-16, a backup's match/R32
# predictions from that era are meaningless, but the CHAMPION is a plain team
# reference (teamId) and is therefore still valid. We extract ONLY that.
#
# This script:
#   1. Picks a backup dump dated 2026-06-14 from BACKUP_DIR (override with
#      BACKUP_FILE=/path/to/dump.sql.gz to choose explicitly).
#   2. Restores it into a THROWAWAY scratch database (never the live DB).
#   3. Writes membershipId → championTeamId pairs to champions.json.
#   4. Drops the scratch database.
#
# Output JSON shape (consumed by scripts/refill-knockout-predictions.ts):
#   { "competitionName": "...", "champions": { "<membershipId>": "<teamId>", ... } }
#
# Usage (on the prod host, where the backups and the postgres container live):
#   BACKUP_DIR=/mnt/sdcard/worldcup-backups \
#   DB_CONTAINER=worldcup-postgres DB_USER=postgres \
#     bash scripts/extract-original-champions.sh
#
#   # explicit file + custom output path:
#   BACKUP_FILE=/mnt/sdcard/worldcup-backups/daily/worldcup_poll_2026-06-14.sql.gz \
#   OUT=champions.json bash scripts/extract-original-champions.sh

BACKUP_DIR="${BACKUP_DIR:-/mnt/sdcard/worldcup-backups}"
DB_CONTAINER="${DB_CONTAINER:-worldcup-postgres}"
DB_USER="${DB_USER:-postgres}"
SCRATCH_DB="${SCRATCH_DB:-worldcup_champions_scratch}"
COMPETITION_NAME="${COMPETITION_NAME:-2026 FIFA World Cup}"
BACKUP_DATE="${BACKUP_DATE:-2026-06-14}"
OUT="${OUT:-champions.json}"

log() { echo "[extract-champions] $*"; }

# ── 1. Locate the backup file ────────────────────────────────────────────────
if [ -z "${BACKUP_FILE:-}" ]; then
  log "Scanning ${BACKUP_DIR} for a dump dated ${BACKUP_DATE} ..."
  # Newest matching file (daily promotion preferred, but any match works).
  BACKUP_FILE="$(find "$BACKUP_DIR" -type f -name "*${BACKUP_DATE}*.sql.gz" -print0 \
    | xargs -0 ls -t 2>/dev/null | head -n 1 || true)"
fi

if [ -z "${BACKUP_FILE:-}" ] || [ ! -f "$BACKUP_FILE" ]; then
  log "ERROR: no backup file found. Set BACKUP_FILE explicitly or check BACKUP_DIR/BACKUP_DATE."
  log "Available files:"
  find "$BACKUP_DIR" -type f -name "*.sql.gz" 2>/dev/null | sort || true
  exit 1
fi
log "Using backup: ${BACKUP_FILE}"

# ── 2. Restore into a throwaway scratch DB ───────────────────────────────────
log "Dropping/creating scratch DB '${SCRATCH_DB}' ..."
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS \"${SCRATCH_DB}\";" \
  -c "CREATE DATABASE \"${SCRATCH_DB}\";"

log "Restoring dump into scratch DB (this may take a moment) ..."
# The dumps are `pg_dump --clean --if-exists | gzip`; restoring into a fresh,
# empty DB makes the DROP/CREATE noise harmless.
gunzip -c "$BACKUP_FILE" | docker exec -i "$DB_CONTAINER" \
  psql -U "$DB_USER" -d "$SCRATCH_DB" >/dev/null 2>&1 || {
    log "ERROR: restore failed."; exit 1;
  }

# ── 3. Extract champions as JSON ─────────────────────────────────────────────
log "Extracting CHAMPION picks for competition \"${COMPETITION_NAME}\" ..."
SQL=$(cat <<SQL
SELECT json_build_object(
  'competitionName', '${COMPETITION_NAME}',
  'champions', COALESCE(json_object_agg(cp."membershipId", tp."teamId"), '{}'::json)
)
FROM "TournamentPrediction" tp
JOIN "CupPrediction" cp ON cp.id = tp."cupPredictionId"
JOIN "Competition"   c  ON c.id  = cp."competitionId"
WHERE tp.type = 'CHAMPION'
  AND tp."teamId" IS NOT NULL
  AND c.name = '${COMPETITION_NAME}';
SQL
)

docker exec -i "$DB_CONTAINER" psql -U "$DB_USER" -d "$SCRATCH_DB" -t -A -c "$SQL" > "$OUT"

COUNT="$(docker exec -i "$DB_CONTAINER" psql -U "$DB_USER" -d "$SCRATCH_DB" -t -A -c \
  "SELECT count(*) FROM \"TournamentPrediction\" tp JOIN \"CupPrediction\" cp ON cp.id = tp.\"cupPredictionId\" JOIN \"Competition\" c ON c.id = cp.\"competitionId\" WHERE tp.type='CHAMPION' AND tp.\"teamId\" IS NOT NULL AND c.name='${COMPETITION_NAME}';")"
log "Wrote ${COUNT} champion pick(s) → ${OUT}"

# ── 4. Cleanup scratch DB ────────────────────────────────────────────────────
log "Dropping scratch DB '${SCRATCH_DB}' ..."
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d postgres -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS \"${SCRATCH_DB}\";"

log "Done. Next: copy ${OUT} next to the refill script and run:"
log "  DRY_RUN=1 CHAMPIONS_FILE=${OUT} npx tsx scripts/refill-knockout-predictions.ts"
