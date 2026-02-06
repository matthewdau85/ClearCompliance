# Section G: Testing and Release Gates

**Date:** 2026-02-07 | **Commit:** 1d117ce | **Branch:** dev

---

## Baseline Test Infrastructure

### Current State (882 tests, 69 files)

| Package | Files | Tests | Location |
|---------|-------|-------|----------|
| api-gateway middleware | 7 | ~65 | `apps/api-gateway/src/middleware/*.test.ts` |
| api-gateway routes | 17 | ~200 | `apps/api-gateway/src/routes/*.test.ts` |
| api-gateway services | 16 | ~145 | `apps/api-gateway/src/services/*.test.ts` |
| api-gateway utils | 3 | ~28 | `apps/api-gateway/src/utils/*.test.ts` |
| shared (tax + utils) | 18 | ~265 | `packages/shared/src/**/*.test.ts` |
| plugins | 2 | ~79 | `packages/plugins/src/**/*.test.ts` |
| connectors | 1 | ~15 | `packages/connectors/src/registry.test.ts` |
| webapp | 2 | ~63 | `apps/webapp/src/**/*.test.ts` |
| E2E (Playwright) | 2 | ~22 | `apps/webapp/e2e/*.spec.ts` |
| **Total** | **69** | **~882** | |

### Test Runner

- **Unit/Integration:** Vitest (all packages)
- **E2E:** Playwright (webapp)
- **Commands:**
  - `pnpm test` — runs all vitest suites across workspace
  - `pnpm --filter webapp test:e2e` — runs Playwright suites
  - `pnpm typecheck` — TypeScript compilation check (`tsc -b`)

---

## Phase-by-Phase Test Additions

### Phase 1: PAYGW Withholding Router (C1 + C6)

**File:** `packages/shared/src/tax/paygwCalculator.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| TFN status routing | 8 | PROVIDED->Scale1, NOT_PROVIDED->47%, EXEMPT->0, invalid->throw, each with boundary amounts |
| Foreign resident placeholders | 4 | FOREIGN_RESIDENT->Schedule3 routing (placeholder with TODO for ATO data) |
| Closely held placeholders | 4 | CLOSELY_HELD->Schedule13 routing (placeholder) |
| Industry schedule placeholders | 2 | HORTICULTURE_SHEARING->Schedule6 routing (placeholder) |
| Tax offset | 4 | weeklyOffsetCents applied correctly: positive, zero, exceeds-tax, boundary |
| ETP/Backpay | 6 | ETP flat rate, BACKPAY standard routing, unknown paymentType throws |

**Golden Fixtures (pinned before changes):**
```typescript
// Pin existing Scale 1 + Scale 2 behaviour BEFORE modifying calculator
describe('golden fixtures (pre-C1)', () => {
  test.each(SCALE_1_GOLDEN_FIXTURES)('Scale 1: %s', ...);
  test.each(SCALE_2_GOLDEN_FIXTURES)('Scale 2: %s', ...);
});
```

### Phase 2: Medicare Levy Calculator (C2)

**New File:** `packages/shared/src/tax/medicareLevyCalculator.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| Full rate | 3 | Standard 2% levy at various income levels |
| Half rate | 3 | 1% levy (half exemption) |
| Exempt | 2 | Zero levy for EXEMPT category |
| Surcharge | 3 | 1% surcharge added to base levy |
| Low-income shade-in | 5 | Below threshold (0), within shade-in range (graduated), above range (full) — boundary tests |
| Error cases | 2 | Negative income throws, missing config throws |
| Integration | 2 | Verify levyCents is integer, verify effectiveRate calculation |

**Extension:** `packages/shared/src/tax/paygwCalculator.test.ts` (+12)

| Test Group | Count | Description |
|------------|-------|-------------|
| PAYGW + Medicare integration | 6 | Combined calculation produces correct totalWithholdingCents |
| Default behaviour | 3 | No medicareLevyCategory -> medicareLevyCents=0 |
| Edge cases | 3 | Zero gross + levy, high income + surcharge, low income + shade-in |

