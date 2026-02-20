/**
 * Payroll Tax Calculator
 *
 * Australian payroll tax is levied by state/territory revenue offices
 * (NOT the ATO). Each jurisdiction has different rates and thresholds.
 *
 * 8 jurisdictions: NSW, VIC, QLD, WA, SA, TAS, ACT, NT
 *
 * General formula:
 *   taxablePayroll = max(0, annualPayroll - threshold)
 *   payrollTax     = round(taxablePayroll × rate)
 *
 * Victoria also levies a mental health and wellbeing surcharge on
 * payrolls above certain thresholds.
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

export type PayrollTaxJurisdiction = 'NSW' | 'VIC' | 'QLD' | 'WA' | 'SA' | 'TAS' | 'ACT' | 'NT';

/**
 * Payroll Tax configuration for a single jurisdiction
 */
export interface PayrollTaxJurisdictionConfig {
  jurisdiction: string;
  rate: number;
  thresholdCents: number;
  /**
   * Upper payroll limit for diminishing threshold calculation.
   * When set, the deduction tapers linearly from full threshold at
   * thresholdCents down to zero at this ceiling.
   * Formula: deduction = threshold × (1 - (wages - threshold) / (ceiling - threshold))
   * Used by WA ($7.5M ceiling). NSW, VIC, SA, ACT, NT use flat thresholds.
   */
  diminishingCeilingCents?: number;
  mentalHealthSurcharge?: Array<{
    minPayrollCents: number;
    rate: number;
  }>;
  effectiveFrom: string;
}

/**
 * Payroll Tax configuration (all jurisdictions)
 */
export interface PayrollTaxConfig {
  jurisdictions: PayrollTaxJurisdictionConfig[];
}

/**
 * Input for Payroll Tax calculation
 */
export interface PayrollTaxInput {
  /** Total annual Australian wages in cents */
  annualPayrollCents: number;
  /** State/territory jurisdiction */
  jurisdiction: PayrollTaxJurisdiction;
}

/**
 * Result of Payroll Tax calculation
 */
export interface PayrollTaxResult {
  /** Annual payroll in cents */
  annualPayrollCents: number;
  /** Jurisdiction */
  jurisdiction: PayrollTaxJurisdiction;
  /** Tax-free threshold in cents */
  thresholdCents: number;
  /** Taxable payroll (above threshold) in cents */
  taxablePayrollCents: number;
  /** Base payroll tax in cents */
  payrollTaxCents: number;
  /** Mental health surcharge in cents (VIC only) */
  mentalHealthSurchargeCents: number;
  /** Total payroll tax (base + surcharge) in cents */
  totalPayrollTaxCents: number;
  /** Base rate applied */
  rate: number;
}

/**
 * Error thrown when Payroll Tax calculation fails
 */
export class PayrollTaxCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PayrollTaxCalculationError';
  }
}

/**
 * Payroll Tax Calculator
 */
export class PayrollTaxCalculator {
  constructor(private config: PayrollTaxConfig) {}

  calculate(input: PayrollTaxInput): PayrollTaxResult {
    if (input.annualPayrollCents < 0) {
      throw new PayrollTaxCalculationError('Annual payroll cannot be negative');
    }

    const jurisdictionConfig = this.config.jurisdictions.find(
      (j) => j.jurisdiction === input.jurisdiction,
    );

    if (!jurisdictionConfig) {
      throw new PayrollTaxCalculationError(
        `No configuration found for jurisdiction: ${input.jurisdiction}`,
      );
    }

    if (input.annualPayrollCents === 0) {
      return {
        annualPayrollCents: 0,
        jurisdiction: input.jurisdiction,
        thresholdCents: jurisdictionConfig.thresholdCents,
        taxablePayrollCents: 0,
        payrollTaxCents: 0,
        mentalHealthSurchargeCents: 0,
        totalPayrollTaxCents: 0,
        rate: jurisdictionConfig.rate,
      };
    }

    // Calculate effective deduction (may diminish for jurisdictions with a ceiling)
    let deductionCents: number;
    if (
      jurisdictionConfig.diminishingCeilingCents &&
      input.annualPayrollCents > jurisdictionConfig.thresholdCents
    ) {
      if (input.annualPayrollCents >= jurisdictionConfig.diminishingCeilingCents) {
        // Above ceiling: no deduction at all
        deductionCents = 0;
      } else {
        // Between threshold and ceiling: linear taper
        const range =
          jurisdictionConfig.diminishingCeilingCents - jurisdictionConfig.thresholdCents;
        const excess = input.annualPayrollCents - jurisdictionConfig.thresholdCents;
        deductionCents = Math.round(jurisdictionConfig.thresholdCents * (1 - excess / range));
      }
    } else {
      // Flat threshold (NSW, VIC, SA, ACT, NT, TAS)
      deductionCents = jurisdictionConfig.thresholdCents;
    }

    const taxablePayrollCents = Math.max(0, input.annualPayrollCents - deductionCents);
    const payrollTaxCents = Math.round(taxablePayrollCents * jurisdictionConfig.rate);

    // Mental health surcharge (VIC only)
    let mentalHealthSurchargeCents = 0;
    if (jurisdictionConfig.mentalHealthSurcharge) {
      // Find the applicable surcharge tier (highest threshold that payroll exceeds)
      const applicableTier = jurisdictionConfig.mentalHealthSurcharge
        .filter((tier) => input.annualPayrollCents >= tier.minPayrollCents)
        .sort((a, b) => b.minPayrollCents - a.minPayrollCents)[0];

      if (applicableTier) {
        mentalHealthSurchargeCents = Math.round(input.annualPayrollCents * applicableTier.rate);
      }
    }

    return {
      annualPayrollCents: input.annualPayrollCents,
      jurisdiction: input.jurisdiction,
      thresholdCents: jurisdictionConfig.thresholdCents,
      taxablePayrollCents,
      payrollTaxCents,
      mentalHealthSurchargeCents,
      totalPayrollTaxCents: payrollTaxCents + mentalHealthSurchargeCents,
      rate: jurisdictionConfig.rate,
    };
  }

  getJurisdictions(): string[] {
    return this.config.jurisdictions.map((j) => j.jurisdiction);
  }

  getRate(jurisdiction: string): number | undefined {
    return this.config.jurisdictions.find((j) => j.jurisdiction === jurisdiction)?.rate;
  }

  getThreshold(jurisdiction: string): number | undefined {
    return this.config.jurisdictions.find((j) => j.jurisdiction === jurisdiction)?.thresholdCents;
  }
}
