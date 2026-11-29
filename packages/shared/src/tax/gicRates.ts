// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO General Interest Charge (GIC) quarterly rates
 *
 * The GIC rate is reset every calendar quarter by the ATO (TAA 1953 s 8AAD:
 * 90-day bank accepted bill rate + 7 percentage points). A single hardcoded
 * annual rate is therefore wrong for every quarter except the one it was
 * copied from — which is how the codebase ended up charging 11.22%
 * (which matches no published quarter) for debts in Oct–Dec 2026, when
 * the ATO rate was 11.51%.
 *
 * This table is the single source of truth for GIC rates in the codebase.
 * Every entry is an ATO-published quarterly rate, copied verbatim from the
 * ATO "General interest charge (GIC) rates" page (QC16145, published
 * 4 September 2026, read 29 November 2026):
 * https://www.ato.gov.au/tax-rates-and-codes/general-interest-charge-rates
 *
 * Note on the old hardcoded 11.22%: it matches NO ATO-published quarter
 * (Jan–Mar 2026 was 10.65%). An earlier comment in this file and in
 * routes/obligations.ts wrongly called 11.22% "the Jan–Mar 2026 rate".
 *
 * Rules for maintaining this table:
 * - Add a new entry when the ATO publishes the next quarter's rate
 *   (generally ~2 weeks before the quarter starts). Never extrapolate,
 *   carry forward, or guess a rate: a missing quarter must surface as
 *   "rate not yet published" to the caller, never as a stale rate.
 * - Daily rates are the ATO-published daily rates, NOT annualRate / 365
 *   recomputed here (they agree to 8 decimal places, but the published
 *   figure is authoritative).
 * - The ATO monitor (atoMonitorService) watches the GIC rates page so a
 *   new quarterly rate raises an alert instead of ageing silently.
 *
 * @module @clearcompliance/shared
 */

/**
 * One quarter of ATO-published GIC rates.
 */
export interface GicQuarterlyRate {
  /** First day of the quarter (YYYY-MM-DD, inclusive) */
  effectiveFrom: string;
  /** Last day of the quarter (YYYY-MM-DD, inclusive) */
  effectiveTo: string;
  /** Annual GIC rate as a decimal (e.g. 0.1151 = 11.51%) */
  annualRate: number;
  /** ATO-published daily GIC rate as a decimal (e.g. 0.0003153425) */
  dailyRate: number;
}

/** ATO page these rates are copied from (QC16145). */
export const ATO_GIC_RATES_URL =
  'https://www.ato.gov.au/tax-rates-and-codes/general-interest-charge-rates';

/**
 * ATO-published GIC rates, oldest first.
 *
 * 2025-26 (complete year) and 2026-27 to date. The Jan–Mar 2027 rate had
 * NOT been published when this table was written (29 November 2026) and
 * is deliberately absent: {@link getGicRateForDate} returns `undefined`
 * for it so callers fail loudly instead of charging a stale rate.
 */
export const ATO_GIC_QUARTERLY_RATES: GicQuarterlyRate[] = [
  {
    effectiveFrom: '2025-07-01',
    effectiveTo: '2025-09-30',
    annualRate: 0.1078,
    dailyRate: 0.0002953425,
  },
  {
    effectiveFrom: '2025-10-01',
    effectiveTo: '2025-12-31',
    annualRate: 0.1061,
    dailyRate: 0.0002906849,
  },
  {
    effectiveFrom: '2026-01-01',
    effectiveTo: '2026-03-31',
    annualRate: 0.1065,
    dailyRate: 0.0002917808,
  },
  {
    effectiveFrom: '2026-04-01',
    effectiveTo: '2026-06-30',
    annualRate: 0.1096,
    dailyRate: 0.000300274,
  },
  {
    effectiveFrom: '2026-07-01',
    effectiveTo: '2026-09-30',
    annualRate: 0.1143,
    dailyRate: 0.0003131507,
  },
  {
    effectiveFrom: '2026-10-01',
    effectiveTo: '2026-12-31',
    annualRate: 0.1151,
    dailyRate: 0.0003153425,
  },
];

/**
 * Find the ATO-published GIC rate for a calendar date.
 *
 * @param date - Date to look up (time component ignored; UTC date used)
 * @param rates - Rate table to search (defaults to {@link ATO_GIC_QUARTERLY_RATES})
 * @returns The quarter's rate, or `undefined` when the ATO has not
 *   published a rate covering that date. Callers MUST NOT fall back to
 *   another quarter's rate: surface "rate not yet published" instead.
 */
