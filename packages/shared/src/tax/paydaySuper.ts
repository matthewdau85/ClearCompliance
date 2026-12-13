// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Payday Super — new superannuation regime from 1 July 2026
 *
 * From 1 July 2026 employers must pay super on QUALIFYING EARNINGS
 * (not quarterly OTE) and the fund must RECEIVE it within 7 business
 * days after payday (20 business days for a new employee's first
 * contribution). The quarterly SG cycle ended 30 June 2026; the SBSCH
 * closed the same day.
 *
 * The Super Guarantee Charge also changed on 1 July 2026. The OLD
 * regime (shortfall + 10% nominal interest + $20/employee, SGC
 * statement, not deductible) applies ONLY to quarters ending on or
 * before 30 June 2026 — see `SgcCalculator`, which now refuses
 * post-30-June-2026 quarters. The NEW regime is:
 *
 *   new SGC = shortfall
 *           + notional earnings on the shortfall at the GIC rate,
 *             compounding daily
 *           + administrative uplift starting at 60%, reducible by a
 *             voluntary disclosure statement (VDS) and by a clean
 *             24-month history
 *
 * and the new SGC IS tax-deductible for quarters starting on or after
 * 1 July 2026 (GIC on late SGC and late-payment penalties are not).
 *
 * VERIFICATION STATUS — read before relying on this file:
 * - SG 12%, 7 business days, annual maximum contribution base
 *   $270,830 (2026-27): ATO-verified (ATO Payday Super guidance;
 *   ATO maximum contribution base page).
 * - VDS / clean-history uplift reductions (base 60%, VDS within
 *   30 days −40pp to a 20% floor, clean 24-month history −20pp to
 *   nil) and the 25% / 50% late-payment penalty: SECONDARY-VERIFIED
 *   ONLY (blind-spot review, Part 1 §1, 29 Nov 2026). Do NOT present
 *   them as ATO-verified. A registered tax adviser must confirm them
 *   before this calculator is used for a real shortfall.
 * - Notional-earnings start day: this calculator counts from the QE
 *   (payday) day to the as-at date. The ATO's exact start day for
 *   notional earnings under the new SGC has NOT been verified from an
 *   ATO source in this PR — confirm with a tax adviser.
 * - DPN "due day" for super: earlier of (a) the day after the 60-day
 *   period from the QE day, or (b) the day the SGC becomes payable
 *   under an ATO assessment. The day-counting in `dpnLockdownDueDay`
 *   (QE day + 61 days) is this PR's reading of that rule and needs
 *   adviser confirmation (off-by-one risk).
 * - Business days here are Monday–Friday. Public holidays are NOT
 *   modelled: a due date landing on a public holiday must be checked
 *   by the caller.
 *
 * Nothing in this file is tax advice. A tax adviser must sign off
 * before any figure it produces is relied on for a real payment.
 *
 * @module @clearcompliance/shared
 */

/** One day in milliseconds (UTC date arithmetic). */
const MS_PER_DAY = 1000 * 60 * 60 * 24;

/** SG rate from 1 July 2025 (unchanged by Payday Super). */
export const PAYDAY_SUPER_SG_RATE = 0.12;

/** Annual maximum contribution base for 2026-27, in cents. */
export const PAYDAY_SUPER_MCB_ANNUAL_CENTS_2026_27 = 27083000;

/** Business days after payday by which the fund must receive SG. */
export const PAYDAY_SUPER_DUE_BUSINESS_DAYS = 7;

/** Business days for a new employee's first contribution. */
export const PAYDAY_SUPER_FIRST_CONTRIBUTION_BUSINESS_DAYS = 20;

/**
 * SECONDARY-VERIFIED ONLY (see header): new-SGC administrative uplift.
 * Base uplift before any VDS / clean-history reduction.
 */
