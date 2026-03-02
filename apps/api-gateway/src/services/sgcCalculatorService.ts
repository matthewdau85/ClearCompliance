// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * SGC Calculator Service
 *
 * Calculates the Super Guarantee Charge (SGC) for late or missing
 * superannuation guarantee payments.
 *
 * The SGC is a non-deductible charge that applies when employers:
 * - Fail to pay enough super by the quarterly due date
 * - Pay super late (even if the correct amount)
 *
 * SGC components per ATO rules:
 * 1. Shortfall amount (SG that should have been paid, calculated on salary/wages not OTE)
 * 2. Nominal interest on the shortfall (10% p.a. from quarter due date to lodgment date)
 * 3. Administration fee ($20 per employee per quarter)
 *
 * Note: Unlike the standard SG calculation (based on OTE), the SGC shortfall
 * is based on salary and wages. The SGC is NOT tax deductible.
 *
 * Default rates sourced from au-2025 plugin penaltyConfig.
 *
 * @see https://www.ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/the-super-guarantee-charge
 * @module @clearcompliance/api-gateway
 */

import { pluginLoader, au2025Plugin } from '@clearcompliance/plugins';

// Ensure the plugin is registered
if (!pluginLoader.has('au-2025')) {
  pluginLoader.register(au2025Plugin);
}

/**
 * Input parameters for SGC calculation
 */
export interface SgcCalculationParams {
  /** The super shortfall amount in cents (SG that should have been paid but wasn't) */
  shortfallCents: number;
  /** Number of employees affected in the quarter */
  employeeCount: number;
  /** Due date for the quarterly super payment (28th of month after quarter end) */
  dueDate: Date;
  /** Actual or projected payment/lodgment date */
  paymentDate: Date;
  /** Optional override for nominal interest rate (default: 10% p.a.) */
  nominalInterestRate?: number;
  /** Optional override for admin fee per employee in cents (default: $20 = 2000 cents) */
  adminFeePerEmployeeCents?: number;
}

/**
 * Result of an SGC calculation
 */
export interface SgcResult {
  /** The original shortfall amount in cents */
  shortfallCents: number;
  /** Nominal interest charged on the shortfall in cents */
  interestCents: number;
  /** Administration fee in cents ($20 per employee per quarter) */
  adminFeeCents: number;
  /** Total SGC payable in cents (shortfall + interest + admin fee) */
  totalSgcCents: number;
  /** Number of employees included */
  employeeCount: number;
  /** Number of days interest was charged */
  interestDays: number;
  /** Nominal interest rate used (as decimal) */
  nominalInterestRate: number;
  /** Admin fee per employee used (in cents) */
  adminFeePerEmployeeCents: number;
  /** Due date used */
  dueDate: string;
  /** Payment/lodgment date used */
  paymentDate: string;
}

/**
 * Get the default nominal interest rate from the current plugin config.
 */
function getDefaultNominalInterestRate(): number {
  const plugin = pluginLoader.getEffective('AU', new Date());
  if (plugin?.penaltyConfig) {
    return plugin.penaltyConfig.sgcNominalInterestRate;
  }
  return au2025Plugin.penaltyConfig!.sgcNominalInterestRate;
}

/**
 * Get the default admin fee per employee from the current plugin config.
 */
function getDefaultAdminFeePerEmployeeCents(): number {
  const plugin = pluginLoader.getEffective('AU', new Date());
  if (plugin?.penaltyConfig) {
    return plugin.penaltyConfig.sgcAdminFeePerEmployeeCents;
  }
  return au2025Plugin.penaltyConfig!.sgcAdminFeePerEmployeeCents;
}

/**
 * Calculate the number of days between two dates.
 */
function daysBetween(start: Date, end: Date): number {
  const msPerDay = 86400000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

/**
 * SGC Calculator Service
 *
 * Calculates Super Guarantee Charge for late/missing super payments.
 */
export class SgcCalculatorService {
  /**
   * Calculate the Super Guarantee Charge.
   *
   * SGC = shortfall + nominal interest + administration fee
   *
   * Nominal interest accrues daily from the quarter due date to the
   * date the SGC statement is lodged (or payment date).
   * Rate: 10% per annum (ATO standard).
   *
   * Admin fee: $20 per employee per quarter.
   *
   * @param params - SGC calculation parameters
   * @returns SGC calculation result
   */
  calculateSgc(params: SgcCalculationParams): SgcResult {
    const { shortfallCents, employeeCount, dueDate, paymentDate } = params;

    if (shortfallCents < 0) {
      throw new Error('Shortfall amount must be non-negative');
    }

    if (employeeCount < 0 || !Number.isInteger(employeeCount)) {
      throw new Error('Employee count must be a non-negative integer');
    }

    const nominalInterestRate = params.nominalInterestRate ?? getDefaultNominalInterestRate();
    const adminFeePerEmployee =
      params.adminFeePerEmployeeCents ?? getDefaultAdminFeePerEmployeeCents();

    // Calculate nominal interest
    // Interest accrues from the due date to the payment/lodgment date
    let interestDays = 0;
    let interestCents = 0;

    if (paymentDate > dueDate && shortfallCents > 0) {
      interestDays = daysBetween(dueDate, paymentDate);
      // Daily interest = annual rate / 365, applied to shortfall
      const dailyRate = nominalInterestRate / 365;
      interestCents = Math.round(shortfallCents * dailyRate * interestDays);
    }

    // Calculate administration fee
    const adminFeeCents = employeeCount * adminFeePerEmployee;

    // Total SGC
    const totalSgcCents = shortfallCents + interestCents + adminFeeCents;

    return {
      shortfallCents,
      interestCents,
      adminFeeCents,
      totalSgcCents,
      employeeCount,
      interestDays,
      nominalInterestRate,
      adminFeePerEmployeeCents: adminFeePerEmployee,
      dueDate: dueDate.toISOString().slice(0, 10),
      paymentDate: paymentDate.toISOString().slice(0, 10),
    };
  }
}
