// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PAYGW (Pay As You Go Withholding) Calculator
 *
 * Calculates tax withholding from gross pay using the ATO's official
 * coefficient formula from NAT 1004.
 *
 * Algorithm (ATO NAT 1004):
 * 1. Convert gross to weekly equivalent dollars
 * 2. Prepare x = floor(weeklyDollars) + 0.99
 * 3. Look up coefficients (a, b) for earnings range
 * 4. Apply formula: y = ax - b
 * 5. Add STSL component if applicable (Schedule 8): stsl = rate × x
 * 6. Convert back to pay period, round to nearest dollar (50c up)
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

import type { PayPeriod } from './types.js';

/**
 * ATO coefficient for PAYGW withholding (NAT 1004).
 * Formula: y = ax - b
 */
export interface TaxCoefficient {
  /** Weekly earnings upper bound in dollars (exclusive). null = no limit. */
  maxWeeklyDollars: number | null;
  /** Coefficient 'a' in y = ax - b */
  a: number;
  /** Coefficient 'b' in y = ax - b */
  b: number;
}

/**
 * Coefficient table for a specific scale (weekly earnings only).
 * Period conversion is handled by the calculator.
 */
export interface CoefficientTable {
  /** Unique table identifier, e.g., "SCALE2_2024" */
  tableId: string;
  /** Coefficients ordered by maxWeeklyDollars ascending */
  coefficients: TaxCoefficient[];
}

/**
 * Schedule 8 STSL (Study and Training Support Loans) component rate.
 * Formula: stsl = rate × x (weekly earnings)
 */
export interface StslComponentRate {
  /** Weekly earnings upper bound in dollars (exclusive). null = no limit. */
  maxWeeklyDollars: number | null;
  /** Component rate as decimal (e.g. 0.01 = 1%) */
  rate: number;
}

/**
 * HELP/SFSS repayment rate bracket (annual).
 * Rate applies to entire gross when annualised income exceeds threshold.
 * Since 2019, HELP and SFSS use the same thresholds.
 */
export interface DebtRepaymentBracket {
  /** Annual income threshold in cents (inclusive) */
  minAnnualCents: number;
  /** Repayment rate as decimal (e.g. 0.01 = 1%) */
  rate: number;
}

/**
 * Plugin interface for PAYGW calculator.
 * Provides ATO-published coefficient tables and STSL rates.
 */
export interface PaygwPlugin {
  /** Coefficient tables for tax withholding (weekly earnings only) */
  coefficientTables: CoefficientTable[];
  /** Schedule 8 STSL component rates — tax-free threshold claimed */
  stslRatesTft: StslComponentRate[];
  /** Schedule 8 STSL component rates — no tax-free threshold */
  stslRatesNoTft: StslComponentRate[];
  /** HELP/SFSS annual repayment thresholds (for reference) */
  helpRepaymentBrackets?: DebtRepaymentBracket[];
  /** STSL marginal coefficient tables (2025-26+) — preferred over flat rates */
  stslCoefficientTables?: { tft: CoefficientTable; noTft: CoefficientTable };
}

/**
 * Residency status for PAYGW withholding (STP Phase 2).
 *
 * Mirrors the Employee.residencyStatus values in the Prisma schema
 * (RESIDENT, FOREIGN_RESIDENT, WORKING_HOLIDAY). STP Phase 2 records
 * these; the withholding scale follows from them.
 */
export type ResidencyStatus = 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY';

/**
 * NAT 1004 Schedule 1 withholding scales (plus Schedule 15 for WHM).
 *
 * - SCALE1: resident, tax-free threshold NOT claimed
 * - SCALE2: resident, tax-free threshold claimed
 * - SCALE3: foreign resident (no tax-free threshold; TFN quoted)
 * - SCALE_WHM: working holiday maker, Schedule 15 (NAT 75331), NOT a
 *   NAT 1004 scale — a registered employer withholds 15% to $45,000,
 *   then 30%/37%/45%; an unregistered employer withholds at foreign
 *   resident rates.
 *
 * Scale 4 (no TFN quoted) is deliberately NOT here: it is a flat rate,
 * not a coefficient table — 47% for residents (45% + 2% Medicare levy),
 * 45% for foreign residents — see NoTfnWithholdingService.
 *
 * NOTE on numbering: payroll-software guides sometimes number these
 * differently (e.g. "Scale 5 = no-TFN foreign", "Scale 6/7 = Medicare
 * exemptions", "Scale 15 = WHM"). This codebase uses the ATO NAT 1004
 * Schedule 1 numbering above.
 */
export type PaygwScaleId = 'SCALE1' | 'SCALE2' | 'SCALE3' | 'SCALE_WHM';

/**
 * Resolve the NAT 1004 / Schedule 15 withholding scale for a payee.
 *
 * - WORKING_HOLIDAY -> SCALE_WHM (Schedule 15)
 * - FOREIGN_RESIDENT -> SCALE3 (tax-free threshold does not apply)
 * - RESIDENT -> SCALE2 when the tax-free threshold is claimed, else SCALE1
 *
 * @throws PaygwCalculationError for an unknown residency status — never
 * silently default a foreign resident or working holiday maker to a
 * resident scale.
 */
