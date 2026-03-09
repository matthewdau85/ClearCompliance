# Backend Services Audit — ClearCompliance

> **Date:** 2026-02-21
> **Scope:** All API gateway services, middleware, routes, and concurrency patterns
> **Files examined:** 23 key files (~7,500 lines)

---

## 1. Prisma Middleware Stack

**File:** `apps/api-gateway/src/plugins/prisma.ts`

Three middlewares applied in order (lines 35-53):

**Layer 1 — Immutability (lines 35-47):**
```typescript
const IMMUTABLE_MODELS = ['LedgerEntry', 'AuditLog', 'SecurityAuditLog'];
// Blocks: update, updateMany, delete, deleteMany, upsert
```
Correctly throws on all mutation operations. `upsert` is included, which is important since upsert could silently update an existing immutable record.

**Layer 2 — Soft Delete (`softDelete.ts` lines 56-67):**
```typescript
const SOFT_DELETE_MODELS = ['Account', 'Obligation', 'Alert', 'Incident'];
// delete -> update(deletedAt = now)
// deleteMany -> updateMany(deletedAt = now)
```
Correctly converts hard deletes to soft deletes. Read queries auto-filter `deletedAt: null`.

**Layer 3 — Tenant Isolation (`tenantIsolation.ts` lines 139-267):**
- Uses `AsyncLocalStorage` for request-scoped context
- Default-deny: throws if no tenant context set for scoped models
- Injects `organisationId` on all read/write/create operations
- Mismatch on explicit `organisationId` throws a security error

**Note on ordering:** Immutability fires first (correct). Soft delete runs before tenant isolation. A `deleteMany` on a soft-delete model without explicit `organisationId` is intercepted by soft delete (converted to `updateMany`), then tenant isolation injects the org filter. If tenant context is not set (e.g., background job without `setTenantContext`), tenant isolation throws. Safe by design — but background jobs must always set context.

---

## 2. BAS Lifecycle

**File:** `apps/api-gateway/src/services/basService.ts`

### prepareBas() — lines 81-368

**Duplicate check race condition (lines 252-260):**
The `findFirst` and `create` are not wrapped in a single `$transaction`. Two concurrent `prepareBas` calls can both pass the check. **Mitigated:** Code catches `P2002` (unique constraint violation from a partial index on org+period) at line 345-349, converting to a user-friendly error. The partial unique index is the actual race-condition guard. Risk is accepted and handled correctly.

**TOCTOU: period-fetch to BAS creation (no transaction wrapping):**
Between lines 90-99 (period status check) and line 271 (BAS create), a concurrent `reopenPeriod` call could transition the period back to OPEN after the LOCKED check passes but before the BAS is created. **Genuine TOCTOU risk** — BAS could be created for a non-LOCKED period.

### createPaymentEntries() — lines 514-786

**Silent skip when tax account not found (lines 549-551, 595-597, etc.):**
```typescript
const paygwAccount = taxAccounts.find((a) => a.code.includes('PAYGW'));
if (paygwAccount) {
  // create entry
}
```
If no designated PAYGW account exists, the payment entry is silently skipped. BAS status still transitions to PAID. **Data integrity risk:** a paid BAS with no corresponding ledger withdrawal.

### lodgeAndPay() — lines 384-503

Uses `updateMany` with `where: { status: 'DRAFT' }` as an atomic status gate. If `count === 0`, correctly distinguishes "not found" from "wrong status". Proper optimistic concurrency.

**Domain event emission outside transaction (lines 487-502):**
Event emitted after transaction commits. If process crashes between commit and emission, BAS is PAID in DB but no outbound payment initiated. **At-most-once delivery risk** — no dead-letter mechanism.

### rejectBas() — lines 1047-1077

Non-transactional `findFirst` then `update`. Concurrent rejects are idempotent (both set status to REJECTED). Not a true integrity risk.

### updateBasAdjustments() — lines 906-1026

No transaction wrapping. Two concurrent PATCH calls could interleave with last-writer-wins semantics. **Lost update risk.**

---

## 3. Period Management

**File:** `apps/api-gateway/src/services/periodService.ts`

### lockPeriod() — lines 106-138

Uses `$transaction` with `updateMany` + version+status in WHERE. Atomic snapshot creation inside the transaction. Correct.

The route handler (`routes/periods.ts` lines 208-238) also implements locking inside `$transaction` directly with the same pattern. The `PeriodService.lockPeriod()` is available for direct callers.

