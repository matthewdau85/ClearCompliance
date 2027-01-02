// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Accuracy — End-to-End Tests
 *
 * Proves that ClearCompliance produces correct BAS numbers from realistic
 * ledger entries. Each scenario represents a real quarterly BAS for a
 * different business type, with manual calculations documented inline.
 *
 * 16 scenarios: 1-10 (author hand calculations, cross-checked against the
 * ATO summary in bas-golden.json), 11-14 (PAYGW derived from real payees
 * through the ATO NAT 1004 formula, calculator-verified), 15 (PAYG
 * instalment Option 2 — the ATO's own worked example), 16 (GST-only
 * refund with GST derived from gross amounts).
 *
 * See docs/BAS_ACCURACY_TEST_GUIDE.md for the test methodology.
 *
 * ATO label mapping (corrected 22 Nov 2026, per
 * __fixtures__/bas-golden.json): W4 = no-ABN withholding only;
 * W5 = W2 + W4 + W3 total withheld, copied to summary label 4;
 * T11 = T1 x T2 (Option 2), ATO T4 is the variation reason code, not
 * an amount; 5A/6A are amounts OWED; LCT is 1E/1F. Label 9 = 8A - 8B.
 * Legacy PAYG_CREDIT entries have no ATO summary label and are NOT
 * subtracted from Label 9.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import { BasService } from './basService.js';
import { PaygwCalculator } from '@clearcompliance/shared';
import { au2025Plugin } from '@clearcompliance/plugins';
import type { PrismaClient } from '@prisma/client';
import type { BasOverrides } from './basService.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const ORG_ID = 'org_accuracy_test';
const PERIOD_ID = 'period_q4_2025';
const USER_ID = 'user_bas_preparer';

const mockLockedPeriod = {
  id: PERIOD_ID,
  organisationId: ORG_ID,
  periodType: 'QUARTERLY',
  startDate: new Date('2025-10-01T00:00:00.000Z'),
  endDate: new Date('2025-12-31T23:59:59.999Z'),
  status: 'LOCKED',
  version: 2,
  lockedAt: new Date('2026-01-05'),
  lockedByUserId: USER_ID,
  createdAt: new Date(),
  updatedAt: new Date(),
};

let entryIdCounter = 0;

