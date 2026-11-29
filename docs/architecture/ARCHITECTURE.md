# Architecture

> **Last verified:** 28 February 2026 | **Codebase:** v1.42.0 | **Status:** Content verified

ClearCompliance is an Australian tax compliance automation platform covering all 9 tax types (PAYGW, GST, Super, FBT, PAYGI, FTC, WET, LCT, Medicare Levy) with deterministic calculations, period locking, and compliance-focused evidence packs.

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              ClearCompliance                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐     ┌─────────────────────────────────────────────────┐   │
│  │   Webapp    │     │                  API Gateway                     │   │
│  │  (React)    │────▶│                  (Fastify)                       │   │
│  │  Port 5173  │     │                  Port 3000                       │   │
│  └─────────────┘     └─────────────────────────────────────────────────┘   │
│                                        │                                    │
│                      ┌─────────────────┼─────────────────┐                 │
│                      │                 │                 │                 │
│                      ▼                 ▼                 ▼                 │
│  ┌─────────────────────┐ ┌─────────────────┐ ┌─────────────────────────┐   │
│  │   Tax Calculators   │ │     Ledger      │ │    Evidence Generator   │   │
│  │    (9 tax types)    │ │  (Hash-chained) │ │  (ED25519-signed packs) │   │
│  └─────────────────────┘ └─────────────────┘ └─────────────────────────┘   │
│                                        │                                    │
│                                        ▼                                    │
│                      ┌─────────────────────────────────────┐               │
│                      │           PostgreSQL                 │               │
│                      │     (Prisma ORM, Multi-tenant)       │               │
│                      └─────────────────────────────────────┘               │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Components

### Webapp (`apps/webapp/`)

React 19 single-page application with:
- **Framework**: Vite 7, TailwindCSS 3.4
- **State**: React Query (TanStack Query)
- **Routing**: React Router v6

50+ pages including:
- Dashboard with onboarding progress, stats, and quick actions
- Periods — list, create, lock, reopen, archive
- Period Detail — reconciliation, BAS, evidence, allocations
- Ledger — entries with filtering, sorting, export
- BAS Workflow — multi-step BAS preparation and lodgement
- AI — anomaly detection, forecasting, chatbot, NL search, categorization
- Integrations — connector management with OAuth flows
- Settings — org settings, team management, SSO, MFA, billing
- Startup Wizard — 6-step guided onboarding
- ClearLearn — education courses, certificates, progress tracking
- Outbound Payments — PayTo agreements, trust accounts, payment automation

### API Gateway (`apps/api-gateway/`)

Fastify 5.7.4 REST API with:
- **Validation**: Zod schemas for request/response
- **Database**: Prisma 5.22 with PostgreSQL
- **Security**: Rate limiting, CORS, input validation

Business endpoints across 38 route modules. (Endpoint count removed: this file said 244, README said 158 — neither verified; recount needed before re-adding a number.)

Services:
- `authService` - JWT authentication, refresh tokens, MFA (TOTP), session management
- `periodService` - Period CRUD, locking, reopening, archival
- `ledgerService` - Entry posting with tax account rules, hash chaining
- `allocationService` - Calculate and execute allocations from payroll
- `reconciliationService` - Compare expected vs actual tax balances
- `evidenceService` - Generate cryptographically signed evidence packs
- `taxCalculationService` - PAYGW/GST/Super/FBT calculations
- `basService` - BAS return lifecycle (DRAFT/LODGED/PAID), 14-field manual overrides
- `auditLogService` - Hash-chained audit trail
- `connectorService` - 17 integration connectors (Xero, MYOB, KeyPay, banks, ATO)
- `organisationService` - Org settings, team management, SSO
- `billingService` - Plans, subscriptions, invoicing
- `outboundPaymentService` - PayTo agreements, trust accounts, ATO payment routing
- `aiService` - Anomaly detection, BAS forecasting, NL search, chatbot, categorization
- `learnService` - ClearLearn education courses, certificates, progress
- `sbrService` - STP Phase 2, SBR2 XML serialization
- `notificationService` - Alerts, notification preferences, polling

### Shared Package (`packages/shared/`)

Shared TypeScript code:
- **Tax Calculators**: PAYGW, GST, Super, FBT, PAYGI, FTC, WET, LCT, Medicare Levy
- **Contracts**: Zod schemas for API request/response validation
- **RBAC**: 6 roles, 49 actions capability matrix
- **Evidence**: Verifier for evidence pack integrity (ED25519 signatures)
- **Utils**: Hashing, canonical JSON, money formatting

## Data Model

### Core Entities (45 Prisma models)

