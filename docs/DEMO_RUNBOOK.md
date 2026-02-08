# Demo Runbook

## Goal
Demonstrate a fully functional compliance platform with rich demo data:
- JWT authentication (signup/login) or demo mode bypass
- Startup wizard (4-step onboarding)
- Dashboard with recharts visualizations and "What Needs Doing" panel
- Period selection (quarterly default, monthly optional)
- Deterministic ledger + obligations + allocations + reconciliation
- Evidence pack generation tied to locked period
- BAS preparation, lodgement, and payment
- ClearLearn education module
- AI compliance features (anomaly detection, forecasting, chatbot)
- Regulator read-only access token flow
- Profile page with role-based gradient avatar

## Two Demo Modes

### Mode A: Full Stack (API + Database)
Requires PostgreSQL. Uses `./scripts/demo-up.sh` to seed server-side data.

```bash
./scripts/demo-up.sh          # Seeds DB, starts API on :3000
cd apps/webapp && pnpm dev     # Starts webapp on :5173
```

### Mode B: Client-Side Only (No Backend Required)
Set `VITE_DEMO_MODE=true` in `apps/webapp/.env`. The webapp uses `DemoApiClient`
which returns comprehensive mock data for all 20+ pages without any API calls.

```bash
cd apps/webapp
echo "VITE_DEMO_MODE=true" > .env
pnpm dev                       # Starts webapp on :5173
```

**DemoApiClient** provides:
- 6 periods (Q1 FY25 ARCHIVED through Q2 FY26 OPEN)
- 8 accounts (OPERATING, PAYGW, GST, SUPER, REVENUE, EXPENSE, ASSET, LIABILITY)
- 34 ledger entries across all periods
- 8 connectors (Xero, MYOB, QuickBooks, Reckon, ANZ, CommBank, NAB, Westpac)
- 3 active integrations (Xero CONNECTED, ANZ CONNECTED, CommBank PENDING)
- 8 alerts (mix of severities), 10 obligations, 4 BAS returns
- AI anomaly alerts, BAS forecasts, compliance chat history
- 5 ClearLearn courses with lessons, progress, and certificates
- Full search, audit log, and reconciliation data

## Deterministic dates
Use explicit fixture dates that sit inside the seeded period.
Never use "today"-relative fixtures.

## Suggested demo flow
1) Open webapp — Login page or demo mode dashboard
2) Signup / Login (JWT auth) or auto-enter demo mode
3) Startup wizard completes tenant profile (4 steps)
4) Dashboard — view period status donut, alert bar chart, tax balances, "What Needs Doing"
5) Navigate sidebar: Periods, Ledger, Accounts, Tax Calculator
6) View obligations, allocations, reconciliation with charts
7) Lock period and generate evidence pack
8) Show BAS preparation and lodgement flow
9) Open ClearLearn — browse courses, track progress
10) Open AI Intelligence — anomaly detection, BAS forecasting, chatbot
11) Show Integrations page — 8 connectors, 3 active integrations
12) Profile page — role-based gradient avatar, user info, security
13) Regulator portal mode (read-only token)

## Stress testing
- Rerun seed and confirm idempotency
- Attempt duplicate submissions with same idempotency key
- Attempt cross-tenant access and confirm 403/404
- Lock period and confirm immutability
- Verify evidence pack checksums
- Run `./scripts/demo-edgecases.sh` (9 negative test scenarios)
- Run `./scripts/demo-stress.sh all` (idempotency, evidence, concurrency)

## Edge cases to demonstrate
- Period rollover
- Lock/reopen behavior (predictable)
- Missing connector events -> obligations still deterministic (with empty inputs)
- Redaction in stored responses
- Rate limiting (429 responses after rapid requests)
- Cross-tenant isolation (empty results, not errors)
