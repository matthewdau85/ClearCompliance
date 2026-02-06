/**
 * PAYGW (Pay As You Go Withholding) Calculator
 *
 * Calculates tax withholding from gross pay based on ATO tax tables.
 *
 * Algorithm:
 * 1. Look up applicable tax table from plugin
 * 2. Find bracket for gross amount
 * 3. Apply formula: tax = fixedCents + (excess * rate)
 * 4. Round to nearest cent (half up)
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

import type { PayPeriod } from './types.js';

/**
 * Tax bracket for PAYGW calculation
 * (Duplicated from plugins to avoid circular dependency)
 */
export interface TaxBracket {
  minCents: number;
  maxCents: number | null;
  rate: number;
  fixedCents: number;
}

/**
 * Tax table structure
 * (Duplicated from plugins to avoid circular dependency)
 */
export interface TaxTable {
  tableId: string;
  payPeriod?: PayPeriod;
  brackets: TaxBracket[];
}

/**
 * HELP/SFSS repayment rate bracket.
 * When annualised income exceeds minCents, the repayment rate applies
 * to the ENTIRE gross (not just the excess).
 */
export interface DebtRepaymentBracket {
  /** Annualised income threshold in cents (inclusive) */
  minAnnualCents: number;
  /** Repayment rate as decimal (e.g. 0.01 = 1%) */
  rate: number;
}

/**
 * Plugin interface for PAYGW calculator
 * (Minimal interface to avoid circular dependency)
 */
export interface PaygwPlugin {
  paygwTables: TaxTable[];
  helpRepaymentBrackets?: DebtRepaymentBracket[];
  sfssRepaymentBrackets?: DebtRepaymentBracket[];
}

/**
 * Input for PAYGW calculation
 */
export interface PaygwInput {
  /** Gross pay amount in cents */
  grossCents: number;
  /** Pay period for table lookup */
  payPeriod: PayPeriod;
  /** Employee claims tax-free threshold (Scale 2) */
  claimsTaxFreeThreshold: boolean;
  /** Employee has HELP/HECS-HELP debt */
  hasHelpDebt?: boolean;
  /** Employee has SFSS (Student Financial Supplement Scheme) debt */
  hasSfssDebt?: boolean;
  /** Effective date for validation (not used in calculation) */
  effectiveDate: Date;
}

/**
 * Result of PAYGW calculation
 */
export interface PaygwResult {
  /** Gross pay amount in cents */
  grossCents: number;
  /** Tax withheld in cents (base + debt repayments) */
  taxCents: number;
  /** Net pay (gross - tax) in cents */
  netCents: number;
  /** Effective tax rate (tax / gross) */
  effectiveRate: number;
  /** Tax table ID used */
  tableId: string;
  /** Bracket index applied */
  bracketIndex: number;
  /** HELP repayment component in cents (included in taxCents) */
  helpRepaymentCents?: number;
  /** SFSS repayment component in cents (included in taxCents) */
  sfssRepaymentCents?: number;
}

/**
 * Error thrown when PAYGW calculation fails
 */
export class PaygwCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaygwCalculationError';
  }
}

/**
 * PAYGW Calculator
 *
 * Calculates tax withholding using ATO tax tables from a plugin.
 */
export class PaygwCalculator {
  constructor(private plugin: PaygwPlugin) {}

