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

# ── NextAuth ─────────────────────────────────────────────
# Generate with: openssl rand -base64 32
NEXTAUTH_SECRET=CHANGE_ME_GENERATE_A_SECRET
NEXTAUTH_URL=http://YOUR_RASPBERRY_PI_IP:3000

# ── Google OAuth (optional) ──────────────────────────────
AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=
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

if [ "${NEXTAUTH_SECRET:-}" = "CHANGE_ME_GENERATE_A_SECRET" ] || [ -z "${NEXTAUTH_SECRET:-}" ]; then
  echo "❌ NEXTAUTH_SECRET is not set in $ENV_FILE."
  echo "   Generate one with: openssl rand -base64 32"
  exit 1
fi

echo "✅ Environment validated"

# ── 3. Build and start containers ───────────────────────
echo ""
echo "🐳 Building and starting containers..."
docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" up -d --build

# ── 4. Wait for database ────────────────────────────────
echo ""
echo "⏳ Waiting for database to be ready..."
sleep 5

# ── 5. Run Prisma migrations ────────────────────────────
echo ""
echo "🗃️  Pushing database schema..."
docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -u root app node ./node_modules/prisma/build/index.js db push

# ── 6. Seed (optional, first time only) ─────────────────
if [ "${1:-}" = "--seed" ]; then
  echo ""
  echo "🌱 Seeding database..."
  docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE" exec -u root app node ./node_modules/prisma/build/index.js db seed
fi

# ── 7. Done ─────────────────────────────────────────────
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 Deployment complete!"
echo ""
echo "   App:  ${NEXTAUTH_URL:-http://localhost:3000}"
echo ""
echo "   Useful commands:"
echo "   • View logs:     docker compose -f docker-compose.prod.yml logs -f app"
echo "   • Stop:          docker compose -f docker-compose.prod.yml --env-file $ENV_FILE down"
echo "   • Restart:       docker compose -f docker-compose.prod.yml --env-file $ENV_FILE up -d"
echo "   • Seed DB:       ./deploy.sh --seed"
echo "   • DB shell:      docker compose -f docker-compose.prod.yml exec db psql -U postgres worldcup_poll"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
