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
 * 3. On lodgment, transmits the BAS via the SBR submission queue and,
 *    only on an ATO (or, in simulation, simulator) acceptance, flips
 *    the return to LODGED — see lodgeAndPay and
 *    docs/engineering/LODGEMENT_PROOF_PATH.md. A LODGED status with no
 *    lodgementSource is a pre-proof-path local flip, not evidence of
 *    an ATO lodgement.
 * 4. Optionally creates BAS_PAYMENT entries on designated tax accounts
 *    (internal ledger bookkeeping; real money movement stays fenced
 *    downstream by SIMULATION_MODE in the outbound-payment path)
 * 5. Maintains full audit trail throughout, including every failed
 *    lodgement attempt
 *
 * Supports the full ATO BAS label set:
 * - PAYGW: W1-W5 (Division 14 non-cash benefits included in W1)
 * - GST: G1-G20, 1A, 1B
 * - PAYG Instalment: T1-T4, T7-T9, T11, 5A (correct ATO mapping —
 *   T3 new varied rate, T4 reason code, T7 ATO amount, T8 estimated
 *   tax, T9 varied amount, T11 = T1 x (T2 or T3), 5A payable)
 * - FBT: F1-F4
 * - PAYG Credits: Label 4 (Division 18)
 * - Credits: 5A, 5B, 6A, 6B
 * - Fuel Tax Credits: 7C, 7D
 * - Label 9: Total payable (includes Label 4 credit offset)
 *
 * Division support:
 * - Division 14: Non-cash benefits grossed-up taxable value in W1
 * - Division 16: Payer obligation auto-creation with ATO due dates
 * - Division 18: PAYG credits (Label 4) reducing net payable
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { sha256, calculateDueDate } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';
// PayToService import removed — outbound payments now handled via BAS_LODGED domain event
import type { BASFieldMapping } from '@clearcompliance/shared';
import { InstalmentVariationService } from './instalmentVariationService.js';
import { NoTfnWithholdingService } from './noTfnWithholdingService.js';
import { GstApportionmentService } from './gstApportionmentService.js';
import { SbrSubmissionService } from './sbrSubmissionService.js';
import type { LodgementTransmitter } from './sbrSubmissionService.js';
// createLogger available for future logging needs

