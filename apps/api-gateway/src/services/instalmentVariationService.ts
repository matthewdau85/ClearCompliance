// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PAYG Division 45 Instalment Variation Service
 *
 * Handles PAYG instalment calculations and ATO-approved variations
 * under ITAA 1997 Division 45.
 *
 * The instalment system allows taxpayers to prepay their expected income
 * tax liability in quarterly instalments. Division 45 permits variations
 * when the standard instalment amount would be unreasonable.
 *
 * BAS Labels — CORRECT ATO mapping (ATO "PAYG instalments — how to
 * complete your activity statement", ato.gov.au; ATO NAT 2517):
 * - T1:  instalment income for the quarter
 * - T2:  instalment rate (basis points, 0-10000; ATO-notified, or the
 *         last varied rate)
 * - T3:  NEW varied rate (rate variation only)
 * - T4:  REASON CODE for the variation (NOT a calculated amount)
 * - T7:  ATO instalment amount (Option 1, pre-printed on the activity
 *         statement; NOT the varied amount)
 * - T8:  ESTIMATED TAX for the year (amount variation only; NOT the
 *         reason code)
 * - T9:  VARIED amount (Option 1 variation; NOT the payable)
 * - T11: instalment payable under the rate method = T1 x (T2, or T3
 *         when the rate is varied)
 * - 5A:  PAYG income tax instalment payable — the amount actually owed:
 *         T11 under the rate method (Option 2), or T9 if the amount was
 *         varied, else T7, under the amount method (Option 1).
 *
 * Previous versions of this file (and of BasService / SBR payloads)
 * mis-labelled these: T4 was treated as the calculated amount (that is
 * T11), T7 as the varied amount (that is T9), T8 as the reason code
 * (that is T4), and T9 as the payable (that is 5A), and T3 did not
 * exist at all. This rewrite fixes the mapping end-to-end. There is no
 * backward-compatible alias layer: the old field names encoded the
 * wrong labels, and keeping them would recreate the same bug.
 *
 * @module @clearcompliance/api-gateway
 */

/**
 * ATO-approved reason codes for PAYG instalment variation.
 *
 * Per ATO NAT 2517, taxpayers must provide a reason when varying
 * their PAYG instalment from the ATO-notified amount.
 */
export const VARIATION_REASON_CODES = [
  'EXPECTED_LOWER_INCOME',
  'BUSINESS_DOWNTURN',
  'SEASONAL_VARIATION',
  'OTHER',
] as const;

export type VariationReasonCode = (typeof VARIATION_REASON_CODES)[number];

/** Parameters for calculating the standard instalment amount */
export interface CalculateInstalmentParams {
  /** T1: Instalment income for the quarter (cents) */
  t1InstalmentIncomeCents: number;
  /** T2: ATO-notified instalment rate (basis points, 0-10000) */
  t2RateBasisPoints: number;
  /** GDP uplift factor from plugin (e.g. 1.04 for 4% uplift) */
  gdpUpliftFactor: number;
  /**
   * T7: ATO instalment amount (Option 1, pre-printed on the activity
   * statement). 0 when the taxpayer is on the rate method (Option 2)
   * or no ATO amount was notified.
   */
  t7AtoAmountCents?: number;
}

/** Rate variation: vary the rate itself (T3), with a reason code (T4) */
export interface RateVariation {
  kind: 'rate';
  /** T3: new varied rate (basis points, 0-10000) */
  t3VariedRateBasisPoints: number;
  /** T4: reason code for the variation */
  reasonCode: string;
}

/** Amount variation: vary the amount (T9), with estimated tax (T8) and a reason code (T4) */
export interface AmountVariation {
  kind: 'amount';
  /** T9: varied instalment amount (cents) */
  t9VariedAmountCents: number;
  /** T8: estimated tax for the year (cents) */
  t8EstimatedTaxCents: number;
  /** T4: reason code for the variation */
  reasonCode: string;
}

export type InstalmentVariation = RateVariation | AmountVariation;

/** Full instalment calculation result with every T label and 5A */
export interface InstalmentCalculationResult {
  /** T1: Instalment income (cents) */
  t1InstalmentIncomeCents: number;
  /** T2: Instalment rate (basis points) */
  t2RateBasisPoints: number;
  /** T3: New varied rate (basis points, 0 if the rate was not varied) */
  t3VariedRateBasisPoints: number;
  /** T4: Reason code for the variation ('' if no variation) */
  t4ReasonCode: string;
  /** T7: ATO instalment amount (Option 1, cents, 0 if none) */
  t7AtoAmountCents: number;
  /** T8: Estimated tax for the year (cents, 0 unless the amount was varied) */
  t8EstimatedTaxCents: number;
  /** T9: Varied amount (cents, 0 if the amount was not varied) */
  t9VariedAmountCents: number;
  /** T11: Instalment payable under the rate method = T1 x (T2 or T3) */
  t11CalculatedCents: number;
  /** 5A: PAYG income tax instalment payable (cents) */
  payable5ACents: number;
  /** Whether GDP uplift was applied to the rate */
  gdpUpliftApplied: boolean;
  /** The GDP uplift factor used */
  gdpUpliftFactor: number;
  /** Whether a variation was applied */
  isVaried: boolean;
  /** What was varied, if anything */
  variationKind: 'none' | 'rate' | 'amount';
}

export class InstalmentVariationService {
  /**
   * Calculate the instalment payable under the rate method (T11).
   *
   * Per ITAA 1997 s 45-112:
   *   T11 = T1 (instalment income) x effective rate / 10000,
   * where the effective rate is T2, or T3 when the rate has been varied.
   *
   * The GDP uplift factor adjusts the base rate for economic growth,
   * but when a taxpayer uses the rate method, the ATO-notified rate
   * already incorporates any GDP adjustment. The gdpUpliftFactor
   * parameter is available for the amount method where the base
   * instalment income may need to be uplifted.
   *
   * @returns T11 payable amount in cents
   */
  calculateInstalmentAmount(params: CalculateInstalmentParams): number {
    const { t1InstalmentIncomeCents, t2RateBasisPoints } = params;

    if (t1InstalmentIncomeCents < 0) {
      throw new Error('Instalment income (T1) cannot be negative');
    }
    if (t2RateBasisPoints < 0 || t2RateBasisPoints > 10000) {
      throw new Error('Instalment rate (T2) must be between 0 and 10000 basis points');
    }

    // T11 = T1 x T2 / 10000 (rate method)
    return Math.round((t1InstalmentIncomeCents * t2RateBasisPoints) / 10000);
  }

  /**
   * Calculate the rate-method amount (T11) for a given income and rate.
   * The rate is T2, or T3 when the rate has been varied.
   */
  calculateRateMethodAmount(t1InstalmentIncomeCents: number, rateBasisPoints: number): number {
    return this.calculateInstalmentAmount({
      t1InstalmentIncomeCents,
      t2RateBasisPoints: rateBasisPoints,
      gdpUpliftFactor: 1.0,
    });
  }

  /**
   * Apply a rate variation (T3 + T4).
   *
   * Per ITAA 1997 s 45-205, a taxpayer may vary their instalment rate
   * if they reasonably believe the standard amount would result in
   * overpayment. The varied rate replaces T2 for the T11 calculation:
   *   T11 = T1 x T3 / 10000.
   *
   * @returns The T3 rate and T4 reason code to record
   */
  applyRateVariation(variation: RateVariation): { t3VariedRateBasisPoints: number; t4ReasonCode: string } {
    if (variation.t3VariedRateBasisPoints < 0 || variation.t3VariedRateBasisPoints > 10000) {
      throw new Error('Varied rate (T3) must be between 0 and 10000 basis points');
    }
    return {
      t3VariedRateBasisPoints: variation.t3VariedRateBasisPoints,
      t4ReasonCode: variation.reasonCode,
    };
  }

  /**
   * Apply an amount variation (T9 + T8 + T4).
   *
   * Per ITAA 1997 s 45-205, a taxpayer on the amount method (Option 1)
   * may vary the ATO instalment amount (T7) to a varied amount (T9),
   * and must supply the estimated tax for the year (T8) and a reason
   * code (T4). The payable (5A) is then T9.
   *
   * @returns The T9 amount, T8 estimated tax, and T4 reason code to record
   */
  applyAmountVariation(variation: AmountVariation): {
    t9VariedAmountCents: number;
    t8EstimatedTaxCents: number;
    t4ReasonCode: string;
  } {
    if (variation.t9VariedAmountCents < 0) {
      throw new Error('Varied amount (T9) cannot be negative');
    }
    if (variation.t8EstimatedTaxCents < 0) {
      throw new Error('Estimated tax for the year (T8) cannot be negative');
    }
    return {
      t9VariedAmountCents: variation.t9VariedAmountCents,
      t8EstimatedTaxCents: variation.t8EstimatedTaxCents,
      t4ReasonCode: variation.reasonCode,
    };
  }

  /**
   * Validate a variation reason code against ATO-approved codes.
   *
   * @returns true if the reason code is valid
   */
  validateVariationReason(reasonCode: string): boolean {
    return (VARIATION_REASON_CODES as readonly string[]).includes(reasonCode);
  }

  /**
   * Calculate a full PAYG instalment with optional variation.
   *
   * Combines the standard calculation with optional variation application
   * to produce a complete result with every T label and 5A.
   *
   * Payable (5A) selection:
   * - Rate variation: 5A = T11 = T1 x T3 / 10000.
   * - Amount variation: 5A = T9 (the varied amount).
   * - No variation, rate method (T1 and T2 present): 5A = T11 = T1 x T2 / 10000.
   * - No variation, amount method (T7 present): 5A = T7.
   * - Otherwise 0 — the caller falls back to ledger entries.
   *
   * @returns Complete instalment calculation with all T-label values and 5A
   */
  calculateWithVariation(
    params: CalculateInstalmentParams,
    variation?: InstalmentVariation,
  ): InstalmentCalculationResult {
    const t7AtoAmountCents = params.t7AtoAmountCents ?? 0;
    if (t7AtoAmountCents < 0) {
      throw new Error('ATO instalment amount (T7) cannot be negative');
    }

    const base: Omit<
      InstalmentCalculationResult,
      | 't3VariedRateBasisPoints'
      | 't4ReasonCode'
      | 't8EstimatedTaxCents'
      | 't9VariedAmountCents'
      | 't11CalculatedCents'
      | 'payable5ACents'
      | 'isVaried'
      | 'variationKind'
    > = {
      t1InstalmentIncomeCents: params.t1InstalmentIncomeCents,
      t2RateBasisPoints: params.t2RateBasisPoints,
      t7AtoAmountCents,
      gdpUpliftApplied: params.gdpUpliftFactor !== 1.0,
      gdpUpliftFactor: params.gdpUpliftFactor,
    };

    if (variation?.kind === 'rate') {
      const { t3VariedRateBasisPoints, t4ReasonCode } = this.applyRateVariation(variation);
      const t11 = this.calculateRateMethodAmount(params.t1InstalmentIncomeCents, t3VariedRateBasisPoints);
      return {
        ...base,
        t3VariedRateBasisPoints,
        t4ReasonCode,
        t8EstimatedTaxCents: 0,
        t9VariedAmountCents: 0,
        t11CalculatedCents: t11,
        payable5ACents: t11,
        isVaried: true,
        variationKind: 'rate',
      };
    }

    if (variation?.kind === 'amount') {
      const { t9VariedAmountCents, t8EstimatedTaxCents, t4ReasonCode } =
        this.applyAmountVariation(variation);
      const t11 = this.calculateInstalmentAmount(params);
      return {
        ...base,
        t3VariedRateBasisPoints: 0,
        t4ReasonCode,
        t8EstimatedTaxCents,
        t9VariedAmountCents,
        t11CalculatedCents: t11,
        payable5ACents: t9VariedAmountCents,
        isVaried: true,
        variationKind: 'amount',
      };
    }

    const t11 = this.calculateInstalmentAmount(params);
    // No variation: rate method (T1 x T2) wins when both are present,
    // otherwise the ATO amount method (T7), otherwise nothing to pay.
    const payable5A =
      params.t1InstalmentIncomeCents > 0 && params.t2RateBasisPoints > 0
        ? t11
        : t7AtoAmountCents;
    return {
      ...base,
      t3VariedRateBasisPoints: 0,
      t4ReasonCode: '',
      t8EstimatedTaxCents: 0,
      t9VariedAmountCents: 0,
      t11CalculatedCents: t11,
      payable5ACents: payable5A,
      isVaried: false,
      variationKind: 'none',
    };
  }

  /**
   * Validate that a variation is within ATO reasonableness thresholds.
   *
   * The ATO applies a general interest charge (GIC) shortfall penalty
   * if the varied amount is less than 85% of the actual instalment
   * income tax. This method provides an early warning.
   *
   * @param variedAmountCents The proposed varied amount (T9)
   * @param estimatedActualTaxCents The taxpayer's estimate of actual tax
   * @returns Validation result with warnings
   */
  validateVariationReasonableness(
    variedAmountCents: number,
    estimatedActualTaxCents: number,
  ): {
    isReasonable: boolean;
    shortfallPercent: number;
    gicRiskWarning: boolean;
    message: string;
  } {
    if (estimatedActualTaxCents <= 0) {
      return {
        isReasonable: true,
        shortfallPercent: 0,
        gicRiskWarning: false,
        message: 'No estimated tax liability — variation is reasonable.',
      };
    }

    const shortfallPercent =
      ((estimatedActualTaxCents - variedAmountCents) / estimatedActualTaxCents) * 100;

    // ATO GIC shortfall threshold: varied amount < 85% of actual tax
    const gicRiskWarning = variedAmountCents < estimatedActualTaxCents * 0.85;

    return {
      isReasonable: !gicRiskWarning,
      shortfallPercent: Math.round(shortfallPercent * 100) / 100,
      gicRiskWarning,
      message: gicRiskWarning
        ? `Varied amount is ${Math.round(shortfallPercent)}% below estimated actual tax. ` +
          'ATO may apply GIC shortfall penalty if variation is not justified.'
        : 'Variation is within ATO reasonableness thresholds.',
    };
  }
}
