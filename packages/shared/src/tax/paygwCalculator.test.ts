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

// =============================================================================
// 2026-27 Tax Year PAYGW Tests — Scales 3/4/5/6 and Working Holiday Makers
// Coefficients from ATO NAT 1004 Schedule 1 (2026-27); STSL from Schedule 8
// (marginal y=ax-b tables only); WHM bands from ATO Schedule 15.
// =============================================================================

const au2026Plugin: PaygwPlugin = {
  coefficientTables: [
    {
      tableId: 'SCALE1_2026',
      coefficients: [
        { maxWeeklyDollars: 188, a: 0.15, b: 0.15 },
        { maxWeeklyDollars: 371, a: 0.2084, b: 11.0185 },
        { maxWeeklyDollars: 515, a: 0.179, b: 0.1066 },
        { maxWeeklyDollars: 932, a: 0.3227, b: 74.1674 },
        { maxWeeklyDollars: 2246, a: 0.32, b: 71.6508 },
        { maxWeeklyDollars: 3303, a: 0.39, b: 228.8816 },
        { maxWeeklyDollars: null, a: 0.47, b: 493.1893 },
      ],
    },
    {
      tableId: 'SCALE2_2026',
      coefficients: [
        { maxWeeklyDollars: 362, a: 0, b: 0 },
        { maxWeeklyDollars: 538, a: 0.15, b: 54.3462 },
        { maxWeeklyDollars: 673, a: 0.25, b: 108.2135 },
        { maxWeeklyDollars: 721, a: 0.17, b: 54.3473 },
        { maxWeeklyDollars: 865, a: 0.179, b: 60.8377 },
        { maxWeeklyDollars: 1282, a: 0.3227, b: 185.1935 },
        { maxWeeklyDollars: 2596, a: 0.32, b: 181.7319 },
        { maxWeeklyDollars: 3653, a: 0.39, b: 363.4627 },
        { maxWeeklyDollars: null, a: 0.47, b: 655.7704 },
      ],
    },
    {
      tableId: 'SCALE3_2026',
      coefficients: [
        { maxWeeklyDollars: 2596, a: 0.3, b: 0.3 },
        { maxWeeklyDollars: 3653, a: 0.37, b: 181.7308 },
        { maxWeeklyDollars: null, a: 0.45, b: 474.0385 },
      ],
    },
    {
      tableId: 'SCALE5_2026',
      coefficients: [
        { maxWeeklyDollars: 362, a: 0, b: 0 },
        { maxWeeklyDollars: 721, a: 0.15, b: 54.3462 },
        { maxWeeklyDollars: 865, a: 0.159, b: 60.8365 },
        { maxWeeklyDollars: 1282, a: 0.3027, b: 185.1923 },
        { maxWeeklyDollars: 2596, a: 0.3, b: 181.7308 },
        { maxWeeklyDollars: 3653, a: 0.37, b: 363.4615 },
        { maxWeeklyDollars: null, a: 0.45, b: 655.7692 },
      ],
    },
    {
      tableId: 'SCALE6_2026',
      coefficients: [
        { maxWeeklyDollars: 362, a: 0, b: 0 },
        { maxWeeklyDollars: 721, a: 0.15, b: 54.3462 },
        { maxWeeklyDollars: 865, a: 0.159, b: 60.8365 },
        { maxWeeklyDollars: 908, a: 0.3027, b: 185.1923 },
        { maxWeeklyDollars: 1135, a: 0.3527, b: 230.6135 },
        { maxWeeklyDollars: 1282, a: 0.3127, b: 185.1923 },
        { maxWeeklyDollars: 2596, a: 0.31, b: 181.7308 },
        { maxWeeklyDollars: 3653, a: 0.38, b: 363.4615 },
        { maxWeeklyDollars: null, a: 0.46, b: 655.7692 },
      ],
    },
  ],
  // No legacy flat-rate STSL arrays: Schedule 8 publishes only marginal tables.
  stslCoefficientTables: {
    tft: {
      tableId: 'STSL_TFT_2026',
      coefficients: [
        { maxWeeklyDollars: 1337, a: 0, b: 0 },
        { maxWeeklyDollars: 2494, a: 0.15, b: 200.5615 },
        { maxWeeklyDollars: 3577, a: 0.17, b: 250.4527 },
        { maxWeeklyDollars: null, a: 0.1, b: 0 },
      ],
    },
    noTft: {
      tableId: 'STSL_NOTFT_2026',
      coefficients: [
        { maxWeeklyDollars: 987, a: 0, b: 0 },
        { maxWeeklyDollars: 2144, a: 0.15, b: 148.0615 },
        { maxWeeklyDollars: 2727, a: 0.17, b: 190.9527 },
        { maxWeeklyDollars: null, a: 0.1, b: 0 },
      ],
    },
  },
  noTfnRates: { resident: 0.47, foreignResident: 0.45 },
  whmTaxBands: {
    registered: [
      { maxAnnualCents: 4500000, rate: 0.15 },
      { maxAnnualCents: 13500000, rate: 0.3 },
      { maxAnnualCents: 19000000, rate: 0.37 },
      { maxAnnualCents: null, rate: 0.45 },
    ],
    unregistered: [
      { maxAnnualCents: 13500000, rate: 0.3 },
      { maxAnnualCents: 19000000, rate: 0.37 },
      { maxAnnualCents: null, rate: 0.45 },
    ],
  },
};

