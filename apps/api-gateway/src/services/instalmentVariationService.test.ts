// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for the corrected PAYG T-label mapping.
 *
 * ATO source: "PAYG instalments — how to complete your activity
 * statement" (ato.gov.au). T1 income, T2 rate, T3 new varied rate,
 * T4 reason code, T7 ATO instalment amount (Option 1), T8 estimated
 * tax for the year, T9 varied amount, T11 = T1 x (T2 or T3), and 5A
 * is the payable (T11 under the rate method, T9/T7 under the amount
 * method).
 */
import { describe, expect, it } from 'vitest';
import { InstalmentVariationService } from './instalmentVariationService.js';

const service = new InstalmentVariationService();

describe('InstalmentVariationService — correct T-label mapping', () => {
  describe('rate method (no variation)', () => {
    it('should calculate T11 = T1 x T2 and set 5A = T11', () => {
      // T1 $50,000 at 8% -> T11 $4,000; 5A $4,000
      const result = service.calculateWithVariation({
        t1InstalmentIncomeCents: 5000000,
        t2RateBasisPoints: 800,
        gdpUpliftFactor: 1.0,
      });
      expect(result.t11CalculatedCents).toBe(400000);
      expect(result.payable5ACents).toBe(400000);
      expect(result.t3VariedRateBasisPoints).toBe(0);
      expect(result.t4ReasonCode).toBe('');
      expect(result.t7AtoAmountCents).toBe(0);
      expect(result.t8EstimatedTaxCents).toBe(0);
      expect(result.t9VariedAmountCents).toBe(0);
      expect(result.isVaried).toBe(false);
      expect(result.variationKind).toBe('none');
    });

    it('should use the ATO amount (T7) as 5A when no rate is present', () => {
      const result = service.calculateWithVariation({
        t1InstalmentIncomeCents: 0,
        t2RateBasisPoints: 0,
        gdpUpliftFactor: 1.0,
        t7AtoAmountCents: 1200000,
      });
      expect(result.t11CalculatedCents).toBe(0);
      expect(result.payable5ACents).toBe(1200000);
      expect(result.t7AtoAmountCents).toBe(1200000);
    });

    it('should reject a negative T7', () => {
      expect(() =>
        service.calculateWithVariation({
          t1InstalmentIncomeCents: 0,
          t2RateBasisPoints: 0,
          gdpUpliftFactor: 1.0,
          t7AtoAmountCents: -1,
        }),
      ).toThrow('T7');
    });
  });

  describe('rate variation (T3)', () => {
    it('should calculate T11 = T1 x T3 and record T4 reason code', () => {
      // T1 $50,000, T2 8% varied to T3 5% -> T11 $2,500; 5A $2,500
      const result = service.calculateWithVariation(
        {
          t1InstalmentIncomeCents: 5000000,
          t2RateBasisPoints: 800,
          gdpUpliftFactor: 1.0,
        },
        { kind: 'rate', t3VariedRateBasisPoints: 500, reasonCode: 'EXPECTED_LOWER_INCOME' },
      );
      expect(result.t3VariedRateBasisPoints).toBe(500);
      expect(result.t4ReasonCode).toBe('EXPECTED_LOWER_INCOME');
      expect(result.t11CalculatedCents).toBe(250000);
      expect(result.payable5ACents).toBe(250000);
      expect(result.t9VariedAmountCents).toBe(0);
      expect(result.isVaried).toBe(true);
      expect(result.variationKind).toBe('rate');
    });

    it('should reject a T3 outside 0-10000 basis points', () => {
      expect(() =>
        service.calculateWithVariation(
          {
            t1InstalmentIncomeCents: 5000000,
            t2RateBasisPoints: 800,
            gdpUpliftFactor: 1.0,
          },
          { kind: 'rate', t3VariedRateBasisPoints: 10001, reasonCode: 'OTHER' },
        ),
      ).toThrow('T3');
    });
  });

  describe('amount variation (T9)', () => {
    it('should set 5A = T9 and record T8 estimated tax and T4 reason code', () => {
      // Option 1: ATO amount T7 $4,000 varied to T9 $2,500, T8 $10,000 est. tax
      const result = service.calculateWithVariation(
        {
          t1InstalmentIncomeCents: 5000000,
          t2RateBasisPoints: 800,
          gdpUpliftFactor: 1.0,
          t7AtoAmountCents: 400000,
        },
        {
          kind: 'amount',
          t9VariedAmountCents: 250000,
          t8EstimatedTaxCents: 1000000,
          reasonCode: 'EXPECTED_LOWER_INCOME',
        },
      );
      expect(result.t9VariedAmountCents).toBe(250000);
      expect(result.t8EstimatedTaxCents).toBe(1000000);
      expect(result.t4ReasonCode).toBe('EXPECTED_LOWER_INCOME');
      expect(result.t7AtoAmountCents).toBe(400000);
      expect(result.t11CalculatedCents).toBe(400000); // T1 x T2 still computed
      expect(result.payable5ACents).toBe(250000); // 5A = T9, not T11
      expect(result.isVaried).toBe(true);
      expect(result.variationKind).toBe('amount');
    });

    it('should reject a negative T9 or T8', () => {
      const base = {
        t1InstalmentIncomeCents: 5000000,
        t2RateBasisPoints: 800,
        gdpUpliftFactor: 1.0,
      };
      expect(() =>
        service.calculateWithVariation(base, {
          kind: 'amount',
          t9VariedAmountCents: -1,
          t8EstimatedTaxCents: 1000000,
          reasonCode: 'OTHER',
        }),
      ).toThrow('T9');
      expect(() =>
        service.calculateWithVariation(base, {
          kind: 'amount',
          t9VariedAmountCents: 250000,
          t8EstimatedTaxCents: -1,
          reasonCode: 'OTHER',
        }),
      ).toThrow('T8');
    });
  });

  describe('validation helpers (unchanged behaviour)', () => {
    it('should validate reason codes', () => {
      expect(service.validateVariationReason('EXPECTED_LOWER_INCOME')).toBe(true);
      expect(service.validateVariationReason('NOPE')).toBe(false);
    });

    it('should warn when the varied amount is below 85% of actual tax', () => {
      const result = service.validateVariationReasonableness(250000, 1000000);
      expect(result.gicRiskWarning).toBe(true);
      expect(result.isReasonable).toBe(false);
    });
  });
});