export function getGicRateForDate(
  date: Date,
  rates: GicQuarterlyRate[] = ATO_GIC_QUARTERLY_RATES,
): GicQuarterlyRate | undefined {
  const dateStr = date.toISOString().split('T')[0] as string;
  return rates.find((r) => dateStr >= r.effectiveFrom && dateStr <= r.effectiveTo);
}

/**
 * Find the ATO-published GIC rate in force right now.
 *
 * @param asAt - Reference date (defaults to now)
 * @returns The current quarter's rate, or `undefined` when the ATO has
 *   not yet published the rate for the current quarter.
 */
export function getCurrentGicRate(asAt: Date = new Date()): GicQuarterlyRate | undefined {
  return getGicRateForDate(asAt);
}

/**
 * Shortfall Interest Charge (SIC) quarterly rates.
 *
 * SIC applies where a taxpayer's assessment is amended and the ATO
 * charges interest on the shortfall. By statute SIC is GIC less 4
 * percentage points (TAA 1953 s 8AAD / Sch 1 — SIC = GIC − 4pp), and
 * the ATO publishes SIC rates quarterly alongside the GIC rates.
 *
 * VERIFICATION STATUS — SECONDARY-VERIFIED: these rows are derived
 * from the ATO-published GIC table above as GIC − 4pp (daily rate =
 * annual / 365, rounded to 10 decimal places, the same convention the
 * ATO-published GIC daily rates follow). The ATO SIC page itself has
 * NOT been opened to confirm these figures verbatim. Do not present
 * them as ATO-verified; confirm against the ATO page before using them
 * for a real shortfall, and update this comment when that check is done.
 */
export interface SicQuarterlyRate {
  /** First day of the quarter (YYYY-MM-DD, inclusive) */
  effectiveFrom: string;
  /** Last day of the quarter (YYYY-MM-DD, inclusive) */
  effectiveTo: string;
  /** Annual SIC rate as a decimal (e.g. 0.0751 = 7.51%) */
  annualRate: number;
  /** Daily SIC rate as a decimal (annual / 365, 10dp) */
  dailyRate: number;
}

/**
 * SIC rates, oldest first — GIC less 4 percentage points, same
 * quarters as {@link ATO_GIC_QUARTERLY_RATES}. Deliberately absent
 * after 31 Dec 2026, like the GIC table: a missing quarter must
 * surface as "rate not yet published", never as a stale rate.
 */
export const ATO_SIC_QUARTERLY_RATES: SicQuarterlyRate[] = [
  { effectiveFrom: '2025-07-01', effectiveTo: '2025-09-30', annualRate: 0.0678, dailyRate: 0.0001857534 },
  { effectiveFrom: '2025-10-01', effectiveTo: '2025-12-31', annualRate: 0.0661, dailyRate: 0.0001810959 },
  { effectiveFrom: '2026-01-01', effectiveTo: '2026-03-31', annualRate: 0.0665, dailyRate: 0.0001821918 },
  { effectiveFrom: '2026-04-01', effectiveTo: '2026-06-30', annualRate: 0.0696, dailyRate: 0.0001906849 },
  { effectiveFrom: '2026-07-01', effectiveTo: '2026-09-30', annualRate: 0.0743, dailyRate: 0.0002035616 },
  { effectiveFrom: '2026-10-01', effectiveTo: '2026-12-31', annualRate: 0.0751, dailyRate: 0.0002057534 },
];

/**
 * Find the SIC rate for a calendar date.
 *
 * @param date - Date to look up (time component ignored; UTC date used)
 * @param rates - Rate table to search (defaults to {@link ATO_SIC_QUARTERLY_RATES})
 * @returns The quarter's rate, or `undefined` when no rate covers that
 *   date. Callers MUST NOT fall back to another quarter's rate.
 */
export function getSicRateForDate(
  date: Date,
  rates: SicQuarterlyRate[] = ATO_SIC_QUARTERLY_RATES,
): SicQuarterlyRate | undefined {
  const dateStr = date.toISOString().split('T')[0] as string;
  return rates.find((r) => dateStr >= r.effectiveFrom && dateStr <= r.effectiveTo);
}

/**
 * Find the SIC rate in force right now.
 *
 * @param asAt - Reference date (defaults to now)
 * @returns The current quarter's rate, or `undefined` when no rate is
 *   published for the current quarter.
 */
export function getCurrentSicRate(asAt: Date = new Date()): SicQuarterlyRate | undefined {
  return getSicRateForDate(asAt);
}
