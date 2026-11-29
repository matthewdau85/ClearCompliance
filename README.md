# ClearCompliance

[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-2853%20passing-brightgreen.svg)](apps/api-gateway/src)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Compliance](https://img.shields.io/badge/Spec%20Alignment-98%25-yellow.svg)](docs/audit/FULL_COMPLIANCE_AUDIT_S10.md)
[![CI](https://github.com/matthewdau85/ClearCompliance/actions/workflows/test.yml/badge.svg)](https://github.com/matthewdau85/ClearCompliance/actions/workflows/test.yml)

Australian PAYGW and GST compliance platform with deterministic calculations, period locking, and compliance-focused evidence packs. Available as a web application, standalone desktop app, or mobile app (iOS/Android).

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

# Start API server (Terminal 1)
pnpm dev

# Start webapp (Terminal 2)
cd apps/webapp && pnpm dev
```

See [docs/QUICKSTART.md](docs/QUICKSTART.md) for Docker and desktop app options.

## Project Structure

```
ClearCompliance/
├── apps/
│   ├── api-gateway/     # Fastify REST API (port 3000)
│   └── webapp/          # React + Vite frontend (port 5173)
├── packages/
│   ├── shared/          # Shared types, contracts, tax calculators
│   ├── plugins/         # Tax jurisdiction plugins (au-2021 through au-2025)
│   └── connectors/      # External system connectors (17 connectors)
├── desktop-app/         # Electron desktop app (embedded PG + API + webapp)
├── mobile-app/          # Capacitor mobile app (iOS + Android)
├── infra/
│   └── prisma/          # Database schema and migrations
├── fixtures/            # Demo data fixtures
├── scripts/             # Operational scripts
├── tests/               # E2E and load tests
└── docs/                # Documentation
```

## Documentation

- **Quick start:** [docs/QUICKSTART.md](docs/QUICKSTART.md)
- **Architecture:** [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md)
- **API reference:** [docs/architecture/API_REFERENCE.md](docs/architecture/API_REFERENCE.md)
- **Desktop distribution:** [docs/operations/DISTRIBUTION.md](docs/operations/DISTRIBUTION.md)
- **Windows installer:** [docs/operations/WINDOWS_INSTALLER.md](docs/operations/WINDOWS_INSTALLER.md)
- **Mobile apps:** [docs/operations/MOBILE_APPS.md](docs/operations/MOBILE_APPS.md)
- **Demo guide:** [docs/demo/DEMO_GUIDE.md](docs/demo/DEMO_GUIDE.md)
- **Full index:** [docs/INDEX.md](docs/INDEX.md)

## Status

**Current:** v1.42.0 — 98% spec alignment (1 critical gap remaining: ATO-certified tax data — see docs/audit/FULL_COMPLIANCE_AUDIT_S10.md)

**Test Coverage:** 2,853 tests passing across 165 files

| Package | Tests | Files |
|---------|-------|-------|
| api-gateway | 1,441 | 95 |
| shared | 504 | 26 |
| plugins | 509 | 10 |
| webapp | 286 | 28 |
| connectors | 113 | 6 |

### Core Platform
- Period management with locking, archival, and audit trail
- Double-entry ledger with hash-chained entries and Prisma-enforced immutability
- Deterministic balance recompute with golden fixtures
- Global idempotency with SHA-256 fingerprinting
- Tenant isolation enforced by Prisma middleware (36 models, default-deny); Postgres RLS policies exist on all tenant tables but are fail-open until activation — TFN paths are DB-enforced today (see docs/assessments/GAP4_RLS_TFN_CLOSURE.md). Soft delete (4 models)
- OpenAPI 3.1 spec generation via @fastify/swagger
- Multi-organisation support with agent client switching

### Tax Calculations
- PAYGW withholding Scale 1 + Scale 2 (ATO NAT 1004 coefficient calculator)
- GST calculations (inclusive/exclusive with exemptions)
- Superannuation Guarantee (12% SG rate with capping, 2025-26)
- FBT calculator (47% rate, Type 1/Type 2 gross-up)
- HELP/SFSS debt loading with annualisation
- TaxFacade unified entry point + plugin system with SemVer

### Security & Compliance
- JWT authentication (access + refresh tokens) with bcrypt password hashing
- ED25519 cryptographically signed evidence packs
- RBAC with capability-based authorization (6 roles: OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, SYSTEM)
- Rate limiting per route category
- Structured error codes (11 ErrorCode values)
- Request logging middleware with auth context

### Payments & Trust
- PayTo mandate management (create, activate, suspend, revoke)
- PayTo payment processing (submit, settle, reverse)
- Trust account management with fund tracking
- BAS preparation, lodgment, and auto-payment

### AI Features
- Anomaly detection (Z-score analysis on PAYGW rates and GST amounts)
- BAS forecasting (linear regression on historical locked periods)
- Natural language search (Claude API with keyword fallback)
- Smart transaction categorization
- Compliance chatbot with organisation context
- All features gracefully degrade without ANTHROPIC_API_KEY

### ClearLearn Education Module
- 20 built-in courses (62 lessons) covering ATO debt prevention, platform mastery, tax fundamentals, and compliance best practices
- ATO tax debt prevention courses prominently placed (DPNs, GIC, payment plans, set-aside best practices)
- Lesson progress tracking with quiz scoring
- Certificate generation on course completion

### Webapp
- React 19 + Vite 7 + TailwindCSS + Recharts visualizations
- 50 pages with collapsible sidebar navigation
- JWT auth (login/signup) with 5-step startup wizard (progress indicator, skip links, sample data)
- Client-side demo mode (DemoApiClient with 25+ data categories, no backend required)
- Interactive guided tour with spotlight overlay
- Regulator portal (read-only) with compliance overview
- Organisation switcher for tax agents

### Team & Billing
- Team management (invite members, update name/role, clickable member cards with edit modal)
- Mock billing page with plan info, usage stats, invoice history
- Mock email service with 5 templates (welcome, invite, password reset, BAS lodged, compliance alert)
- Account lockout (5-attempt limit, 15min cooldown)
- Session revocation on password change

### Exports
- Ledger CSV export
- Audit Log CSV export
- BAS HTML print export (ATO-style print-ready view)
- Evidence pack listing with verification status

### Desktop App
- Standalone Electron application with embedded PostgreSQL
- NSIS installer for Windows, AppImage/deb for Linux, DMG for macOS
- Auto-migrations on launch, persistent secrets, persistent data
- System tray with context menu, close-to-tray, launch at startup
- Windows toast notifications for alerts, deadlines, and payment events
- Desktop settings (tray, auto-start, notifications, quiet hours) in Settings page
- See [docs/operations/DISTRIBUTION.md](docs/operations/DISTRIBUTION.md) and [docs/operations/WINDOWS_INSTALLER.md](docs/operations/WINDOWS_INSTALLER.md)

### Mobile App
- Capacitor 6 native shell for iOS and Android
- Same React webapp, pointing to production API
- Push notifications, splash screen, secure preferences
- See [docs/operations/MOBILE_APPS.md](docs/operations/MOBILE_APPS.md)

## API Endpoints

HTTP endpoints across 38 route modules, all under the `/v1/` prefix. (Endpoint count removed: README said 158, ARCHITECTURE.md said 244, a regex count suggested 253 — none verified; recount needed before re-adding a number.)

**Route modules:** Auth, MFA, Periods, Accounts, Ledger, Tax, Allocations, Reconciliation, Evidence, Obligations, Alerts, Incidents, Connectors, BAS, Audit, Regulator Tokens, Regulator, Search, Next Actions, AI, Learn, Org Settings, Organisations, Agent Clients, PayTo, Trust Accounts, Outbound Payments, ATO Monitor, Team, Billing, Ingest Sweep, Demo, SBR, SLA, SSO, STP, Sync Status, User Preferences

See `/docs` on a running server for the full OpenAPI spec.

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

# Build desktop app (from WSL targeting Windows)
cd desktop-app && ./scripts/clean-build.sh win
```

## Environment Variables

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/clearcompliance"

# Security
JWT_SECRET="min-32-char-secret-for-production"
CONNECTOR_SECRET_KEY="your-64-char-hex-key-here"
EVIDENCE_SIGNING_KEY="base64-ed25519-private-key"

# API
PORT=3000
HOST=0.0.0.0
CORS_ORIGIN=true

# Optional AI features
ANTHROPIC_API_KEY="sk-ant-..."
```

## Notes

- This repository is **compliance-first** with production patterns
- Multi-tenant with server-enforced org scoping
- All tax calculations are deterministic and testable
- See [CHANGELOG.md](CHANGELOG.md) for release history

## Packaging

- Windows EXE installer: `cd desktop-app && ./scripts/clean-build.sh win`
- macOS DMG: `cd desktop-app && ./scripts/clean-build.sh mac`
- Linux AppImage: `cd desktop-app && ./scripts/clean-build.sh linux`
- Mobile build + native sync: `cd mobile-app && npm run build`
- See [docs/operations/WINDOWS_INSTALLER.md](docs/operations/WINDOWS_INSTALLER.md) and [docs/operations/MOBILE_APPS.md](docs/operations/MOBILE_APPS.md)
