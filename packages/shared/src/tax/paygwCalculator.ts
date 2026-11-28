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
 * HELP/STSL marginal repayment band (annual), in force from 2025-26.
 * Mirrors the plugin type of the same name. See plugins types for the
 * ATO source and the meaning of each field.
 */
export interface HelpMarginalBand {
  /** Annual income floor in cents (inclusive) */
  minAnnualCents: number;
  /** Annual income ceiling in cents (exclusive); null = no ceiling */
  maxAnnualCents: number | null;
  /** Marginal rate per $1 of income above the floor (e.g. 0.15 = 15c) */
  marginalRate: number;
  /** Fixed amount in cents accumulated from lower bands (0 for band 1) */
  baseCents: number;
  /** When true, the rate applies to total repayment income, not the excess */
  appliesToTotalIncome?: boolean;
}

/**
 * A single annual income band for working holiday maker withholding
 * (ATO Schedule 15). Tax is the marginal rate on income within the band.
 */
export interface WhmTaxBand {
  /** Annual income ceiling in cents (exclusive); null = no ceiling */
  maxAnnualCents: number | null;
  /** Marginal rate as decimal (e.g. 0.15 = 15%) */
  rate: number;
}

/**
 * Schedule 1 scale identifier (Scale 4 has no coefficient table —
 * it is a flat rate — so it is not a valid value here).
 */
export type PaygwScale = 'SCALE1' | 'SCALE2' | 'SCALE3' | 'SCALE5' | 'SCALE6';

/**
 * Plugin interface for PAYGW calculator.
 * Provides ATO-published coefficient tables and STSL rates.
 */
