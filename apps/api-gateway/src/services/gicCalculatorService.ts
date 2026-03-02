// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * GIC Calculator Service
 *
 * Calculates the General Interest Charge (GIC) per ATO formula.
 *
 * The GIC applies when tax debts are paid late. Per ATO rules:
 * - Daily GIC rate = annual rate / 365
 * - GIC compounds quarterly (end of each calendar quarter)
 * - Compounding dates: 31 Mar, 30 Jun, 30 Sep, 31 Dec
 *
 * Default rate sourced from au-2025 plugin penaltyConfig (11.22% for Q3 2025-26).
 *
 * @see https://www.ato.gov.au/rates/general-interest-charge-(gic)-rates/
 * @module @clearcompliance/api-gateway
 */

import { pluginLoader, au2025Plugin } from '@clearcompliance/plugins';

// Ensure the plugin is registered
if (!pluginLoader.has('au-2025')) {
  pluginLoader.register(au2025Plugin);
}

/**
 * Result of a GIC calculation
 */
export interface GicResult {
  /** Daily GIC rate applied */
  dailyRate: number;
  /** Number of days between start and end dates */
  days: number;
  /** Total GIC amount in cents (rounded to nearest cent) */
  gicCents: number;
  /** Annual rate used for calculation */
  annualRate: number;
  /** Whether quarterly compounding was applied */
  compounded: boolean;
  /** Breakdown by compounding period (if compounded) */
  periods?: Array<{
    periodStart: string;
    periodEnd: string;
    days: number;
    openingBalanceCents: number;
    gicCents: number;
    closingBalanceCents: number;
  }>;
}

/**
 * Result of a GIC calculation on a late BAS payment
 */
export interface LateBASGicResult extends GicResult {
  /** Original BAS amount in cents */
  basAmountCents: number;
  /** BAS due date */
  dueDate: string;
  /** Date payment was (or will be) made */
  paymentDate: string;
  /** Total amount owing (principal + GIC) */
  totalOwingCents: number;
}

/**
 * Get the default GIC annual rate from the current plugin config.
 */
function getDefaultAnnualRate(): number {
  const plugin = pluginLoader.getEffective('AU', new Date());
  if (plugin?.penaltyConfig) {
    return plugin.penaltyConfig.gicAnnualRate;
  }
  // Fallback to au-2025 plugin directly
  return au2025Plugin.penaltyConfig!.gicAnnualRate;
}

/**
 * Get the quarterly compounding boundary dates between two dates.
 * ATO compounds GIC on: 31 Mar, 30 Jun, 30 Sep, 31 Dec.
 */
function getQuarterEndsBetween(startDate: Date, endDate: Date): Date[] {
  const quarterEnds: Date[] = [];
  const year = startDate.getFullYear();

  // Generate all quarter-ends for a range of years
  for (let y = year - 1; y <= endDate.getFullYear() + 1; y++) {
    quarterEnds.push(
      new Date(Date.UTC(y, 2, 31)), // 31 Mar
      new Date(Date.UTC(y, 5, 30)), // 30 Jun
      new Date(Date.UTC(y, 8, 30)), // 30 Sep
      new Date(Date.UTC(y, 11, 31)), // 31 Dec
    );
  }

  // Filter to those strictly between start and end (exclusive of start, inclusive before end)
  return quarterEnds
    .filter((d) => d > startDate && d < endDate)
    .sort((a, b) => a.getTime() - b.getTime());
}

/**
 * Calculate the number of days between two dates.
 */
