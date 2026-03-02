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

  it('should calculate simple interest correctly', () => {
    // $10,000 outstanding for 30 days at 11.22% p.a.
    // GIC = 1,000,000 × (0.1122/365) × 30 = 9,224 cents ($92.24)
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
    const dueDate = new Date('2026-01-28');
    const asAtDate = new Date('2026-02-27'); // 30 days later
    const result = calc.calculateBetweenDates(500000, dueDate, asAtDate);
    expect(result.daysOverdue).toBe(30);
    expect(result.gicAmountCents).toBeGreaterThan(0);
    expect(result.compounded).toBe(true);
  });

  it('should return zero for future due date', () => {
    const dueDate = new Date('2026-03-28');
    const asAtDate = new Date('2026-02-27'); // before due date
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
    const r1 = calc.calculate({ principalCents: 100000, daysOverdue: 30 });
    const r2 = calc.calculate({ principalCents: 200000, daysOverdue: 30 });
    expect(r2.gicAmountCents).toBe(r1.gicAmountCents * 2);
  });
});