export interface PaygwPlugin {
  /** Coefficient tables for tax withholding (weekly earnings only) */
  coefficientTables: CoefficientTable[];
  /**
   * Schedule 8 STSL component rates — tax-free threshold claimed.
   * Legacy flat-rate format; optional since 2025-26, when Schedule 8
   * publishes only marginal tables (`stslCoefficientTables`).
   */
  stslRatesTft?: StslComponentRate[];
  /** Schedule 8 STSL component rates — no tax-free threshold (legacy, see above) */
  stslRatesNoTft?: StslComponentRate[];
  /** HELP/SFSS annual repayment thresholds (for reference) */
  helpRepaymentBrackets?: DebtRepaymentBracket[];
  /** HELP/STSL marginal repayment bands (2025-26+) — for reference */
  helpMarginalBands?: HelpMarginalBand[];
  /** STSL marginal coefficient tables (2025-26+) — preferred over flat rates */
  stslCoefficientTables?: { tft: CoefficientTable; noTft: CoefficientTable };
  /**
   * Scale 4 (no TFN) flat rates. When absent, the statutory defaults
   * apply: resident 47%, foreign resident 45%.
   */
  noTfnRates?: { resident: number; foreignResident: number };
  /**
   * Working holiday maker annual bands (ATO Schedule 15). When absent,
   * the statutory defaults apply: registered employer 15% / 30% / 37% /
   * 45%; unregistered employer 30% / 37% / 45%.
   */
  whmTaxBands?: { registered: WhmTaxBand[]; unregistered: WhmTaxBand[] };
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
   * Explicit Schedule 1 scale. Overrides the scale resolved from
   * residency / Medicare exemption / TFT flag. Scale 4 (no TFN) cannot
   * be selected this way — pass `noTfnProvided` instead.
   */
  scale?: PaygwScale;
  /** Employee is a foreign resident (Scale 3 when no other scale applies) */
  isForeignResident?: boolean;
  /** Employee has not provided a TFN (Scale 4: flat 47% / 45%) */
  noTfnProvided?: boolean;
  /**
   * Medicare levy exemption claimed. 'full' → Scale 5, 'half' → Scale 6.
   * Only applies to residents; ignored for foreign residents.
   */
  medicareExemption?: 'none' | 'full' | 'half';
  /** Employee is a working holiday maker (ATO Schedule 15) */
  isWorkingHolidayMaker?: boolean;
  /** Year-to-date gross in cents (before this payment) for WHM cumulative withholding */
  whmYtdGrossCents?: number;
  /** Whether the employer is registered for WHM withholding (default true) */
  whmEmployerRegistered?: boolean;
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
  /** Coefficient index applied */
  coefficientIndex: number;
  /** Weekly equivalent of gross in dollars (for transparency) */
  weeklyEquivalentDollars: number;
  /** STSL repayment component in cents (included in taxCents) */
  studyLoanRepaymentCents?: number;
  /** Schedule 1 scale applied, or 'SCALE4' (no TFN) / 'WHM_REGISTERED' / 'WHM_UNREGISTERED' */
  scale: string;
  /** True when Scale 4 (no TFN) flat withholding was applied */
  noTfnApplied?: boolean;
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
 * ATO Schedule 15 default bands for working holiday makers.
 * Registered employer: 15% on the first $45,000 of the income year,
 * 30% $45,001–$135,000, 37% $135,001–$190,000, 45% above.
 * Unregistered employer: 30% of every dollar up to $135,000, then
 * foreign-resident rates (37% / 45%) above.
 * Source: ATO Schedule 15 — Tax table for working holiday makers
 * (applies to payments from 1 Jul 2026).
 */
export const DEFAULT_WHM_REGISTERED_BANDS: WhmTaxBand[] = [
  { maxAnnualCents: 4500000, rate: 0.15 },
  { maxAnnualCents: 13500000, rate: 0.3 },
  { maxAnnualCents: 19000000, rate: 0.37 },
  { maxAnnualCents: null, rate: 0.45 },
];

export const DEFAULT_WHM_UNREGISTERED_BANDS: WhmTaxBand[] = [
  { maxAnnualCents: 13500000, rate: 0.3 },
  { maxAnnualCents: 19000000, rate: 0.37 },
  { maxAnnualCents: null, rate: 0.45 },
];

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
  /**
   * Calculate PAYGW withholding
   *
   * Route precedence (first match wins):
   * 1. Explicit `scale` (SCALE1/2/3/5/6)
   * 2. `noTfnProvided` → Scale 4 (flat 47% resident / 45% foreign resident,
   *    ignoring cents; no STSL, no offsets — ATO Schedule 1 "Payee declarations")
   * 3. `isWorkingHolidayMaker` → ATO Schedule 15 cumulative annual bands
   * 4. `isForeignResident` → Scale 3
   * 5. `medicareExemption` 'full' → Scale 5, 'half' → Scale 6
   * 6. `claimsTaxFreeThreshold` → Scale 2, otherwise Scale 1
   *
   * @param input - Calculation input
   * @returns Calculation result with tax amount and details
   * @throws PaygwCalculationError if no matching table found, or if the
   *   combination has no ATO-published treatment (WHM + HELP debt)
   */
  calculate(input: PaygwInput): PaygwResult {
    if (input.grossCents < 0) {
      throw new PaygwCalculationError('Gross amount cannot be negative');
    }

    const route = this.resolveRoute(input);

    if (input.grossCents === 0) {
      return {
        grossCents: 0,
        taxCents: 0,
        netCents: 0,
        effectiveRate: 0,
        tableId: route.tableId,
        coefficientIndex: -1,
        weeklyEquivalentDollars: 0,
        scale: route.scale,
      };
    }

    if (route.kind === 'SCALE4') {
      return this.calculateNoTfn(input);
    }
    if (route.kind === 'WHM') {
      return this.calculateWhm(input, route.registered);
    }
    return this.calculateWithTable(input, route.scaleId);
  }

