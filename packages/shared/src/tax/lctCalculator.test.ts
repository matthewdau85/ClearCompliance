// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { LctCalculator, LctCalculationError, type LctConfig } from './lctCalculator.js';

// ATO 2025-26 thresholds (unchanged from 2024-25, indexation factor <1)
const testConfig: LctConfig = {
  rate: 0.33,
  standardThresholdCents: 8056700, // $80,567
  fuelEfficientThresholdCents: 9138700, // $91,387
  effectiveFrom: '2025-07-01',
};

describe('LctCalculator', () => {
  const calc = new LctCalculator(testConfig);

  // ---------------------------------------------------------------------------
  // Standard vehicle above threshold — ATO formula: (excess / 1.1) × 0.33
  // ---------------------------------------------------------------------------
  describe('standard vehicle above threshold', () => {
    it('calculates LCT for a $100,000 car', () => {
      // $100,000 = 10_000_000 cents, threshold = 8_056_700 cents
      // excess = 10_000_000 - 8_056_700 = 1_943_300
      // GST-exclusive excess = round(1_943_300 / 1.1) = round(1_766_636.36) = 1_766_636
      // LCT = round(1_766_636 * 0.33) = round(582_989.88) = 582_990
      const result = calc.calculate({
        carValueCents: 10_000_000,
        isFuelEfficient: false,
      });

      expect(result.carValueCents).toBe(10_000_000);
      expect(result.thresholdCents).toBe(8_056_700);
      expect(result.taxableAmountCents).toBe(1_943_300);
      expect(result.gstExclusiveTaxableAmountCents).toBe(Math.round(1_943_300 / 1.1));
      expect(result.lctAmountCents).toBe(Math.round(Math.round(1_943_300 / 1.1) * 0.33));
      expect(result.rate).toBe(0.33);
      expect(result.isFuelEfficient).toBe(false);
    });

    it('produces lower LCT than naive formula (without /1.1)', () => {
      const result = calc.calculate({
        carValueCents: 10_000_000,
        isFuelEfficient: false,
      });

      const naiveLct = Math.round(result.taxableAmountCents * 0.33);
      expect(result.lctAmountCents).toBeLessThan(naiveLct);
      // The correct amount should be ~90.9% of the naive amount
      expect(result.lctAmountCents / naiveLct).toBeCloseTo(1 / 1.1, 2);
    });
  });

  // ---------------------------------------------------------------------------
  // Fuel-efficient vehicle above threshold
  // ---------------------------------------------------------------------------
  describe('fuel-efficient vehicle above threshold', () => {
    it('calculates LCT for a $120,000 fuel-efficient car', () => {
      // $120,000 = 12_000_000 cents, threshold = 9_138_700 cents
      // excess = 12_000_000 - 9_138_700 = 2_861_300
      // GST-exclusive excess = round(2_861_300 / 1.1) = round(2_601_181.82) = 2_601_182
      // LCT = round(2_601_182 * 0.33) = round(858_390.06) = 858_390
      const result = calc.calculate({
        carValueCents: 12_000_000,
        isFuelEfficient: true,
      });

      expect(result.carValueCents).toBe(12_000_000);
      expect(result.thresholdCents).toBe(9_138_700);
      expect(result.taxableAmountCents).toBe(2_861_300);
      expect(result.gstExclusiveTaxableAmountCents).toBe(Math.round(2_861_300 / 1.1));
      expect(result.lctAmountCents).toBe(Math.round(Math.round(2_861_300 / 1.1) * 0.33));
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
      expect(result.gstExclusiveTaxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
      expect(result.thresholdCents).toBe(8_056_700);
    });

    it('returns zero LCT for a fuel-efficient vehicle below threshold', () => {
      const result = calc.calculate({
        carValueCents: 7_500_000, // $75,000 — below fuel-efficient threshold
        isFuelEfficient: true,
      });

      expect(result.taxableAmountCents).toBe(0);
      expect(result.gstExclusiveTaxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
      expect(result.thresholdCents).toBe(9_138_700);
    });
  });

  // ---------------------------------------------------------------------------
  // At exactly threshold = zero LCT
  // ---------------------------------------------------------------------------
  describe('at exactly threshold', () => {
    it('returns zero LCT for standard vehicle at exact threshold', () => {
      const result = calc.calculate({
        carValueCents: 8_056_700,
        isFuelEfficient: false,
      });

      expect(result.taxableAmountCents).toBe(0);
      expect(result.gstExclusiveTaxableAmountCents).toBe(0);
      expect(result.lctAmountCents).toBe(0);
    });

    it('returns zero LCT for fuel-efficient vehicle at exact threshold', () => {
      const result = calc.calculate({
        carValueCents: 9_138_700,
        isFuelEfficient: true,
      });

      expect(result.taxableAmountCents).toBe(0);
      expect(result.gstExclusiveTaxableAmountCents).toBe(0);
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
      expect(result.thresholdCents).toBe(8_056_700);
      expect(result.taxableAmountCents).toBe(0);
      expect(result.gstExclusiveTaxableAmountCents).toBe(0);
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
      expect(result.thresholdCents).toBe(9_138_700);
      expect(result.taxableAmountCents).toBe(0);
      expect(result.gstExclusiveTaxableAmountCents).toBe(0);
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
      expect(calc.getThreshold(false)).toBe(8_056_700);
    });

    it('returns fuel-efficient threshold for fuel-efficient', () => {
      expect(calc.getThreshold(true)).toBe(9_138_700);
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
      // excess = 50_000_000 - 8_056_700 = 41_943_300
      // GST-excl excess = round(41_943_300 / 1.1) = 38_130_273
      // LCT = round(38_130_273 * 0.33) = 12_582_990
      const result = calc.calculate({
        carValueCents: 50_000_000,
        isFuelEfficient: false,
      });

      expect(result.carValueCents).toBe(50_000_000);
      expect(result.thresholdCents).toBe(8_056_700);
      expect(result.taxableAmountCents).toBe(41_943_300);
      expect(result.gstExclusiveTaxableAmountCents).toBe(Math.round(41_943_300 / 1.1));
      expect(result.lctAmountCents).toBe(Math.round(Math.round(41_943_300 / 1.1) * 0.33));
      expect(result.isFuelEfficient).toBe(false);
    });

    it('calculates LCT for a $500,000 fuel-efficient vehicle', () => {
      const result = calc.calculate({
        carValueCents: 50_000_000,
        isFuelEfficient: true,
      });

      const excess = 50_000_000 - 9_138_700;
      expect(result.carValueCents).toBe(50_000_000);
      expect(result.thresholdCents).toBe(9_138_700);
      expect(result.taxableAmountCents).toBe(excess);
      expect(result.gstExclusiveTaxableAmountCents).toBe(Math.round(excess / 1.1));
      expect(result.lctAmountCents).toBe(Math.round(Math.round(excess / 1.1) * 0.33));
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
        carValueCents: 8_056_701,
        isFuelEfficient: false,
      });

      expect(result.taxableAmountCents).toBe(1);
      // round(1 / 1.1) = round(0.909) = 1
      expect(result.gstExclusiveTaxableAmountCents).toBe(Math.round(1 / 1.1));
      // round(1 * 0.33) = 0
      expect(result.lctAmountCents).toBe(Math.round(Math.round(1 / 1.1) * 0.33));
    });

    it('taxes one cent above fuel-efficient threshold', () => {
      const result = calc.calculate({
        carValueCents: 9_138_701,
        isFuelEfficient: true,
      });

      expect(result.taxableAmountCents).toBe(1);
      expect(result.gstExclusiveTaxableAmountCents).toBe(Math.round(1 / 1.1));
      expect(result.lctAmountCents).toBe(Math.round(Math.round(1 / 1.1) * 0.33));
    });
  });
});
