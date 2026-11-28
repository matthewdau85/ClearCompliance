// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2026-27 Plugin Tests
 *
 * Tests for the AU 2026-27 tax year plugin data.
 * Validates ATO-published coefficient tables (Scales 1, 2, 3, 5, 6),
 * STSL marginal tables, HELP marginal bands, super annual base,
 * GIC quarterly rates, and integrity checksums.
 *
 * Sources (all ATO, verified 29 Nov 2026):
 * - NAT 1004 Schedule 1 coefficients for weekly payments (2026-27)
 * - Schedule 8 (NAT 3539) STSL marginal tables, from 1 Jul 2026
 * - Study and training loan repayment thresholds and rates (marginal system)
 * - GIC rates (QC16145)
 */

import { describe, it, expect } from 'vitest';
import {
  au2026Plugin,
  coefficientTables,
  noTfnRates,
  whmTaxBands,
  stslCoefficientsTft,
  stslCoefficientsNoTft,
  gstConfig,
  superConfig,
  fbtConfig,
  medicareLevyConfig,
  paygiConfig,
  penaltyConfig,
  ftcConfig,
  wetConfig,
  lctConfig,
  statutoryDates,
  checksums,
  helpMarginalBands,
} from './index.js';
import { sha256, canonicalJson } from '@clearcompliance/shared';

