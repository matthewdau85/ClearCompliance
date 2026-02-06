# Section D: Phased Delivery Plan

**Date:** 2026-02-07 | **Commit:** 1d117ce | **Branch:** dev

---

## Hard Constraints (all phases)

1. **882 existing tests pass without modification** after every phase commit
2. **No existing API contracts change** — all changes are additive (new fields, new endpoints)
3. **Schema changes are additive only** — new tables, nullable columns, new enum values
4. **Backward compatibility is sacred** — existing calculator outputs unchanged; new withholding components are additive fields
5. **Each phase is independently deployable** — no cross-phase dependencies except where noted

---

## Phase 1: PAYGW Withholding Router (C1 + C6)

**Controls:** C1 (TFN-Status Withholding Router), C6 (Termination/ETP Handler)
**Risk Level:** MEDIUM — modifies core calculator; golden fixtures pin existing behaviour

### File Changes

| File | Change Type | Description |
|------|-------------|-------------|
| `packages/shared/src/tax/paygwCalculator.ts` | MODIFY | Extend `PaygwInput` with `tfnStatus?`, `residencyStatus?`, `payeeType?`, `visaCategory?`, `industrySchedule?`, `weeklyOffsetCents?`, `paymentType?`; extend `PaygwResult` with `tfnStatus`, `scheduleUsed`, `medicareLevyCents?`, `totalWithholdingCents?`; add routing logic at top of `calculate()` |
| `packages/plugins/src/au-2024/index.ts` | MODIFY | Add `noTfnRate: 0.47`, `schedule3Coefficients?`, `schedule13Coefficients?`, `schedule15Config?`, `schedule6Config?`, `etpConfig: { wholeOfIncomeCap: 0.32 }` to plugin; extend checksums |
| `packages/plugins/src/loader.ts` | MODIFY | Add optional new checksum keys to verification |
| `packages/shared/src/tax/paygwCalculator.test.ts` | MODIFY | +22 tests: 8 TFN states, 4 residency placeholders, 4 closely-held placeholders, 2 industry placeholders, 4 offset, 6 ETP/backpay |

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
- [ ] 882 + 22 = 904 tests passing

---

## Phase 2: Medicare Levy Calculator (C2)

**Controls:** C2 (Medicare Levy Calculator)
**Risk Level:** LOW — new additive module; no existing code modified except PaygwResult extension
**Depends on:** Phase 1 (PaygwResult extension)

### File Changes

| File | Change Type | Description |
|------|-------------|-------------|
| `packages/shared/src/tax/medicareLevyCalculator.ts` | NEW | `MedicareLevyCalculator` class with `calculate(input: MedicareLevyInput): MedicareLevyResult`; pure function; integer cents throughout |
| `packages/shared/src/tax/medicareLevyCalculator.test.ts` | NEW | 20 tests: full rate, half rate, exempt, surcharge, low-income shade-in (5 boundary tests), negative input rejection, zero income |
| `packages/shared/src/tax/paygwCalculator.ts` | MODIFY | After existing tax calculation, call `MedicareLevyCalculator` if `medicareLevyCategory` provided; set `medicareLevyCents` and `totalWithholdingCents` on result |
| `packages/shared/src/tax/paygwCalculator.test.ts` | MODIFY | +12 tests: integration of medicare levy into PAYGW result |
| `packages/plugins/src/au-2024/index.ts` | MODIFY | Add `medicareLevyConfig: { standardRate: 0.02, halfRate: 0.01, surchargeRate: 0.01, lowIncomeThresholdAnnualCents: 2640600, shadeInRangeCents: 65800 }`; add checksum |
| `packages/shared/src/index.ts` | MODIFY | Export `MedicareLevyCalculator`, `MedicareLevyInput`, `MedicareLevyResult` |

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

