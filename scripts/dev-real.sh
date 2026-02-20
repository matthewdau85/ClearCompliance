#!/usr/bin/env bash
set -euo pipefail

# ClearCompliance - Mode A: Full Stack (API + Postgres + Redis + Webapp)
#
# Starts Docker containers for DB + Redis, runs migrations, then starts
# the API gateway and webapp with hot-reload. Press Ctrl+C to stop.
#
# Usage: pnpm dev:real
#        bash scripts/dev-real.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

echo "============================================"
echo "  ClearCompliance - Real Mode"
echo "  API + PostgreSQL + Redis + Webapp"
echo "============================================"
echo ""

# --- Step 1: Docker ---
echo "[1/4] Starting PostgreSQL and Redis containers..."
docker compose -f docker-compose.dev.yml up -d

echo "       Waiting for database to be ready..."
RETRIES=30
until docker compose -f docker-compose.dev.yml exec -T db pg_isready -U clearcompliance > /dev/null 2>&1; do
  RETRIES=$((RETRIES - 1))
  if [ "$RETRIES" -le 0 ]; then
    echo "ERROR: Database failed to start after 30 seconds."
    echo "  - Is Docker running? Try: docker info"
    echo "  - Is port 5432 in use? Try: lsof -i :5432"
    exit 1
  fi
  sleep 1
done
echo "       Database ready."

# --- Step 2: Prisma ---
echo "[2/4] Generating Prisma client..."
pnpm prisma:generate > /dev/null 2>&1

echo "       Deploying migrations..."
pnpm prisma:deploy 2>&1 | tail -1

# --- Step 3: Seed (optional, only if demo-seed exists and DB is empty) ---
echo "[3/4] Checking for seed data..."
# Skip seed step - user can run `pnpm demo:seed` manually if needed
echo "       Run 'pnpm demo:seed' to populate demo data (optional)."

# --- Step 4: Start services ---
echo "[4/4] Starting API (port 3000) + Webapp (port 5173)..."
echo ""
echo "  API:    http://localhost:3000/health"
echo "  Webapp: http://localhost:5173"
echo "  DB:     postgresql://localhost:5432/clearcompliance"
echo ""
echo "  Press Ctrl+C to stop API + Webapp."
echo "  Docker containers keep running (use 'pnpm db:down' to stop)."
echo "============================================"
echo ""

# Trap to clean up background process
API_PID=""
cleanup() {
  echo ""
  echo "Shutting down..."
  if [ -n "$API_PID" ]; then
    kill "$API_PID" 2>/dev/null || true
    wait "$API_PID" 2>/dev/null || true
  fi
  echo "Services stopped. Docker containers still running."
}
trap cleanup EXIT INT TERM

# Start API in background
pnpm dev &
API_PID=$!

# Give API a moment to bind port before starting webapp
sleep 2

# Start webapp in foreground with demo mode disabled
VITE_DEMO_MODE=false pnpm dev:webapp
