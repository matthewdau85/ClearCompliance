// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * LCT (Luxury Car Tax) Calculator
 *
 * Australian LCT is 33% on the value of a car that exceeds the
 * LCT threshold. There are two thresholds:
 * - Standard vehicles: $69,152 (2024-25)
 * - Fuel-efficient vehicles: $76,950 (2024-25)
 *
 * Formula (ATO):
 *   taxableExcess = max(0, carValue - threshold)
 *   lctAmount     = round((taxableExcess / 1.1) × rate)
 *
 * The LCT value is the GST-inclusive price minus the threshold,
 * divided by 1.1 (to remove GST from the excess), then multiplied
 * by the LCT rate (33%).
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * LCT configuration interface
 */
export interface LctConfig {
  /** LCT rate as decimal (0.33 = 33%) */
  rate: number;
  /** Standard vehicle threshold in cents */
  standardThresholdCents: number;
  /** Fuel-efficient vehicle threshold in cents */
  fuelEfficientThresholdCents: number;
  /** ISO date when these thresholds became effective */
  effectiveFrom: string;
}

/**
 * Input for LCT calculation
 */
export interface LctInput {
  /** Car value in cents (GST-inclusive) */
  carValueCents: number;
  /** Whether the car is fuel-efficient (higher threshold) */
  isFuelEfficient: boolean;
}

/**
 * Result of LCT calculation
 */
export interface LctResult {
  /** Car value in cents */
  carValueCents: number;
  /** Applicable threshold in cents */
  thresholdCents: number;
  /** GST-inclusive excess above threshold in cents */
  taxableAmountCents: number;
  /** GST-exclusive taxable amount (excess / 1.1) in cents */
  gstExclusiveTaxableAmountCents: number;
  /** LCT amount payable in cents */
  lctAmountCents: number;
  /** LCT rate applied */
  rate: number;
  /** Whether fuel-efficient threshold was used */
  isFuelEfficient: boolean;
}

/**
 * Error thrown when LCT calculation fails
 */
export class LctCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LctCalculationError';
  }
}

/**
 * Luxury Car Tax Calculator
 */
export class LctCalculator {
  constructor(private config: LctConfig) {}

  calculate(input: LctInput): LctResult {
    if (input.carValueCents < 0) {
      throw new LctCalculationError('Car value cannot be negative');
    }

    const thresholdCents = input.isFuelEfficient
      ? this.config.fuelEfficientThresholdCents
      : this.config.standardThresholdCents;

    if (input.carValueCents === 0) {
      return {
        carValueCents: 0,
        thresholdCents,
        taxableAmountCents: 0,
        gstExclusiveTaxableAmountCents: 0,
        lctAmountCents: 0,
        rate: this.config.rate,
        isFuelEfficient: input.isFuelEfficient,
      };
    }

    // GST-inclusive excess above threshold
    const taxableAmountCents = Math.max(0, input.carValueCents - thresholdCents);
    // Remove GST from the excess (/1.1) before applying LCT rate
    const gstExclusiveTaxableAmountCents = Math.round(taxableAmountCents / 1.1);
    const lctAmountCents = Math.round(gstExclusiveTaxableAmountCents * this.config.rate);

    return {
      carValueCents: input.carValueCents,
      thresholdCents,
      taxableAmountCents,
      gstExclusiveTaxableAmountCents,
      lctAmountCents,
      rate: this.config.rate,
      isFuelEfficient: input.isFuelEfficient,
    };
  }

  getThreshold(isFuelEfficient: boolean): number {
    return isFuelEfficient
      ? this.config.fuelEfficientThresholdCents
      : this.config.standardThresholdCents;
  }

  getRate(): number {
    return this.config.rate;
  }
}