### reopenPeriod() — lines 140-168

Version check and update not in a single transaction at the service level. The route (`routes/periods.ts` lines 298-345) wraps in `$transaction` with `updateMany + count check`, so safe in practice via the route.

### VALID_TRANSITIONS enforcement (lines 27-31)

```typescript
const VALID_TRANSITIONS = new Map([
  ['OPEN', new Set(['LOCKED'])],
  ['LOCKED', new Set(['OPEN', 'ARCHIVED'])],
  ['ARCHIVED', new Set([])],  // Terminal
]);
```
ARCHIVED is terminal. OPEN cannot be archived directly (must go OPEN -> LOCKED -> ARCHIVED). Correct.

### Period overlap check — TOCTOU (routes/periods.ts lines 63-80)

Overlap check and create not in a single transaction. No unique constraint at DB level. **Two concurrent POST /periods with overlapping dates can both succeed.**

---

## 4. Reconciliation Service

**File:** `apps/api-gateway/src/services/reconciliationService.ts`

### reconcilePeriod() — lines 117-231

Single `groupBy` aggregation for all account balances (no N+1). Point-in-time read without serializable isolation.

**canLock is advisory only:** Checked in the lock route, but period lock happens in a separate transaction. `?force=true` bypasses the gate intentionally.

**BALANCED determination (lines 181-213):**
- Absolute tolerance: $5 (`varianceAbsoluteToleranceCents = 500`)
- Relative tolerance: 1% (`varianceThresholdPercent = 0.01`)
- Over-allocation: allowed by default (`allowOverAllocation = true`)

**No audit on reconcile-only calls:** Only `recordReconciliation()` (called explicitly by the route) writes an audit event.

---

## 5. Evidence Pack Generation

**File:** `apps/api-gateway/src/services/evidenceService.ts`

### generateEvidencePack() — lines 25-306

**Audit chain temporal scope issue (lines 64-73):**
Audit events filtered by `createdAt` within the period's date range. This misses events logically related but occurring outside period dates (e.g., the lock event itself). Also includes unrelated org-level events that fall in that date range.

**Hash chain not self-contained:**
`firstHash` and `lastHash` reference the globally-scoped per-org audit chain. External verification requires access to preceding events.

**No pre-export chain verification:** Pack exports hash values but does not call `verifyChain()` before generating. A tampered chain would be exported without detection.

**Signing key mandatory:** Lines 288-294 correctly throw if `EVIDENCE_SIGNING_KEY` is not set.

**Not atomic:** Multiple sequential queries without a transaction. Low risk since evidence is only generated for LOCKED periods.

---

## 6. Ledger Entry Creation and Immutability

**File:** `apps/api-gateway/src/services/ledgerService.ts`

### postEntry() — lines 37-147

Wrapped in `$transaction`. Idempotency check and creation atomic. Correct.

**No DB-level immutability constraint:** Immutability enforced at Prisma middleware only. Direct SQL via `$executeRaw` or `$queryRaw` bypasses this. No DB trigger as backstop.

**No hash chaining on ledger entries:** Unlike `AuditLog`, `LedgerEntry` records don't have `previousHash`/`currentHash`. DB-level tampering not detectable from the ledger alone.

**N+1 in recomputePeriodBalances (lines 183-208):**
Sequential per-account queries. `AllocationService.getTaxAccountBalances()` correctly uses `groupBy` for the same operation, but `LedgerService.recomputePeriodBalances()` does not.

---

## 7. Ingest Sweep

**File:** `apps/api-gateway/src/services/ingestSweepService.ts`

### runForOrg() — lines 68-333

**Non-atomic two-phase:** Step 1 (sync integrations) and Step 2 (allocate obligations) not in a single transaction. Partial success is valid by design.

**Concurrent runAll race (lines 338-365):**
`isDue` check and `runForOrg` execution not atomic. Duplicate sweeps prevented by idempotency keys on ledger entries. However, allocations use minute-level timestamps as runId — concurrent sweeps in the same minute share idempotency keys, potentially under-allocating.

**Tenant context:** Correctly uses `runWithTenantContext` (not `enterWith`) for batch org processing.

**Connector auth expiry detection (lines 215-220):**
String matching on error messages (`'expired'`, `'unauthorized'`). Fragile — different connectors may not use these exact words.

---

## 8. Concurrency Control Summary