function daysBetween(start: Date, end: Date): number {
  const msPerDay = 86400000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

/**
 * GIC Calculator Service
 *
 * Calculates General Interest Charge per ATO formula with quarterly compounding.
 */
export class GicCalculatorService {
  /**
   * Calculate GIC on a principal amount over a date range.
   *
   * Applies quarterly compounding per ATO rules: GIC accrued during a quarter
   * is added to the principal at each quarter-end boundary (31 Mar, 30 Jun,
   * 30 Sep, 31 Dec), and subsequent GIC accrues on the compounded total.
   *
   * @param principalCents - The outstanding tax debt in cents
   * @param startDate - Start date (typically the day after due date)
   * @param endDate - End date (typically the payment date)
   * @param annualRate - Annual GIC rate as decimal (default: from plugin config)
   * @returns GIC calculation result
   */
  calculateGic(
    principalCents: number,
    startDate: Date,
    endDate: Date,
    annualRate?: number,
  ): GicResult {
    if (principalCents < 0) {
      throw new Error('Principal amount must be non-negative');
    }

    if (endDate <= startDate) {
      return {
        dailyRate: 0,
        days: 0,
        gicCents: 0,
        annualRate: annualRate ?? getDefaultAnnualRate(),
        compounded: false,
      };
    }

    const rate = annualRate ?? getDefaultAnnualRate();
    const dailyRate = rate / 365;
    const totalDays = daysBetween(startDate, endDate);

    // Get quarter-end boundaries within the date range for compounding
    const quarterEnds = getQuarterEndsBetween(startDate, endDate);

    if (quarterEnds.length === 0) {
      // No compounding boundaries — simple daily interest
      const gicCents = Math.round(principalCents * dailyRate * totalDays);
      return {
        dailyRate,
        days: totalDays,
        gicCents,
        annualRate: rate,
        compounded: false,
      };
    }

    // Compound at each quarter boundary
    const periods: GicResult['periods'] = [];
    let runningBalance = principalCents;
    let periodStart = startDate;
    let totalGicCents = 0;

    const allBoundaries = [...quarterEnds, endDate];

    for (const boundary of allBoundaries) {
      const periodDays = daysBetween(periodStart, boundary);
      if (periodDays <= 0) continue;

      const periodGic = runningBalance * dailyRate * periodDays;
      const periodGicRounded = Math.round(periodGic);
      totalGicCents += periodGicRounded;

      periods.push({
        periodStart: periodStart.toISOString().slice(0, 10),
        periodEnd: boundary.toISOString().slice(0, 10),
        days: periodDays,
        openingBalanceCents: runningBalance,
        gicCents: periodGicRounded,
        closingBalanceCents: runningBalance + periodGicRounded,
      });

      // Compound: add accrued GIC to the running balance (only at quarter ends, not at final date)
      if (boundary < endDate) {
        runningBalance += periodGicRounded;
      }

      periodStart = boundary;
    }

    return {
      dailyRate,
      days: totalDays,
      gicCents: totalGicCents,
      annualRate: rate,
      compounded: true,
      periods,
    };
  }

  /**
   * Calculate GIC on a late BAS payment.
   *
   * Convenience method that takes a BAS amount and due date,
   * and calculates the GIC from the day after the due date
   * to the payment date.
   *
   * @param basAmountCents - The BAS amount that was paid late (in cents)
   * @param dueDate - The original BAS due date
   * @param paymentDate - The actual or projected payment date
   * @param annualRate - Optional override for the annual GIC rate
   * @returns Late BAS GIC calculation result
   */
  calculateLateBASGic(
    basAmountCents: number,
    dueDate: Date,
    paymentDate: Date,
    annualRate?: number,
  ): LateBASGicResult {
    if (paymentDate <= dueDate) {
      const rate = annualRate ?? getDefaultAnnualRate();
      return {
        dailyRate: rate / 365,
        days: 0,
        gicCents: 0,
        annualRate: rate,
        compounded: false,
        basAmountCents,
        dueDate: dueDate.toISOString().slice(0, 10),
        paymentDate: paymentDate.toISOString().slice(0, 10),
        totalOwingCents: basAmountCents,
      };
    }

    // GIC starts the day after the due date
    const gicStartDate = new Date(dueDate);
    gicStartDate.setDate(gicStartDate.getDate() + 1);

    const gicResult = this.calculateGic(basAmountCents, gicStartDate, paymentDate, annualRate);

    return {
      ...gicResult,
      basAmountCents,
      dueDate: dueDate.toISOString().slice(0, 10),
      paymentDate: paymentDate.toISOString().slice(0, 10),
      totalOwingCents: basAmountCents + gicResult.gicCents,
    };
  }
}