### Phase 3: GST Extensions (C11 + C12 + C13)

**File:** `packages/shared/src/tax/gstCalculator.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| Input-taxed denial | 3 | supplyType=INPUT_TAXED -> gstAmountCents=0, itcDenied=true |
| Mixed supply | 6 | taxablePercent at 0/25/50/75/100/boundary |
| Auto-detection | 4 | Category in inputTaxedCategories, in exemptions, not in either, explicit override |
| Default behaviour | 3 | No supplyType -> existing behaviour preserved |

### Phase 4: PAYGI Calculator (C3)

**New File:** `packages/shared/src/tax/paygiCalculator.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| Rate method | 6 | Standard rate, zero income, max rate, fractional rate, large income, precision |
| Amount method | 4 | Fixed amount, zero amount, missing amount throws, large amount |
| GDP uplift | 4 | Default 1.06x, custom factor, factor=1.0 (no uplift), factor with rate |
| Varied rate | 2 | isVaried flag, varied vs non-varied output |
| Annual reconciliation | 4 | Overpayment (credit), underpayment (debit), exact match, first-year |
| Threshold validation | 2 | Below entry threshold, above exit threshold |
| Error cases | 4 | RATE without rate, AMOUNT without amount, negative income, unknown method |
| Edge cases | 4 | Very small amounts, rounding, zero results, cents precision |

**Extension:** `apps/api-gateway/src/routes/tax.test.ts` (+8)

| Test Group | Count | Description |
|------------|-------|-------------|
| PAYGI endpoint | 4 | Rate method via API, amount method via API, validation errors, response shape |
| Schema validation | 4 | PAYGI in enum, required options, optional GDP uplift, invalid combinations |

### Phase 5: BAS Field Mapper (C4)

**New File:** `apps/api-gateway/src/services/basFieldMapper.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| Entry type mapping | 5 | Each entry type -> correct BAS field |
| Aggregation | 4 | Multiple entries of same type summed, mixed types, cross-validation |
| Nil return | 1 | Empty period -> zero-filled fields |
| GST_ADJUSTMENT | 2 | Adjustment entries aggregated separately |
| Calculated fields | 3 | label8A/8B/9 correct from components |

**New File:** `apps/api-gateway/src/routes/bas.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| POST /bas/prepare | 3 | Happy path, period not found, permission check |
| POST /bas/:id/finalise | 3 | Happy path, not-LOCKED rejection, already-finalised rejection |
| GET /bas/:id | 2 | Happy path, not found |

### Phase 6: Late-Posting Date Guard (C5)

**Extension:** `apps/api-gateway/src/services/ledgerService.test.ts` (+6)

| Test Group | Count | Description |
|------------|-------|-------------|
| WARN mode | 2 | Late entry created with flag, audit event emitted |
| BLOCK mode | 2 | Late entry rejected with 422, error code LATE_POSTING |
| Valid range | 1 | Entry within period range — no flag |
| Boundary | 1 | Entry exactly on period boundary dates |

**Extension:** `apps/api-gateway/src/routes/ledgers.test.ts` (+2)

### Phase 7: Automated Alert Generator (C7)

**New File:** `apps/api-gateway/src/services/alertGenerator.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| Variance alerts | 3 | >5% CRITICAL, >2% ERROR, >1% WARNING thresholds |
| Obligation alerts | 3 | Due in 7 days (WARNING), past due (ERROR), already satisfied (skip) |
| Connector alerts | 2 | 3+ consecutive failures, deduplication |

**Extension:** `apps/api-gateway/src/routes/alerts.test.ts` (+3)

### Phase 8: Business Controls (C8 + C9 + C10 + C14 + C15)

**New File:** `apps/api-gateway/src/routes/organisation.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| Status change | 2 | Set ADMINISTRATION, set CEASED |
| RBAC | 1 | Non-OWNER rejected |
| Audit | 1 | Status change creates audit event |