describe('AU 2026-27 Plugin', () => {
  describe('manifest', () => {
    it('should have correct plugin ID', () => {
      expect(au2026Plugin.manifest.id).toBe('au-2026');
    });

    it('should have correct jurisdiction', () => {
      expect(au2026Plugin.manifest.jurisdiction).toBe('AU');
    });

    it('should have correct effective dates', () => {
      expect(au2026Plugin.manifest.effectiveFrom).toBe('2026-07-01');
      expect(au2026Plugin.manifest.effectiveTo).toBe('2027-06-30');
    });

    it('should support expected tax types', () => {
      expect(au2026Plugin.manifest.taxTypes).toContain('PAYGW');
      expect(au2026Plugin.manifest.taxTypes).toContain('GST');
      expect(au2026Plugin.manifest.taxTypes).toContain('SUPER');
      expect(au2026Plugin.manifest.taxTypes).toContain('PAYGI');
      expect(au2026Plugin.manifest.taxTypes).toContain('MEDICARE');
    });

    it('should have valid checksums', () => {
      expect(au2026Plugin.manifest.checksums.paygwTables).toBeTruthy();
      expect(au2026Plugin.manifest.checksums.gstConfig).toBeTruthy();
      expect(au2026Plugin.manifest.checksums.superConfig).toBeTruthy();
      expect(au2026Plugin.manifest.checksums.fbtConfig).toBeTruthy();
      expect(au2026Plugin.manifest.checksums.stslTables).toBeTruthy();
      expect(au2026Plugin.manifest.checksums.medicareLevyConfig).toBeTruthy();
      expect(au2026Plugin.manifest.checksums.paygiConfig).toBeTruthy();
    });

    it('should be version 1.0.0', () => {
      expect(au2026Plugin.manifest.version).toBe('1.0.0');
    });
  });

  describe('PAYGW coefficient tables', () => {
    it('should have Scale 1, 2, 3, 5 and 6 tables — and no Scale 4 table', () => {
      const ids = coefficientTables.map((t) => t.tableId).sort();
      expect(ids).toEqual([
        'SCALE1_2026',
        'SCALE2_2026',
        'SCALE3_2026',
        'SCALE5_2026',
        'SCALE6_2026',
      ]);
      // Scale 4 (no TFN) is a flat rate, not a coefficient table.
      expect(ids.some((id) => id.includes('SCALE4'))).toBe(false);
    });

    describe('Scale 2 — Tax-free threshold claimed', () => {
      const scale2 = coefficientTables.find((t) => t.tableId === 'SCALE2_2026')!;

      it('should exist', () => {
        expect(scale2).toBeDefined();
      });

      it('should have 9 coefficient entries', () => {
        expect(scale2.coefficients.length).toBe(9);
      });

      it('should use the 15% bracket (not the 2025-26 16%)', () => {
        // 2026-27: the 16% bracket fell to 15% — this is the change
        // that proves the table is the 2026-27 publication, not a copy.
        expect(scale2.coefficients[1]).toMatchObject({ a: 0.15, b: 54.3462 });
        expect(scale2.coefficients.some((c) => c.a === 0.16)).toBe(false);
      });

      it('should have first range with zero tax (below threshold)', () => {
        expect(scale2.coefficients[0]).toMatchObject({ a: 0, b: 0 });
      });

      it('should have last coefficient with no upper limit', () => {
        const last = scale2.coefficients[scale2.coefficients.length - 1]!;
        expect(last.maxWeeklyDollars).toBeNull();
        expect(last.a).toBe(0.47);
      });

      it('should have ascending maxWeeklyDollars (except null)', () => {
        const maxes = scale2.coefficients
          .map((c) => c.maxWeeklyDollars)
          .filter((m): m is number => m !== null);
        const sorted = [...maxes].sort((a, b) => a - b);
        expect(maxes).toEqual(sorted);
      });
    });

    describe('Scale 1 — No tax-free threshold', () => {
      const scale1 = coefficientTables.find((t) => t.tableId === 'SCALE1_2026')!;

      it('should exist', () => {
        expect(scale1).toBeDefined();
      });

      it('should have 7 coefficient entries', () => {
        expect(scale1.coefficients.length).toBe(7);
      });

      it('should use the 15% first bracket (not the 2025-26 16%)', () => {
        expect(scale1.coefficients[0]).toMatchObject({ a: 0.15, b: 0.15 });
      });

      it('should have 47% top marginal coefficient', () => {
        const last = scale1.coefficients[scale1.coefficients.length - 1]!;
        expect(last.a).toBe(0.47);
        expect(last.maxWeeklyDollars).toBeNull();
      });
    });

    describe('Scale 3 — Foreign residents', () => {
      const scale3 = coefficientTables.find((t) => t.tableId === 'SCALE3_2026')!;

      it('should exist', () => {
        expect(scale3).toBeDefined();
      });

      it('should have 3 coefficient entries', () => {
        expect(scale3.coefficients.length).toBe(3);
      });

      it('should tax from the first dollar at 30% (no tax-free threshold)', () => {
        expect(scale3.coefficients[0]).toMatchObject({ a: 0.3, b: 0.3 });
      });

      it('should top out at 45%, not 47%', () => {
        const last = scale3.coefficients[scale3.coefficients.length - 1]!;
        expect(last.a).toBe(0.45);
        expect(last.maxWeeklyDollars).toBeNull();
      });
    });

    describe('Scale 5 — Full Medicare levy exemption', () => {
      const scale5 = coefficientTables.find((t) => t.tableId === 'SCALE5_2026')!;

      it('should exist and have 7 entries', () => {
        expect(scale5).toBeDefined();
        expect(scale5.coefficients.length).toBe(7);
      });

      it('should top out at 45%', () => {
        const last = scale5.coefficients[scale5.coefficients.length - 1]!;
        expect(last.a).toBe(0.45);
      });
    });

    describe('Scale 6 — Half Medicare levy exemption', () => {
      const scale6 = coefficientTables.find((t) => t.tableId === 'SCALE6_2026')!;

      it('should exist and have 9 entries', () => {
        expect(scale6).toBeDefined();
        expect(scale6.coefficients.length).toBe(9);
      });

      it('should top out at 46%', () => {
        const last = scale6.coefficients[scale6.coefficients.length - 1]!;
        expect(last.a).toBe(0.46);
      });
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const first = sha256(canonicalJson(coefficientTables));
        const second = sha256(canonicalJson(coefficientTables));
        expect(first).toBe(second);
        expect(first).toBe(checksums.paygwTables);
      });
    });
  });

  describe('STSL marginal coefficient tables (Schedule 8, 2026-27)', () => {
    it('should NOT carry legacy flat-rate STSL arrays (Schedule 8 publishes none)', () => {
      expect((au2026Plugin as { stslRatesTft?: unknown }).stslRatesTft).toBeUndefined();
      expect((au2026Plugin as { stslRatesNoTft?: unknown }).stslRatesNoTft).toBeUndefined();
      expect((au2026Plugin as { helpRepaymentBrackets?: unknown }).helpRepaymentBrackets).toBeUndefined();
    });

    describe('TFT claimed or foreign resident', () => {
      it('should have 4 coefficient entries', () => {
        expect(stslCoefficientsTft.coefficients.length).toBe(4);
      });

      it('should have correct table ID', () => {
        expect(stslCoefficientsTft.tableId).toBe('STSL_TFT_2026');
      });

      it('should have zero coefficients below threshold', () => {
        expect(stslCoefficientsTft.coefficients[0]).toMatchObject({
          maxWeeklyDollars: 1337,
          a: 0,
          b: 0,
        });
      });

      it('should top out at 10% of the excess (marginal, not flat)', () => {
        const last = stslCoefficientsTft.coefficients[stslCoefficientsTft.coefficients.length - 1]!;
        expect(last).toMatchObject({ maxWeeklyDollars: null, a: 0.1, b: 0 });
      });
    });

    describe('No TFT claimed', () => {
      it('should have 4 coefficient entries', () => {
        expect(stslCoefficientsNoTft.coefficients.length).toBe(4);
      });

      it('should have lower threshold than TFT version', () => {
        expect(stslCoefficientsNoTft.coefficients[0]!.maxWeeklyDollars).toBeLessThan(
          stslCoefficientsTft.coefficients[0]!.maxWeeklyDollars!,
        );
      });

      it('should have last coefficient with null upper limit', () => {
        const last =
          stslCoefficientsNoTft.coefficients[stslCoefficientsNoTft.coefficients.length - 1]!;
        expect(last.maxWeeklyDollars).toBeNull();
      });
    });

    describe('plugin stslCoefficientTables', () => {
      it('should be defined on the plugin', () => {
        expect(au2026Plugin.stslCoefficientTables).toBeDefined();
      });

      it('should reference the same coefficient tables', () => {
        expect(au2026Plugin.stslCoefficientTables!.tft).toBe(stslCoefficientsTft);
        expect(au2026Plugin.stslCoefficientTables!.noTft).toBe(stslCoefficientsNoTft);
      });
    });
  });

  describe('HELP marginal repayment bands (2026-27)', () => {
    it('should have 3 bands', () => {
      expect(helpMarginalBands.length).toBe(3);
    });

    it('should start at $69,529 with a 15% marginal rate', () => {
      expect(helpMarginalBands[0]).toMatchObject({
        minAnnualCents: 6952900,
        maxAnnualCents: 12971800,
        marginalRate: 0.15,
        baseCents: 0,
      });
    });

    it('should charge $9,028 + 17c over $129,717 in the middle band', () => {
      expect(helpMarginalBands[1]).toMatchObject({
        minAnnualCents: 12971800,
        maxAnnualCents: 18605100,
        marginalRate: 0.17,
        baseCents: 902800,
      });
    });

    it('should charge 10% of TOTAL income in the top band', () => {
      expect(helpMarginalBands[2]).toMatchObject({
        minAnnualCents: 18605100,
        maxAnnualCents: null,
        marginalRate: 0.1,
        appliesToTotalIncome: true,
      });
    });
  });

  describe('Scale 4 (no TFN) flat rates', () => {
    it('should withhold 47% resident / 45% foreign resident', () => {
      expect(noTfnRates).toEqual({ resident: 0.47, foreignResident: 0.45 });
      expect(au2026Plugin.noTfnRates).toEqual({ resident: 0.47, foreignResident: 0.45 });
    });
  });

  describe('Working holiday maker bands (Schedule 15)', () => {
    it('should have registered-employer bands 15% / 30% / 37% / 45%', () => {
      expect(whmTaxBands.registered).toEqual([
        { maxAnnualCents: 4500000, rate: 0.15 },
        { maxAnnualCents: 13500000, rate: 0.3 },
        { maxAnnualCents: 19000000, rate: 0.37 },
        { maxAnnualCents: null, rate: 0.45 },
      ]);
    });

    it('should have unregistered-employer bands 30% / 37% / 45%', () => {
      expect(whmTaxBands.unregistered).toEqual([
        { maxAnnualCents: 13500000, rate: 0.3 },
        { maxAnnualCents: 19000000, rate: 0.37 },
        { maxAnnualCents: null, rate: 0.45 },
      ]);
    });
  });

  describe('GST configuration', () => {
    it('should have 10% standard rate and $75,000 threshold', () => {
      expect(gstConfig.standardRate).toBe(0.1);
      expect(gstConfig.registrationThresholdCents).toBe(7500000);
    });
  });

  describe('Super configuration', () => {
    it('should have 12% guarantee rate', () => {
      expect(superConfig.guaranteeRate).toBe(0.12);
    });

    it('should have an ANNUAL maximum contribution base of $270,830', () => {
      expect(superConfig.maxContributionBaseAnnualCents).toBe(27083000);
    });

    it('should keep the quarterly figure as annual / 4', () => {
      expect(superConfig.maxContributionBaseCents).toBe(6770750);
    });
  });

  describe('FBT configuration', () => {
    it('should have 47% rate with unchanged gross-up rates', () => {
      expect(fbtConfig.rate).toBe(0.47);
      expect(fbtConfig.type1GrossUpRate).toBe(2.0802);
      expect(fbtConfig.type2GrossUpRate).toBe(1.8868);
    });
  });

  describe('Medicare Levy configuration', () => {
    it('should have 2% standard rate', () => {
      expect(medicareLevyConfig.standardRate).toBe(0.02);
    });

    it('should carry forward the 2025-26 low-income thresholds (2026-27 unpublished)', () => {
      expect(medicareLevyConfig.lowIncomeThresholdCents).toBe(2801100);
      expect(medicareLevyConfig.upperShadeInThresholdCents).toBe(3501300);
    });

    it('should use the 2026-27 surcharge tiers', () => {
      expect(medicareLevyConfig.surchargeThresholds![0]).toMatchObject({
        minAnnualCents: 10500100,
        rate: 0.01,
      });
      expect(medicareLevyConfig.surchargeThresholds![2]).toMatchObject({
        minAnnualCents: 16400100,
        rate: 0.015,
      });
    });
  });

  describe('PAYG Instalments configuration', () => {
    it('should use 5% GDP uplift for 2026-27', () => {
      expect(paygiConfig.defaultGdpUpliftFactor).toBe(1.05);
    });
  });

  describe('Penalty configuration', () => {
    it('should have 11.51% GIC rate (Oct–Dec 2026)', () => {
      expect(penaltyConfig.gicAnnualRate).toBe(0.1151);
      expect(penaltyConfig.gicEffectiveFrom).toBe('2026-10-01');
    });

    it('should carry the published 2026-27 quarterly GIC rates', () => {
      expect(penaltyConfig.gicQuarterlyRates).toHaveLength(2);
      expect(penaltyConfig.gicQuarterlyRates![0]).toMatchObject({
        effectiveFrom: '2026-07-01',
        annualRate: 0.1143,
      });
      expect(penaltyConfig.gicQuarterlyRates![1]).toMatchObject({
        effectiveFrom: '2026-10-01',
        annualRate: 0.1151,
      });
    });

    it('should NOT include an unpublished Jan–Mar 2027 rate', () => {
      expect(
        penaltyConfig.gicQuarterlyRates!.some((r) => r.effectiveFrom >= '2027-01-01'),
      ).toBe(false);
    });

    it('should have $364 penalty unit from 1 Jul 2026', () => {
      expect(penaltyConfig.ftlPenaltyUnitDollars).toBe(364);
    });
  });

  describe('FTC configuration', () => {
    it('should use rates from 3 Aug 2026', () => {
      expect(ftcConfig.effectiveFrom).toBe('2026-08-03');
      const onRoad = ftcConfig.rates.find(
        (r) => r.fuelType === 'DIESEL' && r.useType === 'on-road',
      );
      expect(onRoad?.ratePerLitreCents).toBe(21.3);
      const offRoad = ftcConfig.rates.find(
        (r) => r.fuelType === 'DIESEL' && r.useType === 'off-road',
      );
      expect(offRoad?.ratePerLitreCents).toBe(53.7);
    });
  });

  describe('WET and LCT configuration', () => {
    it('should have 29% WET with $350,000 rebate cap', () => {
      expect(wetConfig.rate).toBe(0.29);
      expect(wetConfig.producerRebateCapCents).toBe(35000000);
    });

    it('should have 2026-27 LCT thresholds', () => {
      expect(lctConfig.standardThresholdCents).toBe(8080900);
      expect(lctConfig.fuelEfficientThresholdCents).toBe(9166100);
    });
  });

  describe('Statutory dates', () => {
    it('should have Q2 BAS due 1 Mar 2027 (28 Feb is a Sunday)', () => {
      const q2 = statutoryDates.find((d) => d.id === 'BAS_Q2_DUE');
      expect(q2?.date).toBe('2027-03-01');
    });

    it('should have PAYGW annual summary due 14 Aug 2027', () => {
      const annual = statutoryDates.find((d) => d.id === 'PAYGW_ANNUAL_DUE');
      expect(annual?.date).toBe('2027-08-14');
    });

    it('should have no quarterly super due dates (Payday Super)', () => {
      expect(statutoryDates.some((d) => d.id.startsWith('SUPER_'))).toBe(false);
    });
  });
});
