# ClearCompliance

[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-1003%20passing-brightgreen.svg)](apps/api-gateway/src)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Compliance](https://img.shields.io/badge/Spec%20Alignment-100%25-success.svg)](docs/audit/FULL_COMPLIANCE_AUDIT_S10.md)
[![CI](https://github.com/matthewdau85/ClearCompliance/actions/workflows/test.yml/badge.svg)](https://github.com/matthewdau85/ClearCompliance/actions/workflows/test.yml)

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
│   ├── shared/          # Shared types, contracts, tax calculators
│   ├── plugins/         # Tax jurisdiction plugins (au-2024, au-2025)
│   └── connectors/      # External system connectors (16 connectors)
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

**Current:** v1.3.0 GA — All gaps closed (100% spec alignment)

**Test Coverage:** 1,003 tests passing (538 api-gateway, 265 shared, 79 plugins, 83 webapp, 38 connectors)

### Core Platform
- Period management with locking, archival, and audit trail
- Double-entry ledger with hash-chained entries and Prisma-enforced immutability
- Deterministic balance recompute with golden fixtures
- Global idempotency with SHA-256 fingerprinting
- DB-level tenant isolation (16 models) and soft delete (4 models)
- OpenAPI 3.1 spec generation via @fastify/swagger

### Tax Calculations
- PAYGW withholding Scale 1 + Scale 2 (ATO NAT 1004 coefficient calculator)
- GST calculations (inclusive/exclusive with exemptions)
- Superannuation Guarantee (11.5% SG rate with capping, 2024-25)
- FBT calculator (47% rate, Type 1/Type 2 gross-up)
- HELP/SFSS debt loading with annualisation
- TaxFacade unified entry point + plugin system with SemVer

### Security & Compliance
- ED25519 cryptographically signed evidence packs
- RBAC with capability-based authorization (5 roles)
- Rate limiting per route category
- Structured error codes (11 ErrorCode values)
- Request logging middleware with auth context

### Webapp
- React 18 + Vite 5 + TailwindCSS + Recharts visualizations
- 20+ pages with collapsible sidebar navigation
- Client-side demo mode (DemoApiClient with 25 data categories, no backend required)
- Profile page with role-based gradient avatar
- JWT auth (login/signup) with startup wizard (4-step onboarding)
- UX-Compliance controls: ContextBar, GlobalSearch, HelpPanel, PeriodStateMachine
- IrreversibleActionModal, ComplianceAlert, NextActionsWidget, ReadOnlyBanner
- Regulator portal (read-only) with compliance overview

## API Endpoints

All business routes are under the `/v1/` prefix. See `/docs` for the full OpenAPI spec.

**22 route modules:** Auth, Periods, Accounts, Ledger, Tax, Allocations, Reconciliation, Evidence, Obligations, Alerts, Incidents, Connectors, BAS, Audit, Regulator Tokens, Regulator, Search, Next Actions, AI, Learn, Org Settings, Dashboard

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

# Lint and format
pnpm lint
pnpm format:check

# Type check all packages
pnpm typecheck

# Run E2E tests
pnpm test:e2e

# Docker compose (full stack)
docker compose up
```

## Environment Variables

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/clearcompliance"

# Connector credential encryption (32-byte hex, 64 chars)
# Generate with: pnpm generate-key
CONNECTOR_SECRET_KEY="your-64-char-hex-key-here"

# API (optional)
PORT=3000
HOST=0.0.0.0
```

## Notes

- This repository is **compliance-first** with production patterns
- Multi-tenant with server-enforced org scoping
- All tax calculations are deterministic and testable
- See [MVP_ROADMAP.md](docs/apgms/MVP_ROADMAP.md) for full phase plan
