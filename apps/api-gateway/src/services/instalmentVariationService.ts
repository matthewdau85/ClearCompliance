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
 * BAS Labels (corrected 22 Nov 2026 — see bas-golden.json):
 * - T1: Instalment income for the quarter
 * - T2: ATO-notified instalment rate (basis points, 0-10000)
 * - T11: Calculated instalment amount = T1 x T2 / 10000 (Option 2),
 *   written at 5A. (Identifiers in this file keep the legacy name
 *   `t4EstimatedTaxCents` for that amount; ATO T4 is the variation
 *   reason CODE, not an amount.)
 * - T7: Varied instalment amount (overrides the calculated amount when > 0)
 * - T8: Reason code for variation
 * - T9: Payable amount = T7 if varied, else the calculated amount (T11)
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
}

/** Parameters for applying a variation */
export interface ApplyVariationParams {
  /** Original calculated instalment amount (cents — ATO T11) */
  originalAmountCents: number;
  /** Varied instalment amount (T7, cents) */
  variedAmountCents: number;
  /** ATO reason code for the variation */
  reasonCode: string;
}

/** Result of applying a variation */
export interface VariationResult {
  /** T7: Varied instalment amount (cents) */
  t7VariedAmountCents: number;
  /** T8: ATO reason code */
  t8ReasonCode: string;
  /** T9: Final payable amount (cents) — equals T7 when variation is applied */
  t9PayableCents: number;
}

/** Full instalment calculation result including optional variation */
export interface InstalmentCalculationResult {
  /** T1: Instalment income (cents) */
  t1InstalmentIncomeCents: number;
  /** T2: Instalment rate (basis points) */
  t2RateBasisPoints: number;
  /** Calculated instalment amount before variation (cents — ATO T11; legacy name t4) */
  t4EstimatedTaxCents: number;
  /** T7: Varied amount if variation applied (cents, 0 if no variation) */
  t7VariedAmountCents: number;
  /** T8: Reason code if variation applied (empty string if no variation) */
  t8ReasonCode: string;
  /** T9: Final payable amount (cents) */
  t9PayableCents: number;
  /** Whether GDP uplift was applied to the rate */
  gdpUpliftApplied: boolean;
  /** The GDP uplift factor used */
  gdpUpliftFactor: number;
  /** Whether a variation was applied */
  isVaried: boolean;
}

export class InstalmentVariationService {
  /**
   * Calculate the standard PAYG instalment amount.
   *
   * Per ITAA 1997 s 45-112, the instalment amount is:
   *   T9 = T1 (instalment income) x T2 (rate) / 10000
   *
   * The GDP uplift factor adjusts the base rate for economic growth,
   * but when a taxpayer uses the rate method, the ATO-notified rate
   * already incorporates any GDP adjustment. The gdpUpliftFactor
   * parameter is available for the amount method where the base
   * instalment income may need to be uplifted.
   *
   * @returns T9 payable amount in cents (calculated amount = T1 x T2 / 10000, i.e. T11)
   */
  calculateInstalmentAmount(params: CalculateInstalmentParams): number {
    const { t1InstalmentIncomeCents, t2RateBasisPoints } = params;

    if (t1InstalmentIncomeCents < 0) {
      throw new Error('Instalment income (T1) cannot be negative');
    }
    if (t2RateBasisPoints < 0 || t2RateBasisPoints > 10000) {
      throw new Error('Instalment rate (T2) must be between 0 and 10000 basis points');
    }

    // Calculated amount = T1 x T2 / 10000 (rate method) — ATO T11
    return Math.round((t1InstalmentIncomeCents * t2RateBasisPoints) / 10000);
  }

  /**
   * Apply an ATO-approved variation to the PAYG instalment.
   *
   * Per ITAA 1997 s 45-205, a taxpayer may vary their instalment
   * if they reasonably believe the standard amount would result in
   * overpayment. The varied amount replaces the calculated T4.
   *
   * When T7 > 0, T9 = T7 (the varied amount overrides the calculation).
   *
   * @returns Variation result with T7, T8, and T9 values
   */
  applyVariation(params: ApplyVariationParams): VariationResult {
    const { variedAmountCents, reasonCode } = params;

    if (variedAmountCents < 0) {
      throw new Error('Varied amount (T7) cannot be negative');
    }

    // Reason code is recorded as-is for the BAS T8 field.
    // The ATO accepts NAT 2517 numeric codes (1-5) or descriptive text.
    // Use validateVariationReason() separately for strict validation.

    return {
      t7VariedAmountCents: variedAmountCents,
      t8ReasonCode: reasonCode,
      // T9 = T7 when variation is applied
      t9PayableCents: variedAmountCents,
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
   * to produce a complete result matching BAS T-label fields.
   *
   * @returns Complete instalment calculation with all T-label values
   */
  calculateWithVariation(
    params: CalculateInstalmentParams,
    variation?: { variedAmountCents: number; reasonCode: string },
  ): InstalmentCalculationResult {
    const t4 = this.calculateInstalmentAmount(params);

    if (variation && variation.variedAmountCents > 0) {
      const variationResult = this.applyVariation({
        originalAmountCents: t4,
        variedAmountCents: variation.variedAmountCents,
        reasonCode: variation.reasonCode,
      });

      return {
        t1InstalmentIncomeCents: params.t1InstalmentIncomeCents,
        t2RateBasisPoints: params.t2RateBasisPoints,
        t4EstimatedTaxCents: t4,
        t7VariedAmountCents: variationResult.t7VariedAmountCents,
        t8ReasonCode: variationResult.t8ReasonCode,
        t9PayableCents: variationResult.t9PayableCents,
        gdpUpliftApplied: params.gdpUpliftFactor !== 1.0,
        gdpUpliftFactor: params.gdpUpliftFactor,
        isVaried: true,
      };
    }

    return {
      t1InstalmentIncomeCents: params.t1InstalmentIncomeCents,
      t2RateBasisPoints: params.t2RateBasisPoints,
      t4EstimatedTaxCents: t4,
      t7VariedAmountCents: 0,
      t8ReasonCode: '',
      t9PayableCents: t4,
      gdpUpliftApplied: params.gdpUpliftFactor !== 1.0,
      gdpUpliftFactor: params.gdpUpliftFactor,
      isVaried: false,
    };
  }

  /**
   * Validate that a variation is within ATO reasonableness thresholds.
   *
   * The ATO applies a general interest charge (GIC) shortfall penalty
   * if the varied amount is less than 85% of the actual instalment
   * income tax. This method provides an early warning.
   *
   * @param variedAmountCents The proposed varied amount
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
