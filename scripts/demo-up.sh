#!/usr/bin/env bash
#
# ClearCompliance Demo Startup Script
#
# One-command demo environment: starts API server + webapp dev server,
# seeds demo data, and opens the browser.
#
# Usage: ./scripts/demo-up.sh [--skip-seed] [--docker]
#
#   --skip-seed   Skip database seed (use existing data)
#   --docker      Use docker compose instead of local dev servers
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

SKIP_SEED=false
USE_DOCKER=false
API_PID=""
WEBAPP_PID=""

# Parse arguments
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-seed) SKIP_SEED=true; shift ;;
    --docker)    USE_DOCKER=true; shift ;;
    --help|-h)
      echo "Usage: ./scripts/demo-up.sh [--skip-seed] [--docker]"
      echo ""
      echo "  --skip-seed   Skip database seed (use existing data)"
      echo "  --docker      Use docker compose instead of local dev servers"
      exit 0
      ;;
    *) echo -e "${RED}Unknown option: $1${NC}"; exit 1 ;;
  esac
done

# Cleanup function — kill background processes on exit
cleanup() {
  echo ""
  echo -e "${YELLOW}Shutting down...${NC}"
  [[ -n "$API_PID" ]]    && kill "$API_PID" 2>/dev/null && echo -e "  ${GREEN}✓${NC} API server stopped"
  [[ -n "$WEBAPP_PID" ]] && kill "$WEBAPP_PID" 2>/dev/null && echo -e "  ${GREEN}✓${NC} Webapp stopped"
  # Kill any orphan tsx/vite processes we spawned
  pkill -P $$ 2>/dev/null || true
  exit 0
}
trap cleanup SIGINT SIGTERM EXIT

banner() {
  echo ""
  echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
  echo -e "${BLUE}  ${BOLD}ClearCompliance${NC}${BLUE} — Tax obligations. Clearly handled.${NC}"
  echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
  echo ""
}

banner

# ─── Docker path ──────────────────────────────────────────────────────────────
if [[ "$USE_DOCKER" == "true" ]]; then
  echo -e "${YELLOW}Starting with Docker Compose...${NC}"

  # Check Docker
  if ! command -v docker &>/dev/null; then
    echo -e "${RED}Error: Docker is not installed${NC}"
    exit 1
  fi
  echo -e "  ${GREEN}✓${NC} Docker available"

  # Build and start all services
  echo -e "${YELLOW}Building and starting services...${NC}"
  docker compose up -d --build

  # Run migrations
  echo -e "${YELLOW}Running database migrations...${NC}"
  docker compose --profile migrate up migrate

  echo ""
  echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
  echo -e "${BLUE}  ${BOLD}Demo Environment Ready (Docker)${NC}"
  echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
  echo ""
  echo -e "  ${CYAN}Webapp:${NC}  ${BOLD}http://localhost${NC}"
  echo -e "  ${CYAN}API:${NC}     ${BOLD}http://localhost:3000${NC}"
  echo -e "  ${CYAN}Docs:${NC}    ${BOLD}http://localhost:3000/docs${NC}"
  echo ""
  echo -e "  ${YELLOW}Logs:${NC}    docker compose logs -f"
  echo -e "  ${YELLOW}Stop:${NC}    docker compose down"
  echo ""

  # Follow logs (no EXIT trap needed for docker)
  trap - EXIT
  exec docker compose logs -f
fi

# ─── Local dev path ───────────────────────────────────────────────────────────

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

if ! command -v node &>/dev/null; then
  echo -e "${RED}Error: Node.js is not installed${NC}"
  exit 1
fi
echo -e "  ${GREEN}✓${NC} Node.js $(node --version)"

if ! command -v pnpm &>/dev/null; then
  echo -e "${RED}Error: pnpm is not installed (npm install -g pnpm)${NC}"
  exit 1
fi
echo -e "  ${GREEN}✓${NC} pnpm $(pnpm --version)"

# Ensure .env exists
if [[ ! -f .env ]]; then
  if [[ -f .env.example ]]; then
    echo -e "  ${YELLOW}!${NC} Copying .env.example → .env"
    cp .env.example .env
  else
    echo -e "${RED}Error: .env file not found${NC}"
    exit 1
  fi
fi

# Ensure CORS allows the webapp origin
if ! grep -q "CORS_ORIGIN" .env; then
  echo "CORS_ORIGIN=http://localhost:5173" >> .env
  echo -e "  ${GREEN}✓${NC} Added CORS_ORIGIN for local dev"
elif grep -q "CORS_ORIGIN=false" .env; then
  sed -i 's/CORS_ORIGIN=false/CORS_ORIGIN=http:\/\/localhost:5173/' .env
  echo -e "  ${GREEN}✓${NC} Updated CORS_ORIGIN for local dev"
fi
echo -e "  ${GREEN}✓${NC} .env configured"

# Check database
if ! grep -q "DATABASE_URL" .env; then
  echo -e "${RED}Error: DATABASE_URL not set in .env${NC}"
  exit 1
fi

# Quick DB connectivity check
DB_URL=$(grep "^DATABASE_URL=" .env | cut -d= -f2-)
if command -v pg_isready &>/dev/null; then
  if ! pg_isready -d "$DB_URL" -t 2 &>/dev/null; then
    echo -e "  ${YELLOW}!${NC} PostgreSQL not reachable — starting with docker..."
    docker compose -f docker-compose.dev.yml up -d
    echo -e "  ${GREEN}✓${NC} Dev database started"
    sleep 2
  else
    echo -e "  ${GREEN}✓${NC} PostgreSQL reachable"
  fi