  /**
   * Calculate PAYGW withholding
   *
   * @param input - Calculation input
   * @returns Calculation result with tax amount and details
   * @throws PaygwCalculationError if no matching table found
   */
  calculate(input: PaygwInput): PaygwResult {
    // Validate input
    if (input.grossCents < 0) {
      throw new PaygwCalculationError('Gross amount cannot be negative');
    }

    // Handle zero gross
    if (input.grossCents === 0) {
      return {
        grossCents: 0,
        taxCents: 0,
        netCents: 0,
        effectiveRate: 0,
        tableId: 'N/A',
        bracketIndex: -1,
      };
    }

    // Get appropriate table
    const table = this.getTable(input.payPeriod, input.claimsTaxFreeThreshold);
    if (!table) {
      throw new PaygwCalculationError(
        `No PAYGW table found for ${input.payPeriod} with ` +
          `taxFreeThreshold=${input.claimsTaxFreeThreshold}`,
      );
    }

    // Find applicable bracket
    const { bracket, index } = this.findBracket(table, input.grossCents);

    // Calculate tax using formula: tax = fixedCents + (excess * rate)
    const excess = input.grossCents - bracket.minCents;
    const taxFromRate = Math.round(excess * bracket.rate);
    const taxCents = bracket.fixedCents + taxFromRate;

    // Calculate HELP/SFSS debt repayment components
    const helpRepaymentCents = input.hasHelpDebt
      ? this.calculateDebtRepayment(
          input.grossCents,
          input.payPeriod,
          this.plugin.helpRepaymentBrackets,
        )
      : 0;
    const sfssRepaymentCents = input.hasSfssDebt
      ? this.calculateDebtRepayment(
          input.grossCents,
          input.payPeriod,
          this.plugin.sfssRepaymentBrackets,
        )
      : 0;

    const totalTaxCents = taxCents + helpRepaymentCents + sfssRepaymentCents;

    // Ensure tax doesn't exceed gross (safety check)
    const finalTaxCents = Math.min(totalTaxCents, input.grossCents);

    // Calculate effective rate
    const effectiveRate = finalTaxCents / input.grossCents;

    return {
      grossCents: input.grossCents,
      taxCents: finalTaxCents,
      netCents: input.grossCents - finalTaxCents,
      effectiveRate,
      tableId: table.tableId,
      bracketIndex: index,
      ...(helpRepaymentCents > 0 && { helpRepaymentCents }),
      ...(sfssRepaymentCents > 0 && { sfssRepaymentCents }),
    };
  }

  /**
   * Get table for pay period and threshold claim
   */
  private getTable(payPeriod: PayPeriod, claimsTaxFreeThreshold: boolean): TaxTable | undefined {
    const scale = claimsTaxFreeThreshold ? 'SCALE2' : 'SCALE1';
    const tableId = `PAYGW_${payPeriod}_${scale}_2024`;
    return this.plugin.paygwTables.find((t) => t.tableId === tableId);
  }

  /**
   * Calculate HELP/SFSS debt repayment for a pay period.
   *
   * The ATO approach: annualise the gross pay, find the repayment rate
   * for that annual income, then apply the rate to the period gross.
   */
  private calculateDebtRepayment(
    grossCents: number,
    payPeriod: PayPeriod,
    brackets?: DebtRepaymentBracket[],
  ): number {
    if (!brackets || brackets.length === 0) return 0;

    const annualisedCents = this.annualise(grossCents, payPeriod);

    // Find the highest bracket where annualised income qualifies
    let rate = 0;
    for (let i = brackets.length - 1; i >= 0; i--) {
      if (annualisedCents >= brackets[i]!.minAnnualCents) {
        rate = brackets[i]!.rate;
        break;
      }
    }

    if (rate === 0) return 0;

    // Apply rate to period gross (not annualised), round to nearest cent
    return Math.round(grossCents * rate);
  }

  /** Annualise a period gross amount. */
  private annualise(grossCents: number, payPeriod: PayPeriod): number {
    switch (payPeriod) {
      case 'WEEKLY':
        return grossCents * 52;
      case 'FORTNIGHTLY':
        return grossCents * 26;
      case 'MONTHLY':
        return grossCents * 12;
      default:
        return grossCents * 52;
    }
  }

  /**
   * Find the applicable tax bracket for a gross amount
   *
   * Searches from highest bracket down to find the first bracket
   * where grossCents >= minCents.
   */
  private findBracket(table: TaxTable, grossCents: number): { bracket: TaxBracket; index: number } {
    // Search from highest bracket down
    for (let i = table.brackets.length - 1; i >= 0; i--) {
      const bracket = table.brackets[i]!;
      if (grossCents >= bracket.minCents) {
        return { bracket, index: i };
      }
    }

    // Default to first bracket (should always match with minCents: 0)
    return { bracket: table.brackets[0]!, index: 0 };
  }
}