| Operation | Mechanism | Assessment |
|---|---|---|
| Period lock | `updateMany` with `version + status` in `$transaction`, count check | **Correct** |
| Period reopen | Same pattern | **Correct** |
| Period archive | Same pattern | **Correct** |
| BAS lodge | `updateMany` with `status: 'DRAFT'` in `$transaction`, count check | **Correct** |
| BAS create | Partial unique index on org+period, P2002 catch | **Correct** |
| Period overlap check | Application-level only, no DB constraint | **Risk** |
| BAS adjustments | No locking, last-writer-wins | **Risk** |
| PeriodService.lockPeriod() | `$transaction` with `updateMany` + version check | **Correct** |
| Allocation idempotency | Minute-level runId, concurrent runs could skip | **Risk** |
| Outbound payment double-pay | `hasActivePayment` check then create, not atomic | **Risk** |

### Outbound payment double-pay (outboundPaymentService.ts lines 69-121)

`hasActivePayment` check and `create` not in a single transaction. Concurrent `BAS_LODGED` handlers could both create. The `idempotencyKey` unique constraint prevents actual double-creation (P2002), but **no P2002 catch exists** — the error propagates as an unhandled exception. No double-payment occurs, but error logs are noisy.

---

## 9. Audit Logging

**File:** `apps/api-gateway/src/services/auditLogService.ts`

### Hash chain implementation (lines 51-106)

- Uses `pg_advisory_xact_lock(hashtext(organisationId))` for per-org serialization
- Fetches previous event with `orderBy: { createdAt: 'desc' }` — millisecond precision only; concurrent events in same millisecond could produce incorrect previousHash
- Advisory lock is per-transaction, so serialization guaranteed within separate transactions

### Audit completeness gaps

**Events NOT audited:**
- Period CREATE (no audit event on POST /periods)
- **Period LOCK** — lock route calls `recordReconciliation()` but no separate "Period LOCKED" audit event
- Account CREATE/UPDATE/DELETE
- User CREATE (signup)
- Obligation CREATE/UPDATE/DELETE

---

## 10. Findings by Severity

### High Priority (Data Integrity)

| ID | Finding | Location |
|----|---------|----------|
| H1 | Silent BAS payment skip when tax account missing — no ledger debit, BAS still PAID | `basService.ts:548-695` |
| H2 | No DB constraint preventing overlapping periods — concurrent POST creates conflicts | `routes/periods.ts:63-101` |
| H3 | BAS created for potentially non-LOCKED period (TOCTOU) | `basService.ts:90-343` |

### Medium Priority (Race Conditions / Logic)

| ID | Finding | Location |
|----|---------|----------|
| M1 | BAS adjustments: concurrent PATCH loses updates (last-writer-wins) | `basService.ts:906-1026` |
| M2 | Evidence audit chain not self-contained — time-filtered, mixes unrelated org events | `evidenceService.ts:64-157` |
| M3 | BAS_LODGED event lost on crash — in-process emission, no recovery | `basService.ts:487-502` |
| M4 | Period lock not in audit trail — reconciliation event written but not status change | `routes/periods.ts:157-254` |

### Low Priority (Code Quality / Resilience)

| ID | Finding | Location |
|----|---------|----------|
| L1 | LedgerService.recomputePeriodBalances: N+1 query pattern | `ledgerService.ts:183-208` |
| L2 | No DB-level ledger immutability (Prisma middleware only) | `prisma.ts:35-47` |
| L3 | Connector expiry detection by string matching | `ingestSweepService.ts:215-220` |
| L4 | PeriodService methods safe only when called from route (route wraps in $transaction) | `periodService.ts:106-168` |
| L5 | AuditLog chain: millisecond-tie risk for concurrent events | `auditLogService.ts:68-73` |
| L6 | isInsideTransaction check relies on Prisma internal API | `auditLogService.ts:53` |

---

## Architecture Strengths

1. `updateMany` + `count === 0` pattern for optimistic concurrency on Period and BAS lodge is well-implemented throughout the route layer
2. `pg_advisory_xact_lock` for audit chain serialization is correct for low-contention writes
3. `AsyncLocalStorage` with `runWithTenantContext` prevents cross-tenant context leakage in batch processing
4. BAS payment entries use deterministic `sha256`-based idempotency keys
5. `BAS_PAYMENT` entry type is the only allowed withdrawal from designated tax accounts
6. Evidence pack signing is mandatory (`EVIDENCE_SIGNING_KEY` check throws, not warns)
7. `ARCHIVED` period status is correctly terminal — no transitions allowed out
8. Soft delete correctly intercepts at middleware level
