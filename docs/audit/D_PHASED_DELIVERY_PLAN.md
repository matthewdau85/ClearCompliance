# Section D: Phased Delivery Plan

**Date:** 2026-02-07 | **Commit:** 1d117ce | **Branch:** dev

---

## Hard Constraints (all phases)

1. **2,157 existing tests pass without modification** after every phase commit
2. **No existing API contracts change** — all changes are additive (new fields, new endpoints)
3. **Schema changes are additive only** — new tables, nullable columns, new enum values
4. **Backward compatibility is sacred** — existing calculator outputs unchanged; new withholding components are additive fields
5. **Each phase is independently deployable** — no cross-phase dependencies except where noted

---

## Phase 1: PAYGW Withholding Router (C1 + C6)

**Controls:** C1 (TFN-Status Withholding Router), C6 (Termination/ETP Handler)
**Risk Level:** MEDIUM — modifies core calculator; golden fixtures pin existing behaviour

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `shared/.../paygwCalculator.ts` | MODIFY | Extend PaygwInput + PaygwResult; add routing logic |
| `plugins/.../au-2024/index.ts` | MODIFY | Add schedule configs + `etpConfig`; extend checksums |
| `plugins/.../loader.ts` | MODIFY | Add optional new checksum keys |
| `shared/.../paygwCalculator.test.ts` | MODIFY | +22 tests (TFN, residency, ETP, offsets) |

**Phase 1 change details:**

- **paygwCalculator.ts:** Extend `PaygwInput` with `tfnStatus?`, `residencyStatus?`, `payeeType?`, `visaCategory?`, `industrySchedule?`, `weeklyOffsetCents?`, `paymentType?`. Extend `PaygwResult` with `tfnStatus`, `scheduleUsed`, `medicareLevyCents?`, `totalWithholdingCents?`. Add routing logic at top of `calculate()`.
- **au-2024/index.ts:** Add `noTfnRate: 0.47`, `schedule3Coefficients?`, `schedule13Coefficients?`, `schedule15Config?`, `schedule6Config?`, `etpConfig: { wholeOfIncomeCap: 0.32 }`. Extend checksums.
- **paygwCalculator.test.ts:** +22 tests: 8 TFN states, 4 residency placeholders, 4 closely-held placeholders, 2 industry placeholders, 4 offset, 6 ETP/backpay.

### Regression Mitigation

- All existing PaygwInput fields remain unchanged with same defaults
- `tfnStatus` defaults to `'PROVIDED'` — existing calls produce identical output
- `paymentType` defaults to `'REGULAR'` — existing calls produce identical output
- Golden fixture tests for Scale 1 + Scale 2 pinned BEFORE any changes
- Run full `pnpm test` after each sub-commit

### Feature Flags

None — routing logic is input-driven (default inputs preserve existing behaviour).

### Exit Criteria

- [ ] All existing paygwCalculator tests pass unchanged
- [ ] `tfnStatus='NOT_PROVIDED'` produces 47% flat rate
- [ ] `tfnStatus='EXEMPT'` produces zero withholding
- [ ] `paymentType='ETP'` produces `wholeOfIncomeCap` flat rate
- [ ] `scheduleUsed` field present in all results
- [ ] 2,157 + 22 = 2,141 tests passing

---

## Phase 2: Medicare Levy Calculator (C2)

**Controls:** C2 (Medicare Levy Calculator)
**Risk Level:** LOW — new additive module; no existing code modified except PaygwResult extension
**Depends on:** Phase 1 (PaygwResult extension)

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `shared/.../medicareLevyCalculator.ts` | NEW | Calculator class; pure function; integer cents |
| `shared/.../medicareLevyCalculator.test.ts` | NEW | 20 tests: rates, surcharge, shade-in, errors |
| `shared/.../paygwCalculator.ts` | MODIFY | Integrate medicare levy into PAYGW result |
| `shared/.../paygwCalculator.test.ts` | MODIFY | +12 tests: levy integration |
| `plugins/.../au-2024/index.ts` | MODIFY | Add `medicareLevyConfig` with thresholds |
| `shared/.../index.ts` | MODIFY | Export medicare levy types |

**Phase 2 change details:**

- **medicareLevyCalculator.ts:** `MedicareLevyCalculator` class with `calculate(input: MedicareLevyInput): MedicareLevyResult`; pure function; integer cents throughout.
- **medicareLevyCalculator.test.ts:** 20 tests: full rate, half rate, exempt, surcharge, low-income shade-in (5 boundary tests), negative input rejection, zero income.
- **paygwCalculator.ts:** After existing tax calculation, call `MedicareLevyCalculator` if `medicareLevyCategory` provided; set `medicareLevyCents` and `totalWithholdingCents` on result.
- **au-2024/index.ts:** Add `medicareLevyConfig: { standardRate: 0.02, halfRate: 0.01, surchargeRate: 0.01, lowIncomeThresholdAnnualCents: 2640600, shadeInRangeCents: 65800 }`; add checksum.

