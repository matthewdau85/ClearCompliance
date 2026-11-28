// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Super Guarantee Charge (SGC) Calculator
 *
 * CANONICAL SGC implementation for ClearCompliance (from Nov 2026).
 *
 * WHY THIS FILE IS CANONICAL: SGC used to be implemented twice —
 * `SuperCalculator.calculateSgCharge` (single-shortfall, Phase 8/C14) and
 * this standalone `SgcCalculator` (per-employee, SGA 1992 Part 3) — with
 * different inputs (daysOverdue vs quarter-start→lodgment dates), a
 * hard-coded 10%/$20 in one and config in the other, and neither reachable
 * from `TaxCalculationService` ('SGC' was not even in the `TaxType` union).
 * The two implementations could drift apart silently. `calculateSgCharge`
 * is now a thin deprecated alias that delegates here, and
 * `TaxCalculationService` routes 'SGC' through this calculator.
 *
 * Calculates the SGC payable when an employer fails to pay the minimum
 * super guarantee amount by the quarterly due date.
 *
 * SGC = shortfall amount + nominal interest (10% p.a.) + admin fee ($20/employee)
 *
 * Key rules:
 * - Shortfall is calculated on salary & wages (not OTE cap)
 * - Nominal interest runs from start of quarter to lodgment date
 * - Admin fee is per employee with a shortfall
 * - SGC is NOT tax deductible (unlike normal super contributions)
 *
 * Source: Superannuation Guarantee (Administration) Act 1992 Part 3
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * SGC configuration interface
 * (Mirrors plugin PenaltyConfig SGC fields)
 */
export interface SgcConfig {
  /** Nominal interest rate as decimal (e.g. 0.10 = 10%) */
  nominalInterestRate: number;
  /** Administration fee per employee in cents (e.g. 2000 = $20) */
  adminFeePerEmployeeCents: number;
}

/**
 * Per-employee shortfall input
 */
export interface SgcEmployeeShortfall {
  /** Employee identifier */
  employeeId: string;
  /** Total salary & wages for the quarter in cents (NOT OTE-capped) */
  salaryAndWagesCents: number;
  /** Super guarantee rate as decimal (e.g. 0.115 = 11.5%) */
  sgRate: number;
  /** Actual super contributed for this employee in cents */
  actualContributedCents: number;
}

/**
 * Input for SGC calculation
 */
export interface SgcInput {
  /** Quarter start date (for nominal interest calculation) */
  quarterStartDate: Date;
  /** SGC statement lodgment date */
  lodgmentDate: Date;
  /** Per-employee shortfall data */
  employees: SgcEmployeeShortfall[];
}

/**
 * Per-employee SGC breakdown
 */
export interface SgcEmployeeResult {
  /** Employee identifier */
  employeeId: string;
  /** Required super contribution in cents */
  requiredCents: number;
  /** Actual super contributed in cents */
  actualCents: number;
  /** Shortfall in cents */
  shortfallCents: number;
  /** Nominal interest on shortfall in cents */
  nominalInterestCents: number;
}

/**
 * Result of SGC calculation
 */
export interface SgcResult {
  /** Total shortfall across all employees in cents */
  totalShortfallCents: number;
  /** Total nominal interest in cents */
  totalNominalInterestCents: number;
  /** Administration fee in cents */
  adminFeeCents: number;
  /** Total SGC payable in cents */
  totalSgcCents: number;
  /** Number of employees with shortfalls */
  employeesWithShortfall: number;
  /** Days used for nominal interest calculation */
  interestDays: number;
  /** Nominal interest rate applied */
  nominalInterestRate: number;
  /** Per-employee breakdown */
  employeeBreakdown: SgcEmployeeResult[];
}

/**
 * Single-shortfall SGC input.
 *
 * Used when only the aggregate unpaid shortfall is known (e.g. the legacy
 * `SuperCalculator.calculateSgCharge` shape), rather than per-employee
 * salary & wages. Exactly one employee with a shortfall is assumed, so the
 * admin fee is a single $20 (per config).
 */
export interface SgcSingleShortfallInput {
  /** Unpaid SG shortfall in cents */
  shortfallCents: number;
  /** Number of days since the due date (for nominal interest) */
  daysOverdue: number;
}

/**
 * Single-shortfall SGC result (same shape as `SgChargeResult` in
 * superCalculator.ts, so the deprecated alias can delegate without mapping).
 */
export interface SgcSingleShortfallResult {
  /** Original shortfall in cents */
  shortfallCents: number;
  /** Nominal interest component in cents (10% p.a., daily accrual) */
  nominalInterestCents: number;
  /** Administration fee in cents (one employee with a shortfall) */
  adminFeeCents: number;
  /** Total SG charge = shortfall + interest + admin fee */
  totalChargeCents: number;
}

