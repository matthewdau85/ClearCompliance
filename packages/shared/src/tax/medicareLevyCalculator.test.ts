/**
 * Medicare Levy Calculator Tests
 *
 * Tests for Medicare Levy calculation including:
 * - Standard rate (2%)
 * - Half rate (1%)
 * - Exempt category
 * - Low-income shade-in
 * - Medicare Levy Surcharge (no PHI)
 * - Determinism
 */

import { describe, it, expect } from 'vitest';
import { MedicareLevyCalculator, MedicareLevyCalculationError } from './medicareLevyCalculator.js';
import type { MedicareLevyConfig } from './medicareLevyCalculator.js';

// 2025-26 Medicare Levy config
const config: MedicareLevyConfig = {
  standardRate: 0.02,
  halfRate: 0.01,
  lowIncomeThresholdCents: 2722200, // $27,222
  upperShadeInThresholdCents: 3402700, // $34,027
  shadeInRate: 0.1,
  surchargeThresholds: [
    { minAnnualCents: 9300100, rate: 0.01 },
    { minAnnualCents: 10800100, rate: 0.0125 },
    { minAnnualCents: 14400100, rate: 0.015 },
  ],
  effectiveFrom: '2025-07-01',
};

describe('MedicareLevyCalculator', () => {
  const calc = new MedicareLevyCalculator(config);

  describe('standard rate (full)', () => {
    it('should calculate 2% levy on income above upper threshold', () => {
      // $80,000 = 8,000,000 cents
      const result = calc.calculate({
        annualIncomeCents: 8000000,
        category: 'full',
        hasPrivateHealthInsurance: true,
      });
      expect(result.levyCents).toBe(160000); // $1,600
      expect(result.levyRate).toBe(0.02);
      expect(result.shadeInApplied).toBe(false);
    });

    it('should return zero levy for income below low-income threshold', () => {
      // $25,000 = 2,500,000 cents (below $27,222)
      const result = calc.calculate({
        annualIncomeCents: 2500000,
        category: 'full',
        hasPrivateHealthInsurance: true,
      });
      expect(result.levyCents).toBe(0);
      expect(result.shadeInApplied).toBe(false);
    });

    it('should return zero levy at exact low-income threshold', () => {
      const result = calc.calculate({
        annualIncomeCents: 2722200,
        category: 'full',
        hasPrivateHealthInsurance: true,
      });
      expect(result.levyCents).toBe(0);
    });

    it('should apply shade-in for income between thresholds', () => {
      // $30,000 = 3,000,000 cents (between $27,222 and $34,027)
      const result = calc.calculate({
        annualIncomeCents: 3000000,
        category: 'full',
        hasPrivateHealthInsurance: true,
      });
      // excess = 3,000,000 - 2,722,200 = 277,800 cents
      // levy = 277,800 * 0.10 = 27,780 cents
      expect(result.levyCents).toBe(27780);
      expect(result.shadeInApplied).toBe(true);
    });

    it('should apply full rate above upper shade-in threshold', () => {
      // $34,028 = 3,402,800 cents (just above $34,027)
      const result = calc.calculate({
        annualIncomeCents: 3402800,
        category: 'full',
        hasPrivateHealthInsurance: true,
      });
      // levy = 3,402,800 * 0.02 = 68,056 cents
      expect(result.levyCents).toBe(68056);
      expect(result.shadeInApplied).toBe(false);
    });
  });

  describe('half rate', () => {
    it('should calculate 1% levy on income above upper threshold', () => {
      const result = calc.calculate({
        annualIncomeCents: 8000000,
        category: 'half',
        hasPrivateHealthInsurance: true,
      });
      expect(result.levyCents).toBe(80000); // $800
      expect(result.levyRate).toBe(0.01);
    });

    it('should use half thresholds for shade-in', () => {
      // Half low threshold = $13,611, half upper threshold = $17,014
      // $15,000 = 1,500,000 cents (in half-rate shade-in zone)
      const result = calc.calculate({
        annualIncomeCents: 1500000,
        category: 'half',
        hasPrivateHealthInsurance: true,
      });
      // Half low threshold = 2,722,200 / 2 = 1,361,100
      // excess = 1,500,000 - 1,361,100 = 138,900 cents
      // levy = 138,900 * 0.10 = 13,890 cents
      expect(result.levyCents).toBe(13890);
      expect(result.shadeInApplied).toBe(true);
    });

    it('should return zero below half low-income threshold', () => {
      const result = calc.calculate({
        annualIncomeCents: 1000000, // $10,000 (below $13,611)
        category: 'half',
      });
      expect(result.levyCents).toBe(0);
    });
  });

  describe('exempt', () => {
    it('should return zero levy for exempt category regardless of income', () => {
      const result = calc.calculate({
        annualIncomeCents: 50000000, // $500,000
        category: 'exempt',
      });
      expect(result.levyCents).toBe(0);
      expect(result.surchargeCents).toBe(0);
      expect(result.totalCents).toBe(0);
      expect(result.category).toBe('exempt');
    });
  });

  describe('Medicare Levy Surcharge', () => {
    it('should apply Tier 1 surcharge (1%) without PHI', () => {
      // $95,000 = 9,500,000 cents (above $93,001)
      const result = calc.calculate({
        annualIncomeCents: 9500000,
        category: 'full',
        hasPrivateHealthInsurance: false,
      });
      expect(result.surchargeRate).toBe(0.01);
      expect(result.surchargeCents).toBe(95000); // $950
      expect(result.levyCents).toBe(190000); // $1,900 (base 2%)
      expect(result.totalCents).toBe(285000); // $2,850
    });

    it('should apply Tier 2 surcharge (1.25%) without PHI', () => {
      // $120,000 = 12,000,000 cents (above $108,001)
      const result = calc.calculate({
        annualIncomeCents: 12000000,
        category: 'full',
        hasPrivateHealthInsurance: false,
      });
      expect(result.surchargeRate).toBe(0.0125);
      expect(result.surchargeCents).toBe(150000); // $1,500
    });

    it('should apply Tier 3 surcharge (1.5%) without PHI', () => {
      // $200,000 = 20,000,000 cents (above $144,001)
      const result = calc.calculate({
        annualIncomeCents: 20000000,
        category: 'full',
        hasPrivateHealthInsurance: false,
      });
      expect(result.surchargeRate).toBe(0.015);
      expect(result.surchargeCents).toBe(300000); // $3,000
    });

    it('should NOT apply surcharge with PHI', () => {
      const result = calc.calculate({
        annualIncomeCents: 20000000,
        category: 'full',
        hasPrivateHealthInsurance: true,
      });
      expect(result.surchargeRate).toBe(0);
      expect(result.surchargeCents).toBe(0);
    });

    it('should NOT apply surcharge below Tier 1 threshold', () => {
      const result = calc.calculate({
        annualIncomeCents: 9000000, // $90,000 (below $93,001)
        category: 'full',
        hasPrivateHealthInsurance: false,
      });
      expect(result.surchargeRate).toBe(0);
      expect(result.surchargeCents).toBe(0);
    });

    it('should NOT apply surcharge for half-rate category', () => {
      const result = calc.calculate({
        annualIncomeCents: 20000000,
        category: 'half',
        hasPrivateHealthInsurance: false,
      });
      expect(result.surchargeCents).toBe(0);
    });
  });

  describe('edge cases', () => {
    it('should return zero for zero income', () => {
      const result = calc.calculate({
        annualIncomeCents: 0,
        category: 'full',
      });
      expect(result.levyCents).toBe(0);
      expect(result.totalCents).toBe(0);
    });

    it('should throw for negative income', () => {
      expect(() => calc.calculate({ annualIncomeCents: -100, category: 'full' })).toThrow(
        MedicareLevyCalculationError,
      );
    });

    it('should handle very large income', () => {
      const result = calc.calculate({
        annualIncomeCents: 100000000000, // $1,000,000,000
        category: 'full',
        hasPrivateHealthInsurance: false,
      });
      expect(result.levyCents).toBe(2000000000); // 2%
      expect(result.surchargeRate).toBe(0.015); // Tier 3
    });
  });

  describe('determinism', () => {
    it('should produce identical results for same inputs', () => {
      const input = {
        annualIncomeCents: 8500000,
        category: 'full' as const,
        hasPrivateHealthInsurance: false,
      };
      const r1 = calc.calculate(input);
      const r2 = calc.calculate(input);
      expect(r1).toEqual(r2);
    });
  });
});
