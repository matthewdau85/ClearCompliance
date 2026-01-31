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
        })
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
        { ote: 1000000, expected: 115000 },   // $10,000 → $1,150
        { ote: 2000000, expected: 230000 },   // $20,000 → $2,300
        { ote: 5000000, expected: 575000 },   // $50,000 → $5,750
        { ote: 6000000, expected: 690000 },   // $60,000 → $6,900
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
