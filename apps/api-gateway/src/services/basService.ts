// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Service
 *
 * Prepares, lodges, and auto-pays BAS returns.
 *
 * The BAS engine:
 * 1. Aggregates ledger entries from a LOCKED period into BAS fields
 * 2. Builds a field mapping linking each BAS field to source entry IDs
 * 3. On lodgment, optionally creates BAS_PAYMENT entries on designated tax accounts
 * 4. Maintains full audit trail throughout
 *
 * Supports the full ATO BAS label set, mapped per the ATO BAS form
 * NAT 4189-09.2025 and the ATO label instructions (see
 * apps/api-gateway/src/services/__fixtures__/bas-golden.json for the
 * ATO sources and the independent cross-check of 22 Nov 2026):
 * - PAYGW: W1-W5. W4 = amounts withheld where no ABN is quoted ONLY.
 *   W3 = other amounts withheld (no ledger entry type exists for these,
 *   so W3 is 0). W5 = W2 + W4 + W3 (+ voluntary-agreement withholding,
 *   counted in the W5 total — see section 4) and is copied to summary
 *   label 4.
 * - GST: G1-G20, 1A, 1B
 * - PAYG Instalment: T1, T2, T7, T9, T11. ATO T4 is the variation
 *   reason CODE, not an amount; the Option 2 calculated amount
 *   (T1 x T2) is T11. T9/T7 is the amount payable, written at 5A.
 * - FBT: F1-F4 (F1, or F3 if varied, is written at 6A)
 * - Summary: 8A = 1A + 1C + 1E + 4 + 5A + 6A + 7C;
 *   8B = 1B + 1D + 1F + 5B + 6B + 7D; Label 9 = 8A - 8B.
 *   5A is the PAYG instalment OWED, 6A is the FBT instalment OWED;
 *   the only variation credits in the summary are 5B and 6B.
 *   There is NO "Label 4 credit" in the ATO summary: summary label 4
 *   IS the W5 total withheld, an amount owed. Legacy PAYG_CREDIT
 *   entries are stored for audit but are NOT subtracted from Label 9
 *   until an ATO label and authority for them is cited.
 * - Luxury car tax: 1E payable, 1F refundable (not 7A/7B)
 * - Fuel Tax Credits: 7C column holds eligible litres (NOT the ATO's 7C over-claim dollars — no entry type exists for an over-claim); 7D (credit dollars)
 * - Label 9: Total payable = 8A - 8B (positive = payable,
 *   negative = refundable)
 *
 * Division support:
 * - Division 14: Non-cash benefits grossed-up taxable value in W1
 * - Division 16: Payer obligation auto-creation with ATO due dates
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { sha256, calculateDueDate } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';
import { AllocationService } from './allocationService.js';
// PayToService import removed — outbound payments now handled via BAS_LODGED domain event
import type { BASFieldMapping } from '@clearcompliance/shared';
import { InstalmentVariationService } from './instalmentVariationService.js';
import { NoTfnWithholdingService } from './noTfnWithholdingService.js';
import { GstApportionmentService } from './gstApportionmentService.js';
// createLogger available for future logging needs

/**
 * Manual override fields for BAS labels that require user input.
 *
 * These cover GST classification fields (G2-G4, G7, G9, G13, G15, G18),
 * PAYG instalment (T1, T2, T7, T8), FBT instalment (F2, F3, F4),
 * variation credits (5B, 6B), and fuel tax (7C).
 * NOTE (22 Nov 2026, ATO fix): the legacy 5A/6A override fields below
 * are NOT ATO credits — summary 5A is the PAYG instalment owed and 6A
 * is the FBT instalment owed. They are retained (same names) for
 * backwards compatibility and audit only, and are NOT subtracted in
 * the Label 9 formula. Do not reintroduce them as credits without an
 * ATO source. See bas-golden.json.
 * All values in cents except label7CEligibleLitres (integer litres),
 * t2InstalmentRateBasisPts (basis points 0-10000), and reason codes (strings).
 */
export interface BasOverrides {
  g2ExportSalesCents?: number;
  g3OtherGSTFreeCents?: number;
  g4InputTaxedSalesCents?: number;
  g7AdjustmentsCents?: number;
  g9ExportWithGSTCents?: number;
  g10CapitalPurchasesCents?: number;
  g13InputTaxedPurchasesCents?: number;
  g14PurchasesNoGSTCents?: number;
  g15PrivateUsePurchasesCents?: number;
  g18AdjustmentsPurchCents?: number;
  /** Legacy override — NOT an ATO credit. Stored only; excluded from Label 9. See note above. */
  label5AInstalmentCreditCents?: number;
  label5BVariationCreditCents?: number;
  /** Legacy override — NOT an ATO credit. Stored only; excluded from Label 9. See note above. */
  label6ADeferredInstalmentCents?: number;
  label6BDeferredCreditCents?: number;
  label7CEligibleLitres?: number;
  // PAYG Instalment (T labels)
  t1InstalmentIncomeCents?: number;
  t2InstalmentRateBasisPts?: number;
  t7VariedAmountCents?: number;
  t8ReasonCode?: string;
  // FBT Instalment (F labels)
  f2EstimatedTotalFBTCents?: number;
  f3VariedAmountCents?: number;
  f4ReasonCode?: string;
  /** FBT gross-up type: 1 = Type 1 (2.0802, GST-creditable), 2 = Type 2 (1.8868, no GST credit) */
  fbtGrossUpType?: 1 | 2;
  // PAYG Instalment Variation (Division 45)
  /** Variation reason code for PAYG instalment (Division 45) */
  t8VariationReasonCode?: string;
  /** GDP uplift factor override (default from plugin, e.g. 1.04) */
  gdpUpliftFactor?: number;
  // GST Apportionment for mixed supplies
  /** Taxable use percentage for non-capital acquisitions apportionment (0-100) */
  gstApportionmentPercent?: number;
  /** Apportionment method: DIRECT_ATTRIBUTION or TURNOVER_BASED */
  gstApportionmentMethod?: 'DIRECT_ATTRIBUTION' | 'TURNOVER_BASED';
  /** Taxable supplies for turnover-based apportionment (cents) */
  taxableSuppliesCents?: number;
  /** Total supplies for turnover-based apportionment (cents) */
  totalSuppliesCents?: number;
}

export class BasService {
  private static readonly VALID_BAS_STATUSES = ['DRAFT', 'LODGED', 'PAID', 'REJECTED'] as const;
  private auditService: AuditLogService;
  private instalmentVariationService: InstalmentVariationService;
  private noTfnWithholdingService: NoTfnWithholdingService;
  private gstApportionmentService: GstApportionmentService;

  constructor(private prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
    this.instalmentVariationService = new InstalmentVariationService();
    this.noTfnWithholdingService = new NoTfnWithholdingService(prisma);
    this.gstApportionmentService = new GstApportionmentService();
  }

  private validateBasStatus(
    status: string,
  ): asserts status is (typeof BasService.VALID_BAS_STATUSES)[number] {
    if (!(BasService.VALID_BAS_STATUSES as readonly string[]).includes(status)) {
      throw new Error(
        `Invalid BAS status: ${status}. Valid statuses: ${BasService.VALID_BAS_STATUSES.join(', ')}`,
      );
    }
  }

  // ===========================================================================
  // Division 14 — Non-Cash Benefits
  // ===========================================================================

  /**
   * Calculate the grossed-up taxable value for non-cash benefits (Division 14).
   *
   * Under ITAA 1997 Division 14, non-cash benefits provided to employees
   * (e.g. company car, housing, entertainment) must be included in the
   * employer's PAYGW reporting at their grossed-up taxable value.
   *
   * The gross-up applies the FBT gross-up rate to convert the taxable value
   * of the benefit to its pre-tax equivalent, which determines the
   * withholding obligation.
   *
   * Type 1 gross-up (2.0802): Employer entitled to GST input tax credit
   * Type 2 gross-up (1.8868): Employer NOT entitled to GST input tax credit
   *
   * @param taxableValueCents - Taxable value of non-cash benefits in cents
   * @param grossUpType - 1 for Type 1 (GST-creditable), 2 for Type 2 (no GST credit)
   * @returns Grossed-up taxable value in cents
   */
  static calculateNonCashBenefitGrossUp(
    taxableValueCents: number,
    grossUpType: 1 | 2 = 2,
  ): {
    taxableValueCents: number;
    grossedUpValueCents: number;
    grossUpRate: number;
    grossUpType: 1 | 2;
  } {
    const TYPE_1_GROSS_UP_RATE = 2.0802;
    const TYPE_2_GROSS_UP_RATE = 1.8868;

    const grossUpRate = grossUpType === 1 ? TYPE_1_GROSS_UP_RATE : TYPE_2_GROSS_UP_RATE;
    const grossedUpValueCents = Math.round(taxableValueCents * grossUpRate);

    return {
      taxableValueCents,
      grossedUpValueCents,
      grossUpRate,
      grossUpType,
    };
  }

  // ===========================================================================
  // Division 16 — Payer Obligation Due Dates
  // ===========================================================================

  /**
   * Calculate PAYGW due date based on period type (Division 16).
   *
   * ATO PAYGW lodgment program:
   * - Monthly withholders (large): 21st of the following month
   * - Quarterly withholders (medium): 28th of the month after quarter end
   *   - Q1 Jul-Sep -> Oct 28, Q2 Oct-Dec -> Feb 28
   *   - Q3 Jan-Mar -> Apr 28, Q4 Apr-Jun -> Jul 28
   *
   * Medium withholders (annual PAYGW < $25,000) report quarterly.
   * Large withholders (annual PAYGW >= $25,000) report monthly.
   */
  static calculatePaygwDueDate(periodType: 'QUARTERLY' | 'MONTHLY', periodEnd: Date): Date {
    return calculateDueDate({
      periodType,
      periodEnd,
      obligationType: periodType === 'QUARTERLY' ? 'PAYGW_QUARTERLY' : 'PAYGW_MONTHLY',
    });
  }

  /**
   * Auto-create PAYGW Obligation record when BAS is prepared (Division 16).
   *
   * Creates a PENDING obligation with the correct due date based on the
   * withholding period type. Uses upsert to avoid duplicates (the Obligation
   * model has a unique constraint on [organisationId, periodId, obligationType]).
   *
   * @returns The created or existing Obligation, or null if total withheld is zero
   */
  private async createPaygwObligation(
    organisationId: string,
    periodId: string,
    periodType: 'QUARTERLY' | 'MONTHLY',
    periodEnd: Date,
    totalWithheldCents: number, // ATO W5 total withheld (summary label 4) — NOT W4
    actorUserId: string,
    requestId?: string,
  ) {
    // No obligation needed if there's no PAYGW withheld
    if (totalWithheldCents <= 0) return null;

    const obligationType = periodType === 'QUARTERLY' ? 'PAYGW_QUARTERLY' : 'PAYGW_MONTHLY';
    const dueDate = BasService.calculatePaygwDueDate(periodType, periodEnd);

    // Upsert to handle idempotency — unique constraint on [org, period, obligationType]
    const obligation = await this.prisma.obligation.upsert({
      where: {
        organisationId_periodId_obligationType: {
          organisationId,
          periodId,
          obligationType,
        },
      },
      update: {
        amountCents: totalWithheldCents,
        dueDate,
      },
      create: {
        organisationId,
        periodId,
        obligationType,
        dueDate,
        amountCents: totalWithheldCents,
        status: 'PENDING',
        notes: `Auto-created from BAS preparation (Division 16 payer obligation)`,
      },
    });

    // Audit trail for obligation creation
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'Obligation',
      entityId: obligation.id,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        source: 'BAS_PREPARE',
        division: 'Division 16',
        obligationType,
        amountCents: totalWithheldCents,
        dueDate: dueDate.toISOString(),
      },
    });

    return obligation;
  }

  /**
   * Prepare a BAS return from a LOCKED period's ledger entries.
   *
   * Aggregates all entries by type and maps them to official BAS fields.
   * Calculates derived fields (G5, G6, G8, G12, etc.) from source fields.
   * Updates Label 9 with the full formula including all BAS sections.
   *
   * Division 14: Non-cash benefit entries are included in W1 total.
   * Division 16: Auto-creates PAYGW Obligation with correct due date.
   * Label 9 follows the ATO summary: 9 = 8A - 8B where
   * 8A = 1A + 1C + 1E + 4 (W5 total withheld) + 5A (instalment owed)
   *      + 6A (FBT instalment owed) and
   * 8B = 1B + 1F + 5B + 6B + 7D (1D is 0 — no WET-refundable entry type).
   * Legacy PAYG_CREDIT entries have no ATO summary label and are NOT
   * subtracted; they are stored for audit only. See bas-golden.json.
   */
  async prepareBas(
    organisationId: string,
    periodId: string,
    actorUserId: string,
    autoPayOnLodge: boolean = true,
    requestId?: string,
    overrides?: BasOverrides,
  ) {
    // 1. Verify period exists and is LOCKED
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    if (period.status !== 'LOCKED') {
      throw new Error('BAS can only be prepared from a LOCKED period');
    }

    // 1b. Fetch org settings for Simpler BAS / tax registration
    const org = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: { simplerBas: true, gstRegistered: true, basFrequency: true },
    });
    const isSimplerBas = org?.simplerBas ?? false;

    // 2. Fetch all ledger entries for this period
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { organisationId, periodId },
      orderBy: [{ postedAt: 'asc' }, { id: 'asc' }],
    });

    // 3. Aggregate by entry type
    const payrollGrossEntries = entries.filter((e) => e.entryType === 'PAYROLL_GROSS');
    const paygwWithheldEntries = entries.filter((e) => e.entryType === 'PAYGW_WITHHELD');
    const gstCollectedEntries = entries.filter((e) => e.entryType === 'GST_COLLECTED');
    const gstPaidEntries = entries.filter((e) => e.entryType === 'GST_PAID');
    const abnWithholdingEntries = entries.filter((e) => e.entryType === 'ABN_WITHHOLDING');
    const voluntaryWithholdingEntries = entries.filter(
      (e) => e.entryType === 'VOLUNTARY_WITHHOLDING',
    );
    const paygInstalmentEntries = entries.filter((e) => e.entryType === 'PAYG_INSTALMENT');
    const fbtInstalmentEntries = entries.filter((e) => e.entryType === 'FBT_INSTALMENT');
    const fuelTaxCreditEntries = entries.filter((e) => e.entryType === 'FUEL_TAX_CREDIT');
    const wetPayableEntries = entries.filter((e) => e.entryType === 'WET_PAYABLE');
    const lctPayableEntries = entries.filter((e) => e.entryType === 'LCT_PAYABLE');
    const lctRefundableEntries = entries.filter((e) => e.entryType === 'LCT_REFUNDABLE');
    const nonCashBenefitEntries = entries.filter(
      (e) => (e.entryType as string) === 'NON_CASH_BENEFIT',
    );
    const paygCreditEntries = entries.filter((e) => (e.entryType as string) === 'PAYG_CREDIT');
    // Unclassified entries are excluded from every GST label below, so
    // G1 (= 1A × 11) and G11 (= 1B × 11) silently understate the period
    // when any exist. They are surfaced in the field mapping (5c) and
    // block lodging (assertPeriodClassified) until classified.
    const unclassifiedEntries = entries.filter((e) => e.entryType === 'UNCLASSIFIED');

    // 4. Calculate PAYGW fields (W1-W5)
    // W1 includes non-cash benefits (Div 14) — taxable value subject to withholding
    const nonCashGrossCents = nonCashBenefitEntries.reduce(
      (sum, e) => sum + Math.abs(e.amountCents),
      0,
    );
    const w1Cents =
      payrollGrossEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0) + nonCashGrossCents;
    // W2 includes withholding on non-cash benefits
    const w2Cents = paygwWithheldEntries.reduce((sum, e) => sum + e.amountCents, 0);
    // ATO W4 = amounts withheld where NO ABN is quoted (47% from 1 Jul 2017).
    // ABN_WITHHOLDING ledger entries are the only ABN-related withholding
    // type in this codebase, so they are mapped to W4. If an entry in fact
    // recorded withholding from a supplier who DID quote an ABN, the source
    // data is wrong — there is no ATO withholding label for that case.
    const w4Cents = abnWithholdingEntries.reduce((sum, e) => sum + e.amountCents, 0);
    // ATO W3 = other amounts withheld (interest/dividends/TFN non-quotation,
    // foreign-resident payments, etc., excluding W2/W4). No ledger entry type
    // exists for these, so W3 is 0.
    const w3Cents = 0;
    // Voluntary-agreement withholding: withheld from payments shown at W1,
    // so it is not W3 either — but the ledger carries no gross payment for
    // it, so it cannot be put in W2. It is counted in the W5 total (as other
    // withholding) and shown in the field mapping under w5, not mislabelled
    // as W3. If gross voluntary-agreement payments are ever recorded, move
    // this amount into W2 and the gross into W1.
    const voluntaryWithholdingCents = voluntaryWithholdingEntries.reduce(
      (sum, e) => sum + e.amountCents,
      0,
    );
    // ATO W5 = W2 + W4 + W3 (total amounts withheld), copied to summary
    // label 4 in the BAS summary. This is the amount OWED in 8A.
    const w5Cents = w2Cents + w4Cents + w3Cents + voluntaryWithholdingCents;

    // 5. Calculate GST fields (G1-G20, 1A, 1B)
    //
    // GST entries store the GST component only (1/11 of GST-inclusive price at 10%).
    // G1 = total sales including GST = GST amount × 11.
    // Manual override fields (G2-G4, G7, G9, G10, G13, G15, G18) allow users to
    // provide classification data that isn't available from ledger entry types alone.
    //
    // Simpler BAS (from 1 July 2017): only G1, 1A, 1B required.
    // All other G fields are zeroed out.
    const label1ACents = gstCollectedEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const g1Cents = label1ACents * 11;
    const label1BCents = gstPaidEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);

    let g2Cents = 0;
    let g3Cents = 0;
    let g4Cents = 0;
    let g5Cents = 0;
    let g6Cents = 0;
    let g7Cents = 0;
    let g8Cents = 0;
    let g9Cents = 0;
    let g10Cents = 0;
    let g11Cents = label1BCents * 11;
    let g12Cents = 0;
    let g13Cents = 0;
    let g14Cents = 0;
    let g15Cents = 0;
    let g16Cents = 0;
    let g17Cents = 0;
    let g18Cents = 0;
    let g19Cents = 0;
    let g20Cents = 0;

    if (!isSimplerBas) {
      // Full BAS: compute all G fields with overrides
      g2Cents = overrides?.g2ExportSalesCents ?? 0;
      g3Cents = overrides?.g3OtherGSTFreeCents ?? 0;
      g4Cents = overrides?.g4InputTaxedSalesCents ?? 0;
      g5Cents = g2Cents + g3Cents + g4Cents;
      if (g5Cents > g1Cents) {
        throw new Error('GST-free sales (G5) cannot exceed total sales (G1)');
      }
      g6Cents = g1Cents - g5Cents;
      g7Cents = overrides?.g7AdjustmentsCents ?? 0;
      g8Cents = g6Cents + g7Cents;
      g9Cents = overrides?.g9ExportWithGSTCents ?? 0;

      g10Cents = overrides?.g10CapitalPurchasesCents ?? 0;
      g12Cents = g10Cents + g11Cents;
      g13Cents = overrides?.g13InputTaxedPurchasesCents ?? 0;
      g14Cents = overrides?.g14PurchasesNoGSTCents ?? 0;
      g15Cents = overrides?.g15PrivateUsePurchasesCents ?? 0;
      g16Cents = g13Cents + g14Cents + g15Cents;
      g17Cents = g12Cents - g16Cents;
      g18Cents = overrides?.g18AdjustmentsPurchCents ?? 0;
      g19Cents = g17Cents + g18Cents;
      g20Cents = Math.round(g19Cents / 11);
    }

    const gstPayableCents = label1ACents - label1BCents;

    // 5c. GST classification warning — G1 (= 1A × 11) and G11 (= 1B × 11)
    // assume every sale/purchase is 10% taxable. UNCLASSIFIED entries are
    // excluded from 1A/1B, so G1/G11 understate the period when any exist.
    // The warning is stored in the field mapping (visible in the BAS
    // review UI) and lodging is blocked in lodgeAndPay /
    // confirmAtoLodgment until the entries are classified.
    const unclassifiedTotalCents = unclassifiedEntries.reduce(
      (sum, e) => sum + Math.abs(e.amountCents),
      0,
    );
    const gstClassificationWarnings: string[] =
      unclassifiedEntries.length > 0
        ? [
            `${unclassifiedEntries.length} unclassified ledger ${unclassifiedEntries.length === 1 ? 'entry' : 'entries'} ` +
              `($${(unclassifiedTotalCents / 100).toFixed(2)}) in this period were excluded from GST labels. ` +
              `G1 and G11 assume all sales/purchases are 10% taxable; classify these entries ` +
              `(GST-free, input-taxed, or taxable) before lodging.`,
          ]
        : [];

    // 5a. Scan for no-TFN entries — these are withheld at 47% flat rate
    // Per TAA 1953 Schedule 1 s 12-140, no-TFN payees are withheld at top marginal + Medicare
    const noTfnSummary = await this.noTfnWithholdingService.scanPeriodForNoTfnEntries(
      organisationId,
      periodId,
    );

    // 5b. Apply GST apportionment for mixed-supply acquisitions (G11 adjustment)
    let g11CentsAdjusted = g11Cents;
    let gstApportionmentApplied = false;
    let gstApportionmentPercent = 100;
    if (
      overrides?.gstApportionmentPercent !== undefined &&
      overrides.gstApportionmentPercent < 100
    ) {
      const apportionmentResult = this.gstApportionmentService.calculateG11Adjustment(
        g11Cents,
        overrides.gstApportionmentPercent,
      );
      g11CentsAdjusted = apportionmentResult.adjustedG11Cents;
      gstApportionmentApplied = true;
      gstApportionmentPercent = overrides.gstApportionmentPercent;
    } else if (
      overrides?.gstApportionmentMethod === 'TURNOVER_BASED' &&
      overrides?.taxableSuppliesCents !== undefined &&
      overrides?.totalSuppliesCents !== undefined &&
      overrides.totalSuppliesCents > 0
    ) {
      // Turnover-based method: derive apportionment percent from supply ratio
      const gstComponent = Math.round(g11Cents / 11);
      const turnoverResult = this.gstApportionmentService.calculateTurnoverBased({
        totalGstCents: gstComponent,
        taxableSuppliesCents: overrides.taxableSuppliesCents,
        totalSuppliesCents: overrides.totalSuppliesCents,
      });
      gstApportionmentPercent = turnoverResult.apportionmentPercent;
      const adjustment = this.gstApportionmentService.calculateG11Adjustment(
        g11Cents,
        turnoverResult.apportionmentPercent,
      );
      g11CentsAdjusted = adjustment.adjustedG11Cents;
      gstApportionmentApplied = true;
    }

    // 6. Calculate PAYG Instalment fields (T labels) — Division 45
    // Uses InstalmentVariationService for ATO-approved variation handling
    const t1Cents = overrides?.t1InstalmentIncomeCents ?? 0;
    const t2BasisPts = overrides?.t2InstalmentRateBasisPts ?? 0;
    const gdpUpliftFactor = overrides?.gdpUpliftFactor ?? 1.0;
    const t7Cents = overrides?.t7VariedAmountCents ?? 0;
    const t8ReasonCode = overrides?.t8ReasonCode ?? overrides?.t8VariationReasonCode ?? '';

    const ledgerT9Cents = paygInstalmentEntries.reduce((sum, e) => sum + e.amountCents, 0);
    // NOTE (22 Nov 2026, ATO fix): the local name `t4Cents` is a legacy
    // misnomer. ATO T4 is the variation reason CODE, not an amount; the
    // calculated amount T1 x T2 is T11 under Option 2 (income x rate) and
    // is written at 5A in the summary. The DB column t4EstimatedTaxCents
    // keeps its name (no migration in this change) but stores the
    // calculated amount, i.e. T11. The reason code is t8ReasonCode.
    let t4Cents: number;
    let t9Cents: number;
    let t11Cents: number;

    if (t1Cents > 0 && t2BasisPts > 0) {
      // Use InstalmentVariationService for calculation with optional variation
      const instalmentResult = this.instalmentVariationService.calculateWithVariation(
        { t1InstalmentIncomeCents: t1Cents, t2RateBasisPoints: t2BasisPts, gdpUpliftFactor },
        t7Cents > 0
          ? { variedAmountCents: t7Cents, reasonCode: t8ReasonCode || 'OTHER' }
          : undefined,
      );
      t4Cents = instalmentResult.t4EstimatedTaxCents;
      t11Cents = t4Cents; // T11 = T1 x T2 (Option 2), written at 5A
      t9Cents = instalmentResult.t9PayableCents;
    } else {
      // Fallback: standard calculation
      t4Cents = Math.round((t1Cents * t2BasisPts) / 10000);
      t11Cents = t4Cents; // T11 = T1 x T2 (Option 2), written at 5A
      // T9 (amount payable, at 5A) = T7 (varied amount) if provided, else
      // the calculated amount (T11), else ledger entries
      t9Cents = t7Cents > 0 ? t7Cents : t4Cents > 0 ? t4Cents : ledgerT9Cents;
    }

    // 7. Calculate FBT fields (F labels)
    // FBT gross-up types: Type 1 = 2.0802 (GST-creditable benefits), Type 2 = 1.8868 (no GST credit)
    const FBT_GROSS_UP_TYPE_1 = 2.0802;
    const FBT_GROSS_UP_TYPE_2 = 1.8868;
    const fbtGrossUpType = overrides?.fbtGrossUpType ?? 1;
    const fbtGrossUpRate = fbtGrossUpType === 2 ? FBT_GROSS_UP_TYPE_2 : FBT_GROSS_UP_TYPE_1;
    const f1Cents = fbtInstalmentEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const f2Cents = overrides?.f2EstimatedTotalFBTCents ?? 0;
    const f3Cents = overrides?.f3VariedAmountCents ?? 0;
    const f4ReasonCode = overrides?.f4ReasonCode ?? '';
    // Effective FBT for Label 9: F3 (varied) overrides F1 (ATO-notified).
    // This is summary label 6A (FBT instalment OWED), written at 6A.
    const effectiveFbtCents = f3Cents > 0 ? f3Cents : f1Cents;
    const label6ASummaryCents = effectiveFbtCents;

    // 8. Legacy PAYG_CREDIT entries — NOT a summary credit.
    // ATO summary label 4 IS the W5 total withheld (an amount OWED in 8A);
    // the ATO summary 8B list is 1B + 1D + 1F + 5B + 6B + 7D and contains
    // no "Label 4 credit". No ATO label or authority for subtracting these
    // entries was found (see bas-golden.json, scenario 4). The amount is
    // still stored (label4PaygCreditCents) for audit, but it is NOT
    // subtracted from Label 9. Reintroduce it only with an ATO source.
    const paygCreditCents = paygCreditEntries.reduce(
      (sum, e) => sum + Math.abs(e.amountCents),
      0,
    );

    // 8a. Variation credits (5B, 6B — from manual overrides). These ARE in
    // the ATO summary 8B, but only where a variation was actually made
    // (see the bas-golden.json caveat on scenario 4's 5B/6B).
    // The legacy 5A/6A override fields are NOT credits: 5A is the PAYG
    // instalment owed (= t9Cents below) and 6A is the FBT instalment owed
    // (= effectiveFbtCents). The overrides are stored for audit only.
    const label5AOverrideCents = overrides?.label5AInstalmentCreditCents ?? 0;
    const label5BCents = overrides?.label5BVariationCreditCents ?? 0;
    const label6AOverrideCents = overrides?.label6ADeferredInstalmentCents ?? 0;
    const label6BCents = overrides?.label6BDeferredCreditCents ?? 0;
    // Summary 5A: PAYG income tax instalment OWED for the period
    // (from T7 varied, T11 calculated, or ledger entries — t9Cents).
    const label5ASummaryCents = t9Cents;

    // 9. Calculate Fuel Tax Credits (7C-7D)
    const label7CLitres = overrides?.label7CEligibleLitres ?? 0;
    const label7DCents = fuelTaxCreditEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 9a. Calculate Wine Equalisation Tax (1C)
    const label1CCents = wetPayableEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 9b. Luxury Car Tax — ATO labels 1E (payable) and 1F (refundable).
    // The DB columns keep their legacy names label7A/label7B (no migration
    // in this change); the field mapping below exposes them as 1E/1F.
    const label1ECents = lctPayableEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const label1FCents = lctRefundableEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 10. Label 9 — Total payable to ATO (ATO summary, NAT 4189-09.2025)
    //   8A = 1A + 1C + 1E + 4 (W5 total withheld) + 5A (instalment owed)
    //        + 6A (FBT instalment owed) + 7C (0 here — the repo's 7C column holds litres, not the ATO's 7C over-claim dollars)
    //   8B = 1B + 1D (0 — no WET-refundable entry type) + 1F
    //        + 5B + 6B + 7D
    //   9  = 8A - 8B (positive = payable, negative = refundable)
    // GST payable is 1A - 1B, so 9 = (1A - 1B) + W5 + 5A + 6A + 1C + 1E
    //   - 1F - 5B - 6B - 7D. Cross-checked against ATO instructions in
    //   bas-golden.json (scenarios 1, 2, 4) on 22 Nov 2026.
    const label8ACents =
      label1ACents +
      label1CCents +
      label1ECents +
      w5Cents +
      label5ASummaryCents +
      label6ASummaryCents;
    const label8BCents =
      label1BCents + label1FCents + label5BCents + label6BCents + label7DCents;
    const totalPayableCents = label8ACents - label8BCents;

    // 11. Calculate payment due date
    const paymentDueDate = calculateDueDate({
      periodType: period.periodType as 'QUARTERLY' | 'MONTHLY',
      periodEnd: period.endDate,
      obligationType: period.periodType === 'QUARTERLY' ? 'GST_QUARTERLY' : 'GST_MONTHLY',
    });

    // 12. Build field mapping with source entry IDs
    const fieldMapping: BASFieldMapping = {
      w1: {
        cents: w1Cents,
        sourceEntryIds: [...payrollGrossEntries, ...nonCashBenefitEntries].map((e) => e.id),
      },
      w2: { cents: w2Cents, sourceEntryIds: paygwWithheldEntries.map((e) => e.id) },
      w3: {
        cents: w3Cents,
        formula: 'ATO W3 — other amounts withheld; no ledger entry type exists, so 0',
        sourceEntryIds: [],
      },
      w4: {
        cents: w4Cents,
        formula: 'ATO W4 — amounts withheld where no ABN is quoted',
        sourceEntryIds: abnWithholdingEntries.map((e) => e.id),
      },
      w5: {
        cents: w5Cents,
        formula:
          'ATO W5 = W2 + W4 + W3 (+ voluntary withholding in total), copied to summary label 4',
        sourceEntryIds: [
          ...paygwWithheldEntries,
          ...abnWithholdingEntries,
          ...voluntaryWithholdingEntries,
        ].map((e) => e.id),
      },
      label1A: { cents: label1ACents, sourceEntryIds: gstCollectedEntries.map((e) => e.id) },
      // GST classification warnings — see 5c. G1/G11 assume 10% taxable;
      // unclassified entries are excluded from 1A/1B and may understate them.
      gstClassificationWarnings:
        gstClassificationWarnings.length > 0
          ? {
              message: gstClassificationWarnings[0],
              entryCount: unclassifiedEntries.length,
              totalCents: unclassifiedTotalCents,
              entryIds: unclassifiedEntries.map((e) => e.id),
            }
          : undefined,
      g4: { cents: g4Cents, formula: 'input-taxed sales' },
      g5: { cents: g5Cents, formula: 'G2 + G3 + G4' },
      g6: { cents: g6Cents, formula: 'G1 - G5' },
      g7: { cents: g7Cents, formula: 'adjustments' },
      g8: { cents: g8Cents, formula: 'G6 + G7' },
      g9: { cents: g9Cents, formula: 'export sales with GST' },
      label1B: { cents: label1BCents, sourceEntryIds: gstPaidEntries.map((e) => e.id) },
      g12: { cents: g12Cents, formula: 'G10 + G11' },
      g13: { cents: g13Cents, formula: 'input-taxed purchases' },
      g14: { cents: g14Cents, formula: 'purchases with no GST in price' },
      g15: { cents: g15Cents, formula: 'private use purchases' },
      g16: { cents: g16Cents, formula: 'G13 + G14 + G15' },
      g17: { cents: g17Cents, formula: 'G12 - G16' },
      g18: { cents: g18Cents, formula: 'purchase adjustments' },
      g19: { cents: g19Cents, formula: 'G17 + G18' },
      g20: { cents: g20Cents, formula: 'G19 / 11 (GST on purchases)' },
      t1: { cents: t1Cents, formula: 'instalment income (Div 45, manual override)' },
      t2: { cents: t2BasisPts, formula: 'instalment rate basis points (Div 45, manual override)' },
      t4: {
        cents: t4Cents,
        formula:
          'Calculated instalment T1 x T2 / 10000 — ATO label for this amount under Option 2 is T11; ATO T4 is the variation reason code (see t8)',
      },
      t7: { cents: t7Cents, formula: 'varied amount (Div 45 s 45-205 variation)' },
      t11: {
        cents: t11Cents,
        formula: 'T11 = T1 x T2 (Option 2 instalment amount, written at 5A)',
      },
      t9: {
        cents: t9Cents,
        formula:
          t7Cents > 0
            ? 'T7 (Div 45 varied instalment) — amount payable at 5A'
            : t4Cents > 0
              ? 'T11 (Div 45 calculated instalment) — amount payable at 5A'
              : 'ledger entries — amount payable at 5A',
        sourceEntryIds: paygInstalmentEntries.map((e) => e.id),
      },
      f1: { cents: f1Cents, sourceEntryIds: fbtInstalmentEntries.map((e) => e.id) },
      f2: { cents: f2Cents, formula: 'estimated total FBT (manual override)' },
      f3: { cents: f3Cents, formula: 'varied amount (manual override)' },
      fbtGrossUp: {
        type: fbtGrossUpType,
        rate: fbtGrossUpRate,
        formula: `Type ${fbtGrossUpType} gross-up (${fbtGrossUpRate}×)`,
      },
      label7D: { cents: label7DCents, sourceEntryIds: fuelTaxCreditEntries.map((e) => e.id) },
      label1C: { cents: label1CCents, sourceEntryIds: wetPayableEntries.map((e) => e.id) },
      // Luxury car tax — ATO labels 1E (payable) / 1F (refundable).
      // label7A/label7B below are deprecated aliases kept for existing readers.
      label1E: { cents: label1ECents, sourceEntryIds: lctPayableEntries.map((e) => e.id) },
      label1F: { cents: label1FCents, sourceEntryIds: lctRefundableEntries.map((e) => e.id) },
      label7A: {
        cents: label1ECents,
        formula: 'Deprecated alias — ATO label is 1E (luxury car tax payable)',
        sourceEntryIds: lctPayableEntries.map((e) => e.id),
      },
      label7B: {
        cents: label1FCents,
        formula: 'Deprecated alias — ATO label is 1F (luxury car tax refundable)',
        sourceEntryIds: lctRefundableEntries.map((e) => e.id),
      },
      // Summary label 4 = W5 total withheld (an amount OWED in 8A).
      label4: {
        cents: w5Cents,
        formula: 'Summary label 4 = W5 total amounts withheld',
        sourceEntryIds: [
          ...paygwWithheldEntries,
          ...abnWithholdingEntries,
          ...voluntaryWithholdingEntries,
        ].map((e) => e.id),
      },
      // Legacy PAYG_CREDIT entries — stored, NOT subtracted (no ATO summary label).
      paygCreditUnapplied: {
        cents: paygCreditCents,
        formula:
          'Legacy PAYG_CREDIT entries — no ATO summary label; NOT subtracted from Label 9',
        sourceEntryIds: paygCreditEntries.map((e) => e.id),
      },
      // Summary 5A (PAYG instalment owed) and 6A (FBT instalment owed).
      label5A: {
        cents: label5ASummaryCents,
        formula: 'Summary 5A = PAYG instalment owed (from T7/T11/ledger, i.e. T9)',
      },
      label6A: {
        cents: label6ASummaryCents,
        formula: 'Summary 6A = FBT instalment owed (F1, or F3 if varied)',
      },
      label8A: {
        cents: label8ACents,
        formula: '8A = 1A + 1C + 1E + 4 + 5A + 6A + 7C',
      },
      label8B: {
        cents: label8BCents,
        formula: '8B = 1B + 1D + 1F + 5B + 6B + 7D',
      },
      gstPayable: { cents: gstPayableCents, formula: '1A - 1B' },
      label9: {
        cents: totalPayableCents,
        formula: 'Label 9 = 8A - 8B',
      },
      // No-TFN withholding metadata (TAA 1953 s 12-140)
      noTfnSummary:
        noTfnSummary.entryCount > 0
          ? {
              entryCount: noTfnSummary.entryCount,
              totalGrossCents: noTfnSummary.totalGrossCents,
              totalWithheldCents: noTfnSummary.totalWithheldCents,
              rate: 0.47,
              entryIds: noTfnSummary.entryIds,
            }
          : undefined,
      // GST apportionment metadata (GSTR 2006/3)
      gstApportionment: gstApportionmentApplied
        ? {
            method: overrides?.gstApportionmentMethod ?? 'DIRECT_ATTRIBUTION',
            percent: gstApportionmentPercent,
            originalG11Cents: g11Cents,
            adjustedG11Cents: g11CentsAdjusted,
          }
        : undefined,
    } as unknown as BASFieldMapping;

    // 12a. Check for existing non-REJECTED BAS for this period
    const existingBas = await this.prisma.basReturn.findFirst({
      where: { organisationId, periodId, status: { not: 'REJECTED' } },
    });
    if (existingBas) {
      throw new Error(
        'A BAS return already exists for this period. Delete the existing draft first.',
      );
    }

    // 13. Create BasReturn record
    // The partial unique index bas_return_org_period_active catches race conditions
    // where two concurrent requests pass the application-level check above.
    let basReturn;
    try {
      basReturn = await this.prisma.basReturn.create({
        data: {
          organisationId,
          periodId,
          status: 'DRAFT',
          periodType: period.periodType,
          periodStart: period.startDate,
          periodEnd: period.endDate,

          // PAYGW — column names are legacy (no migration in this change):
          // w3 = ATO W3 (0 — no entry type exists), w4 = ATO W4 (no-ABN
          // withholding only), w5 = ATO W5 TOTAL withheld (summary label 4).
          w1TotalSalaryWagesCents: w1Cents,
          w2AmountWithheldCents: w2Cents,
          w3AbnWithholdingCents: w3Cents,
          w4TotalPAYGWCents: w4Cents,
          w5VoluntaryAgreementCents: w5Cents,

          // GST
          g1TotalSalesCents: g1Cents,
          g2ExportSalesCents: g2Cents,
          g3OtherGSTFreeCents: g3Cents,
          g4InputTaxedSalesCents: g4Cents,
          g5GSTFreeSubtotalCents: g5Cents,
          g6TotalSalesSubjectCents: g6Cents,
          g7AdjustmentsCents: g7Cents,
          g8TotalSalesAfterAdjCents: g8Cents,
          g9ExportWithGSTCents: g9Cents,
          g10CapitalPurchasesCents: g10Cents,
          g11NonCapitalPurchasesCents: g11Cents,
          g12TotalPurchasesCents: g12Cents,
          g13InputTaxedPurchasesCents: g13Cents,
          g14SubtotalPurchasesCents: g14Cents,
          g15PrivateUsePurchasesCents: g15Cents,
          g16SubtotalPurchases2Cents: g16Cents,
          g17TotalPurchasesSubjectCents: g17Cents,
          g18AdjustmentsPurchCents: g18Cents,
          g19TotalPurchasesAfterAdjCents: g19Cents,
          g20PurchasesGSTCents: g20Cents,
          label1AGSTOnSalesCents: label1ACents,
          label1BGSTPurchasesCents: label1BCents,

          // PAYG Instalment
          t1InstalmentIncomeCents: t1Cents,
          t2InstalmentRateBasisPts: t2BasisPts,
          t4EstimatedTaxCents: t4Cents,
          t7VariedAmountCents: t7Cents,
          t8ReasonCode: t8ReasonCode,
          t9InstalmentAmountCents: t9Cents,

          // FBT
          f1AtoInstalmentCents: f1Cents,
          f2EstimatedTotalFBTCents: f2Cents,
          f3VariedAmountCents: f3Cents,
          f4ReasonCode: f4ReasonCode,

          // Legacy PAYG_CREDIT entries — stored for audit only; NOT a
          // summary credit and NOT subtracted from Label 9 (see section 8).
          label4PaygCreditCents: paygCreditCents,

          // Credits — 5B/6B are the ATO variation credits (in 8B).
          // The 5A/6A override columns store legacy inputs only; they are
          // NOT subtracted from Label 9 (5A/6A are amounts owed).
          label5AInstalmentCreditCents: label5AOverrideCents,
          label5BVariationCreditCents: label5BCents,
          label6ADeferredInstalmentCents: label6AOverrideCents,
          label6BDeferredCreditCents: label6BCents,

          // Wine Equalisation Tax
          label1CNetWETPayableCents: label1CCents,

          // Fuel Tax Credits
          label7CEligibleLitres: label7CLitres,
          label7DFuelTaxCreditCents: label7DCents,

          // Luxury Car Tax — ATO 1E/1F; column names are legacy (see section 9b).
          label7ALCTPayableCents: label1ECents,
          label7BLCTRefundableCents: label1FCents,

          // Calculated
          gstPayableCents,
          totalPayableCents,
          fieldMapping: fieldMapping as unknown as import('@prisma/client').Prisma.InputJsonValue,
          reportingMode: isSimplerBas ? 'SIMPLER' : 'FULL',
          autoPayOnLodge,
          paymentDueDate,
        },
      });
    } catch (err: any) {
      // P2002 = unique constraint violation (partial index on org+period)
      if (err?.code === 'P2002') {
        throw new Error('A BAS return already exists for this period');
      }
      throw err;
    }

    // 14. Audit trail
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'BasReturn',
      entityId: basReturn.id,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        periodId,
        status: 'DRAFT',
        totalPayableCents,
        autoPayOnLodge,
        label4PaygCreditCents: paygCreditCents,
        nonCashBenefitCents: nonCashGrossCents,
      },
    });

    // 15. Division 16 — Auto-create PAYGW Obligation with correct due date
    // This ensures payer obligations are tracked as soon as the BAS is prepared,
    // rather than requiring manual obligation creation.
    await this.createPaygwObligation(
      organisationId,
      periodId,
      period.periodType as 'QUARTERLY' | 'MONTHLY',
      period.endDate,
      w5Cents, // total withheld (ATO W5 / summary label 4), not W4
      actorUserId,
      requestId,
    );

    return basReturn;
  }

  /**
   * Refuse to lodge a BAS whose period still has UNCLASSIFIED ledger
   * entries. G1/G11 assume 10% taxable and exclude unclassified
   * entries, so the figures may be understated. The user must classify
   * the entries (GST-free, input-taxed, or taxable) and re-prepare the
   * BAS before lodging. There is deliberately no bypass flag: a BAS
   * lodged on unclassified figures is a wrong BAS.
   */
  private async assertPeriodClassified(
    tx: PrismaClient,
    organisationId: string,
    periodId: string,
  ): Promise<void> {
    const rows = await tx.ledgerEntry.findMany({
      where: { organisationId, periodId, entryType: 'UNCLASSIFIED' },
      // entryType is selected explicitly so the in-code filter below
      // works in production too (a select without it would drop it).
      select: { id: true, amountCents: true, entryType: true },
    });
    // Filter in code as well as in the query: the DB applies the where
    // clause in production, but the in-code filter keeps this correct
    // (and testable) even if the query layer returns unfiltered rows.
    const unclassified = rows.filter((e) => (e as { entryType?: string }).entryType === 'UNCLASSIFIED');
    if (unclassified.length > 0) {
      throw new Error(
        `Cannot lodge: ${unclassified.length} unclassified ledger ${unclassified.length === 1 ? 'entry' : 'entries'} ` +
          `in this period. Classify them (GST-free, input-taxed, or taxable) before lodging — ` +
          `G1/G11 assume 10% taxable and would understate the BAS.`,
      );
    }
  }

  /**
   * Lodge a BAS return and optionally auto-pay.
   *
   * When autoPayOnLodge is true (or was set at prepare time):
   * 1. Creates BAS_PAYMENT entries on designated PAYGW and GST tax accounts
   * 2. Each payment entry has a negative amount (withdrawal from tax account)
   * 3. Links payment entry IDs to the BasReturn for traceability
   * 4. Updates status to PAID
   *
   * When autoPayOnLodge is false:
   * 1. Updates status to LODGED only
   * 2. Payment can be triggered later
   */
  async lodgeAndPay(
    organisationId: string,
    basReturnId: string,
    actorUserId: string,
    autoPayOverride?: boolean,
    requestId?: string,
  ) {
    let shouldAutoPayResult = false;

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Atomic status transition — only succeeds if status is DRAFT
      const lodgedAt = new Date();
      const updated = await tx.basReturn.updateMany({
        where: { id: basReturnId, organisationId, status: 'DRAFT' },
        data: {
          status: 'LODGED',
          lodgedAt,
          lodgedByUserId: actorUserId,
        },
      });

      if (updated.count === 0) {
        // Distinguish "not found" from "wrong status"
        const existing = await tx.basReturn.findFirst({
          where: { id: basReturnId, organisationId },
          select: { status: true },
        });
        if (!existing) {
          throw new Error('BAS return not found');
        }
        throw new Error('Only DRAFT BAS returns can be lodged');
      }

      // Fetch full record for downstream use
      const basReturn = await tx.basReturn.findFirst({
        where: { id: basReturnId, organisationId },
      });
      if (!basReturn) throw new Error('BAS return not found');

      // 2a. Refuse to lodge while the period has unclassified entries
      // (G1/G11 would understate the BAS). See assertPeriodClassified.
      await this.assertPeriodClassified(tx, organisationId, basReturn.periodId);

      const shouldAutoPay = autoPayOverride ?? basReturn.autoPayOnLodge;
      shouldAutoPayResult = shouldAutoPay;

      // 3. Audit the lodgment
      const auditService = new AuditLogService(tx as unknown as PrismaClient);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'BasReturn',
        entityId: basReturnId,
        action: 'UPDATE',
        actorUserId,
        requestId,
        changes: { status: { old: 'DRAFT', new: 'LODGED' } },
        metadata: {
          totalPayableCents: basReturn.totalPayableCents,
          autoPayOnLodge: shouldAutoPay,
        },
      });

      // 4. Auto-pay if selected — but never for a refund-owed or nil BAS
      // (Label 9 ≤ 0). createPaymentEntries only creates entries for
      // positive amounts, so auto-paying one would mark it PAID with no
      // payment entries. A refund-owed BAS stays LODGED until the ATO
      // refunds it (PR5, blind-spot review).
      if (shouldAutoPay && basReturn.totalPayableCents > 0) {
        const paymentEntryIds = await this.createPaymentEntries(
          tx as unknown as PrismaClient,
          organisationId,
          basReturn,
          actorUserId,
          requestId,
        );

        // 5. Update to PAID with payment entry IDs
        const updated = await tx.basReturn.update({
          where: { id: basReturnId },
          data: {
            status: 'PAID',
            paidAt: new Date(),
            paymentEntryIds: paymentEntryIds,
          },
        });

        // 6. Audit the payment
        await auditService.emitAuditEvent({
          organisationId,
          entityType: 'BasReturn',
          entityId: basReturnId,
          action: 'UPDATE',
          actorUserId,
          requestId,
          changes: { status: { old: 'LODGED', new: 'PAID' } },
          metadata: {
            paymentEntryIds,
            paygwPaymentCents: basReturn.w5VoluntaryAgreementCents, // W5 total withheld (column name is legacy)
            gstPaymentCents: basReturn.gstPayableCents,
          },
        });

        return updated;
      }

      // Refund-owed / nil BAS with auto-pay on: lodged only, refund pending.
      if (shouldAutoPay && basReturn.totalPayableCents <= 0) {
        await auditService.emitAuditEvent({
          organisationId,
          entityType: 'BasReturn',
          entityId: basReturnId,
          action: 'UPDATE',
          actorUserId,
          requestId,
          metadata: {
            totalPayableCents: basReturn.totalPayableCents,
            autoPayOnLodge: shouldAutoPay,
            refundPending: true,
            note: 'Refund owed (Label 9 <= 0): BAS lodged, no payment entries created, status stays LODGED pending ATO refund.',
          },
        });
      }

      // Return lodged-only result
      return tx.basReturn.findFirst({
        where: { id: basReturnId, organisationId },
      });
    });

    // After transaction commits, emit domain event for outbound payment
    if (result && shouldAutoPayResult && result.totalPayableCents > 0) {
      const { domainEvents } = await import('../events/typedEventEmitter.js');
      domainEvents.emit('BAS_LODGED', {
        basReturnId,
        organisationId,
        totalPayableCents: result.totalPayableCents,
        paymentDueDate: result.paymentDueDate,
        periodId: result.periodId,
        periodType: result.periodType,
        autoPayOnLodge: true,
        actorUserId,
        requestId,
      });
    }

    return result;
  }

  /**
   * Create BAS_PAYMENT ledger entries on designated tax accounts.
   *
   * For each tax type with a non-zero amount:
   * - Finds the designated tax account (PAYGW, GST, PAYGI, FBT)
   * - Creates a negative BAS_PAYMENT entry (withdrawal)
   * - Returns the IDs of created entries
   */
  private async createPaymentEntries(
    tx:
      | PrismaClient
      | Omit<
          PrismaClient,
          '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
        >,
    organisationId: string,
    basReturn: {
      id: string;
      periodId: string;
      w2AmountWithheldCents: number;
      w3AbnWithholdingCents: number;
      w4TotalPAYGWCents: number;
      w5VoluntaryAgreementCents: number; // ATO W5 TOTAL withheld (column name is legacy)
      gstPayableCents: number;
      t9InstalmentAmountCents: number;
      f1AtoInstalmentCents: number;
      f3VariedAmountCents: number;
      label7DFuelTaxCreditCents: number;
      label1CNetWETPayableCents: number;
      label7ALCTPayableCents: number;
      label7BLCTRefundableCents: number;
      totalPayableCents: number;
    },
    actorUserId: string,
    requestId?: string,
  ): Promise<string[]> {
    const taxAccounts = await tx.account.findMany({
      where: { organisationId, isDesignatedTaxAccount: true },
    });

    // Held-money guard (PR5): every BAS payment below is routed through
    // the same validation the generic ledger path uses, instead of
    // writing ledger entries directly. BAS_PAYMENT is an allowed
    // withdrawal type, so this passes today — it closes the direct-create
    // bypass so future validation rules apply here too.
    const allocationService = new AllocationService(tx as unknown as PrismaClient);

    const paymentEntryIds: string[] = [];
    const basRef = `BAS-${basReturn.id.substring(0, 8)}`;

    // PAYGW payment — total withheld (ATO W5, summary label 4).
    // NOTE: the idempotency key changes with this fix (it previously used
    // the mislabelled W4 value). No live payments exist yet (prototype).
    if (basReturn.w5VoluntaryAgreementCents > 0) {
      const paygwAccount = taxAccounts.find((a) => a.code.includes('PAYGW'));
      if (paygwAccount) {
        const idempotencyKey = sha256(
          `bas_payment_paygw_${basReturn.id}_${basReturn.w5VoluntaryAgreementCents}`,
        );

        // Held-money guard: validate this withdrawal before creating it.
        const paygwWithdrawalCheck = await allocationService.validateTaxAccountWithdrawal(
          organisationId,
          paygwAccount.id,
          -basReturn.w5VoluntaryAgreementCents,
          'BAS_PAYMENT',
        );
        if (!paygwWithdrawalCheck.allowed) {
          throw new Error(paygwWithdrawalCheck.reason ?? 'Tax account withdrawal not allowed');
        }

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: paygwAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.w5VoluntaryAgreementCents,
            description: `BAS payment - PAYGW total withheld W5 / summary label 4 (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: 'W5 / 4',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);

        const auditService = new AuditLogService(tx as unknown as PrismaClient);
        await auditService.emitAuditEvent({
          organisationId,
          entityType: 'LedgerEntry',
          entityId: entry.id,
          action: 'CREATE',
          actorUserId,
          requestId,
          metadata: {
            entryType: 'BAS_PAYMENT',
            basReturnId: basReturn.id,
            basField: 'W5 / 4',
            amountCents: -basReturn.w5VoluntaryAgreementCents,
            accountCode: paygwAccount.code,
          },
        });
      }
    }

    // GST payment
    if (basReturn.gstPayableCents > 0) {
      const gstAccount = taxAccounts.find((a) => a.code.includes('GST'));
      if (gstAccount) {
        const idempotencyKey = sha256(
          `bas_payment_gst_${basReturn.id}_${basReturn.gstPayableCents}`,
        );

        // Held-money guard: validate this withdrawal before creating it.
        const gstWithdrawalCheck = await allocationService.validateTaxAccountWithdrawal(
          organisationId,
          gstAccount.id,
          -basReturn.gstPayableCents,
          'BAS_PAYMENT',
        );
        if (!gstWithdrawalCheck.allowed) {
          throw new Error(gstWithdrawalCheck.reason ?? 'Tax account withdrawal not allowed');
        }

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: gstAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.gstPayableCents,
            description: `BAS payment - GST 1A-1B (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '1A-1B',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);

        const auditService = new AuditLogService(tx as unknown as PrismaClient);
        await auditService.emitAuditEvent({
          organisationId,
          entityType: 'LedgerEntry',
          entityId: entry.id,
          action: 'CREATE',
          actorUserId,
          requestId,
          metadata: {
            entryType: 'BAS_PAYMENT',
            basReturnId: basReturn.id,
            basField: '1A-1B',
            amountCents: -basReturn.gstPayableCents,
            accountCode: gstAccount.code,
          },
        });
      }
    }

    // PAYG Instalment payment (T9)
    if (basReturn.t9InstalmentAmountCents > 0) {
      const paygiAccount = taxAccounts.find((a) => a.code.includes('PAYGI'));
      if (paygiAccount) {
        const idempotencyKey = sha256(
          `bas_payment_paygi_${basReturn.id}_${basReturn.t9InstalmentAmountCents}`,
        );

        // Held-money guard: validate this withdrawal before creating it.
        const paygiWithdrawalCheck = await allocationService.validateTaxAccountWithdrawal(
          organisationId,
          paygiAccount.id,
          -basReturn.t9InstalmentAmountCents,
          'BAS_PAYMENT',
        );
        if (!paygiWithdrawalCheck.allowed) {
          throw new Error(paygiWithdrawalCheck.reason ?? 'Tax account withdrawal not allowed');
        }

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: paygiAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.t9InstalmentAmountCents,
            description: `BAS payment - PAYG Instalment T9 (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: 'T9',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
      }
    }

    // FBT Instalment payment — the amount OWED at summary 6A, i.e. F3 if
    // varied, else F1. (Previously this paid F1 even when F3 varied lower.)
    const effectiveFbtCents =
      basReturn.f3VariedAmountCents > 0
        ? basReturn.f3VariedAmountCents
        : basReturn.f1AtoInstalmentCents;
    if (effectiveFbtCents > 0) {
      const fbtAccount = taxAccounts.find((a) => a.code.includes('FBT'));
      if (fbtAccount) {
        const idempotencyKey = sha256(
          `bas_payment_fbt_${basReturn.id}_${effectiveFbtCents}`,
        );

        // Held-money guard: validate this withdrawal before creating it.
        const fbtWithdrawalCheck = await allocationService.validateTaxAccountWithdrawal(
          organisationId,
          fbtAccount.id,
          -effectiveFbtCents,
          'BAS_PAYMENT',
        );
        if (!fbtWithdrawalCheck.allowed) {
          throw new Error(fbtWithdrawalCheck.reason ?? 'Tax account withdrawal not allowed');
        }

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: fbtAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -effectiveFbtCents,
            description: `BAS payment - FBT instalment 6A (F1, or F3 if varied) (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '6A',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
      }
    }

    // Fuel Tax Credit (7D) — this is a credit, creates a positive entry
    if (basReturn.label7DFuelTaxCreditCents > 0) {
      const fuelAccount = taxAccounts.find((a) => a.code.includes('FUEL'));
      if (fuelAccount) {
        const idempotencyKey = sha256(
          `bas_payment_fuel_${basReturn.id}_${basReturn.label7DFuelTaxCreditCents}`,
        );

        // Held-money guard: validate this withdrawal before creating it.
        const fuelWithdrawalCheck = await allocationService.validateTaxAccountWithdrawal(
          organisationId,
          fuelAccount.id,
          basReturn.label7DFuelTaxCreditCents,
          'BAS_PAYMENT',
        );
        if (!fuelWithdrawalCheck.allowed) {
          throw new Error(fuelWithdrawalCheck.reason ?? 'Tax account withdrawal not allowed');
        }

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: fuelAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: basReturn.label7DFuelTaxCreditCents, // Positive — credit
            description: `BAS credit - Fuel Tax Credit 7D (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '7D',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
      }
    }

    // WET payment (1C) — Wine Equalisation Tax
    if (basReturn.label1CNetWETPayableCents > 0) {
      const wetAccount = taxAccounts.find((a) => a.code.includes('WET') || a.name.includes('Wine'));
      if (wetAccount) {
        const idempotencyKey = sha256(
          `bas_payment_wet_${basReturn.id}_${basReturn.label1CNetWETPayableCents}`,
        );

        // Held-money guard: validate this withdrawal before creating it.
        const wetWithdrawalCheck = await allocationService.validateTaxAccountWithdrawal(
          organisationId,
          wetAccount.id,
          -basReturn.label1CNetWETPayableCents,
          'BAS_PAYMENT',
        );
        if (!wetWithdrawalCheck.allowed) {
          throw new Error(wetWithdrawalCheck.reason ?? 'Tax account withdrawal not allowed');
        }

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: wetAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.label1CNetWETPayableCents,
            description: `BAS payment - WET 1C (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '1C',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
      }
    }

    // LCT payment (1E payable minus 1F refundable) — Luxury Car Tax
    const lctNetPayable = basReturn.label7ALCTPayableCents - basReturn.label7BLCTRefundableCents;
    if (lctNetPayable > 0) {
      const lctAccount = taxAccounts.find(
        (a) => a.code.includes('LCT') || a.name.includes('Luxury'),
      );
      if (lctAccount) {
        const idempotencyKey = sha256(`bas_payment_lct_${basReturn.id}_${lctNetPayable}`);

        // Held-money guard: validate this withdrawal before creating it.
        const lctWithdrawalCheck = await allocationService.validateTaxAccountWithdrawal(
          organisationId,
          lctAccount.id,
          -lctNetPayable,
          'BAS_PAYMENT',
        );
        if (!lctWithdrawalCheck.allowed) {
          throw new Error(lctWithdrawalCheck.reason ?? 'Tax account withdrawal not allowed');
        }

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: lctAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -lctNetPayable,
            description: `BAS payment - LCT 1E-1F (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '1E-1F',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
      }
    }

    return paymentEntryIds;
  }

  /**
   * Get a single BAS return by ID
   */
  async getBasReturn(organisationId: string, basReturnId: string) {
    const basReturn = await this.prisma.basReturn.findFirst({
      where: { id: basReturnId, organisationId },
    });

    if (!basReturn) {
      throw new Error('BAS return not found');
    }

    return basReturn;
  }

  /**
   * Confirm ATO lodgment by recording the ATO reference number.
   * Called after the user has manually lodged the BAS via the ATO
   * Business Portal and received a reference number.
   */
  async confirmAtoLodgment(
    organisationId: string,
    basReturnId: string,
    atoReferenceNumber: string,
    actorUserId: string,
    requestId?: string,
  ) {
    // Uses atomic CAS (compare-and-swap) to prevent double-payment race condition.
    // Two concurrent calls both attempting LODGED→PAID will only have one succeed
    // at the updateMany level; the other will see count=0 and handle accordingly.
    return this.prisma.$transaction(async (tx) => {
      // Step 0: Refuse to mark PAID while the period has unclassified
      // entries (G1/G11 would understate the BAS). The ATO lodgment has
      // already happened by this point, so the record stays LODGED —
      // which is accurate (lodged, not paid) — until the entries are
      // classified and confirmation is retried.
      const pending = await tx.basReturn.findFirst({
        where: { id: basReturnId, organisationId },
        select: { periodId: true, totalPayableCents: true },
      });
      if (pending) {
        await this.assertPeriodClassified(tx, organisationId, pending.periodId);
      }

      // Refund-owed / nil BAS (Label 9 ≤ 0): the ATO lodgment is
      // confirmed, but the BAS must NOT be marked PAID — no payment was
      // (or will be) made. Record the ATO reference and leave the status
      // LODGED. (PR5, blind-spot review.)
      if (pending && pending.totalPayableCents <= 0) {
        const updated = await tx.basReturn.update({
          where: { id: basReturnId },
          data: { atoReferenceNumber },
        });
        await this.auditService.emitAuditEvent({
          organisationId,
          entityType: 'BasReturn',
          entityId: basReturnId,
          action: 'UPDATE',
          actorUserId,
          requestId,
          changes: { atoReferenceNumber: { old: null, new: atoReferenceNumber } },
          metadata: {
            action: 'CONFIRM_ATO_LODGMENT_REFUND_PENDING',
            totalPayableCents: pending.totalPayableCents,
          },
        });
        return updated;
      }

      // Step 1: Atomic CAS — only one concurrent caller can transition LODGED→PAID
      const cas = await tx.basReturn.updateMany({
        where: { id: basReturnId, organisationId, status: 'LODGED', atoReferenceNumber: null },
        data: { status: 'PAID', paidAt: new Date(), atoReferenceNumber },
      });

      if (cas.count === 1) {
        // Won the race — now create payment entries
        const basReturn = await tx.basReturn.findFirst({
          where: { id: basReturnId, organisationId },
        });
        if (!basReturn) throw new Error('BAS return not found');

        const paymentEntryIds = await this.createPaymentEntries(
          tx,
          organisationId,
          basReturn,
          actorUserId,
          requestId,
        );

        const updated = await tx.basReturn.update({
          where: { id: basReturnId },
          data: { paymentEntryIds },
        });

        // Audit payment creation
        await this.auditService.emitAuditEvent({
          organisationId,
          entityType: 'BasReturn',
          entityId: basReturnId,
          action: 'UPDATE',
          actorUserId,
          requestId,
          changes: {
            status: { old: 'LODGED', new: 'PAID' },
            atoReferenceNumber: { old: null, new: atoReferenceNumber },
          },
          metadata: {
            action: 'CONFIRM_ATO_LODGMENT_WITH_PAYMENT',
            paymentEntryIds,
            paygwPaymentCents: basReturn.w5VoluntaryAgreementCents, // W5 total withheld (column name is legacy)
            gstPaymentCents: basReturn.gstPayableCents,
          },
        });

        return updated;
      }

      // CAS failed (count=0) — determine why
      const existing = await tx.basReturn.findFirst({
        where: { id: basReturnId, organisationId },
        select: { status: true, atoReferenceNumber: true },
      });

      if (!existing) {
        throw new Error('BAS return not found');
      }

      if (existing.atoReferenceNumber) {
        throw new Error('ATO reference number has already been recorded');
      }

      // If already PAID (e.g. via auto-pay), just record the ATO reference
      if (existing.status === 'PAID') {
        const updated = await tx.basReturn.update({
          where: { id: basReturnId },
          data: { atoReferenceNumber },
        });

        await this.auditService.emitAuditEvent({
          organisationId,
          entityType: 'BasReturn',
          entityId: basReturnId,
          action: 'UPDATE',
          actorUserId,
          requestId,
          changes: { atoReferenceNumber: { old: null, new: atoReferenceNumber } },
          metadata: { action: 'CONFIRM_ATO_LODGMENT' },
        });

        return updated;
      }

      throw new Error('Only LODGED or PAID BAS returns can have ATO lodgment confirmed');
    });
  }

  /**
   * Update manual adjustment fields on a DRAFT BAS return.
   *
   * Recalculates all derived GST fields (G5, G6, G8, G12, G14-G19, G20)
   * and Label 9 from the new override values combined with existing
   * auto-calculated fields.
   */
  async updateBasAdjustments(
    organisationId: string,
    basReturnId: string,
    overrides: BasOverrides,
    actorUserId: string,
    requestId?: string,
  ) {
    const basReturn = await this.prisma.basReturn.findFirst({
      where: { id: basReturnId, organisationId },
    });

    if (!basReturn) {
      throw new Error('BAS return not found');
    }

    if (basReturn.status !== 'DRAFT') {
      throw new Error('Only DRAFT BAS returns can be adjusted');
    }

    // Recalculate GST-derived fields from base + overrides
    const g1 = basReturn.g1TotalSalesCents;
    const g2 = overrides.g2ExportSalesCents ?? basReturn.g2ExportSalesCents;
    const g3 = overrides.g3OtherGSTFreeCents ?? basReturn.g3OtherGSTFreeCents;
    const g4 = overrides.g4InputTaxedSalesCents ?? basReturn.g4InputTaxedSalesCents;
    const g5 = g2 + g3 + g4;
    const g6 = g1 - g5;
    const g7 = overrides.g7AdjustmentsCents ?? basReturn.g7AdjustmentsCents;
    const g8 = g6 + g7;
    const g9 = overrides.g9ExportWithGSTCents ?? basReturn.g9ExportWithGSTCents;

    const g10 = overrides.g10CapitalPurchasesCents ?? basReturn.g10CapitalPurchasesCents;
    const g11 = basReturn.g11NonCapitalPurchasesCents;
    const g12 = g10 + g11;
    const g13 = overrides.g13InputTaxedPurchasesCents ?? basReturn.g13InputTaxedPurchasesCents;
    const g14 = overrides.g14PurchasesNoGSTCents ?? basReturn.g14SubtotalPurchasesCents;
    const g15 = overrides.g15PrivateUsePurchasesCents ?? basReturn.g15PrivateUsePurchasesCents;
    const g16 = g13 + g14 + g15;
    const g17 = g12 - g16;
    const g18 = overrides.g18AdjustmentsPurchCents ?? basReturn.g18AdjustmentsPurchCents;
    const g19 = g17 + g18;
    const g20 = Math.round(g19 / 11);

    // Recalculate 1B from G20 — G20 IS the GST on purchases after manual adjustments
    const newLabel1B = g20;
    // Recalculate GST payable from 1A (sales GST, unchanged) minus new 1B
    const newGstPayable = basReturn.label1AGSTOnSalesCents - newLabel1B;

    // PAYG Instalment recalculation
    const t1 = overrides.t1InstalmentIncomeCents ?? basReturn.t1InstalmentIncomeCents;
    const t2 = overrides.t2InstalmentRateBasisPts ?? basReturn.t2InstalmentRateBasisPts;
    const t4 = Math.round((t1 * t2) / 10000);
    const t7 = overrides.t7VariedAmountCents ?? basReturn.t7VariedAmountCents;
    const t8 = overrides.t8ReasonCode ?? basReturn.t8ReasonCode ?? '';
    // T9 = T7 (varied) if provided, else T4 (calculated), else existing T9
    const t9 = t7 > 0 ? t7 : t4 > 0 ? t4 : basReturn.t9InstalmentAmountCents;

    // FBT Instalment recalculation
    const f2 = overrides.f2EstimatedTotalFBTCents ?? basReturn.f2EstimatedTotalFBTCents;
    const f3 = overrides.f3VariedAmountCents ?? basReturn.f3VariedAmountCents;
    const f4 = overrides.f4ReasonCode ?? basReturn.f4ReasonCode ?? '';
    // Effective FBT: F3 (varied) overrides F1 (ATO-notified)
    const effectiveFbt = f3 > 0 ? f3 : basReturn.f1AtoInstalmentCents;

    // Credit fields — 5B/6B are the ATO variation credits (in 8B).
    // The 5A/6A override values are legacy inputs, stored only.
    const label5A =
      overrides.label5AInstalmentCreditCents ?? basReturn.label5AInstalmentCreditCents;
    const label5B = overrides.label5BVariationCreditCents ?? basReturn.label5BVariationCreditCents;
    const label6A =
      overrides.label6ADeferredInstalmentCents ?? basReturn.label6ADeferredInstalmentCents;
    const label6B = overrides.label6BDeferredCreditCents ?? basReturn.label6BDeferredCreditCents;
    const label7C = overrides.label7CEligibleLitres ?? basReturn.label7CEligibleLitres;

    // Recalculate Label 9 using the ATO summary (see prepareBas section 10):
    // 9 = 8A - 8B. The stored w5 column holds the W5 TOTAL withheld
    // (summary label 4); label7A/label7B columns hold LCT 1E/1F.
    // Legacy PAYG_CREDIT (label4) and the 5A/6A overrides are NOT
    // subtracted — 5A/6A are amounts owed (t9 / effectiveFbt above).
    // label5A/label6A are still read and stored below for audit.
    const totalPayableCents =
      newGstPayable +
      basReturn.w5VoluntaryAgreementCents +
      t9 +
      effectiveFbt +
      basReturn.label1CNetWETPayableCents +
      basReturn.label7ALCTPayableCents -
      basReturn.label7BLCTRefundableCents -
      label5B -
      label6B -
      basReturn.label7DFuelTaxCreditCents;

    const updated = await this.prisma.basReturn.update({
      where: { id: basReturnId },
      data: {
        g2ExportSalesCents: g2,
        g3OtherGSTFreeCents: g3,
        g4InputTaxedSalesCents: g4,
        g5GSTFreeSubtotalCents: g5,
        g6TotalSalesSubjectCents: g6,
        g7AdjustmentsCents: g7,
        g8TotalSalesAfterAdjCents: g8,
        g9ExportWithGSTCents: g9,
        g10CapitalPurchasesCents: g10,
        g12TotalPurchasesCents: g12,
        g13InputTaxedPurchasesCents: g13,
        g14SubtotalPurchasesCents: g14,
        g15PrivateUsePurchasesCents: g15,
        g16SubtotalPurchases2Cents: g16,
        g17TotalPurchasesSubjectCents: g17,
        g18AdjustmentsPurchCents: g18,
        g19TotalPurchasesAfterAdjCents: g19,
        g20PurchasesGSTCents: g20,
        label1BGSTPurchasesCents: newLabel1B,
        gstPayableCents: newGstPayable,
        // PAYG Instalment
        t1InstalmentIncomeCents: t1,
        t2InstalmentRateBasisPts: t2,
        t4EstimatedTaxCents: t4,
        t7VariedAmountCents: t7,
        t8ReasonCode: t8,
        t9InstalmentAmountCents: t9,
        // FBT Instalment
        f2EstimatedTotalFBTCents: f2,
        f3VariedAmountCents: f3,
        f4ReasonCode: f4,
        // Credits
        label5AInstalmentCreditCents: label5A,
        label5BVariationCreditCents: label5B,
        label6ADeferredInstalmentCents: label6A,
        label6BDeferredCreditCents: label6B,
        label7CEligibleLitres: label7C,
        totalPayableCents,
      },
    });

    // Audit the adjustment
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'BasReturn',
      entityId: basReturnId,
      action: 'UPDATE',
      actorUserId,
      requestId,
      metadata: {
        action: 'MANUAL_ADJUSTMENT',
        overrides,
        newTotalPayableCents: totalPayableCents,
      },
    });

    return updated;
  }

  /**
   * List BAS returns, optionally filtered by period
   */
  async listBasReturns(organisationId: string, periodId?: string) {
    const where: { organisationId: string; periodId?: string } = { organisationId };
    if (periodId) {
      where.periodId = periodId;
    }

    return this.prisma.basReturn.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Reject a BAS return (e.g. ATO rejection or internal correction needed).
   * Only LODGED or PAID returns can be rejected.
   */
  async rejectBas(
    organisationId: string,
    basReturnId: string,
    reason: string,
    actorUserId: string,
    requestId?: string,
  ) {
    const basReturn = await this.prisma.basReturn.findFirst({
      where: { id: basReturnId, organisationId },
    });
    if (!basReturn) throw new Error('BAS return not found');
    this.validateBasStatus(basReturn.status);
    if (basReturn.status !== 'LODGED' && basReturn.status !== 'PAID') {
      throw new Error('Only LODGED or PAID BAS returns can be rejected');
    }
    const updated = await this.prisma.basReturn.update({
      where: { id: basReturnId },
      data: { status: 'REJECTED' },
    });
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'BasReturn',
      entityId: basReturnId,
      action: 'UPDATE',
      actorUserId,
      requestId,
      changes: { status: { old: basReturn.status, new: 'REJECTED' } },
      metadata: { reason },
    });
    return updated;
  }
}