### Regression Mitigation

- `medicareLevyCategory` is optional — existing calls without it produce `medicareLevyCents: 0`
- `totalWithholdingCents` = `taxCents` when no levy applied (backward compatible)
- Explicit-input approximation documented in JSDoc

### Exit Criteria

- [ ] All existing tests pass unchanged
- [ ] 20 dedicated medicare levy tests pass
- [ ] 12 PAYGW integration tests pass
- [ ] Low-income shade-in boundary tests verified against ATO worksheet
- [ ] 904 + 32 = 936 tests passing

---

## Phase 3: GST Extensions (C11 + C12 + C13)

**Controls:** C11 (GST Supply Type Classification), C12 (GST Adjustment Entry Type), C13 (Accounting Method)
**Risk Level:** MEDIUM — modifies GstCalculator; schema migration for enum and field

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `shared/.../gstCalculator.ts` | MODIFY | Extend GstInput/Config/Result; add ITC denial |
| `shared/.../gstCalculator.test.ts` | MODIFY | +16 tests: input-taxed, mixed, auto-detect |
| `infra/prisma/schema.prisma` | MODIFY | Add `GST_ADJUSTMENT` enum; org fields |
| `infra/.../phase3_gst_extensions/` | NEW | Migration: enum value + columns |
| `plugins/.../au-2024/index.ts` | MODIFY | Add `inputTaxedCategories` to gstConfig |
| `api-gateway/.../routes/tax.ts` | MODIFY | Add `supplyType?`, `taxablePercent?` |

**Phase 3 change details:**

- **gstCalculator.ts:** Extend `GstInput` with `supplyType?`, `taxablePercent?`; extend `GstConfig` with `inputTaxedCategories?: string[]`; extend `GstResult` with `supplyType`, `itcDenied`, `taxablePercent`; add auto-detection logic and ITC denial.
- **schema.prisma:** Add `GST_ADJUSTMENT` to `LedgerEntryType` enum; add `Organisation.accountingMethod String? @default("ACCRUAL")`; add `Organisation.businessStatus String? @default("ACTIVE")` (ahead of Phase 8 for schema batching).

### Regression Mitigation

- `supplyType` defaults to auto-detect (existing behaviour: TAXABLE unless exempt)
- `taxablePercent` defaults to 100 (existing behaviour: full amount)
- `itcDenied` defaults to false (new field, additive)
- Existing GstResult fields unchanged
- `GST_ADJUSTMENT` enum value is additive — no existing entries affected
- `accountingMethod` nullable with default — no migration backfill needed

### Exit Criteria

- [ ] All existing gstCalculator tests pass unchanged
- [ ] INPUT_TAXED supplies return `gstAmountCents: 0, itcDenied: true`
- [ ] Mixed supply at 60% returns 60% of full GST
- [ ] Auto-detection matches config-based categories
- [ ] Migration runs clean on existing data
- [ ] 936 + 16 = 952 tests passing

---

## Phase 4: PAYGI Calculator (C3)

**Controls:** C3 (PAYG Instalment Calculator)
**Risk Level:** LOW — entirely new module; only touch point is TaxCalculationService switch

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `shared/.../paygiCalculator.ts` | NEW | Rate + amount methods, GDP uplift, varied rate |
| `shared/.../paygiCalculator.test.ts` | NEW | 30 tests across all methods and edge cases |
| `shared/.../TaxFacade.ts` | MODIFY | Add PAYGI routing |
| `shared/.../index.ts` | MODIFY | Export PAYGI types |
| `plugins/.../au-2024/index.ts` | MODIFY | Add `paygiConfig` with thresholds |
| `api-gateway/.../taxCalculationService.ts` | MODIFY | Add `case 'PAYGI'` to switch |
| `api-gateway/.../routes/tax.ts` | MODIFY | Add PAYGI to schema enum + options |
| `api-gateway/.../routes/tax.test.ts` | MODIFY | +8 endpoint integration tests |

### Regression Mitigation

- `'PAYGI'` already exists in shared `TaxType` union — safe to add to route schema
- TaxCalculationService switch `default` case unchanged — unknown types still throw
- TaxFacade routes new type only
- No existing calculator code modified

### Exit Criteria