```
Organisation (tenant)
  └── Account (chart of accounts)
       └── LedgerEntry (transactions)
  └── Period (accounting period)
       └── PeriodSnapshot (immutable lock state)
       └── BasReturn (BAS lifecycle)
  └── ConnectorCredential (encrypted)
  └── PayToAgreement / PayToPayment
  └── OutboundPayment / TrustHold
  └── AuditLog (hash-chained events)
```

### Key Tables

| Table | Purpose |
|-------|---------|
| Organisation | Multi-tenant isolation (34 models tenant-scoped) |
| Account | Chart of accounts with tax designation |
| Period | Accounting periods (QUARTERLY/MONTHLY) |
| LedgerEntry | Double-entry transactions (immutable) |
| BasReturn | BAS return lifecycle (DRAFT/LODGED/PAID) |
| PeriodSnapshot | Immutable state at period lock |
| AuditLog | Hash-chained audit events (immutable) |
| IdempotencyRecord | Duplicate request detection |
| ConnectorCredential | AES-256-GCM encrypted credentials |
| PayToAgreement | PayTo bilateral agreement management |
| OutboundPayment | ATO payment automation |

## Key Patterns

### Multi-Tenancy

Server-enforced organisation scoping via Prisma middleware:
- 34 models auto-scoped by `organisationId`
- Extracted from JWT auth context (header fallback in dev)
- No endpoint accepts orgId from clients
- Middleware stack: immutability -> soft delete -> tenant isolation

### One-Way Tax Accounts

Designated tax accounts enforce controlled fund flow:
```typescript
// Deposits allowed from any entry type
if (amountCents > 0) return { allowed: true };

// Withdrawals only via BAS_PAYMENT
if (entryType === 'BAS_PAYMENT') return { allowed: true };

// All other withdrawals blocked
return { allowed: false, reason: 'Only BAS payments can withdraw' };
```

### Hash-Chained Ledger

Each entry links to previous via SHA-256:
```typescript
const hashInput = canonicalJson({
  previousHash,
  entryType,
  amountCents,
  accountId,
  periodId,
  timestamp,
});
const hash = sha256(hashInput);
```

### Period Locking

Reconciliation-gated with force override:
1. Calculate expected allocations from payroll
2. Compare to actual tax account balances
3. Block lock if variance exceeds threshold (1%)
4. Allow force lock with audit trail

### Evidence Packs

Cryptographically signed bundles:
```typescript
{
  manifest: {
    periodId, generatedAt, hash, previousHash,
    entryCount, snapshotHash
  },
  entries: [...],      // All period entries
  snapshot: {...},     // Period state at lock
  signatures: [...]    // Verification signatures
}
```

## Security

### Input Validation

All inputs validated with Zod:
- Request bodies, query params, path params
- Type coercion and sanitization
- Detailed error messages

### Rate Limiting

Per-endpoint rate limits:
- Default: 100 requests/minute
- Sensitive endpoints: 10 requests/minute

### Encryption

AES-256-GCM for sensitive data:
- Connector credentials
- API keys and tokens

### Audit Trail

Hash-chained audit log:
- All mutations logged
- Tamper-evident chain
- Includes actor, action, target

## Deployment

### Development

```bash
# Start database
docker-compose -f docker-compose.dev.yml up -d

# Run migrations
pnpm prisma:migrate

# Start API
pnpm dev

# Start webapp
cd apps/webapp && pnpm dev
```

### Production

```bash
# Build and start all services
docker-compose up -d

# Run migrations
docker-compose --profile migrate up migrate
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| DATABASE_URL | Yes | PostgreSQL connection string |
| CONNECTOR_SECRET_KEY | Yes | 32-byte hex encryption key |
| JWT_SECRET | Yes | JWT signing secret |
| REFRESH_TOKEN_SECRET | Yes | Refresh token signing secret |
| ANTHROPIC_API_KEY | No | Claude API key (AI features degrade gracefully without) |
| PORT | No | API port (default: 3000) |
| HOST | No | API host (default: 0.0.0.0) |
| NODE_ENV | No | Environment (development/production) |
| LOG_LEVEL | No | Logging level (default: info) |

## Testing

### Unit Tests

Vitest for unit and integration tests:
- 1,441 tests in api-gateway (95 files)
- 504 tests in shared (26 files)
- 509 tests in plugins (10 files)
- 286 tests in webapp (28 files)
- 113 tests in connectors (6 files)
- 2,853 tests total across 165 files
- Mocked Prisma client

### E2E Tests

Playwright for end-to-end:
- Smoke tests for critical paths
- Full flow tests for compliance scenarios

## Roadmap

### Near-Term

- AWS KMS envelope encryption (migration architecture documented)
- SOC 2 Type I audit (readiness assessment complete)
- External penetration test (RFP prepared)
- S3 Object Lock for backup immutability (architecture documented)

### Scalability

- Read replicas for reporting queries
- Redis for distributed rate limiting and session cache
- Queue-based async processing for evidence generation
