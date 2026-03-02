// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
/**
 * Mixed supply apportionment input
 */
export interface GstApportionmentInput {
  /** Total supply amount in cents (GST-exclusive) */
  totalAmountCents: number;
  /** Percentage that is taxable (0-100) */
  taxablePercent: number;
}

/**
 * Mixed supply apportionment result
 */
export interface GstApportionmentResult {
  /** Total amount in cents */
  totalAmountCents: number;
  /** Taxable component in cents */
  taxableAmountCents: number;
  /** Non-taxable component in cents */
  nonTaxableAmountCents: number;
  /** GST on the taxable component */
  gstAmountCents: number;
  /** Percentage used for apportionment */
  taxablePercent: number;
}

/**
 * GST registration threshold check result
 */
export interface GstThresholdCheckResult {
  /** Current annual turnover in cents */
  annualTurnoverCents: number;
  /** Registration threshold in cents */
  thresholdCents: number;
  /** Whether the entity exceeds the threshold */
  exceedsThreshold: boolean;
  /** Percentage of threshold reached */
  percentOfThreshold: number;
  /** Whether approaching threshold (>80%) */
  approachingThreshold: boolean;
}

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

  /**
   * Check GST registration threshold
   *
   * Returns whether annual turnover exceeds or approaches the $75,000 threshold.
   * Entities exceeding the threshold must register for GST.
   */
  checkRegistrationThreshold(
    annualTurnoverCents: number,
    thresholdCents?: number,
  ): GstThresholdCheckResult {
    const threshold = thresholdCents ?? 7500000; // $75,000 default
    const percentOfThreshold = threshold > 0 ? (annualTurnoverCents / threshold) * 100 : 0;

    return {
      annualTurnoverCents,
      thresholdCents: threshold,
      exceedsThreshold: annualTurnoverCents >= threshold,
      percentOfThreshold: Math.round(percentOfThreshold * 100) / 100,
      approachingThreshold: percentOfThreshold >= 80 && percentOfThreshold < 100,
    };
  }

  /**
   * Apportion GST for mixed supplies
   *
   * When a supply has both taxable and non-taxable components,
   * GST is only charged on the taxable portion.
   */
  apportionMixedSupply(input: GstApportionmentInput): GstApportionmentResult {
    if (input.taxablePercent < 0 || input.taxablePercent > 100) {
      throw new GstCalculationError('Taxable percent must be between 0 and 100');
    }

    if (input.totalAmountCents < 0) {
      throw new GstCalculationError('Amount cannot be negative');
    }

    const taxableAmountCents = Math.round(input.totalAmountCents * (input.taxablePercent / 100));
    const nonTaxableAmountCents = input.totalAmountCents - taxableAmountCents;
    const gstAmountCents = Math.round(taxableAmountCents * this.config.standardRate);

    return {
      totalAmountCents: input.totalAmountCents,
      taxableAmountCents,
      nonTaxableAmountCents,
      gstAmountCents,
      taxablePercent: input.taxablePercent,
    };
  }
}
