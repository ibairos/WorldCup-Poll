#!/usr/bin/env bash
set -euo pipefail

# ─── Docker Cleanup Helper ──────────────────────────────
# Frees disk space by removing unused Docker artifacts.
# Safe by default — never touches running containers or named volumes.
#
# Usage:
#   ./scripts/cleanup-docker.sh           # Standard cleanup (recommended)
#   ./scripts/cleanup-docker.sh --deep    # Also wipe ALL build cache
#   ./scripts/cleanup-docker.sh --nuclear # Also remove unused images and volumes
#                                         # ⚠️  --nuclear may delete the postgres
#                                         #     volume if the stack is stopped.
#                                         #     Make sure 'docker compose ps'
#                                         #     shows the db container running.

MODE="${1:-standard}"

echo "💾 Disk usage before cleanup:"
df -h / 2>/dev/null | tail -n +1
echo ""
echo "🐳 Docker disk usage before cleanup:"
docker system df

echo ""
echo "🧹 Pruning dangling images and stopped containers..."
docker image prune -f
docker container prune -f

case "$MODE" in
  --deep)
    echo ""
    echo "🧹 Pruning ALL build cache..."
    docker builder prune -af
    ;;
  --nuclear)
    echo ""
    echo "🧹 Pruning ALL build cache..."
    docker builder prune -af
    echo ""
    echo "🚨 Pruning unused images AND unused volumes (--nuclear)..."
    echo "   ⚠️  Make sure your stack is RUNNING so postgres volume isn't 'unused'."
    docker compose -f docker-compose.prod.yml ps 2>/dev/null || true
    read -p "Continue? [y/N] " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
      docker system prune -af --volumes
    else
      echo "Aborted."
      exit 1
    fi
    ;;
  standard)
    echo ""
    echo "🧹 Pruning build cache older than 24h..."
    docker builder prune -f --filter until=24h
    ;;
  *)
    echo "❌ Unknown mode: $MODE"
    echo "   Valid: (none, default), --deep, --nuclear"
    exit 1
    ;;
esac

echo ""
echo "💾 Disk usage after cleanup:"
df -h / 2>/dev/null | tail -n +1
echo ""
echo "🐳 Docker disk usage after cleanup:"
docker system df

echo ""
echo "✅ Done"
