// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * FBT (Fringe Benefits Tax) Calculator
 *
 * Australian FBT is 47% on the grossed-up value of fringe benefits.
 *
 * Two gross-up types:
 * - Type 1: Employer entitled to GST input tax credit (rate 2.0802)
 * - Type 2: Employer NOT entitled to GST input tax credit (rate 1.8868)
 *
 * Formula:
 *   grossedUpValue = taxableValue × grossUpRate
 *   fbtPayable     = grossedUpValue × fbtRate
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

import type { FbtTaxableValueConfig } from './fbtTaxableValue.js';

/**
 * FBT configuration interface
 * (Duplicated from plugins to avoid circular dependency)
 */
export interface FbtConfig {
  /** FBT rate as decimal (0.47 = 47%) */
  rate: number;
  /** Type 1 gross-up rate (GST credits claimed) */
  type1GrossUpRate: number;
  /** Type 2 gross-up rate (no GST credits) */
  type2GrossUpRate: number;
  /** Taxable-value method configuration (see fbtTaxableValue.ts) */
  taxableValueConfig?: FbtTaxableValueConfig;
}

/**
 * Input for FBT calculation
 */
export interface FbtInput {
  /** Taxable value of the fringe benefit in cents */
  taxableValueCents: number;
  /** Gross-up type: 1 (GST credits claimed) or 2 (no GST credits) */
  grossUpType: 1 | 2;
}

/**
 * Result of FBT calculation
 */
export interface FbtResult {
  /** Original taxable value in cents */
  taxableValueCents: number;
  /** Grossed-up value in cents (taxableValue × grossUpRate) */
  grossedUpValueCents: number;
  /** FBT amount payable in cents (grossedUpValue × fbtRate) */
  fbtAmountCents: number;
  /** Gross-up rate applied */
  grossUpRate: number;
  /** FBT rate applied */
  fbtRate: number;
  /** Effective rate (fbtAmount / taxableValue) */
  effectiveRate: number;
}

/**
 * Error thrown when FBT calculation fails
 */
export class FbtCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FbtCalculationError';
  }
}

/**
 * FBT Calculator
 *
 * Calculates Fringe Benefits Tax for Australian employers.
 */
export class FbtCalculator {
  constructor(private config: FbtConfig) {}

  /**
   * Calculate FBT
   *
   * @param input - Calculation input
   * @returns Calculation result with FBT breakdown
   */
  calculate(input: FbtInput): FbtResult {
    if (input.taxableValueCents < 0) {
      throw new FbtCalculationError('Taxable value cannot be negative');
    }

    if (input.taxableValueCents === 0) {
      return {
        taxableValueCents: 0,
        grossedUpValueCents: 0,
        fbtAmountCents: 0,
        grossUpRate: 0,
        fbtRate: 0,
        effectiveRate: 0,
      };
    }

    const grossUpRate =
      input.grossUpType === 1 ? this.config.type1GrossUpRate : this.config.type2GrossUpRate;

    const grossedUpValueCents = Math.round(input.taxableValueCents * grossUpRate);
    const fbtAmountCents = Math.round(grossedUpValueCents * this.config.rate);
    const effectiveRate = fbtAmountCents / input.taxableValueCents;

    return {
      taxableValueCents: input.taxableValueCents,
      grossedUpValueCents,
      fbtAmountCents,
      grossUpRate,
      fbtRate: this.config.rate,
      effectiveRate,
    };
  }

  /**
   * Get the configured FBT rate
   */
  getRate(): number {
    return this.config.rate;
  }

  /**
   * Get the gross-up rate for a given type
   */
  getGrossUpRate(type: 1 | 2): number {
    return type === 1 ? this.config.type1GrossUpRate : this.config.type2GrossUpRate;
  }
}
