// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * GIC Calculator Service
 *
 * Calculates the General Interest Charge (GIC) per ATO formula.
 *
 * ATO rules (see ATO "General interest charge (GIC) rates", QC16145):
 * - Daily GIC rate = annual rate / 365
 * - GIC is worked out DAILY on a COMPOUNDING basis — each day's
 *   interest accrues on principal plus interest already accrued.
 * - The annual rate is reset every calendar quarter, so a debt spanning
 *   a quarter boundary accrues at each quarter's own published rate.
 *
 * This service previously compounded QUARTERLY (accrued GIC added to the
 * balance only at 31 Mar / 30 Jun / 30 Sep / 31 Dec) and took its
 * default rate from the au-2025 plugin's single hardcoded 11.22%
 * (the Jan–Mar 2026 rate) — wrong in both method and rate for any
 * debt after 31 March 2026. Both are fixed here: daily compounding
 * against the ATO-published quarterly rate table
 * (`@clearcompliance/shared` gicRates). A date range reaching into a
 * quarter whose rate the ATO has not published yet throws instead of
 * silently charging a stale rate.
 *
 * @see https://www.ato.gov.au/tax-rates-and-codes/general-interest-charge-rates
 * @module @clearcompliance/api-gateway
 */

import {
  ATO_GIC_QUARTERLY_RATES,
  getGicRateForDate,
  type GicQuarterlyRate,
} from '@clearcompliance/shared';

/**
 * Result of a GIC calculation
 */
export interface GicResult {
  /** Daily GIC rate applied (first segment's rate when several apply) */
  dailyRate: number;
  /** Number of days between start and end dates */
  days: number;
  /** Total GIC amount in cents (rounded to nearest cent) */
  gicCents: number;
  /** Annual rate used for calculation (first segment's rate when several apply) */
  annualRate: number;
  /** Whether daily compounding was applied (true whenever days > 0) */
  compounded: boolean;
  /** Breakdown by compounding period (one entry per calendar quarter, plus a final entry) */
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
 * Resolve the GIC rate for a date.
 *
 * An explicit override always wins. Otherwise the ATO-published rate
 * for the quarter containing the date is used. When the ATO has not
 * published that quarter's rate yet, this throws — callers must not
 * fall back to another quarter's rate.
 */
function resolveRate(date: Date, annualRateOverride?: number): GicQuarterlyRate {
  if (annualRateOverride !== undefined) {
    return {
      effectiveFrom: date.toISOString().slice(0, 10),
      effectiveTo: date.toISOString().slice(0, 10),
      annualRate: annualRateOverride,
      dailyRate: annualRateOverride / 365,
    };
  }

  const rate = getGicRateForDate(date, ATO_GIC_QUARTERLY_RATES);
  if (!rate) {
    throw new Error(
      `No published GIC rate for ${date.toISOString().slice(0, 10)}: ` +
        `the ATO has not published the rate for that quarter yet. ` +
        `Do not substitute another quarter's rate.`,
    );
  }
  return rate;
}

/**
 * Calculate the number of days between two dates.
 */
function daysBetween(start: Date, end: Date): number {
  const msPerDay = 86400000;
  return Math.round((end.getTime() - start.getTime()) / msPerDay);
}

/**
 * Split a date range into calendar-quarter segments.
 * Each segment is [start, end) with end exclusive; segments abut.
 */
function splitIntoQuarters(start: Date, end: Date): Array<{ start: Date; end: Date }> {
  const segments: Array<{ start: Date; end: Date }> = [];
  let cursor = new Date(start.getTime());

  while (cursor < end) {
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const quarterStartMonth = Math.floor(month / 3) * 3;
    const nextQuarter = new Date(Date.UTC(year, quarterStartMonth + 3, 1));
    const segmentEnd = nextQuarter < end ? nextQuarter : new Date(end.getTime());
    segments.push({ start: new Date(cursor.getTime()), end: segmentEnd });
    cursor = segmentEnd;
  }

  return segments;
}

/**
 * GIC Calculator Service
 *
 * Calculates General Interest Charge per ATO formula with daily
 * compounding, applying each calendar quarter's published rate.
 */
export class GicCalculatorService {
  /**
   * Calculate GIC on a principal amount over a date range.
   *
   * Daily compounding per ATO rules: GIC accrued each day is added to
   * the balance, so subsequent days accrue on the compounded total.
   * When no explicit rate is given, the range is split at quarter
   * boundaries and each quarter's ATO-published daily rate is applied
   * to its segment.
   *
   * @param principalCents - The outstanding tax debt in cents
   * @param startDate - Start date (typically the day after due date)
   * @param endDate - End date (typically the payment date)
   * @param annualRate - Optional explicit annual GIC rate override.
   *   When omitted, the ATO-published quarterly rates are used.
   * @returns GIC calculation result
   * @throws Error if any quarter in the range has no published rate yet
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

    const firstRate = resolveRate(startDate, annualRate);
    const totalDays = daysBetween(startDate, endDate);

    if (endDate <= startDate) {
      return {
        dailyRate: firstRate.dailyRate,
        days: 0,
        gicCents: 0,
        annualRate: firstRate.annualRate,
        compounded: false,
      };
    }

    // With an explicit override, one rate applies to the whole range.
    // Otherwise split at quarter boundaries and use each quarter's rate.
    const segments =
      annualRate !== undefined
        ? [{ start: startDate, end: endDate }]
        : splitIntoQuarters(startDate, endDate);

    const periods: GicResult['periods'] = [];
    let runningBalance = principalCents;
    let totalGicCents = 0;

    for (const segment of segments) {
      const rate = resolveRate(segment.start, annualRate);
      const periodDays = daysBetween(segment.start, segment.end);
      if (periodDays <= 0) continue;

      const periodGic = Math.round(
        runningBalance * (Math.pow(1 + rate.dailyRate, periodDays) - 1),
      );
      totalGicCents += periodGic;

      periods.push({
        periodStart: segment.start.toISOString().slice(0, 10),
        periodEnd: segment.end.toISOString().slice(0, 10),
        days: periodDays,
        openingBalanceCents: runningBalance,
        gicCents: periodGic,
        closingBalanceCents: runningBalance + periodGic,
      });

      // Compound daily: accrued GIC joins the balance for later segments.
      runningBalance += periodGic;
    }

    return {
      dailyRate: firstRate.dailyRate,
      days: totalDays,
      gicCents: totalGicCents,
      annualRate: firstRate.annualRate,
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
    const firstRate = resolveRate(dueDate, annualRate);

    if (paymentDate <= dueDate) {
      return {
        dailyRate: firstRate.dailyRate,
        days: 0,
        gicCents: 0,
        annualRate: firstRate.annualRate,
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
