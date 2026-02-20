#!/usr/bin/env bash
set -euo pipefail

# ClearCompliance - Mode B: Mock Mode (Webapp Only, No Backend)
#
# Starts the webapp with DemoApiClient providing comprehensive mock data.
# No Docker, no API server, no database required.
#
# Usage: pnpm dev:mock
#        bash scripts/dev-mock.sh

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR"

echo "============================================"
echo "  ClearCompliance - Mock Mode"
echo "  Webapp Only (No Backend Required)"
echo "============================================"
echo ""
echo "  All data served from DemoApiClient:"
echo "    6 periods, 8 accounts, 34 ledger entries"
echo "    4 BAS returns, 17 connectors, 10 obligations"
echo "    AI features, ClearLearn, PayTo, Trust accounts"
echo ""
echo "  Webapp: http://localhost:5173"
echo ""
echo "  Press Ctrl+C to stop."
echo "============================================"
echo ""

VITE_DEMO_MODE=true pnpm dev:webapp