function makeEntry(
  entryType: string,
  amountCents: number,
  description: string,
  month: number = 10,
) {
  return {
    id: `entry_accuracy_${++entryIdCounter}`,
    organisationId: ORG_ID,
    accountId: 'acc_operating',
    periodId: PERIOD_ID,
    entryType,
    amountCents,
    description,
    metadata: null,
    idempotencyKey: null,
    postedAt: new Date(`2025-${String(month).padStart(2, '0')}-15`),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function createMockPrisma(
  entries: ReturnType<typeof makeEntry>[],
  opts?: { simplerBas?: boolean },
) {
  const prisma: Record<string, any> = {
    period: {
      findFirst: vi.fn().mockResolvedValue(mockLockedPeriod),
    },
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        simplerBas: opts?.simplerBas ?? false,
        gstRegistered: true,
        basFrequency: 'QUARTERLY',
      }),
    },
    obligation: {
      upsert: vi.fn().mockImplementation((args) => ({
        id: 'obligation_001',
        ...args.create,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    },
    ledgerEntry: {
      findMany: vi.fn().mockResolvedValue(entries),
      create: vi.fn().mockImplementation((args) => ({
        id: `payment_entry_${++entryIdCounter}`,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    },
    account: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 'audit_001' }),
    },
    basReturn: {
      create: vi.fn().mockImplementation((args) => ({
        id: 'bas_return_accuracy',
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      findFirst: vi.fn().mockResolvedValue(null), // No existing BAS
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockImplementation((args) => ({
        id: args.where.id,
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    $executeRaw: vi.fn().mockResolvedValue(0),
  };
  prisma.$transaction = vi
    .fn()
    .mockImplementation(async (fn: (tx: PrismaClient) => Promise<unknown>) =>
      fn(prisma as unknown as PrismaClient),
    );
  return prisma as unknown as PrismaClient;
}

// ---------------------------------------------------------------------------
// Test Scenarios
// ---------------------------------------------------------------------------

describe('BAS accuracy — end-to-end', () => {
  beforeEach(() => {
    entryIdCounter = 0;
  });

  // =========================================================================
  // Scenario 1: Small Employer (PAYGW + GST only)
  // =========================================================================
  //
  // Business: Cafe with 3 employees, quarterly BAS, GST-registered.
  // Q4 2025 (Oct-Dec)
  //
  // Manual calculation:
  //   W1 = 1,500,000 + 1,500,000 + 1,500,000 = 4,500,000 ($45,000.00)
  //   W2 = 285,000 + 285,000 + 285,000 = 855,000 ($8,550.00)
  //   W3 = 0 (no other withholding)
  //   W4 = 0 (no ABN withholding — ATO W4 is no-ABN withholding only)
  //   W5 = W2 + W4 + W3 = 855,000 ($8,550.00) — total withheld,
  //        copied to summary label 4
  //   1A = 450,000 + 520,000 + 680,000 = 1,650,000 ($16,500.00)
  //   G1 = 1A × 11 = 18,150,000 ($181,500.00)
  //   1B = 180,000 + 195,000 + 250,000 = 625,000 ($6,250.00)
  //   G11 = 1B × 11 = 6,875,000 ($68,750.00)
  //   GST payable = 1A - 1B = 1,025,000 ($10,250.00)
  //   Label 9 = GST payable + W5 (label 4) = 1,025,000 + 855,000 = 1,880,000 ($18,800.00)
  //
  it('scenario 1: small employer (PAYGW + GST)', async () => {
    const entries = [
      // Payroll: 3 staff × $5,000/month = $15,000/month gross
      makeEntry('PAYROLL_GROSS', 1_500_000, 'Oct wages (3 staff × $5,000)', 10),
      makeEntry('PAYROLL_GROSS', 1_500_000, 'Nov wages', 11),
      makeEntry('PAYROLL_GROSS', 1_500_000, 'Dec wages', 12),
      // PAYGW: avg 19% rate
      makeEntry('PAYGW_WITHHELD', 285_000, 'Oct PAYGW', 10),
      makeEntry('PAYGW_WITHHELD', 285_000, 'Nov PAYGW', 11),
      makeEntry('PAYGW_WITHHELD', 285_000, 'Dec PAYGW', 12),
      // GST collected (GST component only = revenue ÷ 11)
      makeEntry('GST_COLLECTED', 450_000, 'Oct GST on sales ($49,500 ÷ 11)', 10),
      makeEntry('GST_COLLECTED', 520_000, 'Nov GST on sales', 11),
      makeEntry('GST_COLLECTED', 680_000, 'Dec GST on sales (Christmas rush)', 12),
      // GST paid on purchases
      makeEntry('GST_PAID', 180_000, 'Oct GST on purchases', 10),
      makeEntry('GST_PAID', 195_000, 'Nov GST on purchases', 11),
      makeEntry('GST_PAID', 250_000, 'Dec GST on purchases', 12),
    ];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    // PAYGW section
    expect(bas.w1TotalSalaryWagesCents).toBe(4_500_000);
    expect(bas.w2AmountWithheldCents).toBe(855_000);
    expect(bas.w3AbnWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0); // ATO W4 — no ABN withholding here
    // w5 column holds the ATO W5 TOTAL withheld (column name is legacy)
    expect(bas.w5VoluntaryAgreementCents).toBe(855_000);

    // GST section
    expect(bas.label1AGSTOnSalesCents).toBe(1_650_000);
    expect(bas.g1TotalSalesCents).toBe(18_150_000);
    expect(bas.label1BGSTPurchasesCents).toBe(625_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(6_875_000);
    expect(bas.gstPayableCents).toBe(1_025_000);

    // Derived GST fields (no overrides = zero for non-simpler, except G6/G8/G12/G17/G19/G20)
    expect(bas.g2ExportSalesCents).toBe(0);
    expect(bas.g3OtherGSTFreeCents).toBe(0);
    expect(bas.g4InputTaxedSalesCents).toBe(0);
    expect(bas.g5GSTFreeSubtotalCents).toBe(0);
    expect(bas.g6TotalSalesSubjectCents).toBe(18_150_000); // G1 - G5
    expect(bas.g7AdjustmentsCents).toBe(0);
    expect(bas.g8TotalSalesAfterAdjCents).toBe(18_150_000); // G6 + G7
    expect(bas.g10CapitalPurchasesCents).toBe(0);
    expect(bas.g12TotalPurchasesCents).toBe(6_875_000); // G10 + G11
    expect(bas.g13InputTaxedPurchasesCents).toBe(0);
    expect(bas.g16SubtotalPurchases2Cents).toBe(0); // G13 + G14 + G15
    expect(bas.g17TotalPurchasesSubjectCents).toBe(6_875_000); // G12 - G16
    expect(bas.g18AdjustmentsPurchCents).toBe(0);
    expect(bas.g19TotalPurchasesAfterAdjCents).toBe(6_875_000); // G17 + G18
    expect(bas.g20PurchasesGSTCents).toBe(625_000); // G19 / 11 = 6,875,000 / 11 = 625,000

    // PAYG instalment, FBT, credits — all zero
    expect(bas.t9InstalmentAmountCents).toBe(0);
    expect(bas.f1AtoInstalmentCents).toBe(0);
    expect(bas.label4PaygCreditCents).toBe(0);
    expect(bas.label5AInstalmentCreditCents).toBe(0);
    expect(bas.label5BVariationCreditCents).toBe(0);
    expect(bas.label6ADeferredInstalmentCents).toBe(0);
    expect(bas.label6BDeferredCreditCents).toBe(0);
    expect(bas.label1CNetWETPayableCents).toBe(0);
    expect(bas.label7ALCTPayableCents).toBe(0);
    expect(bas.label7BLCTRefundableCents).toBe(0);
    expect(bas.label7DFuelTaxCreditCents).toBe(0);

    // Total payable — the bottom line
    expect(bas.totalPayableCents).toBe(1_880_000);

    // Field mapping audit trail
    const mapping = bas.fieldMapping as any;
    expect(mapping.w1.cents).toBe(4_500_000);
    expect(mapping.w1.sourceEntryIds).toHaveLength(3); // 3 payroll entries
    expect(mapping.label1A.cents).toBe(1_650_000);
    expect(mapping.label1A.sourceEntryIds).toHaveLength(3); // 3 GST collected entries
    expect(mapping.label1B.cents).toBe(625_000);
    expect(mapping.label1B.sourceEntryIds).toHaveLength(3); // 3 GST paid entries
    expect(mapping.w4.cents).toBe(0);
    expect(mapping.w5.cents).toBe(855_000);
    expect(mapping.label4.cents).toBe(855_000); // summary label 4 = W5
    expect(mapping.label9.cents).toBe(1_880_000);
  });

  // =========================================================================
  // Scenario 2: Medium Employer (PAYGW + GST + PAYG Instalments + ABN)
  // =========================================================================
  //
  // Business: IT consultancy with 8 employees, quarterly BAS, PAYG instalments.
  // Q4 2025 (Oct-Dec)
  //
  // Manual calculation:
  //   W1 = 3,200,000 + 3,200,000 + 3,200,000 = 9,600,000 ($96,000.00)
  //   W2 = 640,000 + 640,000 + 640,000 = 1,920,000 ($19,200.00)
  //   W3 = 0 (no other withholding — ATO W3 is interest/dividends/TFN etc.)
  //   W4 = 120,000 (ABN withholding — ATO W4 is no-ABN withholding only)
  //   W5 = W2 + W4 + W3 + voluntary 50,000 = 2,090,000 ($20,900.00),
  //        copied to summary label 4
  //   1A = 2,000,000 + 2,200,000 + 2,800,000 = 7,000,000 ($70,000.00)
  //   G1 = 7,000,000 × 11 = 77,000,000 ($770,000.00)
  //   1B = 800,000 + 900,000 + 1,100,000 = 2,800,000 ($28,000.00)
  //   G11 = 2,800,000 × 11 = 30,800,000 ($308,000.00)
  //   GST payable = 7,000,000 - 2,800,000 = 4,200,000 ($42,000.00)
  //   T1 = 25,000,000 (override: instalment income $250,000)
  //   T2 = 800 (override: 8.00% rate = 800 basis points)
  //   T11 = round(25,000,000 × 800 / 10000) = 2,000,000 ($20,000.00)
  //        (Option 2 instalment amount; ATO T4 is the variation reason
  //        code, not an amount — the stored t4 column holds this T11 value)
  //   5A = T9 = 2,000,000 (no variation — instalment owed)
  //   Label 9 = 4,200,000 (GST) + 2,090,000 (W5/label 4) + 2,000,000 (5A)
  //           = 8,290,000 ($82,900.00)
  //
  it('scenario 2: medium employer (PAYGW + GST + PAYG instalments + ABN withholding)', async () => {
    const entries = [
      // Payroll: 8 staff, avg $4,000/month each
      makeEntry('PAYROLL_GROSS', 3_200_000, 'Oct wages (8 staff)', 10),
      makeEntry('PAYROLL_GROSS', 3_200_000, 'Nov wages', 11),
      makeEntry('PAYROLL_GROSS', 3_200_000, 'Dec wages', 12),
      // PAYGW: avg 20% rate
      makeEntry('PAYGW_WITHHELD', 640_000, 'Oct PAYGW', 10),
      makeEntry('PAYGW_WITHHELD', 640_000, 'Nov PAYGW', 11),
      makeEntry('PAYGW_WITHHELD', 640_000, 'Dec PAYGW', 12),
      // ABN withholding from one contractor
      makeEntry('ABN_WITHHOLDING', 120_000, 'Contractor ABN withholding Q4', 12),
      // Voluntary agreement withholding
      makeEntry('VOLUNTARY_WITHHOLDING', 50_000, 'Voluntary agreement', 12),
      // GST on consulting revenue
      makeEntry('GST_COLLECTED', 2_000_000, 'Oct GST on consulting', 10),
      makeEntry('GST_COLLECTED', 2_200_000, 'Nov GST on consulting', 11),
      makeEntry('GST_COLLECTED', 2_800_000, 'Dec GST on consulting', 12),
      // GST on expenses
      makeEntry('GST_PAID', 800_000, 'Oct GST on purchases', 10),
      makeEntry('GST_PAID', 900_000, 'Nov GST on purchases', 11),
      makeEntry('GST_PAID', 1_100_000, 'Dec GST on purchases', 12),
    ];

    const overrides: BasOverrides = {
      t1InstalmentIncomeCents: 25_000_000,
      t2InstalmentRateBasisPts: 800,
    };

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID, false, undefined, overrides);

    // PAYGW section
    expect(bas.w1TotalSalaryWagesCents).toBe(9_600_000);
    expect(bas.w2AmountWithheldCents).toBe(1_920_000);
    expect(bas.w3AbnWithholdingCents).toBe(0); // ATO W3 — ABN withholding is W4, not W3
    expect(bas.w4TotalPAYGWCents).toBe(120_000); // ATO W4 — no-ABN withholding only
    // w5 column holds the ATO W5 TOTAL withheld (column name is legacy)
    expect(bas.w5VoluntaryAgreementCents).toBe(2_090_000);

    // GST section
    expect(bas.label1AGSTOnSalesCents).toBe(7_000_000);
    expect(bas.g1TotalSalesCents).toBe(77_000_000);
    expect(bas.label1BGSTPurchasesCents).toBe(2_800_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(30_800_000);
    expect(bas.gstPayableCents).toBe(4_200_000);

    // PAYG Instalment — T labels
    expect(bas.t1InstalmentIncomeCents).toBe(25_000_000);
    expect(bas.t2InstalmentRateBasisPts).toBe(800);
    // t4 column stores the calculated amount (ATO T11); ATO T4 is a reason code
    expect(bas.t4EstimatedTaxCents).toBe(2_000_000); // 25M × 800 / 10000 = T11
    expect(bas.t9InstalmentAmountCents).toBe(2_000_000);

    // Total payable
    // = GST(4,200,000) + W5/label 4(2,090,000) + 5A/T9(2,000,000)
    expect(bas.totalPayableCents).toBe(8_290_000);

    // Verify field mapping traces
    const mapping = bas.fieldMapping as any;
    expect(mapping.w3.sourceEntryIds).toHaveLength(0); // no W3 entry type exists
    expect(mapping.w4.sourceEntryIds).toHaveLength(1); // 1 ABN entry
    expect(mapping.w5.sourceEntryIds).toHaveLength(5); // 3 PAYGW + 1 ABN + 1 voluntary
    expect(mapping.t4.cents).toBe(2_000_000);
    expect(mapping.t11.cents).toBe(2_000_000); // T11 = T1 x T2 (Option 2)
    expect(mapping.t9.cents).toBe(2_000_000);
    expect(mapping.label4.cents).toBe(2_090_000); // summary label 4 = W5
    expect(mapping.label5A.cents).toBe(2_000_000); // summary 5A = instalment owed
  });

  // =========================================================================
  // Scenario 3: FBT + Fuel Tax Credits + Non-Cash Benefits
  // =========================================================================
  //
  // Business: Transport company with fleet vehicles, FBT liable, fuel tax credits.
  // Q4 2025 (Oct-Dec)
  //
  // Manual calculation:
  //   W1 = 2,000,000 + 2,000,000 + 2,000,000 + 350,000 (non-cash) = 6,350,000 ($63,500.00)
  //   W2 = 380,000 + 380,000 + 380,000 = 1,140,000 ($11,400.00)
  //   W4 = 0 (no ABN withholding); W5 = 1,140,000 (total withheld, label 4)
  //   1A = 300,000 + 320,000 + 400,000 = 1,020,000 ($10,200.00)
  //   G1 = 1,020,000 × 11 = 11,220,000 ($112,200.00)
  //   1B = 500,000 + 550,000 + 600,000 = 1,650,000 ($16,500.00)
  //   G11 = 1,650,000 × 11 = 18,150,000 ($181,500.00)
  //   GST payable = 1,020,000 - 1,650,000 = -630,000 (GST refund)
  //   F1 = 250,000 (FBT instalment from ATO notice)
  //   7D = 180,000 (fuel tax credit)
  //   Label 9 = -630,000 (GST) + 1,140,000 (W5/label 4) + 250,000 (6A FBT)
  //           - 180,000 (7D) = 580,000 ($5,800.00)
  //
  it('scenario 3: transport company (FBT + fuel credits + non-cash benefits)', async () => {
    const entries = [
      // Payroll: drivers
      makeEntry('PAYROLL_GROSS', 2_000_000, 'Oct wages', 10),
      makeEntry('PAYROLL_GROSS', 2_000_000, 'Nov wages', 11),
      makeEntry('PAYROLL_GROSS', 2_000_000, 'Dec wages', 12),
      // Non-cash benefit (company vehicle fringe benefit, Div 14)
      makeEntry('NON_CASH_BENEFIT', 350_000, 'Vehicle fringe benefit Q4', 12),
      // PAYGW
      makeEntry('PAYGW_WITHHELD', 380_000, 'Oct PAYGW', 10),
      makeEntry('PAYGW_WITHHELD', 380_000, 'Nov PAYGW', 11),
      makeEntry('PAYGW_WITHHELD', 380_000, 'Dec PAYGW', 12),
      // GST collected (transport services)
      makeEntry('GST_COLLECTED', 300_000, 'Oct GST on transport', 10),
      makeEntry('GST_COLLECTED', 320_000, 'Nov GST on transport', 11),
      makeEntry('GST_COLLECTED', 400_000, 'Dec GST on transport', 12),
      // GST paid (fuel, maintenance, etc. — exceeds sales, so GST refund)
      makeEntry('GST_PAID', 500_000, 'Oct GST on fuel/maintenance', 10),
      makeEntry('GST_PAID', 550_000, 'Nov GST on fuel/maintenance', 11),
      makeEntry('GST_PAID', 600_000, 'Dec GST on fuel/maintenance', 12),
      // FBT instalment (ATO-notified amount)
      makeEntry('FBT_INSTALMENT', 250_000, 'FBT instalment Q4', 12),
      // Fuel tax credits
      makeEntry('FUEL_TAX_CREDIT', 180_000, 'Fuel tax credit Q4', 12),
    ];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    // W1 includes non-cash benefit (Division 14)
    expect(bas.w1TotalSalaryWagesCents).toBe(6_350_000);
    expect(bas.w2AmountWithheldCents).toBe(1_140_000);
    expect(bas.w4TotalPAYGWCents).toBe(0); // ATO W4 — no ABN withholding here
    expect(bas.w5VoluntaryAgreementCents).toBe(1_140_000); // W5 total, label 4

    // GST section — net refund position
    expect(bas.label1AGSTOnSalesCents).toBe(1_020_000);
    expect(bas.g1TotalSalesCents).toBe(11_220_000);
    expect(bas.label1BGSTPurchasesCents).toBe(1_650_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(18_150_000);
    expect(bas.gstPayableCents).toBe(-630_000); // GST refund

    // FBT
    expect(bas.f1AtoInstalmentCents).toBe(250_000);

    // Fuel tax credit
    expect(bas.label7DFuelTaxCreditCents).toBe(180_000);

    // Label 9 = -630,000 + 1,140,000 (W5) + 250,000 (6A) - 180,000 (7D) = 580,000
    expect(bas.totalPayableCents).toBe(580_000);

    // Field mapping: non-cash benefit in W1
    const mapping = bas.fieldMapping as any;
    expect(mapping.w1.sourceEntryIds).toHaveLength(4); // 3 payroll + 1 non-cash
    expect(mapping.f1.sourceEntryIds).toHaveLength(1);
    expect(mapping.label7D.sourceEntryIds).toHaveLength(1);
  });

  // =========================================================================
  // Scenario 4: Full BAS with All Tax Types
  // =========================================================================
  //
  // Business: Large employer — wine producer (WET), luxury car dealer (LCT),
  //           FBT liable, fuel tax credits, PAYG instalments, PAYG credits,
  //           ABN withholding, voluntary agreements, non-cash benefits.
  //
  // Manual calculation:
  //   W1 = 5,000,000 + 5,000,000 + 5,000,000 + 200,000 (non-cash) = 15,200,000
  //   W2 = 950,000 + 950,000 + 950,000 = 2,850,000
  //   W3 = 0 (no other withholding)
  //   W4 = 300,000 (ABN withholding — ATO W4 is no-ABN withholding only)
  //   W5 = 2,850,000 + 300,000 + 75,000 (voluntary) = 3,225,000,
  //        copied to summary label 4
  //   1A = 1,500,000 + 1,600,000 + 2,000,000 = 5,100,000
  //   1B = 600,000 + 700,000 + 800,000 = 2,100,000
  //   GST payable = 5,100,000 - 2,100,000 = 3,000,000
  //   T9 = 1,500,000 (PAYG instalment from ledger entries)
  //   5A = T9 = 1,500,000 (PAYG instalment OWED, not a credit)
  //   F1 = 400,000 (FBT instalment)
  //   effectiveFBT = F1 = 400,000 (no F3 variation)
  //   6A = effectiveFBT = 400,000 (FBT instalment OWED, not a credit)
  //   Legacy PAYG_CREDIT = 500,000 — stored for audit only. It is NOT
  //   subtracted: the ATO summary has no "Label 4 credit" (summary
  //   label 4 IS the W5 total withheld). See bas-golden.json.
  //   Legacy 5A override = 200,000 and 6A override = 50,000 — stored
  //   only, NOT subtracted (5A/6A are amounts owed, see above).
  //   5B = 100,000 (variation credit, override — taken at face value;
  //        no variation is stated, so if it is not claimable Label 9
  //        would be $85,250, not $84,000 — see bas-golden.json)
  //   6B = 25,000 (variation credit, override — same caveat)
  //   1C = 350,000 (WET payable)
  //   1E = 250,000 (LCT payable — ATO label, was 7A)
  //   1F = 80,000 (LCT refundable — ATO label, was 7B)
  //   7D = 120,000 (fuel tax credit)
  //
  //   8A = 1A(5,100,000) + 1C(350,000) + 1E(250,000) + 4/W5(3,225,000)
  //        + 5A(1,500,000) + 6A(400,000) = 10,825,000
  //   8B = 1B(2,100,000) + 1F(80,000) + 5B(100,000) + 6B(25,000)
  //        + 7D(120,000) = 2,425,000
  //   Label 9 = 8A - 8B = 10,825,000 - 2,425,000 = 8,400,000 ($84,000.00)
  //
  it('scenario 4: full BAS with all 14 entry types', async () => {
    const entries = [
      // PAYROLL_GROSS
      makeEntry('PAYROLL_GROSS', 5_000_000, 'Oct wages (large employer)', 10),
      makeEntry('PAYROLL_GROSS', 5_000_000, 'Nov wages', 11),
      makeEntry('PAYROLL_GROSS', 5_000_000, 'Dec wages', 12),
      // NON_CASH_BENEFIT (Division 14)
      makeEntry('NON_CASH_BENEFIT', 200_000, 'Non-cash benefits Q4', 12),
      // PAYGW_WITHHELD
      makeEntry('PAYGW_WITHHELD', 950_000, 'Oct PAYGW', 10),
      makeEntry('PAYGW_WITHHELD', 950_000, 'Nov PAYGW', 11),
      makeEntry('PAYGW_WITHHELD', 950_000, 'Dec PAYGW', 12),
      // ABN_WITHHOLDING
      makeEntry('ABN_WITHHOLDING', 300_000, 'ABN withholding Q4', 12),
      // VOLUNTARY_WITHHOLDING
      makeEntry('VOLUNTARY_WITHHOLDING', 75_000, 'Voluntary agreement Q4', 12),
      // GST_COLLECTED
      makeEntry('GST_COLLECTED', 1_500_000, 'Oct GST on sales', 10),
      makeEntry('GST_COLLECTED', 1_600_000, 'Nov GST on sales', 11),
      makeEntry('GST_COLLECTED', 2_000_000, 'Dec GST on sales', 12),
      // GST_PAID
      makeEntry('GST_PAID', 600_000, 'Oct GST on purchases', 10),
      makeEntry('GST_PAID', 700_000, 'Nov GST on purchases', 11),
      makeEntry('GST_PAID', 800_000, 'Dec GST on purchases', 12),
      // PAYG_INSTALMENT
      makeEntry('PAYG_INSTALMENT', 1_500_000, 'PAYG instalment Q4', 12),
      // FBT_INSTALMENT
      makeEntry('FBT_INSTALMENT', 400_000, 'FBT instalment Q4', 12),
      // PAYG_CREDIT (Division 18 — reduces Label 9)
      makeEntry('PAYG_CREDIT', 500_000, 'PAYG credit Q4', 12),
      // WET_PAYABLE
      makeEntry('WET_PAYABLE', 350_000, 'Wine equalisation tax Q4', 12),
      // LCT_PAYABLE
      makeEntry('LCT_PAYABLE', 250_000, 'Luxury car tax payable Q4', 12),
      // LCT_REFUNDABLE
      makeEntry('LCT_REFUNDABLE', 80_000, 'Luxury car tax refundable Q4', 12),
      // FUEL_TAX_CREDIT
      makeEntry('FUEL_TAX_CREDIT', 120_000, 'Fuel tax credit Q4', 12),
    ];

    const overrides: BasOverrides = {
      label5AInstalmentCreditCents: 200_000,
      label5BVariationCreditCents: 100_000,
      label6ADeferredInstalmentCents: 50_000,
      label6BDeferredCreditCents: 25_000,
    };

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID, false, undefined, overrides);

    // PAYGW (W1 includes non-cash benefit)
    expect(bas.w1TotalSalaryWagesCents).toBe(15_200_000);
    expect(bas.w2AmountWithheldCents).toBe(2_850_000);
    expect(bas.w3AbnWithholdingCents).toBe(0); // ATO W3 — ABN withholding is W4, not W3
    expect(bas.w4TotalPAYGWCents).toBe(300_000); // ATO W4 — no-ABN withholding only
    // w5 column holds the ATO W5 TOTAL withheld (column name is legacy)
    expect(bas.w5VoluntaryAgreementCents).toBe(3_225_000);

    // GST
    expect(bas.label1AGSTOnSalesCents).toBe(5_100_000);
    expect(bas.g1TotalSalesCents).toBe(56_100_000);
    expect(bas.label1BGSTPurchasesCents).toBe(2_100_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(23_100_000);
    expect(bas.gstPayableCents).toBe(3_000_000);

    // PAYG instalment (from ledger entry, not override)
    expect(bas.t9InstalmentAmountCents).toBe(1_500_000);

    // FBT
    expect(bas.f1AtoInstalmentCents).toBe(400_000);

    // Legacy PAYG_CREDIT — stored for audit only, NOT subtracted from Label 9
    // (no ATO summary label for it; summary label 4 is the W5 total)
    expect(bas.label4PaygCreditCents).toBe(500_000);

    // Credits (from overrides) — 5A/6A overrides are stored only, NOT
    // subtracted (5A/6A are amounts owed); 5B/6B are variation credits
    expect(bas.label5AInstalmentCreditCents).toBe(200_000);
    expect(bas.label5BVariationCreditCents).toBe(100_000);
    expect(bas.label6ADeferredInstalmentCents).toBe(50_000);
    expect(bas.label6BDeferredCreditCents).toBe(25_000);

    // WET, LCT
    expect(bas.label1CNetWETPayableCents).toBe(350_000);
    expect(bas.label7ALCTPayableCents).toBe(250_000);
    expect(bas.label7BLCTRefundableCents).toBe(80_000);

    // Fuel tax credit
    expect(bas.label7DFuelTaxCreditCents).toBe(120_000);

    // Label 9 — the ATO summary formula (8A - 8B)
    // 8A: 5,100,000 + 350,000 + 250,000 + 3,225,000 + 1,500,000 + 400,000 = 10,825,000
    // 8B: 2,100,000 + 80,000 + 100,000 + 25,000 + 120,000 = 2,425,000
    // Label 9 = 10,825,000 - 2,425,000 = 8,400,000
    // (was 7,650,000 under the old formula, which wrongly subtracted
    // label 4 $5,000 + 5A $2,000 + 6A $500 as credits — see bas-golden.json)
    expect(bas.totalPayableCents).toBe(8_400_000);

    // Field mapping completeness
    const mapping = bas.fieldMapping as any;
    expect(mapping.w1.cents).toBe(15_200_000);
    expect(mapping.w4.cents).toBe(300_000);
    expect(mapping.w5.cents).toBe(3_225_000);
    expect(mapping.gstPayable.cents).toBe(3_000_000);
    expect(mapping.label4.cents).toBe(3_225_000); // summary label 4 = W5
    expect(mapping.label5A.cents).toBe(1_500_000); // summary 5A = instalment owed
    expect(mapping.label6A.cents).toBe(400_000); // summary 6A = FBT instalment owed
    expect(mapping.label8A.cents).toBe(10_825_000);
    expect(mapping.label8B.cents).toBe(2_425_000);
    expect(mapping.label1C.cents).toBe(350_000);
    expect(mapping.label1E.cents).toBe(250_000); // ATO 1E (was 7A)
    expect(mapping.label1F.cents).toBe(80_000); // ATO 1F (was 7B)
    expect(mapping.label7A.cents).toBe(250_000); // deprecated alias for 1E
    expect(mapping.label7B.cents).toBe(80_000); // deprecated alias for 1F
    expect(mapping.label7D.cents).toBe(120_000);
    expect(mapping.label9.cents).toBe(8_400_000);

    // Source entry ID traceability for every entry-backed field
    expect(mapping.w1.sourceEntryIds).toHaveLength(4); // 3 payroll + 1 non-cash
    expect(mapping.w2.sourceEntryIds).toHaveLength(3);
    expect(mapping.w3.sourceEntryIds).toHaveLength(0); // no W3 entry type exists
    expect(mapping.w4.sourceEntryIds).toHaveLength(1); // 1 ABN entry
    expect(mapping.w5.sourceEntryIds).toHaveLength(5); // 3 PAYGW + 1 ABN + 1 voluntary
    expect(mapping.label1A.sourceEntryIds).toHaveLength(3);
    expect(mapping.label1B.sourceEntryIds).toHaveLength(3);
    expect(mapping.t9.sourceEntryIds).toHaveLength(1);
    expect(mapping.f1.sourceEntryIds).toHaveLength(1);
    expect(mapping.label4.sourceEntryIds).toHaveLength(5); // W5: 3 PAYGW + 1 ABN + 1 voluntary
    expect(mapping.label1C.sourceEntryIds).toHaveLength(1);
    expect(mapping.label7A.sourceEntryIds).toHaveLength(1);
    expect(mapping.label7B.sourceEntryIds).toHaveLength(1);
    expect(mapping.label7D.sourceEntryIds).toHaveLength(1);
  });

  // =========================================================================
  // Scenario 5: Simpler BAS Mode
  // =========================================================================
  //
  // Business: Micro-business (turnover < $10M), simpler BAS reporting.
  // Only G1, 1A, 1B should be populated. G2-G20 fields should be zero
  // (except G11 which is derived from 1B, and G1 derived from 1A).
  //
  // Manual calculation:
  //   1A = 90,000 + 100,000 + 110,000 = 300,000 ($3,000.00)
  //   G1 = 300,000 × 11 = 3,300,000 ($33,000.00)
  //   1B = 40,000 + 45,000 + 50,000 = 135,000 ($1,350.00)
  //   G11 = 135,000 × 11 = 1,485,000 ($14,850.00)
  //   GST payable = 300,000 - 135,000 = 165,000 ($1,650.00)
  //   Label 9 = 165,000 ($1,650.00)
  //
  //   In Simpler BAS mode: G2-G10, G12-G20 all zero
  //   (G11 is still calculated from 1B for reference but G5/G6/G8/G12/G17/G19/G20 are zero)
  //
  it('scenario 5: simpler BAS zeros out G2-G20 classification fields', async () => {
    const entries = [
      // GST only (micro-business, no PAYGW obligations)
      makeEntry('GST_COLLECTED', 90_000, 'Oct GST collected', 10),
      makeEntry('GST_COLLECTED', 100_000, 'Nov GST collected', 11),
      makeEntry('GST_COLLECTED', 110_000, 'Dec GST collected', 12),
      makeEntry('GST_PAID', 40_000, 'Oct GST on purchases', 10),
      makeEntry('GST_PAID', 45_000, 'Nov GST on purchases', 11),
      makeEntry('GST_PAID', 50_000, 'Dec GST on purchases', 12),
    ];

    const prisma = createMockPrisma(entries, { simplerBas: true });
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    // Core GST fields populated
    expect(bas.label1AGSTOnSalesCents).toBe(300_000);
    expect(bas.g1TotalSalesCents).toBe(3_300_000);
    expect(bas.label1BGSTPurchasesCents).toBe(135_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(1_485_000);
    expect(bas.gstPayableCents).toBe(165_000);

    // Simpler BAS: all classification fields zero
    expect(bas.g2ExportSalesCents).toBe(0);
    expect(bas.g3OtherGSTFreeCents).toBe(0);
    expect(bas.g4InputTaxedSalesCents).toBe(0);
    expect(bas.g5GSTFreeSubtotalCents).toBe(0);
    expect(bas.g6TotalSalesSubjectCents).toBe(0);
    expect(bas.g7AdjustmentsCents).toBe(0);
    expect(bas.g8TotalSalesAfterAdjCents).toBe(0);
    expect(bas.g9ExportWithGSTCents).toBe(0);
    expect(bas.g10CapitalPurchasesCents).toBe(0);
    expect(bas.g12TotalPurchasesCents).toBe(0);
    expect(bas.g13InputTaxedPurchasesCents).toBe(0);
    expect(bas.g14SubtotalPurchasesCents).toBe(0);
    expect(bas.g15PrivateUsePurchasesCents).toBe(0);
    expect(bas.g16SubtotalPurchases2Cents).toBe(0);
    expect(bas.g17TotalPurchasesSubjectCents).toBe(0);
    expect(bas.g18AdjustmentsPurchCents).toBe(0);
    expect(bas.g19TotalPurchasesAfterAdjCents).toBe(0);
    expect(bas.g20PurchasesGSTCents).toBe(0);

    // PAYGW all zero (no payroll entries)
    expect(bas.w1TotalSalaryWagesCents).toBe(0);
    expect(bas.w2AmountWithheldCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0);

    // Total payable = GST only
    expect(bas.totalPayableCents).toBe(165_000);

    // Reporting mode flag
    expect(bas.reportingMode).toBe('SIMPLER');
  });

  // =========================================================================
  // Scenario 6: PAYG Instalment with Variation (T7 overrides T4)
  // =========================================================================
  //
  // Business: Professional services, varied PAYG instalment.
  //
  // Manual calculation:
  //   T1 = 40,000,000 (instalment income $400,000)
  //   T2 = 500 (5.00% rate = 500 basis points)
  //   T11 = round(40,000,000 × 500 / 10000) = 2,000,000 ($20,000.00)
  //        (calculated amount; ATO T4 is the variation reason code)
  //   T7 = 1,200,000 (varied amount — lower due to reduced income expectations)
  //   T9 = T7 = 1,200,000 (variation overrides calculated amount)
  //   5A = T9 = 1,200,000 (instalment owed)
  //
  //   W5 = 500,000 (total withheld, label 4)
  //   GST payable = 800,000 - 300,000 = 500,000
  //   Label 9 = 500,000 + 500,000 + 1,200,000 = 2,200,000
  //
  it('scenario 6: PAYG instalment variation (T7 overrides T4)', async () => {
    const entries = [
      makeEntry('PAYROLL_GROSS', 2_500_000, 'Oct wages', 10),
      makeEntry('PAYGW_WITHHELD', 500_000, 'Oct PAYGW', 10),
      makeEntry('GST_COLLECTED', 800_000, 'Oct GST collected', 10),
      makeEntry('GST_PAID', 300_000, 'Oct GST paid', 10),
    ];

    const overrides: BasOverrides = {
      t1InstalmentIncomeCents: 40_000_000,
      t2InstalmentRateBasisPts: 500,
      t7VariedAmountCents: 1_200_000,
      t8ReasonCode: 'REDUCED_INCOME',
    };

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID, false, undefined, overrides);

    // PAYG instalment: variation overrides calculated amount
    expect(bas.t1InstalmentIncomeCents).toBe(40_000_000);
    expect(bas.t2InstalmentRateBasisPts).toBe(500);
    expect(bas.t4EstimatedTaxCents).toBe(2_000_000); // calculated amount (ATO T11); ATO T4 is a reason code
    expect(bas.t7VariedAmountCents).toBe(1_200_000); // But T7 varied
    expect(bas.t9InstalmentAmountCents).toBe(1_200_000); // T9 = T7 (variation wins)

    // Label 9 = GST(500,000) + W5/label 4(500,000) + 5A/T9(1,200,000) = 2,200,000
    expect(bas.totalPayableCents).toBe(2_200_000);
  });

  // =========================================================================
  // Scenario 7: Negative Label 9 (Net Refund)
  // =========================================================================
  //
  // Business: Exporter with high GST on purchases and credits.
  // Net result is a refund from the ATO (negative Label 9).
  //
  // Manual calculation:
  //   W2 = 200,000, W4 = 0 (no ABN withholding), W5 = 200,000 (label 4)
  //   1A = 100,000, 1B = 800,000
  //   GST payable = 100,000 - 800,000 = -700,000
  //   7D = 150,000 (fuel tax credit)
  //   Legacy PAYG_CREDIT = 300,000 — stored only, NOT subtracted: the
  //   ATO summary has no "Label 4 credit" (see bas-golden.json).
  //   Label 9 = -700,000 + 200,000 - 150,000 = -650,000 (ATO refund)
  //
  it('scenario 7: negative Label 9 (net ATO refund)', async () => {
    const entries = [
      makeEntry('PAYROLL_GROSS', 1_000_000, 'Oct wages', 10),
      makeEntry('PAYGW_WITHHELD', 200_000, 'Oct PAYGW', 10),
      makeEntry('GST_COLLECTED', 100_000, 'Oct GST collected', 10),
      makeEntry('GST_PAID', 800_000, 'Oct GST paid (high import costs)', 10),
      makeEntry('FUEL_TAX_CREDIT', 150_000, 'Fuel tax credit', 10),
      makeEntry('PAYG_CREDIT', 300_000, 'PAYG credit (Div 18)', 10),
    ];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    expect(bas.gstPayableCents).toBe(-700_000);
    expect(bas.w4TotalPAYGWCents).toBe(0); // ATO W4 — no ABN withholding here
    expect(bas.w5VoluntaryAgreementCents).toBe(200_000); // W5 total, label 4
    expect(bas.label7DFuelTaxCreditCents).toBe(150_000);
    // Stored only — NOT subtracted from Label 9 (no ATO summary label)
    expect(bas.label4PaygCreditCents).toBe(300_000);

    // Label 9 = -700,000 (GST) + 200,000 (W5/label 4) - 150,000 (7D) = -650,000
    // (the $300,000 legacy PAYG_CREDIT is stored, not subtracted)
    expect(bas.totalPayableCents).toBe(-650_000);
  });

  // =========================================================================
  // Scenario 8: Full BAS with GST Override Fields (G2-G4, G7, G10, G13-G15, G18)
  // =========================================================================
  //
  // Business: Manufacturer with export sales, capital purchases, and adjustments.
  //
  // Manual calculation:
  //   1A = 2,000,000
  //   G1 = 2,000,000 × 11 = 22,000,000
  //   1B = 1,000,000
  //   G11 = 1,000,000 × 11 = 11,000,000
  //
  //   G2 = 5,000,000 (export sales)
  //   G3 = 2,000,000 (other GST-free)
  //   G4 = 1,000,000 (input-taxed sales)
  //   G5 = G2 + G3 + G4 = 8,000,000
  //   G6 = G1 - G5 = 22,000,000 - 8,000,000 = 14,000,000
  //   G7 = -500,000 (adjustment — decreasing)
  //   G8 = G6 + G7 = 14,000,000 + (-500,000) = 13,500,000
  //
  //   G10 = 3,000,000 (capital purchases)
  //   G12 = G10 + G11 = 3,000,000 + 11,000,000 = 14,000,000
  //   G13 = 500,000 (input-taxed purchases)
  //   G14 = 200,000 (purchases with no GST)
  //   G15 = 100,000 (private use purchases)
  //   G16 = G13 + G14 + G15 = 800,000
  //   G17 = G12 - G16 = 14,000,000 - 800,000 = 13,200,000
  //   G18 = 300,000 (purchase adjustments)
  //   G19 = G17 + G18 = 13,200,000 + 300,000 = 13,500,000
  //   G20 = round(G19 / 11) = round(13,500,000 / 11) = 1,227,273 (rounds to nearest cent)
  //
  //   GST payable = 1A - 1B = 2,000,000 - 1,000,000 = 1,000,000
  //   Label 9 = 1,000,000 ($10,000.00)
  //
  it('scenario 8: full GST override fields (G2-G20 derivation)', async () => {
    const entries = [
      makeEntry('GST_COLLECTED', 2_000_000, 'GST on sales', 10),
      makeEntry('GST_PAID', 1_000_000, 'GST on purchases', 10),
    ];

    const overrides: BasOverrides = {
      g2ExportSalesCents: 5_000_000,
      g3OtherGSTFreeCents: 2_000_000,
      g4InputTaxedSalesCents: 1_000_000,
      g7AdjustmentsCents: -500_000,
      g10CapitalPurchasesCents: 3_000_000,
      g13InputTaxedPurchasesCents: 500_000,
      g14PurchasesNoGSTCents: 200_000,
      g15PrivateUsePurchasesCents: 100_000,
      g18AdjustmentsPurchCents: 300_000,
    };

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID, false, undefined, overrides);

    // Sales chain
    expect(bas.g1TotalSalesCents).toBe(22_000_000);
    expect(bas.g2ExportSalesCents).toBe(5_000_000);
    expect(bas.g3OtherGSTFreeCents).toBe(2_000_000);
    expect(bas.g4InputTaxedSalesCents).toBe(1_000_000);
    expect(bas.g5GSTFreeSubtotalCents).toBe(8_000_000);
    expect(bas.g6TotalSalesSubjectCents).toBe(14_000_000);
    expect(bas.g7AdjustmentsCents).toBe(-500_000);
    expect(bas.g8TotalSalesAfterAdjCents).toBe(13_500_000);

    // Purchases chain
    expect(bas.g10CapitalPurchasesCents).toBe(3_000_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(11_000_000);
    expect(bas.g12TotalPurchasesCents).toBe(14_000_000);
    expect(bas.g13InputTaxedPurchasesCents).toBe(500_000);
    expect(bas.g14SubtotalPurchasesCents).toBe(200_000);
    expect(bas.g15PrivateUsePurchasesCents).toBe(100_000);
    expect(bas.g16SubtotalPurchases2Cents).toBe(800_000);
    expect(bas.g17TotalPurchasesSubjectCents).toBe(13_200_000);
    expect(bas.g18AdjustmentsPurchCents).toBe(300_000);
    expect(bas.g19TotalPurchasesAfterAdjCents).toBe(13_500_000);
    expect(bas.g20PurchasesGSTCents).toBe(Math.round(13_500_000 / 11)); // 1,227,273

    // GST payable
    expect(bas.gstPayableCents).toBe(1_000_000);

    // Label 9 (GST only, no PAYGW/FBT/etc.)
    expect(bas.totalPayableCents).toBe(1_000_000);
  });

  // =========================================================================
  // Scenario 9: FBT Variation (F3 overrides F1)
  // =========================================================================
  //
  // Business: Employer with varied FBT instalment.
  //
  // F1 = 500,000 (ATO-notified instalment)
  // F3 = 300,000 (varied amount — lower)
  // effectiveFBT = F3 = 300,000 (variation overrides notified)
  //
  // Label 9 = GST(0) + W5(400,000) + 6A/F3(300,000) = 700,000
  //
  it('scenario 9: FBT variation (F3 overrides F1)', async () => {
    const entries = [
      makeEntry('PAYROLL_GROSS', 2_000_000, 'Oct wages', 10),
      makeEntry('PAYGW_WITHHELD', 400_000, 'Oct PAYGW', 10),
      makeEntry('FBT_INSTALMENT', 500_000, 'FBT instalment Q4', 12),
    ];

    const overrides: BasOverrides = {
      f2EstimatedTotalFBTCents: 1_200_000,
      f3VariedAmountCents: 300_000,
      f4ReasonCode: 'REDUCED_BENEFIT_VALUE',
    };

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID, false, undefined, overrides);

    expect(bas.f1AtoInstalmentCents).toBe(500_000);
    expect(bas.f2EstimatedTotalFBTCents).toBe(1_200_000);
    expect(bas.f3VariedAmountCents).toBe(300_000);
    expect(bas.f4ReasonCode).toBe('REDUCED_BENEFIT_VALUE');

    // effectiveFBT = F3 (varied) since F3 > 0
    // Label 9 = GST(0) + W5/label 4(400,000) + 6A/FBT(300,000) = 700,000
    expect(bas.totalPayableCents).toBe(700_000);
  });

  // =========================================================================
  // Scenario 10: Zero BAS (no entries)
  // =========================================================================
  //
  // Business: Dormant company — period locked with no entries.
  // All fields should be zero.
  //
  it('scenario 10: zero BAS (empty period)', async () => {
    const entries: ReturnType<typeof makeEntry>[] = [];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    expect(bas.w1TotalSalaryWagesCents).toBe(0);
    expect(bas.w2AmountWithheldCents).toBe(0);
    expect(bas.w3AbnWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0);
    expect(bas.w5VoluntaryAgreementCents).toBe(0);
    expect(bas.label1AGSTOnSalesCents).toBe(0);
    expect(bas.g1TotalSalesCents).toBe(0);
    expect(bas.label1BGSTPurchasesCents).toBe(0);
    expect(bas.gstPayableCents).toBe(0);
    expect(bas.t9InstalmentAmountCents).toBe(0);
    expect(bas.f1AtoInstalmentCents).toBe(0);
    expect(bas.label4PaygCreditCents).toBe(0);
    expect(bas.label1CNetWETPayableCents).toBe(0);
    expect(bas.label7ALCTPayableCents).toBe(0);
    expect(bas.label7BLCTRefundableCents).toBe(0);
    expect(bas.label7DFuelTaxCreditCents).toBe(0);
    expect(bas.totalPayableCents).toBe(0);
  });

  // =========================================================================
  // Scenario 11: Single employee, weekly pay, Scale 2 — calculator-verified
  // =========================================================================
  //
  // Business: Sole trader with ONE employee, quarterly BAS, GST-registered.
  // Q4 2025 (Oct-Dec). This is the first scenario whose PAYGW figure is
  // DERIVED from a real payee through the ATO NAT 1004 formula — not a
  // stated average rate (scenarios 1-2 used "avg 19% / 20%", which no ATO
  // calculator can verify; see PR #120). Full derivation, ATO sources and
  // cross-checks: apps/api-gateway/src/services/__fixtures__/
  // bas-golden-scale2-weekly.json.
  //
  // Payee: $1,000/week, weekly pay (Fridays), tax-free threshold claimed
  // (Scale 2), no HELP/SFSS debt, no offsets.
  //   ATO NAT 1004 (2025-26, QC102416): x = floor(1000) + 0.99 = 1000.99;
  //   band < $1,282: a = 0.3227, b = 180.0385;
  //   y = 0.3227 x 1000.99 - 180.0385 = $142.98 -> $143/week.
  //   Cross-checks: NAT 1005 weekly tax table value for $1,000 Scale 2 is
  //   $143; annual reconciliation ($52,000/yr: tax $6,388 + Medicare 2%
  //   $1,040 = $7,428/yr = $142.85/wk) also gives $143.
  //   Fridays in Q4 2025: Oct 3, 10, 17, 24, 31 (5 pays); Nov 7, 14, 21, 28
  //   (4 pays); Dec 5, 12, 19, 26 (4 pays) = 13 weekly pays.
  //
  // Manual calculation:
  //   W1 = 13 x $1,000 = $13,000.00 = 1,300,000c
  //   W2 = 13 x $143   = $1,859.00  = 185,900c
  //   W3 = 0 (no other withholding)
  //   W4 = 0 (no ABN withholding — ATO W4 is no-ABN withholding only)
  //   W5 = W2 + W4 + W3 = 185,900 ($1,859.00) — total withheld,
  //        copied to summary label 4
  //   1A = $400 + $300 + $300 = $1,000.00 = 100,000c
  //   G1 = 1A x 11 = $11,000.00 = 1,100,000c
  //   1B = $200 + $150 + $150 = $500.00 = 50,000c
  //   G11 = 1B x 11 = $5,500.00 = 550,000c
  //   GST payable = 1A - 1B = 50,000 ($500.00)
  //   8A = 1A ($1,000) + W5/label 4 ($1,859) = $2,859.00 = 285,900c
  //   8B = 1B ($500) = 50,000c
  //   Label 9 = 8A - 8B = 285,900 - 50,000 = 235,900 ($2,359.00)
  //
  it('scenario 11: single employee, weekly pay, Scale 2 (NAT 1004)', async () => {
    // Calculator cross-check FIRST: the production calculator, fed by the
    // production au-2025 plugin table, must reproduce the ATO value
    // ($143/week) that the ledger entries below are built from. If the
    // plugin table ever drifts from NAT 1004, this fails before the BAS
    // assertions can pass on wrong inputs.
    const calculator = new PaygwCalculator(au2025Plugin);
    const withholding = calculator.calculate({
      grossCents: 100_000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2025-10-03'),
    });
    expect(withholding.tableId).toBe('SCALE2_2025');
    expect(withholding.taxCents).toBe(14_300); // $143/week per NAT 1004
    expect(withholding.coefficientIndex).toBe(5); // band < $1,282

    const entries = [
      // Payroll: 1 employee x $1,000/week — 5 pays Oct, 4 Nov, 4 Dec
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 1 Oct wages (Fri 3 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 2 Oct wages (Fri 10 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 3 Oct wages (Fri 17 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 4 Oct wages (Fri 24 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 5 Oct wages (Fri 31 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 6 Nov wages (Fri 7 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 7 Nov wages (Fri 14 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 8 Nov wages (Fri 21 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 9 Nov wages (Fri 28 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 10 Dec wages (Fri 5 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 11 Dec wages (Fri 12 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 12 Dec wages (Fri 19 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 13 Dec wages (Fri 26 Dec)', 12),
      // PAYGW: $143/week per ATO NAT 1004 Scale 2 — NOT an average rate
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 1 PAYGW $143 (NAT 1004 Scale 2)', 10),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 2 PAYGW $143', 10),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 3 PAYGW $143', 10),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 4 PAYGW $143', 10),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 5 PAYGW $143', 10),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 6 PAYGW $143', 11),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 7 PAYGW $143', 11),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 8 PAYGW $143', 11),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 9 PAYGW $143', 11),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 10 PAYGW $143', 12),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 11 PAYGW $143', 12),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 12 PAYGW $143', 12),
      makeEntry('PAYGW_WITHHELD', 14_300, 'Week 13 PAYGW $143', 12),
      // GST collected (GST component only)
      makeEntry('GST_COLLECTED', 40_000, 'Oct GST on sales', 10),
      makeEntry('GST_COLLECTED', 30_000, 'Nov GST on sales', 11),
      makeEntry('GST_COLLECTED', 30_000, 'Dec GST on sales', 12),
      // GST paid on purchases
      makeEntry('GST_PAID', 20_000, 'Oct GST on purchases', 10),
      makeEntry('GST_PAID', 15_000, 'Nov GST on purchases', 11),
      makeEntry('GST_PAID', 15_000, 'Dec GST on purchases', 12),
    ];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    // PAYGW section — the verified quantity
    expect(bas.w1TotalSalaryWagesCents).toBe(1_300_000);
    expect(bas.w2AmountWithheldCents).toBe(185_900);
    expect(bas.w3AbnWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0); // ATO W4 — no ABN withholding here
    // w5 column holds the ATO W5 TOTAL withheld (column name is legacy)
    expect(bas.w5VoluntaryAgreementCents).toBe(185_900);

    // GST section
    expect(bas.label1AGSTOnSalesCents).toBe(100_000);
    expect(bas.g1TotalSalesCents).toBe(1_100_000);
    expect(bas.label1BGSTPurchasesCents).toBe(50_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(550_000);
    expect(bas.gstPayableCents).toBe(50_000);

    // Derived GST fields (no overrides = zero, except G6/G8/G12/G17/G19/G20)
    expect(bas.g2ExportSalesCents).toBe(0);
    expect(bas.g3OtherGSTFreeCents).toBe(0);
    expect(bas.g4InputTaxedSalesCents).toBe(0);
    expect(bas.g5GSTFreeSubtotalCents).toBe(0);
    expect(bas.g6TotalSalesSubjectCents).toBe(1_100_000); // G1 - G5
    expect(bas.g7AdjustmentsCents).toBe(0);
    expect(bas.g8TotalSalesAfterAdjCents).toBe(1_100_000); // G6 + G7
    expect(bas.g10CapitalPurchasesCents).toBe(0);
    expect(bas.g12TotalPurchasesCents).toBe(550_000); // G10 + G11
    expect(bas.g13InputTaxedPurchasesCents).toBe(0);
    expect(bas.g16SubtotalPurchases2Cents).toBe(0); // G13 + G14 + G15
    expect(bas.g17TotalPurchasesSubjectCents).toBe(550_000); // G12 - G16
    expect(bas.g18AdjustmentsPurchCents).toBe(0);
    expect(bas.g19TotalPurchasesAfterAdjCents).toBe(550_000); // G17 + G18
    expect(bas.g20PurchasesGSTCents).toBe(50_000); // G19 / 11 = 550,000 / 11

    // PAYG instalment, FBT, credits — all zero
    expect(bas.t9InstalmentAmountCents).toBe(0);
    expect(bas.f1AtoInstalmentCents).toBe(0);
    expect(bas.label4PaygCreditCents).toBe(0);
    expect(bas.label5AInstalmentCreditCents).toBe(0);
    expect(bas.label5BVariationCreditCents).toBe(0);
    expect(bas.label6ADeferredInstalmentCents).toBe(0);
    expect(bas.label6BDeferredCreditCents).toBe(0);
    expect(bas.label1CNetWETPayableCents).toBe(0);
    expect(bas.label7ALCTPayableCents).toBe(0);
    expect(bas.label7BLCTRefundableCents).toBe(0);
    expect(bas.label7DFuelTaxCreditCents).toBe(0);

    // Total payable — the bottom line
    expect(bas.totalPayableCents).toBe(235_900);

    // Field mapping audit trail
    const mapping = bas.fieldMapping as any;
    expect(mapping.w1.cents).toBe(1_300_000);
    expect(mapping.w1.sourceEntryIds).toHaveLength(13); // 13 weekly pays
    expect(mapping.w2.cents).toBe(185_900);
    expect(mapping.w2.sourceEntryIds).toHaveLength(13); // 13 withholding entries
    expect(mapping.label1A.cents).toBe(100_000);
    expect(mapping.label1A.sourceEntryIds).toHaveLength(3); // 3 GST collected entries
    expect(mapping.label1B.cents).toBe(50_000);
    expect(mapping.label1B.sourceEntryIds).toHaveLength(3); // 3 GST paid entries
    expect(mapping.w4.cents).toBe(0);
    expect(mapping.w5.cents).toBe(185_900);
    expect(mapping.label4.cents).toBe(185_900); // summary label 4 = W5
    expect(mapping.label8A.cents).toBe(285_900);
    expect(mapping.label8B.cents).toBe(50_000);
    expect(mapping.label9.cents).toBe(235_900);
  });

  // =========================================================================
  // Scenario 12: Single employee, weekly pay, Scale 2, $1,100/week — calculator-verified
  // =========================================================================
  //
  // Business: Sole trader with ONE employee, quarterly BAS, GST-registered.
  // Q4 2025 (Oct-Dec). Second calculator-verified Scale 2 point, in the
  // same verified NAT 1004 band as scenario 11 (< $1,282: a = 0.3227,
  // b = 180.0385) but at a different wage, so the coefficient band is
  // exercised at a second point rather than a single value.
  // Full derivation, ATO sources and cross-checks:
  // apps/api-gateway/src/services/__fixtures__/bas-golden-scale2-1100-weekly.json.
  //
  // Payee: $1,100/week, weekly pay (Fridays), tax-free threshold claimed
  // (Scale 2), no HELP/SFSS debt, no offsets.
  //   ATO NAT 1004 (2025-26): x = floor(1100) + 0.99 = 1100.99;
  //   band < $1,282: a = 0.3227, b = 180.0385;
  //   y = 0.3227 x 1100.99 - 180.0385 = $175.25 -> $175/week.
  //   Annual cross-check: $57,200/yr: tax $7,948 + Medicare 2% $1,144
  //   = $9,092/yr = $174.85/wk -> $175/wk. Agrees.
  //   Fridays in Q4 2025: 13 weekly pays (5 Oct, 4 Nov, 4 Dec).
  //
  // GST is DERIVED from gross amounts in this scenario (ATO GST
  // calculation worksheet, NAT 5107: GST = GST-inclusive amount / 11):
  //   Sales incl GST $12,100 (Oct $4,400, Nov $3,850, Dec $3,850)
  //     -> 1A = 12,100 / 11 = $1,100.00 = 110,000c
  //   Purchases incl GST $6,050 (Oct $2,200, Nov $2,200, Dec $1,650)
  //     -> 1B = 6,050 / 11 = $550.00 = 55,000c
  //
  // Manual calculation:
  //   W1 = 13 x $1,100 = $14,300.00 = 1,430,000c
  //   W2 = 13 x $175   = $2,275.00  = 227,500c
  //   W3 = 0
  //   W4 = 0 (no ABN withholding — ATO W4 is no-ABN withholding only)
  //   W5 = W2 + W4 + W3 = 227,500 ($2,275.00) — total withheld,
  //        copied to summary label 4
  //   1A = $1,100.00 = 110,000c
  //   G1 = 1A x 11 = $12,100.00 = 1,210,000c
  //   1B = $550.00 = 55,000c
  //   G11 = 1B x 11 = $6,050.00 = 605,000c
  //   GST payable = 1A - 1B = 55,000 ($550.00)
  //   8A = 1A ($1,100) + W5/label 4 ($2,275) = $3,375.00 = 337,500c
  //   8B = 1B ($550) = 55,000c
  //   Label 9 = 8A - 8B = 337,500 - 55,000 = 282,500 ($2,825.00)
  //
  it('scenario 12: single employee, weekly pay, Scale 2 $1,100/week (NAT 1004)', async () => {
    // Calculator cross-check FIRST (same pattern as scenario 11).
    const calculator = new PaygwCalculator(au2025Plugin);
    const withholding = calculator.calculate({
      grossCents: 110_000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2025-10-03'),
    });
    expect(withholding.tableId).toBe('SCALE2_2025');
    expect(withholding.taxCents).toBe(17_500); // $175/week per NAT 1004
    expect(withholding.coefficientIndex).toBe(5); // band < $1,282

    const entries = [
      // Payroll: 1 employee x $1,100/week — 5 pays Oct, 4 Nov, 4 Dec
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 1 Oct wages (Fri 3 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 2 Oct wages (Fri 10 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 3 Oct wages (Fri 17 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 4 Oct wages (Fri 24 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 5 Oct wages (Fri 31 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 6 Nov wages (Fri 7 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 7 Nov wages (Fri 14 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 8 Nov wages (Fri 21 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 9 Nov wages (Fri 28 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 10 Dec wages (Fri 5 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 11 Dec wages (Fri 12 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 12 Dec wages (Fri 19 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 110_000, 'Week 13 Dec wages (Fri 26 Dec)', 12),
      // PAYGW: $175/week per ATO NAT 1004 Scale 2 — NOT an average rate
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 1 PAYGW $175 (NAT 1004 Scale 2)', 10),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 2 PAYGW $175', 10),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 3 PAYGW $175', 10),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 4 PAYGW $175', 10),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 5 PAYGW $175', 10),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 6 PAYGW $175', 11),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 7 PAYGW $175', 11),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 8 PAYGW $175', 11),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 9 PAYGW $175', 11),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 10 PAYGW $175', 12),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 11 PAYGW $175', 12),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 12 PAYGW $175', 12),
      makeEntry('PAYGW_WITHHELD', 17_500, 'Week 13 PAYGW $175', 12),
      // GST collected: gross sales / 11 (Oct $4,400 -> $400; Nov $3,850 -> $350; Dec $3,850 -> $350)
      makeEntry('GST_COLLECTED', 40_000, 'Oct GST on sales (gross $4,400 / 11)', 10),
      makeEntry('GST_COLLECTED', 35_000, 'Nov GST on sales (gross $3,850 / 11)', 11),
      makeEntry('GST_COLLECTED', 35_000, 'Dec GST on sales (gross $3,850 / 11)', 12),
      // GST paid: gross purchases / 11 (Oct $2,200 -> $200; Nov $2,200 -> $200; Dec $1,650 -> $150)
      makeEntry('GST_PAID', 20_000, 'Oct GST on purchases (gross $2,200 / 11)', 10),
      makeEntry('GST_PAID', 20_000, 'Nov GST on purchases (gross $2,200 / 11)', 11),
      makeEntry('GST_PAID', 15_000, 'Dec GST on purchases (gross $1,650 / 11)', 12),
    ];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    // PAYGW section — the verified quantity
    expect(bas.w1TotalSalaryWagesCents).toBe(1_430_000);
    expect(bas.w2AmountWithheldCents).toBe(227_500);
    expect(bas.w3AbnWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0); // ATO W4 — no ABN withholding here
    // w5 column holds the ATO W5 TOTAL withheld (column name is legacy)
    expect(bas.w5VoluntaryAgreementCents).toBe(227_500);

    // GST section — derived from gross amounts (see header comment)
    expect(bas.label1AGSTOnSalesCents).toBe(110_000);
    expect(bas.g1TotalSalesCents).toBe(1_210_000);
    expect(bas.label1BGSTPurchasesCents).toBe(55_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(605_000);
    expect(bas.gstPayableCents).toBe(55_000);

    // Derived GST fields (no overrides = zero, except G6/G8/G12/G17/G19/G20)
    expect(bas.g2ExportSalesCents).toBe(0);
    expect(bas.g3OtherGSTFreeCents).toBe(0);
    expect(bas.g4InputTaxedSalesCents).toBe(0);
    expect(bas.g5GSTFreeSubtotalCents).toBe(0);
    expect(bas.g6TotalSalesSubjectCents).toBe(1_210_000); // G1 - G5
    expect(bas.g7AdjustmentsCents).toBe(0);
    expect(bas.g8TotalSalesAfterAdjCents).toBe(1_210_000); // G6 + G7
    expect(bas.g10CapitalPurchasesCents).toBe(0);
    expect(bas.g12TotalPurchasesCents).toBe(605_000); // G10 + G11
    expect(bas.g13InputTaxedPurchasesCents).toBe(0);
    expect(bas.g16SubtotalPurchases2Cents).toBe(0); // G13 + G14 + G15
    expect(bas.g17TotalPurchasesSubjectCents).toBe(605_000); // G12 - G16
    expect(bas.g18AdjustmentsPurchCents).toBe(0);
    expect(bas.g19TotalPurchasesAfterAdjCents).toBe(605_000); // G17 + G18
    expect(bas.g20PurchasesGSTCents).toBe(55_000); // G19 / 11 = 605,000 / 11

    // PAYG instalment, FBT, credits — all zero
    expect(bas.t9InstalmentAmountCents).toBe(0);
    expect(bas.f1AtoInstalmentCents).toBe(0);
    expect(bas.label4PaygCreditCents).toBe(0);
    expect(bas.label5AInstalmentCreditCents).toBe(0);
    expect(bas.label5BVariationCreditCents).toBe(0);
    expect(bas.label6ADeferredInstalmentCents).toBe(0);
    expect(bas.label6BDeferredCreditCents).toBe(0);
    expect(bas.label1CNetWETPayableCents).toBe(0);
    expect(bas.label7ALCTPayableCents).toBe(0);
    expect(bas.label7BLCTRefundableCents).toBe(0);
    expect(bas.label7DFuelTaxCreditCents).toBe(0);

    // Total payable — the bottom line (ATO summary 8A - 8B)
    expect(bas.totalPayableCents).toBe(282_500);

    // Field mapping audit trail
    const mapping = bas.fieldMapping as any;
    expect(mapping.w1.cents).toBe(1_430_000);
    expect(mapping.w1.sourceEntryIds).toHaveLength(13); // 13 weekly pays
    expect(mapping.w2.cents).toBe(227_500);
    expect(mapping.w2.sourceEntryIds).toHaveLength(13); // 13 withholding entries
    expect(mapping.w4.cents).toBe(0);
    expect(mapping.w5.cents).toBe(227_500);
    expect(mapping.label4.cents).toBe(227_500); // summary label 4 = W5
    expect(mapping.label1A.cents).toBe(110_000);
    expect(mapping.label1A.sourceEntryIds).toHaveLength(3); // 3 GST collected entries
    expect(mapping.label1B.cents).toBe(55_000);
    expect(mapping.label1B.sourceEntryIds).toHaveLength(3); // 3 GST paid entries
    expect(mapping.label8A.cents).toBe(337_500);
    expect(mapping.label8B.cents).toBe(55_000);
    expect(mapping.label9.cents).toBe(282_500);
  });

  // =========================================================================
  // Scenario 13: Single employee, weekly pay, Scale 1 (no tax-free threshold) — calculator-verified
  // =========================================================================
  //
  // Business: Sole trader with ONE employee (second job — the employee
  // claimed the tax-free threshold with their other employer), quarterly
  // BAS, GST-registered. Q4 2025 (Oct-Dec). First calculator-verified
  // Scale 1 scenario: the PAYGW figure is derived from a real payee
  // through the ATO NAT 1004 Scale 1 formula, not a stated rate.
  // Full derivation, ATO sources and cross-checks:
  // apps/api-gateway/src/services/__fixtures__/bas-golden-scale1-weekly.json.
  //
  // Payee: $1,000/week, weekly pay (Fridays), tax-free threshold NOT
  // claimed (Scale 1), no HELP/SFSS debt, no offsets.
  //   ATO NAT 1004 (2025-26): x = floor(1000) + 0.99 = 1000.99;
  //   band < $2,246: a = 0.32, b = 65.7202;
  //   y = 0.32 x 1000.99 - 65.7202 = $254.60 -> $255/week.
  //   Cross-check: the ATO weekly tax table (NAT 1005) worked example —
  //   $563.60/week, threshold NOT claimed -> $114 — reproduces exactly
  //   through this same table (x = 563.99, band < $932: a = 0.3227,
  //   b = 68.2367, y = $113.76 -> $114). The Scale 2 half of that same
  //   example ($39) also reproduces (see scenario 11 fixture).
  //   Scale 1 withholds MORE than the annual liability: $255/week
  //   ($13,260/yr) against an annual tax + Medicare liability of
  //   $7,428/yr ($143/week). That is correct ATO behaviour for a
  //   no-threshold payee — the $112/week difference is refunded when
  //   the employee lodges their return (the threshold is claimed on
  //   the return, not in the pay). It is NOT a discrepancy.
  //   Fridays in Q4 2025: 13 weekly pays (5 Oct, 4 Nov, 4 Dec).
  //
  // GST derived from gross amounts (worksheet NAT 5107, / 11):
  //   Sales incl GST $8,800 (Oct $3,300, Nov $2,750, Dec $2,750)
  //     -> 1A = 8,800 / 11 = $800.00 = 80,000c
  //   Purchases incl GST $3,300 ($1,100/month)
  //     -> 1B = 3,300 / 11 = $300.00 = 30,000c
  //
  // Manual calculation:
  //   W1 = 13 x $1,000 = $13,000.00 = 1,300,000c
  //   W2 = 13 x $255   = $3,315.00  = 331,500c
  //   W3 = 0
  //   W4 = 0 (no ABN withholding — ATO W4 is no-ABN withholding only)
  //   W5 = W2 + W4 + W3 = 331,500 ($3,315.00) — total withheld,
  //        copied to summary label 4
  //   1A = $800.00 = 80,000c
  //   G1 = 1A x 11 = $8,800.00 = 880,000c
  //   1B = $300.00 = 30,000c
  //   G11 = 1B x 11 = $3,300.00 = 330,000c
  //   GST payable = 1A - 1B = 50,000 ($500.00)
  //   8A = 1A ($800) + W5/label 4 ($3,315) = $4,115.00 = 411,500c
  //   8B = 1B ($300) = 30,000c
  //   Label 9 = 8A - 8B = 411,500 - 30,000 = 381,500 ($3,815.00)
  //
  it('scenario 13: single employee, weekly pay, Scale 1 $1,000/week (NAT 1004)', async () => {
    // Calculator cross-check FIRST (same pattern as scenario 11).
    const calculator = new PaygwCalculator(au2025Plugin);
    const withholding = calculator.calculate({
      grossCents: 100_000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: false,
      effectiveDate: new Date('2025-10-03'),
    });
    expect(withholding.tableId).toBe('SCALE1_2025');
    expect(withholding.taxCents).toBe(25_500); // $255/week per NAT 1004
    expect(withholding.coefficientIndex).toBe(4); // band < $2,246

    const entries = [
      // Payroll: 1 employee x $1,000/week — 5 pays Oct, 4 Nov, 4 Dec
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 1 Oct wages (Fri 3 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 2 Oct wages (Fri 10 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 3 Oct wages (Fri 17 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 4 Oct wages (Fri 24 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 5 Oct wages (Fri 31 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 6 Nov wages (Fri 7 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 7 Nov wages (Fri 14 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 8 Nov wages (Fri 21 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 9 Nov wages (Fri 28 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 10 Dec wages (Fri 5 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 11 Dec wages (Fri 12 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 12 Dec wages (Fri 19 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 100_000, 'Week 13 Dec wages (Fri 26 Dec)', 12),
      // PAYGW: $255/week per ATO NAT 1004 Scale 1 — NOT an average rate
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 1 PAYGW $255 (NAT 1004 Scale 1)', 10),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 2 PAYGW $255', 10),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 3 PAYGW $255', 10),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 4 PAYGW $255', 10),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 5 PAYGW $255', 10),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 6 PAYGW $255', 11),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 7 PAYGW $255', 11),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 8 PAYGW $255', 11),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 9 PAYGW $255', 11),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 10 PAYGW $255', 12),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 11 PAYGW $255', 12),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 12 PAYGW $255', 12),
      makeEntry('PAYGW_WITHHELD', 25_500, 'Week 13 PAYGW $255', 12),
      // GST collected: gross sales / 11 (Oct $3,300 -> $300; Nov $2,750 -> $250; Dec $2,750 -> $250)
      makeEntry('GST_COLLECTED', 30_000, 'Oct GST on sales (gross $3,300 / 11)', 10),
      makeEntry('GST_COLLECTED', 25_000, 'Nov GST on sales (gross $2,750 / 11)', 11),
      makeEntry('GST_COLLECTED', 25_000, 'Dec GST on sales (gross $2,750 / 11)', 12),
      // GST paid: gross purchases / 11 ($1,100/month -> $100/month)
      makeEntry('GST_PAID', 10_000, 'Oct GST on purchases (gross $1,100 / 11)', 10),
      makeEntry('GST_PAID', 10_000, 'Nov GST on purchases (gross $1,100 / 11)', 11),
      makeEntry('GST_PAID', 10_000, 'Dec GST on purchases (gross $1,100 / 11)', 12),
    ];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    // PAYGW section — the verified quantity
    expect(bas.w1TotalSalaryWagesCents).toBe(1_300_000);
    expect(bas.w2AmountWithheldCents).toBe(331_500);
    expect(bas.w3AbnWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0); // ATO W4 — no ABN withholding here
    // w5 column holds the ATO W5 TOTAL withheld (column name is legacy)
    expect(bas.w5VoluntaryAgreementCents).toBe(331_500);

    // GST section — derived from gross amounts (see header comment)
    expect(bas.label1AGSTOnSalesCents).toBe(80_000);
    expect(bas.g1TotalSalesCents).toBe(880_000);
    expect(bas.label1BGSTPurchasesCents).toBe(30_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(330_000);
    expect(bas.gstPayableCents).toBe(50_000);

    // Derived GST fields (no overrides = zero, except G6/G8/G12/G17/G19/G20)
    expect(bas.g2ExportSalesCents).toBe(0);
    expect(bas.g3OtherGSTFreeCents).toBe(0);
    expect(bas.g4InputTaxedSalesCents).toBe(0);
    expect(bas.g5GSTFreeSubtotalCents).toBe(0);
    expect(bas.g6TotalSalesSubjectCents).toBe(880_000); // G1 - G5
    expect(bas.g7AdjustmentsCents).toBe(0);
    expect(bas.g8TotalSalesAfterAdjCents).toBe(880_000); // G6 + G7
    expect(bas.g10CapitalPurchasesCents).toBe(0);
    expect(bas.g12TotalPurchasesCents).toBe(330_000); // G10 + G11
    expect(bas.g13InputTaxedPurchasesCents).toBe(0);
    expect(bas.g16SubtotalPurchases2Cents).toBe(0); // G13 + G14 + G15
    expect(bas.g17TotalPurchasesSubjectCents).toBe(330_000); // G12 - G16
    expect(bas.g18AdjustmentsPurchCents).toBe(0);
    expect(bas.g19TotalPurchasesAfterAdjCents).toBe(330_000); // G17 + G18
    expect(bas.g20PurchasesGSTCents).toBe(30_000); // G19 / 11 = 330,000 / 11

    // PAYG instalment, FBT, credits — all zero
    expect(bas.t9InstalmentAmountCents).toBe(0);
    expect(bas.f1AtoInstalmentCents).toBe(0);
    expect(bas.label4PaygCreditCents).toBe(0);
    expect(bas.label5AInstalmentCreditCents).toBe(0);
    expect(bas.label5BVariationCreditCents).toBe(0);
    expect(bas.label6ADeferredInstalmentCents).toBe(0);
    expect(bas.label6BDeferredCreditCents).toBe(0);
    expect(bas.label1CNetWETPayableCents).toBe(0);
    expect(bas.label7ALCTPayableCents).toBe(0);
    expect(bas.label7BLCTRefundableCents).toBe(0);
    expect(bas.label7DFuelTaxCreditCents).toBe(0);

    // Total payable — the bottom line (ATO summary 8A - 8B)
    expect(bas.totalPayableCents).toBe(381_500);

    // Field mapping audit trail
    const mapping = bas.fieldMapping as any;
    expect(mapping.w1.cents).toBe(1_300_000);
    expect(mapping.w1.sourceEntryIds).toHaveLength(13); // 13 weekly pays
    expect(mapping.w2.cents).toBe(331_500);
    expect(mapping.w2.sourceEntryIds).toHaveLength(13); // 13 withholding entries
    expect(mapping.w4.cents).toBe(0);
    expect(mapping.w5.cents).toBe(331_500);
    expect(mapping.label4.cents).toBe(331_500); // summary label 4 = W5
    expect(mapping.label1A.cents).toBe(80_000);
    expect(mapping.label1A.sourceEntryIds).toHaveLength(3); // 3 GST collected entries
    expect(mapping.label1B.cents).toBe(30_000);
    expect(mapping.label1B.sourceEntryIds).toHaveLength(3); // 3 GST paid entries
    expect(mapping.label8A.cents).toBe(411_500);
    expect(mapping.label8B.cents).toBe(30_000);
    expect(mapping.label9.cents).toBe(381_500);
  });

  // =========================================================================
  // Scenario 14: Single employee, fortnightly pay, Scale 2 — calculator-verified
  // =========================================================================
  //
  // Business: Sole trader with ONE employee, quarterly BAS, GST-registered.
  // Q4 2025 (Oct-Dec). First calculator-verified NON-weekly scenario: the
  // PAYGW figure is derived through the ATO NAT 1004 fortnightly
  // conversion — halve the fortnightly pay, apply the weekly formula,
  // double the result — and the production calculator must reproduce it.
  // Full derivation, ATO sources and cross-checks:
  // apps/api-gateway/src/services/__fixtures__/bas-golden-scale2-fortnightly.json.
  //
  // Payee: $2,000/fortnight, fortnightly pay (Fridays), tax-free
  // threshold claimed (Scale 2), no HELP/SFSS debt, no offsets.
  //   ATO NAT 1004 (2025-26): weekly equivalent = $2,000 / 2 = $1,000;
  //   x = floor(1000) + 0.99 = 1000.99; band < $1,282: a = 0.3227,
  //   b = 180.0385; weekly y = 0.3227 x 1000.99 - 180.0385 = $142.98;
  //   fortnightly withholding = 2 x $142.98 = $285.96 -> $286/fortnight.
  //   (Rounding happens AFTER doubling, per the ATO method — not
  //   2 x $143. The two agree here, but the test asserts the calculator,
  //   which rounds after doubling, so a case where they differ would
  //   still be caught.)
  //   Cross-check: same $1,000/week-equivalent pay as scenario 11
  //   ($143/week) — fortnightly $286 = 2 x $143 exactly.
  //   Fortnightly Fridays in Q4 2025: Oct 3, 17, 31 (3); Nov 14, 28 (2);
  //   Dec 12, 26 (2) = 7 fortnightly pays.
  //
  // GST derived from gross amounts (worksheet NAT 5107, / 11):
  //   Sales incl GST $6,600 (Oct $2,750, Nov $2,200, Dec $1,650)
  //     -> 1A = 6,600 / 11 = $600.00 = 60,000c
  //   Purchases incl GST $2,200 (Oct $880, Nov $660, Dec $660)
  //     -> 1B = 2,200 / 11 = $200.00 = 20,000c
  //
  // Manual calculation:
  //   W1 = 7 x $2,000 = $14,000.00 = 1,400,000c
  //   W2 = 7 x $286   = $2,002.00  = 200,200c
  //   W3 = 0
  //   W4 = 0 (no ABN withholding — ATO W4 is no-ABN withholding only)
  //   W5 = W2 + W4 + W3 = 200,200 ($2,002.00) — total withheld,
  //        copied to summary label 4
  //   1A = $600.00 = 60,000c
  //   G1 = 1A x 11 = $6,600.00 = 660,000c
  //   1B = $200.00 = 20,000c
  //   G11 = 1B x 11 = $2,200.00 = 220,000c
  //   GST payable = 1A - 1B = 40,000 ($400.00)
  //   8A = 1A ($600) + W5/label 4 ($2,002) = $2,602.00 = 260,200c
  //   8B = 1B ($200) = 20,000c
  //   Label 9 = 8A - 8B = 260,200 - 20,000 = 240,200 ($2,402.00)
  //
  it('scenario 14: single employee, fortnightly pay, Scale 2 $2,000/fortnight (NAT 1004)', async () => {
    // Calculator cross-check FIRST (same pattern as scenario 11).
    const calculator = new PaygwCalculator(au2025Plugin);
    const withholding = calculator.calculate({
      grossCents: 200_000,
      payPeriod: 'FORTNIGHTLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2025-10-03'),
    });
    expect(withholding.tableId).toBe('SCALE2_2025');
    expect(withholding.taxCents).toBe(28_600); // $286/fortnight per NAT 1004
    expect(withholding.coefficientIndex).toBe(5); // band < $1,282 (weekly equivalent)
    expect(withholding.weeklyEquivalentDollars).toBe(1000.99);

    const entries = [
      // Payroll: 1 employee x $2,000/fortnight — 3 pays Oct, 2 Nov, 2 Dec
      makeEntry('PAYROLL_GROSS', 200_000, 'Fortnight 1 Oct wages (Fri 3 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 200_000, 'Fortnight 2 Oct wages (Fri 17 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 200_000, 'Fortnight 3 Oct wages (Fri 31 Oct)', 10),
      makeEntry('PAYROLL_GROSS', 200_000, 'Fortnight 4 Nov wages (Fri 14 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 200_000, 'Fortnight 5 Nov wages (Fri 28 Nov)', 11),
      makeEntry('PAYROLL_GROSS', 200_000, 'Fortnight 6 Dec wages (Fri 12 Dec)', 12),
      makeEntry('PAYROLL_GROSS', 200_000, 'Fortnight 7 Dec wages (Fri 26 Dec)', 12),
      // PAYGW: $286/fortnight per ATO NAT 1004 Scale 2 — NOT an average rate
      makeEntry('PAYGW_WITHHELD', 28_600, 'Fortnight 1 PAYGW $286 (NAT 1004 Scale 2)', 10),
      makeEntry('PAYGW_WITHHELD', 28_600, 'Fortnight 2 PAYGW $286', 10),
      makeEntry('PAYGW_WITHHELD', 28_600, 'Fortnight 3 PAYGW $286', 10),
      makeEntry('PAYGW_WITHHELD', 28_600, 'Fortnight 4 PAYGW $286', 11),
      makeEntry('PAYGW_WITHHELD', 28_600, 'Fortnight 5 PAYGW $286', 11),
      makeEntry('PAYGW_WITHHELD', 28_600, 'Fortnight 6 PAYGW $286', 12),
      makeEntry('PAYGW_WITHHELD', 28_600, 'Fortnight 7 PAYGW $286', 12),
      // GST collected: gross sales / 11 (Oct $2,750 -> $250; Nov $2,200 -> $200; Dec $1,650 -> $150)
      makeEntry('GST_COLLECTED', 25_000, 'Oct GST on sales (gross $2,750 / 11)', 10),
      makeEntry('GST_COLLECTED', 20_000, 'Nov GST on sales (gross $2,200 / 11)', 11),
      makeEntry('GST_COLLECTED', 15_000, 'Dec GST on sales (gross $1,650 / 11)', 12),
      // GST paid: gross purchases / 11 (Oct $880 -> $80; Nov $660 -> $60; Dec $660 -> $60)
      makeEntry('GST_PAID', 8_000, 'Oct GST on purchases (gross $880 / 11)', 10),
      makeEntry('GST_PAID', 6_000, 'Nov GST on purchases (gross $660 / 11)', 11),
      makeEntry('GST_PAID', 6_000, 'Dec GST on purchases (gross $660 / 11)', 12),
    ];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    // PAYGW section — the verified quantity
    expect(bas.w1TotalSalaryWagesCents).toBe(1_400_000);
    expect(bas.w2AmountWithheldCents).toBe(200_200);
    expect(bas.w3AbnWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0); // ATO W4 — no ABN withholding here
    // w5 column holds the ATO W5 TOTAL withheld (column name is legacy)
    expect(bas.w5VoluntaryAgreementCents).toBe(200_200);

    // GST section — derived from gross amounts (see header comment)
    expect(bas.label1AGSTOnSalesCents).toBe(60_000);
    expect(bas.g1TotalSalesCents).toBe(660_000);
    expect(bas.label1BGSTPurchasesCents).toBe(20_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(220_000);
    expect(bas.gstPayableCents).toBe(40_000);

    // Derived GST fields (no overrides = zero, except G6/G8/G12/G17/G19/G20)
    expect(bas.g2ExportSalesCents).toBe(0);
    expect(bas.g3OtherGSTFreeCents).toBe(0);
    expect(bas.g4InputTaxedSalesCents).toBe(0);
    expect(bas.g5GSTFreeSubtotalCents).toBe(0);
    expect(bas.g6TotalSalesSubjectCents).toBe(660_000); // G1 - G5
    expect(bas.g7AdjustmentsCents).toBe(0);
    expect(bas.g8TotalSalesAfterAdjCents).toBe(660_000); // G6 + G7
    expect(bas.g10CapitalPurchasesCents).toBe(0);
    expect(bas.g12TotalPurchasesCents).toBe(220_000); // G10 + G11
    expect(bas.g13InputTaxedPurchasesCents).toBe(0);
    expect(bas.g16SubtotalPurchases2Cents).toBe(0); // G13 + G14 + G15
    expect(bas.g17TotalPurchasesSubjectCents).toBe(220_000); // G12 - G16
    expect(bas.g18AdjustmentsPurchCents).toBe(0);
    expect(bas.g19TotalPurchasesAfterAdjCents).toBe(220_000); // G17 + G18
    expect(bas.g20PurchasesGSTCents).toBe(20_000); // G19 / 11 = 220,000 / 11

    // PAYG instalment, FBT, credits — all zero
    expect(bas.t9InstalmentAmountCents).toBe(0);
    expect(bas.f1AtoInstalmentCents).toBe(0);
    expect(bas.label4PaygCreditCents).toBe(0);
    expect(bas.label5AInstalmentCreditCents).toBe(0);
    expect(bas.label5BVariationCreditCents).toBe(0);
    expect(bas.label6ADeferredInstalmentCents).toBe(0);
    expect(bas.label6BDeferredCreditCents).toBe(0);
    expect(bas.label1CNetWETPayableCents).toBe(0);
    expect(bas.label7ALCTPayableCents).toBe(0);
    expect(bas.label7BLCTRefundableCents).toBe(0);
    expect(bas.label7DFuelTaxCreditCents).toBe(0);

    // Total payable — the bottom line (ATO summary 8A - 8B)
    expect(bas.totalPayableCents).toBe(240_200);

    // Field mapping audit trail
    const mapping = bas.fieldMapping as any;
    expect(mapping.w1.cents).toBe(1_400_000);
    expect(mapping.w1.sourceEntryIds).toHaveLength(7); // 7 fortnightly pays
    expect(mapping.w2.cents).toBe(200_200);
    expect(mapping.w2.sourceEntryIds).toHaveLength(7); // 7 withholding entries
    expect(mapping.w4.cents).toBe(0);
    expect(mapping.w5.cents).toBe(200_200);
    expect(mapping.label4.cents).toBe(200_200); // summary label 4 = W5
    expect(mapping.label1A.cents).toBe(60_000);
    expect(mapping.label1A.sourceEntryIds).toHaveLength(3); // 3 GST collected entries
    expect(mapping.label1B.cents).toBe(20_000);
    expect(mapping.label1B.sourceEntryIds).toHaveLength(3); // 3 GST paid entries
    expect(mapping.label8A.cents).toBe(260_200);
    expect(mapping.label8B.cents).toBe(20_000);
    expect(mapping.label9.cents).toBe(240_200);
  });

  // =========================================================================
  // Scenario 15: PAYG instalment, Option 2 (T1 x T2 = T11) — ATO worked example
  // =========================================================================
  //
  // Business: Sole trader, quarterly BAS, GST-registered, no employees.
  // Q4 2025 (Oct-Dec). First scenario whose PAYG instalment is the ATO's
  // OWN worked example: "PAYG instalments — how to complete your activity
  // statement" (ato.gov.au): instalment income $20,100, rate 1.7%,
  // instalment $341.70, entered as 341 at T11 and 5A.
  // Full derivation, ATO sources and cross-checks:
  // apps/api-gateway/src/services/__fixtures__/bas-golden-instalment-option2.json.
  //
  //   ATO: T1 (instalment income) = $20,100 — gross business and
  //   investment income excluding GST.
  //   ATO: T2 (instalment rate) = 1.7% = 170 basis points.
  //   ATO: T11 = T1 x T2 = $20,100 x 1.7% = $341.70; "She enters 341
  //   at both T11 and 5A" (BAS amounts are whole dollars, rounded down).
  //   Repo: T11/T9 are stored in cents, so the repo value is 34,170c
  //   ($341.70) and Label 9 is $641.70. The ATO whole-dollar BAS would
  //   show $341 at 5A and Label 9 $641. The 70c is a whole-dollar
  //   rounding difference at lodgement, NOT a formula error — the
  //   formula (T1 x T2) is exact. This is flagged in the fixture and
  //   the guide, and the service is deliberately NOT changed to floor
  //   instalments to whole dollars in this PR (that would move Label 9
  //   by cents on every instalment case and belongs to the SBR
  //   lodgement conversion, which is where whole-dollar rounding
  //   happens). A BAS agent should confirm before the first live
  //   instalment lodgement.
  //
  // GST derived from gross amounts (worksheet NAT 5107, / 11):
  //   Sales incl GST $5,500 (Oct $2,200, Nov $1,650, Dec $1,650)
  //     -> 1A = 5,500 / 11 = $500.00 = 50,000c
  //   Purchases incl GST $2,200 (Oct $880, Nov $660, Dec $660)
  //     -> 1B = 2,200 / 11 = $200.00 = 20,000c
  //
  // Manual calculation:
  //   W1 = 0 (no employees); W2 = 0; W3 = 0; W4 = 0; W5 = 0
  //   T1 = 2,010,000c ($20,100.00)
  //   T2 = 170 basis points (1.7%)
  //   T11 = round(2,010,000 x 170 / 10000) = 34,170c ($341.70)
  //        (ATO T4 is the variation reason code, not an amount — the
  //        stored t4 column holds this T11 value)
  //   T9 = T11 = 34,170c (no variation)
  //   5A = T9 = 34,170c (PAYG instalment OWED)
  //   1A = $500.00 = 50,000c; G1 = $5,500.00 = 550,000c
  //   1B = $200.00 = 20,000c; G11 = $2,200.00 = 220,000c
  //   GST payable = 1A - 1B = 30,000 ($300.00)
  //   8A = 1A ($500) + 5A ($341.70) = $841.70 = 84,170c
  //   8B = 1B ($200) = 20,000c
  //   Label 9 = 8A - 8B = 84,170 - 20,000 = 64,170 ($641.70)
  //   (ATO whole-dollar: 500 + 341 - 200 = $641)
  //
  it('scenario 15: PAYG instalment Option 2 (T1 x T2 = T11, ATO worked example)', async () => {
    const entries = [
      // GST collected: gross sales / 11 (Oct $2,200 -> $200; Nov $1,650 -> $150; Dec $1,650 -> $150)
      makeEntry('GST_COLLECTED', 20_000, 'Oct GST on sales (gross $2,200 / 11)', 10),
      makeEntry('GST_COLLECTED', 15_000, 'Nov GST on sales (gross $1,650 / 11)', 11),
      makeEntry('GST_COLLECTED', 15_000, 'Dec GST on sales (gross $1,650 / 11)', 12),
      // GST paid: gross purchases / 11 (Oct $880 -> $80; Nov $660 -> $60; Dec $660 -> $60)
      makeEntry('GST_PAID', 8_000, 'Oct GST on purchases (gross $880 / 11)', 10),
      makeEntry('GST_PAID', 6_000, 'Nov GST on purchases (gross $660 / 11)', 11),
      makeEntry('GST_PAID', 6_000, 'Dec GST on purchases (gross $660 / 11)', 12),
    ];

    const overrides: BasOverrides = {
      t1InstalmentIncomeCents: 2_010_000, // $20,100 — ATO worked example
      t2InstalmentRateBasisPts: 170, // 1.7%
    };

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID, false, undefined, overrides);

    // No payroll
    expect(bas.w1TotalSalaryWagesCents).toBe(0);
    expect(bas.w2AmountWithheldCents).toBe(0);
    expect(bas.w3AbnWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0);
    expect(bas.w5VoluntaryAgreementCents).toBe(0);

    // GST section — derived from gross amounts (see header comment)
    expect(bas.label1AGSTOnSalesCents).toBe(50_000);
    expect(bas.g1TotalSalesCents).toBe(550_000);
    expect(bas.label1BGSTPurchasesCents).toBe(20_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(220_000);
    expect(bas.gstPayableCents).toBe(30_000);

    // PAYG instalment — the ATO worked example values
    expect(bas.t1InstalmentIncomeCents).toBe(2_010_000);
    expect(bas.t2InstalmentRateBasisPts).toBe(170);
    // t4 column stores the calculated amount (ATO T11); ATO T4 is a reason code
    expect(bas.t4EstimatedTaxCents).toBe(34_170); // 2,010,000 x 170 / 10000 = T11 ($341.70)
    expect(bas.t9InstalmentAmountCents).toBe(34_170); // T9 = T11 (no variation)
    // The 5A/6A override columns hold no override here
    expect(bas.label5AInstalmentCreditCents).toBe(0);
    expect(bas.label5BVariationCreditCents).toBe(0);

    // FBT, credits — all zero
    expect(bas.f1AtoInstalmentCents).toBe(0);
    expect(bas.label4PaygCreditCents).toBe(0);
    expect(bas.label6ADeferredInstalmentCents).toBe(0);
    expect(bas.label6BDeferredCreditCents).toBe(0);
    expect(bas.label1CNetWETPayableCents).toBe(0);
    expect(bas.label7ALCTPayableCents).toBe(0);
    expect(bas.label7BLCTRefundableCents).toBe(0);
    expect(bas.label7DFuelTaxCreditCents).toBe(0);

    // Total payable — the bottom line (ATO summary 8A - 8B)
    // Repo cents: $641.70. ATO whole-dollar BAS: $641 (see header comment).
    expect(bas.totalPayableCents).toBe(64_170);

    // Field mapping audit trail
    const mapping = bas.fieldMapping as any;
    expect(mapping.t1.cents).toBe(2_010_000);
    expect(mapping.t2.cents).toBe(170);
    expect(mapping.t11.cents).toBe(34_170); // T11 = T1 x T2 (Option 2)
    expect(mapping.t9.cents).toBe(34_170);
    expect(mapping.label5A.cents).toBe(34_170); // summary 5A = instalment owed
    expect(mapping.label4.cents).toBe(0); // summary label 4 = W5 = 0
    expect(mapping.label8A.cents).toBe(84_170);
    expect(mapping.label8B.cents).toBe(20_000);
    expect(mapping.label9.cents).toBe(64_170);
  });

  // =========================================================================
  // Scenario 16: GST-only refund — GST derived from gross amounts, 8B > 8A
  // =========================================================================
  //
  // Business: Exporter / high-input-credit quarter, GST-registered, no
  // employees, no instalments. Q4 2025 (Oct-Dec). The pure refund branch:
  // GST credits exceed GST on sales, so Label 9 is negative (refundable
  // to the business). Unlike scenario 7 — whose refund depended on the
  // legacy PAYG_CREDIT that the corrected mapping no longer subtracts —
  // this refund comes only from derived GST, so it tests the refund
  // branch with no credit controversy in it.
  // Full derivation, ATO sources and cross-checks:
  // apps/api-gateway/src/services/__fixtures__/bas-golden-gst-derived-refund.json.
  //
  // GST derived from gross amounts (worksheet NAT 5107, / 11):
  //   Sales incl GST $5,500 (Oct $2,200, Nov $1,650, Dec $1,650)
  //     -> 1A = 5,500 / 11 = $500.00 = 50,000c
  //   Purchases incl GST $22,000 (Oct $7,700, Nov $7,150, Dec $7,150)
  //     -> 1B = 22,000 / 11 = $2,000.00 = 200,000c
  //
  // Manual calculation:
  //   W1 = 0; W2 = 0; W3 = 0; W4 = 0; W5 = 0
  //   1A = $500.00 = 50,000c; G1 = $5,500.00 = 550,000c
  //   1B = $2,000.00 = 200,000c; G11 = $22,000.00 = 2,200,000c
  //   GST payable = 1A - 1B = -150,000 (-$1,500.00)
  //   8A = 1A ($500) = 50,000c
  //   8B = 1B ($2,000) = 200,000c
  //   Label 9 = 8A - 8B = 50,000 - 200,000 = -150,000 (-$1,500.00)
  //   (8B > 8A, so the BAS form writes 8B - 8A = $1,500 at 9 as
  //   refundable to the business — NAT 4189-09.2025.)
  //
  it('scenario 16: GST-only refund, derived GST, 8B > 8A (refundable)', async () => {
    const entries = [
      // GST collected: gross sales / 11 (Oct $2,200 -> $200; Nov $1,650 -> $150; Dec $1,650 -> $150)
      makeEntry('GST_COLLECTED', 20_000, 'Oct GST on sales (gross $2,200 / 11)', 10),
      makeEntry('GST_COLLECTED', 15_000, 'Nov GST on sales (gross $1,650 / 11)', 11),
      makeEntry('GST_COLLECTED', 15_000, 'Dec GST on sales (gross $1,650 / 11)', 12),
      // GST paid: gross purchases / 11 (Oct $7,700 -> $700; Nov $7,150 -> $650; Dec $7,150 -> $650)
      makeEntry('GST_PAID', 70_000, 'Oct GST on purchases (gross $7,700 / 11)', 10),
      makeEntry('GST_PAID', 65_000, 'Nov GST on purchases (gross $7,150 / 11)', 11),
      makeEntry('GST_PAID', 65_000, 'Dec GST on purchases (gross $7,150 / 11)', 12),
    ];

    const prisma = createMockPrisma(entries);
    const service = new BasService(prisma);
    const bas = await service.prepareBas(ORG_ID, PERIOD_ID, USER_ID);

    // No payroll
    expect(bas.w1TotalSalaryWagesCents).toBe(0);
    expect(bas.w2AmountWithheldCents).toBe(0);
    expect(bas.w3AbnWithholdingCents).toBe(0);
    expect(bas.w4TotalPAYGWCents).toBe(0);
    expect(bas.w5VoluntaryAgreementCents).toBe(0);

    // GST section — derived from gross amounts (see header comment)
    expect(bas.label1AGSTOnSalesCents).toBe(50_000);
    expect(bas.g1TotalSalesCents).toBe(550_000);
    expect(bas.label1BGSTPurchasesCents).toBe(200_000);
    expect(bas.g11NonCapitalPurchasesCents).toBe(2_200_000);
    expect(bas.gstPayableCents).toBe(-150_000); // GST refund position

    // Derived GST fields (no overrides = zero, except G6/G8/G12/G17/G19/G20)
    expect(bas.g2ExportSalesCents).toBe(0);
    expect(bas.g3OtherGSTFreeCents).toBe(0);
    expect(bas.g4InputTaxedSalesCents).toBe(0);
    expect(bas.g5GSTFreeSubtotalCents).toBe(0);
    expect(bas.g6TotalSalesSubjectCents).toBe(550_000); // G1 - G5
    expect(bas.g7AdjustmentsCents).toBe(0);
    expect(bas.g8TotalSalesAfterAdjCents).toBe(550_000); // G6 + G7
    expect(bas.g10CapitalPurchasesCents).toBe(0);
    expect(bas.g12TotalPurchasesCents).toBe(2_200_000); // G10 + G11
    expect(bas.g13InputTaxedPurchasesCents).toBe(0);
    expect(bas.g16SubtotalPurchases2Cents).toBe(0); // G13 + G14 + G15
    expect(bas.g17TotalPurchasesSubjectCents).toBe(2_200_000); // G12 - G16
    expect(bas.g18AdjustmentsPurchCents).toBe(0);
    expect(bas.g19TotalPurchasesAfterAdjCents).toBe(2_200_000); // G17 + G18
    expect(bas.g20PurchasesGSTCents).toBe(200_000); // G19 / 11 = 2,200,000 / 11

    // PAYG instalment, FBT, credits — all zero
    expect(bas.t9InstalmentAmountCents).toBe(0);
    expect(bas.f1AtoInstalmentCents).toBe(0);
    expect(bas.label4PaygCreditCents).toBe(0);
    expect(bas.label5AInstalmentCreditCents).toBe(0);
    expect(bas.label5BVariationCreditCents).toBe(0);
    expect(bas.label6ADeferredInstalmentCents).toBe(0);
    expect(bas.label6BDeferredCreditCents).toBe(0);
    expect(bas.label1CNetWETPayableCents).toBe(0);
    expect(bas.label7ALCTPayableCents).toBe(0);
    expect(bas.label7BLCTRefundableCents).toBe(0);
    expect(bas.label7DFuelTaxCreditCents).toBe(0);

    // Total payable — NEGATIVE (refundable to the business)
    expect(bas.totalPayableCents).toBe(-150_000);

    // Field mapping audit trail
    const mapping = bas.fieldMapping as any;
    expect(mapping.label1A.cents).toBe(50_000);
    expect(mapping.label1A.sourceEntryIds).toHaveLength(3); // 3 GST collected entries
    expect(mapping.label1B.cents).toBe(200_000);
    expect(mapping.label1B.sourceEntryIds).toHaveLength(3); // 3 GST paid entries
    expect(mapping.label4.cents).toBe(0); // summary label 4 = W5 = 0
    expect(mapping.label8A.cents).toBe(50_000);
    expect(mapping.label8B.cents).toBe(200_000);
    expect(mapping.label9.cents).toBe(-150_000);
  });
});
