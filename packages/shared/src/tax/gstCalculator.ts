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
  /** GST-free categories (no GST charged, but ITCs claimable on inputs) */
  exemptions: string[];
  /** Input-taxed categories (no GST charged, and NO ITCs claimable on related inputs) */
  inputTaxedCategories?: string[];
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
  /** Whether category is exempt (GST-free or input-taxed) */
  isExempt: boolean;
  /** Exemption classification: GST_FREE (ITCs claimable), INPUT_TAXED (no ITCs), or null (taxable) */
  exemptionType: 'GST_FREE' | 'INPUT_TAXED' | null;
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
        exemptionType: null,
      };
    }

    // Check for input-taxed categories (no GST, no ITCs claimable)
    if (input.category && this.config.inputTaxedCategories?.includes(input.category)) {
      return {
        inputAmountCents: input.amountCents,
        gstAmountCents: 0,
        gstExclusiveAmountCents: input.amountCents,
        gstInclusiveAmountCents: input.amountCents,
        rate: 0,
        isExempt: true,
        exemptionType: 'INPUT_TAXED',
      };
    }

    // Check for GST-free categories (no GST, but ITCs ARE claimable on inputs)
    if (input.category && this.config.exemptions.includes(input.category)) {
      return {
        inputAmountCents: input.amountCents,
        gstAmountCents: 0,
        gstExclusiveAmountCents: input.amountCents,
        gstInclusiveAmountCents: input.amountCents,
        rate: 0,
        isExempt: true,
        exemptionType: 'GST_FREE',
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
        exemptionType: null,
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
        exemptionType: null,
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
