// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Payday Super (new regime from 1 July 2026) tests.
 *
 * Figures: SG 12%, annual MCB $270,830 (2026-27), 7 business days —
 * ATO-verified. VDS / clean-history uplift reductions and the
 * late-payment penalty are SECONDARY-VERIFIED ONLY (see
 * paydaySuper.ts header) — these tests pin the implementation to the
 * stated reading so a future correction changes a test, not silent
 * behaviour.
 */

import { describe, it, expect } from 'vitest';
import {
  calculatePaydaySg,
  sgDueDate,
  calculateNewSgc,
  vdsEarnsReduction,
  newSgcAdminUpliftRate,
  newSgcLatePaymentPenalty,
  dpnLockdownDueDay,
  isNewSgcRegime,
  PAYDAY_SUPER_MCB_ANNUAL_CENTS_2026_27,
} from './paydaySuper.js';

describe('calculatePaydaySg', () => {
  it('charges 12% of qualifying earnings with no cap in play', () => {
    const r = calculatePaydaySg({
      qualifyingEarningsCents: 10000000, // $100,000
      ytdQualifyingEarningsBeforeCents: 0,
    });
    expect(r.sgCents).toBe(1200000); // $12,000
    expect(r.wasCapped).toBe(false);
    expect(r.cappedBaseCents).toBe(10000000);
    expect(r.ytdQualifyingEarningsAfterCents).toBe(10000000);
  });

  it('does NOT cap a lumpy quarter at annual/4: $100,000 in Q1 is fully within the annual cap', () => {
    // The old quarterly-cap reading would cap Q1 at $67,707.50.
    // Under Payday Super the cap is annual on YTD earnings.
    const r = calculatePaydaySg({
      qualifyingEarningsCents: 10000000,
      ytdQualifyingEarningsBeforeCents: 0,
    });
    expect(r.sgCents).toBe(1200000);
    expect(r.wasCapped).toBe(false);
  });

  it('caps only the part of a payday that takes YTD over $270,830', () => {
    const r = calculatePaydaySg({
      qualifyingEarningsCents: 5000000, // $50,000 this payday
      ytdQualifyingEarningsBeforeCents: 25000000, // $250,000 already
    });
    // Headroom: $270,830 − $250,000 = $20,830
    expect(r.cappedBaseCents).toBe(2083000);
    expect(r.sgCents).toBe(Math.round(2083000 * 0.12));
    expect(r.wasCapped).toBe(true);
  });

  it('charges nil SG once YTD is already at the annual cap', () => {
    const r = calculatePaydaySg({
      qualifyingEarningsCents: 1000000,
      ytdQualifyingEarningsBeforeCents: PAYDAY_SUPER_MCB_ANNUAL_CENTS_2026_27,
    });
    expect(r.sgCents).toBe(0);
    expect(r.wasCapped).toBe(true);
  });

  it('rejects negative earnings', () => {
    expect(() =>
      calculatePaydaySg({ qualifyingEarningsCents: -1, ytdQualifyingEarningsBeforeCents: 0 }),
    ).toThrow();
  });
});

describe('sgDueDate / addBusinessDays', () => {
  it('is 7 business days after a Monday payday', () => {
    // Mon 2026-07-06 payday → 7 business days → Wed 2026-07-15
    const due = sgDueDate(new Date('2026-07-06T00:00:00Z'));
    expect(due.toISOString().slice(0, 10)).toBe('2026-07-15');
  });

  it('skips weekends: Friday payday → 7 business days lands the following Tuesday week', () => {
    // Fri 2026-07-03 → Mon 6, Tue 7, Wed 8, Thu 9, Fri 10, Mon 13, Tue 14
    const due = sgDueDate(new Date('2026-07-03T00:00:00Z'));
    expect(due.toISOString().slice(0, 10)).toBe('2026-07-14');
  });

  it('first contribution gets 20 business days', () => {
    const due = sgDueDate(new Date('2026-07-06T00:00:00Z'), true);
    expect(due.toISOString().slice(0, 10)).toBe('2026-08-03');
  });
});

