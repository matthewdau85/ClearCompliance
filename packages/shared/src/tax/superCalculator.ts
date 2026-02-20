/**
 * Superannuation Guarantee Calculator
 *
 * Calculates employer super contributions based on OTE (Ordinary Time Earnings).
 *
 * 2024-25 rate: 11.5%
 * Maximum contribution base: $62,090 per quarter
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * Super configuration interface
 * (Duplicated from plugins to avoid circular dependency)
 */
export interface SuperConfig {
  guaranteeRate: number;
  maxContributionBaseCents: number;
}

/**
 * Input for Super calculation
 */
export interface SuperInput {
  /** Ordinary Time Earnings in cents */
  oteCents: number;
  /** Pay period — max contribution base is pro-rated for non-quarterly periods */
  payPeriod: 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
}

/**
 * Result of Super calculation
 */
export interface SuperResult {
  /** Original OTE in cents */
  oteCents: number;
  /** Super contribution in cents */
  superAmountCents: number;
  /** SG rate applied */
  rate: number;
  /** Whether max contribution base was applied */
  wasCapped: boolean;
  /** Capped OTE if applicable */
  cappedOteCents?: number;
}

/**
 * Error thrown when Super calculation fails
 */
export class SuperCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SuperCalculationError';
  }
}

/**
 * Superannuation Guarantee Calculator
 *
 * Calculates employer super contributions.
 */
export class SuperCalculator {
  constructor(private config: SuperConfig) {}

  /**
   * Calculate super guarantee contribution
   *
   * @param input - Calculation input
   * @returns Calculation result with super amount
   */
  calculate(input: SuperInput): SuperResult {
    // Validate input
    if (input.oteCents < 0) {
      throw new SuperCalculationError('OTE cannot be negative');
    }

    // Handle zero OTE
    if (input.oteCents === 0) {
      return {
        oteCents: 0,
        superAmountCents: 0,
        rate: this.config.guaranteeRate,
        wasCapped: false,
      };
    }

    let applicableOte = input.oteCents;
    let wasCapped = false;

    // Pro-rate quarterly max contribution base for the actual pay period
    const periodCapCents = this.getMaxContributionBaseForPeriod(input.payPeriod);

    // Apply maximum contribution base (pro-rated)
    if (input.oteCents > periodCapCents) {
      applicableOte = periodCapCents;
      wasCapped = true;
    }

    // Calculate super amount
    const superAmountCents = Math.round(applicableOte * this.config.guaranteeRate);

    return {
      oteCents: input.oteCents,
      superAmountCents,
      rate: this.config.guaranteeRate,
      wasCapped,
      cappedOteCents: wasCapped ? periodCapCents : undefined,
    };
  }

  /**
   * Get the quarterly maximum contribution base
   */
  getMaxContributionBase(): number {
    return this.config.maxContributionBaseCents;
  }

  /**
   * Get the maximum contribution base pro-rated for a specific pay period.
   *
   * The ATO publishes quarterly max contribution base. For non-quarterly
   * pay periods, the cap must be pro-rated:
   * - WEEKLY: quarterly × 3/13 (13 weeks per quarter)
   * - FORTNIGHTLY: quarterly × 6/13
   * - MONTHLY: quarterly / 3
   * - QUARTERLY: unchanged
   * - ANNUAL: quarterly × 4
   */
  getMaxContributionBaseForPeriod(payPeriod: SuperInput['payPeriod']): number {
    const quarterly = this.config.maxContributionBaseCents;
    switch (payPeriod) {
      case 'WEEKLY':
        return Math.round((quarterly * 3) / 13);
      case 'FORTNIGHTLY':
        return Math.round((quarterly * 6) / 13);
      case 'MONTHLY':
        return Math.round(quarterly / 3);
      case 'QUARTERLY':
        return quarterly;
      case 'ANNUAL':
        return quarterly * 4;
      default:
        return quarterly;
    }
  }

  /**
   * Get the current SG rate
   */
  getRate(): number {
    return this.config.guaranteeRate;
  }
}