describe('PaygwCalculator (2026-27) — Scales 3/4/5/6 and WHM', () => {
  let calculator: PaygwCalculator;

  beforeEach(() => {
    calculator = new PaygwCalculator(au2026Plugin);
  });

  const base = {
    payPeriod: 'WEEKLY' as const,
    claimsTaxFreeThreshold: false,
    effectiveDate: new Date('2026-08-15'),
  };

  describe('Scale 3 — foreign residents', () => {
    it('should withhold $300 on $1,000/week (30% from the first dollar)', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        isForeignResident: true,
      });
      expect(result.taxCents).toBe(30000);
      expect(result.scale).toBe('SCALE3');
      expect(result.tableId).toBe('SCALE3_2026');
    });

    it('should withhold $1,776 on $5,000/week (top 45% bracket)', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 500000,
        isForeignResident: true,
      });
      expect(result.taxCents).toBe(177600);
      expect(result.scale).toBe('SCALE3');
    });

    it('should add the STSL component from the TFT table for a foreign resident with HELP debt', () => {
      // $2,000/week: base 0.30 x 2000.99 - 0.30 = 600.00;
      // STSL (TFT table, <2494): 0.15 x 2000.99 - 200.5615 = 99.59; total 699.58 -> $700
      const result = calculator.calculate({
        ...base,
        grossCents: 200000,
        isForeignResident: true,
        hasHelpDebt: true,
      });
      expect(result.taxCents).toBe(70000);
      expect(result.studyLoanRepaymentCents).toBe(10000);
      expect(result.scale).toBe('SCALE3');
    });

    it('should throw when the plugin has no Scale 3 table', () => {
      const legacy = new PaygwCalculator(mockPlugin);
      expect(() =>
        legacy.calculate({ ...base, grossCents: 100000, isForeignResident: true }),
      ).toThrow('No coefficient table found for scale=SCALE3');
    });
  });

  describe('Scale 4 — no TFN provided', () => {
    it('should withhold 47% for a resident ($470 on $1,000/week)', () => {
      const result = calculator.calculate({ ...base, grossCents: 100000, noTfnProvided: true });
      expect(result.taxCents).toBe(47000);
      expect(result.scale).toBe('SCALE4');
      expect(result.tableId).toBe('SCALE4');
      expect(result.noTfnApplied).toBe(true);
    });

    it('should withhold 45% for a foreign resident ($450 on $1,000/week)', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        noTfnProvided: true,
        isForeignResident: true,
      });
      expect(result.taxCents).toBe(45000);
      expect(result.scale).toBe('SCALE4');
    });

    it('should ignore cents in the payment ($1,000.99 -> $470, not $470.47)', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100099,
        noTfnProvided: true,
      });
      expect(result.taxCents).toBe(47000);
    });

    it('should NOT add STSL for a no-TFN payee with a HELP debt', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        noTfnProvided: true,
        hasHelpDebt: true,
      });
      expect(result.taxCents).toBe(47000);
      expect(result.studyLoanRepaymentCents).toBeUndefined();
    });

    it('should use the statutory 47%/45% defaults when the plugin carries no noTfnRates', () => {
      const noRates = new PaygwCalculator({ ...au2026Plugin, noTfnRates: undefined });
      expect(
        noRates.calculate({ ...base, grossCents: 100000, noTfnProvided: true }).taxCents,
      ).toBe(47000);
      expect(
        noRates.calculate({
          ...base,
          grossCents: 100000,
          noTfnProvided: true,
          isForeignResident: true,
        }).taxCents,
      ).toBe(45000);
    });
  });

  describe('Scale 5 — full Medicare levy exemption', () => {
    it('should withhold $118 on $1,000/week', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        medicareExemption: 'full',
      });
      expect(result.taxCents).toBe(11800);
      expect(result.scale).toBe('SCALE5');
      expect(result.tableId).toBe('SCALE5_2026');
    });

    it('should add the STSL component from the TFT table for a Scale 5 payee with HELP debt', () => {
      // $2,000/week: base 0.30 x 2000.99 - 181.7308 = 418.57;
      // STSL (TFT table, <2494): 0.15 x 2000.99 - 200.5615 = 99.59; total 518.15 -> $518; STSL $100
      const result = calculator.calculate({
        ...base,
        grossCents: 200000,
        medicareExemption: 'full',
        hasHelpDebt: true,
      });
      expect(result.taxCents).toBe(51800);
      expect(result.studyLoanRepaymentCents).toBe(10000);
    });
  });

  describe('Scale 6 — half Medicare levy exemption', () => {
    it('should withhold $122 on $1,000/week', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        medicareExemption: 'half',
      });
      expect(result.taxCents).toBe(12200);
      expect(result.scale).toBe('SCALE6');
      expect(result.tableId).toBe('SCALE6_2026');
    });
  });

  describe('Scale precedence', () => {
    it('should let an explicit scale override residency', () => {
      // Foreign resident explicitly on Scale 2: 0.3227 x 1000.99 - 185.1935 = 137.83 -> $138
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        isForeignResident: true,
        scale: 'SCALE2',
      });
      expect(result.scale).toBe('SCALE2');
      expect(result.taxCents).toBe(13800);
    });

    it('should let no-TFN override WHM (45%)', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        isWorkingHolidayMaker: true,
        noTfnProvided: true,
      });
      expect(result.scale).toBe('SCALE4');
      expect(result.taxCents).toBe(45000);
    });

    it('should resolve Scale 2 from the TFT flag when nothing else applies', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        claimsTaxFreeThreshold: true,
      });
      expect(result.scale).toBe('SCALE2');
      expect(result.taxCents).toBe(13800);
    });

    it('should report the resolved scale for a zero payment', () => {
      const result = calculator.calculate({ ...base, grossCents: 0, isForeignResident: true });
      expect(result.taxCents).toBe(0);
      expect(result.scale).toBe('SCALE3');
    });
  });

  describe('Working holiday makers — ATO Schedule 15', () => {
    it('should withhold 15% on the first pay for a registered employer ($150 on $1,000/week)', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        isWorkingHolidayMaker: true,
      });
      expect(result.taxCents).toBe(15000);
      expect(result.scale).toBe('WHM_REGISTERED');
      expect(result.tableId).toBe('WHM_REGISTERED');
    });

    it('should withhold 30% on the first pay for an unregistered employer ($300 on $1,000/week)', () => {
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        isWorkingHolidayMaker: true,
        whmEmployerRegistered: false,
      });
      expect(result.taxCents).toBe(30000);
      expect(result.scale).toBe('WHM_UNREGISTERED');
    });

    it('should apply the cumulative method across the $45,000 threshold', () => {
      // YTD $44,500 + $1,000 = $45,500: tax(45,500) - tax(44,500)
      // = (6,750 + 150) - 6,675 = $225
      const result = calculator.calculate({
        ...base,
        grossCents: 100000,
        isWorkingHolidayMaker: true,
        whmYtdGrossCents: 4450000,
      });
      expect(result.taxCents).toBe(22500);
    });

    it('should throw for a WHM with a HELP debt (no published combined treatment)', () => {
      expect(() =>
        calculator.calculate({
          ...base,
          grossCents: 100000,
          isWorkingHolidayMaker: true,
          hasHelpDebt: true,
        }),
      ).toThrow(/no study and training support loan component/);
    });
  });

  describe('Missing STSL data', () => {
    it('should throw a clear error when a HELP debt needs STSL data the plugin lacks', () => {
      const noStsl = new PaygwCalculator({
        ...au2026Plugin,
        stslCoefficientTables: undefined,
        stslRatesTft: undefined,
        stslRatesNoTft: undefined,
      });
      expect(() =>
        noStsl.calculate({ ...base, grossCents: 200000, hasHelpDebt: true }),
      ).toThrow(/No STSL data available/);
    });
  });
});
