# End-to-End BAS Accuracy Test Guide

**Purpose:** Prove that ClearCompliance produces correct BAS numbers from realistic ledger entries.
**Priority:** P0 — This is the single highest-risk item. One wrong BAS number kills the product.

> **Revision (PR — BAS accuracy gap 1 closure, Nov 2026):** the entry-type table,
> derived fields, Label 9 formula and Scenario 1 expectations below were corrected
> to the ATO's label mapping (PR #121). The previous version encoded the old,
> wrong mapping — W4 as the PAYGW total, W3 as ABN withholding, 5A/6A as
> credits subtracted from Label 9, LCT at 7A/7B — which is exactly how the
> gap existed: the guide, the service and the tests all agreed with each
> other and all disagreed with the ATO. See
> `docs/BAS_ACCURACY_ROOT_CAUSE_GAP1.md` for the full root cause.

---

## Why This Matters

A BAS agent's minimum requirement is **accuracy to the cent**. The platform has:
- NAT 1004 coefficient tables (au-2021 through au-2025)
- 9 tax types per year plugin
- BAS field mapping logic in `basService.ts`
- Conformance tests for individual `y = ax - b` lookups

What it now **has** (this PR): `basAccuracy.test.ts` with 16 scenarios — S1–S10
(ledger-input scenarios, corrected to the ATO mapping) plus S11–S16, whose
PAYGW is derived from the ATO NAT 1004 coefficients and whose GST is derived
from GST-inclusive sales/purchases, each cross-checked by hand arithmetic and
against the ATO's published instructions. What it still does **NOT** have:
a BAS verified against a real lodged return — see "After the Test".

---

## How BAS Preparation Works (Code Path)

```
Ledger Entries → prepareBas() → Aggregate by type → Map to BAS fields → Calculate derived fields → Label 9 total
```

**Key file:** `apps/api-gateway/src/services/basService.ts` (lines 264-750)

### Entry Type → BAS Field Mapping

| Ledger Entry Type | BAS Field | Description |
|-------------------|-----------|-------------|
| `PAYROLL_GROSS` | W1 | Gross wages paid |
| `PAYGW_WITHHELD` | W2 | Tax withheld from wages |
| `ABN_WITHHOLDING` | W4 | Amounts withheld where no ABN was quoted (W4 is NOT the PAYGW total) |
| `VOLUNTARY_WITHHOLDING` | W5 (part) | Voluntary-agreement withholding — counted in the W5 total, not stored as W5 itself |
| *(no entry type)* | W3 | Other amounts withheld — no ledger entry type exists, so W3 is always 0 |
| `GST_COLLECTED` | 1A | GST on sales (GST component only) |
| `GST_PAID` | 1B | GST on purchases (GST component only) |
| `NON_CASH_BENEFIT` | W1 (added) | Non-cash benefits (Division 14) |
| `PAYG_INSTALMENT` | T9 | PAYG instalment amount (effective instalment; summary 5A = T9) |
| `PAYG_CREDIT` | *(stored only)* | Legacy credit input — stored on the record, **not** subtracted from Label 9 and **not** summary label 4 |
| `FBT_INSTALMENT` | F1 | FBT instalment amount |
| `FUEL_TAX_CREDIT` | 7D | Fuel tax credit (dollars the ATO owes you) |
| *(no entry type)* | 7C | Fuel tax credit over-claim (dollars you owe) — cannot currently be entered; the `label7CEligibleLitres` column holds litres, not this amount |
| `WET_PAYABLE` | 1C | Wine equalisation tax |
| `LCT_PAYABLE` | 1E | Luxury car tax payable (7A/7B are deprecated aliases for these columns) |
| `LCT_REFUNDABLE` | 1F | Luxury car tax refundable |

### Derived Fields (Calculated, Not From Entries)