| File | Change Type | Description |
|------|-------------|-------------|
| `packages/shared/src/tax/gstCalculator.ts` | MODIFY | Extend `GstInput` with `supplyType?`, `taxablePercent?`; extend `GstConfig` with `inputTaxedCategories?: string[]`; extend `GstResult` with `supplyType`, `itcDenied`, `taxablePercent`; add auto-detection logic and ITC denial |
| `packages/shared/src/tax/gstCalculator.test.ts` | MODIFY | +16 tests: input-taxed denial (3), mixed supply apportionment (6), auto-detection logic (4), explicit override (3) |
| `infra/prisma/schema.prisma` | MODIFY | Add `GST_ADJUSTMENT` to `LedgerEntryType` enum; add `Organisation.accountingMethod String? @default("ACCRUAL")`; add `Organisation.businessStatus String? @default("ACTIVE")` (ahead of Phase 8 for schema batching) |
| `infra/prisma/migrations/YYYYMMDD_phase3_gst_extensions/` | NEW | Migration: ALTER TYPE add enum value; ALTER TABLE add columns |
| `packages/plugins/src/au-2024/index.ts` | MODIFY | Add `inputTaxedCategories: ['FINANCIAL_SUPPLY', 'RESIDENTIAL_RENT', 'SHARE_TRADING']` to gstConfig |
| `apps/api-gateway/src/routes/tax.ts` | MODIFY | Extend request schema options with `supplyType?`, `taxablePercent?` |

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

| File | Change Type | Description |
|------|-------------|-------------|
| `packages/shared/src/tax/paygiCalculator.ts` | NEW | `PaygiCalculator` class with rate method, amount method, GDP uplift, varied rate support |
| `packages/shared/src/tax/paygiCalculator.test.ts` | NEW | 30 tests: rate method (6), amount method (4), GDP uplift (4), varied rate (2), annual reconciliation (4), threshold validation (2), error cases (4), edge cases (4) |
| `packages/shared/src/tax/TaxFacade.ts` | MODIFY | Add PAYGI routing to facade |
| `packages/shared/src/index.ts` | MODIFY | Export `PaygiCalculator`, `PaygiInput`, `PaygiResult` |
| `packages/plugins/src/au-2024/index.ts` | MODIFY | Add `paygiConfig: { defaultGdpUpliftFactor: 1.06, voluntaryEntryThresholdCents: 400000, exitThresholdCents: 200000 }` |
| `apps/api-gateway/src/services/taxCalculationService.ts` | MODIFY | Add `case 'PAYGI'` to switch at line ~108 |
| `apps/api-gateway/src/routes/tax.ts` | MODIFY | Add `'PAYGI'` to `z.enum()` in request schema; add PAYGI options |
| `apps/api-gateway/src/routes/tax.test.ts` | MODIFY | +8 tests: PAYGI endpoint integration |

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

| File | Change Type | Description |
|------|-------------|-------------|
| `apps/api-gateway/src/services/basFieldMapper.ts` | NEW | `BasFieldMapper` service: queries period ledger entries, maps to BAS fields, produces `BasReturnData` |
| `apps/api-gateway/src/services/basFieldMapper.test.ts` | NEW | 15 golden fixture tests: various entry combinations -> expected BAS fields |
| `apps/api-gateway/src/routes/bas.ts` | NEW | `POST /bas/prepare`, `POST /bas/:id/finalise`, `GET /bas/:id` routes |
| `apps/api-gateway/src/routes/bas.test.ts` | NEW | 8 route integration tests |
| `infra/prisma/schema.prisma` | MODIFY | Add `BasReturn` model (see Section E) |
| `infra/prisma/migrations/YYYYMMDD_phase5_bas_return/` | NEW | Migration: CREATE TABLE bas_returns |
| `apps/api-gateway/src/server.ts` | MODIFY | Import and register `basRoutes` under /v1 |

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

| File | Change Type | Description |
|------|-------------|-------------|
| `apps/api-gateway/src/services/ledgerService.ts` | MODIFY | Add date range check after period status check (line ~90): compare `postedAt`/`now()` against `period.startDate`/`period.endDate`; emit audit event with WARNING severity; in BLOCK mode, return 422 |
| `apps/api-gateway/src/services/ledgerService.test.ts` | MODIFY | +6 tests: within-range pass, before-range warn, after-range warn, BLOCK mode rejection, boundary dates, null postedAt |
| `apps/api-gateway/src/routes/ledgers.ts` | MODIFY | Add `postedAt?` to entry creation schema |
| `apps/api-gateway/src/routes/ledgers.test.ts` | MODIFY | +2 tests: route-level late posting scenarios |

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

