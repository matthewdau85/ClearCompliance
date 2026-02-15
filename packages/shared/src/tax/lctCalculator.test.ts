import { describe, it, expect } from 'vitest';
import { LctCalculator, LctCalculationError, type LctConfig } from './lctCalculator.js';

const testConfig: LctConfig = {
  rate: 0.33,
  standardThresholdCents: 7136200,
  fuelEfficientThresholdCents: 8939900,
  effectiveFrom: '2025-07-01',
};

describe('LctCalculator', () => {
  const calc = new LctCalculator(testConfig);

  // ---------------------------------------------------------------------------
  // Standard vehicle above threshold
  // ---------------------------------------------------------------------------
  describe('standard vehicle above threshold', () => {
    it('calculates LCT for an $80,000 car', () => {
      // $80,000 = 8_000_000 cents, threshold = 7_136_200 cents
      // taxable = 8_000_000 - 7_136_200 = 863_800
      // LCT = round(863_800 * 0.33) = round(285_054) = 285_054
      const result = calc.calculate({
        carValueCents: 8_000_000,
        isFuelEfficient: false,
      });

      expect(result.carValueCents).toBe(8_000_000);
      expect(result.thresholdCents).toBe(7_136_200);
      expect(result.taxableAmountCents).toBe(863_800);
      expect(result.lctAmountCents).toBe(Math.round(863_800 * 0.33));
      expect(result.rate).toBe(0.33);
      expect(result.isFuelEfficient).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // Fuel-efficient vehicle above threshold
  // ---------------------------------------------------------------------------
  describe('fuel-efficient vehicle above threshold', () => {
    it('calculates LCT for a $100,000 fuel-efficient car', () => {
      // $100,000 = 10_000_000 cents, threshold = 8_939_900 cents
      // taxable = 10_000_000 - 8_939_900 = 1_060_100
      // LCT = round(1_060_100 * 0.33) = round(349_833) = 349_833
      const result = calc.calculate({
        carValueCents: 10_000_000,
        isFuelEfficient: true,
      });

      expect(result.carValueCents).toBe(10_000_000);
      expect(result.thresholdCents).toBe(8_939_900);
      expect(result.taxableAmountCents).toBe(1_060_100);
      expect(result.lctAmountCents).toBe(Math.round(1_060_100 * 0.33));
      expect(result.rate).toBe(0.33);
      expect(result.isFuelEfficient).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // Below threshold = zero LCT
  // ---------------------------------------------------------------------------
  describe('below threshold', () => {
    it('returns zero LCT for a standard vehicle below threshold', () => {
      const result = calc.calculate({
        carValueCents: 5_000_000, // $50,000
        isFuelEfficient: false,
      });

      expect(result.taxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
      expect(result.thresholdCents).toBe(7_136_200);
    });

    it('returns zero LCT for a fuel-efficient vehicle below threshold', () => {
      const result = calc.calculate({
        carValueCents: 7_500_000, // $75,000 — below fuel-efficient threshold
        isFuelEfficient: true,
      });

      expect(result.taxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
      expect(result.thresholdCents).toBe(8_939_900);
    });
  });

  // ---------------------------------------------------------------------------
  // At exactly threshold = zero LCT
  // ---------------------------------------------------------------------------
  describe('at exactly threshold', () => {
    it('returns zero LCT for standard vehicle at exact threshold', () => {
      const result = calc.calculate({
        carValueCents: 7_136_200,
        isFuelEfficient: false,
      });

      expect(result.taxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
    });

    it('returns zero LCT for fuel-efficient vehicle at exact threshold', () => {
      const result = calc.calculate({
        carValueCents: 8_939_900,
        isFuelEfficient: true,
      });

      expect(result.taxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // Zero car value
  // ---------------------------------------------------------------------------
  describe('zero car value', () => {
    it('returns zero LCT for standard vehicle with zero value', () => {
      const result = calc.calculate({
        carValueCents: 0,
        isFuelEfficient: false,
      });

      expect(result.carValueCents).toBe(0);
      expect(result.thresholdCents).toBe(7_136_200);
      expect(result.taxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
      expect(result.rate).toBe(0.33);
      expect(result.isFuelEfficient).toBe(false);
    });

    it('returns zero LCT for fuel-efficient vehicle with zero value', () => {
      const result = calc.calculate({
        carValueCents: 0,
        isFuelEfficient: true,
      });

      expect(result.carValueCents).toBe(0);
      expect(result.thresholdCents).toBe(8_939_900);
      expect(result.taxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
      expect(result.isFuelEfficient).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // Negative car value throws
  // ---------------------------------------------------------------------------
  describe('negative car value', () => {
    it('throws LctCalculationError for negative car value', () => {
      expect(() => calc.calculate({ carValueCents: -100, isFuelEfficient: false })).toThrow(
        LctCalculationError,
      );
    });

    it('throws with descriptive message', () => {
      expect(() => calc.calculate({ carValueCents: -1, isFuelEfficient: true })).toThrow(
        'Car value cannot be negative',
      );
    });
  });

  // ---------------------------------------------------------------------------
  // getThreshold
  // ---------------------------------------------------------------------------
  describe('getThreshold', () => {
    it('returns standard threshold for non-fuel-efficient', () => {
      expect(calc.getThreshold(false)).toBe(7_136_200);
    });

    it('returns fuel-efficient threshold for fuel-efficient', () => {
      expect(calc.getThreshold(true)).toBe(8_939_900);
    });
  });

  // ---------------------------------------------------------------------------
  // getRate
  // ---------------------------------------------------------------------------
  describe('getRate', () => {
    it('returns 0.33', () => {
      expect(calc.getRate()).toBe(0.33);
    });
  });

  // ---------------------------------------------------------------------------
  // Very expensive car (large values)
  // ---------------------------------------------------------------------------
  describe('very expensive car', () => {
    it('calculates LCT for a $500,000 standard vehicle', () => {
      // $500,000 = 50_000_000 cents
      // taxable = 50_000_000 - 7_136_200 = 42_863_800
      // LCT = round(42_863_800 * 0.33) = round(14_145_054) = 14_145_054
      const result = calc.calculate({
        carValueCents: 50_000_000,
        isFuelEfficient: false,
      });

      expect(result.carValueCents).toBe(50_000_000);
      expect(result.thresholdCents).toBe(7_136_200);
      expect(result.taxableAmountCents).toBe(42_863_800);
      expect(result.lctAmountCents).toBe(Math.round(42_863_800 * 0.33));
      expect(result.isFuelEfficient).toBe(false);
    });

    it('calculates LCT for a $500,000 fuel-efficient vehicle', () => {
      // taxable = 50_000_000 - 8_939_900 = 41_060_100
      // LCT = round(41_060_100 * 0.33) = round(13_549_833) = 13_549_833
      const result = calc.calculate({
        carValueCents: 50_000_000,
        isFuelEfficient: true,
      });

      expect(result.carValueCents).toBe(50_000_000);
      expect(result.thresholdCents).toBe(8_939_900);
      expect(result.taxableAmountCents).toBe(41_060_100);
      expect(result.lctAmountCents).toBe(Math.round(41_060_100 * 0.33));
      expect(result.isFuelEfficient).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // Determinism
  // ---------------------------------------------------------------------------
  describe('determinism', () => {
    it('produces identical results for identical inputs across multiple calls', () => {
      const input = { carValueCents: 12_345_678, isFuelEfficient: false };
      const r1 = calc.calculate(input);
      const r2 = calc.calculate(input);
      expect(r1).toStrictEqual(r2);
    });
  });

  // ---------------------------------------------------------------------------
  // One cent above threshold
  // ---------------------------------------------------------------------------
  describe('edge case: one cent above threshold', () => {
    it('taxes one cent above standard threshold', () => {
      const result = calc.calculate({
        carValueCents: 7_136_201,
        isFuelEfficient: false,
      });

      expect(result.taxableAmountCents).toBe(1);
      // round(1 * 0.33) = round(0.33) = 0
      expect(result.lctAmountCents).toBe(Math.round(1 * 0.33));
    });

    it('taxes one cent above fuel-efficient threshold', () => {
      const result = calc.calculate({
        carValueCents: 8_939_901,
        isFuelEfficient: true,
      });

      expect(result.taxableAmountCents).toBe(1);
      expect(result.lctAmountCents).toBe(Math.round(1 * 0.33));
    });
  });
});
