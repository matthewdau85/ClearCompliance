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

    it('low-income threshold is $27,222', () => {
      expect(ml2025.lowIncomeThresholdCents).toBe(2722200);
    });

    it('upper shade-in threshold is $34,027', () => {
      expect(ml2025.upperShadeInThresholdCents).toBe(3402700);
    });

    it('shade-in rate is 10%', () => {
      expect(ml2025.shadeInRate).toBe(0.1);
    });

    it('effective from 1 July 2025', () => {
      expect(ml2025.effectiveFrom).toBe('2025-07-01');
    });
  });

  describe('Surcharge thresholds', () => {
    it('Tier 1 surcharge: 1% above $93,001', () => {
      const tier1 = ml2025.surchargeThresholds[0];
      expect(tier1.minAnnualCents).toBe(9300100);
      expect(tier1.rate).toBe(0.01);
    });

    it('Tier 2 surcharge: 1.25% above $108,001', () => {
      const tier2 = ml2025.surchargeThresholds[1];
      expect(tier2.minAnnualCents).toBe(10800100);
      expect(tier2.rate).toBe(0.0125);
    });

    it('Tier 3 surcharge: 1.5% above $144,001', () => {
      const tier3 = ml2025.surchargeThresholds[2];
      expect(tier3.minAnnualCents).toBe(14400100);
      expect(tier3.rate).toBe(0.015);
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

    it('$27,222 income → $0 levy (at low-income threshold)', () => {
      expect(calculateMedicareLevy(2722200, config)).toBe(0);
    });

    it('$30,000 income → shade-in applies', () => {
      // Excess = $30,000 - $27,222 = $2,778 → 10% = $277.80
      const levy = calculateMedicareLevy(3000000, config);
      expect(levy).toBe(27780);
    });

    it('$34,027 income → shade-in at upper boundary', () => {
      // Excess = $34,027 - $27,222 = $6,805 → 10% = $680.50
      const levy = calculateMedicareLevy(3402700, config);
      expect(levy).toBe(68050);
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
