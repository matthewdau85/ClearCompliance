// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PAYG Instalments Calculator Tests
 *
 * Tests for PAYG Instalment calculation including:
 * - Rate method (with GDP uplift)
 * - Amount method (fixed amount)
 * - Varied rate (no GDP uplift)
 * - Custom GDP uplift
 * - Validation
 * - Determinism
 */

import { describe, it, expect } from 'vitest';
import { PaygiCalculator, PaygiCalculationError } from './paygiCalculator.js';
import type { PaygiConfig } from './paygiCalculator.js';

const config: PaygiConfig = {
  defaultGdpUpliftFactor: 1.04, // 4% GDP uplift
  voluntaryEntryThresholdCents: 400000, // $4,000
  exitThresholdCents: 200000, // $2,000
  effectiveFrom: '2025-07-01',
};

describe('PaygiCalculator', () => {
  const calc = new PaygiCalculator(config);

  describe('rate method', () => {
    it('should calculate instalment with GDP uplift', () => {
      // $100,000 income × 8% rate × 1.04 GDP = $8,320
      const result = calc.calculate({
        instalmentIncomeCents: 10000000,
        method: 'rate',
        instalmentRate: 0.08,
      });
      expect(result.instalmentAmountCents).toBe(832000); // $8,320
      expect(result.method).toBe('rate');
      expect(result.rateApplied).toBe(0.08);
      expect(result.gdpUpliftFactor).toBe(1.04);
      expect(result.isVariedRate).toBe(false);
    });

    it('should calculate with different rate', () => {
      // $50,000 income × 15% rate × 1.04 GDP = $7,800
      const result = calc.calculate({
        instalmentIncomeCents: 5000000,
        method: 'rate',
        instalmentRate: 0.15,
      });
      expect(result.instalmentAmountCents).toBe(780000); // $7,800
    });

    it('should return zero instalment for zero income', () => {
      const result = calc.calculate({
        instalmentIncomeCents: 0,
        method: 'rate',
        instalmentRate: 0.1,
      });
      expect(result.instalmentAmountCents).toBe(0);
    });

    it('should return zero instalment for zero rate', () => {
      const result = calc.calculate({
        instalmentIncomeCents: 10000000,
        method: 'rate',
        instalmentRate: 0,
      });
      expect(result.instalmentAmountCents).toBe(0);
    });

    it('should apply custom GDP uplift factor', () => {
      // $100,000 × 10% × 1.06 = $10,600
      const result = calc.calculate({
        instalmentIncomeCents: 10000000,
        method: 'rate',
        instalmentRate: 0.1,
        customGdpUpliftFactor: 1.06,
      });
      expect(result.instalmentAmountCents).toBe(1060000);
      expect(result.gdpUpliftFactor).toBe(1.06);
    });

    it('should throw for missing rate', () => {
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: 10000000,
          method: 'rate',
        }),
      ).toThrow(PaygiCalculationError);
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: 10000000,
          method: 'rate',
        }),
      ).toThrow('Instalment rate is required');
    });

    it('should throw for negative rate', () => {
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: 10000000,
          method: 'rate',
          instalmentRate: -0.05,
        }),
      ).toThrow(PaygiCalculationError);
    });

    it('should throw for rate greater than 1', () => {
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: 10000000,
          method: 'rate',
          instalmentRate: 1.5,
        }),
      ).toThrow(PaygiCalculationError);
    });
  });

  describe('varied rate method', () => {
    it('should NOT apply GDP uplift for varied rate', () => {
      // $100,000 × 8% × 1.0 (no uplift) = $8,000
      const result = calc.calculate({
        instalmentIncomeCents: 10000000,
        method: 'rate',
        instalmentRate: 0.08,
        isVariedRate: true,
      });
      expect(result.instalmentAmountCents).toBe(800000); // $8,000 (no uplift)
      expect(result.isVariedRate).toBe(true);
      expect(result.gdpUpliftFactor).toBeUndefined();
    });

    it('should differ from non-varied by GDP factor', () => {
      const input = {
        instalmentIncomeCents: 10000000,
        method: 'rate' as const,
        instalmentRate: 0.1,
      };
      const normal = calc.calculate({ ...input, isVariedRate: false });
      const varied = calc.calculate({ ...input, isVariedRate: true });
      expect(normal.instalmentAmountCents).toBeGreaterThan(varied.instalmentAmountCents);
      // Normal = 10,000,000 × 0.10 × 1.04 = 1,040,000
      // Varied = 10,000,000 × 0.10 × 1.00 = 1,000,000
      expect(normal.instalmentAmountCents).toBe(1040000);
      expect(varied.instalmentAmountCents).toBe(1000000);
    });
  });

  describe('amount method', () => {
    it('should return fixed instalment amount', () => {
      const result = calc.calculate({
        instalmentIncomeCents: 10000000,
        method: 'amount',
        instalmentAmountCents: 250000, // $2,500
      });
      expect(result.instalmentAmountCents).toBe(250000);
      expect(result.method).toBe('amount');
      expect(result.isVariedRate).toBe(false);
      expect(result.rateApplied).toBeUndefined();
      expect(result.gdpUpliftFactor).toBeUndefined();
    });

    it('should return zero amount when specified', () => {
      const result = calc.calculate({
        instalmentIncomeCents: 10000000,
        method: 'amount',
        instalmentAmountCents: 0,
      });
      expect(result.instalmentAmountCents).toBe(0);
    });

    it('should throw for missing amount', () => {
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: 10000000,
          method: 'amount',
        }),
      ).toThrow(PaygiCalculationError);
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: 10000000,
          method: 'amount',
        }),
      ).toThrow('Instalment amount is required');
    });

    it('should throw for negative amount', () => {
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: 10000000,
          method: 'amount',
          instalmentAmountCents: -100,
        }),
      ).toThrow(PaygiCalculationError);
    });
  });

  describe('validation', () => {
    it('should throw for negative income', () => {
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: -100,
          method: 'rate',
          instalmentRate: 0.1,
        }),
      ).toThrow(PaygiCalculationError);
      expect(() =>
        calc.calculate({
          instalmentIncomeCents: -100,
          method: 'rate',
          instalmentRate: 0.1,
        }),
      ).toThrow('Instalment income cannot be negative');
    });
  });

  describe('determinism', () => {
    it('should produce identical results for same inputs (rate method)', () => {
      const input = {
        instalmentIncomeCents: 7500000,
        method: 'rate' as const,
        instalmentRate: 0.12,
      };
      const r1 = calc.calculate(input);
      const r2 = calc.calculate(input);
      expect(r1).toEqual(r2);
    });

    it('should produce identical results for same inputs (amount method)', () => {
      const input = {
        instalmentIncomeCents: 7500000,
        method: 'amount' as const,
        instalmentAmountCents: 300000,
      };
      const r1 = calc.calculate(input);
      const r2 = calc.calculate(input);
      expect(r1).toEqual(r2);
    });
  });
});
