# Architecture

> **Last verified:** 24 February 2026 | **Codebase:** v1.41.0 | **Status:** Content verified

ClearCompliance is an Australian PAYGW and GST compliance platform with deterministic calculations, period locking, and compliance-focused evidence packs.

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
│  │  (PAYGW/GST/Super)  │ │  (Hash-chained) │ │  (Crypto-signed packs)  │   │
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

React 18 single-page application with:
- **Framework**: Vite 5, TailwindCSS 3.4
- **State**: React Query (TanStack Query)
- **Routing**: React Router v6

Key pages:
- Dashboard - Overview with stats and quick actions
- Periods - List and manage accounting periods
- Period Detail - Lock/reopen, reconciliation status
- Ledger - View entries with filtering
- Evidence - Generate and download evidence packs

### API Gateway (`apps/api-gateway/`)

Fastify 4.29 REST API with:
- **Validation**: Zod schemas for request/response
- **Database**: Prisma 5.22 with PostgreSQL
- **Security**: Rate limiting, CORS, input validation

Services:
- `periodService` - Period CRUD, locking, reopening
- `ledgerService` - Entry posting with tax account rules
- `allocationService` - Calculate and execute allocations
- `reconciliationService` - Compare expected vs actual
- `evidenceService` - Generate evidence packs
- `taxCalculationService` - PAYGW/GST/Super calculations
- `auditLogService` - Hash-chained audit trail

### Shared Package (`packages/shared/`)

Shared TypeScript code:
- **Tax Calculators**: PAYGW, GST, Super with ATO tables
- **Contracts**: Zod schemas for API validation
- **Evidence**: Verifier for evidence pack integrity
- **Utils**: Hashing, canonical JSON, money formatting

## Data Model

### Core Entities

```
Organisation (tenant)
  └── Account (chart of accounts)
       └── LedgerEntry (transactions)
  └── Period (accounting period)
       └── PeriodSnapshot (immutable lock state)
  └── AuditLog (hash-chained events)
  └── ConnectorCredential (encrypted)
```

### Key Tables

| Table | Purpose |
|-------|---------|
| Organisation | Multi-tenant isolation |
| Account | Chart of accounts with tax designation |
| Period | Accounting periods (QUARTERLY/MONTHLY) |
| LedgerEntry | Double-entry transactions |
| PeriodSnapshot | Immutable state at period lock |
| AuditLog | Hash-chained audit events |
| IdempotencyRecord | Duplicate request detection |
| ConnectorCredential | Encrypted external credentials |

## Key Patterns

### Multi-Tenancy

Server-enforced organisation scoping:
- All queries filtered by `organisationId`
- Extracted from auth context (headers in dev)
- No endpoint accepts orgId from clients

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
| PORT | No | API port (default: 3000) |
| HOST | No | API host (default: 0.0.0.0) |
| NODE_ENV | No | Environment (development/production) |

## Testing

### Unit Tests

Vitest for unit and integration tests:
- 1,422 tests in api-gateway (93 files)
- 504 tests in shared (26 files)
- 439 tests in plugins (6 files)
- 286 tests in webapp (28 files)
- 113 tests in connectors (6 files)
- 2,764 tests total across 159 files
- Mocked Prisma client

### E2E Tests

Playwright for end-to-end:
- Smoke tests for critical paths
- Full flow tests for compliance scenarios

## Future Considerations

### Scalability

- Read replicas for reporting
- Redis for session/cache
- Queue for async processing

### Compliance

- SOC 2 Type II controls
- GDPR data residency
- Audit log retention

### Integrations

- Xero connector
- MYOB connector
- ATO API integration
