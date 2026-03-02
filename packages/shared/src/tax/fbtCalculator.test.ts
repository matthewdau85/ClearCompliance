// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * FBT (Fringe Benefits Tax) Calculator Tests
 *
 * Tests for the FBT calculator using ATO-published rates.
 * FBT rate: 47%, Type 1 gross-up: 2.0802, Type 2 gross-up: 1.8868
 */

import { describe, it, expect } from 'vitest';
import { FbtCalculator, FbtCalculationError } from './fbtCalculator.js';
import type { FbtConfig } from './fbtCalculator.js';

const testConfig: FbtConfig = {
  rate: 0.47,
  type1GrossUpRate: 2.0802,
  type2GrossUpRate: 1.8868,
};

describe('FbtCalculator', () => {
  const calculator = new FbtCalculator(testConfig);

  describe('Type 1 gross-up (GST credits claimed)', () => {
    it('should calculate FBT for $10,000 benefit', () => {
      const result = calculator.calculate({
        taxableValueCents: 1000000,
        grossUpType: 1,
      });

      // grossedUp = 1000000 * 2.0802 = 2080200
      expect(result.grossedUpValueCents).toBe(2080200);
      // fbt = 2080200 * 0.47 = 977694
      expect(result.fbtAmountCents).toBe(977694);
      expect(result.grossUpRate).toBe(2.0802);
      expect(result.fbtRate).toBe(0.47);
      expect(result.taxableValueCents).toBe(1000000);
    });

    it('should calculate FBT for $5,000 benefit', () => {
      const result = calculator.calculate({
        taxableValueCents: 500000,
        grossUpType: 1,
      });

      // grossedUp = 500000 * 2.0802 = 1040100
      expect(result.grossedUpValueCents).toBe(1040100);
      // fbt = 1040100 * 0.47 = 488847
      expect(result.fbtAmountCents).toBe(488847);
    });

    it('should calculate FBT for $1 benefit', () => {
      const result = calculator.calculate({
        taxableValueCents: 100,
        grossUpType: 1,
      });

      // grossedUp = 100 * 2.0802 = 208.02 → 208
      expect(result.grossedUpValueCents).toBe(208);
      // fbt = 208 * 0.47 = 97.76 → 98
      expect(result.fbtAmountCents).toBe(98);
    });
  });

  describe('Type 2 gross-up (no GST credits)', () => {
    it('should calculate FBT for $10,000 benefit', () => {
      const result = calculator.calculate({
        taxableValueCents: 1000000,
        grossUpType: 2,
      });

      // grossedUp = 1000000 * 1.8868 = 1886800
      expect(result.grossedUpValueCents).toBe(1886800);
      // fbt = 1886800 * 0.47 = 886796
      expect(result.fbtAmountCents).toBe(886796);
      expect(result.grossUpRate).toBe(1.8868);
      expect(result.fbtRate).toBe(0.47);
    });

    it('should calculate FBT for $5,000 benefit', () => {
      const result = calculator.calculate({
        taxableValueCents: 500000,
        grossUpType: 2,
      });

      // grossedUp = 500000 * 1.8868 = 943400
      expect(result.grossedUpValueCents).toBe(943400);
      // fbt = 943400 * 0.47 = 443398
      expect(result.fbtAmountCents).toBe(443398);
    });
  });

  describe('Type 1 vs Type 2 comparison', () => {
    it('should produce higher FBT for Type 1 than Type 2', () => {
      const type1 = calculator.calculate({ taxableValueCents: 1000000, grossUpType: 1 });
      const type2 = calculator.calculate({ taxableValueCents: 1000000, grossUpType: 2 });

      expect(type1.fbtAmountCents).toBeGreaterThan(type2.fbtAmountCents);
      expect(type1.grossedUpValueCents).toBeGreaterThan(type2.grossedUpValueCents);
      expect(type1.effectiveRate).toBeGreaterThan(type2.effectiveRate);
    });
  });

  describe('effective rate', () => {
    it('should calculate correct effective rate for Type 1', () => {
      const result = calculator.calculate({ taxableValueCents: 1000000, grossUpType: 1 });
      // effectiveRate = fbtAmount / taxableValue = 977694 / 1000000
      expect(result.effectiveRate).toBeCloseTo(0.977694, 5);
    });

    it('should calculate correct effective rate for Type 2', () => {
      const result = calculator.calculate({ taxableValueCents: 1000000, grossUpType: 2 });
      // effectiveRate = fbtAmount / taxableValue = 886796 / 1000000
      expect(result.effectiveRate).toBeCloseTo(0.886796, 5);
    });
  });

  describe('edge cases', () => {
    it('should return zeros for zero amount', () => {
      const result = calculator.calculate({ taxableValueCents: 0, grossUpType: 1 });

      expect(result.taxableValueCents).toBe(0);
      expect(result.grossedUpValueCents).toBe(0);
      expect(result.fbtAmountCents).toBe(0);
      expect(result.effectiveRate).toBe(0);
    });

    it('should throw for negative amount', () => {
      expect(() => calculator.calculate({ taxableValueCents: -100, grossUpType: 1 })).toThrow(
        FbtCalculationError,
      );
      expect(() => calculator.calculate({ taxableValueCents: -100, grossUpType: 1 })).toThrow(
        'Taxable value cannot be negative',
      );
    });

    it('should handle very large amounts', () => {
      const result = calculator.calculate({
        taxableValueCents: 100000000, // $1,000,000
        grossUpType: 1,
      });

      expect(result.grossedUpValueCents).toBe(208020000);
      expect(result.fbtAmountCents).toBe(97769400);
    });

    it('should round fractional cents correctly', () => {
      // 333 * 2.0802 = 692.7066 → 693
      const result = calculator.calculate({ taxableValueCents: 333, grossUpType: 1 });
      expect(result.grossedUpValueCents).toBe(693);
      // 693 * 0.47 = 325.71 → 326
      expect(result.fbtAmountCents).toBe(326);
    });
  });

  describe('determinism', () => {
    it('should produce identical results for same inputs', () => {
      const input = { taxableValueCents: 750000, grossUpType: 1 as const };
      const results = Array.from({ length: 50 }, () => calculator.calculate(input));

      const first = JSON.stringify(results[0]);
      for (const r of results) {
        expect(JSON.stringify(r)).toBe(first);
      }
    });
  });

  describe('helper methods', () => {
    it('should return the FBT rate', () => {
      expect(calculator.getRate()).toBe(0.47);
    });

    it('should return Type 1 gross-up rate', () => {
      expect(calculator.getGrossUpRate(1)).toBe(2.0802);
    });

    it('should return Type 2 gross-up rate', () => {
      expect(calculator.getGrossUpRate(2)).toBe(1.8868);
    });
  });
});