export function resolvePaygwScale(
  residencyStatus: ResidencyStatus,
  claimsTaxFreeThreshold: boolean,
): PaygwScaleId {
  switch (residencyStatus) {
    case 'WORKING_HOLIDAY':
      return 'SCALE_WHM';
    case 'FOREIGN_RESIDENT':
      return 'SCALE3';
    case 'RESIDENT':
      return claimsTaxFreeThreshold ? 'SCALE2' : 'SCALE1';
    default:
      throw new PaygwCalculationError(
        `Unknown residency status: ${String(residencyStatus)} — cannot resolve a PAYGW scale`,
      );
  }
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
  /**
   * Residency status for scale resolution (STP Phase 2). Defaults to
   * 'RESIDENT' when omitted (back-compatible). FOREIGN_RESIDENT resolves
   * to SCALE3 and WORKING_HOLIDAY to SCALE_WHM; both throw
   * PaygwScaleNotAvailableError until the gap-2 agent ships those tables.
   */
  residencyStatus?: ResidencyStatus;
  /**
   * Explicit scale override (e.g. 'SCALE3'). Takes precedence over the
   * resolved scale. Matched as a prefix against plugin tableIds.
   */
  scaleId?: string;
}

/**
 * Result of PAYGW calculation
 */
export interface PaygwResult {
  /** Gross pay amount in cents */
  grossCents: number;
  /** Tax withheld in cents (base + STSL component) */
  taxCents: number;
  /** Net pay (gross - tax) in cents */
  netCents: number;
  /** Effective tax rate (tax / gross) */
  effectiveRate: number;
  /** Coefficient table ID used */
  tableId: string;
  /** Withholding scale used (NAT 1004 numbering, or SCALE_WHM) */
  scaleId: PaygwScaleId;
  /** Residency status the scale was resolved from */
  residencyStatus: ResidencyStatus;
  /** Coefficient index applied */
  coefficientIndex: number;
  /** Weekly equivalent of gross in dollars (for transparency) */
  weeklyEquivalentDollars: number;
  /** STSL repayment component in cents (included in taxCents) */
  studyLoanRepaymentCents?: number;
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
 * Error thrown when the coefficient table for the resolved scale is not
 * in the plugin. This is a loud failure by design: a foreign resident or
 * working holiday maker must NEVER be silently withheld on a resident
 * scale. The Scale 3 (NAT 1004) and SCALE_WHM (Schedule 15) tables are
 * owned by the gap-2 workstream — when they land in
 * plugin.coefficientTables this error stops occurring for that scale.
 */
export class PaygwScaleNotAvailableError extends PaygwCalculationError {
  readonly scaleId: string;
  constructor(scaleId: string) {
    super(
      `No PAYGW coefficient table available for scale ${scaleId} — ` +
        `cannot withhold for this residency status. No fallback to a resident ` +
        `scale was applied.`,
    );
    this.name = 'PaygwScaleNotAvailableError';
    this.scaleId = scaleId;
  }
}

/**
 * PAYGW Calculator
 *
 * Calculates tax withholding using ATO NAT 1004 coefficient formula.
 * All calculations use weekly coefficients with period conversion.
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
    if (input.grossCents < 0) {
      throw new PaygwCalculationError('Gross amount cannot be negative');
    }

    const residencyStatus: ResidencyStatus = input.residencyStatus ?? 'RESIDENT';
    // Explicit scale override wins; otherwise resolve from residency.
    // resolvePaygwScale throws for an unknown residency status.
    const scaleId: PaygwScaleId =
      input.scaleId !== undefined
        ? (input.scaleId as PaygwScaleId)
        : resolvePaygwScale(residencyStatus, input.claimsTaxFreeThreshold);

    if (input.grossCents === 0) {
      return {
        grossCents: 0,
        taxCents: 0,
        netCents: 0,
        effectiveRate: 0,
        tableId: 'N/A',
        scaleId,
        residencyStatus,
        coefficientIndex: -1,
        weeklyEquivalentDollars: 0,
      };
    }

    // Step 1-2: Convert to weekly equivalent and prepare x
    const x = this.toWeeklyX(input.grossCents, input.payPeriod);

    // Step 3: Look up coefficient table for the resolved scale. A missing
    // table is a loud error, never a silent fallback to Scales 1/2.
    const table = this.getTable(scaleId);
    if (!table) {
      throw new PaygwScaleNotAvailableError(scaleId);
    }

    // Step 4: Find coefficient and calculate base weekly tax: y = ax - b
    const { coefficient, index } = this.findCoefficient(table, x);
    const weeklyBaseTax = Math.max(0, coefficient.a * x - coefficient.b);

    // Step 5: Calculate STSL component if applicable (Schedule 8)
    let weeklyStsl = 0;
    if (input.hasHelpDebt || input.hasSfssDebt) {
      if (this.plugin.stslCoefficientTables) {
        // 2025-26+ marginal formula: stsl = ax - b
        const stslTable = input.claimsTaxFreeThreshold
          ? this.plugin.stslCoefficientTables.tft
          : this.plugin.stslCoefficientTables.noTft;
        const { coefficient: stslCoeff } = this.findCoefficient(stslTable, x);
        weeklyStsl = Math.max(0, stslCoeff.a * x - stslCoeff.b);
      } else {
        // Legacy flat-rate: stsl = rate * x
        const stslRates = input.claimsTaxFreeThreshold
          ? this.plugin.stslRatesTft
          : this.plugin.stslRatesNoTft;
        const stslRate = this.findStslRate(stslRates, x);
        weeklyStsl = stslRate * x;
      }
    }

    // Step 6: Weekly total
    const weeklyTotal = weeklyBaseTax + weeklyStsl;

    // Step 7: Convert back to pay period
    const periodTaxDollars = this.toPeriodDollars(weeklyTotal, input.payPeriod);

    // Step 8: Round to nearest dollar (50c rounds up)
    const taxDollars = Math.round(periodTaxDollars);
    const taxCents = taxDollars * 100;

    // Safety: tax cannot exceed gross
    const finalTaxCents = Math.min(taxCents, input.grossCents);

    // STSL component (for breakdown reporting)
    let studyLoanRepaymentCents: number | undefined;
    if (weeklyStsl > 0) {
      const stslPeriodDollars = this.toPeriodDollars(weeklyStsl, input.payPeriod);
      studyLoanRepaymentCents = Math.round(stslPeriodDollars) * 100;
    }

    const effectiveRate = finalTaxCents / input.grossCents;

    return {
      grossCents: input.grossCents,
      taxCents: finalTaxCents,
      netCents: input.grossCents - finalTaxCents,
      effectiveRate,
      tableId: table.tableId,
      scaleId,
      residencyStatus,
      coefficientIndex: index,
      weeklyEquivalentDollars: x,
      ...(studyLoanRepaymentCents !== undefined &&
        studyLoanRepaymentCents > 0 && { studyLoanRepaymentCents }),
    };
  }

  /**
   * Convert gross cents to weekly equivalent x value.
   * ATO rule: floor to whole dollars, add $0.99
   */
  private toWeeklyX(grossCents: number, payPeriod: PayPeriod): number {
    const grossDollars = grossCents / 100;

    let weeklyDollars: number;
    switch (payPeriod) {
      case 'WEEKLY':
        weeklyDollars = grossDollars;
        break;
      case 'FORTNIGHTLY':
        weeklyDollars = grossDollars / 2;
        break;
      case 'MONTHLY':
        weeklyDollars = (grossDollars * 3) / 13;
        break;
      default:
        weeklyDollars = grossDollars;
    }

    // "ignore cents, add $0.99"
    return Math.floor(weeklyDollars) + 0.99;
  }