```
W4 = ABN withholding only      (amounts withheld where no ABN was quoted)
W5 = W2 + W4 + W3               (total amounts withheld; copied to summary label 4)
Label 4 (summary) = W5          (NOT the legacy PAYG_CREDIT input)
5A = T9                         (PAYG instalment owed)
6A = F3 if varied, else F1      (FBT instalment owed)
T11 = T1 x T2 / 10000           (calculated instalment; ATO T4 is the variation reason code)
G1 = 1A × 11                    (GST-inclusive sales total)
G11 = 1B × 11                   (GST-inclusive purchases total)
G5 = G2 + G3 + G4               (GST-free subtotal, from overrides)
G6 = G1 - G5                    (taxable sales)
G8 = G6 + G7                    (sales after adjustments)
G12 = G10 + G11                 (total purchases)
G16 = G13 + G14 + G15           (non-GST purchases)
G17 = G12 - G16                 (purchases subject to GST)
G19 = G17 + G18                 (purchases after adjustments)
G20 = round(G19 / 11)           (GST on purchases; note: the ATO worksheet
                               rounds G20 DOWN — a 1c difference is possible
                               on this informational field and does not feed
                               Label 9)
```

### Label 9 Formula (Total Payable)

```
Label 9 = 8A - 8B, payable if 8A > 8B, refundable if 8B > 8A
  8A = 1A + 1C + 1E + Label 4 (= W5) + 5A (= T9) + 6A (= F3 if varied, else F1) + 7C
  8B = 1B + 1D + 1F + 5B + 6B + 7D
  (5B = PAYG variation credit, 6B = FBT variation credit,
  7C = fuel tax credit OVER-CLAIM in dollars — an amount you owe;
  7D = fuel tax credit in dollars — an amount the ATO owes you.
  Careful: the repo column `label7CEligibleLitres` holds eligible LITRES,
  which is a different figure from the ATO's 7C dollars and is correctly
  NOT added to 8A. There is currently no entry type for a genuine 7C
  over-claim — see `docs/BAS_ACCURACY_ROOT_CAUSE_GAP1.md`.)
```

---

## Step-by-Step: Writing the Test

### Step 1: Create the Test File

**File:** `apps/api-gateway/src/services/basAccuracy.test.ts`

### Step 2: Set Up Test Scenarios

Each scenario represents a realistic quarterly BAS for a different business type.

#### Scenario 1: Small Employer (PAYGW + GST only)

**Business:** Cafe with 3 employees, quarterly BAS, GST-registered.

**Ledger entries for Q4 2025 (Oct-Dec):**

| # | Type | Amount (cents) | Description |
|---|------|----------------|-------------|
| 1 | `PAYROLL_GROSS` | 1,500,000 | Oct wages (3 staff × $5,000) |
| 2 | `PAYROLL_GROSS` | 1,500,000 | Nov wages |
| 3 | `PAYROLL_GROSS` | 1,500,000 | Dec wages |
| 4 | `PAYGW_WITHHELD` | 285,000 | Oct PAYGW (avg 19% rate) |
| 5 | `PAYGW_WITHHELD` | 285,000 | Nov PAYGW |
| 6 | `PAYGW_WITHHELD` | 285,000 | Dec PAYGW |
| 7 | `GST_COLLECTED` | 450,000 | Oct GST on sales ($49,500 revenue ÷ 11) |
| 8 | `GST_COLLECTED` | 520,000 | Nov GST on sales |
| 9 | `GST_COLLECTED` | 680,000 | Dec GST on sales (Christmas rush) |
| 10 | `GST_PAID` | 180,000 | Oct GST on purchases |
| 11 | `GST_PAID` | 195,000 | Nov GST on purchases |
| 12 | `GST_PAID` | 250,000 | Dec GST on purchases |

**Expected BAS (manual calculation):**

```
W1 = 1,500,000 + 1,500,000 + 1,500,000 = 4,500,000 ($45,000.00)
W2 = 285,000 + 285,000 + 285,000 = 855,000 ($8,550.00)
W3 = 0 (no entry type exists)
W4 = 0 (no ABN withholding in this scenario)
W5 = 855,000 ($8,550.00) — total withheld, copied to summary label 4

1A = 450,000 + 520,000 + 680,000 = 1,650,000 ($16,500.00)
G1 = 1,650,000 × 11 = 18,150,000 ($181,500.00)
1B = 180,000 + 195,000 + 250,000 = 625,000 ($6,250.00)
G11 = 625,000 × 11 = 6,875,000 ($68,750.00)

GST payable = 1A - 1B = 1,650,000 - 625,000 = 1,025,000 ($10,250.00)

Label 9 = 8A - 8B
  8A = 1A 1,650,000 + Label 4 855,000 = 2,505,000
  8B = 1B 625,000
  Label 9 = 2,505,000 - 625,000 = 1,880,000 ($18,800.00) — total unchanged
  by the mapping correction; only W4/W5 attribution changed.
```

