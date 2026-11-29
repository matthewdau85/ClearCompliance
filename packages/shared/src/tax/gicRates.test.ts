// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO GIC quarterly rate table tests.
 *
 * Every rate below is copied verbatim from the ATO "General interest
 * charge (GIC) rates" page (QC16145, published 4 September 2026,
 * read 29 November 2026). If the ATO page changes, these tests must
 * change with it — that is the point: a stale rate must fail loudly.
 */

import { describe, it, expect } from 'vitest';
import {
  ATO_GIC_QUARTERLY_RATES,
  ATO_SIC_QUARTERLY_RATES,
  getGicRateForDate,
  getCurrentGicRate,
  getSicRateForDate,
  getCurrentSicRate,
} from './gicRates.js';

describe('ATO_GIC_QUARTERLY_RATES', () => {
  it('should cover Jul 2025 – Dec 2026 with no gaps', () => {
    expect(ATO_GIC_QUARTERLY_RATES).toHaveLength(6);
    for (let i = 1; i < ATO_GIC_QUARTERLY_RATES.length; i++) {
      const prev = ATO_GIC_QUARTERLY_RATES[i - 1]!;
      const curr = ATO_GIC_QUARTERLY_RATES[i]!;
      // Next quarter starts the day after the previous one ends.
      const prevEnd = new Date(prev.effectiveTo + 'T00:00:00Z');
      const currStart = new Date(curr.effectiveFrom + 'T00:00:00Z');
      expect(currStart.getTime() - prevEnd.getTime()).toBe(24 * 60 * 60 * 1000);
    }
  });

  it('should match the ATO-published 2025-26 quarterly rates', () => {
    const byStart = new Map(ATO_GIC_QUARTERLY_RATES.map((r) => [r.effectiveFrom, r]));
    expect(byStart.get('2025-07-01')).toMatchObject({
      annualRate: 0.1078,
      dailyRate: 0.0002953425,
    });
    expect(byStart.get('2025-10-01')).toMatchObject({
      annualRate: 0.1061,
      dailyRate: 0.0002906849,
    });
    expect(byStart.get('2026-01-01')).toMatchObject({
      annualRate: 0.1065,
      dailyRate: 0.0002917808,
    });
    expect(byStart.get('2026-04-01')).toMatchObject({
      annualRate: 0.1096,
      dailyRate: 0.000300274,
    });
  });

  it('should match the ATO-published 2026-27 rates to date', () => {
    const byStart = new Map(ATO_GIC_QUARTERLY_RATES.map((r) => [r.effectiveFrom, r]));
    expect(byStart.get('2026-07-01')).toMatchObject({
      annualRate: 0.1143,
      dailyRate: 0.0003131507,
    });
    // Current quarter at time of writing: Oct–Dec 2026 = 11.51%.
    // The old hardcoded 11.22% matches NO 2025-26 or 2026-27 quarter.
    expect(byStart.get('2026-10-01')).toMatchObject({
      annualRate: 0.1151,
      dailyRate: 0.0003153425,
    });
  });

  it('should NOT contain the stale hardcoded 11.22% rate', () => {
    for (const rate of ATO_GIC_QUARTERLY_RATES) {
      expect(rate.annualRate).not.toBe(0.1122);
    }
  });

  it('should have daily rates consistent with annual / 365', () => {
    for (const rate of ATO_GIC_QUARTERLY_RATES) {
      expect(rate.dailyRate).toBeCloseTo(rate.annualRate / 365, 8);
    }
  });
});

describe('getGicRateForDate', () => {
  it('should return 11.51% for a date in Oct–Dec 2026', () => {
    expect(getGicRateForDate(new Date('2026-11-29'))?.annualRate).toBe(0.1151);
    expect(getGicRateForDate(new Date('2026-10-01'))?.annualRate).toBe(0.1151);
    expect(getGicRateForDate(new Date('2026-12-31'))?.annualRate).toBe(0.1151);
  });

  it('should return 11.43% for a date in Jul–Sep 2026', () => {
    expect(getGicRateForDate(new Date('2026-08-15'))?.annualRate).toBe(0.1143);
  });

  it('should return 10.96% for a date in Apr–Jun 2026', () => {
    expect(getGicRateForDate(new Date('2026-05-01'))?.annualRate).toBe(0.1096);
  });

  it('should return undefined for Jan–Mar 2027 (rate not yet published)', () => {
    // Deliberately unpublished at time of writing: callers must fail
    // loudly here, never fall back to the Oct–Dec 2026 rate.
    expect(getGicRateForDate(new Date('2027-01-15'))).toBeUndefined();
  });

  it('should return undefined before the table starts', () => {
    expect(getGicRateForDate(new Date('2025-06-30'))).toBeUndefined();
  });
});

describe('getCurrentGicRate', () => {
  it('should return the Oct–Dec 2026 rate as at 29 Nov 2026', () => {
    expect(getCurrentGicRate(new Date('2026-11-29'))?.annualRate).toBe(0.1151);
  });
});

describe('ATO_SIC_QUARTERLY_RATES (secondary-verified: GIC less 4pp)', () => {
  it('should cover Jul 2025 – Dec 2026 with no gaps', () => {
    expect(ATO_SIC_QUARTERLY_RATES).toHaveLength(6);
    for (let i = 1; i < ATO_SIC_QUARTERLY_RATES.length; i++) {
      const prev = ATO_SIC_QUARTERLY_RATES[i - 1]!;
      const curr = ATO_SIC_QUARTERLY_RATES[i]!;
      const prevEnd = new Date(prev.effectiveTo + 'T00:00:00Z');
      const currStart = new Date(curr.effectiveFrom + 'T00:00:00Z');
      expect(currStart.getTime() - prevEnd.getTime()).toBe(24 * 60 * 60 * 1000);
    }
  });

  it('should equal the GIC rate less 4 percentage points for every quarter', () => {
    const gicByStart = new Map(ATO_GIC_QUARTERLY_RATES.map((r) => [r.effectiveFrom, r]));
    for (const sic of ATO_SIC_QUARTERLY_RATES) {
      const gic = gicByStart.get(sic.effectiveFrom)!;
      expect(sic.annualRate).toBeCloseTo(gic.annualRate - 0.04, 10);
      expect(sic.effectiveTo).toBe(gic.effectiveTo);
    }
  });

  it('should be 7.51% for Oct–Dec 2026', () => {
    const rate = getSicRateForDate(new Date('2026-11-15T00:00:00Z'));
    expect(rate).toMatchObject({ annualRate: 0.0751, dailyRate: 0.0002057534 });
  });

  it('should return undefined after 31 Dec 2026 (rate not yet published)', () => {
    expect(getSicRateForDate(new Date('2027-01-15T00:00:00Z'))).toBeUndefined();
    expect(getCurrentSicRate(new Date('2027-01-15T00:00:00Z'))).toBeUndefined();
  });

  it('should resolve the current quarter', () => {
    expect(getCurrentSicRate(new Date('2026-08-01T00:00:00Z'))).toMatchObject({
      annualRate: 0.0743,
    });
  });
});