else
  echo -e "  ${YELLOW}!${NC} pg_isready not found — assuming DB is running"
fi

echo ""

# Install dependencies
echo -e "${YELLOW}Installing dependencies...${NC}"
pnpm install --frozen-lockfile 2>/dev/null || pnpm install
echo -e "  ${GREEN}✓${NC} Dependencies installed"
echo ""

# Generate Prisma client
echo -e "${YELLOW}Generating Prisma client...${NC}"
pnpm prisma:generate 2>/dev/null
echo -e "  ${GREEN}✓${NC} Prisma client generated"
echo ""

# Run migrations
echo -e "${YELLOW}Running database migrations...${NC}"
pnpm prisma:migrate 2>/dev/null || {
  echo -e "  ${YELLOW}!${NC} Running prisma db push instead..."
  pnpm exec prisma db push --schema=infra/prisma/schema.prisma 2>/dev/null
}
echo -e "  ${GREEN}✓${NC} Database migrations complete"
echo ""

# Configure webapp for real backend
WEBAPP_ENV="$PROJECT_ROOT/apps/webapp/.env"
cat > "$WEBAPP_ENV" <<'EOF'
VITE_API_URL=http://localhost:3000/v1
VITE_DEMO_MODE=true
VITE_DEBUG=false
EOF
echo -e "  ${GREEN}✓${NC} Webapp configured for real backend + demo auth"

# Start API server in background
echo ""
echo -e "${YELLOW}Starting API server...${NC}"
pnpm dev > /tmp/cc-api.log 2>&1 &
API_PID=$!

# Wait for API to be healthy
echo -n "  Waiting for API"
for i in $(seq 1 30); do
  if curl -sf http://localhost:3000/health >/dev/null 2>&1; then
    echo ""
    echo -e "  ${GREEN}✓${NC} API server ready (port 3000)"
    break
  fi
  echo -n "."
  sleep 1
  if [[ $i -eq 30 ]]; then
    echo ""
    echo -e "${RED}Error: API server failed to start. Check /tmp/cc-api.log${NC}"
    exit 1
  fi
done

# Seed demo data via API (uses full-compliance dataset with rich data)
if [[ "$SKIP_SEED" == "false" ]]; then
  echo -e "${YELLOW}Seeding full-compliance demo dataset...${NC}"
  SEED_RESULT=$(curl -s --max-time 30 -X POST http://localhost:3000/v1/demo/reset \
    -H "Content-Type: application/json" \
    -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
    -H "X-User-Id: demo_user_owner" \
    -H "Idempotency-Key: demo-reset-$(date +%s)" \
    -d '{"dataset":"full-compliance"}' 2>&1)
  if echo "$SEED_RESULT" | grep -q '"cleaned":true'; then
    echo -e "  ${GREEN}✓${NC} Full-compliance dataset seeded"
    echo "$SEED_RESULT" | python3 -c "
import sys, json
try:
    d = json.load(sys.stdin)['seeded']
    items = [f\"{k}: {v}\" for k, v in d.items() if isinstance(v, (int, bool)) and v]
    print(f'    {', '.join(items)}')
except: pass
" 2>/dev/null || true
  else
    echo -e "  ${YELLOW}!${NC} API seed failed — falling back to script seed"
    pnpm demo:cleanup 2>/dev/null || true
    pnpm demo:seed 2>/dev/null
    pnpm demo:scenario 2>/dev/null
    echo -e "  ${GREEN}✓${NC} Demo data seeded (basic)"
  fi
  echo ""
else
  echo -e "${YELLOW}Skipping seed (--skip-seed)${NC}"
  echo ""
fi

# Start webapp dev server in background
echo -e "${YELLOW}Starting webapp dev server...${NC}"
(cd "$PROJECT_ROOT/apps/webapp" && pnpm dev) > /tmp/cc-webapp.log 2>&1 &
WEBAPP_PID=$!

# Wait for webapp to be ready
echo -n "  Waiting for webapp"
for i in $(seq 1 20); do
  if curl -sf http://localhost:5173 >/dev/null 2>&1; then
    echo ""
    echo -e "  ${GREEN}✓${NC} Webapp ready (port 5173)"
    break
  fi
  echo -n "."
  sleep 1
  if [[ $i -eq 20 ]]; then
    echo ""
    echo -e "${YELLOW}Warning: Webapp may still be starting. Check /tmp/cc-webapp.log${NC}"
  fi
done

# Open browser
echo ""
if command -v xdg-open &>/dev/null; then
  xdg-open http://localhost:5173 2>/dev/null || true
elif command -v open &>/dev/null; then
  open http://localhost:5173 2>/dev/null || true
fi

# Print banner
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  ${BOLD}Demo Environment Ready${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "  ${CYAN}Webapp:${NC}  ${BOLD}http://localhost:5173${NC}"
echo -e "  ${CYAN}API:${NC}     ${BOLD}http://localhost:3000${NC}"
echo -e "  ${CYAN}Docs:${NC}    ${BOLD}http://localhost:3000/docs${NC}"
echo ""
echo -e "  ${GREEN}Demo Organisation:${NC} ClearCompliance Demo Pty Ltd"
echo -e "  ${GREEN}Demo User:${NC}         admin@demo.clearcompliance.local (Admin)"
echo ""
echo -e "  ${GREEN}Logs:${NC}"
echo -e "    API:    tail -f /tmp/cc-api.log"
echo -e "    Webapp: tail -f /tmp/cc-webapp.log"
echo ""
echo -e "  ${YELLOW}Press Ctrl+C to stop all services${NC}"
echo ""

# Wait for either process to exit
wait -n "$API_PID" "$WEBAPP_PID" 2>/dev/null || true
