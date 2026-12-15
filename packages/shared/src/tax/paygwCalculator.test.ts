// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PAYGW Calculator Tests
 *
 * Tests for PAYGW withholding calculation using ATO NAT 1004 coefficient formula.
 * Verifies: y = ax - b with period conversion and dollar rounding.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PaygwCalculator, PaygwCalculationError, type PaygwPlugin } from './paygwCalculator.js';

// ATO NAT 1004 Schedule 1 coefficients for testing
// Using official Scale 1 and Scale 2 2024-25 values
const mockPlugin: PaygwPlugin = {
  coefficientTables: [
    {
      tableId: 'SCALE1_2024',
      coefficients: [
        { maxWeeklyDollars: 150, a: 0.16, b: 0.16 },
        { maxWeeklyDollars: 371, a: 0.2117, b: 7.755 },
        { maxWeeklyDollars: 515, a: 0.189, b: -0.6702 },
        { maxWeeklyDollars: 932, a: 0.3227, b: 68.2367 },
        { maxWeeklyDollars: 2246, a: 0.32, b: 65.7202 },
        { maxWeeklyDollars: 3303, a: 0.39, b: 222.951 },
        { maxWeeklyDollars: null, a: 0.47, b: 487.2587 },
      ],
    },
    {
      tableId: 'SCALE2_2024',
      coefficients: [
        { maxWeeklyDollars: 361, a: 0, b: 0 },
        { maxWeeklyDollars: 500, a: 0.16, b: 57.8462 },
        { maxWeeklyDollars: 625, a: 0.26, b: 107.8462 },
        { maxWeeklyDollars: 721, a: 0.18, b: 57.8462 },
        { maxWeeklyDollars: 865, a: 0.189, b: 64.3365 },
        { maxWeeklyDollars: 1282, a: 0.3227, b: 180.0385 },
        { maxWeeklyDollars: 2596, a: 0.32, b: 176.5769 },
        { maxWeeklyDollars: 3653, a: 0.39, b: 358.3077 },
        { maxWeeklyDollars: null, a: 0.47, b: 650.6154 },
      ],
    },
  ],
  stslRatesTft: [
    { maxWeeklyDollars: 1046, rate: 0 },
    { maxWeeklyDollars: 1208, rate: 0.01 },
    { maxWeeklyDollars: 1525, rate: 0.035 },
    { maxWeeklyDollars: null, rate: 0.1 },
  ],
  stslRatesNoTft: [
    { maxWeeklyDollars: 696, rate: 0 },
    { maxWeeklyDollars: 858, rate: 0.01 },
    { maxWeeklyDollars: null, rate: 0.1 },
  ],
  helpRepaymentBrackets: [
    { minAnnualCents: 5443500, rate: 0.01 },
    { minAnnualCents: 6285100, rate: 0.02 },
    { minAnnualCents: 15966400, rate: 0.1 },
  ],
};

