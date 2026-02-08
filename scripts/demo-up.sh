#!/usr/bin/env bash
#
# ClearCompliance Demo Startup Script
#
# One-click demo environment setup:
# 1. Check prerequisites
# 2. Run database migrations
# 3. Seed demo data
# 4. Run demo scenarios
# 5. Start API server
#
# Usage: ./scripts/demo-up.sh
#

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}       ClearCompliance Demo Environment Setup${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""

# Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}Error: Node.js is not installed${NC}"
    exit 1
fi
NODE_VERSION=$(node --version)
echo -e "  ${GREEN}✓${NC} Node.js $NODE_VERSION"

# Check pnpm
if ! command -v pnpm &> /dev/null; then
    echo -e "${RED}Error: pnpm is not installed${NC}"
    echo "  Install with: npm install -g pnpm"
    exit 1
fi
PNPM_VERSION=$(pnpm --version)
echo -e "  ${GREEN}✓${NC} pnpm $PNPM_VERSION"

# Check .env file
if [ ! -f .env ]; then
    if [ -f .env.example ]; then
        echo -e "  ${YELLOW}!${NC} Copying .env.example to .env"
        cp .env.example .env
    else
        echo -e "${RED}Error: .env file not found${NC}"
        exit 1
    fi
fi
echo -e "  ${GREEN}✓${NC} .env file present"

# Check DATABASE_URL
if ! grep -q "DATABASE_URL" .env; then
    echo -e "${RED}Error: DATABASE_URL not set in .env${NC}"
    exit 1
fi
echo -e "  ${GREEN}✓${NC} DATABASE_URL configured"

echo ""

# Install dependencies
echo -e "${YELLOW}Installing dependencies...${NC}"
pnpm install --frozen-lockfile 2>/dev/null || pnpm install
echo -e "  ${GREEN}✓${NC} Dependencies installed"
echo ""

# Generate Prisma client
echo -e "${YELLOW}Generating Prisma client...${NC}"
pnpm prisma:generate
echo -e "  ${GREEN}✓${NC} Prisma client generated"
echo ""

# Run migrations
echo -e "${YELLOW}Running database migrations...${NC}"
pnpm prisma:migrate 2>/dev/null || {
    echo -e "  ${YELLOW}!${NC} Running prisma db push instead..."
    pnpm exec prisma db push --schema=infra/prisma/schema.prisma
}
echo -e "  ${GREEN}✓${NC} Database migrations complete"
echo ""

# Clean up any existing demo data
echo -e "${YELLOW}Cleaning up existing demo data...${NC}"
pnpm demo:cleanup 2>/dev/null || true
echo -e "  ${GREEN}✓${NC} Cleanup complete"
echo ""

# Seed demo data
echo -e "${YELLOW}Seeding demo data...${NC}"
pnpm demo:seed
echo -e "  ${GREEN}✓${NC} Demo data seeded"
echo ""

# Run demo scenarios
echo -e "${YELLOW}Running demo scenarios...${NC}"
pnpm demo:scenario
echo -e "  ${GREEN}✓${NC} Demo scenarios complete"
echo ""

# Print demo information
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}                    Demo Environment Ready${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo ""
echo -e "${GREEN}Demo Organisation:${NC}"
echo "  ID:   demo_org_clearcompliance_v1"
echo "  Name: ClearCompliance Demo Pty Ltd"
echo ""
echo -e "${GREEN}Demo Users:${NC}"
echo "  Admin:  demo_user_admin"
echo "  Member: demo_user_member"
echo ""
echo -e "${GREEN}API Endpoints:${NC}"
echo "  Health:    GET  http://localhost:3000/health"
echo "  Periods:   GET  http://localhost:3000/v1/periods"
echo "  Accounts:  GET  http://localhost:3000/v1/accounts"
echo "  Ledger:    GET  http://localhost:3000/v1/ledger/entries"
echo "  Evidence:  POST http://localhost:3000/v1/evidence/generate"
echo "  Audit:     GET  http://localhost:3000/v1/audit"
echo "  OpenAPI:   GET  http://localhost:3000/docs"
echo ""
echo -e "${GREEN}Webapp (start separately):${NC}"
echo "  cd apps/webapp && pnpm dev"
echo "  → http://localhost:5173"
echo ""
echo -e "${GREEN}Demo Mode (no backend):${NC}"
echo "  cd apps/webapp && echo 'VITE_DEMO_MODE=true' > .env && pnpm dev"
echo ""
echo -e "${YELLOW}Starting API server...${NC}"
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

# Start the server
exec pnpm dev