- [ ] Rate method: `amount = income * rate * uplift` verified with 6 fixtures
- [ ] Amount method: passthrough verified
- [ ] GDP uplift: 1.06x factor applied correctly
- [ ] Varied rate: `isVaried: true` uses provided rate
- [ ] API endpoint accepts and returns PAYGI calculations
- [ ] 952 + 38 = 990 tests passing

---

## Phase 5: BAS Field Mapper (C4)

**Controls:** C4 (BAS Field Mapper)
**Risk Level:** MEDIUM — new service + route + schema model; touches ledger query patterns

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `api-gateway/.../basFieldMapper.ts` | NEW | Queries entries, maps to BAS fields |
| `api-gateway/.../basFieldMapper.test.ts` | NEW | 15 golden fixture tests |
| `api-gateway/.../routes/bas.ts` | NEW | prepare, finalise, get routes |
| `api-gateway/.../routes/bas.test.ts` | NEW | 8 route integration tests |
| `infra/prisma/schema.prisma` | MODIFY | Add `BasReturn` model |
| `infra/.../phase5_bas_return/` | NEW | Migration: CREATE TABLE |
| `api-gateway/.../server.ts` | MODIFY | Register basRoutes under /v1 |

### Entry Type -> BAS Field Mapping

```
PAYROLL_GROSS      -> paygw.w1 (total salary/wages)
PAYGW_WITHHELD     -> paygw.w2 (amount withheld)
GST_COLLECTED      -> gst.label1A (GST on sales)
GST_PAID           -> gst.label1B (GST on purchases)
GST_ADJUSTMENT     -> gst.label1A adjustment (net)
SUPER_CONTRIBUTED  -> (not a BAS field; informational)
BAS_PAYMENT        -> (not mapped; this IS the payment)
ADJUSTMENT         -> route by metadata.adjustmentType
```

### Regression Mitigation

- New service only reads from existing ledger — no writes to existing tables
- New routes registered additively — no existing route changes
- `BasReturn` is a new model — no impact on existing schema
- BASData interface in ATO connector (`packages/connectors/src/ato/index.ts`) already defines field structure — mapper output aligns with it

### Exit Criteria

- [ ] 15 golden fixtures: known ledger entries -> expected BAS fields
- [ ] Nil return (empty period) produces zero-filled fields
- [ ] Finalise blocked for non-LOCKED periods
- [ ] Prepare allowed for OPEN periods (draft)
- [ ] `canonicalJson()` used for BAS return hashing
- [ ] 990 + 23 = 1013 tests passing

---

## Phase 6: Late-Posting Date Guard (C5)

**Controls:** C5 (Late-Posting Date Guard)
**Risk Level:** LOW — adds validation step to existing posting flow; feature-flagged

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `api-gateway/.../ledgerService.ts` | MODIFY | Date range check + audit event + BLOCK mode |
| `api-gateway/.../ledgerService.test.ts` | MODIFY | +6 tests: range, warn, block, boundary |
| `api-gateway/.../routes/ledgers.ts` | MODIFY | Add `postedAt?` to schema |
| `api-gateway/.../routes/ledgers.test.ts` | MODIFY | +2 route-level late posting tests |

**Phase 6 change details:**

- **ledgerService.ts:** Add date range check after period status check (line ~90): compare `postedAt`/`now()` against `period.startDate`/`period.endDate`; emit audit event with WARNING severity; in BLOCK mode, return 422.

### Feature Flag

- Environment variable: `LATE_POSTING_GUARD=WARN` (default) or `BLOCK`
- Phase 6 ships with WARN; BLOCK enabled after 1 release cycle
- Feature flag read at service init, not per-request (restart to change)

### Regression Mitigation

- Default mode is WARN — entries still created (non-breaking)
- Existing entries have no `postedAt` constraint — unaffected
- `postedAt` field is optional — omit to use `now()` (backward compatible)

### Exit Criteria

- [ ] WARN mode: entry created with `metadata.latePosting: true` + audit event
- [ ] BLOCK mode: 422 response with `LATE_POSTING` error code
- [ ] Entries within date range: no flag, no audit event
- [ ] All existing ledger tests pass unchanged
- [ ] 1013 + 8 = 1021 tests passing

---

## Phase 7: Automated Alert Generator (C7)

