#!/usr/bin/env bash
set -euo pipefail

# ─── WorldCup-Poll Deployment Script ────────────────────
# Run this on your Raspberry Pi from the project root.

ENV_FILE=".env.production"

# ── 1. Check .env.production exists ─────────────────────
if [ ! -f "$ENV_FILE" ]; then
  echo "⚠️  $ENV_FILE not found. Creating from template..."
  cat > "$ENV_FILE" <<'EOF'
# ── Database ─────────────────────────────────────────────
POSTGRES_USER=postgres
POSTGRES_PASSWORD=CHANGE_ME_TO_A_STRONG_PASSWORD
POSTGRES_DB=worldcup_poll

# ── Auth.js (NextAuth v5) ────────────────────────────────
# Generate with: openssl rand -base64 32
AUTH_SECRET=CHANGE_ME_GENERATE_A_SECRET
AUTH_URL=http://YOUR_RASPBERRY_PI_IP:3000
AUTH_TRUST_HOST=true

# ── Google OAuth (optional) ──────────────────────────────
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=

# ── SEO / Discoverability ────────────────────────────────
# Public base URL of your site (used for canonical URLs, sitemap, robots.txt).
NEXT_PUBLIC_SITE_URL=https://porramundial.duckdns.org
# Optional: paste the verification token from Google Search Console (HTML tag method).
NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=
EOF
  echo ""
  echo "✏️  Please edit $ENV_FILE with your actual values, then re-run this script."
  exit 1
fi

# ── 2. Validate required vars ───────────────────────────
source "$ENV_FILE"

if [ "${POSTGRES_PASSWORD:-}" = "CHANGE_ME_TO_A_STRONG_PASSWORD" ] || [ -z "${POSTGRES_PASSWORD:-}" ]; then
  echo "❌ POSTGRES_PASSWORD is not set in $ENV_FILE. Please change it."
  exit 1
fi

if [ "${AUTH_SECRET:-}" = "CHANGE_ME_GENERATE_A_SECRET" ] || [ -z "${AUTH_SECRET:-}" ]; then
  echo "❌ AUTH_SECRET is not set in $ENV_FILE."
  echo "   Generate one with: openssl rand -base64 32"
  exit 1
fi

if [ -z "${NEXT_PUBLIC_SITE_URL:-}" ]; then
  echo "❌ NEXT_PUBLIC_SITE_URL is not set in $ENV_FILE."
  echo "   Set it to your public URL (e.g. https://porramundial.duckdns.org)."
  exit 1
fi

echo "✅ Environment validated"

# ── 3. Pre-build cleanup (free disk space before rebuilding) ───
# Removes dangling images, stopped containers and old build cache.
# Skip with: ./deploy.sh --no-prune
if [ "${1:-}" != "--no-prune" ] && [ "${2:-}" != "--no-prune" ]; then
  echo ""
  echo "🧹 Cleaning unused Docker artifacts (images, containers, build cache)..."
  docker image prune -f >/dev/null 2>&1 || true
  docker container prune -f >/dev/null 2>&1 || true
  # Trim build cache older than 24h to keep recent layers but reclaim space
  docker builder prune -f --filter until=24h >/dev/null 2>&1 || true
  echo "   ✅ Cleanup done"
fi

# ── 4. Build and start containers ───────────────────────
echo ""
echo "🐳 Building and starting containers..."
docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" up -d --build

# ── 5. Wait for database ────────────────────────────────
echo ""
echo "⏳ Waiting for database to be ready..."
sleep 5

# ── 6. Run Prisma migrations ────────────────────────────
echo ""
echo "🗃️  Pushing database schema..."
docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -u root app node ./node_modules/prisma/build/index.js db push

# ── 7. Seed (optional, first time only) ─────────────────
if [ "${1:-}" = "--seed" ]; then
  echo ""
  echo "🌱 Seeding database..."
  docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -u root app node ./node_modules/prisma/build/index.js db seed
fi

# ── 8. Backup setup (optional) ──────────────────────────
if [ "${1:-}" = "--setup-backups" ] || [ "${2:-}" = "--setup-backups" ]; then
  echo ""
  echo "🗄️  Setting up automated backups..."
  bash "$(dirname "$0")/scripts/setup-backup-cron.sh"
elif ! crontab -l 2>/dev/null | grep -q 'worldcup-poll-backup'; then
  echo ""
  echo "💡 To set up automated hourly backups with remote sync:"
  echo "   1. cp scripts/backup.env.example scripts/backup.env"
  echo "   2. Edit scripts/backup.env with your settings"
  echo "   3. Run: bash scripts/setup-backup-cron.sh"
  echo "   (or re-run: ./deploy.sh --setup-backups)"
fi

# ── 9. Disk usage summary ───────────────────────────────
echo ""
echo "💾 Disk usage:"
df -h / 2>/dev/null | tail -n +1
echo ""
echo "🐳 Docker disk usage:"
docker system df 2>/dev/null || true

# ── 10. Done ────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 Deployment complete!"
echo ""
echo "   App:  ${AUTH_URL:-http://localhost:3000}"
echo ""
echo "   Useful commands:"
echo "   • View logs:     docker compose -f docker-compose.prod.yml logs -f app"
echo "   • Stop:          docker compose -f docker-compose.prod.yml --env-file $ENV_FILE down"
echo "   • Restart:       docker compose -f docker-compose.prod.yml --env-file $ENV_FILE up -d"
echo "   • Seed DB:       ./deploy.sh --seed"
echo "   • DB shell:      docker compose -f docker-compose.prod.yml exec db psql -U postgres worldcup_poll"
echo ""
echo "   Backup commands:"
echo "   • Setup backups: bash scripts/setup-backup-cron.sh"
echo "   • Manual backup: bash scripts/backup.sh"
echo "   • List backups:  bash scripts/restore.sh --list"
echo "   • Restore:       bash scripts/restore.sh --latest"
echo ""
echo "   Disk-space commands:"
echo "   • Cleanup:       bash scripts/cleanup-docker.sh"
echo "   • Deep cleanup:  bash scripts/cleanup-docker.sh --deep"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
