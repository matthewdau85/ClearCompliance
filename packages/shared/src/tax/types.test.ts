// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tax Types Tests
 *
 * Tests for tax type definitions and type safety.
 */

import { describe, it, expect } from 'vitest';
import type {
  TaxType,
  PayPeriod,
  TaxCalculationInput,
  TaxCalculationResult,
  GstCalculationResult,
  SuperCalculationResult,
  PaygwCalculationInput,
  PaygwCalculationResult,
  GstCalculationInput,
  GstCalculationBreakdown,
  SuperCalculationInput,
  SuperCalculationBreakdown,
} from './types.js';

describe('Tax Types', () => {
  describe('TaxType', () => {
    it('should accept valid tax types', () => {
      const paygw: TaxType = 'PAYGW';
      const gst: TaxType = 'GST';
      const superType: TaxType = 'SUPER';
      const fbt: TaxType = 'FBT';
      const paygi: TaxType = 'PAYGI';

      expect(paygw).toBe('PAYGW');
      expect(gst).toBe('GST');
      expect(superType).toBe('SUPER');
      expect(fbt).toBe('FBT');
      expect(paygi).toBe('PAYGI');
    });
  });

  describe('PayPeriod', () => {
    it('should accept valid pay periods', () => {
      const weekly: PayPeriod = 'WEEKLY';
      const fortnightly: PayPeriod = 'FORTNIGHTLY';
      const monthly: PayPeriod = 'MONTHLY';
      const quarterly: PayPeriod = 'QUARTERLY';
      const annual: PayPeriod = 'ANNUAL';

      expect(weekly).toBe('WEEKLY');
      expect(fortnightly).toBe('FORTNIGHTLY');
      expect(monthly).toBe('MONTHLY');
      expect(quarterly).toBe('QUARTERLY');
      expect(annual).toBe('ANNUAL');
    });
  });

  describe('TaxCalculationInput', () => {
    it('should create valid input object', () => {
      const input: TaxCalculationInput = {
        taxType: 'PAYGW',
        grossAmountCents: 100000,
        payPeriod: 'WEEKLY',
        effectiveDate: '2024-08-15',
        options: {
          claimsTaxFreeThreshold: true,
        },
      };

      expect(input.taxType).toBe('PAYGW');
      expect(input.grossAmountCents).toBe(100000);
      expect(input.payPeriod).toBe('WEEKLY');
      expect(input.effectiveDate).toBe('2024-08-15');
      expect(input.options?.claimsTaxFreeThreshold).toBe(true);
    });

    it('should allow optional fields to be omitted', () => {
      const input: TaxCalculationInput = {
        taxType: 'GST',
        grossAmountCents: 11000,
        effectiveDate: '2024-08-15',
      };

      expect(input.payPeriod).toBeUndefined();
      expect(input.options).toBeUndefined();
    });
  });

  describe('TaxCalculationResult', () => {
    it('should create valid result object', () => {
      const result: TaxCalculationResult = {
        taxType: 'PAYGW',
        grossAmountCents: 100000,
        taxAmountCents: 19000,
        netAmountCents: 81000,
        effectiveRate: 0.19,
        pluginId: 'au-2024',
        tableId: 'SCALE2_2024',
        calculatedAt: '2024-08-15T10:00:00.000Z',
        deterministic: true,
      };

      expect(result.taxType).toBe('PAYGW');
      expect(result.taxAmountCents).toBe(19000);
      expect(result.netAmountCents).toBe(81000);
      expect(result.deterministic).toBe(true);
    });
  });

  describe('GstCalculationResult', () => {
    it('should create valid GST result object', () => {
      const result: GstCalculationResult = {
        taxType: 'GST',
        grossAmountCents: 11000,
        taxAmountCents: 1000,
        effectiveRate: 0.1,
        pluginId: 'au-2024',
        calculatedAt: '2024-08-15T10:00:00.000Z',
        deterministic: true,
        gstAmountCents: 1000,
        gstExclusiveAmountCents: 10000,
        gstInclusiveAmountCents: 11000,
        isExempt: false,
      };

      expect(result.taxType).toBe('GST');
      expect(result.gstAmountCents).toBe(1000);
      expect(result.gstExclusiveAmountCents).toBe(10000);
      expect(result.isExempt).toBe(false);
    });
  });

  describe('SuperCalculationResult', () => {
    it('should create valid Super result object', () => {
      const result: SuperCalculationResult = {
        grossOteCents: 5000000,
        superAmountCents: 575000,
        rate: 0.115,
        wasCapped: false,
        pluginId: 'au-2024',
        calculatedAt: '2024-08-15T10:00:00.000Z',
      };

      expect(result.superAmountCents).toBe(575000);
      expect(result.rate).toBe(0.115);
      expect(result.wasCapped).toBe(false);
    });

    it('should handle capped result', () => {
      const result: SuperCalculationResult = {
        grossOteCents: 10000000,
        superAmountCents: 714035,
        rate: 0.115,
        wasCapped: true,
        cappedOteCents: 6209000,
        pluginId: 'au-2024',
        calculatedAt: '2024-08-15T10:00:00.000Z',
      };

      expect(result.wasCapped).toBe(true);
      expect(result.cappedOteCents).toBe(6209000);
    });
  });

  describe('PaygwCalculationInput', () => {
    it('should create valid PAYGW input', () => {
      const input: PaygwCalculationInput = {
        grossCents: 100000,
        payPeriod: 'WEEKLY',
        claimsTaxFreeThreshold: true,
        effectiveDate: new Date('2024-08-15'),
      };

      expect(input.grossCents).toBe(100000);
      expect(input.claimsTaxFreeThreshold).toBe(true);
    });
  });

  describe('PaygwCalculationResult', () => {
    it('should create valid PAYGW result', () => {
      const result: PaygwCalculationResult = {
        grossCents: 100000,
        taxCents: 19000,
        netCents: 81000,
        effectiveRate: 0.19,
        tableId: 'SCALE2_2024',
        coefficientIndex: 2,
      };

      expect(result.grossCents).toBe(100000);
      expect(result.taxCents).toBe(19000);
      expect(result.netCents).toBe(81000);
      expect(result.coefficientIndex).toBe(2);
    });
  });

  describe('GstCalculationInput', () => {
    it('should create valid GST input', () => {
      const input: GstCalculationInput = {
        amountCents: 11000,
        isGstInclusive: true,
        category: 'STANDARD',
      };

      expect(input.amountCents).toBe(11000);
      expect(input.isGstInclusive).toBe(true);
    });
  });

  describe('GstCalculationBreakdown', () => {
    it('should create valid GST breakdown', () => {
      const breakdown: GstCalculationBreakdown = {
        inputAmountCents: 11000,
        gstAmountCents: 1000,
        gstExclusiveAmountCents: 10000,
        gstInclusiveAmountCents: 11000,
        rate: 0.1,
        isExempt: false,
      };

      expect(breakdown.gstAmountCents).toBe(1000);
      expect(breakdown.rate).toBe(0.1);
    });
  });

  describe('SuperCalculationInput', () => {
    it('should create valid Super input', () => {
      const input: SuperCalculationInput = {
        oteCents: 5000000,
        payPeriod: 'QUARTERLY',
      };

      expect(input.oteCents).toBe(5000000);
      expect(input.payPeriod).toBe('QUARTERLY');
    });
  });

  describe('SuperCalculationBreakdown', () => {
    it('should create valid Super breakdown', () => {
      const breakdown: SuperCalculationBreakdown = {
        oteCents: 5000000,
        superAmountCents: 575000,
        rate: 0.115,
        wasCapped: false,
      };

      expect(breakdown.superAmountCents).toBe(575000);
      expect(breakdown.wasCapped).toBe(false);
    });
  });
});
