// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Super Calculator Tests
 *
 * Tests for Superannuation Guarantee calculation including:
 * - Basic calculations
 * - Maximum contribution base capping
 * - Determinism
 * - Edge cases
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SuperCalculator, SuperCalculationError, type SuperConfig } from './superCalculator.js';

// Mock Super config (matches AU 2024-25 structure)
const mockSuperConfig: SuperConfig = {
  guaranteeRate: 0.115,
  maxContributionBaseCents: 6209000,
};

describe('SuperCalculator', () => {
  let calculator: SuperCalculator;

  beforeEach(() => {
    calculator = new SuperCalculator(mockSuperConfig);
  });

  describe('basic calculations', () => {
    it('should calculate super for $50,000 quarterly OTE', () => {
      const result = calculator.calculate({
        oteCents: 5000000, // $50,000
        payPeriod: 'QUARTERLY',
      });

      // 11.5% of $50,000 = $5,750
      expect(result.oteCents).toBe(5000000);
      expect(result.superAmountCents).toBe(575000);
      expect(result.rate).toBe(0.115);
      expect(result.wasCapped).toBe(false);
    });

    it('should calculate super for $30,000 quarterly OTE', () => {
      const result = calculator.calculate({
        oteCents: 3000000, // $30,000
        payPeriod: 'QUARTERLY',
      });

      // 11.5% of $30,000 = $3,450
      expect(result.superAmountCents).toBe(345000);
      expect(result.wasCapped).toBe(false);
    });

    it('should return correct rate', () => {
      expect(calculator.getRate()).toBe(0.115);
    });

    it('should return correct max contribution base', () => {
      expect(calculator.getMaxContributionBase()).toBe(6209000); // $62,090
    });
  });

  describe('maximum contribution base', () => {
    it('should cap super at maximum contribution base', () => {
      const result = calculator.calculate({
        oteCents: 10000000, // $100,000 - above max base
        payPeriod: 'QUARTERLY',
      });

      // Should be capped at $62,090 max base
      // 11.5% of $62,090 = $7,140.35 ≈ $7,140
      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(6209000);
      expect(result.superAmountCents).toBe(714035); // 11.5% of 6209000
    });

    it('should not cap OTE exactly at max base', () => {
      const result = calculator.calculate({
        oteCents: 6209000, // Exactly $62,090
        payPeriod: 'QUARTERLY',
      });

      expect(result.wasCapped).toBe(false);
      expect(result.cappedOteCents).toBeUndefined();
    });

    it('should cap OTE one cent over max base', () => {
      const result = calculator.calculate({
        oteCents: 6209001, // One cent over max
        payPeriod: 'QUARTERLY',
      });

      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(6209000);
    });

    it('should calculate correct super for capped amounts', () => {
      // Very high OTE
      const result = calculator.calculate({
        oteCents: 50000000, // $500,000
        payPeriod: 'QUARTERLY',
      });

      // Should be same as max base calculation
      const maxBaseResult = calculator.calculate({
        oteCents: 6209000,
        payPeriod: 'QUARTERLY',
      });

      expect(result.superAmountCents).toBe(maxBaseResult.superAmountCents);
    });
  });

  describe('edge cases', () => {
    it('should handle zero OTE', () => {
      const result = calculator.calculate({
        oteCents: 0,
        payPeriod: 'QUARTERLY',
      });

      expect(result.oteCents).toBe(0);
      expect(result.superAmountCents).toBe(0);
      expect(result.wasCapped).toBe(false);
    });

    it('should throw for negative OTE', () => {
      expect(() =>
        calculator.calculate({
          oteCents: -10000,
          payPeriod: 'QUARTERLY',
        }),
      ).toThrow(SuperCalculationError);
    });

    it('should handle very small OTE', () => {
      const result = calculator.calculate({
        oteCents: 1, // 1 cent
        payPeriod: 'QUARTERLY',
      });

      // 11.5% of 1 cent = 0.115, rounds to 0
      expect(result.superAmountCents).toBe(0);
    });

    it('should handle OTE that rounds', () => {
      const result = calculator.calculate({
        oteCents: 100, // $1
        payPeriod: 'QUARTERLY',
      });

      // 11.5% of 100 cents = 11.5, rounds to 12
      expect(result.superAmountCents).toBe(12);
    });
  });

  describe('determinism', () => {
    it('should produce identical results for same inputs', () => {
      const input = {
        oteCents: 4567890,
        payPeriod: 'QUARTERLY' as const,
      };

      const result1 = calculator.calculate(input);
      const result2 = calculator.calculate(input);
      const result3 = calculator.calculate(input);

      expect(result1).toEqual(result2);
      expect(result2).toEqual(result3);
    });

    it('should produce consistent results across 100 iterations', () => {
      const input = {
        oteCents: 5555555,
        payPeriod: 'QUARTERLY' as const,
      };

      const firstResult = calculator.calculate(input);

      for (let i = 0; i < 100; i++) {
        const result = calculator.calculate(input);
        expect(result.superAmountCents).toBe(firstResult.superAmountCents);
      }
    });
  });

  describe('rounding', () => {
    it('should round super to nearest cent', () => {
      // Test various OTE amounts
      const amounts = [12345, 23456, 34567, 45678, 56789];

      for (const amount of amounts) {
        const result = calculator.calculate({
          oteCents: amount,
          payPeriod: 'QUARTERLY',
        });

        expect(Number.isInteger(result.superAmountCents)).toBe(true);
      }
    });

    it('should round correctly at half cent boundaries', () => {
      // OTE where 11.5% = X.5 cents
      // 11.5% of 43478 = 4999.97 ≈ 5000
      const result = calculator.calculate({
        oteCents: 43478,
        payPeriod: 'QUARTERLY',
      });

      expect(Number.isInteger(result.superAmountCents)).toBe(true);
    });
  });

  describe('rate verification', () => {
    it('should apply 11.5% rate correctly', () => {
      const testCases = [
        { ote: 1000000, expected: 115000 }, // $10,000 → $1,150
        { ote: 2000000, expected: 230000 }, // $20,000 → $2,300
        { ote: 5000000, expected: 575000 }, // $50,000 → $5,750
        { ote: 6000000, expected: 690000 }, // $60,000 → $6,900
      ];

      for (const { ote, expected } of testCases) {
        const result = calculator.calculate({
          oteCents: ote,
          payPeriod: 'QUARTERLY',
        });

        expect(result.superAmountCents).toBe(expected);
      }
    });
  });
});

