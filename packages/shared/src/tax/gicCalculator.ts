// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * General Interest Charge (GIC) Calculator
 *
 * Calculates GIC on unpaid tax debts per TAA 1953 s 8AAD.
 *
 * ATO method (see ATO "General interest charge (GIC) rates", QC16145):
 * - GIC is worked out DAILY on a COMPOUNDING basis: each day's interest
 *   accrues on the principal plus interest already accrued.
 * - The annual rate is reset every calendar quarter. A debt spanning a
 *   quarter boundary accrues at each quarter's own published daily rate.
 *
 * Two defects this file previously had, both fixed here:
 * 1. `compoundDaily` defaulted to `false` (simple interest), so the
 *    default calculation understated GIC — while the API-layer service
 *    compounded quarterly and this file's own header claimed "compounded
 *    daily". The default is now daily compounding, matching the ATO.
 *    Callers that explicitly need simple interest can still pass
 *    `compoundDaily: false`.
 * 2. There was no way to use the right rate for the right quarter: the
 *    calculator took a single rate. `calculateBetweenDates` now accepts
 *    the quarterly rate table (see `./gicRates.js`) and segments the
 *    period at quarter boundaries, applying each quarter's published
 *    daily rate. A date range reaching into a quarter whose rate the ATO
 *    has not published throws instead of silently using a stale rate.
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

import {
  ATO_GIC_QUARTERLY_RATES,
  getGicRateForDate,
  type GicQuarterlyRate,
} from './gicRates.js';

/**
 * GIC configuration interface
 * (Mirrors plugin PenaltyConfig GIC fields)
 */
export interface GicConfig {
  /** Annual GIC rate as decimal (e.g. 0.1151 = 11.51%) */
  annualRate: number;
  /** Daily GIC rate (annualRate / 365) */
  dailyRate: number;
  /**
   * Quarterly rate table to use for date-range calculations.
   * When provided, `calculateBetweenDates` applies each quarter's
   * published daily rate instead of this config's single rate.
   * Defaults to the ATO-published table when a table is needed and
   * none is supplied.
   */
  rates?: GicQuarterlyRate[];
}

/**
 * Input for GIC calculation
 */
export interface GicInput {
  /** Outstanding tax debt in cents */
  principalCents: number;
  /** Number of days overdue */
  daysOverdue: number;
  /**
   * Whether to compound daily (true) or use simple interest (false).
   * Defaults to true: the ATO works GIC out daily on a compounding
   * basis. Pass false only when simple interest is explicitly required.
   */
  compoundDaily?: boolean;
}

/**
 * One quarter's slice of a multi-quarter GIC calculation.
 */
export interface GicRatePeriod {
  /** First day of the slice (YYYY-MM-DD) */
  effectiveFrom: string;
  /** Last day of the slice (YYYY-MM-DD) */
  effectiveTo: string;
  /** Annual rate applied to this slice */
  annualRate: number;
  /** Number of days in this slice */
  days: number;
  /** GIC accrued in this slice, in cents */
  gicCents: number;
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
  /** Daily rate applied (first segment's rate when several apply) */
  dailyRate: number;
  /** Annual rate for reference (first segment's rate when several apply) */
  annualRate: number;
  /** Whether daily compounding was used */
  compounded: boolean;
  /** Per-quarter breakdown when more than one quarterly rate applied */
  ratePeriods?: GicRatePeriod[];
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
        compounded: input.compoundDaily ?? true,
      };
    }

    // ATO default: daily compounding. Simple interest only on explicit request.
    const compoundDaily = input.compoundDaily ?? true;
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
   * Calculate GIC between two dates, applying each calendar quarter's
   * own ATO-published daily rate.
   *
   * The period is split at quarter boundaries (1 Jan / 1 Apr / 1 Jul /
   * 1 Oct). Each segment compounds daily at its quarter's published
   * daily rate, and the accrued GIC compounds into the next segment's
   * balance. Each segment's GIC is rounded to the nearest cent.
   *
   * @param principalCents - Outstanding tax debt in cents
   * @param dueDate - Date the debt fell due (GIC runs from the next day)
   * @param asAtDate - Date to calculate GIC up to
   * @param rates - Quarterly rate table (defaults to ATO-published table)
   * @returns Calculation result with a per-quarter breakdown
   * @throws GicCalculationError if any quarter in the range has no
   *   published rate yet — the caller must not substitute a stale rate.
   */
  calculateBetweenDates(
    principalCents: number,
    dueDate: Date,
    asAtDate: Date,
    rates: GicQuarterlyRate[] = this.config.rates ?? ATO_GIC_QUARTERLY_RATES,
  ): GicResult {
    const msPerDay = 1000 * 60 * 60 * 24;
    const daysOverdue = Math.max(0, Math.floor((asAtDate.getTime() - dueDate.getTime()) / msPerDay));

    if (principalCents < 0) {
      throw new GicCalculationError('Principal cannot be negative');
    }

    if (principalCents === 0 || daysOverdue === 0) {
      const rate = getGicRateForDate(dueDate, rates);
      return {
        principalCents,
        gicAmountCents: 0,
        totalPayableCents: principalCents,
        daysOverdue,
        dailyRate: rate?.dailyRate ?? this.config.dailyRate,
        annualRate: rate?.annualRate ?? this.config.annualRate,
        compounded: true,
      };
    }

    // Split [dueDate, asAtDate] into calendar-quarter segments.
    const segments = this.splitIntoQuarters(dueDate, asAtDate);

    let runningBalance = principalCents;
    let totalGicCents = 0;
    const ratePeriods: GicRatePeriod[] = [];

    for (const segment of segments) {
      const rate = getGicRateForDate(segment.start, rates);
      if (!rate) {
        throw new GicCalculationError(
          `No published GIC rate for ${segment.start.toISOString().slice(0, 10)}: ` +
            `the ATO has not published the rate for that quarter yet. ` +
            `Do not substitute another quarter's rate.`,
        );
      }

      const segmentDays = Math.floor((segment.end.getTime() - segment.start.getTime()) / msPerDay);
      if (segmentDays <= 0) continue;

      const segmentGic = Math.round(
        runningBalance * (Math.pow(1 + rate.dailyRate, segmentDays) - 1),
      );
      totalGicCents += segmentGic;
      runningBalance += segmentGic;

      ratePeriods.push({
        effectiveFrom: segment.start.toISOString().slice(0, 10),
        effectiveTo: new Date(segment.end.getTime() - msPerDay).toISOString().slice(0, 10),
        annualRate: rate.annualRate,
        days: segmentDays,
        gicCents: segmentGic,
      });
    }

    return {
      principalCents,
      gicAmountCents: totalGicCents,
      totalPayableCents: principalCents + totalGicCents,
      daysOverdue,
      dailyRate: getGicRateForDate(dueDate, rates)?.dailyRate ?? this.config.dailyRate,
      annualRate: getGicRateForDate(dueDate, rates)?.annualRate ?? this.config.annualRate,
      compounded: true,
      ...(ratePeriods.length > 1 ? { ratePeriods } : {}),
    };
  }

  /**
   * Split a date range into calendar-quarter segments.
   * Each segment is [start, end) with end exclusive; segments abut.
   */
  private splitIntoQuarters(
    start: Date,
    end: Date,
  ): Array<{ start: Date; end: Date }> {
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
}