#### Scenario 2: Medium Employer (PAYGW + GST + PAYGI + Super)

**Business:** IT consultancy with 8 employees, quarterly BAS with PAYG instalments.

Add entries for PAYG_INSTALMENT, SUPER_CONTRIBUTED, and override fields T1/T2.

#### Scenario 3: Employer with FBT + Fuel Tax Credits

**Business:** Transport company with fleet vehicles, FBT liable, fuel tax credits.

Add entries for FBT_INSTALMENT, FUEL_TAX_CREDIT, NON_CASH_BENEFIT (vehicle fringe benefits).

#### Scenario 4: Full BAS with All 9 Tax Types

**Business:** Large employer with WET (wine producer), LCT (luxury car dealer), and all credits.

Tests the complete Label 9 formula with all positive and negative components.

#### Scenario 5: Simpler BAS Mode

**Business:** Micro-business (turnover < $10M), simpler BAS reporting.

Only G1, 1A, 1B should be populated. All G2-G20 fields should be zero.

#### Scenarios 6–16 (in `basAccuracy.test.ts`)

| # | What it proves | Label 9 |
|---|----------------|---------|
| 6 | Large figures (cents precision at $2.2M) | $2,200,000.00c-equiv — see test |
| 7 | Refund case (credits exceed debits) | −$6,500 (refundable; was −$9,500 under the old mapping) |
| 8 | GST worksheet G20 rounding (1c ATO round-down note) | $1,000,000c |
| 9 | FBT variation (F3 overrides F1 in 6A) | $700,000c |
| 10 | Zero BAS (no entries) | $0 |
| 11 | **Calculator-verifiable:** single employee $1,000/wk, Scale 2, 13 Friday pays Q4 2025; $143/wk from NAT 1004, cross-checked vs NAT 1005 ($39/wk at $563.60) and annual tax + Medicare | $2,359 |
| 12 | As S11 with $1,100/wk, Scale 2 ($175/wk); GST derived from $12,100 sales / $6,050 purchases | $2,825 |
| 13 | Scale 1 (no tax-free threshold) $1,000/wk ($255/wk — correct ATO behaviour; the excess is refunded on assessment) | $3,815 |
| 14 | Fortnightly $2,000, Scale 2, 7 pays ($286/fortnight — weekly formula doubled, rounded after doubling) | $2,402 |
| 15 | PAYG instalment Option 2, ATO worked example: T1 $20,100 × 1.7% = $341.70 → T11/5A $341.70 (paper BAS entry $341 — 70c whole-dollar lodgement difference, SBR conversion owns it) | $641.70 |
| 16 | GST-only refund: $5,500 sales vs $22,000 purchases (pure refund branch, no PAYG_CREDIT) | −$1,500 (refundable) |

Fixtures: `apps/api-gateway/src/services/__fixtures__/bas-golden.json`
(S1, S2, S4), `bas-golden-scale2-weekly.json` (S11),
`bas-golden-scale2-1100-weekly.json` (S12),
`bas-golden-scale1-weekly.json` (S13),
`bas-golden-scale2-fortnightly.json` (S14),
`bas-golden-instalment-option2.json` (S15),
`bas-golden-gst-derived-refund.json` (S16). Each fixture records its ATO
sources (with URLs), the full derivation, cross-checks and honest limits.

### Step 3: Test Structure (Pseudocode)

