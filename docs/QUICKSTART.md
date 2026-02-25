# ClearCompliance — Local Quickstart

Get the full stack running locally in under 5 minutes.

---

## Prerequisites

| Tool | Version | Check |
|------|---------|-------|
| Node.js | 20+ | `node -v` |
| pnpm | 9+ | `pnpm -v` |
| PostgreSQL | 15+ | `pg_isready` |
| Docker (optional) | 24+ | `docker -v` |

---

## Option A: PostgreSQL Already Installed

If you have PostgreSQL running locally (e.g., via Homebrew, apt, or WSL):

```bash
# 1. Clone and install
git clone <repo-url> ClearCompliance
cd ClearCompliance
pnpm install

# 2. Configure environment
cp .env.example .env
# Edit .env — set your DATABASE_URL:
#   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/clearcompliance_dev

# 3. Create the database
createdb clearcompliance_dev

# 4. Generate Prisma client + push schema
pnpm prisma:generate
pnpm exec prisma db push --schema=infra/prisma/schema.prisma

# 5. Seed demo data
pnpm demo:seed
pnpm demo:scenario

# 6. Start the API server (Terminal 1)
pnpm dev
# → Server running on http://localhost:3000

# 7. Start the webapp (Terminal 2)
pnpm dev:webapp
# → App running on http://localhost:5173
```

## Option B: Use Docker for PostgreSQL

If you don't have PostgreSQL installed:

```bash
# 1. Clone and install
git clone <repo-url> ClearCompliance
cd ClearCompliance
pnpm install

# 2. Start PostgreSQL via Docker
docker compose -f docker-compose.dev.yml up -d

# 3. Configure environment
cp .env.example .env
# The default DATABASE_URL in .env.example works with the Docker container

# 4. Generate Prisma client + push schema
pnpm prisma:generate
pnpm exec prisma db push --schema=infra/prisma/schema.prisma

# 5. Seed demo data
pnpm demo:seed
pnpm demo:scenario

# 6. Start the API server (Terminal 1)
pnpm dev

# 7. Start the webapp (Terminal 2)
pnpm dev:webapp
```

## Option C: Full Docker Stack

Run everything in containers (no local Node.js required):

```bash
docker compose up
# → API on http://localhost:3000
# → Webapp on http://localhost:80
# → PostgreSQL on localhost:5432
# → Redis on localhost:6379
```

---

## Option D: Client-Side Demo Only (No Backend)

Run the webapp with built-in demo data — no database or API server required:

```bash
cd apps/webapp
echo "VITE_DEMO_MODE=true" > .env
pnpm dev
# → App running on http://localhost:5173 with full mock data
```

This uses `DemoApiClient` which returns comprehensive mock data for all pages
including 6 periods, 8 accounts, 34 ledger entries, 14 connectors (Xero, MYOB, QuickBooks, Reckon, ANZ, CBA, Westpac, NAB, Basiq, KeyPay, Employment Hero, Square, Lightspeed, ATO STP, ATO BAS, PayTo, MockData), 3 integrations,
alerts, obligations, BAS returns, AI features, ClearLearn courses, and more.

---

## Option E: Desktop App (Standalone)

Run the full stack as a standalone desktop application — no PostgreSQL, no Docker, no server setup:

```bash
cd desktop-app

# Build and package for Windows (can run from WSL)
./scripts/clean-build.sh win

# Build for current platform
./scripts/clean-build.sh
```

The installer will be in `desktop-app/dist/`. Run it to install. The app bundles:
- Embedded PostgreSQL (port 5499, with fallback)
- Fastify API server (port 3210, with fallback)
- React webapp in an Electron window
- Auto-migrations on every launch
- System tray with notifications for alerts and deadlines
- Optional launch at startup (configurable in Settings)

See [DISTRIBUTION.md](operations/DISTRIBUTION.md) for full details.

---

## Verify It Works

### Browser

Open **http://localhost:5173** — you should see the ClearCompliance dashboard with:
- 6 periods (Q1 FY25 ARCHIVED through Q2 FY26 OPEN)
- 8 accounts (OPERATING, PAYGW, GST, SUPER, REVENUE, EXPENSE, ASSET, LIABILITY)
- Tax holdings with recharts visualizations
- "What Needs Doing" action panel
- Role-based gradient avatar in navbar

### API