/**
 * Manual override fields for BAS labels that require user input.
 *
 * These cover GST classification fields (G2-G4, G7, G9, G13, G15, G18),
 * PAYG instalment (T1, T2, T3, T4, T7, T8, T9, T11, 5A), FBT instalment (F2, F3, F4),
 * instalment/deferred credits (5A, 5B, 6A, 6B), and fuel tax (7C).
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
  label5AInstalmentCreditCents?: number;
  label5BVariationCreditCents?: number;
  label6ADeferredInstalmentCents?: number;
  label6BDeferredCreditCents?: number;
  label7CEligibleLitres?: number;
  // PAYG Instalment (T labels) — correct ATO mapping:
  // T3 new varied rate, T4 reason code, T7 ATO instalment amount
  // (Option 1), T8 estimated tax for the year, T9 varied amount.
  t1InstalmentIncomeCents?: number;
  t2InstalmentRateBasisPts?: number;
  t3VariedRateBasisPts?: number;
  t4ReasonCode?: string;
  t7AtoAmountCents?: number;
  t8EstimatedTaxCents?: number;
  t9VariedAmountCents?: number;
  // FBT Instalment (F labels)
  f2EstimatedTotalFBTCents?: number;
  f3VariedAmountCents?: number;
  f4ReasonCode?: string;
  /** FBT gross-up type: 1 = Type 1 (2.0802, GST-creditable), 2 = Type 2 (1.8868, no GST credit) */
  fbtGrossUpType?: 1 | 2;
  // PAYG Instalment Variation (Division 45)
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
  private sbrSubmissionService: LodgementTransmitter;

  constructor(
    private prisma: PrismaClient,
    opts?: { sbrSubmissionService?: LodgementTransmitter },
  ) {
    this.auditService = new AuditLogService(prisma);
    this.instalmentVariationService = new InstalmentVariationService();
    this.noTfnWithholdingService = new NoTfnWithholdingService(prisma);
    this.gstApportionmentService = new GstApportionmentService();
    // The SBR transmitter is injectable so tests can substitute a fake;
    // in production it is the real SbrSubmissionService, which is
    // simulation-fenced: with SIMULATION_MODE on (the default) it can
    // only ever return a simulated acceptance, never a real lodgement.
    this.sbrSubmissionService =
      opts?.sbrSubmissionService ?? new SbrSubmissionService(prisma);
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
   * @returns The created or existing Obligation, or null if W4 is zero
   */
  private async createPaygwObligation(
    organisationId: string,
    periodId: string,
    periodType: 'QUARTERLY' | 'MONTHLY',
    periodEnd: Date,
    w4Cents: number,
    actorUserId: string,
    requestId?: string,
  ) {
    // No obligation needed if there's no PAYGW withheld
    if (w4Cents <= 0) return null;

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
        amountCents: w4Cents,
        dueDate,
      },
      create: {
        organisationId,
        periodId,
        obligationType,
        dueDate,
        amountCents: w4Cents,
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
        amountCents: w4Cents,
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
   * Division 18: PAYG credit entries populate Label 4 and reduce Label 9.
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
    const w3Cents = abnWithholdingEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const w4Cents = w2Cents + w3Cents; // W4 = W2 + W3
    const w5Cents = voluntaryWithholdingEntries.reduce((sum, e) => sum + e.amountCents, 0);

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
    // Uses InstalmentVariationService for ATO-approved variation handling.
    // Correct ATO mapping: T3 new varied rate, T4 reason code, T7 ATO
    // instalment amount (Option 1), T8 estimated tax for the year,
    // T9 varied amount, T11 = T1 x (T2 or T3), 5A = payable.
    const t1Cents = overrides?.t1InstalmentIncomeCents ?? 0;
    const t2BasisPts = overrides?.t2InstalmentRateBasisPts ?? 0;
    const gdpUpliftFactor = overrides?.gdpUpliftFactor ?? 1.0;
    const t3BasisPts = overrides?.t3VariedRateBasisPts ?? 0;
    const t4ReasonCode = overrides?.t4ReasonCode ?? '';
    const t7AtoCents = overrides?.t7AtoAmountCents ?? 0;
    const t8EstimatedCents = overrides?.t8EstimatedTaxCents ?? 0;
    const t9VariedCents = overrides?.t9VariedAmountCents ?? 0;

    const ledgerPaygiCents = paygInstalmentEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // Variation, if any: a rate variation (T3) or an amount variation (T9).
    const variation =
      t3BasisPts > 0
        ? { kind: 'rate' as const, t3VariedRateBasisPoints: t3BasisPts, reasonCode: t4ReasonCode || 'OTHER' }
        : t9VariedCents > 0
          ? {
              kind: 'amount' as const,
              t9VariedAmountCents: t9VariedCents,
              t8EstimatedTaxCents: t8EstimatedCents,
              reasonCode: t4ReasonCode || 'OTHER',
            }
          : undefined;

    const instalmentResult = this.instalmentVariationService.calculateWithVariation(
      {
        t1InstalmentIncomeCents: t1Cents,
        t2RateBasisPoints: t2BasisPts,
        gdpUpliftFactor,
        t7AtoAmountCents: t7AtoCents,
      },
      variation,
    );
    const t11Cents = instalmentResult.t11CalculatedCents;
    // 5A (PAYG instalment payable): the computed amount, or ledger
    // entries when no computed/ATO amount exists.
    const payable5ACents =
      instalmentResult.payable5ACents > 0 ? instalmentResult.payable5ACents : ledgerPaygiCents;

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
    // Effective FBT for Label 9: F3 (varied) overrides F1 (ATO-notified)
    const effectiveFbtCents = f3Cents > 0 ? f3Cents : f1Cents;

    // 8. Division 18 — PAYG Credits (Label 4)
    // PAYG_CREDIT ledger entries represent credits entitlement under Division 18.
    // These reduce the net amount payable on the BAS.
    const label4Cents = paygCreditEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);

    // 8a. Calculate credit fields (5A-5B, 6A-6B — from manual overrides)
    const label5ACents = overrides?.label5AInstalmentCreditCents ?? 0;
    const label5BCents = overrides?.label5BVariationCreditCents ?? 0;
    const label6ACents = overrides?.label6ADeferredInstalmentCents ?? 0;
    const label6BCents = overrides?.label6BDeferredCreditCents ?? 0;

    // 9. Calculate Fuel Tax Credits (7C-7D)
    const label7CLitres = overrides?.label7CEligibleLitres ?? 0;
    const label7DCents = fuelTaxCreditEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 9a. Calculate Wine Equalisation Tax (1C)
    const label1CCents = wetPayableEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 9b. Calculate Luxury Car Tax (7A payable, 7B refundable)
    const label7ACents = lctPayableEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const label7BCents = lctRefundableEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 10. Label 9 — Total payable to ATO
    // Division 18: Label 4 (PAYG credits) reduces the total payable amount
    const totalPayableCents =
      gstPayableCents +
      w4Cents +
      w5Cents +
      payable5ACents +
      effectiveFbtCents +
      label1CCents +
      label7ACents -
      label4Cents -
      label5ACents -
      label5BCents -
      label6ACents -
      label6BCents -
      label7BCents -
      label7DCents;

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
      w3: { cents: w3Cents, sourceEntryIds: abnWithholdingEntries.map((e) => e.id) },
      w4: {
        cents: w4Cents,
        sourceEntryIds: [...paygwWithheldEntries, ...abnWithholdingEntries].map((e) => e.id),
      },
      w5: { cents: w5Cents, sourceEntryIds: voluntaryWithholdingEntries.map((e) => e.id) },
      label1A: { cents: label1ACents, sourceEntryIds: gstCollectedEntries.map((e) => e.id) },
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
      t3: { cents: t3BasisPts, formula: 'new varied rate (Div 45 s 45-205, manual override)' },
      t4: {
        cents: 0,
        code: t4ReasonCode,
        formula: 'reason code for variation (Div 45, manual override)',
      },
      t7: { cents: t7AtoCents, formula: 'ATO instalment amount, Option 1 (manual override)' },
      t8: { cents: t8EstimatedCents, formula: 'estimated tax for the year (Div 45, manual override)' },
      t9: {
        cents: t9VariedCents,
        formula: 'varied amount, Option 1 (Div 45 s 45-205, manual override)',
      },
      t11: {
        cents: t11Cents,
        formula: 'T1 x (T2, or T3 when the rate is varied) / 10000 (Div 45 rate method)',
        sourceEntryIds: paygInstalmentEntries.map((e) => e.id),
      },
      label5A: {
        cents: payable5ACents,
        formula:
          t9VariedCents > 0
            ? '5A = T9 (varied amount, Option 1)'
            : t7AtoCents > 0 && t11Cents === 0
              ? '5A = T7 (ATO amount, Option 1)'
              : t11Cents > 0
                ? '5A = T11 (rate method, Option 2)'
                : 'ledger entries',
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
      label7A: { cents: label7ACents, sourceEntryIds: lctPayableEntries.map((e) => e.id) },
      label7B: { cents: label7BCents, sourceEntryIds: lctRefundableEntries.map((e) => e.id) },
      // Division 18 — PAYG Credits (Label 4)
      label4: { cents: label4Cents, sourceEntryIds: paygCreditEntries.map((e) => e.id) },
      gstPayable: { cents: gstPayableCents, formula: '1A - 1B' },
      label9: {
        cents: totalPayableCents,
        formula:
          'gstPayable + W4 + W5 + 5A + effectiveFBT + 1C + 7A - Label4 - label5AInstalmentCredit - 5B - 6A - 6B - 7B - 7D',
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

          // PAYGW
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

          // PAYG Instalment (correct ATO mapping: T3 varied rate,
          // T4 reason code, T7 ATO amount, T8 estimated tax, T9 varied
          // amount, T11 rate-method payable, 5A payable)
          t1InstalmentIncomeCents: t1Cents,
          t2InstalmentRateBasisPts: t2BasisPts,
          t3VariedRateBasisPts: t3BasisPts,
          t4ReasonCode: t4ReasonCode,
          t7AtoAmountCents: t7AtoCents,
          t8EstimatedTaxCents: t8EstimatedCents,
          t9VariedAmountCents: t9VariedCents,
          t11CalculatedCents: t11Cents,
          label5APayableCents: payable5ACents,

          // FBT
          f1AtoInstalmentCents: f1Cents,
          f2EstimatedTotalFBTCents: f2Cents,
          f3VariedAmountCents: f3Cents,
          f4ReasonCode: f4ReasonCode,

          // PAYG Credits — Label 4 (Division 18)
          label4PaygCreditCents: label4Cents,

          // Credits
          label5AInstalmentCreditCents: label5ACents,
          label5BVariationCreditCents: label5BCents,
          label6ADeferredInstalmentCents: label6ACents,
          label6BDeferredCreditCents: label6BCents,

          // Wine Equalisation Tax
          label1CNetWETPayableCents: label1CCents,

          // Fuel Tax Credits
          label7CEligibleLitres: label7CLitres,
          label7DFuelTaxCreditCents: label7DCents,

          // Luxury Car Tax
          label7ALCTPayableCents: label7ACents,
          label7BLCTRefundableCents: label7BCents,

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
        label4PaygCreditCents: label4Cents,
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
      w4Cents,
      actorUserId,
      requestId,
    );

    return basReturn;
  }

  /**
   * Lodge a BAS return and optionally auto-pay.
   *
   * LODGED now means the return was accepted through the SBR submission
   * path — by the ATO, or, while SIMULATION_MODE is on, by the sandbox
   * simulator. The two cases are told apart on the record itself
   * (lodgementSimulated / lodgementSubmissionId / lodgementSource) and
   * on the SbrSubmission row (simulated flag, payload hash, transmitted
   * XML). A LODGED row with lodgementSource NULL was flipped by the old
   * local-only path and is NOT evidence of an ATO lodgement. See
   * docs/engineering/LODGEMENT_PROOF_PATH.md.
   *
   * Steps:
   * 1. The return must be DRAFT. Anything else is refused before any
   *    transmission is attempted.
   * 2. The BAS payload is transmitted via the SBR submission queue
   *    (build -> queue idempotently -> process). In simulation mode the
   *    simulator accepts it. In live mode the transmission rejects until
   *    DSP production onboarding is complete — and the BAS stays DRAFT,
   *    with the failed attempt on the audit trail. No local-only LODGED
   *    flip, no payment entries, no BAS_LODGED event.
   * 3. Only on an ACCEPTED transmission does the status flip to LODGED,
   *    atomically (CAS on DRAFT), carrying the lodgement proof. A retry
   *    after a crash replays the accepted submission instead of
   *    transmitting twice; a concurrent lodge that loses the CAS returns
   *    the lodged record when it is the same submission.
   * 4. Auto-pay (ledger BAS_PAYMENT entries + PAID) happens only after
   *    the LODGED flip, exactly as before.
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

    // 1. Refuse anything that is not a DRAFT before transmitting.
    const preCheck = await this.prisma.basReturn.findFirst({
      where: { id: basReturnId, organisationId },
    });
    if (!preCheck) {
      throw new Error('BAS return not found');
    }
    if (preCheck.status !== 'DRAFT') {
      throw new Error('Only DRAFT BAS returns can be lodged');
    }

    // 2. Transmit via SBR. A failure leaves the BAS DRAFT: no local-only
    // LODGED flip, no payment entries, no BAS_LODGED event.
    const transmission = await this.sbrSubmissionService.transmitBasLodgement(
      organisationId,
      basReturnId,
      actorUserId,
      requestId,
    );
    if (transmission.status !== 'ACCEPTED') {
      const detail = transmission.errors?.join('; ') ?? transmission.status;
      await this.auditService.emitAuditEvent({
        organisationId,
        entityType: 'BasReturn',
        entityId: basReturnId,
        action: 'UPDATE',
        actorUserId,
        requestId,
        metadata: {
          lodgementAttempt: 'FAILED',
          lodgementSubmissionId: transmission.submissionId,
          lodgementStatus: transmission.status,
          lodgementError: detail,
        },
      });
      throw new Error(
        `BAS lodgement was not transmitted to the ATO (submission ${transmission.submissionId}: ` +
          `${transmission.status} — ${detail}). The BAS return is still DRAFT; ` +
          `inspect the SBR submission before retrying.`,
      );
    }

    // 3. Atomic DRAFT -> LODGED flip carrying the lodgement proof.
    const result = await this.prisma.$transaction(async (tx) => {
      const lodgedAt = new Date();
      const updated = await tx.basReturn.updateMany({
        where: { id: basReturnId, organisationId, status: 'DRAFT' },
        data: {
          status: 'LODGED',
          lodgedAt,
          lodgedByUserId: actorUserId,
          // A real ATO reference only. A simulated acceptance leaves this
          // null — the simulated receipt lives on the SbrSubmission row.
          ...(transmission.referenceNumber
            ? { atoReferenceNumber: transmission.referenceNumber }
            : {}),
          lodgementSimulated: transmission.simulated,
          lodgementSubmissionId: transmission.submissionId,
          lodgementSource: 'SBR',
        },
      });

      if (updated.count === 0) {
        // Lost a race: another caller lodged it first, or it moved out of
        // DRAFT (e.g. rejected) while we were transmitting. If it is now
        // LODGED/PAID against this same submission, the lodgement
        // succeeded — return the current record instead of erroring, and
        // do NOT create payment entries here (the winning caller owns
        // the auto-pay step; a replay must never double-pay).
        const current = await tx.basReturn.findFirst({
          where: { id: basReturnId, organisationId },
        });
        if (!current) {
          throw new Error('BAS return not found');
        }
        if (
          (current.status === 'LODGED' || current.status === 'PAID') &&
          (current as { lodgementSubmissionId?: string }).lodgementSubmissionId ===
            transmission.submissionId
        ) {
          return current;
        }
        throw new Error('Only DRAFT BAS returns can be lodged');
      }

      // Fetch full record for downstream use
      const basReturn = await tx.basReturn.findFirst({
        where: { id: basReturnId, organisationId },
      });
      if (!basReturn) throw new Error('BAS return not found');

      const shouldAutoPay = autoPayOverride ?? basReturn.autoPayOnLodge;
      shouldAutoPayResult = shouldAutoPay;

      // Audit the lodgment, with the proof attached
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
          lodgementSubmissionId: transmission.submissionId,
          lodgementSimulated: transmission.simulated,
          lodgementSource: 'SBR',
          ...(transmission.receiptId ? { atoReceiptId: transmission.receiptId } : {}),
        },
      });

      // 4. Auto-pay if selected
      if (shouldAutoPay) {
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
            paygwPaymentCents: basReturn.w4TotalPAYGWCents,
            gstPaymentCents: basReturn.gstPayableCents,
          },
        });

        return updated;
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
   * Record a manual lodgement via the ATO Business Portal (or tax agent).
   *
   * DRAFT -> LODGED with the ATO reference number the user received from
   * the portal. This is the ONLY path that sets LODGED without an SBR
   * submission: the portal is the lodgement channel, and the reference
   * number is the proof. lodgementSource is 'MANUAL_PORTAL' and
   * lodgementSubmissionId stays null, so a manual lodgement can never be
   * confused with an SBR transmission. Use confirmAtoLodgment afterwards
   * to record payment.
   *
   * A simulated reference (SIMULATED-SBR-*) is refused: it is not an ATO
   * reference and must never be stored as one.
   */
  async recordManualLodgement(
    organisationId: string,
    basReturnId: string,
    atoReferenceNumber: string,
    actorUserId: string,
    requestId?: string,
  ) {
    const reference = atoReferenceNumber?.trim() ?? '';
    if (!reference) {
      throw new Error('ATO reference number is required to record a manual lodgement');
    }
    if (reference.startsWith('SIMULATED-')) {
      throw new Error(
        'A simulated reference number (SIMULATED-SBR-*) is not an ATO reference and cannot be recorded as a manual lodgement',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const lodgedAt = new Date();
      const updated = await tx.basReturn.updateMany({
        where: { id: basReturnId, organisationId, status: 'DRAFT' },
        data: {
          status: 'LODGED',
          lodgedAt,
          lodgedByUserId: actorUserId,
          atoReferenceNumber: reference,
          lodgementSimulated: false,
          lodgementSubmissionId: null,
          lodgementSource: 'MANUAL_PORTAL',
        },
      });

      if (updated.count === 0) {
        const existing = await tx.basReturn.findFirst({
          where: { id: basReturnId, organisationId },
          select: { status: true },
        });
        if (!existing) {
          throw new Error('BAS return not found');
        }
        throw new Error('Only DRAFT BAS returns can be recorded as manually lodged');
      }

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
          lodgementSource: 'MANUAL_PORTAL',
          lodgementSimulated: false,
          atoReferenceNumber: reference,
        },
      });

      return tx.basReturn.findFirst({
        where: { id: basReturnId, organisationId },
      });
    });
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
      gstPayableCents: number;
      label5APayableCents: number;
      f1AtoInstalmentCents: number;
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

    const paymentEntryIds: string[] = [];
    const basRef = `BAS-${basReturn.id.substring(0, 8)}`;

    // PAYGW payment (W4 = W2 + W3)
    if (basReturn.w4TotalPAYGWCents > 0) {
      const paygwAccount = taxAccounts.find((a) => a.code.includes('PAYGW'));
      if (paygwAccount) {
        const idempotencyKey = sha256(
          `bas_payment_paygw_${basReturn.id}_${basReturn.w4TotalPAYGWCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: paygwAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.w4TotalPAYGWCents,
            description: `BAS payment - PAYGW W4 (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: 'W4',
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
            basField: 'W4',
            amountCents: -basReturn.w4TotalPAYGWCents,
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

    // PAYG Instalment payment (5A — the payable, not T9)
    if (basReturn.label5APayableCents > 0) {
      const paygiAccount = taxAccounts.find((a) => a.code.includes('PAYGI'));
      if (paygiAccount) {
        const idempotencyKey = sha256(
          `bas_payment_paygi_${basReturn.id}_${basReturn.label5APayableCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: paygiAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.label5APayableCents,
            description: `BAS payment - PAYG Instalment 5A (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '5A',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
      }
    }

    // FBT Instalment payment (F1)
    if (basReturn.f1AtoInstalmentCents > 0) {
      const fbtAccount = taxAccounts.find((a) => a.code.includes('FBT'));
      if (fbtAccount) {
        const idempotencyKey = sha256(
          `bas_payment_fbt_${basReturn.id}_${basReturn.f1AtoInstalmentCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: fbtAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.f1AtoInstalmentCents,
            description: `BAS payment - FBT Instalment F1 (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: 'F1',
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

    // LCT payment (7A payable minus 7B refundable) — Luxury Car Tax
    const lctNetPayable = basReturn.label7ALCTPayableCents - basReturn.label7BLCTRefundableCents;
    if (lctNetPayable > 0) {
      const lctAccount = taxAccounts.find(
        (a) => a.code.includes('LCT') || a.name.includes('Luxury'),
      );
      if (lctAccount) {
        const idempotencyKey = sha256(`bas_payment_lct_${basReturn.id}_${lctNetPayable}`);

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: lctAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -lctNetPayable,
            description: `BAS payment - LCT 7A-7B (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '7A-7B',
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
   *
   * This is the payment step after a LODGED return, not a lodgement
   * path: a DRAFT return cannot reach here. Use recordManualLodgement
   * to move a DRAFT return to LODGED from a portal lodgement.
   *
   * A simulated reference (SIMULATED-SBR-*) is refused: the simulator's
   * receipt is not an ATO reference and must never be stored as one.
   */
  async confirmAtoLodgment(
    organisationId: string,
    basReturnId: string,
    atoReferenceNumber: string,
    actorUserId: string,
    requestId?: string,
  ) {
    if (atoReferenceNumber?.trim().startsWith('SIMULATED-')) {
      throw new Error(
        'A simulated reference number (SIMULATED-SBR-*) is not an ATO reference and cannot be recorded as an ATO lodgment',
      );
    }
    // Uses atomic CAS (compare-and-swap) to prevent double-payment race condition.
    // Two concurrent calls both attempting LODGED→PAID will only have one succeed
    // at the updateMany level; the other will see count=0 and handle accordingly.
    return this.prisma.$transaction(async (tx) => {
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
            paygwPaymentCents: basReturn.w4TotalPAYGWCents,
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

    // PAYG Instalment recalculation (correct ATO mapping: T3 varied
    // rate, T4 reason code, T7 ATO amount, T8 estimated tax, T9 varied
    // amount, T11 = T1 x (T2 or T3), 5A payable)
    const t1 = overrides.t1InstalmentIncomeCents ?? basReturn.t1InstalmentIncomeCents;
    const t2 = overrides.t2InstalmentRateBasisPts ?? basReturn.t2InstalmentRateBasisPts;
    const t3 = overrides.t3VariedRateBasisPts ?? basReturn.t3VariedRateBasisPts;
    const t4ReasonCode = overrides.t4ReasonCode ?? basReturn.t4ReasonCode ?? '';
    const t7 = overrides.t7AtoAmountCents ?? basReturn.t7AtoAmountCents;
    const t8 = overrides.t8EstimatedTaxCents ?? basReturn.t8EstimatedTaxCents;
    const t9 = overrides.t9VariedAmountCents ?? basReturn.t9VariedAmountCents;
    const variation =
      t3 > 0
        ? { kind: 'rate' as const, t3VariedRateBasisPoints: t3, reasonCode: t4ReasonCode || 'OTHER' }
        : t9 > 0
          ? {
              kind: 'amount' as const,
              t9VariedAmountCents: t9,
              t8EstimatedTaxCents: t8,
              reasonCode: t4ReasonCode || 'OTHER',
            }
          : undefined;
    const instalmentResult = this.instalmentVariationService.calculateWithVariation(
      { t1InstalmentIncomeCents: t1, t2RateBasisPoints: t2, gdpUpliftFactor: 1.0, t7AtoAmountCents: t7 },
      variation,
    );
    const t11 = instalmentResult.t11CalculatedCents;
    // 5A: computed payable, else the existing stored payable.
    const payable5A =
      instalmentResult.payable5ACents > 0
        ? instalmentResult.payable5ACents
        : basReturn.label5APayableCents;

    // FBT Instalment recalculation
    const f2 = overrides.f2EstimatedTotalFBTCents ?? basReturn.f2EstimatedTotalFBTCents;
    const f3 = overrides.f3VariedAmountCents ?? basReturn.f3VariedAmountCents;
    const f4 = overrides.f4ReasonCode ?? basReturn.f4ReasonCode ?? '';
    // Effective FBT: F3 (varied) overrides F1 (ATO-notified)
    const effectiveFbt = f3 > 0 ? f3 : basReturn.f1AtoInstalmentCents;

    // Credit fields
    const label5A =
      overrides.label5AInstalmentCreditCents ?? basReturn.label5AInstalmentCreditCents;
    const label5B = overrides.label5BVariationCreditCents ?? basReturn.label5BVariationCreditCents;
    const label6A =
      overrides.label6ADeferredInstalmentCents ?? basReturn.label6ADeferredInstalmentCents;
    const label6B = overrides.label6BDeferredCreditCents ?? basReturn.label6BDeferredCreditCents;
    const label7C = overrides.label7CEligibleLitres ?? basReturn.label7CEligibleLitres;

    // Recalculate Label 9 using updated GST payable, 5A, effective FBT, and Label 4 credits
    // Division 18: label4PaygCreditCents reduces the net payable amount
    const label4 = (basReturn as any).label4PaygCreditCents ?? 0;
    const totalPayableCents =
      newGstPayable +
      basReturn.w4TotalPAYGWCents +
      basReturn.w5VoluntaryAgreementCents +
      payable5A +
      effectiveFbt +
      basReturn.label1CNetWETPayableCents +
      basReturn.label7ALCTPayableCents -
      label4 -
      label5A -
      label5B -
      label6A -
      label6B -
      basReturn.label7BLCTRefundableCents -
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
        // PAYG Instalment (correct ATO mapping)
        t1InstalmentIncomeCents: t1,
        t2InstalmentRateBasisPts: t2,
        t3VariedRateBasisPts: t3,
        t4ReasonCode,
        t7AtoAmountCents: t7,
        t8EstimatedTaxCents: t8,
        t9VariedAmountCents: t9,
        t11CalculatedCents: t11,
        label5APayableCents: payable5A,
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
