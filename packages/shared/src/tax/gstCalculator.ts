/**
 * GST (Goods and Services Tax) Calculator
 *
 * Australian GST is 10% on most goods and services.
 *
 * Two modes:
 * - GST-exclusive: GST = amount * 0.10
 * - GST-inclusive: GST = amount / 11
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * GST configuration interface
 * (Duplicated from plugins to avoid circular dependency)
 */
export interface GstConfig {
  standardRate: number;
  exemptions: string[];
}

/**
 * Input for GST calculation
 */
export interface GstInput {
  /** Amount in cents */
  amountCents: number;
  /** Whether input amount includes GST */
  isGstInclusive: boolean;
  /** Optional category for exemptions */
  category?: string;
}

/**
 * Result of GST calculation
 */
export interface GstResult {
  /** Original input amount in cents */
  inputAmountCents: number;
  /** GST amount in cents */
  gstAmountCents: number;
  /** Amount excluding GST in cents */
  gstExclusiveAmountCents: number;
  /** Amount including GST in cents */
  gstInclusiveAmountCents: number;
  /** GST rate applied */
  rate: number;
  /** Whether category is exempt */
  isExempt: boolean;
}

/**
 * Error thrown when GST calculation fails
 */
export class GstCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GstCalculationError';
  }
}

/**
 * GST Calculator
 *
 * Calculates GST for Australian goods and services.
 */
export class GstCalculator {
  constructor(private config: GstConfig) {}

  /**
   * Calculate GST
   *
   * @param input - Calculation input
   * @returns Calculation result with GST breakdown
   */
  calculate(input: GstInput): GstResult {
    // Validate input
    if (input.amountCents < 0) {
      throw new GstCalculationError('Amount cannot be negative');
    }

    // Handle zero amount
    if (input.amountCents === 0) {
      return {
        inputAmountCents: 0,
        gstAmountCents: 0,
        gstExclusiveAmountCents: 0,
        gstInclusiveAmountCents: 0,
        rate: 0,
        isExempt: false,
      };
    }

    // Check for exemptions
    if (input.category && this.config.exemptions.includes(input.category)) {
      return {
        inputAmountCents: input.amountCents,
        gstAmountCents: 0,
        gstExclusiveAmountCents: input.amountCents,
        gstInclusiveAmountCents: input.amountCents,
        rate: 0,
        isExempt: true,
      };
    }

    const rate = this.config.standardRate;

    if (input.isGstInclusive) {
      // GST-inclusive: amount already includes GST
      // GST = amount / 11 (for 10% rate)
      // Formula: GST = amount * (rate / (1 + rate))
      const gstAmountCents = Math.round(input.amountCents * (rate / (1 + rate)));
      const gstExclusiveAmountCents = input.amountCents - gstAmountCents;

      return {
        inputAmountCents: input.amountCents,
        gstAmountCents,
        gstExclusiveAmountCents,
        gstInclusiveAmountCents: input.amountCents,
        rate,
        isExempt: false,
      };
    } else {
      // GST-exclusive: need to add GST
      const gstAmountCents = Math.round(input.amountCents * rate);
      const gstInclusiveAmountCents = input.amountCents + gstAmountCents;

      return {
        inputAmountCents: input.amountCents,
        gstAmountCents,
        gstExclusiveAmountCents: input.amountCents,
        gstInclusiveAmountCents,
        rate,
        isExempt: false,
      };
    }
  }

  /**
   * Calculate GST from GST-exclusive amount
   */
  calculateFromExclusive(amountCents: number, category?: string): GstResult {
    return this.calculate({
      amountCents,
      isGstInclusive: false,
      category,
    });
  }

  /**
   * Calculate GST from GST-inclusive amount
   */
  calculateFromInclusive(amountCents: number, category?: string): GstResult {
    return this.calculate({
      amountCents,
      isGstInclusive: true,
      category,
    });
  }
}
