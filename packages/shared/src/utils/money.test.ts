// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for Money Utilities (Phase B)
 */

import { describe, it, expect } from 'vitest';
import { validateAmountCents, centsToDollars, MoneyError } from './money.js';

describe('money utilities', () => {
  describe('validateAmountCents', () => {
    it('should accept integer cents', () => {
      expect(validateAmountCents(100)).toBe(100);
      expect(validateAmountCents(0)).toBe(0);
      expect(validateAmountCents(-50)).toBe(-50);
      expect(validateAmountCents(100000)).toBe(100000);
    });

    it('should reject non-integer', () => {
      expect(() => validateAmountCents(10.5)).toThrow(MoneyError);
      expect(() => validateAmountCents(10.5)).toThrow('integer cents');
      expect(() => validateAmountCents(100.99)).toThrow('integer cents');
    });

    it('should reject NaN', () => {
      expect(() => validateAmountCents(NaN)).toThrow(MoneyError);
      expect(() => validateAmountCents(NaN)).toThrow('finite number');
    });

    it('should reject Infinity', () => {
      expect(() => validateAmountCents(Infinity)).toThrow(MoneyError);
      expect(() => validateAmountCents(-Infinity)).toThrow(MoneyError);
    });
  });

  describe('centsToDollars', () => {
    it('should format cents to dollars', () => {
      expect(centsToDollars(100)).toBe('1.00');
      expect(centsToDollars(12345)).toBe('123.45');
      expect(centsToDollars(0)).toBe('0.00');
      expect(centsToDollars(-250)).toBe('-2.50');
      expect(centsToDollars(100000)).toBe('1000.00');
    });

    it('should handle large amounts', () => {
      expect(centsToDollars(999999999)).toBe('9999999.99');
    });

    it('should reject non-integer cents', () => {
      expect(() => centsToDollars(10.5)).toThrow(MoneyError);
    });
  });
});
