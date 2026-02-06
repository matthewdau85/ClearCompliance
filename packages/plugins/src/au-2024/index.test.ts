/**
 * Australia 2024-25 Plugin Tests
 *
 * Tests for the AU 2024-25 tax year plugin data.
 */

import { describe, it, expect } from 'vitest';
import {
  au2024Plugin,
  paygwTables,
  gstConfig,
  superConfig,
  statutoryDates,
  checksums,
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
    });

    it('should have valid checksums', () => {
      expect(au2024Plugin.manifest.checksums.paygwTables).toBeTruthy();
      expect(au2024Plugin.manifest.checksums.gstConfig).toBeTruthy();
      expect(au2024Plugin.manifest.checksums.superConfig).toBeTruthy();
    });
  });

  describe('PAYGW tables', () => {
    it('should have Scale 1 and Scale 2 tables for all pay periods', () => {
      expect(paygwTables).toHaveLength(6); // 3 periods × 2 scales
      const tableIds = paygwTables.map((t) => t.tableId);
      expect(tableIds).toContain('PAYGW_WEEKLY_SCALE2_2024');
      expect(tableIds).toContain('PAYGW_FORTNIGHTLY_SCALE2_2024');
      expect(tableIds).toContain('PAYGW_MONTHLY_SCALE2_2024');
      expect(tableIds).toContain('PAYGW_WEEKLY_SCALE1_2024');
      expect(tableIds).toContain('PAYGW_FORTNIGHTLY_SCALE1_2024');
      expect(tableIds).toContain('PAYGW_MONTHLY_SCALE1_2024');
    });

    describe('Weekly Scale 2 table', () => {
      const weeklyTable = paygwTables.find((t) => t.payPeriod === 'WEEKLY');

      it('should exist', () => {
        expect(weeklyTable).toBeDefined();
      });

      it('should have correct table ID', () => {
        expect(weeklyTable?.tableId).toBe('PAYGW_WEEKLY_SCALE2_2024');
      });

      it('should have brackets starting at 0', () => {
        expect(weeklyTable?.brackets[0].minCents).toBe(0);
      });

      it('should have first bracket with 0% tax (tax-free threshold)', () => {
        expect(weeklyTable?.brackets[0].rate).toBe(0);
        expect(weeklyTable?.brackets[0].fixedCents).toBe(0);
      });

      it('should have last bracket with no upper limit', () => {
        const lastBracket = weeklyTable?.brackets[weeklyTable.brackets.length - 1];
        expect(lastBracket?.maxCents).toBeNull();
      });

      it('should have 45% top marginal rate', () => {
        const lastBracket = weeklyTable?.brackets[weeklyTable.brackets.length - 1];
        expect(lastBracket?.rate).toBe(0.45);
      });

      it('should have contiguous brackets', () => {
        const brackets = weeklyTable?.brackets ?? [];
        for (let i = 1; i < brackets.length; i++) {
          expect(brackets[i].minCents).toBe(brackets[i - 1].maxCents);
        }
      });
    });

    describe('determinism', () => {
      it('should produce same checksum on multiple calculations', () => {
        const hash1 = sha256(canonicalJson(paygwTables));
        const hash2 = sha256(canonicalJson(paygwTables));
        expect(hash1).toBe(hash2);
        expect(hash1).toBe(checksums.paygwTables);
      });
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

    it('should have $62,090 max contribution base', () => {
      expect(superConfig.maxContributionBaseCents).toBe(6209000);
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

  describe('Plugin integrity', () => {
    it('should have all required components', () => {
      expect(au2024Plugin.manifest).toBeDefined();
      expect(au2024Plugin.paygwTables).toBeDefined();
      expect(au2024Plugin.gstConfig).toBeDefined();
      expect(au2024Plugin.superConfig).toBeDefined();
      expect(au2024Plugin.statutoryDates).toBeDefined();
    });

    it('should have checksums matching actual data', () => {
      expect(au2024Plugin.manifest.checksums.paygwTables).toBe(
        sha256(canonicalJson(au2024Plugin.paygwTables)),
      );
      expect(au2024Plugin.manifest.checksums.gstConfig).toBe(
        sha256(canonicalJson(au2024Plugin.gstConfig)),
      );
      expect(au2024Plugin.manifest.checksums.superConfig).toBe(
        sha256(canonicalJson(au2024Plugin.superConfig)),
      );
    });
  });
});
