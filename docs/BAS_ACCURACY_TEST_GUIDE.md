# End-to-End BAS Accuracy Test Guide

**Purpose:** Prove that ClearCompliance produces correct BAS numbers from realistic ledger entries.
**Priority:** P0 — This is the single highest-risk item. One wrong BAS number kills the product.

---

## Why This Matters

A BAS agent's minimum requirement is **accuracy to the cent**. The platform has:
- NAT 1004 coefficient tables (au-2021 through au-2025)
- 9 tax types per year plugin
- BAS field mapping logic in `basService.ts`
- Conformance tests for individual `y = ax - b` lookups

What it does **NOT** have: a test that creates realistic transactions and asserts the resulting BAS matches a known-correct manual calculation.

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
| `ABN_WITHHOLDING` | W4 | Amounts withheld where no ABN is quoted (ATO W4) |
| `VOLUNTARY_WITHHOLDING` | (in W5 total) | Voluntary agreement withholding — counted in the W5 total, not a separate label |
| `GST_COLLECTED` | 1A | GST on sales (GST component only) |
| `GST_PAID` | 1B | GST on purchases (GST component only) |
| `NON_CASH_BENEFIT` | W1 (added) | Non-cash benefits (Division 14) |
| `PAYG_INSTALMENT` | T9 | PAYG instalment amount |
| `PAYG_CREDIT` | (stored only) | Legacy PAYG credit — no ATO summary label; stored for audit, NOT subtracted from Label 9 |
| `FBT_INSTALMENT` | F1 | FBT instalment amount |
| `FUEL_TAX_CREDIT` | 7D | Fuel tax credit |
| `WET_PAYABLE` | 1C | Wine equalisation tax |
| `LCT_PAYABLE` | 1E | Luxury car tax payable (ATO label) |
| `LCT_REFUNDABLE` | 1F | Luxury car tax refundable (ATO label) |

### Derived Fields (Calculated, Not From Entries)

```
W4 = ABN withholding only      (amounts withheld where no ABN is quoted)
W5 = W2 + W4 + W3 (+ voluntary withholding in the total)  (total amounts withheld)
4  = W5                        (summary label 4, an amount owed)
T11 = T1 x T2 / 10000          (Option 2 instalment amount, written at 5A;
                                ATO T4 is the variation reason code, not an amount)
5A = PAYG instalment owed      (T7 varied, T11 calculated, or ledger entries)
6A = FBT instalment owed       (F1, or F3 if varied)
G1 = 1A × 11                    (GST-inclusive sales total)
G11 = 1B × 11                   (GST-inclusive purchases total)
G5 = G2 + G3 + G4               (GST-free subtotal, from overrides)
G6 = G1 - G5                    (taxable sales)
G8 = G6 + G7                    (sales after adjustments)
G12 = G10 + G11                 (total purchases)
G16 = G13 + G14 + G15           (non-GST purchases)
G17 = G12 - G16                 (purchases subject to GST)
G19 = G17 + G18                 (purchases after adjustments)
G20 = round(G19 / 11)           (GST on purchases)
```

### Label 9 Formula (Total Payable)

```
ATO summary (BAS form NAT 4189-09.2025; see bas-golden.json for sources):
  8A = 1A + 1C + 1E + 4 (W5) + 5A + 6A + 7C
  8B = 1B + 1D + 1F + 5B + 6B + 7D
  Label 9 = 8A - 8B

Label 9 = GST payable (1A - 1B)
        + W5 (total withheld, summary label 4)
        + 5A (PAYG instalment owed)
        + 6A (FBT instalment owed)
        + 1C (WET payable)
        + 1E (LCT payable)
        - 1F (LCT refundable)
        - 5B (credit from PAYG instalment variation)
        - 6B (credit from FBT instalment variation)
        - 7D (fuel tax credit)

There is NO "Label 4 credit" in the ATO summary, and 5A/6A are
amounts OWED, not credits. Legacy PAYG_CREDIT entries and the
5A/6A override inputs are stored for audit only and are NOT
subtracted from Label 9. (Corrected 22 Nov 2026; the previous
formula understated scenario 4 by $7,500 — see bas-golden.json.)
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
W3 = 0
W4 = 0 (no ABN withholding — ATO W4 is no-ABN withholding only)
W5 = 855,000 ($8,550.00) — total withheld, copied to summary label 4

1A = 450,000 + 520,000 + 680,000 = 1,650,000 ($16,500.00)
G1 = 1,650,000 × 11 = 18,150,000 ($181,500.00)
1B = 180,000 + 195,000 + 250,000 = 625,000 ($6,250.00)
G11 = 625,000 × 11 = 6,875,000 ($68,750.00)

GST payable = 1A - 1B = 1,650,000 - 625,000 = 1,025,000 ($10,250.00)

Label 9 = 1,025,000 + 855,000 = 1,880,000 ($18,800.00)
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
    expect(bas.w4TotalPAYGWCents).toBe(855_000);
    expect(bas.w5VoluntaryAgreementCents).toBe(0);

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
    // Assert T4 = round(T1 × T2 / 10000)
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

- [ ] 5 test scenarios covering all entry types
- [ ] Every BAS field asserted (not just Label 9)
- [ ] Manual calculations documented alongside expected values
- [ ] `fieldMapping.sourceEntryIds` verified (audit trail integrity)
- [ ] Test runs in CI (no external dependencies)
- [ ] At least one scenario matches ATO online calculator output exactly

---

## After the Test

Once the accuracy test passes, the next step is **real-world validation:**

1. Get a BAS agent to provide 3 historical BAS returns with source data
2. Enter the same data into ClearCompliance
3. Compare output field-by-field
4. Any discrepancy = P0 bug fix before pilot launch
