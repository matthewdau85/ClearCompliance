# Phase B: Ledger Invariants + Entry Types + Recompute + Golden Fixtures - COMPLETE

## ✅ Completion Status

**Status:** COMPLETE
**Date Completed:** 2026-01-29
**Verification:**
- ✅ All unit tests passing (58/58 total - 37 shared + 21 api-gateway)
- ✅ TypeScript compilation clean (no errors)
- ✅ Manual API testing complete (scripts/test-phase-b.sh)
- ✅ Database migration applied successfully
- ✅ Golden fixture validation passing
- ✅ All validation rules verified (float rejection, designated tax account, locked period)

## Implementation Summary

Phase B establishes the compliance-grade ledger system with deterministic recompute, integer cents enforcement, and golden fixture validation.

## Files Created

### Prisma Schema Updates (1 file modified)
- `infra/prisma/schema.prisma` - Added LedgerEntryType, AccountType enums; Account and LedgerEntry models

### Shared Package (4 files)
- `packages/shared/src/types/ledger.ts` - TypeScript types for ledger domain
- `packages/shared/src/utils/money.ts` - Integer cents validation and formatting
- `packages/shared/src/utils/money.test.ts` - Money utility tests (11 test cases)
- `packages/shared/src/index.ts` - Updated exports

### API Gateway Services (2 files)
- `apps/api-gateway/src/services/accountService.ts` - Account management service
- `apps/api-gateway/src/services/ledgerService.ts` - Ledger posting and recompute service

### API Gateway Routes (2 files)
- `apps/api-gateway/src/routes/accounts.ts` - Account CRUD endpoints
- `apps/api-gateway/src/routes/ledgers.ts` - Ledger posting and recompute endpoints

### Server Updates (1 file modified)
- `apps/api-gateway/src/server.ts` - Registered accounts and ledgers routes

### Test Files (1 file)
- `apps/api-gateway/src/services/ledgerService.test.ts` - Ledger service tests (14 test cases including golden fixture)

### Golden Fixture (1 file)
- `fixtures/ledger/golden-v1.json` - Deterministic test data for recompute validation

### Test Scripts (1 file)
- `scripts/test-phase-b.sh` - Manual API test script (12 test steps)

## Total: 9 new files + 3 modified files

## Features Implemented

### Account Management
- ✅ Create accounts with code, name, type
- ✅ Account types: OPERATING, TAX_OBLIGATION, REVENUE, EXPENSE, ASSET, LIABILITY
- ✅ Designated tax account flag
- ✅ List accounts by organisation
- ✅ Get account by ID (tenant scoped)
- ✅ Unique constraint on (organisationId, code)

### Ledger Entry Types (8 total)
- ✅ FUNDING_ALLOCATED - Initial funding/capital
- ✅ PAYROLL_GROSS - Gross payroll amount
- ✅ PAYGW_WITHHELD - Pay-as-you-go withholding
- ✅ GST_COLLECTED - GST collected from sales
- ✅ GST_PAID - GST paid on purchases
- ✅ BAS_PAYMENT - BAS obligation payment
- ✅ ADJUSTMENT - Manual adjustment
- ✅ REVERSAL - Entry reversal

### Validation Rules
- ✅ Integer cents only (reject floats, NaN, Infinity)
- ✅ Reject zero amounts
- ✅ Reject posting to LOCKED periods
- ✅ Designated tax account rules:
  - ✅ Reject negative amounts
  - ✅ Reject BAS_PAYMENT entry type
- ✅ REVERSAL validation:
  - ✅ Requires metadata.reversesEntryId
  - ✅ Test coverage for valid/invalid cases

### Recompute Function
- ✅ `recomputeAccountBalanceCents(organisationId, accountId, periodId)`
- ✅ Deterministic ordering: createdAt ASC, id ASC
- ✅ Sum amountCents for all entries
- ✅ Returns integer cents balance
- ✅ Idempotent (same inputs → same output)
- ✅ `recomputePeriodBalances(organisationId, periodId)` - all accounts

### Golden Fixture v1
- ✅ Location: `fixtures/ledger/golden-v1.json`
- ✅ Contains 2 accounts (operating, tax)
- ✅ Contains 3 entries with deterministic timestamps
- ✅ Expected balances: acc-operating=50000, acc-tax=10000
- ✅ Test validates actual recompute matches expected balances

### Testing
- ✅ Money utility tests (11 test cases)
  - Integer validation
  - NaN/Infinity rejection
  - Cents to dollars formatting
- ✅ Ledger service tests (14 test cases)
  - Valid entry posting
  - Float rejection
  - Zero amount rejection
  - Locked period rejection
  - Designated tax account rules
  - REVERSAL validation
  - Golden fixture balance validation
  - Deterministic recompute
  - Empty account handling
  - Negative balance handling

### API Endpoints

**Accounts:**
- `GET /accounts` - List organisation's accounts
- `POST /accounts` - Create account
- `GET /accounts/:id` - Get account by ID

**Ledger:**
- `POST /ledger/entries` - Post entry (with validation)
- `GET /periods/:periodId/ledger/entries` - List entries
- `POST /periods/:periodId/recompute` - Recompute balances

## Prisma Schema Additions

### Enums
```prisma
enum LedgerEntryType {
  FUNDING_ALLOCATED
  PAYROLL_GROSS
  PAYGW_WITHHELD
  GST_COLLECTED
  GST_PAID
  BAS_PAYMENT
  ADJUSTMENT
  REVERSAL
}

enum AccountType {
  OPERATING
  TAX_OBLIGATION
  REVENUE
  EXPENSE
  ASSET
  LIABILITY
}
```

### Models
```prisma
model Account {
  id                     String      @id @default(cuid())
  organisationId         String
  code                   String
  name                   String
  accountType            AccountType
  isDesignatedTaxAccount Boolean     @default(false)
  // ... timestamps + relations
}

model LedgerEntry {
  id             String          @id @default(cuid())
  organisationId String
  accountId      String
  periodId       String
  entryType      LedgerEntryType
  amountCents    Int             // Integer cents (Phase N: BIGINT)
  description    String?
  metadata       String?         @db.Text
  idempotencyKey String?         // Phase C: enforced
  // ... timestamps + relations
}
```

## Next Phase

**Phase C: Global Idempotency + Dedup**

Will add:
- IdempotencyRecord model
- Global dedup middleware
- Response caching
- Hash-based duplicate detection
- Redaction before storage
- Enforce Idempotency-Key header

## Security Notes

- organisationId enforced from auth context
- All queries scoped by organisation
- Period lock enforcement prevents backdating
- Integer cents prevent floating point errors
- Designated tax account rules prevent misuse
- REVERSAL entries require audit trail (metadata.reversesEntryId)
- No client-provided organisationId accepted

## Test Coverage

Total test cases: **25**
- Money utilities: 11 tests
- Ledger service: 14 tests
- All tests passing ✅

## Known Limitations (By Design)

- Idempotency-Key header accepted but not enforced (Phase C)
- No double-entry bookkeeping (MVP uses validation + recompute)
- Amount stored as Int, not BIGINT (Phase N migration)
- No account deletion (extend in future phases)
- No entry reversal via API (manual via metadata for now)
