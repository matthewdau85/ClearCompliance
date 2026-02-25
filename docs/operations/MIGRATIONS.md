# Database Migrations

> **Last verified:** 24 February 2026 | **Codebase:** v1.41.0 | **Status:** Content verified

This document describes the migration strategy and all migrations for ClearCompliance.

---

## Migration Strategy

### Tools

- **Prisma Migrate:** Declarative schema-based migrations
- **Schema file:** `infra/prisma/schema.prisma`

### Commands

```bash
# Generate migration from schema changes
pnpm prisma:migrate

# Apply migrations in production
pnpm exec prisma migrate deploy --schema=infra/prisma/schema.prisma

# Generate Prisma client
pnpm prisma:generate

# Reset database (development only)
pnpm exec prisma migrate reset --schema=infra/prisma/schema.prisma
```

### Principles

1. **Forward-only:** No rollback migrations (use new migrations to fix issues)
2. **Additive preferred:** Add columns/tables, avoid removing/renaming
3. **Data preservation:** Never delete production data without explicit backup
4. **Test first:** Run migrations on test database before production

---

## Migration History

### Initial Schema (implicit)

Created initial models:
- `Organisation`
- `User` (with `Role` enum)
- `Period` (with `PeriodType`, `PeriodStatus` enums)
- `PeriodSnapshot`

### 20260128175808_add_ledger_and_accounts

**Phase B: Ledger + Accounts**

Added:
- `Account` model with `AccountType` enum
- `LedgerEntry` model with `LedgerEntryType` enum
- Relationships: LedgerEntry -> Account, LedgerEntry -> Period

```sql
CREATE TABLE "accounts" (...)
CREATE TABLE "ledger_entries" (...)
```

### 20260128193224_add_idempotency_record

**Phase C: Idempotency + Dedup**

Added:
- `IdempotencyRecord` model for request deduplication
- Unique constraint on (organisationId, requestFingerprint)
- TTL field for cleanup

```sql
CREATE TABLE "idempotency_records" (...)
CREATE UNIQUE INDEX "idempotency_unique_fingerprint" ...
```

### 20260129004425_add_connector_credentials_and_audit_log

**Phase E: Encrypted Credentials + Audit**

Added:
- `ConnectorCredential` model with encrypted secrets
- `AuditLog` model with hash chaining fields

```sql
CREATE TABLE "connector_credentials" (...)
CREATE TABLE "audit_logs" (...)
```

### 20260130190000_add_request_id_to_audit_log

**Phase F: Request Correlation**

Added:
- `requestId` column to `AuditLog` for request correlation
- Index on `requestId` for efficient lookups

```sql
ALTER TABLE "audit_logs" ADD COLUMN "requestId" TEXT;
CREATE INDEX "audit_logs_requestId_idx" ...
```

### 20260130200000_add_regulator_tokens

**Phase H: Regulator Tokens**

Added:
- `RegulatorToken` model for time-limited regulator access
- Token hash storage (never plaintext)
- Expiry, revocation, and usage tracking

```sql
CREATE TABLE "regulator_tokens" (...)
CREATE UNIQUE INDEX "regulator_tokens_tokenHash_key" ...
```

---

## Schema Overview

### Current Models

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `Organisation` | Tenant container | id, name |
| `User` | System users | id, email, role, organisationId |
| `Period` | Accounting periods | id, periodType, status, version |
| `PeriodSnapshot` | Locked period hashes | periodId, rootHash |
| `Account` | Chart of accounts | id, code, accountType |
| `LedgerEntry` | Financial entries | id, amountCents, entryType |
| `IdempotencyRecord` | Request dedup | requestFingerprint, responseBodyJson |
| `ConnectorCredential` | External API creds | id, encryptedSecret, keyVersion |
| `AuditLog` | Audit trail | id, currentHash, previousHash |
| `RegulatorToken` | Regulator access | id, tokenHash, expiresAt |

### Enums

| Enum | Values |
|------|--------|
| `Role` | OWNER, ADMIN, MEMBER, REGULATOR_READONLY, SYSTEM |
| `PeriodType` | QUARTERLY, MONTHLY |
| `PeriodStatus` | OPEN, LOCKED |
| `AccountType` | OPERATING, TAX_OBLIGATION, REVENUE, EXPENSE, ASSET, LIABILITY |
| `LedgerEntryType` | FUNDING_ALLOCATED, PAYROLL_GROSS, PAYGW_WITHHELD, GST_COLLECTED, GST_PAID, BAS_PAYMENT, ADJUSTMENT, REVERSAL |

---

## Data Retention

### Retention Policies (MVP Defaults)

| Data Type | Retention | Notes |
|-----------|-----------|-------|
| Audit logs | 12 months | Immutable, hash-chained |
| Evidence packs | 24 months | Or until tenant deletion |
| Regulator tokens | 7 days default | Max 30 days |
| Idempotency records | 24 hours | Auto-cleanup |

### Cleanup Strategy

- `IdempotencyRecord`: Background job deletes expired records (expiresAt < now)
- Evidence packs: Manual deletion with audit trail
- Audit logs: No automatic deletion (compliance requirement)

---

## Production Migration Checklist

Before running migrations in production:

1. [ ] Backup database
2. [ ] Test migration on staging/clone
3. [ ] Check for data-dependent changes
4. [ ] Schedule maintenance window if needed
5. [ ] Have rollback plan (new migration to undo)
6. [ ] Monitor application after migration

### Running Production Migrations

```bash
# SSH to production server
ssh prod-server

# Set production DATABASE_URL
export DATABASE_URL="postgresql://..."

# Run migrations
cd /app
pnpm exec prisma migrate deploy --schema=infra/prisma/schema.prisma

# Verify
pnpm exec prisma migrate status --schema=infra/prisma/schema.prisma
```

---

## Troubleshooting

### Migration Failed Mid-Way

```bash
# Check migration status
pnpm exec prisma migrate status --schema=infra/prisma/schema.prisma

# If stuck, may need to manually mark as applied
pnpm exec prisma migrate resolve --applied "migration_name" --schema=infra/prisma/schema.prisma
```

### Schema Drift

If schema.prisma doesn't match database:

```bash
# Pull current DB schema (development only)
pnpm exec prisma db pull --schema=infra/prisma/schema.prisma

# Compare and fix schema.prisma manually
```

---

## References

- **Schema:** `infra/prisma/schema.prisma`
- **Migrations:** `infra/prisma/migrations/`
- **Prisma Docs:** https://www.prisma.io/docs/concepts/components/prisma-migrate