**New File:** `apps/api-gateway/src/routes/payees.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| CRUD | 4 | Create, list, get, update |
| Reclassify | 2 | Employee->Contractor with audit, reason required |
| RBAC | 1 | Reclassify requires OWNER |
| Soft delete | 1 | Delete sets deletedAt, not hard delete |

**Extension:** `apps/api-gateway/src/services/periodService.test.ts` (+2)

| Test Group | Count | Description |
|------------|-------|-------------|
| CEASED guard | 1 | Period creation blocked when businessStatus=CEASED |
| ADMINISTRATION | 1 | Period creation allowed with header |

**Extension:** `packages/shared/src/tax/superCalculator.test.ts` (+12)

| Test Group | Count | Description |
|------------|-------|-------------|
| SG charge | 8 | Interest calculation, admin charge, total, zero unpaid, boundary days |
| Salary sacrifice | 4 | Deduction from OTE, zero sacrifice, sacrifice > OTE floor |

**Multi-period correction:** 4 integration tests in `ledgerService.test.ts`
**Manual override:** 2 audit tests in `ledgerService.test.ts`

### Phase 9: Education Module (C16)

**New File:** `apps/api-gateway/src/routes/learning.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| Module listing | 3 | List, filter by published, tier gating |
| Progress tracking | 4 | Complete lesson, duplicate ignored, module completion, auto-certificate |
| Certificate | 3 | Issue, verify valid hash, verify tampered hash |
| Feature gate | 2 | Disabled returns 403, enabled allows access |

**New File:** `apps/api-gateway/src/services/learningService.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| Certificate hash | 3 | Generate hash, verify hash, tampered data fails |
| Progress | 3 | Track completion, module complete check, idempotent completion |

**New File:** `apps/api-gateway/src/routes/featureFlags.test.ts`

| Test Group | Count | Description |
|------------|-------|-------------|
| CRUD | 2 | List, toggle |
| RBAC | 1 | Non-OWNER rejected |
| Audit | 1 | Toggle creates audit event |

### Phase 10: Integration Hardening

**Extension:** `apps/api-gateway/src/services/evidenceService.test.ts` (+6)
**Extension:** `packages/shared/src/evidence/verifier.test.ts` (+2)
**Extension:** `apps/api-gateway/src/services/taxCalculationService.test.ts` (+4)

---

## Golden Fixture Strategy

### What Are Golden Fixtures?

Pre-computed, ATO-verified input/output pairs that pin calculator behaviour. Any change to calculator logic that alters a golden fixture output is a **release blocker**.

### Fixture Files

| Calculator | Fixture Location | Source |
|------------|-----------------|--------|
| PAYGW Scale 1 | `paygwCalculator.test.ts` inline | ATO NAT 1004 Table A |
| PAYGW Scale 2 | `paygwCalculator.test.ts` inline | ATO NAT 1004 Table B |
| HELP/SFSS | `paygwCalculator.test.ts` inline | ATO Schedule 8 |
| GST standard | `gstCalculator.test.ts` inline | 10% rate |
| Super SG | `superCalculator.test.ts` inline | 11.5% rate |
| FBT | `fbtCalculator.test.ts` inline | 47% rate |
| Medicare Levy | `medicareLevyCalculator.test.ts` inline | ATO Medicare Levy rates |
| PAYGI Rate | `paygiCalculator.test.ts` inline | Rate * income * uplift |
| BAS Field Mapping | `basFieldMapper.test.ts` inline | Entry type -> field mapping |

### Fixture Format

```typescript
const GOLDEN_FIXTURES: Array<{
  name: string;
  input: PaygwInput;
  expected: Partial<PaygwResult>;
}> = [
  {
    name: 'Weekly $1000 TFT resident Scale 1',
    input: { grossCents: 100000, payPeriod: 'WEEKLY', claimsTaxFreeThreshold: true, effectiveDate: new Date('2024-07-01') },
    expected: { taxCents: /* ATO-verified value */ },
  },
  // ...
];

