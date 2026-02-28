# Local Prototyping

Two modes for local development on Windows 11 + WSL2.

## Mode A: Real (Default)

Full stack with API + PostgreSQL + Redis + Webapp. Data persists across restarts.

### Prerequisites

- Docker Desktop (with WSL2 backend enabled)
- Node.js 20+, pnpm 9.15+
- Ports available: 5432 (DB), 6379 (Redis), 3000 (API), 5173 (Webapp)

### Quick Start

```bash
pnpm dev:real
```

This single command will:
1. Start PostgreSQL and Redis in Docker
2. Generate Prisma client
3. Deploy database migrations
4. Start API gateway on http://localhost:3000
5. Start webapp on http://localhost:5173

Press `Ctrl+C` to stop API + webapp. Docker containers keep running.

### Manual Start (Two Terminals)

If you prefer separate terminals:

```bash
# Terminal 1: Database
pnpm db:up

# Terminal 1: Migrations
pnpm prisma:deploy

# Terminal 1: API
pnpm dev

# Terminal 2: Webapp (real mode)
VITE_DEMO_MODE=false pnpm dev:webapp
```

### Seed Demo Data

After the first start, populate with demo data:

```bash
pnpm demo:seed
```

### Health Checks

```bash
# Database
docker compose -f docker-compose.dev.yml exec db pg_isready -U clearcompliance

# API
curl http://localhost:3000/health

# Webapp
curl -s http://localhost:5173 | head -5
```

---

## Mode B: Mock (No Backend)

Webapp only, using the built-in DemoApiClient. No Docker, no API, no database.

### Quick Start

```bash
pnpm dev:mock
```

Opens http://localhost:5173 with comprehensive mock data:
- 6 periods, 8 accounts, 34 ledger entries, 4 BAS returns
- 17 connectors, 3 active integrations, 10 obligations
- AI anomaly alerts, BAS forecasts, compliance chatbot
- 20 ClearLearn courses (62 lessons) across 4 modules, with progress and certificates
- Real-time tax set-aside on every transaction import (auto-sweep to trust accounts)
- PayTo agreements, outbound payments, trust accounts
- Full BAS workflow (5-step guided lodgment)
- Team management, billing, audit logs

### How It Works

`VITE_DEMO_MODE=true` causes `ApiProvider` to return `DemoApiClient` instead of the real `ApiClient`. All API methods are overridden with static/mutable mock data. Mutations (allocations, reconciliation, BAS prepare/lodge) persist in memory until page refresh. Use "Reset Demo Data" in Settings to restore pristine state.

---

## When to Use Which

| Scenario | Mode |
|----------|------|
| UI prototyping and layout work | Mock |
| Testing API integrations | Real |
| Demoing to stakeholders | Mock |
| Testing auth flows (signup/login/JWT) | Real |
| Working on DemoApiClient data | Mock |
| Testing Prisma queries or migrations | Real |
| Offline / no Docker available | Mock |

---

## Script Reference

| Command | Description |
|---------|-------------|
| `pnpm dev:real` | Start everything (Docker + API + Webapp) |
| `pnpm dev:mock` | Start webapp only with mock data |
| `pnpm dev` | Start API gateway only |
| `pnpm dev:webapp` | Start webapp only (uses current .env) |
| `pnpm db:up` | Start PostgreSQL + Redis containers |
| `pnpm db:down` | Stop containers (data preserved) |
| `pnpm db:reset` | Stop containers, delete volumes, restart fresh |
| `pnpm prisma:deploy` | Apply pending migrations (non-interactive) |
| `pnpm prisma:migrate` | Create + apply migration (interactive) |
| `pnpm prisma:studio` | Open Prisma Studio GUI |
| `pnpm demo:seed` | Seed database with demo data |

---

## Production Safety

Mock mode cannot ship to production:
- `VITE_DEMO_MODE` is only set in `apps/webapp/.env` (gitignored)
- The production Dockerfile does not set `VITE_DEMO_MODE`
- When undefined, `import.meta.env.VITE_DEMO_MODE !== 'true'` evaluates to false
- `ApiProvider` defaults to real `ApiClient` unless explicitly in demo mode

---

## Troubleshooting

### Docker not running

```
ERROR: Database failed to start after 30 seconds.
```

Fix: Start Docker Desktop, ensure WSL2 integration is enabled.

```bash
docker info    # Should show Server version
```

### Port 5432 already in use

Another PostgreSQL instance is running.

```bash
# Find what's using the port
lsof -i :5432

# Or change the port in docker-compose.dev.yml
ports:
  - '5433:5432'  # Map to 5433 instead

# Then update .env
DATABASE_URL=postgresql://clearcompliance:clearcompliance@localhost:5433/clearcompliance
```

### Port 3000 already in use

```bash
lsof -i :3000
kill <PID>     # Or change PORT in .env
```

### API cannot connect to database

```bash
# Verify DB is running
docker compose -f docker-compose.dev.yml ps

# Verify connection string
cat .env | grep DATABASE_URL

# Expected: postgresql://clearcompliance:clearcompliance@localhost:5432/clearcompliance
```

### Webapp shows mock data in real mode

Check that `VITE_DEMO_MODE` is not set to `true`:

```bash
cat apps/webapp/.env | grep VITE_DEMO_MODE
```

If using `pnpm dev:real`, the script overrides this with `VITE_DEMO_MODE=false`.

### Migrations fail

```bash
# Reset database completely
pnpm db:reset

# Wait for DB, then deploy
sleep 5
pnpm prisma:deploy
```

### WSL2 networking issues

If `localhost` doesn't resolve from Windows to WSL2:

```bash
# Get WSL2 IP
hostname -I | awk '{print $1}'

# Use that IP instead of localhost in browser
```
