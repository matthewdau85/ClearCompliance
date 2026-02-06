/**
 * Tax Calculation Performance Baseline (L3)
 *
 * Establishes baseline latency targets for tax calculations.
 * These tests verify that calculations complete within acceptable time bounds.
 */
import { describe, it, expect } from 'vitest';
import { PaygwCalculator } from './paygwCalculator.js';
import type { TaxTable } from './types.js';

// Minimal mock tables for performance testing
const mockBrackets = [
  { minCents: 0, maxCents: 35900, rate: 0, fixedCents: 0 },
  { minCents: 35900, maxCents: 87500, rate: 0.19, fixedCents: 0 },
  { minCents: 87500, maxCents: 180000, rate: 0.325, fixedCents: 9806 },
  { minCents: 180000, maxCents: 350000, rate: 0.37, fixedCents: 39868 },
  { minCents: 350000, maxCents: null, rate: 0.45, fixedCents: 102768 },
];

const mockTables: TaxTable[] = [
  { tableId: 'PAYGW_WEEKLY_SCALE2_2024', payPeriod: 'WEEKLY', brackets: mockBrackets },
  { tableId: 'PAYGW_FORTNIGHTLY_SCALE2_2024', payPeriod: 'FORTNIGHTLY', brackets: mockBrackets },
  { tableId: 'PAYGW_MONTHLY_SCALE2_2024', payPeriod: 'MONTHLY', brackets: mockBrackets },
  { tableId: 'PAYGW_WEEKLY_SCALE1_2024', payPeriod: 'WEEKLY', brackets: mockBrackets.slice(1) },
  {
    tableId: 'PAYGW_FORTNIGHTLY_SCALE1_2024',
    payPeriod: 'FORTNIGHTLY',
    brackets: mockBrackets.slice(1),
  },
  { tableId: 'PAYGW_MONTHLY_SCALE1_2024', payPeriod: 'MONTHLY', brackets: mockBrackets.slice(1) },
];

describe('Tax Calculation Performance Baseline', () => {
  const calculator = new PaygwCalculator({ paygwTables: mockTables });

  it('should calculate single PAYGW within 1ms', () => {
    const start = performance.now();
    calculator.calculate({
      grossCents: 150000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2024-10-01'),
    });
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(1);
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
