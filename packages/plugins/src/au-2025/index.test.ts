// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2025-26 Plugin Tests
 *
 * Tests for the AU 2025-26 tax year plugin data.
 * Validates ATO-published coefficient tables, STSL rates (legacy + marginal),
 * Medicare Levy, PAYG Instalments, and integrity checksums.
 */

import { describe, it, expect } from 'vitest';
import {
  au2025Plugin,
  coefficientTables,
  stslRatesTft,
  stslRatesNoTft,
  stslCoefficientsTft,
  stslCoefficientsNoTft,
  gstConfig,
  superConfig,
  fbtConfig,
  medicareLevyConfig,
  paygiConfig,
  ftcConfig,
  wetConfig,
  lctConfig,
  statutoryDates,
  checksums,
  helpRepaymentBrackets,
} from './index.js';
import { sha256, canonicalJson } from '@clearcompliance/shared';

describe('AU 2025-26 Plugin', () => {
  describe('manifest', () => {
    it('should have correct plugin ID', () => {
      expect(au2025Plugin.manifest.id).toBe('au-2025');
    });

    it('should have correct jurisdiction', () => {
      expect(au2025Plugin.manifest.jurisdiction).toBe('AU');
    });

    it('should have correct effective dates', () => {
      expect(au2025Plugin.manifest.effectiveFrom).toBe('2025-07-01');
      expect(au2025Plugin.manifest.effectiveTo).toBe('2026-06-30');
    });

    it('should support expected tax types including PAYGI', () => {
      expect(au2025Plugin.manifest.taxTypes).toContain('PAYGW');
      expect(au2025Plugin.manifest.taxTypes).toContain('GST');
      expect(au2025Plugin.manifest.taxTypes).toContain('SUPER');
      expect(au2025Plugin.manifest.taxTypes).toContain('FBT');
      expect(au2025Plugin.manifest.taxTypes).toContain('PAYGI');
    });

    it('should have exactly 9 tax types (including MEDICARE)', () => {
      expect(au2025Plugin.manifest.taxTypes).toHaveLength(9);
      expect(au2025Plugin.manifest.taxTypes).toContain('MEDICARE');
    });

    it('should have valid checksums', () => {
      expect(au2025Plugin.manifest.checksums.paygwTables).toBeTruthy();
      expect(au2025Plugin.manifest.checksums.gstConfig).toBeTruthy();
      expect(au2025Plugin.manifest.checksums.superConfig).toBeTruthy();
      expect(au2025Plugin.manifest.checksums.fbtConfig).toBeTruthy();
      expect(au2025Plugin.manifest.checksums.stslTables).toBeTruthy();
      expect(au2025Plugin.manifest.checksums.medicareLevyConfig).toBeTruthy();
      expect(au2025Plugin.manifest.checksums.paygiConfig).toBeTruthy();
    });

    it('should be version 1.0.0', () => {
      expect(au2025Plugin.manifest.version).toBe('1.0.0');
    });
  });

  describe('PAYGW coefficient tables', () => {
    it('should have Scale 1 and Scale 2 tables', () => {
      expect(coefficientTables).toHaveLength(2);
      const tableIds = coefficientTables.map((t) => t.tableId);
      expect(tableIds).toContain('SCALE1_2025');
      expect(tableIds).toContain('SCALE2_2025');
    });

    describe('Scale 2 — Tax-free threshold claimed', () => {
      const scale2 = coefficientTables.find((t) => t.tableId === 'SCALE2_2025');

      it('should exist', () => {
        expect(scale2).toBeDefined();
      });

      it('should have correct table ID', () => {
        expect(scale2?.tableId).toBe('SCALE2_2025');
      });

      it('should have correct effective dates', () => {
        expect(scale2?.effectiveFrom).toBe('2025-07-01');
        expect(scale2?.effectiveTo).toBe('2026-06-30');
      });

      it('should have first range with zero tax (below threshold)', () => {
        expect(scale2?.coefficients[0]?.a).toBe(0);
        expect(scale2?.coefficients[0]?.b).toBe(0);
        expect(scale2?.coefficients[0]?.maxWeeklyDollars).toBe(361);
      });

      it('should have last coefficient with no upper limit', () => {
        const last = scale2?.coefficients[scale2.coefficients.length - 1];
        expect(last?.maxWeeklyDollars).toBeNull();
      });

      it('should have 47% top marginal coefficient', () => {
        const last = scale2?.coefficients[scale2.coefficients.length - 1];
        expect(last?.a).toBe(0.47);
      });

      it('should have 9 coefficient entries', () => {
        expect(scale2?.coefficients).toHaveLength(9);
      });

      it('should have ascending maxWeeklyDollars (except null)', () => {
        const coeffs = scale2?.coefficients ?? [];
        for (let i = 1; i < coeffs.length - 1; i++) {
          expect(coeffs[i]!.maxWeeklyDollars).toBeGreaterThan(coeffs[i - 1]!.maxWeeklyDollars!);
        }
      });
    });

    describe('Scale 1 — No tax-free threshold', () => {
      const scale1 = coefficientTables.find((t) => t.tableId === 'SCALE1_2025');

      it('should exist', () => {
        expect(scale1).toBeDefined();
      });

      it('should have 7 coefficient entries', () => {
        expect(scale1?.coefficients).toHaveLength(7);
      });

      it('should have correct effective dates', () => {
        expect(scale1?.effectiveFrom).toBe('2025-07-01');
        expect(scale1?.effectiveTo).toBe('2026-06-30');
      });

      it('should have tax from the first dollar (no zero-tax range)', () => {
        expect(scale1?.coefficients[0]?.a).toBeGreaterThan(0);
      });

      it('should have last coefficient with null upper limit', () => {
        const last = scale1?.coefficients[scale1.coefficients.length - 1];
        expect(last?.maxWeeklyDollars).toBeNull();
      });

      it('should have 47% top marginal coefficient', () => {
        const last = scale1?.coefficients[scale1.coefficients.length - 1];
        expect(last?.a).toBe(0.47);
      });
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const hash1 = sha256(canonicalJson(coefficientTables));
        const hash2 = sha256(canonicalJson(coefficientTables));
        expect(hash1).toBe(hash2);
        expect(hash1).toBe(checksums.paygwTables);
      });
    });
  });

  describe('STSL legacy component rates (Schedule 8)', () => {
    it('should have 19 TFT rate entries', () => {
      expect(stslRatesTft).toHaveLength(19);
    });

    it('should have 19 no-TFT rate entries', () => {
      expect(stslRatesNoTft).toHaveLength(19);
    });

    it('should have zero rate below threshold (TFT)', () => {
      expect(stslRatesTft[0]?.rate).toBe(0);
      expect(stslRatesTft[0]?.maxWeeklyDollars).toBe(1046);
    });

    it('should have 10% maximum rate (TFT)', () => {
      const last = stslRatesTft[stslRatesTft.length - 1];
      expect(last?.rate).toBe(0.1);
      expect(last?.maxWeeklyDollars).toBeNull();
    });

    it('should have lower threshold for no-TFT rates', () => {
      expect(stslRatesNoTft[0]?.maxWeeklyDollars).toBe(696);
      expect(stslRatesNoTft[0]?.maxWeeklyDollars).toBeLessThan(
        stslRatesTft[0]!.maxWeeklyDollars as number,
      );
    });

    it('should have zero rate below threshold (no-TFT)', () => {
      expect(stslRatesNoTft[0]?.rate).toBe(0);
    });

    it('should have 10% maximum rate (no-TFT)', () => {
      const last = stslRatesNoTft[stslRatesNoTft.length - 1];
      expect(last?.rate).toBe(0.1);
      expect(last?.maxWeeklyDollars).toBeNull();
    });

    it('should have ascending rates (TFT)', () => {
      for (let i = 1; i < stslRatesTft.length; i++) {
        expect(stslRatesTft[i]!.rate).toBeGreaterThanOrEqual(stslRatesTft[i - 1]!.rate);
      }
    });

    it('should have ascending rates (no-TFT)', () => {
      for (let i = 1; i < stslRatesNoTft.length; i++) {
        expect(stslRatesNoTft[i]!.rate).toBeGreaterThanOrEqual(stslRatesNoTft[i - 1]!.rate);
      }
    });
  });

  describe('STSL marginal coefficient tables (NEW)', () => {
    describe('TFT claimed', () => {
      it('should have 4 coefficient entries', () => {
        expect(stslCoefficientsTft.coefficients).toHaveLength(4);
      });

      it('should have correct table ID', () => {
        expect(stslCoefficientsTft.tableId).toBe('STSL_TFT_2025');
      });

      it('should have correct effective dates', () => {
        expect(stslCoefficientsTft.effectiveFrom).toBe('2025-07-01');
        expect(stslCoefficientsTft.effectiveTo).toBe('2026-06-30');
      });

      it('should have PAYGW tax type', () => {
        expect(stslCoefficientsTft.taxType).toBe('PAYGW');
      });

      it('should have zero coefficients below threshold', () => {
        expect(stslCoefficientsTft.coefficients[0]?.a).toBe(0);
        expect(stslCoefficientsTft.coefficients[0]?.b).toBe(0);
        expect(stslCoefficientsTft.coefficients[0]?.maxWeeklyDollars).toBe(1046);
      });

      it('should have last coefficient with null upper limit', () => {
        const last = stslCoefficientsTft.coefficients[stslCoefficientsTft.coefficients.length - 1];
        expect(last?.maxWeeklyDollars).toBeNull();
      });

      it('should use marginal y=ax-b formula structure', () => {
        for (const coeff of stslCoefficientsTft.coefficients) {
          expect(coeff).toHaveProperty('a');
          expect(coeff).toHaveProperty('b');
          expect(coeff).toHaveProperty('maxWeeklyDollars');
        }
      });

      it('should have ascending maxWeeklyDollars (except null)', () => {
        const coeffs = stslCoefficientsTft.coefficients;
        for (let i = 1; i < coeffs.length - 1; i++) {
          expect(coeffs[i]!.maxWeeklyDollars).toBeGreaterThan(coeffs[i - 1]!.maxWeeklyDollars!);
        }
      });
    });

    describe('No TFT claimed', () => {
      it('should have 4 coefficient entries', () => {
        expect(stslCoefficientsNoTft.coefficients).toHaveLength(4);
      });

      it('should have correct table ID', () => {
        expect(stslCoefficientsNoTft.tableId).toBe('STSL_NOTFT_2025');
      });

      it('should have correct effective dates', () => {
        expect(stslCoefficientsNoTft.effectiveFrom).toBe('2025-07-01');
        expect(stslCoefficientsNoTft.effectiveTo).toBe('2026-06-30');
      });

      it('should have zero coefficients below threshold', () => {
        expect(stslCoefficientsNoTft.coefficients[0]?.a).toBe(0);
        expect(stslCoefficientsNoTft.coefficients[0]?.b).toBe(0);
        expect(stslCoefficientsNoTft.coefficients[0]?.maxWeeklyDollars).toBe(696);
      });

      it('should have lower threshold than TFT version', () => {
        expect(stslCoefficientsNoTft.coefficients[0]?.maxWeeklyDollars).toBeLessThan(
          stslCoefficientsTft.coefficients[0]!.maxWeeklyDollars!,
        );
      });

      it('should have last coefficient with null upper limit', () => {
        const last =
          stslCoefficientsNoTft.coefficients[stslCoefficientsNoTft.coefficients.length - 1];
        expect(last?.maxWeeklyDollars).toBeNull();
      });
    });

    describe('plugin stslCoefficientTables', () => {
      it('should be defined on the plugin', () => {
        expect(au2025Plugin.stslCoefficientTables).toBeDefined();
      });

      it('should have tft and noTft properties', () => {
        expect(au2025Plugin.stslCoefficientTables?.tft).toBeDefined();
        expect(au2025Plugin.stslCoefficientTables?.noTft).toBeDefined();
      });

      it('should reference the same coefficient tables', () => {
        expect(au2025Plugin.stslCoefficientTables?.tft).toBe(stslCoefficientsTft);
        expect(au2025Plugin.stslCoefficientTables?.noTft).toBe(stslCoefficientsNoTft);
      });
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const data = { tft: stslCoefficientsTft, noTft: stslCoefficientsNoTft };
        const hash1 = sha256(canonicalJson(data));
        const hash2 = sha256(canonicalJson(data));
        expect(hash1).toBe(hash2);
        expect(hash1).toBe(checksums.stslTables);
      });
    });
  });

  describe('HELP repayment brackets', () => {
    it('should have 18 brackets', () => {
      expect(helpRepaymentBrackets).toHaveLength(18);
    });

    it('should start at $54,435 threshold', () => {
      expect(helpRepaymentBrackets[0]?.minAnnualCents).toBe(5443500);
      expect(helpRepaymentBrackets[0]?.rate).toBe(0.01);
    });

    it('should have 10% maximum rate', () => {
      const last = helpRepaymentBrackets[helpRepaymentBrackets.length - 1];
      expect(last?.rate).toBe(0.1);
    });

    it('should have ascending thresholds', () => {
      for (let i = 1; i < helpRepaymentBrackets.length; i++) {
        expect(helpRepaymentBrackets[i]!.minAnnualCents).toBeGreaterThan(
          helpRepaymentBrackets[i - 1]!.minAnnualCents,
        );
      }
    });

    it('should have ascending rates', () => {
      for (let i = 1; i < helpRepaymentBrackets.length; i++) {
        expect(helpRepaymentBrackets[i]!.rate).toBeGreaterThan(helpRepaymentBrackets[i - 1]!.rate);
      }
    });
  });

  describe('GST config', () => {
    it('should have 10% standard rate', () => {
      expect(gstConfig.standardRate).toBe(0.1);
    });

    it('should have no reduced rates', () => {
      expect(gstConfig.reducedRates).toHaveLength(0);
    });

    it('should have exemptions', () => {
      expect(gstConfig.exemptions.length).toBeGreaterThan(0);
      expect(gstConfig.exemptions).toContain('HEALTH_SERVICES');
      expect(gstConfig.exemptions).toContain('FRESH_FOOD');
    });

    it('should have 6 GST-free exemption categories', () => {
      expect(gstConfig.exemptions).toHaveLength(6);
    });

    it('should have 2 input-taxed categories', () => {
      expect(gstConfig.inputTaxedCategories).toHaveLength(2);
      expect(gstConfig.inputTaxedCategories).toContain('FINANCIAL_SERVICES');
      expect(gstConfig.inputTaxedCategories).toContain('RESIDENTIAL_RENT');
    });

    it('should not have input-taxed categories in GST-free list', () => {
      expect(gstConfig.exemptions).not.toContain('FINANCIAL_SERVICES');
      expect(gstConfig.exemptions).not.toContain('RESIDENTIAL_RENT');
    });

    it('should have $75,000 registration threshold', () => {
      expect(gstConfig.registrationThresholdCents).toBe(7500000);
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const hash1 = sha256(canonicalJson(gstConfig));
        const hash2 = sha256(canonicalJson(gstConfig));
        expect(hash1).toBe(hash2);
        expect(hash1).toBe(checksums.gstConfig);
      });
    });
  });

  describe('Super config', () => {
    it('should have 12% guarantee rate', () => {
      expect(superConfig.guaranteeRate).toBe(0.12);
    });

    it('should have $62,500 max contribution base', () => {
      expect(superConfig.maxContributionBaseCents).toBe(6250000);
    });

    it('should be effective from 1 July 2025', () => {
      expect(superConfig.effectiveFrom).toBe('2025-07-01');
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const hash1 = sha256(canonicalJson(superConfig));
        const hash2 = sha256(canonicalJson(superConfig));
        expect(hash1).toBe(hash2);
        expect(hash1).toBe(checksums.superConfig);
      });
    });
  });

  describe('FBT config', () => {
    it('should have 47% FBT rate', () => {
      expect(fbtConfig.rate).toBe(0.47);
    });

    it('should have Type 1 gross-up rate of 2.0802', () => {
      expect(fbtConfig.type1GrossUpRate).toBe(2.0802);
    });

    it('should have Type 2 gross-up rate of 1.8868', () => {
      expect(fbtConfig.type2GrossUpRate).toBe(1.8868);
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const hash1 = sha256(canonicalJson(fbtConfig));
        const hash2 = sha256(canonicalJson(fbtConfig));
        expect(hash1).toBe(hash2);
        expect(hash1).toBe(checksums.fbtConfig);
      });
    });
  });

  describe('Medicare Levy config', () => {
    it('should have 2% standard rate', () => {
      expect(medicareLevyConfig.standardRate).toBe(0.02);
    });

    it('should have 1% half rate', () => {
      expect(medicareLevyConfig.halfRate).toBe(0.01);
    });

    it('should have correct low-income threshold', () => {
      expect(medicareLevyConfig.lowIncomeThresholdCents).toBe(2722200);
    });

    it('should have correct upper shade-in threshold', () => {
      expect(medicareLevyConfig.upperShadeInThresholdCents).toBe(3402700);
    });

    it('should have 10% shade-in rate', () => {
      expect(medicareLevyConfig.shadeInRate).toBe(0.1);
    });

    it('should have 3 surcharge tiers', () => {
      expect(medicareLevyConfig.surchargeThresholds).toHaveLength(3);
    });

    it('should have ascending surcharge thresholds', () => {
      const tiers = medicareLevyConfig.surchargeThresholds;
      for (let i = 1; i < tiers.length; i++) {
        expect(tiers[i]!.minAnnualCents).toBeGreaterThan(tiers[i - 1]!.minAnnualCents);
      }
    });

    it('should have ascending surcharge rates', () => {
      const tiers = medicareLevyConfig.surchargeThresholds;
      for (let i = 1; i < tiers.length; i++) {
        expect(tiers[i]!.rate).toBeGreaterThan(tiers[i - 1]!.rate);
      }
    });

    it('should have Tier 1 surcharge at $93,001 with 1%', () => {
      expect(medicareLevyConfig.surchargeThresholds[0]?.minAnnualCents).toBe(9300100);
      expect(medicareLevyConfig.surchargeThresholds[0]?.rate).toBe(0.01);
    });

    it('should have Tier 3 surcharge at $144,001 with 1.5%', () => {
      expect(medicareLevyConfig.surchargeThresholds[2]?.minAnnualCents).toBe(14400100);
      expect(medicareLevyConfig.surchargeThresholds[2]?.rate).toBe(0.015);
    });

    it('should be effective from 1 July 2025', () => {
      expect(medicareLevyConfig.effectiveFrom).toBe('2025-07-01');
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const hash1 = sha256(canonicalJson(medicareLevyConfig));
        const hash2 = sha256(canonicalJson(medicareLevyConfig));
        expect(hash1).toBe(hash2);
        expect(hash1).toBe(checksums.medicareLevyConfig);
      });
    });
  });

  describe('PAYGI config', () => {
    it('should have 4% GDP uplift factor', () => {
      expect(paygiConfig.defaultGdpUpliftFactor).toBe(1.04);
    });

    it('should have $4,000 voluntary entry threshold', () => {
      expect(paygiConfig.voluntaryEntryThresholdCents).toBe(400000);
    });

    it('should have $2,000 exit threshold', () => {
      expect(paygiConfig.exitThresholdCents).toBe(200000);
    });

    it('should have exit threshold lower than entry threshold', () => {
      expect(paygiConfig.exitThresholdCents).toBeLessThan(paygiConfig.voluntaryEntryThresholdCents);
    });

    it('should be effective from 1 July 2025', () => {
      expect(paygiConfig.effectiveFrom).toBe('2025-07-01');
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const hash1 = sha256(canonicalJson(paygiConfig));
        const hash2 = sha256(canonicalJson(paygiConfig));
        expect(hash1).toBe(hash2);
        expect(hash1).toBe(checksums.paygiConfig);
      });
    });
  });

  describe('Statutory dates', () => {
    it('should have BAS due dates', () => {
      const basDates = statutoryDates.filter((d) => d.id.startsWith('BAS_'));
      expect(basDates).toHaveLength(4);
    });

    it('should have Super due dates', () => {
      const superDates = statutoryDates.filter((d) => d.id.startsWith('SUPER_'));
      expect(superDates).toHaveLength(4);
    });

    it('should have PAYGI due dates', () => {
      const paygiDates = statutoryDates.filter((d) => d.id.startsWith('PAYGI_'));
      expect(paygiDates).toHaveLength(4);
    });

    it('should have PAYGW annual summary date', () => {
      const paygwDates = statutoryDates.filter((d) => d.id.startsWith('PAYGW_'));
      expect(paygwDates).toHaveLength(1);
    });

    it('should have valid date formats', () => {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      for (const statutory of statutoryDates) {
        expect(statutory.date).toMatch(dateRegex);
      }
    });

    it('should have Q1 BAS due on 28 October 2025', () => {
      const q1Bas = statutoryDates.find((d) => d.id === 'BAS_Q1_DUE');
      expect(q1Bas?.date).toBe('2025-10-28');
    });

    it('should have Q2 BAS due on 28 February 2026', () => {
      const q2Bas = statutoryDates.find((d) => d.id === 'BAS_Q2_DUE');
      expect(q2Bas?.date).toBe('2026-02-28');
    });

    it('should have PAYGI Q1 due on 28 October 2025', () => {
      const paygiQ1 = statutoryDates.find((d) => d.id === 'PAYGI_Q1_DUE');
      expect(paygiQ1?.date).toBe('2025-10-28');
      expect(paygiQ1?.taxType).toBe('PAYGI');
    });

    it('should have PAYGW annual summary due on 14 August 2026', () => {
      const paygwAnnual = statutoryDates.find((d) => d.id === 'PAYGW_ANNUAL_DUE');
      expect(paygwAnnual?.date).toBe('2026-08-14');
    });

    it('should have 13 total statutory dates', () => {
      expect(statutoryDates).toHaveLength(13);
    });
  });

  describe('FTC config (date-banded, ATO QC105117)', () => {
    it('should have 4 acquisition-date periods covering the full year', () => {
      expect(ftcConfig.ratePeriods).toHaveLength(4);
      expect(ftcConfig.ratePeriods?.[0]?.from).toBe('2025-07-01');
      expect(ftcConfig.ratePeriods?.[3]?.to).toBe('2026-06-30');
    });

    it('should have 12 rates per period (6 fuel types x 2 uses)', () => {
      for (const period of ftcConfig.ratePeriods ?? []) {
        expect(period.rates).toHaveLength(12);
      }
    });

    it('should price liquid fuels 18.4c on-road in P1 and 20.6c in P4', () => {
      const p1 = ftcConfig.ratePeriods?.[0]?.rates.find(
        (r) => r.fuelType === 'LIQUID_FUELS' && r.useType === 'on-road',
      );
      const p4 = ftcConfig.ratePeriods?.[3]?.rates.find(
        (r) => r.fuelType === 'LIQUID_FUELS' && r.useType === 'on-road',
      );
      expect(p1?.ratePerLitreCents).toBe(18.4);
      expect(p4?.ratePerLitreCents).toBe(20.6);
    });

    it('should price LNG/CNG per kilogram', () => {
      const lng = ftcConfig.ratePeriods?.[0]?.rates.find(
        (r) => r.fuelType === 'LNG_CNG' && r.useType === 'off-road',
      );
      expect(lng?.unit).toBe('KILOGRAM');
      expect(lng?.ratePerLitreCents).toBe(34.8);
    });

    it('should record verification date, next review and source URL', () => {
      expect(ftcConfig.ratesCurrentAsOf).toBe('2026-11-29');
      expect(ftcConfig.nextReviewDate).toBe('2027-02-01');
      expect(ftcConfig.sourceUrl).toContain('ato.gov.au');
    });
  });

  describe('Plugin integrity', () => {
    it('should have all required components', () => {
      expect(au2025Plugin.manifest).toBeDefined();
      expect(au2025Plugin.coefficientTables).toBeDefined();
      expect(au2025Plugin.stslRatesTft).toBeDefined();
      expect(au2025Plugin.stslRatesNoTft).toBeDefined();
      expect(au2025Plugin.gstConfig).toBeDefined();
      expect(au2025Plugin.superConfig).toBeDefined();
      expect(au2025Plugin.fbtConfig).toBeDefined();
      expect(au2025Plugin.statutoryDates).toBeDefined();
      expect(au2025Plugin.helpRepaymentBrackets).toBeDefined();
      expect(au2025Plugin.stslCoefficientTables).toBeDefined();
      expect(au2025Plugin.medicareLevyConfig).toBeDefined();
      expect(au2025Plugin.paygiConfig).toBeDefined();
    });

    it('should have checksums matching actual data — PAYGW', () => {
      expect(au2025Plugin.manifest.checksums.paygwTables).toBe(
        sha256(canonicalJson(au2025Plugin.coefficientTables)),
      );
    });

    it('should have checksums matching actual data — GST', () => {
      expect(au2025Plugin.manifest.checksums.gstConfig).toBe(
        sha256(canonicalJson(au2025Plugin.gstConfig)),
      );
    });

    it('should have checksums matching actual data — Super', () => {
      expect(au2025Plugin.manifest.checksums.superConfig).toBe(
        sha256(canonicalJson(au2025Plugin.superConfig)),
      );
    });

    it('should have checksums matching actual data — FBT', () => {
      expect(au2025Plugin.manifest.checksums.fbtConfig).toBe(
        sha256(canonicalJson(au2025Plugin.fbtConfig)),
      );
    });

    it('should have checksums matching actual data — STSL tables', () => {
      expect(au2025Plugin.manifest.checksums.stslTables).toBe(
        sha256(canonicalJson(au2025Plugin.stslCoefficientTables)),
      );
    });

    it('should have checksums matching actual data — Medicare Levy', () => {
      expect(au2025Plugin.manifest.checksums.medicareLevyConfig).toBe(
        sha256(canonicalJson(au2025Plugin.medicareLevyConfig)),
      );
    });

    it('should have checksums matching actual data — PAYGI', () => {
      expect(au2025Plugin.manifest.checksums.paygiConfig).toBe(
        sha256(canonicalJson(au2025Plugin.paygiConfig)),
      );
    });
  });

  describe('Determinism', () => {
    it('should produce identical checksums on repeated computation', () => {
      const run1 = {
        paygwTables: sha256(canonicalJson(coefficientTables)),
        gstConfig: sha256(canonicalJson(gstConfig)),
        superConfig: sha256(canonicalJson(superConfig)),
        fbtConfig: sha256(canonicalJson(fbtConfig)),
        stslTables: sha256(
          canonicalJson({ tft: stslCoefficientsTft, noTft: stslCoefficientsNoTft }),
        ),
        medicareLevyConfig: sha256(canonicalJson(medicareLevyConfig)),
        paygiConfig: sha256(canonicalJson(paygiConfig)),
        ftcConfig: sha256(canonicalJson(ftcConfig)),
        wetConfig: sha256(canonicalJson(wetConfig)),
        lctConfig: sha256(canonicalJson(lctConfig)),
      };

      const run2 = {
        paygwTables: sha256(canonicalJson(coefficientTables)),
        gstConfig: sha256(canonicalJson(gstConfig)),
        superConfig: sha256(canonicalJson(superConfig)),
        fbtConfig: sha256(canonicalJson(fbtConfig)),
        stslTables: sha256(
          canonicalJson({ tft: stslCoefficientsTft, noTft: stslCoefficientsNoTft }),
        ),
        medicareLevyConfig: sha256(canonicalJson(medicareLevyConfig)),
        paygiConfig: sha256(canonicalJson(paygiConfig)),
        ftcConfig: sha256(canonicalJson(ftcConfig)),
        wetConfig: sha256(canonicalJson(wetConfig)),
        lctConfig: sha256(canonicalJson(lctConfig)),
      };

      expect(run1).toEqual(run2);
      expect(run1).toEqual(checksums);
    });
  });
});
