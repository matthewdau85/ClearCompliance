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
  marginalCapCents?: number;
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

    const taxablePayrollCents = Math.max(
      0,
      input.annualPayrollCents - jurisdictionConfig.thresholdCents,
    );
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