  /**
   * Resolve which withholding route applies, per the precedence in
   * {@link calculate}. Returns the scale/table identifiers used for
   * the zero-gross early return as well.
   */
  private resolveRoute(input: PaygwInput): {
    kind: 'SCALE4' | 'WHM' | 'COEFFICIENT';
    scaleId: PaygwScale;
    scale: string;
    tableId: string;
    registered: boolean;
  } {
    if (input.scale) {
      return {
        kind: 'COEFFICIENT',
        scaleId: input.scale,
        scale: input.scale,
        tableId: input.scale,
        registered: true,
      };
    }
    if (input.noTfnProvided) {
      return { kind: 'SCALE4', scaleId: 'SCALE1', scale: 'SCALE4', tableId: 'SCALE4', registered: true };
    }
    if (input.isWorkingHolidayMaker) {
      const registered = input.whmEmployerRegistered ?? true;
      return {
        kind: 'WHM',
        scaleId: 'SCALE1',
        scale: registered ? 'WHM_REGISTERED' : 'WHM_UNREGISTERED',
        tableId: registered ? 'WHM_REGISTERED' : 'WHM_UNREGISTERED',
        registered,
      };
    }
    if (input.isForeignResident) {
      return { kind: 'COEFFICIENT', scaleId: 'SCALE3', scale: 'SCALE3', tableId: 'SCALE3', registered: true };
    }
    if (input.medicareExemption === 'full') {
      return { kind: 'COEFFICIENT', scaleId: 'SCALE5', scale: 'SCALE5', tableId: 'SCALE5', registered: true };
    }
    if (input.medicareExemption === 'half') {
      return { kind: 'COEFFICIENT', scaleId: 'SCALE6', scale: 'SCALE6', tableId: 'SCALE6', registered: true };
    }
    const scaleId: PaygwScale = input.claimsTaxFreeThreshold ? 'SCALE2' : 'SCALE1';
    return { kind: 'COEFFICIENT', scaleId, scale: scaleId, tableId: scaleId, registered: true };
  }

  /**
   * Scale 4 — no TFN quoted. Flat rate on the payment ignoring cents.
   *
   * ATO Schedule 1 / "Payee declarations": withhold 47% (resident) or
   * 45% (foreign resident) of the payment, ignoring cents. Do not allow
   * for any tax offsets or Medicare levy adjustments, and do not withhold
   * any amount for study and training support loans. Working holiday
   * makers without a TFN are also withheld at 45% (ATO Schedule 15),
   * which is the same as the foreign-resident rate used here.
   */
  private calculateNoTfn(input: PaygwInput): PaygwResult {
    const rates = this.plugin.noTfnRates ?? { resident: 0.47, foreignResident: 0.45 };
    const rate =
      input.isForeignResident || input.isWorkingHolidayMaker
        ? rates.foreignResident
        : rates.resident;
    const wholeDollars = Math.floor(input.grossCents / 100);
    const taxCents = Math.round(wholeDollars * rate) * 100;
    const finalTaxCents = Math.min(taxCents, input.grossCents);
    return {
      grossCents: input.grossCents,
      taxCents: finalTaxCents,
      netCents: input.grossCents - finalTaxCents,
      effectiveRate: input.grossCents > 0 ? finalTaxCents / input.grossCents : 0,
      tableId: 'SCALE4',
      coefficientIndex: -1,
      weeklyEquivalentDollars: this.toWeeklyX(input.grossCents, input.payPeriod),
      scale: 'SCALE4',
      noTfnApplied: true,
    };
  }

  /**
   * Working holiday makers — ATO Schedule 15, cumulative method.
   *
   * Withholding for the current payment is the tax on (year-to-date
   * gross + current payment) minus the tax on year-to-date gross,
   * using the annual marginal bands for the employer's registration
   * status. Registered employer: 15% to $45,000, 30% to $135,000,
   * 37% to $190,000, 45% above. Unregistered employer: 30% to
   * $135,000, then 37% / 45% as above. No TFN: 45% (handled by the
   * Scale 4 route, which takes precedence).
   *
   * HELP/SFSS debt: Schedule 15 defines no STSL component for working
   * holiday makers, so this throws rather than computing a wrong
   * combined amount.
   */
  private calculateWhm(input: PaygwInput, registered: boolean): PaygwResult {
    if (input.hasHelpDebt || input.hasSfssDebt) {
      throw new PaygwCalculationError(
        'Working holiday maker with a HELP/SFSS debt: ATO Schedule 15 ' +
          'defines no study and training support loan component for ' +
          'working holiday maker withholding, so the combined amount ' +
          'cannot be calculated. Withhold under Schedule 15 only and ' +
          'seek ATO advice for the STSL component.',
      );
    }
    const bands = registered
      ? (this.plugin.whmTaxBands?.registered ?? DEFAULT_WHM_REGISTERED_BANDS)
      : (this.plugin.whmTaxBands?.unregistered ?? DEFAULT_WHM_UNREGISTERED_BANDS);
    const ytdDollars = Math.floor((input.whmYtdGrossCents ?? 0) / 100);
    const currentDollars = Math.floor(input.grossCents / 100);
    const taxDollars = Math.round(
      this.taxOnAnnualIncome(ytdDollars + currentDollars, bands) -
        this.taxOnAnnualIncome(ytdDollars, bands),
    );
    const taxCents = Math.max(0, taxDollars) * 100;
    const finalTaxCents = Math.min(taxCents, input.grossCents);
    const scale = registered ? 'WHM_REGISTERED' : 'WHM_UNREGISTERED';
    return {
      grossCents: input.grossCents,
      taxCents: finalTaxCents,
      netCents: input.grossCents - finalTaxCents,
      effectiveRate: input.grossCents > 0 ? finalTaxCents / input.grossCents : 0,
      tableId: scale,
      coefficientIndex: -1,
      weeklyEquivalentDollars: this.toWeeklyX(input.grossCents, input.payPeriod),
      scale,
    };
  }

