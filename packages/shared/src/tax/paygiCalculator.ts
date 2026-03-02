// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PAYG Instalments Calculator
 *
 * Calculates Pay As You Go (PAYG) instalment amounts for Australian taxpayers.
 *
 * Two calculation methods:
 * - Rate method: instalment = income × rate × GDP uplift factor
 * - Amount method: fixed instalment amount (no calculation needed)
 *
 * Varied rate option: taxpayer-nominated rate without GDP uplift
 *
 * Source: ITAA 1997 Division 45
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * PAYG Instalments configuration
 * (Mirrors plugin PaygiConfig to avoid circular dependency)
 */
export interface PaygiConfig {
  defaultGdpUpliftFactor: number;
  voluntaryEntryThresholdCents: number;
  exitThresholdCents: number;
  effectiveFrom: string;
}

/**
 * Input for PAYGI calculation
 */
export interface PaygiInput {
  /** Instalment income for the period in cents */
  instalmentIncomeCents: number;
  /** Calculation method */
  method: 'rate' | 'amount';
  /** Instalment rate as decimal (required for 'rate' method) */
  instalmentRate?: number;
  /** Fixed instalment amount in cents (required for 'amount' method) */
  instalmentAmountCents?: number;
  /** Whether this is a varied rate (taxpayer-nominated, no GDP uplift) */
  isVariedRate?: boolean;
  /** Custom GDP uplift factor (overrides config default) */
  customGdpUpliftFactor?: number;
}

/**
 * Result of PAYGI calculation
 */
export interface PaygiResult {
  /** Instalment income in cents */
  instalmentIncomeCents: number;
  /** Calculated instalment amount in cents */
  instalmentAmountCents: number;
  /** Method used for calculation */
  method: 'rate' | 'amount';
  /** Rate applied (if rate method) */
  rateApplied?: number;
  /** GDP uplift factor applied (if rate method, non-varied) */
  gdpUpliftFactor?: number;
  /** Whether varied rate was used */
  isVariedRate: boolean;
}

/**
 * Error thrown when PAYGI calculation fails
 */
export class PaygiCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaygiCalculationError';
  }
}

/**
 * PAYG Instalments Calculator
 *
 * Calculates quarterly PAYG instalment amounts.
 */
export class PaygiCalculator {
  constructor(private config: PaygiConfig) {}

  /**
   * Calculate PAYG Instalment
   *
   * @param input - Calculation input
   * @returns Calculation result with instalment breakdown
   */
  calculate(input: PaygiInput): PaygiResult {
    if (input.instalmentIncomeCents < 0) {
      throw new PaygiCalculationError('Instalment income cannot be negative');
    }

    if (input.method === 'amount') {
      return this.calculateByAmount(input);
    }

    return this.calculateByRate(input);
  }

  /**
   * Rate method: instalment = income × rate × GDP uplift
   */
  private calculateByRate(input: PaygiInput): PaygiResult {
    if (input.instalmentRate === undefined || input.instalmentRate === null) {
      throw new PaygiCalculationError('Instalment rate is required for rate method');
    }

    if (input.instalmentRate < 0 || input.instalmentRate > 1) {
      throw new PaygiCalculationError('Instalment rate must be between 0 and 1');
    }

    if (input.instalmentIncomeCents === 0) {
      return {
        instalmentIncomeCents: 0,
        instalmentAmountCents: 0,
        method: 'rate',
        rateApplied: input.instalmentRate,
        gdpUpliftFactor: input.isVariedRate ? undefined : this.getGdpFactor(input),
        isVariedRate: input.isVariedRate ?? false,
      };
    }

    const gdpFactor = input.isVariedRate ? 1 : this.getGdpFactor(input);
    const instalmentAmountCents = Math.round(
      input.instalmentIncomeCents * input.instalmentRate * gdpFactor,
    );

    return {
      instalmentIncomeCents: input.instalmentIncomeCents,
      instalmentAmountCents,
      method: 'rate',
      rateApplied: input.instalmentRate,
      gdpUpliftFactor: input.isVariedRate ? undefined : gdpFactor,
      isVariedRate: input.isVariedRate ?? false,
    };
  }

  /**
   * Amount method: fixed instalment amount
   */
  private calculateByAmount(input: PaygiInput): PaygiResult {
    if (input.instalmentAmountCents === undefined || input.instalmentAmountCents === null) {
      throw new PaygiCalculationError('Instalment amount is required for amount method');
    }

    if (input.instalmentAmountCents < 0) {
      throw new PaygiCalculationError('Instalment amount cannot be negative');
    }

    return {
      instalmentIncomeCents: input.instalmentIncomeCents,
      instalmentAmountCents: input.instalmentAmountCents,
      method: 'amount',
      isVariedRate: false,
    };
  }

  /**
   * Get GDP uplift factor, allowing custom override
   */
  private getGdpFactor(input: PaygiInput): number {
    return input.customGdpUpliftFactor ?? this.config.defaultGdpUpliftFactor;
  }
}
