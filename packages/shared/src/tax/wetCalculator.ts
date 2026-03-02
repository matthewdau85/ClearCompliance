// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * WET (Wine Equalisation Tax) Calculator
 *
 * Australian WET is 29% on the assessable dealings value of wine.
 * Applies to wine (including grape wine, cider, perry, mead, sake)
 * but NOT beer or spirits.
 *
 * Producers can claim a WET producer rebate (capped per financial year).
 *
 * Formula:
 *   wetAmount = round(assessableValue × rate)
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * WET configuration interface
 */
export interface WetConfig {
  /** WET rate as decimal (0.29 = 29%) */
  rate: number;
  /** Producer rebate cap in cents per financial year */
  producerRebateCapCents: number;
  /** ISO date when this rate became effective */
  effectiveFrom: string;
}

/**
 * Input for WET calculation
 */
export interface WetInput {
  /** Assessable dealings value in cents */
  assessableValueCents: number;
  /** Whether to apply producer rebate */
  claimProducerRebate?: boolean;
  /** Amount of rebate already claimed in this FY (cents) */
  rebateAlreadyClaimedCents?: number;
}

/**
 * Result of WET calculation
 */
export interface WetResult {
  /** Assessable dealings value in cents */
  assessableValueCents: number;
  /** Gross WET amount in cents */
  grossWetCents: number;
  /** Producer rebate claimed in cents */
  rebateCents: number;
  /** Net WET payable in cents (gross - rebate) */
  netWetCents: number;
  /** WET rate applied */
  rate: number;
}

/**
 * Error thrown when WET calculation fails
 */
export class WetCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WetCalculationError';
  }
}

/**
 * Wine Equalisation Tax Calculator
 */
export class WetCalculator {
  constructor(private config: WetConfig) {}

  calculate(input: WetInput): WetResult {
    if (input.assessableValueCents < 0) {
      throw new WetCalculationError('Assessable value cannot be negative');
    }

    if (input.assessableValueCents === 0) {
      return {
        assessableValueCents: 0,
        grossWetCents: 0,
        rebateCents: 0,
        netWetCents: 0,
        rate: this.config.rate,
      };
    }

    const grossWetCents = Math.round(input.assessableValueCents * this.config.rate);

    let rebateCents = 0;
    if (input.claimProducerRebate) {
      const alreadyClaimed = input.rebateAlreadyClaimedCents ?? 0;
      const remainingCap = Math.max(0, this.config.producerRebateCapCents - alreadyClaimed);
      rebateCents = Math.min(grossWetCents, remainingCap);
    }

    return {
      assessableValueCents: input.assessableValueCents,
      grossWetCents,
      rebateCents,
      netWetCents: grossWetCents - rebateCents,
      rate: this.config.rate,
    };
  }

  getRate(): number {
    return this.config.rate;
  }
}