| File | Change Type | Description |
|------|-------------|-------------|
| `apps/api-gateway/src/services/alertGenerator.ts` | NEW | `AlertGenerator` service: evaluates reconciliation results, obligation due dates, connector sync logs; creates Alert records with deduplication |
| `apps/api-gateway/src/services/alertGenerator.test.ts` | NEW | 8 tests: variance thresholds (3), obligation due dates (3), connector failures (2) |
| `apps/api-gateway/src/routes/alerts.ts` | MODIFY | Add `POST /alerts/evaluate` endpoint; extend existing alert routes |
| `apps/api-gateway/src/routes/alerts.test.ts` | MODIFY | +3 tests: evaluate endpoint |
| `apps/api-gateway/src/services/reconciliationService.ts` | MODIFY | After reconciliation completes, call `alertGenerator.evaluate()` (non-blocking) |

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

| File | Change Type | Description |
|------|-------------|-------------|
| `infra/prisma/schema.prisma` | MODIFY | Add `Payee` model; add `BasReturn` model (if not in Phase 5); organisation fields already added in Phase 3 |
| `infra/prisma/migrations/YYYYMMDD_phase8_business_controls/` | NEW | Migration: CREATE TABLE payees |
| `apps/api-gateway/src/routes/organisation.ts` | NEW | `PATCH /organisation/status` (OWNER only) |
| `apps/api-gateway/src/routes/organisation.test.ts` | NEW | 4 tests: set ACTIVE/ADMINISTRATION/CEASED, RBAC |
| `apps/api-gateway/src/routes/payees.ts` | NEW | CRUD + reclassify endpoints |
| `apps/api-gateway/src/routes/payees.test.ts` | NEW | 8 tests: create, list, get, reclassify, audit trail |
| `apps/api-gateway/src/services/periodService.ts` | MODIFY | Check `organisation.businessStatus` before period creation; block if CEASED |
| `apps/api-gateway/src/services/periodService.test.ts` | MODIFY | +2 tests: CEASED blocks creation, ADMINISTRATION allows with header |
| `packages/shared/src/tax/superCalculator.ts` | MODIFY | Add `calculateSgCharge(input: SgChargeInput): SgChargeResult` function; extend SuperInput with `salarySacrificeCents?` |
| `packages/shared/src/tax/superCalculator.test.ts` | MODIFY | +12 tests: SG charge calculation (8), salary sacrifice (4) |
| `apps/api-gateway/src/server.ts` | MODIFY | Register organisation and payee routes |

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

| File | Change Type | Description |
|------|-------------|-------------|
| `infra/prisma/schema.prisma` | MODIFY | Add `TenantFeatureFlag`, `LearningModule`, `LearningLesson`, `LearningProgress`, `LearningCertificate` models |
| `infra/prisma/migrations/YYYYMMDD_phase9_education/` | NEW | Migration: CREATE TABLE x5 |
| `apps/api-gateway/src/routes/learning.ts` | NEW | Module listing, progress tracking, certificate issuance/verification |
| `apps/api-gateway/src/routes/learning.test.ts` | NEW | 16 tests: CRUD, progress, certificates, hash verification |
| `apps/api-gateway/src/services/learningService.ts` | NEW | Business logic for progress tracking, certificate generation with SHA-256 hash |
| `apps/api-gateway/src/services/learningService.test.ts` | NEW | 6 tests: certificate hash generation, progress completion tracking |
| `apps/api-gateway/src/routes/featureFlags.ts` | NEW | `GET /feature-flags`, `PUT /feature-flags/:key` (OWNER only) |
| `apps/api-gateway/src/routes/featureFlags.test.ts` | NEW | 4 tests: enable/disable, tier check, RBAC |
| `apps/api-gateway/src/server.ts` | MODIFY | Register learning and feature-flag routes |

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

| File | Change Type | Description |
|------|-------------|-------------|
| `apps/api-gateway/src/services/evidenceService.ts` | MODIFY | Enrich evidence pack with: `medicareLevyCents`, `bas_return.json`, `payee_classifications.json`, `business_status` |
| `apps/api-gateway/src/services/evidenceService.test.ts` | MODIFY | +6 tests: enriched pack contents verification |
| `packages/shared/src/evidence/verifier.ts` | MODIFY | Handle new optional pack files gracefully |
| `packages/shared/src/evidence/verifier.test.ts` | MODIFY | +2 tests: verify enriched packs |
| `apps/api-gateway/src/services/taxCalculationService.test.ts` | MODIFY | +4 tests: end-to-end tax calculation with all new options |
| `docs/audit/IMPLEMENTATION_COMPLETE.md` | NEW | Final implementation report with all test counts, coverage percentages, and sign-off |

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
