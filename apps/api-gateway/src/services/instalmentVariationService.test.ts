// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import {
  InstalmentVariationService,
  VARIATION_REASON_CODES,
} from './instalmentVariationService.js';

describe('InstalmentVariationService', () => {
  const service = new InstalmentVariationService();

  describe('calculateInstalmentAmount', () => {
    it('should calculate T4 = T1 x T2 / 10000', () => {
      // $50,000 income, 8% rate (800 basis points)
      const result = service.calculateInstalmentAmount({
        t1InstalmentIncomeCents: 5000000,
        t2RateBasisPoints: 800,
        gdpUpliftFactor: 1.0,
      });
      // 5000000 * 800 / 10000 = 400000 ($4,000)
      expect(result).toBe(400000);
    });

    it('should return 0 for zero income', () => {
      const result = service.calculateInstalmentAmount({
        t1InstalmentIncomeCents: 0,
        t2RateBasisPoints: 500,
        gdpUpliftFactor: 1.0,
      });
      expect(result).toBe(0);
    });

    it('should return 0 for zero rate', () => {
      const result = service.calculateInstalmentAmount({
        t1InstalmentIncomeCents: 1000000,
        t2RateBasisPoints: 0,
        gdpUpliftFactor: 1.0,
      });
      expect(result).toBe(0);
    });

    it('should handle 100% rate (10000 basis points)', () => {
      const result = service.calculateInstalmentAmount({
        t1InstalmentIncomeCents: 1000000,
        t2RateBasisPoints: 10000,
        gdpUpliftFactor: 1.0,
      });
      expect(result).toBe(1000000);
    });

    it('should round to nearest cent', () => {
      // 333333 * 333 / 10000 = 11099.9889 → 11100
      const result = service.calculateInstalmentAmount({
        t1InstalmentIncomeCents: 333333,
        t2RateBasisPoints: 333,
        gdpUpliftFactor: 1.0,
      });
      expect(result).toBe(11100);
    });

    it('should reject negative income', () => {
      expect(() =>
        service.calculateInstalmentAmount({
          t1InstalmentIncomeCents: -100,
          t2RateBasisPoints: 500,
          gdpUpliftFactor: 1.0,
        }),
      ).toThrow('cannot be negative');
    });

    it('should reject rate above 10000 basis points', () => {
      expect(() =>
        service.calculateInstalmentAmount({
          t1InstalmentIncomeCents: 100000,
          t2RateBasisPoints: 10001,
          gdpUpliftFactor: 1.0,
        }),
      ).toThrow('between 0 and 10000');
    });

    it('should reject negative rate', () => {
      expect(() =>
        service.calculateInstalmentAmount({
          t1InstalmentIncomeCents: 100000,
          t2RateBasisPoints: -1,
          gdpUpliftFactor: 1.0,
        }),
      ).toThrow('between 0 and 10000');
    });
  });

  describe('applyVariation', () => {
    it('should set T9 = T7 when variation is applied', () => {
      const result = service.applyVariation({
        originalAmountCents: 400000,
        variedAmountCents: 200000,
        reasonCode: 'EXPECTED_LOWER_INCOME',
      });
      expect(result.t7VariedAmountCents).toBe(200000);
      expect(result.t8ReasonCode).toBe('EXPECTED_LOWER_INCOME');
      expect(result.t9PayableCents).toBe(200000);
    });

    it('should allow zero varied amount', () => {
      const result = service.applyVariation({
        originalAmountCents: 400000,
        variedAmountCents: 0,
        reasonCode: 'BUSINESS_DOWNTURN',
      });
      expect(result.t9PayableCents).toBe(0);
    });

    it('should reject negative varied amount', () => {
      expect(() =>
        service.applyVariation({
          originalAmountCents: 400000,
          variedAmountCents: -100,
          reasonCode: 'OTHER',
        }),
      ).toThrow('cannot be negative');
    });
  });

  describe('validateVariationReason', () => {
    it('should accept all valid reason codes', () => {
      for (const code of VARIATION_REASON_CODES) {
        expect(service.validateVariationReason(code)).toBe(true);
      }
    });

    it('should reject invalid reason codes', () => {
      expect(service.validateVariationReason('INVALID')).toBe(false);
      expect(service.validateVariationReason('')).toBe(false);
    });
  });

  describe('calculateWithVariation', () => {
    it('should return standard calculation without variation', () => {
      const result = service.calculateWithVariation({
        t1InstalmentIncomeCents: 5000000,
        t2RateBasisPoints: 800,
        gdpUpliftFactor: 1.0,
      });

      expect(result.t4EstimatedTaxCents).toBe(400000);
      expect(result.t7VariedAmountCents).toBe(0);
      expect(result.t8ReasonCode).toBe('');
      expect(result.t9PayableCents).toBe(400000);
      expect(result.isVaried).toBe(false);
      expect(result.gdpUpliftApplied).toBe(false);
    });

    it('should apply variation and override T9', () => {
      const result = service.calculateWithVariation(
        {
          t1InstalmentIncomeCents: 5000000,
          t2RateBasisPoints: 800,
          gdpUpliftFactor: 1.0,
        },
        { variedAmountCents: 200000, reasonCode: 'SEASONAL_VARIATION' },
      );

      expect(result.t4EstimatedTaxCents).toBe(400000);
      expect(result.t7VariedAmountCents).toBe(200000);
      expect(result.t8ReasonCode).toBe('SEASONAL_VARIATION');
      expect(result.t9PayableCents).toBe(200000);
      expect(result.isVaried).toBe(true);
    });

    it('should not apply variation when variedAmountCents is 0', () => {
      const result = service.calculateWithVariation(
        {
          t1InstalmentIncomeCents: 5000000,
          t2RateBasisPoints: 800,
          gdpUpliftFactor: 1.0,
        },
        { variedAmountCents: 0, reasonCode: 'OTHER' },
      );

      expect(result.isVaried).toBe(false);
      expect(result.t9PayableCents).toBe(400000);
    });

    it('should flag GDP uplift when factor > 1.0', () => {
      const result = service.calculateWithVariation({
        t1InstalmentIncomeCents: 5000000,
        t2RateBasisPoints: 800,
        gdpUpliftFactor: 1.04,
      });

      expect(result.gdpUpliftApplied).toBe(true);
      expect(result.gdpUpliftFactor).toBe(1.04);
    });
  });

  describe('validateVariationReasonableness', () => {
    it('should be reasonable when varied >= 85% of estimated tax', () => {
      // Varied = $3,500, estimated tax = $4,000 → 87.5% → OK
      const result = service.validateVariationReasonableness(350000, 400000);
      expect(result.isReasonable).toBe(true);
      expect(result.gicRiskWarning).toBe(false);
    });

    it('should warn when varied < 85% of estimated tax (GIC risk)', () => {
      // Varied = $2,000, estimated tax = $4,000 → 50% → GIC risk
      const result = service.validateVariationReasonableness(200000, 400000);
      expect(result.isReasonable).toBe(false);
      expect(result.gicRiskWarning).toBe(true);
      expect(result.shortfallPercent).toBe(50);
      expect(result.message).toContain('GIC shortfall penalty');
    });

    it('should be reasonable when estimated tax is zero', () => {
      const result = service.validateVariationReasonableness(0, 0);
      expect(result.isReasonable).toBe(true);
      expect(result.gicRiskWarning).toBe(false);
    });

    it('should handle varied amount equal to estimated tax', () => {
      const result = service.validateVariationReasonableness(400000, 400000);
      expect(result.isReasonable).toBe(true);
      expect(result.shortfallPercent).toBe(0);
    });

    it('should handle varied amount exceeding estimated tax', () => {
      const result = service.validateVariationReasonableness(500000, 400000);
      expect(result.isReasonable).toBe(true);
      expect(result.shortfallPercent).toBe(-25);
    });

    it('should correctly calculate shortfall at the 85% boundary', () => {
      // Exactly 85% → should NOT trigger GIC warning
      const result = service.validateVariationReasonableness(8500, 10000);
      expect(result.isReasonable).toBe(true);
      expect(result.gicRiskWarning).toBe(false);
    });

    it('should trigger GIC warning just below 85%', () => {
      // 84.99% → should trigger GIC warning
      const result = service.validateVariationReasonableness(8499, 10000);
      expect(result.gicRiskWarning).toBe(true);
    });
  });
});