**Controls:** C7 (Automated Alert Generator)
**Risk Level:** LOW — new service hooking into existing reconciliation flow; no existing behavior changed

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `api-gateway/.../alertGenerator.ts` | NEW | Evaluates recon + obligations + sync logs |
| `api-gateway/.../alertGenerator.test.ts` | NEW | 8 tests: variance, due dates, failures |
| `api-gateway/.../routes/alerts.ts` | MODIFY | Add `POST /alerts/evaluate` endpoint |
| `api-gateway/.../routes/alerts.test.ts` | MODIFY | +3 evaluate endpoint tests |
| `api-gateway/.../reconciliationService.ts` | MODIFY | Call alertGenerator after reconciliation |

### Alert Generation Rules

| Condition | AlertType | Severity |
|-----------|-----------|----------|
| Variance > 5% | RECONCILIATION_VARIANCE | CRITICAL |
| Variance > 2% | RECONCILIATION_VARIANCE | ERROR |
| Variance > 1% | RECONCILIATION_VARIANCE | WARNING |
| Obligation due in <=7 days, PENDING | OVERDUE_OBLIGATION | WARNING |
| Obligation past due, PENDING | OVERDUE_OBLIGATION | ERROR |
| 3+ consecutive connector FAILED | MISSING_EVIDENCE | ERROR |

### Regression Mitigation

- AlertType enum values already exist — no schema change needed
- Reconciliation service call is non-blocking (fire-and-forget with error logging)
- Deduplication prevents alert storms

### Exit Criteria

- [ ] Reconciliation variance alerts generated at correct thresholds
- [ ] Obligation due date alerts respect 7-day window
- [ ] Deduplication: no duplicate alerts for same type + period
- [ ] All existing reconciliation tests pass unchanged
- [ ] 1021 + 11 = 1032 tests passing

---

## Phase 8: Business Controls (C8 + C9 + C10 + C14 + C15)

**Controls:** C8 (Business Status Tracker), C9 (Worker Classification), C10 (Multi-Period Correction), C14 (SG Charge), C15 (Manual Override)
**Risk Level:** MEDIUM — schema migration with new models; multiple new endpoints

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `infra/prisma/schema.prisma` | MODIFY | Add `Payee` model |
| `infra/.../phase8_business_controls/` | NEW | Migration: CREATE TABLE payees |
| `api-gateway/.../routes/organisation.ts` | NEW | `PATCH /organisation/status` (OWNER) |
| `api-gateway/.../routes/organisation.test.ts` | NEW | 4 tests: status + RBAC |
| `api-gateway/.../routes/payees.ts` | NEW | CRUD + reclassify endpoints |
| `api-gateway/.../routes/payees.test.ts` | NEW | 8 tests: CRUD + audit trail |
| `api-gateway/.../periodService.ts` | MODIFY | Block period creation when CEASED |
| `api-gateway/.../periodService.test.ts` | MODIFY | +2 tests: CEASED + ADMINISTRATION |
| `shared/.../superCalculator.ts` | MODIFY | Add `calculateSgCharge()` + salary sacrifice |
| `shared/.../superCalculator.test.ts` | MODIFY | +12 tests: SG charge + sacrifice |
| `api-gateway/.../server.ts` | MODIFY | Register org + payee routes |

### Multi-Period Correction (C10)

No code changes beyond documentation — the existing ledger already supports ADJUSTMENT entries. The convention is:
- Post ADJUSTMENT entry to **current open** period
- Set `metadata.sourcePeriodId` to reference the locked period
- BAS field mapper (Phase 5) aggregates adjustments by sourcePeriodId

Tests: +4 integration tests verifying the pattern works end-to-end.

### Manual Override Governance (C15)

No code changes beyond documentation — metadata convention:
- `metadata.isManualOverride: true`
- `metadata.overrideReason: string`
- `metadata.calculatedAmountCents: number`
- `metadata.overrideAmountCents: number`

Tests: +2 audit trail tests verifying override flag is recorded.

### Regression Mitigation

- `Organisation.businessStatus` nullable with default 'ACTIVE' — no migration backfill
- `Payee` model is new table — no impact on existing models
- Period service guard checks optional field — null treated as ACTIVE
- SG charge is a new function — no existing super calculator logic modified
- `salarySacrificeCents` defaults to 0 — existing calls unchanged

### Exit Criteria

- [ ] CEASED organisation blocks period creation
- [ ] ADMINISTRATION sets response header
- [ ] Payee CRUD works with reclassification audit trail
- [ ] SG charge: `total = unpaid + interest + admin` verified
- [ ] Salary sacrifice: subtracted from OTE before SG calculation
- [ ] Multi-period adjustment pattern verified
- [ ] Override audit trail verified
- [ ] 1032 + 32 = 1064 tests passing

---

## Phase 9: Education Module (C16)