```bash
# Health check
curl http://localhost:3000/health
# → {"ok":true}

# List periods
curl http://localhost:3000/v1/periods \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin"

# Calculate PAYGW ($1,000 weekly, tax-free threshold)
curl -X POST http://localhost:3000/v1/tax/calculate \
  -H "X-Organisation-Id: demo_org_clearcompliance_v1" \
  -H "X-User-Id: demo_user_admin" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: test-1" \
  -d '{
    "taxType": "PAYGW",
    "amountCents": 100000,
    "effectiveDate": "2024-07-01T00:00:00.000Z",
    "options": {
      "payPeriod": "WEEKLY",
      "claimsTaxFreeThreshold": true
    }
  }'
# → taxAmountCents: 14300, effectiveRate: 0.143
```

### OpenAPI Docs

Open **http://localhost:3000/docs** for the full interactive API reference.

### Prisma Studio (Database GUI)

```bash
pnpm prisma:studio
# → Opens http://localhost:5555
```

---

## Demo Accounts

| Role | Email | User ID | Capabilities |
|------|-------|---------|-------------|
| **Owner** | owner@demo.clearcompliance.local | `demo_user_owner` | Full access |
| **Admin** | admin@demo.clearcompliance.local | `demo_user_admin` | Management + ops |
| **Bookkeeper** | bookkeeper@demo.clearcompliance.local | `demo_user_member` | Read + basic ops |
| **Accountant** | accountant@demo.clearcompliance.local | `demo_user_member2` | Read + basic ops |
| **Regulator** | regulator@ato.gov.au | `demo_user_regulator` | Read-only audit access |

**Organisation ID:** `demo_org_clearcompliance_v1`

**Demo password (all users):** `demo123`

To switch users, change the `X-User-Id` header or log in with email/password. The webapp defaults to Admin.

---

## Running Tests

```bash
# All tests (2,764 across 159 test files)
pnpm test

# Specific packages
pnpm --filter @clearcompliance/api-gateway test
pnpm --filter @clearcompliance/shared test
pnpm --filter @clearcompliance/webapp test

# Type checking
pnpm typecheck

# E2E tests (requires Playwright)
pnpm --filter @clearcompliance/webapp test:e2e:setup  # install browsers
pnpm test:e2e
```

---

## Common Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start API server (port 3000) |
| `pnpm dev:webapp` | Start React app (port 5173) |
| `pnpm test` | Run all test suites |
| `pnpm typecheck` | TypeScript compilation check |
| `pnpm prisma:studio` | Open database GUI |
| `pnpm demo:seed` | Seed demo organisation + users + accounts + periods |
| `pnpm demo:scenario` | Populate ledger entries from payroll/sales scenarios |
| `pnpm demo:cleanup` | Remove all demo data |
| `pnpm health` | Check API health |
| `pnpm lint` | Run ESLint |

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `Cannot find module '@clearcompliance/shared'` | Run `pnpm exec tsc -b packages/shared` |
| `Column does not exist` | Run `pnpm exec prisma db push --schema=infra/prisma/schema.prisma` |
| CORS errors in browser | Set `CORS_ORIGIN=true` in `.env` and restart API |
| Port 3000 already in use | `lsof -ti:3000 \| xargs kill` or change `PORT` in `.env` |
| Port 5173 already in use | Vite auto-increments; check terminal output for actual port |
| Prisma client out of date | Run `pnpm prisma:generate` |
| Tests failing after schema change | Run `pnpm prisma:generate && pnpm exec tsc -b packages/shared` |

---

## Project Structure

```
ClearCompliance/
├── apps/
│   ├── api-gateway/          # Fastify REST API
│   │   └── src/
│   │       ├── routes/       # 38 route modules
│   │       ├── services/     # Business logic
│   │       ├── middleware/    # Auth, rate limit, tenant isolation
│   │       └── utils/        # Helpers
│   └── webapp/               # React + Vite + TailwindCSS
│       └── src/
│           ├── pages/        # 50 pages (auth, dashboard, periods, ledger, etc.)
│           ├── components/   # Shared UI components
│           ├── contexts/     # Auth + Period providers
│           └── api/          # API client
├── packages/
│   ├── shared/               # Tax calculators, types, contracts
│   ├── plugins/              # Tax jurisdiction plugins (au-2021 through au-2025)
│   └── connectors/           # External system connectors (14 connectors)
├── desktop-app/              # Electron desktop app (see DISTRIBUTION.md)
├── infra/prisma/             # Database schema + migrations
├── fixtures/demo/            # Demo data fixtures
├── scripts/                  # Seed, cleanup, health-check
└── docs/                     # Architecture, audit, demo guides
```