```typescript
describe('BAS accuracy — end-to-end', () => {
  // For each scenario:
  // 1. Create org + period (LOCKED)
  // 2. Create ledger entries with exact amounts
  // 3. Call basService.prepareBas()
  // 4. Assert EVERY BAS field matches manual calculation
  // 5. Assert Label 9 matches manual total
  // 6. Assert fieldMapping.sourceEntryIds trace back to correct entries

  it('scenario 1: small employer (PAYGW + GST)', async () => {
    // Create entries...
    const bas = await basService.prepareBas(orgId, periodId, userId);

    // PAYGW section
    expect(bas.w1GrossWagesCents).toBe(4_500_000);
    expect(bas.w2PAYGWWithheldCents).toBe(855_000);
    expect(bas.w3ABNWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0); // no ABN withholding
    expect(bas.w5VoluntaryAgreementCents).toBe(855_000); // W5 total

    // GST section
    expect(bas.label1AGSTOnSalesCents).toBe(1_650_000);
    expect(bas.g1TotalSalesCents).toBe(18_150_000);
    expect(bas.label1BGSTOnPurchasesCents).toBe(625_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(6_875_000);
    expect(bas.gstPayableCents).toBe(1_025_000);

    // Total
    expect(bas.label9TotalPayableCents).toBe(1_880_000);
  });

  it('scenario 2: with PAYG instalments and overrides', async () => {
    // Create entries + call with overrides: { t1InstalmentIncomeCents, t2InstalmentRateBasisPts }
    // Assert T11 = round(T1 × T2 / 10000) (ATO T4 is the reason code)
    // Assert T9 includes instalment
    // Assert Label 9 includes T9
  });

  it('scenario 3: FBT + fuel tax credits reduce Label 9', async () => {
    // Create FBT_INSTALMENT, FUEL_TAX_CREDIT, NON_CASH_BENEFIT entries
    // Assert F1 populated, 7D populated
    // Assert NON_CASH_BENEFIT added to W1
    // Assert Label 9 subtracts 7D (fuel credit)
  });

  it('scenario 4: full BAS with all tax types', async () => {
    // Create entries for all 14 entry types
    // Assert every BAS field
    // Assert Label 9 = sum of all positives - sum of all negatives
  });

  it('scenario 5: simpler BAS zeros out G2-G20', async () => {
    // Create GST entries only
    // Call with simplerBas mode
    // Assert G2-G20 all zero
    // Assert only G1, 1A, 1B, Label 9 populated
  });
});
```

### Step 4: Run and Verify

```bash
# Run the accuracy tests
pnpm -F @clearcompliance/api-gateway test -- --grep "BAS accuracy"

# Should see all 5 scenarios pass with exact cent values
```

### Step 5: Cross-Reference with ATO

For each scenario, manually calculate the expected BAS using:

1. **ATO BAS worksheet:** https://www.ato.gov.au/calculators-and-tools/gst-bas-worksheet
2. **ATO PAYGW calculator:** https://www.ato.gov.au/calculators-and-tools/tax-withheld-calculator
3. **NAT 1004 Schedule 1:** Published coefficient tables (already in plugins)

The test values should match the ATO calculator outputs **to the cent**.

---

## Existing Test Files (Reference)

| File | What It Tests | Gap |
|------|---------------|-----|
| `basService.test.ts` | Unit tests for individual methods, mocked Prisma | Does NOT test full pipeline with real aggregation |
| `basService.overrides.test.ts` | Override/adjustment recalculation | Does NOT verify base calculations are correct |
| `conformance/paygw-conformance.test.ts` | Individual `y = ax - b` bracket lookups | Does NOT test BAS field mapping from entries |

**The new test fills the gap:** realistic entries → correct BAS fields → correct Label 9.

---

## Definition of Done

- [x] 16 test scenarios covering all entry types (was 5 at first draft; 10 after PR #121; 16 with S11–S16 in this PR)
- [x] Every BAS field asserted (not just Label 9)
- [x] Manual calculations documented alongside expected values (in the test file comments and the `__fixtures__/bas-golden*.json` files)
- [ ] `fieldMapping.sourceEntryIds` verified (audit trail integrity)
- [ ] Test runs in CI (no external dependencies) — **must run before merge; local vitest only so far**
- [x] At least one scenario matches ATO published calculations exactly — S11–S14 from NAT 1004 Schedule 1 (2025-26) coefficients, cross-checked against the NAT 1005 weekly tax table worked example and annual tax + Medicare reconciliations; S15 is the ATO's own PAYG instalments worked example (T1 $20,100 × 1.7%). **Note:** this is verification against the ATO's *published instructions and formulas plus hand arithmetic*, not an interactive ATO online calculator session (no live browser was used). A live calculator / EVTE / PVT session is still an open external step — see "After the Test".

---

## After the Test

Once the accuracy test passes, the next step is **real-world validation:**

1. Get a BAS agent to provide 3 historical BAS returns with source data
2. Enter the same data into ClearCompliance
3. Compare output field-by-field
4. Any discrepancy = P0 bug fix before pilot launch