**Controls:** C16 (Tenant-Toggleable Education Module / ClearLearn)
**Risk Level:** LOW — entirely new feature; no existing code modified

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `infra/prisma/schema.prisma` | MODIFY | Add 5 learning + feature flag models |
| `infra/.../phase9_education/` | NEW | Migration: CREATE TABLE x5 |
| `api-gateway/.../routes/learning.ts` | NEW | Modules, progress, certificates |
| `api-gateway/.../routes/learning.test.ts` | NEW | 16 tests: CRUD + certificates |
| `api-gateway/.../learningService.ts` | NEW | Progress tracking + SHA-256 certs |
| `api-gateway/.../learningService.test.ts` | NEW | 6 tests: hash + progress |
| `api-gateway/.../routes/featureFlags.ts` | NEW | GET/PUT feature flags (OWNER) |
| `api-gateway/.../routes/featureFlags.test.ts` | NEW | 4 tests: enable/disable + RBAC |
| `api-gateway/.../server.ts` | MODIFY | Register learning + flag routes |

### Feature Gating

- `TenantFeatureFlag` with `featureKey = 'LEARN_MODULE'` and `tier` (FREE/STANDARD/PREMIUM)
- Routes check feature flag before serving content
- Disabled by default — OWNER must enable

### Certificate Integrity

```typescript
certificateHash = sha256(canonicalJson({
  userId,
  moduleId,
  issuedAt: certificate.issuedAt.toISOString(),
  organisationId
}))
```

Public verification endpoint: `GET /v1/learning/certificates/:id/verify`

### Regression Mitigation

- Entirely new feature — no existing code paths modified
- All new tables — no schema alterations to existing models
- Feature-gated — disabled until explicitly enabled

### Exit Criteria

- [ ] Module CRUD with feature gate
- [ ] Progress tracking: lesson completion -> module completion
- [ ] Certificate hash matches recalculated hash
- [ ] Public verification endpoint works without auth
- [ ] Feature flag respects OWNER-only access
- [ ] 1064 + 26 = 1090 tests passing

---

## Phase 10: Integration Hardening + Evidence Enrichment

**Controls:** All (integration layer)
**Risk Level:** LOW — test-only and documentation phase

### File Changes

| File | Change | Description |
|------|--------|-------------|
| `api-gateway/.../evidenceService.ts` | MODIFY | Enrich pack with levy, BAS, payees |
| `api-gateway/.../evidenceService.test.ts` | MODIFY | +6 enriched pack tests |
| `shared/.../verifier.ts` | MODIFY | Handle new optional pack files |
| `shared/.../verifier.test.ts` | MODIFY | +2 enriched pack verification tests |
| `api-gateway/.../taxCalculationService.test.ts` | MODIFY | +4 end-to-end tests with all options |
| `docs/audit/IMPLEMENTATION_COMPLETE.md` | NEW | Final report with counts + sign-off |

### Exit Criteria

- [ ] Evidence packs include all new data fields
- [ ] Full regression suite passes: ~1102 tests
- [ ] No existing test modified
- [ ] All phase commit messages follow conventional format
- [ ] Tag `v1.1.0-rc1` created

---

## Delivery Summary

| Phase | Controls | New Tests | Cumulative | Migration |
|-------|----------|-----------|------------|-----------|
| 1 | C1, C6 | +22 | 904 | None |
| 2 | C2 | +32 | 936 | None |
| 3 | C11, C12, C13 | +16 | 952 | Yes (enum + columns) |
| 4 | C3 | +38 | 990 | None |
| 5 | C4 | +23 | 1013 | Yes (new table) |
| 6 | C5 | +8 | 1021 | None |
| 7 | C7 | +11 | 1032 | None |
| 8 | C8, C9, C10, C14, C15 | +32 | 1064 | Yes (new table) |
| 9 | C16 | +26 | 1090 | Yes (5 new tables) |
| 10 | Integration | +12 | 1102 | None |
| **Total** | **C1-C16** | **+220** | **1102** | **4 migrations** |

### Timeline Estimate

- Phases 1-4 (core calculators): Foundation
- Phases 5-7 (BAS + guards + alerts): Business logic
- Phases 8-9 (controls + education): Feature expansion
- Phase 10 (integration): Hardening

### Release Milestones

| Milestone | After Phase | Tag | Merge to Main |
|-----------|-------------|-----|---------------|
| Calculator Complete | 4 | `v1.1.0-rc1` | No |
| BAS + Guards Complete | 7 | `v1.1.0-rc2` | No |
| All Controls Complete | 9 | `v1.1.0-rc3` | No |
| Integration Hardened | 10 | `v1.1.0` | Yes |
