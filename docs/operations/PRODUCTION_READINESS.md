# Production Readiness Checklist

> Track every change needed to move APGMS from prototype to production.
>
> **Created**: 2026-02-16
> **Source**: [Process Mechanics Audit](../assessments/PROCESS_MECHANICS_AUDIT.md)
> **Status**: In Progress

---

## Legend

- [ ] Not started
- [x] Fixed/mocked

---

## P0 — Incorrect Results (fix immediately)

| # | Finding | File(s) | Status |
|---|---------|---------|--------|
| 1 | G14 formula: manual override, not G12+G13 | `basService.ts` | [x] |
| 2 | G17 = (G10+G11) - (G13+G14+G15), not G12-G16 | `basService.ts` | [x] |
| 3 | G20 = G19 ÷ 11, not G19 | `basService.ts` | [x] |
| 4 | Label 9 must include W5 voluntary withholding | `basService.ts` | [x] |
| 12 | Pay period must not be conflated with compliance period | `allocationService.ts`, `taxCalcService.ts` | [x] |
| 20 | PAYGW currentAllocated filter by isDesignatedTaxAccount | `allocationService.ts` | [x] |
| 22 | FBT/PAYGI expected from calculator, not circular entry sum | `allocationService.ts` | [x] |
| 30 | PayTo submitPayment idempotency (prevent double-pay) | `paytoService.ts` | [x] |

## P1 — Compliance Gaps (fix before production)

| # | Finding | File(s) | Status |
|---|---------|---------|--------|
| 5 | Validate G5 ≤ G1 on BAS preparation | `basService.ts` | [x] |
| 6 | Unique BAS per period constraint | `basService.ts` | [x] |
| 9 | REJECTED BAS status with rejectBas() method | `basService.ts` | [x] |
| 14 | No-TFN withholding rate (47%) support | `taxCalcService.ts` | [x] |
| 18 | Overlapping period date range validation | `periods.ts` | [x] |
| 41 | BasReturn.status validation (mock enum) | `basService.ts` | [x] |
| 42 | PayTo status validation (mock enum) | `paytoService.ts` | [x] |
| 45 | ABN/ACN check-digit validation | `shared/validators` | [x] |

## P2 — Production Infrastructure (fix for scale)

| # | Finding | File(s) | Status |
|---|---------|---------|--------|
| 27 | PayTo agreement PENDING → ACTIVE flow | `paytoService.ts` | [x] |
| 28 | PayTo payment SUBMITTED → SETTLED flow | `paytoService.ts` | [x] |
| 29 | PayTo webhook handler stubs | `paytoService.ts` | [x] |
| 34 | Parallel ingest with concurrency control | `ingestSweepService.ts` | [x] |
| 23 | Allocation history: bounded query (not full scan) | `allocationService.ts` | [x] |
| 43 | PayTo FK reference validation | `paytoService.ts` | [x] |
| 44 | Reversal entry linking (reversedEntryId) | `allocationService.ts` | [x] |

## P3 — Operational Hardening (fix for robustness)

| # | Finding | File(s) | Status |
|---|---------|---------|--------|
| 10 | Populate T1/T2 PAYG instalment fields | `basService.ts` | [x] |
| 11 | Super period normalization | `taxCalcService.ts` | [x] |
| 13 | claimsTaxFreeThreshold from employee metadata | `allocationService.ts` | [x] |
| 15 | FBT gross-up type explicit (not defaulted) | `taxCalcService.ts` | [x] |
| 16 | Archive requires BAS lodged | `periods.ts` | [x] |
| 17 | Reopen invalidates DRAFT BAS | `periods.ts` | [x] |
| 19 | Sweep inside lock transaction | `periods.ts` | [x] |
| 21 | Robust account lookup (code prefix + name fallback) | `allocationService.ts` | [x] |
| 24 | Allocation idempotency includes run timestamp | `allocationService.ts` | [x] |
| 26 | Double-sweep prevention on reopen→re-lock | `autoSweepService.ts` | [x] |
| 31 | Absolute tolerance alongside percentage | `reconciliationService.ts` | [x] |
| 32 | Persist reconciliation result at lock time | `periods.ts` | [x] |
| 33 | Fetch window uses lastSyncAt, not fixed 30 days | `ingestSweepService.ts` | [x] |
| 35 | Better transaction categorization | `transactionImportService.ts` | [x] |
| 36 | Unclassified → PENDING_REVIEW, not ADJUSTMENT | `transactionImportService.ts` | [x] |
| 37 | Backdated transaction handling | `transactionImportService.ts` | [x] |
| 38 | Trust balance period filter option | `trustAccounts.ts` | [x] |
| 39 | Fund idempotency includes reference/nonce | `trustAccounts.ts` | [x] |
| 40 | Fund requires OPEN period | `trustAccounts.ts` | [x] |

---

## Schema Changes (require Prisma migration)

These are tracked but NOT applied in the current sprint. They require a schema migration and potential data backfill:

| Finding | Change | Priority |
|---------|--------|----------|
| 41 | `BasReturn.status` → enum | P1 |
| 42 | `PayToAgreement.status`, `PayToPayment.status` → enum | P1 |
| 43 | `BasReturn.payToPaymentId` → `@relation` FK | P2 |
| 44 | `LedgerEntry.reversedEntryId String?` field | P2 |
| 23 | `AuditLog.metadata` → `@db.JsonB` | P2 |

---

## Verification

After all fixes are applied:
1. `npx tsc -b` — clean build
2. `npx vitest run` — all tests pass
3. Manual BAS calculation spot-check against ATO NAT 4600 worksheet
4. PayTo mock flow: create agreement (PENDING) → activate → lodge BAS → payment (SUBMITTED) → settle