export const NEW_SGC_ADMIN_UPLIFT_BASE = 0.6;
/** SECONDARY-VERIFIED ONLY: VDS lodged within 30 days of the QE day. */
export const NEW_SGC_VDS_REDUCTION = 0.4;
/** SECONDARY-VERIFIED ONLY: floor on the uplift after a VDS reduction. */
export const NEW_SGC_VDS_UPLIFT_FLOOR = 0.2;
/** SECONDARY-VERIFIED ONLY: clean 24-month compliance history. */
export const NEW_SGC_CLEAN_HISTORY_REDUCTION = 0.2;
/** SECONDARY-VERIFIED ONLY: late-payment penalty if assessed SGC is unpaid 28 days after notice. */
export const NEW_SGC_LATE_PAYMENT_PENALTY_RATE = 0.25;
/** SECONDARY-VERIFIED ONLY: late-payment penalty on a repeat offence. */
export const NEW_SGC_LATE_PAYMENT_PENALTY_RATE_REPEAT = 0.5;
/** Days after the ATO notice before the late-payment penalty applies. */
export const NEW_SGC_LATE_PAYMENT_GRACE_DAYS = 28;

/**
 * Error thrown when a Payday Super calculation fails.
 */
export class PaydaySuperCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaydaySuperCalculationError';
  }
}

/**
 * Add (or subtract) business days (Monday–Friday) to a date.
 * Public holidays are NOT modelled — see the header note.
 */
export function addBusinessDays(date: Date, businessDays: number): Date {
  const result = new Date(date.getTime());
  const step = businessDays >= 0 ? 1 : -1;
  let remaining = Math.abs(businessDays);
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + step);
    const day = result.getUTCDay();
    if (day !== 0 && day !== 6) remaining -= 1;
  }
  return result;
}

/**
 * Whole days between two dates (end − start), UTC calendar days.
 */
export function wholeDaysBetween(start: Date, end: Date): number {
  return Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY);
}

// =============================================================================
// SG due on a payday (qualifying earnings, annual MCB)
// =============================================================================

export interface PaydaySgInput {
  /** Qualifying earnings for this payday, in cents. */
  qualifyingEarningsCents: number;
  /** Year-to-date qualifying earnings BEFORE this payday, in cents. */
  ytdQualifyingEarningsBeforeCents: number;
  /** SG rate (default 12%). */
  sgRate?: number;
  /** Annual maximum contribution base in cents (default $270,830, 2026-27). */
  mcbAnnualCents?: number;
}

export interface PaydaySgResult {
  /** Qualifying earnings for this payday, in cents. */
  qualifyingEarningsCents: number;
  /** Earnings actually subject to SG after the annual cap, in cents. */
  cappedBaseCents: number;
  /** SG due on this payday, in cents. */
  sgCents: number;
  /** SG rate applied. */
  rate: number;
  /** Whether the annual maximum contribution base capped this payday. */
  wasCapped: boolean;
  /** Year-to-date qualifying earnings AFTER this payday, in cents. */
  ytdQualifyingEarningsAfterCents: number;
  /** Annual maximum contribution base applied, in cents. */
  mcbAnnualCents: number;
}

/**
 * SG due on one payday under Payday Super.
 *
 * SG is 12% of qualifying earnings, capped by the ANNUAL maximum
 * contribution base applied to year-to-date qualifying earnings.
 * An employee whose earnings are lumpy within the year is NOT capped
 * per quarter: only the year-to-date total against $270,830 matters.
 */
export function calculatePaydaySg(input: PaydaySgInput): PaydaySgResult {
  const sgRate = input.sgRate ?? PAYDAY_SUPER_SG_RATE;
  const mcbAnnualCents = input.mcbAnnualCents ?? PAYDAY_SUPER_MCB_ANNUAL_CENTS_2026_27;

  if (input.qualifyingEarningsCents < 0) {
    throw new PaydaySuperCalculationError('Qualifying earnings cannot be negative');
  }
  if (input.ytdQualifyingEarningsBeforeCents < 0) {
    throw new PaydaySuperCalculationError('Year-to-date qualifying earnings cannot be negative');
  }
  if (sgRate < 0 || sgRate > 1) {
    throw new PaydaySuperCalculationError('SG rate must be between 0 and 1');
  }

  const headroomCents = Math.max(0, mcbAnnualCents - input.ytdQualifyingEarningsBeforeCents);
  const cappedBaseCents = Math.min(input.qualifyingEarningsCents, headroomCents);
  const wasCapped = cappedBaseCents < input.qualifyingEarningsCents;

  return {
    qualifyingEarningsCents: input.qualifyingEarningsCents,
    cappedBaseCents,
    sgCents: Math.round(cappedBaseCents * sgRate),
    rate: sgRate,
    wasCapped,
    ytdQualifyingEarningsAfterCents:
      input.ytdQualifyingEarningsBeforeCents + input.qualifyingEarningsCents,
    mcbAnnualCents,
  };
}

