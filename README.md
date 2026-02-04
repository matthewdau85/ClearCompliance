# ClearCompliance

[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-373%20passing-brightgreen.svg)](apps/api-gateway/src)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Phase Progress](https://img.shields.io/badge/MVP%20Progress-Phase%20X%20Complete-success.svg)](docs/apgms/MVP_ROADMAP.md)

Australian PAYGW and GST compliance platform with deterministic calculations, period locking, and regulator-grade evidence packs.

## Quick Start

```bash
# Install dependencies
pnpm install

# Generate Prisma client
pnpm prisma:generate

# Run database migrations
pnpm prisma:migrate

# Seed demo data
pnpm demo:seed

# Start API server
pnpm dev

# Start webapp (in another terminal)
cd apps/webapp && pnpm dev
```

## Project Structure

```
ClearCompliance/
├── apps/
│   ├── api-gateway/     # Fastify REST API (port 3000)
│   └── webapp/          # React + Vite frontend (port 5173)
├── packages/
│   └── shared/          # Shared types, contracts, tax calculators
├── infra/
│   └── prisma/          # Database schema and migrations
├── scripts/             # Operational scripts
└── docs/                # Documentation
```

## Documentation

- **Product docs:** [docs/apgms/README.md](docs/apgms/README.md)
- **Demo runbook:** [docs/DEMO_RUNBOOK.md](docs/DEMO_RUNBOOK.md)
- **Architecture:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Decisions:** [docs/DECISIONS.md](docs/DECISIONS.md)

## Status

**Current Phase:** Phase X Complete (Operations + Documentation)

**Implemented Features:**

### Core Platform
- Period management with locking/reopening and audit trail
- Double-entry ledger with hash-chained entries
- Deterministic balance recompute with golden fixtures
- Global idempotency with SHA-256 fingerprinting
- Transaction-based duplicate detection

### Tax Calculations
- PAYGW withholding (ATO 2024/25 tax tables)
- GST calculations (inclusive/exclusive)
- Superannuation Guarantee (12% SG rate)
- Plugin system for tax calculation providers

### Allocation Engine
- Calculate expected tax obligations from payroll
- One-way tax account enforcement (deposits allowed, only BAS_PAYMENT can withdraw)
- Execute allocations with full audit trail

### Reconciliation Engine
- Compare expected vs actual allocations
- Variance threshold checking (default 1%)
- Block period locking if under-allocated
- Force lock with audit trail

### Evidence & Audit
- Cryptographically signed evidence packs
- Hash-chained audit logs
- Immutable period snapshots
- Encrypted connector credentials

### Webapp
- React 18 + Vite 5 + TailwindCSS
- Dashboard with stats and quick actions
- Period management with lock/reopen
- Ledger viewer with filtering
- Evidence pack generation and download
- Toast notifications and error boundaries

**Test Coverage:** 373 tests passing (174 in api-gateway, 199 in shared)

## API Endpoints

### Health & Auth
- `GET /health` - Service health check

### Periods
- `GET /periods` - List periods
- `GET /periods/:id` - Get period details
- `POST /periods` - Create period
- `POST /periods/:id/lock` - Lock period (validates reconciliation)
- `POST /periods/:id/reopen` - Reopen period (requires reason)

### Ledger
- `GET /ledger/entries?periodId=` - List entries for period
- `POST /ledger/entries` - Post entry (validates tax account rules)

### Allocations
- `POST /allocations/calculate` - Calculate expected allocations
- `POST /allocations/execute` - Execute allocation entries
- `GET /allocations/balances` - Tax account balances

### Reconciliation
- `POST /reconciliation/reconcile` - Run reconciliation
- `GET /reconciliation/:periodId` - Get reconciliation status
- `GET /reconciliation/:periodId/can-lock` - Check lock eligibility

### Evidence
- `POST /evidence/generate` - Generate evidence pack

### Tax Calculations
- `POST /tax/calculate` - Calculate PAYGW/GST/Super

## Key Concepts

### One-Way Tax Accounts
Designated tax accounts enforce controlled fund flow:
- Any entry type can deposit funds
- Only `BAS_PAYMENT` can withdraw
- Prevents accidental misuse of tax withholdings

### Period Locking
Periods require reconciliation before locking:
- All expected taxes must be allocated
- Variance must be within threshold
- Force lock available with audit trail

### Evidence Packs
Cryptographically signed bundles for auditors:
- All ledger entries for the period
- Immutable period snapshot
- Hash chain verification
- Manifest with integrity proofs

## Development

```bash
# Run all tests
pnpm test

# Run E2E tests
pnpm test:e2e

# Type check all packages
pnpm typecheck

# Build webapp
cd apps/webapp && pnpm build
```

## Environment Variables

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/clearcompliance"

# Encryption (32 bytes, base64 encoded)
ENCRYPTION_KEY="your-encryption-key-here"

# API (optional)
PORT=3000
HOST=0.0.0.0
```

## Notes

- This repository is **MVP-first** with production patterns
- Multi-tenant with server-enforced org scoping
- All tax calculations are deterministic and testable
- See [MVP_ROADMAP.md](docs/apgms/MVP_ROADMAP.md) for full phase plan
