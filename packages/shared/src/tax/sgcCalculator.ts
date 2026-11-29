// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Super Guarantee Charge (SGC) Calculator — OLD REGIME ONLY
 *
 * Calculates the SGC payable when an employer fails to pay the minimum
 * super guarantee amount by the quarterly due date.
 *
 * SGC = shortfall amount + nominal interest (10% p.a.) + admin fee ($20/employee)
 *
 * Key rules (OLD regime, quarters ending on or before 30 June 2026):
 * - Shortfall is calculated on salary & wages (not OTE cap)
 * - Nominal interest runs from start of quarter to lodgment date
 * - Admin fee is per employee with a shortfall
 * - SGC is NOT tax deductible (unlike normal super contributions)
 *
 * From 1 July 2026 (Payday Super) this regime ENDED: the SGC
 * statement was abolished and the new SGC is shortfall + notional
 * earnings at the GIC rate (daily compounding) + an administrative
 * uplift starting at 60% (reducible by VDS / clean history), and IS
 * tax-deductible. See `./paydaySuper.js`. This class REFUSES quarters
 * starting on or after 1 July 2026 — do not extend it to the new
 * regime; use `calculateNewSgc` instead.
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
 * Error thrown when SGC calculation fails
 */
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
   * Calculate SGC for a quarter — OLD REGIME ONLY.
   *
   * Refuses quarters starting on or after 1 July 2026: the old SGC
   * regime (10% nominal interest + $20/employee + SGC statement)
   * ended on 30 June 2026. Use `calculateNewSgc` from
   * `./paydaySuper.js` for post-1-July-2026 shortfalls.
   *
   * @param input - Calculation input with per-employee data
   * @returns Calculation result with full SGC breakdown
   */
  calculate(input: SgcInput): SgcResult {
    if (input.quarterStartDate.getTime() >= new Date('2026-07-01T00:00:00Z').getTime()) {
      throw new SgcCalculationError(
        'Old-regime SGC applies only to quarters starting before 1 July 2026. ' +
          'From 1 July 2026 (Payday Super) the SGC statement was abolished and the new SGC is ' +
          'shortfall + notional earnings at the GIC rate (daily compounding) + administrative ' +
          'uplift — use calculateNewSgc from ./paydaySuper.js.',
      );
    }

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

    const dailyRate = this.config.nominalInterestRate / 365;

    const employeeBreakdown: SgcEmployeeResult[] = [];

    for (const emp of input.employees) {
      if (emp.salaryAndWagesCents < 0) {
        throw new SgcCalculationError(`Salary cannot be negative for employee ${emp.employeeId}`);
      }

      // Shortfall is based on salary & wages (not OTE cap) per SGC rules
      const requiredCents = Math.round(emp.salaryAndWagesCents * emp.sgRate);
      const shortfallCents = Math.max(0, requiredCents - emp.actualContributedCents);

      // Nominal interest on shortfall
      const nominalInterestCents =
        shortfallCents > 0 ? Math.round(shortfallCents * dailyRate * interestDays) : 0;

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
}