/**
 * Date by which the fund must receive SG for a payday.
 *
 * 7 business days after payday (20 for a new employee's first
 * contribution). Business days are Monday–Friday; public holidays
 * are NOT modelled.
 */
export function sgDueDate(payday: Date, isFirstContribution = false): Date {
  return addBusinessDays(
    payday,
    isFirstContribution
      ? PAYDAY_SUPER_FIRST_CONTRIBUTION_BUSINESS_DAYS
      : PAYDAY_SUPER_DUE_BUSINESS_DAYS,
  );
}

// =============================================================================
// New SGC (quarters starting on or after 1 July 2026)
// =============================================================================

export interface NewSgcInput {
  /** SG shortfall in cents (SG due but not received by the fund). */
  shortfallCents: number;
  /** QE day — the payday the qualifying earnings relate to. */
  qeDay: Date;
  /** Date to calculate notional earnings up to (default: today). */
  asAtDate?: Date;
  /** GIC daily rate as a decimal (e.g. 0.0003153425 for Oct–Dec 2026). */
  gicDailyRate: number;
  /** Date a voluntary disclosure statement (VDS) was lodged, if any. */
  vdsLodgedAt?: Date;
  /** Date the ATO assessed the SGC, if it has. A VDS lodged on or after this date earns no reduction. */
  assessmentDate?: Date;
  /** Whether the employer has a clean 24-month compliance history. */
  clean24MonthHistory?: boolean;
}

export interface NewSgcResult {
  /** SG shortfall in cents. */
  shortfallCents: number;
  /** Notional earnings on the shortfall at the GIC rate, compounding daily, in cents. */
  notionalEarningsCents: number;
  /** Days notional earnings accrued over. */
  notionalEarningsDays: number;
  /** Administrative uplift rate applied (after VDS / clean-history reductions). */
  adminUpliftRate: number;
  /** Administrative uplift in cents. */
  adminUpliftCents: number;
  /** Total new SGC payable in cents. */
  totalSgcCents: number;
  /** New SGC is tax-deductible for post-1-July-2026 quarters. Always true here. */
  deductible: true;
  /** Whether a VDS reduction was applied. */
  vdsReductionApplied: boolean;
  /** Whether a clean-history reduction was applied. */
  cleanHistoryReductionApplied: boolean;
  /** GIC daily rate applied. */
  gicDailyRate: number;
}

/**
 * Whether a VDS earns an uplift reduction.
 *
 * SECONDARY-VERIFIED ONLY (see header): the VDS must be lodged within
 * 30 days of the QE day AND before the ATO assesses the SGC.
 */
export function vdsEarnsReduction(input: {
  qeDay: Date;
  vdsLodgedAt?: Date;
  assessmentDate?: Date;
}): boolean {
  if (!input.vdsLodgedAt) return false;
  if (wholeDaysBetween(input.qeDay, input.vdsLodgedAt) > 30) return false;
  if (input.vdsLodgedAt < input.qeDay) return false;
  if (input.assessmentDate && input.vdsLodgedAt >= input.assessmentDate) return false;
  return true;
}

/**
 * Administrative uplift rate for the new SGC.
 *
 * SECONDARY-VERIFIED ONLY (see header): starts at 60%; a qualifying
 * VDS reduces it by 40pp to a 20% floor; a clean 24-month history
 * reduces it by a further 20pp to a nil floor.
 */
export function newSgcAdminUpliftRate(input: {
  qeDay: Date;
  vdsLodgedAt?: Date;
  assessmentDate?: Date;
  clean24MonthHistory?: boolean;
}): number {
  let rate = NEW_SGC_ADMIN_UPLIFT_BASE;
  if (vdsEarnsReduction(input)) {
    rate = Math.max(NEW_SGC_VDS_UPLIFT_FLOOR, rate - NEW_SGC_VDS_REDUCTION);
  }
  if (input.clean24MonthHistory) {
    rate = Math.max(0, rate - NEW_SGC_CLEAN_HISTORY_REDUCTION);
  }
  // Rates are exact hundredths in the source figures; round off binary
  // floating-point dust (0.6 − 0.2 = 0.39999999999999997) so callers
  // and tests see the stated rate.
  return Math.round(rate * 10000) / 10000;
}