test.each(GOLDEN_FIXTURES)('$name', ({ input, expected }) => {
  const result = calculator.calculate(input);
  expect(result).toMatchObject(expected);
});
```

---

## CI Pipeline Gates

### Current CI (`.github/workflows/ci.yml`)

```yaml
jobs:
  lint:           # ESLint + Prettier
  typecheck:      # tsc -b (all packages)
  unit-test:      # pnpm test (Vitest)
  e2e-test:       # Playwright with --with-deps chromium
  integration:    # API integration tests
  commitlint:     # Conventional commit messages
```

### Release Gate Additions

| Gate | Phase | Trigger | Blocking |
|------|-------|---------|----------|
| Golden fixture regression | 1+ | Every PR | Yes — any golden fixture change blocks merge |
| Calculator determinism check | 1+ | Every PR | Yes — same input must produce same output across 100 runs |
| Schema migration lint | 3, 5, 8, 9 | PR with migration | Yes — additive-only check (no DROP, no ALTER TYPE...RENAME) |
| BAS field balance check | 5+ | PR touching basFieldMapper | Yes — label9 = (label1A - label1B) + w4 + label8A - label8B |
| Evidence pack integrity | 10 | Every PR | Yes — verifier passes on enriched packs |
| Test count regression | All | Every PR | Yes — test count must be >= previous commit |

### Gate Implementation

```yaml
# Added to ci.yml
  golden-fixtures:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: pnpm install --frozen-lockfile
      - run: pnpm test -- --grep "golden fixture"
      - run: |
          CURRENT=$(pnpm test -- --reporter=json 2>/dev/null | jq '.numPassedTests')
          if [ "$CURRENT" -lt "$MINIMUM_TESTS" ]; then
            echo "Test count regression: $CURRENT < $MINIMUM_TESTS"
            exit 1
          fi
```

---

## Release Checklist

### Pre-Release (each phase)

- [ ] All existing 882 tests pass unchanged
- [ ] New tests pass
- [ ] `pnpm typecheck` clean (zero errors)
- [ ] `pnpm lint` clean
- [ ] No `TODO: verify ATO` markers in production code (moved to test fixtures or plugin config comments)
- [ ] Conventional commit messages for all phase commits
- [ ] No secrets in committed code (`.env` in `.gitignore`)

### Pre-RC Tag

- [ ] Full test suite passes (target count met)
- [ ] Golden fixtures verified against ATO publications
- [ ] Schema migrations tested: clean DB + existing DB with data
- [ ] Evidence pack verifier passes with enriched packs
- [ ] OpenAPI spec updated (auto-generated from route schemas)
- [ ] CHANGELOG.md updated with phase summary

### Pre-GA Tag

- [ ] All phases committed and tested
- [ ] `dev` -> `main` merge clean
- [ ] E2E smoke tests pass against built containers
- [ ] Performance baselines maintained (no >20% regression)
- [ ] Security scan clean (no new HIGH/CRITICAL findings)
- [ ] Documentation reviewed (audit docs match implementation)

---

## Test Count Trajectory

| Milestone | Phase | Expected Tests | Confidence |
|-----------|-------|---------------|------------|
| Baseline | — | 882 | Verified |
| Calculator Complete | 4 | ~990 | High |
| BAS + Guards | 7 | ~1032 | High |
| All Controls | 9 | ~1090 | Medium |
| GA | 10 | ~1102 | Medium |

**Minimum acceptable for v1.1.0 GA:** 1050 tests (allowing for test consolidation)

---

## Regression Risk Matrix

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Existing PAYGW tests break from C1 changes | LOW | HIGH | Golden fixtures pinned before changes; default inputs preserve behaviour |
| GST calculator changes break existing tests | LOW | HIGH | `supplyType` defaults to auto-detect (TAXABLE); `taxablePercent` defaults to 100 |
| Schema migration fails on existing data | LOW | MEDIUM | Test migration on copy of production-like data; rollback plan |
| New routes conflict with existing routes | VERY LOW | MEDIUM | All new routes use unique prefixes; no path overlap |
| Performance regression from new middleware checks | LOW | LOW | Late-posting guard is single date comparison; alert generator is async |
| Evidence pack format breaks verifier | MEDIUM | HIGH | Verifier updated in same phase as evidence enrichment; backward-compatible optional fields |