  /**
   * Get coefficient table for a scale.
   * Tables are matched by prefix, e.g. scale SCALE3 matches tableId
   * 'SCALE3_2026'. The plugin contract for the gap-2 tables is:
   * SCALE3 (NAT 1004 foreign residents) and SCALE_WHM (Schedule 15
   * working holiday makers) in plugin.coefficientTables.
   */
  private getTable(scaleId: string): CoefficientTable | undefined {
    return this.plugin.coefficientTables.find((t) => t.tableId.includes(scaleId));
  }

  /**
   * Find the applicable coefficient for weekly earnings x.
   * Iterates forward through coefficients ordered by maxWeeklyDollars ascending.
   * Returns first coefficient where x < maxWeeklyDollars (or maxWeeklyDollars is null).
   */
  private findCoefficient(
    table: CoefficientTable,
    x: number,
  ): { coefficient: TaxCoefficient; index: number } {
    for (let i = 0; i < table.coefficients.length; i++) {
      const coeff = table.coefficients[i]!;
      if (coeff.maxWeeklyDollars === null || x < coeff.maxWeeklyDollars) {
        return { coefficient: coeff, index: i };
      }
    }
    // Fallback to last coefficient (should have maxWeeklyDollars: null)
    const lastIndex = table.coefficients.length - 1;
    return { coefficient: table.coefficients[lastIndex]!, index: lastIndex };
  }

  /**
   * Find the STSL component rate for weekly earnings x (Schedule 8).
   */
  private findStslRate(rates: StslComponentRate[], x: number): number {
    for (const entry of rates) {
      if (entry.maxWeeklyDollars === null || x < entry.maxWeeklyDollars) {
        return entry.rate;
      }
    }
    // Fallback to last rate
    return rates[rates.length - 1]?.rate ?? 0;
  }

  /**
   * Convert weekly dollar amount back to pay period amount.
   */
  private toPeriodDollars(weeklyDollars: number, payPeriod: PayPeriod): number {
    switch (payPeriod) {
      case 'WEEKLY':
        return weeklyDollars;
      case 'FORTNIGHTLY':
        return weeklyDollars * 2;
      case 'MONTHLY':
        return (weeklyDollars * 13) / 3;
      default:
        return weeklyDollars;
    }
  }
}