/**
 * New SGC for a post-1-July-2026 shortfall.
 *
 * Total = shortfall + notional earnings (GIC daily compounding from
 * the QE day to the as-at date) + administrative uplift.
 *
 * The uplift is applied to (shortfall + notional earnings). That base
 * is this PR's reading of the new regime — confirm it with a tax
 * adviser before relying on a figure for a real shortfall.
 */
export function calculateNewSgc(input: NewSgcInput): NewSgcResult {
  if (input.shortfallCents < 0) {
    throw new PaydaySuperCalculationError('Shortfall cannot be negative');
  }
  if (input.gicDailyRate < 0) {
    throw new PaydaySuperCalculationError('GIC daily rate cannot be negative');
  }

  const asAtDate = input.asAtDate ?? new Date();
  const days = Math.max(0, wholeDaysBetween(input.qeDay, asAtDate));
  const notionalEarningsCents =
    input.shortfallCents > 0 && days > 0
      ? Math.round(input.shortfallCents * (Math.pow(1 + input.gicDailyRate, days) - 1))
      : 0;

  const vdsReductionApplied = vdsEarnsReduction(input);
  const cleanHistoryReductionApplied = Boolean(input.clean24MonthHistory);
  const adminUpliftRate = newSgcAdminUpliftRate(input);
  const adminUpliftCents = Math.round(
    (input.shortfallCents + notionalEarningsCents) * adminUpliftRate,
  );

  return {
    shortfallCents: input.shortfallCents,
    notionalEarningsCents,
    notionalEarningsDays: days,
    adminUpliftRate,
    adminUpliftCents,
    totalSgcCents: input.shortfallCents + notionalEarningsCents + adminUpliftCents,
    deductible: true,
    vdsReductionApplied,
    cleanHistoryReductionApplied,
    gicDailyRate: input.gicDailyRate,
  };
}

/**
 * Late-payment penalty on an assessed SGC that is still unpaid.
 *
 * SECONDARY-VERIFIED ONLY (see header): 25% of the assessed SGC if
 * unpaid 28 days after the ATO notice, 50% on a repeat offence.
 * Returns 0 while within the 28-day grace period.
 */
export function newSgcLatePaymentPenalty(input: {
  assessedSgcCents: number;
  noticeDate: Date;
  asAtDate?: Date;
  repeatOffender?: boolean;
}): number {
  if (input.assessedSgcCents < 0) {
    throw new PaydaySuperCalculationError('Assessed SGC cannot be negative');
  }
  const asAtDate = input.asAtDate ?? new Date();
  if (wholeDaysBetween(input.noticeDate, asAtDate) <= NEW_SGC_LATE_PAYMENT_GRACE_DAYS) {
    return 0;
  }
  const rate = input.repeatOffender
    ? NEW_SGC_LATE_PAYMENT_PENALTY_RATE_REPEAT
    : NEW_SGC_LATE_PAYMENT_PENALTY_RATE;
  return Math.round(input.assessedSgcCents * rate);
}

// =============================================================================
// DPN lockdown — new SGC due day
// =============================================================================

/**
 * DPN lockdown "due day" for super under Payday Super.
 *
 * The due day is the EARLIER of:
 * (a) the day after the 60-day period from the QE day, or
 * (b) the day the SGC becomes payable under an ATO assessment.
 *
 * An early ATO assessment can therefore pull lockdown forward well
 * inside the 60 days — and a VDS must be lodged BEFORE the ATO
 * assesses, or it earns no uplift reduction.
 *
 * Day-counting note: (a) is read here as QE day + 61 days. Confirm
 * the count with a tax adviser (off-by-one risk).
 */
export function dpnLockdownDueDay(input: {
  qeDay: Date;
  assessmentDate?: Date;
}): Date {
  const dayAfter60DayPeriod = new Date(input.qeDay.getTime() + 61 * MS_PER_DAY);
  if (input.assessmentDate && input.assessmentDate < dayAfter60DayPeriod) {
    return new Date(input.assessmentDate.getTime());
  }
  return dayAfter60DayPeriod;
}

/**
 * Whether a quarter falls under the new (Payday Super) SGC regime.
 * The old regime applies only to quarters starting before 1 July 2026.
 */
export function isNewSgcRegime(quarterStartDate: Date): boolean {
  return quarterStartDate.getTime() >= new Date('2026-07-01T00:00:00Z').getTime();
}
