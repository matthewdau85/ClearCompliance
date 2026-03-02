// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Medicare Levy Calculator
 *
 * Calculates the Medicare Levy for Australian taxpayers.
 *
 * NOTE: Medicare levy is ALREADY INCLUDED in PAYGW NAT 1004 coefficients.
 * This calculator is for standalone/annual return purposes — it must NOT
 * be added on top of PAYGW withholding (that would double-count).
 *
 * Standard rate: 2%
 * Half rate: 1% (specific categories)
 * Low-income shade-in: 10c per $1 above lower threshold
 * Surcharge: 1-1.5% for high earners without private health insurance
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * Medicare Levy configuration
 * (Mirrors plugin MedicareLevyConfig to avoid circular dependency)
 */
export interface MedicareLevyConfig {
  standardRate: number;
  halfRate: number;
  lowIncomeThresholdCents: number;
  upperShadeInThresholdCents: number;
  shadeInRate: number;
  surchargeThresholds: Array<{ minAnnualCents: number; rate: number }>;
  effectiveFrom: string;
}

/**
 * Input for Medicare Levy calculation
 */
export interface MedicareLevyInput {
  /** Annual taxable income in cents */
  annualIncomeCents: number;
  /** Category: 'full' (standard 2%), 'half' (1%), or 'exempt' (0%) */
  category: 'full' | 'half' | 'exempt';
  /** Whether the taxpayer has private health insurance (affects surcharge) */
  hasPrivateHealthInsurance?: boolean;
}

/**
 * Result of Medicare Levy calculation
 */
export interface MedicareLevyResult {
  /** Annual taxable income in cents */
  annualIncomeCents: number;
  /** Medicare Levy amount in cents (base levy only) */
  levyCents: number;
  /** Medicare Levy Surcharge amount in cents (if applicable) */
  surchargeCents: number;
  /** Total Medicare Levy + Surcharge in cents */
  totalCents: number;
  /** Base levy rate applied */
  levyRate: number;
  /** Surcharge rate applied (0 if not applicable) */
  surchargeRate: number;
  /** Whether shade-in reduction was applied */
  shadeInApplied: boolean;
  /** Category used for calculation */
  category: 'full' | 'half' | 'exempt';
}

/**
 * Error thrown when Medicare Levy calculation fails
 */
export class MedicareLevyCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MedicareLevyCalculationError';
  }
}

/**
 * Medicare Levy Calculator
 *
 * Calculates the annual Medicare Levy for Australian taxpayers.
 */
export class MedicareLevyCalculator {
  constructor(private config: MedicareLevyConfig) {}

  /**
   * Calculate Medicare Levy
   *
   * @param input - Calculation input
   * @returns Calculation result with levy breakdown
   */
  calculate(input: MedicareLevyInput): MedicareLevyResult {
    if (input.annualIncomeCents < 0) {
      throw new MedicareLevyCalculationError('Annual income cannot be negative');
    }

    if (input.annualIncomeCents === 0 || input.category === 'exempt') {
      return {
        annualIncomeCents: input.annualIncomeCents,
        levyCents: 0,
        surchargeCents: 0,
        totalCents: 0,
        levyRate: 0,
        surchargeRate: 0,
        shadeInApplied: false,
        category: input.category,
      };
    }

    const rate = input.category === 'half' ? this.config.halfRate : this.config.standardRate;
    const lowThreshold =
      input.category === 'half'
        ? Math.round(this.config.lowIncomeThresholdCents / 2)
        : this.config.lowIncomeThresholdCents;
    const upperThreshold =
      input.category === 'half'
        ? Math.round(this.config.upperShadeInThresholdCents / 2)
        : this.config.upperShadeInThresholdCents;

    let levyCents: number;
    let shadeInApplied = false;

    if (input.annualIncomeCents <= lowThreshold) {
      // Below low-income threshold: no levy
      levyCents = 0;
    } else if (input.annualIncomeCents <= upperThreshold) {
      // Shade-in zone: 10c per $1 above lower threshold
      const excessCents = input.annualIncomeCents - lowThreshold;
      levyCents = Math.round(excessCents * this.config.shadeInRate);
      shadeInApplied = true;
    } else {
      // Above upper threshold: full levy rate
      levyCents = Math.round(input.annualIncomeCents * rate);
    }

    // Calculate surcharge (only applies to full-rate taxpayers without PHI)
    let surchargeCents = 0;
    let surchargeRate = 0;
    if (input.category === 'full' && !input.hasPrivateHealthInsurance) {
      surchargeRate = this.findSurchargeRate(input.annualIncomeCents);
      if (surchargeRate > 0) {
        surchargeCents = Math.round(input.annualIncomeCents * surchargeRate);
      }
    }

    return {
      annualIncomeCents: input.annualIncomeCents,
      levyCents,
      surchargeCents,
      totalCents: levyCents + surchargeCents,
      levyRate: rate,
      surchargeRate,
      shadeInApplied,
      category: input.category,
    };
  }

  /**
   * Find applicable surcharge rate for annual income
   */
  private findSurchargeRate(annualIncomeCents: number): number {
    let applicableRate = 0;
    for (const tier of this.config.surchargeThresholds) {
      if (annualIncomeCents >= tier.minAnnualCents) {
        applicableRate = tier.rate;
      }
    }
    return applicableRate;
  }
}