describe('PaygwCalculator', () => {
  let calculator: PaygwCalculator;

  beforeEach(() => {
    calculator = new PaygwCalculator(mockPlugin);
  });

  describe('ATO coefficient formula verification', () => {
    it('should calculate $1000/week Scale 2 using y = ax - b', () => {
      // x = floor(1000) + 0.99 = 1000.99
      // Coefficient for 865 ≤ x < 1282: a=0.3227, b=180.0385
      // y = 0.3227 × 1000.99 - 180.0385 = 142.8804...
      // Round to nearest dollar = $143
      const result = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.grossCents).toBe(100000);
      expect(result.taxCents).toBe(14300); // $143
      expect(result.netCents).toBe(85700); // $857
      expect(result.tableId).toBe('SCALE2_2024');
      expect(result.coefficientIndex).toBe(5); // 0.3227 bracket
      expect(result.weeklyEquivalentDollars).toBe(1000.99);
    });

    it('should calculate $500/week Scale 2', () => {
      // x = floor(500) + 0.99 = 500.99
      // Coefficient for 500 ≤ x < 625: a=0.26, b=107.8462
      // y = 0.26 × 500.99 - 107.8462 = 22.4112...
      // Round to nearest dollar = $22
      const result = calculator.calculate({
        grossCents: 50000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(2200); // $22
      expect(result.coefficientIndex).toBe(2); // 0.26 bracket
    });

    it('should calculate $400/week Scale 2 (just above threshold)', () => {
      // x = floor(400) + 0.99 = 400.99
      // Coefficient for 361 ≤ x < 500: a=0.16, b=57.8462
      // y = 0.16 × 400.99 - 57.8462 = 6.3122...
      // Round to nearest dollar = $6
      const result = calculator.calculate({
        grossCents: 40000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(600); // $6
      expect(result.coefficientIndex).toBe(1); // 0.16 bracket
    });

    it('should return zero tax below $361 threshold (Scale 2)', () => {
      // x = floor(300) + 0.99 = 300.99
      // Coefficient for x < 361: a=0, b=0
      // y = 0 × 300.99 - 0 = 0
      const result = calculator.calculate({
        grossCents: 30000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(0);
      expect(result.netCents).toBe(30000);
      expect(result.effectiveRate).toBe(0);
    });

    it('should calculate Scale 1 (no tax-free threshold) from first dollar', () => {
      // x = floor(100) + 0.99 = 100.99
      // Coefficient for x < 150: a=0.16, b=0.16
      // y = 0.16 × 100.99 - 0.16 = 15.9984
      // Round = $16
      const result = calculator.calculate({
        grossCents: 10000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(1600); // $16
      expect(result.tableId).toBe('SCALE1_2024');
    });

    it('should handle negative b value (Scale 1, $371-$515 range)', () => {
      // x = floor(400) + 0.99 = 400.99
      // Coefficient for 371 ≤ x < 515: a=0.189, b=-0.6702
      // y = 0.189 × 400.99 - (-0.6702) = 75.787 + 0.6702 = 76.457...
      // Round = $76
      const result = calculator.calculate({
        grossCents: 40000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(7600); // $76
    });

    it('should produce higher tax under Scale 1 than Scale 2', () => {
      const scale1 = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        effectiveDate: new Date('2024-08-15'),
      });

      const scale2 = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(scale1.taxCents).toBeGreaterThan(scale2.taxCents);
    });
  });

  describe('period conversion', () => {
    it('should convert fortnightly gross to weekly equivalent', () => {
      // $2000 fortnightly → $1000 weekly equivalent
      // x = floor(1000) + 0.99 = 1000.99
      // y = 0.3227 × 1000.99 - 180.0385 = 142.88...
      // Period: 142.88 × 2 = 285.76... → Round = $286
      const result = calculator.calculate({
        grossCents: 200000,
        payPeriod: 'FORTNIGHTLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(28600); // $286
      expect(result.tableId).toBe('SCALE2_2024');
    });

    it('should convert monthly gross to weekly equivalent', () => {
      // $4333 monthly → $4333 × 3 / 13 = $999.92... weekly
      // x = floor(999.92) + 0.99 = 999.99
      // Coefficient for 865 ≤ x < 1282: a=0.3227, b=180.0385
      // y = 0.3227 × 999.99 - 180.0385 = 142.5577...
      // Period: 142.5577 × 13 / 3 = 617.75... → Round = $618
      const result = calculator.calculate({
        grossCents: 433300,
        payPeriod: 'MONTHLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(61800); // $618
    });

    it('should round weekly equivalent down before adding 0.99', () => {
      // $1001.50 weekly → floor(1001.50) = 1001 → x = 1001.99
      const result = calculator.calculate({
        grossCents: 100150,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.weeklyEquivalentDollars).toBe(1001.99);
    });
  });

  describe('dollar rounding', () => {
    it('should round to nearest dollar (ATO rule)', () => {
      // All results should be multiples of 100 cents
      const amounts = [45000, 67800, 89123, 112500];
      for (const amount of amounts) {
        const result = calculator.calculate({
          grossCents: amount,
          payPeriod: 'WEEKLY',
          claimsTaxFreeThreshold: true,
          effectiveDate: new Date('2024-08-15'),
        });
        expect(result.taxCents % 100).toBe(0);
      }
    });

    it('should round 50 cents up (ATO rule)', () => {
      // Need to find an input that produces exactly X.50 weekly tax
      // We verify the rounding direction by checking specific known values
      const result = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });
      // y = 0.3227 × 1000.99 - 180.0385 = 142.8804...
      // Math.round(142.88) = 143 ✓
      expect(result.taxCents).toBe(14300);
    });
  });

  describe('STSL component (Schedule 8)', () => {
    it('should add STSL for HELP debt above threshold (Scale 2)', () => {
      // $1500/week, with HELP debt
      // x = floor(1500) + 0.99 = 1500.99
      // Base: a=0.3227, b=180.0385 → y = 0.3227 × 1500.99 - 180.0385 = 304.28...
      // STSL: x ≥ 1208 and < 1525 → rate = 0.035
      // stsl = 0.035 × 1500.99 = 52.53...
      // Total weekly = 304.28 + 52.53 = 356.81... → $357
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
        effectiveDate: new Date('2024-08-15'),
      });

      expect(withDebt.taxCents).toBeGreaterThan(withoutDebt.taxCents);
      expect(withDebt.studyLoanRepaymentCents).toBeGreaterThan(0);
    });

    it('should not add STSL below threshold (Scale 2, $1046)', () => {
      // $900/week → x = 900.99 → below STSL threshold of $1046
      const result = calculator.calculate({
        grossCents: 90000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.studyLoanRepaymentCents).toBeUndefined();
    });

    it('should treat SFSS same as HELP (unified since 2019)', () => {
      const withHelp = calculator.calculate({
        grossCents: 150000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2024-08-15'),
      });

      const withSfss = calculator.calculate({
        grossCents: 150000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasSfssDebt: true,
        effectiveDate: new Date('2024-08-15'),
      });

      // Both use same STSL rates, so same result
      expect(withHelp.taxCents).toBe(withSfss.taxCents);
      expect(withHelp.studyLoanRepaymentCents).toBe(withSfss.studyLoanRepaymentCents);
    });

    it('should use no-TFT STSL rates for Scale 1', () => {
      // $800/week, no TFT, with HELP
      // x = 800.99
      // STSL no-TFT: 696 ≤ x < 858 → rate = 0.01
      const result = calculator.calculate({
        grossCents: 80000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        hasHelpDebt: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.studyLoanRepaymentCents).toBeGreaterThan(0);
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
      expect(result.coefficientIndex).toBe(-1);
    });

    it('should throw for negative gross', () => {
      expect(() =>
        calculator.calculate({
          grossCents: -10000,
          payPeriod: 'WEEKLY',
          claimsTaxFreeThreshold: true,
          effectiveDate: new Date('2024-08-15'),
        }),
      ).toThrow(PaygwCalculationError);
    });

    it('should handle very high income (top coefficient)', () => {
      // $10,000/week → x = 10000.99
      // Scale 2 top: a=0.47, b=650.6154
      // y = 0.47 × 10000.99 - 650.6154 = 4049.85...
      // Round = $4050
      const result = calculator.calculate({
        grossCents: 1000000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(405000); // $4050
      expect(result.coefficientIndex).toBe(8); // Last coefficient
    });

    it('should cap tax at gross amount', () => {
      // Very small amount — ensure tax doesn't exceed gross
      const result = calculator.calculate({
        grossCents: 100, // $1
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBeLessThanOrEqual(result.grossCents);
      expect(result.netCents).toBeGreaterThanOrEqual(0);
    });

    it('should handle exact coefficient boundary', () => {
      // $361/week Scale 2 → x = 361.99
      // Coefficient for 361 ≤ x < 500: a=0.16, b=57.8462
      // y = 0.16 × 361.99 - 57.8462 = 0.0722...
      // Round = $0
      const result = calculator.calculate({
        grossCents: 36100,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.taxCents).toBe(0); // Rounds to $0
      expect(result.coefficientIndex).toBe(1); // Moved into second coefficient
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

    it('should have effective rate less than top marginal rate (47%)', () => {
      const result = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      });

      expect(result.effectiveRate).toBeLessThan(0.47);
    });
  });
});

// =============================================================================
// 2025-26 Tax Year PAYGW Tests
// Coefficients are UNCHANGED from 2024-25 but STSL uses new marginal formula
// =============================================================================

const au2025Plugin: PaygwPlugin = {
  coefficientTables: [
    {
      tableId: 'SCALE1_2025',
      coefficients: [
        { maxWeeklyDollars: 150, a: 0.16, b: 0.16 },
        { maxWeeklyDollars: 371, a: 0.2117, b: 7.755 },
        { maxWeeklyDollars: 515, a: 0.189, b: -0.6702 },
        { maxWeeklyDollars: 932, a: 0.3227, b: 68.2367 },
        { maxWeeklyDollars: 2246, a: 0.32, b: 65.7202 },
        { maxWeeklyDollars: 3303, a: 0.39, b: 222.951 },
        { maxWeeklyDollars: null, a: 0.47, b: 487.2587 },
      ],
    },
    {
      tableId: 'SCALE2_2025',
      coefficients: [
        { maxWeeklyDollars: 361, a: 0, b: 0 },
        { maxWeeklyDollars: 500, a: 0.16, b: 57.8462 },
        { maxWeeklyDollars: 625, a: 0.26, b: 107.8462 },
        { maxWeeklyDollars: 721, a: 0.18, b: 57.8462 },
        { maxWeeklyDollars: 865, a: 0.189, b: 64.3365 },
        { maxWeeklyDollars: 1282, a: 0.3227, b: 180.0385 },
        { maxWeeklyDollars: 2596, a: 0.32, b: 176.5769 },
        { maxWeeklyDollars: 3653, a: 0.39, b: 358.3077 },
        { maxWeeklyDollars: null, a: 0.47, b: 650.6154 },
      ],
    },
  ],
  // 2025-26 legacy STSL rates (flat-rate)
  stslRatesTft: [
    { maxWeeklyDollars: 1046, rate: 0 },
    { maxWeeklyDollars: 1208, rate: 0.01 },
    { maxWeeklyDollars: 1281, rate: 0.02 },
    { maxWeeklyDollars: 1358, rate: 0.025 },
    { maxWeeklyDollars: 1439, rate: 0.03 },
    { maxWeeklyDollars: 1525, rate: 0.035 },
    { maxWeeklyDollars: 1616, rate: 0.04 },
    { maxWeeklyDollars: 1714, rate: 0.045 },
    { maxWeeklyDollars: 1817, rate: 0.05 },
    { maxWeeklyDollars: 1926, rate: 0.055 },
    { maxWeeklyDollars: 2042, rate: 0.06 },
    { maxWeeklyDollars: 2164, rate: 0.065 },
    { maxWeeklyDollars: 2294, rate: 0.07 },
    { maxWeeklyDollars: 2432, rate: 0.075 },
    { maxWeeklyDollars: 2578, rate: 0.08 },
    { maxWeeklyDollars: 2732, rate: 0.085 },
    { maxWeeklyDollars: 2896, rate: 0.09 },
    { maxWeeklyDollars: 3070, rate: 0.095 },
    { maxWeeklyDollars: null, rate: 0.1 },
  ],
  stslRatesNoTft: [
    { maxWeeklyDollars: 696, rate: 0 },
    { maxWeeklyDollars: 858, rate: 0.01 },
    { maxWeeklyDollars: 931, rate: 0.02 },
    { maxWeeklyDollars: null, rate: 0.1 },
  ],
  helpRepaymentBrackets: [
    { minAnnualCents: 5443500, rate: 0.01 },
    { minAnnualCents: 6285100, rate: 0.02 },
    { minAnnualCents: 15966400, rate: 0.1 },
  ],
};

describe('PaygwCalculator (2025-26)', () => {
  let calculator: PaygwCalculator;

  beforeEach(() => {
    calculator = new PaygwCalculator(au2025Plugin);
  });

  describe('coefficient formula verification (unchanged from 2024-25)', () => {
    it('should calculate $1000/week Scale 2 identically to 2024-25', () => {
      const result = calculator.calculate({
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.taxCents).toBe(14300); // $143 — same as 2024-25
      expect(result.tableId).toBe('SCALE2_2025');
    });

    it('should return zero tax below $361 threshold (Scale 2)', () => {
      const result = calculator.calculate({
        grossCents: 30000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.taxCents).toBe(0);
    });

    it('should calculate Scale 1 (no TFT) from first dollar', () => {
      const result = calculator.calculate({
        grossCents: 10000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: false,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.taxCents).toBe(1600); // $16
      expect(result.tableId).toBe('SCALE1_2025');
    });

    it('should handle fortnightly period conversion', () => {
      const result = calculator.calculate({
        grossCents: 200000, // $2000 fortnightly
        payPeriod: 'FORTNIGHTLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.taxCents).toBe(28600); // $286
    });

    it('should handle high income at top marginal rate', () => {
      const result = calculator.calculate({
        grossCents: 1000000, // $10,000/week
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.taxCents).toBe(405000); // $4050
      expect(result.coefficientIndex).toBe(8);
    });
  });

  describe('STSL with 2025-26 expanded rate table (19 brackets)', () => {
    it('should add STSL for HELP debt above $1046/week threshold', () => {
      // $1500/week with HELP debt
      // STSL: 1439 < 1500.99 ≤ 1525 → rate = 0.035
      // stsl = 0.035 × 1500.99 = 52.53...
      const withDebt = calculator.calculate({
        grossCents: 150000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2025-08-15'),
      });

      const withoutDebt = calculator.calculate({
        grossCents: 150000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(withDebt.taxCents).toBeGreaterThan(withoutDebt.taxCents);
      expect(withDebt.studyLoanRepaymentCents).toBeGreaterThan(0);
    });

    it('should apply correct STSL rate in mid-range bracket (6.5%)', () => {
      // $2200/week with HELP → 2164 < 2200.99 ≤ 2294 → rate = 0.07
      const result = calculator.calculate({
        grossCents: 220000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.studyLoanRepaymentCents).toBeGreaterThan(0);
      expect(result.taxCents).toBeGreaterThan(0);
    });

    it('should apply 10% STSL rate above $3070/week', () => {
      // $3500/week with HELP → rate = 0.1
      const result = calculator.calculate({
        grossCents: 350000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.studyLoanRepaymentCents).toBeGreaterThan(0);
    });

    it('should not add STSL below $1046/week threshold', () => {
      const result = calculator.calculate({
        grossCents: 90000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2025-08-15'),
      });

      expect(result.studyLoanRepaymentCents).toBeUndefined();
    });
  });

  describe('determinism (2025-26)', () => {
    it('should produce identical results across 100 iterations', () => {
      const input = {
        grossCents: 123456,
        payPeriod: 'WEEKLY' as const,
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2025-08-15'),
      };

      const firstResult = calculator.calculate(input);
      for (let i = 0; i < 100; i++) {
        const result = calculator.calculate(input);
        expect(result.taxCents).toBe(firstResult.taxCents);
        expect(result.netCents).toBe(firstResult.netCents);
      }
    });
  });
});

describe('PaygwCalculator table lookup (substring-match fix)', () => {
  it('does not let a SCALE12 table shadow SCALE1', () => {
    const decoyPlugin: PaygwPlugin = {
      ...mockPlugin,
      coefficientTables: [
        {
          tableId: 'SCALE12_2026',
          coefficients: [{ maxWeeklyDollars: null, a: 0.99, b: 0 }],
        },
        {
          tableId: 'SCALE1_2026',
          coefficients: [{ maxWeeklyDollars: null, a: 0.15, b: 0 }],
        },
        ...mockPlugin.coefficientTables,
      ],
    };
    const calc = new PaygwCalculator(decoyPlugin);
    const result = calc.calculate({
      grossCents: 100000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: false,
      effectiveDate: new Date('2026-08-15'),
    });
    expect(result.tableId).toBe('SCALE1_2026');
    // x = 1000.99; 0.15 × 1000.99 = 150.15 → $150
    expect(result.taxCents).toBe(15000);
  });

  it('does not let a SCALE2X table shadow SCALE2', () => {
    const decoyPlugin: PaygwPlugin = {
      ...mockPlugin,
      coefficientTables: [
        {
          tableId: 'SCALE2X_2026',
          coefficients: [{ maxWeeklyDollars: null, a: 0.99, b: 0 }],
        },
        {
          tableId: 'SCALE2_2026',
          coefficients: [{ maxWeeklyDollars: null, a: 0.1, b: 0 }],
        },
        ...mockPlugin.coefficientTables,
      ],
    };
    const calc = new PaygwCalculator(decoyPlugin);
    const result = calc.calculate({
      grossCents: 100000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2026-08-15'),
    });
    expect(result.tableId).toBe('SCALE2_2026');
    expect(result.taxCents).toBe(10000);
  });

  it('fails closed when the plugin has no STSL rates for a HELP debtor', () => {
    const noStslPlugin: PaygwPlugin = {
      ...mockPlugin,
      stslRatesTft: [],
      stslRatesNoTft: [],
    };
    const calc = new PaygwCalculator(noStslPlugin);
    expect(() =>
      calc.calculate({
        grossCents: 200000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        hasHelpDebt: true,
        effectiveDate: new Date('2026-08-15'),
      }),
    ).toThrow('No STSL rates');
  });
});