describe('calculateNewSgc', () => {
  const gicDaily = 0.1151 / 365; // Oct–Dec 2026 GIC daily rate

  it('shortfall + notional earnings at GIC daily + 60% uplift, no VDS', () => {
    const r = calculateNewSgc({
      shortfallCents: 1000000, // $10,000
      qeDay: new Date('2026-10-01T00:00:00Z'),
      asAtDate: new Date('2026-10-31T00:00:00Z'),
      gicDailyRate: gicDaily,
    });
    expect(r.notionalEarningsDays).toBe(30);
    const expectedNotional = Math.round(1000000 * (Math.pow(1 + gicDaily, 30) - 1));
    expect(r.notionalEarningsCents).toBe(expectedNotional);
    expect(r.adminUpliftRate).toBe(0.6);
    expect(r.adminUpliftCents).toBe(
      Math.round((1000000 + expectedNotional) * 0.6),
    );
    expect(r.totalSgcCents).toBe(1000000 + expectedNotional + r.adminUpliftCents);
    expect(r.deductible).toBe(true);
    expect(r.vdsReductionApplied).toBe(false);
  });

  it('VDS within 30 days and before assessment cuts the uplift to 20%', () => {
    const r = calculateNewSgc({
      shortfallCents: 1000000,
      qeDay: new Date('2026-10-01T00:00:00Z'),
      asAtDate: new Date('2026-10-31T00:00:00Z'),
      gicDailyRate: gicDaily,
      vdsLodgedAt: new Date('2026-10-20T00:00:00Z'),
    });
    expect(r.adminUpliftRate).toBe(0.2);
    expect(r.vdsReductionApplied).toBe(true);
  });

  it('VDS after the ATO assesses earns no reduction', () => {
    const r = calculateNewSgc({
      shortfallCents: 1000000,
      qeDay: new Date('2026-10-01T00:00:00Z'),
      asAtDate: new Date('2026-12-01T00:00:00Z'),
      gicDailyRate: gicDaily,
      vdsLodgedAt: new Date('2026-11-15T00:00:00Z'),
      assessmentDate: new Date('2026-11-01T00:00:00Z'),
    });
    expect(r.adminUpliftRate).toBe(0.6);
    expect(r.vdsReductionApplied).toBe(false);
  });

  it('VDS after 30 days earns no reduction', () => {
    expect(
      vdsEarnsReduction({
        qeDay: new Date('2026-10-01T00:00:00Z'),
        vdsLodgedAt: new Date('2026-11-05T00:00:00Z'),
      }),
    ).toBe(false);
  });

  it('VDS + clean 24-month history together reduce the uplift to nil', () => {
    expect(
      newSgcAdminUpliftRate({
        qeDay: new Date('2026-10-01T00:00:00Z'),
        vdsLodgedAt: new Date('2026-10-10T00:00:00Z'),
        clean24MonthHistory: true,
      }),
    ).toBe(0);
  });

  it('clean history alone reduces 60% to 40%', () => {
    expect(
      newSgcAdminUpliftRate({
        qeDay: new Date('2026-10-01T00:00:00Z'),
        clean24MonthHistory: true,
      }),
    ).toBe(0.4);
  });

  it('zero shortfall is zero SGC', () => {
    const r = calculateNewSgc({
      shortfallCents: 0,
      qeDay: new Date('2026-10-01T00:00:00Z'),
      asAtDate: new Date('2026-10-31T00:00:00Z'),
      gicDailyRate: gicDaily,
    });
    expect(r.totalSgcCents).toBe(0);
  });
});

describe('newSgcLatePaymentPenalty', () => {
  it('is nil within 28 days of the notice', () => {
    expect(
      newSgcLatePaymentPenalty({
        assessedSgcCents: 1000000,
        noticeDate: new Date('2026-11-01T00:00:00Z'),
        asAtDate: new Date('2026-11-29T00:00:00Z'),
      }),
    ).toBe(0);
  });

  it('is 25% after 28 days, 50% on a repeat offence', () => {
    const base = {
      assessedSgcCents: 1000000,
      noticeDate: new Date('2026-11-01T00:00:00Z'),
      asAtDate: new Date('2026-12-15T00:00:00Z'),
    };
    expect(newSgcLatePaymentPenalty(base)).toBe(250000);
    expect(newSgcLatePaymentPenalty({ ...base, repeatOffender: true })).toBe(500000);
  });
});

describe('dpnLockdownDueDay', () => {
  it('is the day after the 60-day period when there is no assessment', () => {
    // QE day 1 Oct 2026 → due day 1 Dec 2026 (QE + 61 days)
    const due = dpnLockdownDueDay({ qeDay: new Date('2026-10-01T00:00:00Z') });
    expect(due.toISOString().slice(0, 10)).toBe('2026-12-01');
  });

  it('an early ATO assessment pulls lockdown forward', () => {
    const due = dpnLockdownDueDay({
      qeDay: new Date('2026-10-01T00:00:00Z'),
      assessmentDate: new Date('2026-10-20T00:00:00Z'),
    });
    expect(due.toISOString().slice(0, 10)).toBe('2026-10-20');
  });
});

describe('isNewSgcRegime', () => {
  it('old regime for quarters starting before 1 Jul 2026, new regime on/after', () => {
    expect(isNewSgcRegime(new Date('2026-04-01T00:00:00Z'))).toBe(false);
    expect(isNewSgcRegime(new Date('2026-06-30T00:00:00Z'))).toBe(false);
    expect(isNewSgcRegime(new Date('2026-07-01T00:00:00Z'))).toBe(true);
  });
});
