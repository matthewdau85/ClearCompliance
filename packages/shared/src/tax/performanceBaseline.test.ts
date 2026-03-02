// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tax Calculation Performance Baseline (L3)
 *
 * Establishes baseline latency targets for tax calculations.
 * These tests verify that calculations complete within acceptable time bounds.
 */
import { describe, it, expect } from 'vitest';
import { PaygwCalculator } from './paygwCalculator.js';
import type { PaygwPlugin } from './paygwCalculator.js';

// Minimal coefficient-based mock plugin for performance testing
const mockPlugin: PaygwPlugin = {
  coefficientTables: [
    {
      tableId: 'SCALE1_PERF',
      coefficients: [
        { maxWeeklyDollars: 150, a: 0.16, b: 0.16 },
        { maxWeeklyDollars: 371, a: 0.2117, b: 7.755 },
        { maxWeeklyDollars: 515, a: 0.189, b: -0.6702 },
        { maxWeeklyDollars: 932, a: 0.3227, b: 68.2367 },
        { maxWeeklyDollars: null, a: 0.47, b: 487.2587 },
      ],
    },
    {
      tableId: 'SCALE2_PERF',
      coefficients: [
        { maxWeeklyDollars: 361, a: 0, b: 0 },
        { maxWeeklyDollars: 500, a: 0.16, b: 57.8462 },
        { maxWeeklyDollars: 625, a: 0.26, b: 107.8462 },
        { maxWeeklyDollars: 721, a: 0.18, b: 57.8462 },
        { maxWeeklyDollars: 865, a: 0.189, b: 64.3365 },
        { maxWeeklyDollars: 1282, a: 0.3227, b: 180.0385 },
        { maxWeeklyDollars: null, a: 0.47, b: 650.6154 },
      ],
    },
  ],
  stslRatesTft: [{ maxWeeklyDollars: null, rate: 0 }],
  stslRatesNoTft: [{ maxWeeklyDollars: null, rate: 0 }],
};

describe('Tax Calculation Performance Baseline', () => {
  const calculator = new PaygwCalculator(mockPlugin);

  it('should calculate single PAYGW within 5ms', () => {
    // Warm up JIT before timing (first call includes class init overhead)
    calculator.calculate({
      grossCents: 100000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2024-10-01'),
    });

    const start = performance.now();
    calculator.calculate({
      grossCents: 150000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2024-10-01'),
    });
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(5);
  });

  it('should calculate 1000 PAYGW calculations within 100ms', () => {
    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      calculator.calculate({
        grossCents: 100000 + i * 100,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-10-01'),
      });
    }
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(100);
  });

  it('should calculate 10000 PAYGW calculations within 500ms', () => {
    const start = performance.now();
    for (let i = 0; i < 10000; i++) {
      calculator.calculate({
        grossCents: 50000 + i * 10,
        payPeriod: 'MONTHLY',
        claimsTaxFreeThreshold: i % 2 === 0,
        effectiveDate: new Date('2024-10-01'),
      });
    }
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(500);
  });

  it('should maintain consistent results across batch calculations', () => {
    const results = [];
    for (let i = 0; i < 100; i++) {
      results.push(
        calculator.calculate({
          grossCents: 150000,
          payPeriod: 'WEEKLY',
          claimsTaxFreeThreshold: true,
          effectiveDate: new Date('2024-10-01'),
        }),
      );
    }
    // All results must be identical (determinism)
    const first = JSON.stringify(results[0]);
    for (const r of results) {
      expect(JSON.stringify(r)).toBe(first);
    }
  });
});
