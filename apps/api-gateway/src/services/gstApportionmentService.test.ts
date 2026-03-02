// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { GstApportionmentService } from './gstApportionmentService.js';

describe('GstApportionmentService', () => {
  const service = new GstApportionmentService();

  describe('calculateDirectAttribution', () => {
    it('should calculate creditable portion based on taxable use %', () => {
      // $1,000 GST, 60% taxable use → $600 creditable, $400 non-creditable
      const result = service.calculateDirectAttribution({
        totalGstCents: 100000,
        taxableUsePercent: 60,
      });
      expect(result.creditableCents).toBe(60000);
      expect(result.nonCreditableCents).toBe(40000);
      expect(result.apportionmentPercent).toBe(60);
      expect(result.method).toBe('DIRECT_ATTRIBUTION');
    });

    it('should return 100% creditable for fully taxable use', () => {
      const result = service.calculateDirectAttribution({
        totalGstCents: 50000,
        taxableUsePercent: 100,
      });
      expect(result.creditableCents).toBe(50000);
      expect(result.nonCreditableCents).toBe(0);
    });

    it('should return 0% creditable for non-taxable use', () => {
      const result = service.calculateDirectAttribution({
        totalGstCents: 50000,
        taxableUsePercent: 0,
      });
      expect(result.creditableCents).toBe(0);
      expect(result.nonCreditableCents).toBe(50000);
    });

    it('should handle zero GST', () => {
      const result = service.calculateDirectAttribution({
        totalGstCents: 0,
        taxableUsePercent: 50,
      });
      expect(result.creditableCents).toBe(0);
      expect(result.nonCreditableCents).toBe(0);
    });

    it('should round to nearest cent', () => {
      // 33333 * 33.33 / 100 = 11109.9889 → 11110
      const result = service.calculateDirectAttribution({
        totalGstCents: 33333,
        taxableUsePercent: 33.33,
      });
      expect(result.creditableCents).toBe(11110);
      expect(result.nonCreditableCents).toBe(22223);
    });

    it('should reject negative GST', () => {
      expect(() =>
        service.calculateDirectAttribution({ totalGstCents: -100, taxableUsePercent: 50 }),
      ).toThrow('cannot be negative');
    });

    it('should reject percentage > 100', () => {
      expect(() =>
        service.calculateDirectAttribution({ totalGstCents: 1000, taxableUsePercent: 101 }),
      ).toThrow('between 0 and 100');
    });

    it('should reject negative percentage', () => {
      expect(() =>
        service.calculateDirectAttribution({ totalGstCents: 1000, taxableUsePercent: -1 }),
      ).toThrow('between 0 and 100');
    });
  });

  describe('calculateApportionment (alias)', () => {
    it('should call calculateDirectAttribution', () => {
      const result = service.calculateApportionment({
        totalGstCents: 10000,
        taxableUsePercent: 75,
      });
      expect(result.creditableCents).toBe(7500);
      expect(result.method).toBe('DIRECT_ATTRIBUTION');
    });
  });

  describe('calculateTurnoverBased', () => {
    it('should use taxable/total supply ratio', () => {
      // $500 GST, $800k taxable / $1M total = 80% → $400 creditable
      const result = service.calculateTurnoverBased({
        totalGstCents: 50000,
        taxableSuppliesCents: 80000000,
        totalSuppliesCents: 100000000,
      });
      expect(result.creditableCents).toBe(40000);
      expect(result.nonCreditableCents).toBe(10000);
      expect(result.apportionmentPercent).toBe(80);
      expect(result.method).toBe('TURNOVER_BASED');
    });

    it('should return 100% when all supplies are taxable', () => {
      const result = service.calculateTurnoverBased({
        totalGstCents: 10000,
        taxableSuppliesCents: 500000,
        totalSuppliesCents: 500000,
      });
      expect(result.creditableCents).toBe(10000);
      expect(result.nonCreditableCents).toBe(0);
    });

    it('should return 0% when no supplies are taxable', () => {
      const result = service.calculateTurnoverBased({
        totalGstCents: 10000,
        taxableSuppliesCents: 0,
        totalSuppliesCents: 500000,
      });
      expect(result.creditableCents).toBe(0);
      expect(result.nonCreditableCents).toBe(10000);
    });

    it('should reject negative GST', () => {
      expect(() =>
        service.calculateTurnoverBased({
          totalGstCents: -1,
          taxableSuppliesCents: 100,
          totalSuppliesCents: 200,
        }),
      ).toThrow('cannot be negative');
    });

    it('should reject negative taxable supplies', () => {
      expect(() =>
        service.calculateTurnoverBased({
          totalGstCents: 100,
          taxableSuppliesCents: -1,
          totalSuppliesCents: 200,
        }),
      ).toThrow('cannot be negative');
    });

    it('should reject zero total supplies', () => {
      expect(() =>
        service.calculateTurnoverBased({
          totalGstCents: 100,
          taxableSuppliesCents: 0,
          totalSuppliesCents: 0,
        }),
      ).toThrow('greater than zero');
    });

    it('should reject taxable > total supplies', () => {
      expect(() =>
        service.calculateTurnoverBased({
          totalGstCents: 100,
          taxableSuppliesCents: 300,
          totalSuppliesCents: 200,
        }),
      ).toThrow('cannot exceed');
    });
  });

  describe('calculateAnnualAdjustment (Div 129)', () => {
    it('should calculate increasing adjustment when use increases', () => {
      // Original 40% → Current 60% = +20% change
      // 100000 * 20 / 100 / 5 = 4000
      const result = service.calculateAnnualAdjustment({
        originalGstCents: 100000,
        originalCreditablePercent: 40,
        currentCreditablePercent: 60,
        adjustmentPeriodNumber: 1,
        totalAdjustmentPeriods: 5,
      });
      expect(result.adjustmentCents).toBe(4000);
      expect(result.adjustmentDirection).toBe('INCREASING');
      expect(result.percentageChange).toBe(20);
    });

    it('should calculate decreasing adjustment when use decreases', () => {
      // Original 80% → Current 50% = -30% change
      // 100000 * -30 / 100 / 5 = -6000
      const result = service.calculateAnnualAdjustment({
        originalGstCents: 100000,
        originalCreditablePercent: 80,
        currentCreditablePercent: 50,
        adjustmentPeriodNumber: 1,
        totalAdjustmentPeriods: 5,
      });
      expect(result.adjustmentCents).toBe(-6000);
      expect(result.adjustmentDirection).toBe('DECREASING');
    });

    it('should apply 10% de minimis threshold — no adjustment', () => {
      // Original 50% → Current 55% = +5% change (< 10% threshold)
      const result = service.calculateAnnualAdjustment({
        originalGstCents: 100000,
        originalCreditablePercent: 50,
        currentCreditablePercent: 55,
        adjustmentPeriodNumber: 1,
        totalAdjustmentPeriods: 5,
      });
      expect(result.adjustmentCents).toBe(0);
      expect(result.adjustmentDirection).toBe('NONE');
    });

    it('should trigger adjustment at exactly 10% change', () => {
      // +10% change: abs(10) < 10 is false, so 10% exactly → no adjustment (< threshold)
      const result = service.calculateAnnualAdjustment({
        originalGstCents: 100000,
        originalCreditablePercent: 50,
        currentCreditablePercent: 60,
        adjustmentPeriodNumber: 1,
        totalAdjustmentPeriods: 5,
      });
      // Math.abs(10) < 10 is false → adjustment IS triggered
      expect(result.adjustmentCents).toBe(2000);
    });

    it('should use 10-period divisor for real property', () => {
      // 100000 * 20 / 100 / 10 = 2000
      const result = service.calculateAnnualAdjustment({
        originalGstCents: 100000,
        originalCreditablePercent: 40,
        currentCreditablePercent: 60,
        adjustmentPeriodNumber: 3,
        totalAdjustmentPeriods: 10,
      });
      expect(result.adjustmentCents).toBe(2000);
    });

    it('should reject invalid total periods (not 5 or 10)', () => {
      expect(() =>
        service.calculateAnnualAdjustment({
          originalGstCents: 100000,
          originalCreditablePercent: 40,
          currentCreditablePercent: 60,
          adjustmentPeriodNumber: 1,
          totalAdjustmentPeriods: 3,
        }),
      ).toThrow('5 (general) or 10 (real property)');
    });

    it('should reject period number exceeding total periods', () => {
      expect(() =>
        service.calculateAnnualAdjustment({
          originalGstCents: 100000,
          originalCreditablePercent: 40,
          currentCreditablePercent: 60,
          adjustmentPeriodNumber: 6,
          totalAdjustmentPeriods: 5,
        }),
      ).toThrow('between 1 and 5');
    });

    it('should reject negative GST', () => {
      expect(() =>
        service.calculateAnnualAdjustment({
          originalGstCents: -1,
          originalCreditablePercent: 40,
          currentCreditablePercent: 60,
          adjustmentPeriodNumber: 1,
          totalAdjustmentPeriods: 5,
        }),
      ).toThrow('cannot be negative');
    });

    it('should reject percentages > 100', () => {
      expect(() =>
        service.calculateAnnualAdjustment({
          originalGstCents: 100000,
          originalCreditablePercent: 40,
          currentCreditablePercent: 101,
          adjustmentPeriodNumber: 1,
          totalAdjustmentPeriods: 5,
        }),
      ).toThrow('between 0 and 100');
    });
  });

  describe('calculateBatch', () => {
    it('should process multiple acquisitions and aggregate', () => {
      const result = service.calculateBatch([
        { acquisitionId: 'acq-1', totalGstCents: 10000, taxableUsePercent: 80 },
        { acquisitionId: 'acq-2', totalGstCents: 20000, taxableUsePercent: 50 },
        { acquisitionId: 'acq-3', totalGstCents: 5000, taxableUsePercent: 100 },
      ]);

      expect(result.items).toHaveLength(3);
      // acq-1: 8000 creditable, 2000 non
      expect(result.items[0].creditableCents).toBe(8000);
      // acq-2: 10000 creditable, 10000 non
      expect(result.items[1].creditableCents).toBe(10000);
      // acq-3: 5000 creditable, 0 non
      expect(result.items[2].creditableCents).toBe(5000);

      expect(result.totalCreditableCents).toBe(23000);
      expect(result.totalNonCreditableCents).toBe(12000);
      expect(result.totalGstCents).toBe(35000);
    });

    it('should handle single item', () => {
      const result = service.calculateBatch([
        { acquisitionId: 'single', totalGstCents: 10000, taxableUsePercent: 50 },
      ]);
      expect(result.items).toHaveLength(1);
      expect(result.totalCreditableCents).toBe(5000);
    });

    it('should handle empty batch', () => {
      const result = service.calculateBatch([]);
      expect(result.items).toHaveLength(0);
      expect(result.totalCreditableCents).toBe(0);
      expect(result.totalGstCents).toBe(0);
    });
  });

  describe('calculateG11Adjustment', () => {
    it('should calculate adjusted G11 for mixed-supply', () => {
      // $11,000 purchases (GST-inclusive), 60% taxable use
      // GST component = 1100000 / 11 = 100000
      // Creditable GST = 100000 * 60% = 60000
      // Non-creditable GST = 40000
      const result = service.calculateG11Adjustment(1100000, 60);
      expect(result.adjustedG11Cents).toBe(660000);
      expect(result.nonCreditablePortionCents).toBe(440000);
      expect(result.gstCreditReductionCents).toBe(40000);
    });

    it('should return full G11 for 100% taxable use', () => {
      const result = service.calculateG11Adjustment(1100000, 100);
      expect(result.adjustedG11Cents).toBe(1100000);
      expect(result.nonCreditablePortionCents).toBe(0);
      expect(result.gstCreditReductionCents).toBe(0);
    });

    it('should return zero G11 for 0% taxable use', () => {
      const result = service.calculateG11Adjustment(1100000, 0);
      expect(result.adjustedG11Cents).toBe(0);
      expect(result.nonCreditablePortionCents).toBe(1100000);
    });

    it('should reject percentage > 100', () => {
      expect(() => service.calculateG11Adjustment(1000, 101)).toThrow('between 0 and 100');
    });

    it('should reject negative percentage', () => {
      expect(() => service.calculateG11Adjustment(1000, -1)).toThrow('between 0 and 100');
    });
  });
});