/**
 * Nominal interest on an SGC shortfall: shortfall × rate / 365 × days,
 * rounded to the nearest cent. Shared by the per-employee and
 * single-shortfall paths so the two can never drift apart.
 */
export function calculateSgcNominalInterestCents(
  shortfallCents: number,
  nominalInterestRate: number,
  interestDays: number,
): number {
  return Math.round((shortfallCents * nominalInterestRate * interestDays) / 365);
}
export class SgcCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SgcCalculationError';
  }
}

/**
 * Super Guarantee Charge Calculator
 *
 * Calculates the penalty charge for late or insufficient super contributions.
 */
export class SgcCalculator {
  constructor(private config: SgcConfig) {}

  /**
   * Calculate SGC for a quarter
   *
   * @param input - Calculation input with per-employee data
   * @returns Calculation result with full SGC breakdown
   */
  calculate(input: SgcInput): SgcResult {
    if (input.employees.length === 0) {
      return {
        totalShortfallCents: 0,
        totalNominalInterestCents: 0,
        adminFeeCents: 0,
        totalSgcCents: 0,
        employeesWithShortfall: 0,
        interestDays: 0,
        nominalInterestRate: this.config.nominalInterestRate,
        employeeBreakdown: [],
      };
    }

    // Calculate days from quarter start to lodgment
    const diffMs = input.lodgmentDate.getTime() - input.quarterStartDate.getTime();
    const interestDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

    const employeeBreakdown: SgcEmployeeResult[] = [];

    for (const emp of input.employees) {
      if (emp.salaryAndWagesCents < 0) {
        throw new SgcCalculationError(`Salary cannot be negative for employee ${emp.employeeId}`);
      }

      // Shortfall is based on salary & wages (not OTE cap) per SGC rules
      const requiredCents = Math.round(emp.salaryAndWagesCents * emp.sgRate);
      const shortfallCents = Math.max(0, requiredCents - emp.actualContributedCents);

      // Nominal interest on shortfall (shared helper — see calculateFromShortfall)
      const nominalInterestCents =
        shortfallCents > 0
          ? calculateSgcNominalInterestCents(
              shortfallCents,
              this.config.nominalInterestRate,
              interestDays,
            )
          : 0;

      employeeBreakdown.push({
        employeeId: emp.employeeId,
        requiredCents,
        actualCents: emp.actualContributedCents,
        shortfallCents,
        nominalInterestCents,
      });
    }

    const employeesWithShortfall = employeeBreakdown.filter((e) => e.shortfallCents > 0);
    const totalShortfallCents = employeesWithShortfall.reduce(
      (sum, e) => sum + e.shortfallCents,
      0,
    );
    const totalNominalInterestCents = employeesWithShortfall.reduce(
      (sum, e) => sum + e.nominalInterestCents,
      0,
    );
    const adminFeeCents = employeesWithShortfall.length * this.config.adminFeePerEmployeeCents;

    return {
      totalShortfallCents,
      totalNominalInterestCents,
      adminFeeCents,
      totalSgcCents: totalShortfallCents + totalNominalInterestCents + adminFeeCents,
      employeesWithShortfall: employeesWithShortfall.length,
      interestDays,
      nominalInterestRate: this.config.nominalInterestRate,
      employeeBreakdown,
    };
  }

  /**
   * Calculate SGC for a single known shortfall (no per-employee data).
   *
   * Canonical implementation of the former
   * `SuperCalculator.calculateSgCharge` shape: one employee with a
   * shortfall, interest from `daysOverdue`, one admin fee. Use this when
   * only the aggregate shortfall is known; prefer `calculate()` when
   * per-employee salary & wages are available.
   */
  calculateFromShortfall(input: SgcSingleShortfallInput): SgcSingleShortfallResult {
    if (input.shortfallCents < 0) {
      throw new SgcCalculationError('Shortfall cannot be negative');
    }
    if (input.daysOverdue < 0) {
      throw new SgcCalculationError('Days overdue cannot be negative');
    }

    const nominalInterestCents =
      input.shortfallCents > 0
        ? calculateSgcNominalInterestCents(
            input.shortfallCents,
            this.config.nominalInterestRate,
            input.daysOverdue,
          )
        : 0;
    // One employee with a shortfall: a single admin fee. (Zero shortfall
    // means no employee has a shortfall, so no fee — matching calculate().)
    const adminFeeCents =
      input.shortfallCents > 0 ? this.config.adminFeePerEmployeeCents : 0;

    return {
      shortfallCents: input.shortfallCents,
      nominalInterestCents,
      adminFeeCents,
      totalChargeCents: input.shortfallCents + nominalInterestCents + adminFeeCents,
    };
  }
}
