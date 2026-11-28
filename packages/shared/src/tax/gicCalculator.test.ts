// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { GicCalculator, GicCalculationError } from './gicCalculator.js';

// 2025-26 Q3 GIC rate: 11.22% p.a.
const config = {
  annualRate: 0.1122,
  dailyRate: 0.1122 / 365,
};

describe('GicCalculator', () => {
  const calc = new GicCalculator(config);

  it('should return zero GIC for zero principal', () => {
    const result = calc.calculate({ principalCents: 0, daysOverdue: 30 });
    expect(result.gicAmountCents).toBe(0);
    expect(result.totalPayableCents).toBe(0);
  });

  it('should return zero GIC for zero days', () => {
    const result = calc.calculate({ principalCents: 100000, daysOverdue: 0 });
    expect(result.gicAmountCents).toBe(0);
    expect(result.totalPayableCents).toBe(100000);
  });

  it('should calculate simple interest correctly when explicitly requested', () => {
    // $10,000 outstanding for 30 days at 11.22% p.a.
    // GIC = 1,000,000 × (0.1122/365) × 30 = 9,222 cents ($92.22)
    const result = calc.calculate({
      principalCents: 1000000,
      daysOverdue: 30,
      compoundDaily: false,
    });
    expect(result.gicAmountCents).toBe(9222);
    expect(result.totalPayableCents).toBe(1009222);
    expect(result.compounded).toBe(false);
    expect(result.annualRate).toBe(0.1122);
  });

  it('should compound daily BY DEFAULT (ATO method), not simple interest', () => {
    // $10,000 for 365 days at 11.22%: daily compounding gives $1,187.17,
    // simple interest would give $1,122.00. The old default (simple)
    // understated GIC.
    const result = calc.calculate({ principalCents: 1000000, daysOverdue: 365 });
    expect(result.compounded).toBe(true);
    expect(result.gicAmountCents).toBe(118717);
    const simpleResult = calc.calculate({
      principalCents: 1000000,
      daysOverdue: 365,
      compoundDaily: false,
    });
    expect(result.gicAmountCents).toBeGreaterThan(simpleResult.gicAmountCents);
    expect(simpleResult.gicAmountCents).toBe(112200);
  });

  it('should calculate compound interest correctly', () => {
    // $10,000 for 365 days compounded daily at 11.22%
    // total = 1,000,000 × (1 + 0.1122/365)^365
    const result = calc.calculate({
      principalCents: 1000000,
      daysOverdue: 365,
      compoundDaily: true,
    });
    // Compound interest > simple interest
    const simpleResult = calc.calculate({
      principalCents: 1000000,
      daysOverdue: 365,
      compoundDaily: false,
    });
    expect(result.gicAmountCents).toBeGreaterThan(simpleResult.gicAmountCents);
    expect(result.compounded).toBe(true);
  });

  it('should calculate between dates', () => {
    const dueDate = new Date('2026-10-28');
    const asAtDate = new Date('2026-11-27'); // 30 days later
    const result = calc.calculateBetweenDates(500000, dueDate, asAtDate);
    expect(result.daysOverdue).toBe(30);
    // Oct–Dec 2026 rate is 11.51%, not the config's 11.22%:
    // 500,000 × ((1 + 0.0003153425)^30 − 1) = 4,752 cents
    expect(result.annualRate).toBe(0.1151);
    expect(result.gicAmountCents).toBe(4752);
    expect(result.compounded).toBe(true);
  });

  it('should apply each quarter’s own rate across a quarter boundary', () => {
    // $10,000 due 1 Sep 2026, calculated to 31 Oct 2026:
    // 30 days at Jul–Sep 2026 11.43% = 9,437c, then 30 days at
    // Oct–Dec 2026 11.51% on the compounded balance = 9,593c.
    const result = calc.calculateBetweenDates(
      1000000,
      new Date('2026-09-01'),
      new Date('2026-10-31'),
    );
    expect(result.daysOverdue).toBe(60);
    expect(result.gicAmountCents).toBe(19030);
    expect(result.ratePeriods).toHaveLength(2);
    expect(result.ratePeriods![0]).toMatchObject({
      annualRate: 0.1143,
      days: 30,
      gicCents: 9437,
    });
    expect(result.ratePeriods![1]).toMatchObject({
      annualRate: 0.1151,
      days: 30,
      gicCents: 9593,
    });
  });

  it('should throw when the range reaches a quarter with no published rate', () => {
    // Jan–Mar 2027 rate not published at time of writing: must fail
    // loudly, never silently charge Oct–Dec 2026's 11.51%.
    expect(() =>
      calc.calculateBetweenDates(500000, new Date('2026-12-15'), new Date('2027-01-15')),
    ).toThrow(GicCalculationError);
    expect(() =>
      calc.calculateBetweenDates(500000, new Date('2026-12-15'), new Date('2027-01-15')),
    ).toThrow(/not published/);
  });

  it('should return zero for future due date', () => {
    const dueDate = new Date('2026-11-28');
    const asAtDate = new Date('2026-10-27'); // before due date
    const result = calc.calculateBetweenDates(500000, dueDate, asAtDate);
    expect(result.daysOverdue).toBe(0);
    expect(result.gicAmountCents).toBe(0);
  });

  it('should throw for negative principal', () => {
    expect(() => calc.calculate({ principalCents: -100, daysOverdue: 30 })).toThrow(
      GicCalculationError,
    );
  });

  it('should throw for negative days', () => {
    expect(() => calc.calculate({ principalCents: 100, daysOverdue: -1 })).toThrow(
      GicCalculationError,
    );
  });

  it('should scale linearly with principal (simple interest)', () => {
    const r1 = calc.calculate({ principalCents: 100000, daysOverdue: 30, compoundDaily: false });
    const r2 = calc.calculate({ principalCents: 200000, daysOverdue: 30, compoundDaily: false });
    expect(r2.gicAmountCents).toBe(r1.gicAmountCents * 2);
  });
});