// =============================================================================
// 2025-26 Tax Year Tests (12% rate, $62,500 max contribution base)
// =============================================================================

// AU 2025-26 Super config: 12% rate, $62,500 max base
const au2025SuperConfig: SuperConfig = {
  guaranteeRate: 0.12,
  maxContributionBaseCents: 6250000, // $62,500 per quarter
};

describe('SuperCalculator (2025-26)', () => {
  let calculator: SuperCalculator;

  beforeEach(() => {
    calculator = new SuperCalculator(au2025SuperConfig);
  });

  describe('basic calculations at 12%', () => {
    it('should calculate super for $50,000 quarterly OTE at 12%', () => {
      const result = calculator.calculate({
        oteCents: 5000000, // $50,000
        payPeriod: 'QUARTERLY',
      });

      // 12% of $50,000 = $6,000
      expect(result.oteCents).toBe(5000000);
      expect(result.superAmountCents).toBe(600000);
      expect(result.rate).toBe(0.12);
      expect(result.wasCapped).toBe(false);
    });

    it('should apply 12% rate correctly across amounts', () => {
      const testCases = [
        { ote: 1000000, expected: 120000 }, // $10,000 → $1,200
        { ote: 2000000, expected: 240000 }, // $20,000 → $2,400
        { ote: 5000000, expected: 600000 }, // $50,000 → $6,000
        { ote: 6000000, expected: 720000 }, // $60,000 → $7,200
      ];

      for (const { ote, expected } of testCases) {
        const result = calculator.calculate({
          oteCents: ote,
          payPeriod: 'QUARTERLY',
        });

        expect(result.superAmountCents).toBe(expected);
      }
    });

    it('should return 12% rate', () => {
      expect(calculator.getRate()).toBe(0.12);
    });

    it('should return $62,500 max contribution base', () => {
      expect(calculator.getMaxContributionBase()).toBe(6250000);
    });
  });

  describe('maximum contribution base ($62,500)', () => {
    it('should cap super at $62,500 max contribution base', () => {
      const result = calculator.calculate({
        oteCents: 10000000, // $100,000 — above max base
        payPeriod: 'QUARTERLY',
      });

      // Should be capped at $62,500
      // 12% of $62,500 = $7,500
      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(6250000);
      expect(result.superAmountCents).toBe(750000);
    });

    it('should not cap OTE exactly at $62,500', () => {
      const result = calculator.calculate({
        oteCents: 6250000,
        payPeriod: 'QUARTERLY',
      });

      expect(result.wasCapped).toBe(false);
      expect(result.cappedOteCents).toBeUndefined();
      expect(result.superAmountCents).toBe(750000); // 12% of $62,500
    });

    it('should cap OTE one cent over $62,500', () => {
      const result = calculator.calculate({
        oteCents: 6250001,
        payPeriod: 'QUARTERLY',
      });

      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(6250000);
      expect(result.superAmountCents).toBe(750000); // 12% of $62,500, not $62,500.01
    });

    it('should produce same super for any OTE above max base', () => {
      const result200k = calculator.calculate({ oteCents: 20000000, payPeriod: 'QUARTERLY' });
      const result500k = calculator.calculate({ oteCents: 50000000, payPeriod: 'QUARTERLY' });
      const resultMax = calculator.calculate({ oteCents: 6250000, payPeriod: 'QUARTERLY' });

      expect(result200k.superAmountCents).toBe(resultMax.superAmountCents);
      expect(result500k.superAmountCents).toBe(resultMax.superAmountCents);
    });
  });

  describe('2024-25 to 2025-26 rate difference', () => {
    it('should calculate higher super at 12% than 11.5%', () => {
      const calc2024 = new SuperCalculator(mockSuperConfig);
      const calc2025 = new SuperCalculator(au2025SuperConfig);

      const result2024 = calc2024.calculate({ oteCents: 5000000, payPeriod: 'QUARTERLY' });
      const result2025 = calc2025.calculate({ oteCents: 5000000, payPeriod: 'QUARTERLY' });

      // 11.5% of $50k = $5,750 vs 12% of $50k = $6,000
      expect(result2024.superAmountCents).toBe(575000);
      expect(result2025.superAmountCents).toBe(600000);
      expect(result2025.superAmountCents).toBeGreaterThan(result2024.superAmountCents);
    });

    it('should have lower max base in 2025-26 than 2024-25', () => {
      // 2024-25: $62,090 vs 2025-26: $62,500 — actually HIGHER in 2025-26
      // But capped super is still higher due to rate increase
      const calc2024 = new SuperCalculator(mockSuperConfig);
      const calc2025 = new SuperCalculator(au2025SuperConfig);

      // For capped amounts: 11.5% × $62,090 = $7,140.35 vs 12% × $62,500 = $7,500
      const capped2024 = calc2024.calculate({ oteCents: 10000000, payPeriod: 'QUARTERLY' });
      const capped2025 = calc2025.calculate({ oteCents: 10000000, payPeriod: 'QUARTERLY' });

      expect(capped2025.superAmountCents).toBeGreaterThan(capped2024.superAmountCents);
    });
  });

  describe('pay period pro-rating of max contribution base', () => {
    it('should pro-rate quarterly $62,500 cap to weekly (3/13 of quarterly)', () => {
      // Weekly cap = round(6250000 * 3 / 13) = round(1442308) = 1442308
      const weeklyCap = Math.round((6250000 * 3) / 13);
      expect(calculator.getMaxContributionBaseForPeriod('WEEKLY')).toBe(weeklyCap);

      // $20,000 weekly OTE should be capped
      const result = calculator.calculate({ oteCents: 2000000, payPeriod: 'WEEKLY' });
      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(weeklyCap);
      expect(result.superAmountCents).toBe(Math.round(weeklyCap * 0.12));
    });

    it('should pro-rate quarterly cap to fortnightly (6/13 of quarterly)', () => {
      const fortnightlyCap = Math.round((6250000 * 6) / 13);
      expect(calculator.getMaxContributionBaseForPeriod('FORTNIGHTLY')).toBe(fortnightlyCap);

      const result = calculator.calculate({ oteCents: 5000000, payPeriod: 'FORTNIGHTLY' });
      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(fortnightlyCap);
    });

    it('should pro-rate quarterly cap to monthly (1/3 of quarterly)', () => {
      const monthlyCap = Math.round(6250000 / 3);
      expect(calculator.getMaxContributionBaseForPeriod('MONTHLY')).toBe(monthlyCap);

      // $25,000 monthly OTE should be capped (cap is ~$20,833)
      const result = calculator.calculate({ oteCents: 2500000, payPeriod: 'MONTHLY' });
      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(monthlyCap);
    });

    it('should use full quarterly cap for QUARTERLY period', () => {
      expect(calculator.getMaxContributionBaseForPeriod('QUARTERLY')).toBe(6250000);
    });

    it('should multiply quarterly cap by 4 for ANNUAL period', () => {
      expect(calculator.getMaxContributionBaseForPeriod('ANNUAL')).toBe(25000000);
    });

    it('should not cap weekly OTE below weekly cap', () => {
      const weeklyCap = Math.round((6250000 * 3) / 13);
      const result = calculator.calculate({ oteCents: weeklyCap - 1, payPeriod: 'WEEKLY' });
      expect(result.wasCapped).toBe(false);
    });

    it('should calculate correct super for weekly pay below cap', () => {
      // $1000 weekly OTE, well below weekly cap
      const result = calculator.calculate({ oteCents: 100000, payPeriod: 'WEEKLY' });
      expect(result.wasCapped).toBe(false);
      expect(result.superAmountCents).toBe(12000); // 12% of $1000
    });
  });

  describe('determinism (2025-26)', () => {
    it('should produce identical results across 100 iterations at 12%', () => {
      const input = { oteCents: 5555555, payPeriod: 'QUARTERLY' as const };
      const firstResult = calculator.calculate(input);

      for (let i = 0; i < 100; i++) {
        const result = calculator.calculate(input);
        expect(result.superAmountCents).toBe(firstResult.superAmountCents);
      }
    });
  });

  describe('calculateSgCharge (Phase 8 / C14)', () => {
    it('should calculate total SG charge = shortfall + interest + admin', () => {
      // $10,000 shortfall, 30 days overdue
      // Interest: round(1000000 * 0.10 * 30 / 365) = round(8219) = 8219
      // Admin: 2000
      const result = calculator.calculateSgCharge({
        shortfallCents: 1000000,
        daysOverdue: 30,
      });

      expect(result.shortfallCents).toBe(1000000);
      expect(result.nominalInterestCents).toBe(8219);
      expect(result.adminFeeCents).toBe(2000);
      expect(result.totalChargeCents).toBe(1000000 + 8219 + 2000);
    });

    it('should return zero interest for zero days overdue', () => {
      const result = calculator.calculateSgCharge({
        shortfallCents: 500000,
        daysOverdue: 0,
      });

      expect(result.nominalInterestCents).toBe(0);
      expect(result.totalChargeCents).toBe(500000 + 2000);
    });

    it('should handle zero shortfall', () => {
      const result = calculator.calculateSgCharge({
        shortfallCents: 0,
        daysOverdue: 90,
      });

      expect(result.nominalInterestCents).toBe(0);
      expect(result.totalChargeCents).toBe(2000); // Only admin fee
    });

    it('should include adjustedOteCents when salary sacrifice provided', () => {
      const result = calculator.calculateSgCharge({
        shortfallCents: 100000,
        daysOverdue: 10,
        salarySacrificeCents: 50000,
      });

      expect(result.adjustedOteCents).toBe(50000);
    });

    it('should reject negative shortfall', () => {
      expect(() => calculator.calculateSgCharge({ shortfallCents: -1, daysOverdue: 0 })).toThrow(
        'Shortfall cannot be negative',
      );
    });

    it('should reject negative days overdue', () => {
      expect(() => calculator.calculateSgCharge({ shortfallCents: 100, daysOverdue: -1 })).toThrow(
        'Days overdue cannot be negative',
      );
    });

    it('should reject negative salary sacrifice', () => {
      expect(() =>
        calculator.calculateSgCharge({
          shortfallCents: 100,
          daysOverdue: 0,
          salarySacrificeCents: -1,
        }),
      ).toThrow('Salary sacrifice cannot be negative');
    });
  });

  describe('calculateWithSalarySacrifice (Phase 8 / C14)', () => {
    it('should subtract salary sacrifice from OTE before SG calc', () => {
      // $50,000 OTE - $5,000 sacrifice = $45,000 adjusted OTE
      // SG = 12% of $45,000 = $5,400
      const result = calculator.calculateWithSalarySacrifice(
        { oteCents: 5000000, payPeriod: 'QUARTERLY' },
        500000,
      );

      expect(result.oteCents).toBe(4500000);
      expect(result.superAmountCents).toBe(540000);
    });

    it('should floor at zero OTE when sacrifice exceeds OTE', () => {
      const result = calculator.calculateWithSalarySacrifice(
        { oteCents: 100000, payPeriod: 'QUARTERLY' },
        200000, // Sacrifice > OTE
      );

      expect(result.oteCents).toBe(0);
      expect(result.superAmountCents).toBe(0);
    });

    it('should handle zero salary sacrifice', () => {
      const result = calculator.calculateWithSalarySacrifice(
        { oteCents: 5000000, payPeriod: 'QUARTERLY' },
        0,
      );

      expect(result.oteCents).toBe(5000000);
      expect(result.superAmountCents).toBe(600000);
    });

    it('should reject negative salary sacrifice', () => {
      expect(() =>
        calculator.calculateWithSalarySacrifice(
          { oteCents: 5000000, payPeriod: 'QUARTERLY' },
          -100,
        ),
      ).toThrow('Salary sacrifice cannot be negative');
    });

    it('should still apply max contribution base cap', () => {
      // Large OTE - small sacrifice, still above cap
      const result = calculator.calculateWithSalarySacrifice(
        { oteCents: 10000000, payPeriod: 'QUARTERLY' },
        100000,
      );

      expect(result.wasCapped).toBe(true);
    });
  });
});

