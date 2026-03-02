// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * GST Calculator Tests
 *
 * Tests for GST calculation including:
 * - GST-inclusive and GST-exclusive calculations
 * - Exemptions
 * - Determinism
 * - Edge cases
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { GstCalculator, GstCalculationError, type GstConfig } from './gstCalculator.js';

// Mock GST config (matches AU 2024-25 structure)
const mockGstConfig: GstConfig = {
  standardRate: 0.1,
  exemptions: [
    'HEALTH_SERVICES',
    'EDUCATION',
    'CHILDCARE',
    'FRESH_FOOD',
    'WATER_SEWERAGE',
    'EXPORTS',
  ],
  inputTaxedCategories: ['FINANCIAL_SERVICES', 'RESIDENTIAL_RENT'],
};

describe('GstCalculator', () => {
  let calculator: GstCalculator;

  beforeEach(() => {
    calculator = new GstCalculator(mockGstConfig);
  });

  describe('GST-exclusive calculations', () => {
    it('should calculate GST on $100 exclusive', () => {
      const result = calculator.calculate({
        amountCents: 10000,
        isGstInclusive: false,
      });

      expect(result.inputAmountCents).toBe(10000);
      expect(result.gstAmountCents).toBe(1000); // 10% of 10000
      expect(result.gstExclusiveAmountCents).toBe(10000);
      expect(result.gstInclusiveAmountCents).toBe(11000);
      expect(result.rate).toBe(0.1);
      expect(result.isExempt).toBe(false);
    });

    it('should calculate GST on $1000 exclusive', () => {
      const result = calculator.calculate({
        amountCents: 100000,
        isGstInclusive: false,
      });

      expect(result.gstAmountCents).toBe(10000);
      expect(result.gstInclusiveAmountCents).toBe(110000);
    });

    it('should use calculateFromExclusive helper', () => {
      const result = calculator.calculateFromExclusive(10000);

      expect(result.gstAmountCents).toBe(1000);
      expect(result.gstInclusiveAmountCents).toBe(11000);
    });
  });

  describe('GST-inclusive calculations', () => {
    it('should calculate GST on $110 inclusive', () => {
      const result = calculator.calculate({
        amountCents: 11000,
        isGstInclusive: true,
      });

      expect(result.inputAmountCents).toBe(11000);
      expect(result.gstAmountCents).toBe(1000); // 11000 / 11
      expect(result.gstExclusiveAmountCents).toBe(10000);
      expect(result.gstInclusiveAmountCents).toBe(11000);
      expect(result.rate).toBe(0.1);
    });

    it('should calculate GST on $1100 inclusive', () => {
      const result = calculator.calculate({
        amountCents: 110000,
        isGstInclusive: true,
      });

      expect(result.gstAmountCents).toBe(10000);
      expect(result.gstExclusiveAmountCents).toBe(100000);
    });

    it('should use calculateFromInclusive helper', () => {
      const result = calculator.calculateFromInclusive(11000);

      expect(result.gstAmountCents).toBe(1000);
      expect(result.gstExclusiveAmountCents).toBe(10000);
    });
  });

  describe('GST-free exemptions', () => {
    it('should exempt health services as GST_FREE', () => {
      const result = calculator.calculate({
        amountCents: 10000,
        isGstInclusive: false,
        category: 'HEALTH_SERVICES',
      });

      expect(result.gstAmountCents).toBe(0);
      expect(result.gstExclusiveAmountCents).toBe(10000);
      expect(result.gstInclusiveAmountCents).toBe(10000);
      expect(result.isExempt).toBe(true);
      expect(result.exemptionType).toBe('GST_FREE');
      expect(result.rate).toBe(0);
    });

    it('should exempt fresh food as GST_FREE', () => {
      const result = calculator.calculate({
        amountCents: 5000,
        isGstInclusive: false,
        category: 'FRESH_FOOD',
      });

      expect(result.gstAmountCents).toBe(0);
      expect(result.isExempt).toBe(true);
      expect(result.exemptionType).toBe('GST_FREE');
    });

    it('should exempt exports as GST_FREE', () => {
      const result = calculator.calculate({
        amountCents: 100000,
        isGstInclusive: false,
        category: 'EXPORTS',
      });

      expect(result.gstAmountCents).toBe(0);
      expect(result.isExempt).toBe(true);
      expect(result.exemptionType).toBe('GST_FREE');
    });
  });

  describe('input-taxed categories', () => {
    it('should exempt financial services as INPUT_TAXED', () => {
      const result = calculator.calculate({
        amountCents: 10000,
        isGstInclusive: false,
        category: 'FINANCIAL_SERVICES',
      });

      expect(result.gstAmountCents).toBe(0);
      expect(result.isExempt).toBe(true);
      expect(result.exemptionType).toBe('INPUT_TAXED');
    });

    it('should exempt residential rent as INPUT_TAXED', () => {
      const result = calculator.calculate({
        amountCents: 200000,
        isGstInclusive: false,
        category: 'RESIDENTIAL_RENT',
      });

      expect(result.gstAmountCents).toBe(0);
      expect(result.isExempt).toBe(true);
      expect(result.exemptionType).toBe('INPUT_TAXED');
    });
  });

  describe('taxable supplies', () => {
    it('should not exempt unknown categories', () => {
      const result = calculator.calculate({
        amountCents: 10000,
        isGstInclusive: false,
        category: 'UNKNOWN_CATEGORY',
      });

      expect(result.gstAmountCents).toBe(1000);
      expect(result.isExempt).toBe(false);
      expect(result.exemptionType).toBeNull();
    });

    it('should apply GST when no category specified', () => {
      const result = calculator.calculate({
        amountCents: 10000,
        isGstInclusive: false,
      });

      expect(result.gstAmountCents).toBe(1000);
      expect(result.isExempt).toBe(false);
      expect(result.exemptionType).toBeNull();
    });
  });

  describe('edge cases', () => {
    it('should handle zero amount', () => {
      const result = calculator.calculate({
        amountCents: 0,
        isGstInclusive: false,
      });

      expect(result.gstAmountCents).toBe(0);
      expect(result.gstExclusiveAmountCents).toBe(0);
      expect(result.gstInclusiveAmountCents).toBe(0);
    });

    it('should throw for negative amount', () => {
      expect(() =>
        calculator.calculate({
          amountCents: -10000,
          isGstInclusive: false,
        }),
      ).toThrow(GstCalculationError);
    });

    it('should handle small amounts', () => {
      const result = calculator.calculate({
        amountCents: 1, // 1 cent
        isGstInclusive: false,
      });

      // 10% of 1 cent = 0.1, rounded to 0
      expect(result.gstAmountCents).toBe(0);
    });

    it('should handle amounts that round', () => {
      const result = calculator.calculate({
        amountCents: 5, // 5 cents
        isGstInclusive: false,
      });

      // 10% of 5 cents = 0.5, rounded to 1
      expect(result.gstAmountCents).toBe(1);
    });
  });

  describe('determinism', () => {
    it('should produce identical results for same inputs', () => {
      const input = {
        amountCents: 12345,
        isGstInclusive: false,
      };

      const result1 = calculator.calculate(input);
      const result2 = calculator.calculate(input);
      const result3 = calculator.calculate(input);

      expect(result1).toEqual(result2);
      expect(result2).toEqual(result3);
    });

    it('should produce consistent results across 100 iterations', () => {
      const input = {
        amountCents: 99999,
        isGstInclusive: true,
      };

      const firstResult = calculator.calculate(input);

      for (let i = 0; i < 100; i++) {
        const result = calculator.calculate(input);
        expect(result.gstAmountCents).toBe(firstResult.gstAmountCents);
      }
    });
  });

  describe('rounding', () => {
    it('should round GST to nearest cent', () => {
      // Test various amounts
      const amounts = [11, 22, 33, 44, 55, 66, 77, 88, 99];

      for (const amount of amounts) {
        const result = calculator.calculate({
          amountCents: amount,
          isGstInclusive: false,
        });

        expect(Number.isInteger(result.gstAmountCents)).toBe(true);
      }
    });
  });

  describe('inverse calculations', () => {
    it('should be reversible: exclusive → inclusive → exclusive', () => {
      const originalAmount = 10000;

      // Calculate inclusive from exclusive
      const inclusive = calculator.calculateFromExclusive(originalAmount);

      // Calculate back from inclusive
      const reversed = calculator.calculateFromInclusive(inclusive.gstInclusiveAmountCents);

      expect(reversed.gstExclusiveAmountCents).toBe(originalAmount);
    });

    it('should be reversible for various amounts', () => {
      const amounts = [1000, 5000, 10000, 25000, 100000];

      for (const amount of amounts) {
        const inclusive = calculator.calculateFromExclusive(amount);
        const reversed = calculator.calculateFromInclusive(inclusive.gstInclusiveAmountCents);

        expect(reversed.gstExclusiveAmountCents).toBe(amount);
      }
    });
  });
});
