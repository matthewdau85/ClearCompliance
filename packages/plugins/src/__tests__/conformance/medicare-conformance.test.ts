// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Medicare Levy Conformance Tests
 *
 * Verifies Medicare Levy calculations against ATO-published thresholds.
 * Standard rate: 2% of taxable income.
 * Low-income shade-in: 10% of excess above lower threshold.
 *
 * Source: Health Insurance Act 1973
 *
 * @module @clearcompliance/plugins
 */

import { describe, it, expect } from 'vitest';
import { calculateMedicareLevy } from './calculateWithholding.js';
import { medicareLevyConfig as ml2025 } from '../../au-2025/index.js';

describe('Medicare Levy Conformance', () => {
  describe('Configuration verification (2025-26)', () => {
    it('standard rate is 2%', () => {
      expect(ml2025.standardRate).toBe(0.02);
    });

    // Enacted 2025-26 figures (Treasury Laws Amendment (Tax Reform No. 1)
    // Act 2026, retrospective +2.9%). The pre-increase $27,222 / $34,027
    // figures were the March 2025 Budget announcement, not the law.
    it('low-income threshold is $28,011', () => {
      expect(ml2025.lowIncomeThresholdCents).toBe(2801100);
    });

    it('upper shade-in threshold is $35,013', () => {
      expect(ml2025.upperShadeInThresholdCents).toBe(3501300);
    });

    it('family thresholds are $47,238 / $59,047 (+$4,338 / +$5,423 per child)', () => {
      expect(ml2025.familyLowIncomeThresholdCents).toBe(4723800);
      expect(ml2025.familyUpperShadeInThresholdCents).toBe(5904700);
      expect(ml2025.familyLowIncomePerChildCents).toBe(433800);
      expect(ml2025.familyUpperPerChildCents).toBe(542300);
    });

    it('SAPTO thresholds are $44,268 / $55,335 single, $61,623 / $77,028 family', () => {
      expect(ml2025.saptoSingleLowIncomeThresholdCents).toBe(4426800);
      expect(ml2025.saptoSingleUpperThresholdCents).toBe(5533500);
      expect(ml2025.saptoFamilyLowIncomeThresholdCents).toBe(6162300);
      expect(ml2025.saptoFamilyUpperThresholdCents).toBe(7702800);
    });

    it('shade-in rate is 10%', () => {
      expect(ml2025.shadeInRate).toBe(0.1);
    });

    it('effective from 1 July 2025', () => {
      expect(ml2025.effectiveFrom).toBe('2025-07-01');
    });
  });

  describe('Surcharge thresholds', () => {
    // 2025-26 MLS tiers (ATO). The $93,001 / $108,001 / $144,001 figures
    // were the 2023-24 tiers and were stale by two years.
    it('Tier 1 surcharge: 1% above $101,001', () => {
      const tier1 = ml2025.surchargeThresholds[0];
      expect(tier1.minAnnualCents).toBe(10100100);
      expect(tier1.rate).toBe(0.01);
    });

    it('Tier 2 surcharge: 1.25% above $118,001', () => {
      const tier2 = ml2025.surchargeThresholds[1];
      expect(tier2.minAnnualCents).toBe(11800100);
      expect(tier2.rate).toBe(0.0125);
    });

    it('Tier 3 surcharge: 1.5% above $158,001', () => {
      const tier3 = ml2025.surchargeThresholds[2];
      expect(tier3.minAnnualCents).toBe(15800100);
      expect(tier3.rate).toBe(0.015);
    });

    it('Family surcharge tiers are $202,001 / $236,001 / $316,001 (+$1,500 per child after the first)', () => {
      expect(ml2025.surchargeThresholdsFamily?.[0]?.minAnnualCents).toBe(20200100);
      expect(ml2025.surchargeThresholdsFamily?.[1]?.minAnnualCents).toBe(23600100);
      expect(ml2025.surchargeThresholdsFamily?.[2]?.minAnnualCents).toBe(31600100);
      expect(ml2025.surchargeFamilyPerChildAfterFirstCents).toBe(150000);
    });
  });

  describe('Levy calculation scenarios', () => {
    const config = {
      standardRate: ml2025.standardRate,
      lowIncomeThresholdCents: ml2025.lowIncomeThresholdCents,
      upperShadeInThresholdCents: ml2025.upperShadeInThresholdCents,
      shadeInRate: ml2025.shadeInRate,
    };

    it('$0 income → $0 levy', () => {
      expect(calculateMedicareLevy(0, config)).toBe(0);
    });

    it('$20,000 income → $0 levy (below low-income threshold)', () => {
      expect(calculateMedicareLevy(2000000, config)).toBe(0);
    });

    it('$28,011 income → $0 levy (at low-income threshold)', () => {
      expect(calculateMedicareLevy(2801100, config)).toBe(0);
    });

    it('$30,000 income → shade-in applies', () => {
      // Excess = $30,000 - $28,011 = $1,989 → 10% = $198.90
      const levy = calculateMedicareLevy(3000000, config);
      expect(levy).toBe(19890);
    });

    it('$35,013 income → shade-in at upper boundary', () => {
      // Excess = $35,013 - $28,011 = $7,002 → 10% = $700.20
      const levy = calculateMedicareLevy(3501300, config);
      expect(levy).toBe(70020);
    });

    it('$50,000 income → full 2% levy = $1,000', () => {
      expect(calculateMedicareLevy(5000000, config)).toBe(100000);
    });

    it('$100,000 income → full 2% levy = $2,000', () => {
      expect(calculateMedicareLevy(10000000, config)).toBe(200000);
    });

    it('$200,000 income → full 2% levy = $4,000', () => {
      expect(calculateMedicareLevy(20000000, config)).toBe(400000);
    });
  });
});
