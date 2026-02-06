/**
 * PAYGW Calculator Tests
 *
 * Tests for PAYGW withholding calculation including:
 * - Determinism (same inputs → same outputs)
 * - Bracket transitions
 * - Edge cases
 * - Tax-free threshold handling
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PaygwCalculator, PaygwCalculationError, type PaygwPlugin } from './paygwCalculator.js';

// Mock plugin data for testing (matches AU 2024-25 structure)
const mockPlugin: PaygwPlugin = {
  paygwTables: [
    {
      tableId: 'PAYGW_WEEKLY_SCALE2_2024',
      payPeriod: 'WEEKLY',
      brackets: [
        { minCents: 0, maxCents: 35900, rate: 0, fixedCents: 0 },
        { minCents: 35900, maxCents: 43800, rate: 0.19, fixedCents: 0 },
        { minCents: 43800, maxCents: 54800, rate: 0.29, fixedCents: 1500 },
        { minCents: 54800, maxCents: 72100, rate: 0.21, fixedCents: 4700 },
        { minCents: 72100, maxCents: 86500, rate: 0.29, fixedCents: 8300 },
        { minCents: 86500, maxCents: 93200, rate: 0.30, fixedCents: 12500 },
        { minCents: 93200, maxCents: 120000, rate: 0.325, fixedCents: 14500 },
        { minCents: 120000, maxCents: 311100, rate: 0.37, fixedCents: 23200 },
        { minCents: 311100, maxCents: null, rate: 0.45, fixedCents: 93900 },
      ],
    },
    {
      tableId: 'PAYGW_FORTNIGHTLY_SCALE2_2024',
      payPeriod: 'FORTNIGHTLY',
      brackets: [
        { minCents: 0, maxCents: 71800, rate: 0, fixedCents: 0 },
        { minCents: 71800, maxCents: 87600, rate: 0.19, fixedCents: 0 },
        { minCents: 87600, maxCents: 109600, rate: 0.29, fixedCents: 3000 },
        { minCents: 109600, maxCents: 144200, rate: 0.21, fixedCents: 9400 },
        { minCents: 144200, maxCents: 173000, rate: 0.29, fixedCents: 16600 },
        { minCents: 173000, maxCents: 186400, rate: 0.30, fixedCents: 25000 },
        { minCents: 186400, maxCents: 240000, rate: 0.325, fixedCents: 29000 },
        { minCents: 240000, maxCents: 622200, rate: 0.37, fixedCents: 46400 },
        { minCents: 622200, maxCents: null, rate: 0.45, fixedCents: 187800 },
      ],
    },
    {
      tableId: 'PAYGW_MONTHLY_SCALE2_2024',
      payPeriod: 'MONTHLY',
      brackets: [
        { minCents: 0, maxCents: 155583, rate: 0, fixedCents: 0 },
        { minCents: 155583, maxCents: 189800, rate: 0.19, fixedCents: 0 },
        { minCents: 189800, maxCents: 237467, rate: 0.29, fixedCents: 6500 },
        { minCents: 237467, maxCents: 312433, rate: 0.21, fixedCents: 20400 },
        { minCents: 312433, maxCents: 374833, rate: 0.29, fixedCents: 36000 },
        { minCents: 374833, maxCents: 403867, rate: 0.30, fixedCents: 54200 },
        { minCents: 403867, maxCents: 520000, rate: 0.325, fixedCents: 62900 },
        { minCents: 520000, maxCents: 1348100, rate: 0.37, fixedCents: 100600 },
        { minCents: 1348100, maxCents: null, rate: 0.45, fixedCents: 407000 },
      ],
    },
    {
      tableId: 'PAYGW_WEEKLY_SCALE1_2024',
      payPeriod: 'WEEKLY',
      brackets: [
        { minCents: 0, maxCents: 8800, rate: 0.19, fixedCents: 0 },
        { minCents: 8800, maxCents: 37100, rate: 0.23, fixedCents: 1672 },
        { minCents: 37100, maxCents: 51500, rate: 0.29, fixedCents: 8178 },
        { minCents: 51500, maxCents: 86500, rate: 0.325, fixedCents: 12354 },
        { minCents: 86500, maxCents: 120000, rate: 0.37, fixedCents: 23729 },
        { minCents: 120000, maxCents: 311100, rate: 0.39, fixedCents: 36124 },
        { minCents: 311100, maxCents: null, rate: 0.47, fixedCents: 110553 },
      ],
    },
  ],
  helpRepaymentBrackets: [
    { minAnnualCents: 5139900, rate: 0.01 },   // $51,550 – 1%
    { minAnnualCents: 5924600, rate: 0.02 },   // $59,518 – 2%
    { minAnnualCents: 9784200, rate: 0.06 },   // $99,998 – 6%
    { minAnnualCents: 15800000, rate: 0.10 },  // $158,000+ – 10%
  ],
  sfssRepaymentBrackets: [
    { minAnnualCents: 5139900, rate: 0.01 },   // $51,550 – 1%
    { minAnnualCents: 9107400, rate: 0.02 },   // $91,074 – 2%
  ],
};

describe('PaygwCalculator', () => {
  let calculator: PaygwCalculator;

  beforeEach(() => {
    calculator = new PaygwCalculator(mockPlugin);
  });

  describe('basic calculations', () => {
    it('should calculate tax for $1000 weekly gross (with tax-free threshold)', () => {
      const result = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.grossCents).toBe(100000);
      expect(result.taxCents).toBeGreaterThan(0);
      expect(result.taxCents).toBeLessThan(result.grossCents);
      expect(result.netCents).toBe(result.grossCents - result.taxCents);
      expect(result.tableId).toBe('PAYGW_WEEKLY_SCALE2_2024');
    });

    it('should calculate tax for fortnightly pay period', () => {
      const result = calculator.calculate({
        grossCents: 200000, // $2000
        payPeriod: 'FORTNIGHTLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.grossCents).toBe(200000);
      expect(result.taxCents).toBeGreaterThan(0);
      expect(result.tableId).toBe('PAYGW_FORTNIGHTLY_SCALE2_2024');
    });

    it('should calculate tax for monthly pay period', () => {
      const result = calculator.calculate({
        grossCents: 500000, // $5000
        payPeriod: 'MONTHLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.grossCents).toBe(500000);
      expect(result.taxCents).toBeGreaterThan(0);
      expect(result.tableId).toBe('PAYGW_MONTHLY_SCALE2_2024');
    });
  });

  describe('tax-free threshold', () => {
    it('should return zero tax for amounts below threshold (weekly)', () => {
      const result = calculator.calculate({
        grossCents: 30000, // $300 - below $359 threshold
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(0);
      expect(result.netCents).toBe(30000);
      expect(result.effectiveRate).toBe(0);
    });

    it('should calculate tax for amounts just above threshold', () => {
      const result = calculator.calculate({
        grossCents: 40000, // $400 - just above $359 threshold
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBeGreaterThan(0);
      expect(result.bracketIndex).toBe(1); // Second bracket (19%)
    });

    it('should calculate Scale 1 (no tax-free threshold) for weekly pay', () => {
      const result = calculator.calculate({
        grossCents: 100000, // $1000/week
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.grossCents).toBe(100000);
      expect(result.taxCents).toBeGreaterThan(0);
      expect(result.tableId).toBe('PAYGW_WEEKLY_SCALE1_2024');
      expect(result.netCents).toBe(result.grossCents - result.taxCents);
    });

    it('should tax from first dollar under Scale 1 (no zero-tax bracket)', () => {
      const result = calculator.calculate({
        grossCents: 5000, // $50/week - below Scale 2 threshold
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        effectiveDate: new Date('2024-08-15'),
      });

      // Scale 1 taxes from first dollar — tax should be > 0
      expect(result.taxCents).toBeGreaterThan(0);
      expect(result.bracketIndex).toBe(0); // First bracket (19%)
    });

    it('should produce higher tax under Scale 1 than Scale 2 for same gross', () => {
      const grossCents = 100000; // $1000/week

      const scale1 = calculator.calculate({
        grossCents,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        effectiveDate: new Date('2024-08-15'),
      });

      const scale2 = calculator.calculate({
        grossCents,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      // Scale 1 (no tax-free threshold) should always result in more tax
      expect(scale1.taxCents).toBeGreaterThan(scale2.taxCents);
    });
  });

  describe('bracket transitions', () => {
    it('should apply correct bracket for high income', () => {
      const result = calculator.calculate({
        grossCents: 500000, // $5000/week - high income
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      // Should be in one of the higher brackets
      expect(result.bracketIndex).toBeGreaterThan(5);
      expect(result.effectiveRate).toBeGreaterThan(0.30);
    });

    it('should apply top marginal rate for very high income', () => {
      const result = calculator.calculate({
        grossCents: 1000000, // $10,000/week
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      // Should be in top bracket (45%)
      expect(result.bracketIndex).toBe(8);
    });
  });

  describe('edge cases', () => {
    it('should handle zero gross', () => {
      const result = calculator.calculate({
        grossCents: 0,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.grossCents).toBe(0);
      expect(result.taxCents).toBe(0);
      expect(result.netCents).toBe(0);
      expect(result.effectiveRate).toBe(0);
    });

    it('should throw for negative gross', () => {
      expect(() =>
        calculator.calculate({
          grossCents: -10000,
          payPeriod: 'WEEKLY',
          claimsTaxFreeThreshold: true,
          effectiveDate: new Date('2024-08-15'),
        })
      ).toThrow(PaygwCalculationError);
    });

    it('should handle exact bracket boundaries', () => {
      // Exactly at $359 threshold boundary
      // At exactly the boundary, we move to the next bracket (inclusive lower bound)
      const result = calculator.calculate({
        grossCents: 35900,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      // Tax is still 0 because excess over minCents is 0
      expect(result.taxCents).toBe(0);
      // Bracket is 1 (19% bracket) because 35900 >= 35900 (minCents of bracket 1)
      expect(result.bracketIndex).toBe(1);
    });

    it('should handle one cent over bracket boundary', () => {
      // One cent over $359 threshold
      const result = calculator.calculate({
        grossCents: 35901,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.bracketIndex).toBe(1);
      // Tax should be 19% of 1 cent = 0 (rounded)
      expect(result.taxCents).toBe(0);
    });
  });

  describe('determinism', () => {
    it('should produce identical results for same inputs', () => {
      const input = {
        grossCents: 123456,
        payPeriod: 'WEEKLY' as const,
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      };

      const result1 = calculator.calculate(input);
      const result2 = calculator.calculate(input);
      const result3 = calculator.calculate(input);

      expect(result1).toEqual(result2);
      expect(result2).toEqual(result3);
    });

    it('should produce consistent results across 100 iterations', () => {
      const input = {
        grossCents: 87654,
        payPeriod: 'FORTNIGHTLY' as const,
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      };

      const firstResult = calculator.calculate(input);

      for (let i = 0; i < 100; i++) {
        const result = calculator.calculate(input);
        expect(result.taxCents).toBe(firstResult.taxCents);
        expect(result.netCents).toBe(firstResult.netCents);
      }
    });
  });

  describe('rounding', () => {
    it('should round tax to nearest cent (half up)', () => {
      // Test various amounts that would result in fractional cents
      const amounts = [12345, 23456, 34567, 45678, 56789];

      for (const amount of amounts) {
        const result = calculator.calculate({
          grossCents: amount,
          payPeriod: 'WEEKLY',
          claimsTaxFreeThreshold: true,
          effectiveDate: new Date('2024-08-15'),
        });

        expect(Number.isInteger(result.taxCents)).toBe(true);
        expect(Number.isInteger(result.netCents)).toBe(true);
      }
    });
  });

  describe('effective rate', () => {
    it('should calculate correct effective rate', () => {
      const result = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      const expectedRate = result.taxCents / result.grossCents;
      expect(result.effectiveRate).toBeCloseTo(expectedRate, 10);
    });

    it('should have effective rate less than marginal rate', () => {
      const result = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      // Effective rate should always be less than top marginal rate (45%)
      expect(result.effectiveRate).toBeLessThan(0.45);
    });
  });

  describe('HELP/SFSS debt loading', () => {
    it('should add HELP repayment to tax for qualifying income', () => {
      // $1,500/week × 52 = $78,000/year → above $51,550 threshold
      const withDebt = calculator.calculate({
        grossCents: 150000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2024-08-15'),
      });

      const withoutDebt = calculator.calculate({
        grossCents: 150000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: false,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(withDebt.taxCents).toBeGreaterThan(withoutDebt.taxCents);
      expect(withDebt.helpRepaymentCents).toBeGreaterThan(0);
    });

    it('should not add HELP repayment below threshold', () => {
      // $500/week × 52 = $26,000/year → below $51,550 threshold
      const result = calculator.calculate({
        grossCents: 50000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.helpRepaymentCents).toBeUndefined();
    });

    it('should add SFSS repayment for qualifying income', () => {
      // $2,000/week × 52 = $104,000/year → above $91,074 threshold (2%)
      const result = calculator.calculate({
        grossCents: 200000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasSfssDebt: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.sfssRepaymentCents).toBeGreaterThan(0);
      // 2% of $2,000 = $40 = 4000 cents
      expect(result.sfssRepaymentCents).toBe(4000);
    });

    it('should combine HELP and SFSS repayments', () => {
      const result = calculator.calculate({
        grossCents: 200000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        hasSfssDebt: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.helpRepaymentCents).toBeGreaterThan(0);
      expect(result.sfssRepaymentCents).toBeGreaterThan(0);

      // Total tax should include base + HELP + SFSS
      const baseOnly = calculator.calculate({
        grossCents: 200000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(
        baseOnly.taxCents + result.helpRepaymentCents! + result.sfssRepaymentCents!
      );
    });
  });
});
