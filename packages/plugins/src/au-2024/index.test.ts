/**
 * Australia 2024-25 Plugin Tests
 *
 * Tests for the AU 2024-25 tax year plugin data.
 * Validates ATO-certified coefficient tables, STSL rates, and integrity checksums.
 */

import { describe, it, expect } from 'vitest';
import {
  au2024Plugin,
  coefficientTables,
  stslRatesTft,
  stslRatesNoTft,
  gstConfig,
  superConfig,
  fbtConfig,
  medicareLevyConfig,
  paygiConfig,
  ftcConfig,
  wetConfig,
  lctConfig,
  payrollTaxConfig,
  statutoryDates,
  checksums,
  helpRepaymentBrackets,
} from './index.js';
import { sha256, canonicalJson } from '@clearcompliance/shared';

describe('AU 2024-25 Plugin', () => {
  describe('manifest', () => {
    it('should have correct plugin ID', () => {
      expect(au2024Plugin.manifest.id).toBe('au-2024');
    });

    it('should have correct jurisdiction', () => {
      expect(au2024Plugin.manifest.jurisdiction).toBe('AU');
    });

    it('should have correct effective dates', () => {
      expect(au2024Plugin.manifest.effectiveFrom).toBe('2024-07-01');
      expect(au2024Plugin.manifest.effectiveTo).toBe('2025-06-30');
    });

    it('should support expected tax types', () => {
      expect(au2024Plugin.manifest.taxTypes).toContain('PAYGW');
      expect(au2024Plugin.manifest.taxTypes).toContain('GST');
      expect(au2024Plugin.manifest.taxTypes).toContain('SUPER');
      expect(au2024Plugin.manifest.taxTypes).toContain('FBT');
      expect(au2024Plugin.manifest.taxTypes).toContain('PAYGI');
      expect(au2024Plugin.manifest.taxTypes).toContain('FTC');
      expect(au2024Plugin.manifest.taxTypes).toContain('WET');
      expect(au2024Plugin.manifest.taxTypes).toContain('LCT');
      expect(au2024Plugin.manifest.taxTypes).toContain('PAYROLL_TAX');
    });

    it('should have exactly 9 tax types', () => {
      expect(au2024Plugin.manifest.taxTypes).toHaveLength(9);
    });

    it('should have valid checksums', () => {
      expect(au2024Plugin.manifest.checksums.paygwTables).toBeTruthy();
      expect(au2024Plugin.manifest.checksums.gstConfig).toBeTruthy();
      expect(au2024Plugin.manifest.checksums.superConfig).toBeTruthy();
    });

    it('should be version 2.0.0 (coefficient-based)', () => {
      expect(au2024Plugin.manifest.version).toBe('2.0.0');
    });
  });

  describe('PAYGW coefficient tables', () => {
    it('should have Scale 1 and Scale 2 tables', () => {
      expect(coefficientTables).toHaveLength(2);
      const tableIds = coefficientTables.map((t) => t.tableId);
      expect(tableIds).toContain('SCALE1_2024');
      expect(tableIds).toContain('SCALE2_2024');
    });

    describe('Scale 2 — Tax-free threshold claimed', () => {
      const scale2 = coefficientTables.find((t) => t.tableId === 'SCALE2_2024');

      it('should exist', () => {
        expect(scale2).toBeDefined();
      });

      it('should have correct table ID', () => {
        expect(scale2?.tableId).toBe('SCALE2_2024');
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
      const scale1 = coefficientTables.find((t) => t.tableId === 'SCALE1_2024');

      it('should exist', () => {
        expect(scale1).toBeDefined();
      });

      it('should have 7 coefficient entries', () => {
        expect(scale1?.coefficients).toHaveLength(7);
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

  describe('STSL component rates (Schedule 8)', () => {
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
    it('should have 11.5% guarantee rate', () => {
      expect(superConfig.guaranteeRate).toBe(0.115);
    });

    it('should have $65,070 max contribution base', () => {
      expect(superConfig.maxContributionBaseCents).toBe(6507000);
    });

    it('should be effective from 1 July 2024', () => {
      expect(superConfig.effectiveFrom).toBe('2024-07-01');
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

  describe('Statutory dates', () => {
    it('should have BAS due dates', () => {
      const basDates = statutoryDates.filter((d) => d.id.startsWith('BAS_'));
      expect(basDates.length).toBeGreaterThanOrEqual(4);
    });

    it('should have Super due dates', () => {
      const superDates = statutoryDates.filter((d) => d.id.startsWith('SUPER_'));
      expect(superDates.length).toBeGreaterThanOrEqual(4);
    });

    it('should have valid date formats', () => {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      for (const statutory of statutoryDates) {
        expect(statutory.date).toMatch(dateRegex);
      }
    });

    it('should have Q1 BAS due on 28 October 2024', () => {
      const q1Bas = statutoryDates.find((d) => d.id === 'BAS_Q1_DUE');
      expect(q1Bas?.date).toBe('2024-10-28');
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

    it('should have correct low-income threshold', () => {
      expect(medicareLevyConfig.lowIncomeThresholdCents).toBe(2722200);
    });

    it('should have 3 surcharge tiers', () => {
      expect(medicareLevyConfig.surchargeThresholds).toHaveLength(3);
    });

    it('should be effective from 1 July 2024', () => {
      expect(medicareLevyConfig.effectiveFrom).toBe('2024-07-01');
    });
  });

  describe('PAYGI config', () => {
    it('should have 6% GDP uplift factor', () => {
      expect(paygiConfig.defaultGdpUpliftFactor).toBe(1.06);
    });

    it('should be effective from 1 July 2024', () => {
      expect(paygiConfig.effectiveFrom).toBe('2024-07-01');
    });
  });

  describe('FTC config', () => {
    it('should have 4 rate entries', () => {
      expect(ftcConfig.rates).toHaveLength(4);
    });

    it('should be effective from 1 July 2024', () => {
      expect(ftcConfig.effectiveFrom).toBe('2024-07-01');
    });
  });

  describe('WET config', () => {
    it('should have 29% rate', () => {
      expect(wetConfig.rate).toBe(0.29);
    });

    it('should have $350,000 producer rebate cap', () => {
      expect(wetConfig.producerRebateCapCents).toBe(35000000);
    });
  });

  describe('LCT config', () => {
    it('should have 33% rate', () => {
      expect(lctConfig.rate).toBe(0.33);
    });

    it('should have correct standard threshold', () => {
      expect(lctConfig.standardThresholdCents).toBe(8056700);
    });

    it('should have correct fuel-efficient threshold', () => {
      expect(lctConfig.fuelEfficientThresholdCents).toBe(9138700);
    });
  });

  describe('Payroll Tax config', () => {
    it('should have 8 jurisdictions', () => {
      expect(payrollTaxConfig.jurisdictions).toHaveLength(8);
    });

    it('should include VIC mental health surcharge', () => {
      const vic = payrollTaxConfig.jurisdictions.find((j) => j.jurisdiction === 'VIC');
      expect(vic?.mentalHealthSurcharge).toBeDefined();
      expect(vic?.mentalHealthSurcharge).toHaveLength(2);
    });
  });

  describe('Plugin integrity', () => {
    it('should have all required components', () => {
      expect(au2024Plugin.manifest).toBeDefined();
      expect(au2024Plugin.coefficientTables).toBeDefined();
      expect(au2024Plugin.stslRatesTft).toBeDefined();
      expect(au2024Plugin.stslRatesNoTft).toBeDefined();
      expect(au2024Plugin.gstConfig).toBeDefined();
      expect(au2024Plugin.superConfig).toBeDefined();
      expect(au2024Plugin.fbtConfig).toBeDefined();
      expect(au2024Plugin.statutoryDates).toBeDefined();
      expect(au2024Plugin.medicareLevyConfig).toBeDefined();
      expect(au2024Plugin.paygiConfig).toBeDefined();
      expect(au2024Plugin.ftcConfig).toBeDefined();
      expect(au2024Plugin.wetConfig).toBeDefined();
      expect(au2024Plugin.lctConfig).toBeDefined();
      expect(au2024Plugin.payrollTaxConfig).toBeDefined();
    });

    it('should have checksums matching actual data', () => {
      expect(au2024Plugin.manifest.checksums.paygwTables).toBe(
        sha256(canonicalJson(au2024Plugin.coefficientTables)),
      );
      expect(au2024Plugin.manifest.checksums.gstConfig).toBe(
        sha256(canonicalJson(au2024Plugin.gstConfig)),
      );
      expect(au2024Plugin.manifest.checksums.superConfig).toBe(
        sha256(canonicalJson(au2024Plugin.superConfig)),
      );
      expect(au2024Plugin.manifest.checksums.fbtConfig).toBe(
        sha256(canonicalJson(au2024Plugin.fbtConfig)),
      );
      expect(au2024Plugin.manifest.checksums.medicareLevyConfig).toBe(
        sha256(canonicalJson(au2024Plugin.medicareLevyConfig)),
      );
      expect(au2024Plugin.manifest.checksums.paygiConfig).toBe(
        sha256(canonicalJson(au2024Plugin.paygiConfig)),
      );
      expect(au2024Plugin.manifest.checksums.ftcConfig).toBe(
        sha256(canonicalJson(au2024Plugin.ftcConfig)),
      );
      expect(au2024Plugin.manifest.checksums.wetConfig).toBe(
        sha256(canonicalJson(au2024Plugin.wetConfig)),
      );
      expect(au2024Plugin.manifest.checksums.lctConfig).toBe(
        sha256(canonicalJson(au2024Plugin.lctConfig)),
      );
      expect(au2024Plugin.manifest.checksums.payrollTaxConfig).toBe(
        sha256(canonicalJson(au2024Plugin.payrollTaxConfig)),
      );
    });
  });
});
