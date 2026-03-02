// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * General Interest Charge (GIC) Calculator
 *
 * Calculates GIC on unpaid tax debts per TAA 1953 Division 1.
 * GIC is compounded daily on the outstanding balance.
 *
 * Formula: GIC = principal × dailyRate × days
 * (Simple interest for short periods; for long periods the ATO compounds daily)
 *
 * Source: ATO GIC rates — base interest rate + 7%
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * GIC configuration interface
 * (Mirrors plugin PenaltyConfig GIC fields)
 */
export interface GicConfig {
  /** Annual GIC rate as decimal (e.g. 0.1122 = 11.22%) */
  annualRate: number;
  /** Daily GIC rate (annualRate / 365) */
  dailyRate: number;
}

/**
 * Input for GIC calculation
 */
export interface GicInput {
  /** Outstanding tax debt in cents */
  principalCents: number;
  /** Number of days overdue */
  daysOverdue: number;
  /** Whether to compound daily (true) or use simple interest (false) */
  compoundDaily?: boolean;
}

/**
 * Result of GIC calculation
 */
export interface GicResult {
  /** Original principal in cents */
  principalCents: number;
  /** GIC amount in cents */
  gicAmountCents: number;
  /** Total payable (principal + GIC) in cents */
  totalPayableCents: number;
  /** Number of days used in calculation */
  daysOverdue: number;
  /** Daily rate applied */
  dailyRate: number;
  /** Annual rate for reference */
  annualRate: number;
  /** Whether daily compounding was used */
  compounded: boolean;
}

/**
 * Error thrown when GIC calculation fails
 */
export class GicCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GicCalculationError';
  }
}

/**
 * General Interest Charge Calculator
 *
 * Calculates interest charges on unpaid ATO tax debts.
 */
export class GicCalculator {
  constructor(private config: GicConfig) {}

  /**
   * Calculate GIC on an outstanding tax debt
   *
   * @param input - Calculation input
   * @returns Calculation result with GIC breakdown
   */
  calculate(input: GicInput): GicResult {
    if (input.principalCents < 0) {
      throw new GicCalculationError('Principal cannot be negative');
    }

    if (input.daysOverdue < 0) {
      throw new GicCalculationError('Days overdue cannot be negative');
    }

    if (input.principalCents === 0 || input.daysOverdue === 0) {
      return {
        principalCents: input.principalCents,
        gicAmountCents: 0,
        totalPayableCents: input.principalCents,
        daysOverdue: input.daysOverdue,
        dailyRate: this.config.dailyRate,
        annualRate: this.config.annualRate,
        compounded: input.compoundDaily ?? false,
      };
    }

    const compoundDaily = input.compoundDaily ?? false;
    let gicAmountCents: number;

    if (compoundDaily) {
      // Compound daily: total = principal × (1 + dailyRate)^days
      const compoundFactor = Math.pow(1 + this.config.dailyRate, input.daysOverdue);
      gicAmountCents = Math.round(input.principalCents * compoundFactor) - input.principalCents;
    } else {
      // Simple interest: GIC = principal × dailyRate × days
      gicAmountCents = Math.round(input.principalCents * this.config.dailyRate * input.daysOverdue);
    }

    return {
      principalCents: input.principalCents,
      gicAmountCents,
      totalPayableCents: input.principalCents + gicAmountCents,
      daysOverdue: input.daysOverdue,
      dailyRate: this.config.dailyRate,
      annualRate: this.config.annualRate,
      compounded: compoundDaily,
    };
  }

  /**
   * Calculate GIC between two dates
   */
  calculateBetweenDates(principalCents: number, dueDate: Date, asAtDate: Date): GicResult {
    const diffMs = asAtDate.getTime() - dueDate.getTime();
    const daysOverdue = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    return this.calculate({ principalCents, daysOverdue, compoundDaily: true });
  }
}
