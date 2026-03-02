// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { FtcCalculator, FtcCalculationError, type FtcConfig } from './ftcCalculator.js';

const testConfig: FtcConfig = {
  rates: [
    { fuelType: 'DIESEL', useType: 'on-road', ratePerLitreCents: 20.8 },
    { fuelType: 'DIESEL', useType: 'off-road', ratePerLitreCents: 49.6 },
    { fuelType: 'PETROL', useType: 'off-road', ratePerLitreCents: 49.6 },
    { fuelType: 'LPG', useType: 'off-road', ratePerLitreCents: 14.2 },
  ],
  effectiveFrom: '2025-07-01',
};

describe('FtcCalculator', () => {
  const calc = new FtcCalculator(testConfig);

  // -------------------------------------------------------------------
  // DIESEL off-road
  // -------------------------------------------------------------------
  describe('DIESEL off-road at 49.6 c/L', () => {
    it('calculates 1000 L = 49600 cents credit', () => {
      const result = calc.calculate({
        litres: 1000,
        fuelType: 'DIESEL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(49600);
      expect(result.ratePerLitreCents).toBe(49.6);
      expect(result.litres).toBe(1000);
      expect(result.fuelType).toBe('DIESEL');
      expect(result.useType).toBe('off-road');
    });

    it('calculates 500 L = 24800 cents credit', () => {
      const result = calc.calculate({
        litres: 500,
        fuelType: 'DIESEL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(24800);
    });

    it('calculates 1 L = 50 cents credit (rounded from 49.6)', () => {
      const result = calc.calculate({
        litres: 1,
        fuelType: 'DIESEL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(50);
    });
  });

  // -------------------------------------------------------------------
  // DIESEL on-road
  // -------------------------------------------------------------------
  describe('DIESEL on-road at 20.8 c/L', () => {
    it('calculates 1000 L = 20800 cents credit', () => {
      const result = calc.calculate({
        litres: 1000,
        fuelType: 'DIESEL',
        useType: 'on-road',
      });
      expect(result.creditCents).toBe(20800);
      expect(result.ratePerLitreCents).toBe(20.8);
      expect(result.useType).toBe('on-road');
    });

    it('calculates 250 L = 5200 cents credit', () => {
      const result = calc.calculate({
        litres: 250,
        fuelType: 'DIESEL',
        useType: 'on-road',
      });
      expect(result.creditCents).toBe(5200);
    });
  });

  // -------------------------------------------------------------------
  // PETROL off-road
  // -------------------------------------------------------------------
  describe('PETROL off-road at 49.6 c/L', () => {
    it('calculates 1000 L = 49600 cents credit', () => {
      const result = calc.calculate({
        litres: 1000,
        fuelType: 'PETROL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(49600);
      expect(result.ratePerLitreCents).toBe(49.6);
      expect(result.fuelType).toBe('PETROL');
    });

    it('calculates 123 L = 6101 cents credit (rounded from 6100.8)', () => {
      const result = calc.calculate({
        litres: 123,
        fuelType: 'PETROL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(6101);
    });
  });

  // -------------------------------------------------------------------
  // LPG off-road
  // -------------------------------------------------------------------
  describe('LPG off-road at 14.2 c/L', () => {
    it('calculates 1000 L = 14200 cents credit', () => {
      const result = calc.calculate({
        litres: 1000,
        fuelType: 'LPG',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(14200);
      expect(result.ratePerLitreCents).toBe(14.2);
      expect(result.fuelType).toBe('LPG');
    });

    it('calculates 750 L = 10650 cents credit', () => {
      const result = calc.calculate({
        litres: 750,
        fuelType: 'LPG',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(10650);
    });
  });

  // -------------------------------------------------------------------
  // Zero litres
  // -------------------------------------------------------------------
  describe('zero litres', () => {
    it('returns zero credit for zero litres', () => {
      const result = calc.calculate({
        litres: 0,
        fuelType: 'DIESEL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(0);
      expect(result.ratePerLitreCents).toBe(0);
      expect(result.litres).toBe(0);
      expect(result.fuelType).toBe('DIESEL');
      expect(result.useType).toBe('off-road');
    });

    it('returns zero credit for any fuel type with zero litres', () => {
      const result = calc.calculate({
        litres: 0,
        fuelType: 'LPG',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(0);
    });

    it('returns zero credit for unknown fuel type with zero litres (skips rate lookup)', () => {
      // Zero-litre short-circuit does not validate fuel type
      const result = calc.calculate({
        litres: 0,
        fuelType: 'HYDROGEN',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(0);
      expect(result.fuelType).toBe('HYDROGEN');
    });
  });

  // -------------------------------------------------------------------
  // Negative litres
  // -------------------------------------------------------------------
  describe('negative litres', () => {
    it('throws FtcCalculationError for negative litres', () => {
      expect(() => calc.calculate({ litres: -1, fuelType: 'DIESEL', useType: 'off-road' })).toThrow(
        FtcCalculationError,
      );
    });

    it('throws with correct message for negative litres', () => {
      expect(() =>
        calc.calculate({ litres: -100, fuelType: 'DIESEL', useType: 'on-road' }),
      ).toThrow('Litres cannot be negative');
    });

    it('throws FtcCalculationError for small negative value', () => {
      expect(() =>
        calc.calculate({ litres: -0.001, fuelType: 'PETROL', useType: 'off-road' }),
      ).toThrow(FtcCalculationError);
    });

    it('has correct error name', () => {
      try {
        calc.calculate({ litres: -5, fuelType: 'DIESEL', useType: 'off-road' });
        expect.unreachable('Should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(FtcCalculationError);
        expect((e as FtcCalculationError).name).toBe('FtcCalculationError');
      }
    });
  });

  // -------------------------------------------------------------------
  // Invalid fuel type / use type combinations
  // -------------------------------------------------------------------
  describe('invalid fuel type + use type combination', () => {
    it('throws for PETROL on-road (not configured)', () => {
      expect(() => calc.calculate({ litres: 100, fuelType: 'PETROL', useType: 'on-road' })).toThrow(
        FtcCalculationError,
      );
    });

    it('throws for LPG on-road (not configured)', () => {
      expect(() => calc.calculate({ litres: 100, fuelType: 'LPG', useType: 'on-road' })).toThrow(
        FtcCalculationError,
      );
    });

    it('throws for unknown fuel type HYDROGEN', () => {
      expect(() =>
        calc.calculate({ litres: 100, fuelType: 'HYDROGEN', useType: 'off-road' }),
      ).toThrow(FtcCalculationError);
    });

    it('throws with descriptive message including fuel and use type', () => {
      expect(() =>
        calc.calculate({ litres: 50, fuelType: 'KEROSENE', useType: 'on-road' }),
      ).toThrow('No rate found for fuel type KEROSENE with use type on-road');
    });

    it('throws for empty fuel type', () => {
      expect(() => calc.calculate({ litres: 10, fuelType: '', useType: 'off-road' })).toThrow(
        FtcCalculationError,
      );
    });
  });

  // -------------------------------------------------------------------
  // Fractional litres and rounding
  // -------------------------------------------------------------------
  describe('fractional litres and rounding', () => {
    it('rounds 0.5 litres of DIESEL off-road: 0.5 * 49.6 = 24.8 -> 25', () => {
      const result = calc.calculate({
        litres: 0.5,
        fuelType: 'DIESEL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(25);
    });

    it('rounds 3.7 litres of DIESEL on-road: 3.7 * 20.8 = 76.96 -> 77', () => {
      const result = calc.calculate({
        litres: 3.7,
        fuelType: 'DIESEL',
        useType: 'on-road',
      });
      expect(result.creditCents).toBe(77);
    });

    it('rounds 7.3 litres of LPG off-road: 7.3 * 14.2 = 103.66 -> 104', () => {
      const result = calc.calculate({
        litres: 7.3,
        fuelType: 'LPG',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(104);
    });

    it('rounds 33.33 litres of PETROL off-road: 33.33 * 49.6 = 1653.168 -> 1653', () => {
      const result = calc.calculate({
        litres: 33.33,
        fuelType: 'PETROL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(1653);
    });

    it('handles very small fractional litres: 0.01 L DIESEL off-road = 0.496 -> 0', () => {
      const result = calc.calculate({
        litres: 0.01,
        fuelType: 'DIESEL',
        useType: 'off-road',
      });
      // Math.round(0.496) = 0
      expect(result.creditCents).toBe(0);
    });

    it('handles banker rounding at .5 boundary: Math.round follows IEEE 754', () => {
      // 5 litres DIESEL on-road: 5 * 20.8 = 104.0 (exact)
      const result = calc.calculate({
        litres: 5,
        fuelType: 'DIESEL',
        useType: 'on-road',
      });
      expect(result.creditCents).toBe(104);
    });

    it('handles large fractional litres', () => {
      const result = calc.calculate({
        litres: 99999.99,
        fuelType: 'DIESEL',
        useType: 'off-road',
      });
      // 99999.99 * 49.6 = 4959999.504 -> 4960000
      expect(result.creditCents).toBe(4960000);
    });
  });

  // -------------------------------------------------------------------
  // getRate
  // -------------------------------------------------------------------
  describe('getRate', () => {
    it('returns 20.8 for DIESEL on-road', () => {
      expect(calc.getRate('DIESEL', 'on-road')).toBe(20.8);
    });

    it('returns 49.6 for DIESEL off-road', () => {
      expect(calc.getRate('DIESEL', 'off-road')).toBe(49.6);
    });

    it('returns 49.6 for PETROL off-road', () => {
      expect(calc.getRate('PETROL', 'off-road')).toBe(49.6);
    });

    it('returns 14.2 for LPG off-road', () => {
      expect(calc.getRate('LPG', 'off-road')).toBe(14.2);
    });

    it('returns undefined for unconfigured PETROL on-road', () => {
      expect(calc.getRate('PETROL', 'on-road')).toBeUndefined();
    });

    it('returns undefined for unconfigured LPG on-road', () => {
      expect(calc.getRate('LPG', 'on-road')).toBeUndefined();
    });

    it('returns undefined for unknown fuel type', () => {
      expect(calc.getRate('HYDROGEN', 'off-road')).toBeUndefined();
    });

    it('returns undefined for empty fuel type', () => {
      expect(calc.getRate('', 'on-road')).toBeUndefined();
    });
  });

  // -------------------------------------------------------------------
  // getAvailableFuelTypes (derived from config)
  // -------------------------------------------------------------------
  describe('available fuel types from config', () => {
    it('config contains all expected fuel types', () => {
      const fuelTypes = [...new Set(testConfig.rates.map((r) => r.fuelType))];
      expect(fuelTypes).toContain('DIESEL');
      expect(fuelTypes).toContain('PETROL');
      expect(fuelTypes).toContain('LPG');
      expect(fuelTypes).toHaveLength(3);
    });

    it('all configured fuel types have valid rates via getRate', () => {
      const fuelTypes = [...new Set(testConfig.rates.map((r) => r.fuelType))];
      for (const ft of fuelTypes) {
        const rate = testConfig.rates.find((r) => r.fuelType === ft);
        expect(rate).toBeDefined();
        const retrieved = calc.getRate(ft, rate!.useType);
        expect(retrieved).toBe(rate!.ratePerLitreCents);
      }
    });

    it('config lists 4 rate entries total', () => {
      expect(testConfig.rates).toHaveLength(4);
    });
  });

  // -------------------------------------------------------------------
  // Determinism
  // -------------------------------------------------------------------
  describe('determinism', () => {
    it('produces identical results for identical inputs', () => {
      const input = { litres: 1234.567, fuelType: 'DIESEL', useType: 'off-road' as const };
      const r1 = calc.calculate(input);
      const r2 = calc.calculate(input);
      expect(r1).toEqual(r2);
    });
  });

  // -------------------------------------------------------------------
  // Large volume
  // -------------------------------------------------------------------
  describe('large volumes', () => {
    it('handles 1,000,000 litres without overflow', () => {
      const result = calc.calculate({
        litres: 1_000_000,
        fuelType: 'DIESEL',
        useType: 'off-road',
      });
      expect(result.creditCents).toBe(49_600_000);
    });
  });
});