  /** Tax on an annual income in dollars under marginal annual bands. */
  private taxOnAnnualIncome(annualDollars: number, bands: WhmTaxBand[]): number {
    let tax = 0;
    let prevMaxCents = 0;
    const annualCents = annualDollars * 100;
    for (const band of bands) {
      const maxCents = band.maxAnnualCents ?? Infinity;
      const inBandCents = Math.max(0, Math.min(annualCents, maxCents) - prevMaxCents);
      tax += (inBandCents / 100) * band.rate;
      prevMaxCents = maxCents;
      if (annualCents <= maxCents) break;
    }
    return tax;
  }

  /**
   * Coefficient-table withholding (Scales 1, 2, 3, 5, 6): y = ax - b
   * on the weekly equivalent, plus the Schedule 8 STSL component
   * when the payee has a HELP/SFSS debt.
   *
   * STSL table selection follows Schedule 8's own headings: the
   * "tax-free threshold claimed or foreign resident" table applies
   * to Scales 2, 3, 5 and 6 (all claim the threshold or are foreign
   * residents); the "no tax-free threshold claimed" table applies
   * to Scale 1. The ATO accepts the separate-component method
   * (base scale + Schedule 8 component) for every scale — its
   * combined with-STSL tables exist for Scales 5 and 6 as well,
   * and Schedule 8 notes the two methods may differ slightly by
   * rounding and either is accepted.
   */
  private calculateWithTable(input: PaygwInput, scaleId: PaygwScale): PaygwResult {
    // Step 1-2: Convert to weekly equivalent and prepare x
    const x = this.toWeeklyX(input.grossCents, input.payPeriod);

    // Step 3: Look up coefficient table
    const table = this.getTable(scaleId);
    if (!table) {
      throw new PaygwCalculationError(`No coefficient table found for scale=${scaleId}`);
    }

    // Step 4: Find coefficient and calculate base weekly tax: y = ax - b
    const { coefficient, index } = this.findCoefficient(table, x);
    const weeklyBaseTax = Math.max(0, coefficient.a * x - coefficient.b);

    // Step 5: Calculate STSL component if applicable (Schedule 8)
    let weeklyStsl = 0;
    if (input.hasHelpDebt || input.hasSfssDebt) {
      if (this.plugin.stslCoefficientTables) {
        // 2025-26+ marginal formula: stsl = ax - b
        const stslTable =
          scaleId === 'SCALE1'
            ? this.plugin.stslCoefficientTables.noTft
            : this.plugin.stslCoefficientTables.tft;
        const { coefficient: stslCoeff } = this.findCoefficient(stslTable, x);
        weeklyStsl = Math.max(0, stslCoeff.a * x - stslCoeff.b);
      } else {
        // Legacy flat-rate: stsl = rate * x
        const stslRates =
          scaleId === 'SCALE1' ? this.plugin.stslRatesNoTft : this.plugin.stslRatesTft;
        if (!stslRates) {
          // Schedule 8 publishes only marginal tables from 2025-26;
          // a plugin that carries neither format cannot price STSL.
          throw new PaygwCalculationError(
            'No STSL data available for this plugin: it provides neither ' +
              'marginal STSL coefficient tables nor legacy flat STSL rates. ' +
              'Use a plugin with Schedule 8 marginal tables (2025-26+).',
          );
        }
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
      coefficientIndex: index,
      weeklyEquivalentDollars: x,
      scale: scaleId,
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
   */
  private getTable(scaleId: PaygwScale): CoefficientTable | undefined {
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