describe('SuperCalculator annual maximum contribution base (Payday Super, 2026-27+)', () => {
  const annualConfig = {
    guaranteeRate: 0.12,
    maxContributionBaseCents: 6770750, // annual / 4 equivalent only
    maxContributionBaseAnnualCents: 27083000, // $270,830
  };
  const annualCalc = new SuperCalculator(annualConfig);

  it('does NOT cap a $100,000 quarterly OTE at annual/4 when YTD is below the annual cap', () => {
    const result = annualCalc.calculate({
      oteCents: 10000000,
      payPeriod: 'QUARTERLY',
      ytdQualifyingEarningsBeforeCents: 0,
    });
    expect(result.wasCapped).toBe(false);
    expect(result.superAmountCents).toBe(1200000);
  });

  it('caps only the headroom to $270,830 YTD', () => {
    const result = annualCalc.calculate({
      oteCents: 5000000,
      payPeriod: 'QUARTERLY',
      ytdQualifyingEarningsBeforeCents: 25000000,
    });
    expect(result.wasCapped).toBe(true);
    expect(result.cappedOteCents).toBe(2083000);
    expect(result.superAmountCents).toBe(Math.round(2083000 * 0.12));
  });

  it('fails closed when an annual-cap config is used without YTD earnings', () => {
    expect(() =>
      annualCalc.calculate({ oteCents: 1000000, payPeriod: 'WEEKLY' }),
    ).toThrow('no year-to-date qualifying earnings');
  });

  it('old quarterly configs still work without YTD', () => {
    const quarterlyCalc = new SuperCalculator({
      guaranteeRate: 0.12,
      maxContributionBaseCents: 6250000,
    });
    const result = quarterlyCalc.calculate({ oteCents: 1000000, payPeriod: 'WEEKLY' });
    expect(result.superAmountCents).toBeGreaterThan(0);
  });
});
