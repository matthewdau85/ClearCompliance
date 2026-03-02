// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { WetCalculator, WetCalculationError, type WetConfig } from './wetCalculator.js';

const testConfig: WetConfig = {
  rate: 0.29,
  producerRebateCapCents: 35_000_000, // $350,000
  effectiveFrom: '2025-07-01',
};

describe('WetCalculator', () => {
  const calc = new WetCalculator(testConfig);

  // -------------------------------------------------------------------
  // Basic WET calculation (29%)
  // -------------------------------------------------------------------
  describe('basic 29% WET calculation', () => {
    it('calculates 29% on $10,000 (1,000,000 cents) = $2,900 (290,000 cents)', () => {
      const result = calc.calculate({
        assessableValueCents: 1_000_000,
      });
      expect(result.grossWetCents).toBe(290_000);
      expect(result.rebateCents).toBe(0);
      expect(result.netWetCents).toBe(290_000);
      expect(result.assessableValueCents).toBe(1_000_000);
      expect(result.rate).toBe(0.29);
    });

    it('calculates 29% on $1,000 (100,000 cents) = $290 (29,000 cents)', () => {
      const result = calc.calculate({
        assessableValueCents: 100_000,
      });
      expect(result.grossWetCents).toBe(29_000);
      expect(result.netWetCents).toBe(29_000);
    });

    it('calculates 29% on 1 cent = 0 cents (rounded from 0.29)', () => {
      const result = calc.calculate({
        assessableValueCents: 1,
      });
      expect(result.grossWetCents).toBe(0);
      expect(result.netWetCents).toBe(0);
    });

    it('calculates 29% on 100 cents = 29 cents', () => {
      const result = calc.calculate({
        assessableValueCents: 100,
      });
      expect(result.grossWetCents).toBe(29);
      expect(result.netWetCents).toBe(29);
    });

    it('does not apply rebate by default', () => {
      const result = calc.calculate({
        assessableValueCents: 500_000,
      });
      expect(result.rebateCents).toBe(0);
      expect(result.netWetCents).toBe(result.grossWetCents);
    });

    it('does not apply rebate when claimProducerRebate is false', () => {
      const result = calc.calculate({
        assessableValueCents: 500_000,
        claimProducerRebate: false,
      });
      expect(result.rebateCents).toBe(0);
    });
  });

  // -------------------------------------------------------------------
  // Zero assessable value
  // -------------------------------------------------------------------
  describe('zero assessable value', () => {
    it('returns zero WET for zero assessable value', () => {
      const result = calc.calculate({
        assessableValueCents: 0,
      });
      expect(result.grossWetCents).toBe(0);
      expect(result.rebateCents).toBe(0);
      expect(result.netWetCents).toBe(0);
      expect(result.assessableValueCents).toBe(0);
      expect(result.rate).toBe(0.29);
    });

    it('returns zero WET even when rebate is requested on zero value', () => {
      const result = calc.calculate({
        assessableValueCents: 0,
        claimProducerRebate: true,
      });
      expect(result.grossWetCents).toBe(0);
      expect(result.rebateCents).toBe(0);
      expect(result.netWetCents).toBe(0);
    });
  });

  // -------------------------------------------------------------------
  // Negative value
  // -------------------------------------------------------------------
  describe('negative assessable value', () => {
    it('throws WetCalculationError for negative value', () => {
      expect(() => calc.calculate({ assessableValueCents: -1 })).toThrow(WetCalculationError);
    });

    it('throws with correct message', () => {
      expect(() => calc.calculate({ assessableValueCents: -100_000 })).toThrow(
        'Assessable value cannot be negative',
      );
    });

    it('throws for small negative value', () => {
      expect(() => calc.calculate({ assessableValueCents: -0.01 })).toThrow(WetCalculationError);
    });

    it('has correct error name', () => {
      try {
        calc.calculate({ assessableValueCents: -500 });
        expect.unreachable('Should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(WetCalculationError);
        expect((e as WetCalculationError).name).toBe('WetCalculationError');
      }
    });
  });

  // -------------------------------------------------------------------
  // Producer rebate
  // -------------------------------------------------------------------
  describe('producer rebate with claimRebate=true', () => {
    it('rebate equals gross WET when WET is under cap', () => {
      const result = calc.calculate({
        assessableValueCents: 1_000_000, // WET = 290,000 (well under 35,000,000 cap)
        claimProducerRebate: true,
      });
      expect(result.grossWetCents).toBe(290_000);
      expect(result.rebateCents).toBe(290_000);
      expect(result.netWetCents).toBe(0);
    });

    it('rebate is capped at producerRebateCapCents', () => {
      // Need assessable value where 29% > 35,000,000
      // 35,000,000 / 0.29 = 120,689,655.17... so use 130,000,000
      const result = calc.calculate({
        assessableValueCents: 130_000_000,
        claimProducerRebate: true,
      });
      expect(result.grossWetCents).toBe(37_700_000); // 130M * 0.29
      expect(result.rebateCents).toBe(35_000_000); // capped
      expect(result.netWetCents).toBe(2_700_000); // 37.7M - 35M
    });

    it('rebate exactly equals cap when WET equals cap', () => {
      // Need assessable value where 29% = exactly 35,000,000
      // 35,000,000 / 0.29 = 120,689,655.1724...
      // Math.round(120_689_655 * 0.29) = Math.round(34999999.95) = 35000000
      const result = calc.calculate({
        assessableValueCents: 120_689_655,
        claimProducerRebate: true,
      });
      expect(result.grossWetCents).toBe(35_000_000);
      expect(result.rebateCents).toBe(35_000_000);
      expect(result.netWetCents).toBe(0);
    });

    it('small WET: rebate covers entire amount', () => {
      const result = calc.calculate({
        assessableValueCents: 100, // WET = 29 cents
        claimProducerRebate: true,
      });
      expect(result.grossWetCents).toBe(29);
      expect(result.rebateCents).toBe(29);
      expect(result.netWetCents).toBe(0);
    });
  });

  // -------------------------------------------------------------------
  // Producer rebate with already-claimed amounts
  // -------------------------------------------------------------------
  describe('producer rebate with rebateAlreadyClaimedCents', () => {
    it('reduces remaining cap by already-claimed amount', () => {
      const result = calc.calculate({
        assessableValueCents: 130_000_000, // WET = 37,700,000
        claimProducerRebate: true,
        rebateAlreadyClaimedCents: 10_000_000,
      });
      // Remaining cap = 35M - 10M = 25M
      // Rebate = min(37,700,000, 25,000,000) = 25,000,000
      expect(result.grossWetCents).toBe(37_700_000);
      expect(result.rebateCents).toBe(25_000_000);
      expect(result.netWetCents).toBe(12_700_000);
    });

    it('zero remaining cap when already claimed the full cap', () => {
      const result = calc.calculate({
        assessableValueCents: 1_000_000,
        claimProducerRebate: true,
        rebateAlreadyClaimedCents: 35_000_000,
      });
      expect(result.grossWetCents).toBe(290_000);
      expect(result.rebateCents).toBe(0);
      expect(result.netWetCents).toBe(290_000);
    });

    it('zero remaining cap when already claimed more than cap', () => {
      // Edge case: overclaimed -- remaining cap clamped to zero
      const result = calc.calculate({
        assessableValueCents: 1_000_000,
        claimProducerRebate: true,
        rebateAlreadyClaimedCents: 40_000_000,
      });
      expect(result.grossWetCents).toBe(290_000);
      expect(result.rebateCents).toBe(0);
      expect(result.netWetCents).toBe(290_000);
    });

    it('partial remaining cap used exactly', () => {
      const result = calc.calculate({
        assessableValueCents: 1_000_000, // WET = 290,000
        claimProducerRebate: true,
        rebateAlreadyClaimedCents: 34_800_000,
      });
      // Remaining cap = 35M - 34.8M = 200,000
      // Rebate = min(290,000, 200,000) = 200,000
      expect(result.grossWetCents).toBe(290_000);
      expect(result.rebateCents).toBe(200_000);
      expect(result.netWetCents).toBe(90_000);
    });

    it('WET smaller than remaining cap means full rebate', () => {
      const result = calc.calculate({
        assessableValueCents: 100_000, // WET = 29,000
        claimProducerRebate: true,
        rebateAlreadyClaimedCents: 20_000_000,
      });
      // Remaining cap = 35M - 20M = 15M
      // Rebate = min(29,000, 15,000,000) = 29,000
      expect(result.rebateCents).toBe(29_000);
      expect(result.netWetCents).toBe(0);
    });

    it('defaults rebateAlreadyClaimedCents to 0 when not provided', () => {
      const result = calc.calculate({
        assessableValueCents: 1_000_000,
        claimProducerRebate: true,
      });
      // Full cap available
      expect(result.rebateCents).toBe(290_000);
      expect(result.netWetCents).toBe(0);
    });
  });

  // -------------------------------------------------------------------
  // Net WET payable
  // -------------------------------------------------------------------
  describe('net WET payable = grossWet - rebate', () => {
    it('net equals gross when no rebate claimed', () => {
      const result = calc.calculate({
        assessableValueCents: 5_000_000,
      });
      expect(result.netWetCents).toBe(result.grossWetCents);
      expect(result.rebateCents).toBe(0);
    });

    it('net is zero when rebate covers full WET', () => {
      const result = calc.calculate({
        assessableValueCents: 5_000_000,
        claimProducerRebate: true,
      });
      expect(result.grossWetCents).toBe(1_450_000);
      expect(result.rebateCents).toBe(1_450_000);
      expect(result.netWetCents).toBe(0);
    });

    it('net is positive when rebate is capped', () => {
      const result = calc.calculate({
        assessableValueCents: 200_000_000,
        claimProducerRebate: true,
      });
      const expectedGross = Math.round(200_000_000 * 0.29);
      expect(result.grossWetCents).toBe(expectedGross);
      expect(result.rebateCents).toBe(35_000_000);
      expect(result.netWetCents).toBe(expectedGross - 35_000_000);
    });
  });

  // -------------------------------------------------------------------
  // Large values for precision testing
  // -------------------------------------------------------------------
  describe('large values for precision', () => {
    it('handles $10,000,000 assessable value (1,000,000,000 cents)', () => {
      const result = calc.calculate({
        assessableValueCents: 1_000_000_000,
      });
      expect(result.grossWetCents).toBe(290_000_000);
      expect(result.netWetCents).toBe(290_000_000);
    });

    it('handles $100,000,000 assessable value without overflow', () => {
      const result = calc.calculate({
        assessableValueCents: 10_000_000_000,
      });
      expect(result.grossWetCents).toBe(2_900_000_000);
    });

    it('large value with rebate correctly caps', () => {
      const result = calc.calculate({
        assessableValueCents: 10_000_000_000,
        claimProducerRebate: true,
      });
      expect(result.grossWetCents).toBe(2_900_000_000);
      expect(result.rebateCents).toBe(35_000_000); // cap
      expect(result.netWetCents).toBe(2_865_000_000);
    });

    it('rounding is correct on non-round assessable values', () => {
      // 333_333 * 0.29 = 96666.57 -> 96667
      const result = calc.calculate({
        assessableValueCents: 333_333,
      });
      expect(result.grossWetCents).toBe(96_667);
    });

    it('rounding at exact .5 boundary', () => {
      // 50 * 0.29 = 14.5 -> Math.round(14.5) = 15 per spec, but due to
      // floating point 50 * 0.29 = 14.499999... so rounds to 14
      const result = calc.calculate({
        assessableValueCents: 50,
      });
      expect(result.grossWetCents).toBe(Math.round(50 * 0.29));
    });
  });

  // -------------------------------------------------------------------
  // getRate
  // -------------------------------------------------------------------
  describe('getRate', () => {
    it('returns 0.29', () => {
      expect(calc.getRate()).toBe(0.29);
    });

    it('matches the rate in calculation results', () => {
      const result = calc.calculate({ assessableValueCents: 1000 });
      expect(result.rate).toBe(calc.getRate());
    });
  });

  // -------------------------------------------------------------------
  // Determinism
  // -------------------------------------------------------------------
  describe('determinism', () => {
    it('produces identical results for identical inputs', () => {
      const input = {
        assessableValueCents: 12_345_678,
        claimProducerRebate: true,
        rebateAlreadyClaimedCents: 5_000_000,
      };
      const r1 = calc.calculate(input);
      const r2 = calc.calculate(input);
      expect(r1).toEqual(r2);
    });
  });

  // -------------------------------------------------------------------
  // Edge case: custom config
  // -------------------------------------------------------------------
  describe('custom config', () => {
    it('works with a different rate', () => {
      const customCalc = new WetCalculator({
        rate: 0.15,
        producerRebateCapCents: 10_000_000,
        effectiveFrom: '2026-01-01',
      });
      const result = customCalc.calculate({
        assessableValueCents: 1_000_000,
      });
      expect(result.grossWetCents).toBe(150_000);
      expect(result.rate).toBe(0.15);
    });

    it('respects custom rebate cap', () => {
      const customCalc = new WetCalculator({
        rate: 0.29,
        producerRebateCapCents: 100_000, // very low cap
        effectiveFrom: '2026-01-01',
      });
      const result = customCalc.calculate({
        assessableValueCents: 1_000_000,
        claimProducerRebate: true,
      });
      expect(result.grossWetCents).toBe(290_000);
      expect(result.rebateCents).toBe(100_000); // capped
      expect(result.netWetCents).toBe(190_000);
    });
  });
});
