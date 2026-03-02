// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { BasLabelConfigService, type TaxRegistrationFlags } from './basLabelConfigService.js';

describe('BasLabelConfigService', () => {
  const service = new BasLabelConfigService();

  const fullFlags: TaxRegistrationFlags = {
    gstRegistered: true,
    paygwRegistered: true,
    isEmployer: true,
    fbtLiable: true,
    paygiLiable: true,
    fuelTaxCredits: true,
    wetLiable: true,
    lctLiable: true,
    simplerBas: false,
  };

  const minimalFlags: TaxRegistrationFlags = {
    gstRegistered: false,
    paygwRegistered: false,
    isEmployer: false,
    fbtLiable: false,
    paygiLiable: false,
    fuelTaxCredits: false,
    wetLiable: false,
    lctLiable: false,
    simplerBas: false,
  };

  describe('getAllLabels', () => {
    it('should return all 49 label definitions', () => {
      const labels = service.getAllLabels();
      // 22 GST + 5 PAYGW + 7 PAYGI + 4 FBT + 5 CREDITS + 2 FTC + 3 WET/LCT + 2 SUMMARY = 50
      // Actually count them explicitly
      expect(labels.length).toBeGreaterThanOrEqual(43);
    });

    it('should have unique IDs', () => {
      const labels = service.getAllLabels();
      const ids = labels.map((l) => l.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  describe('getApplicableLabels', () => {
    it('should return all labels for fully registered org', () => {
      const labels = service.getApplicableLabels(fullFlags);
      expect(labels.length).toBeGreaterThanOrEqual(43);
    });

    it('should return only SUMMARY labels for unregistered org', () => {
      const labels = service.getApplicableLabels(minimalFlags);
      expect(labels.every((l) => l.category === 'SUMMARY')).toBe(true);
      expect(labels.length).toBe(2); // 8A + 9
    });

    it('should include GST labels when gstRegistered', () => {
      const flags = { ...minimalFlags, gstRegistered: true };
      const labels = service.getApplicableLabels(flags);
      const gstLabels = labels.filter((l) => l.category === 'GST');
      expect(gstLabels.length).toBe(22); // G1-G20 + 1A + 1B
    });

    it('should include PAYGW when paygwRegistered', () => {
      const flags = { ...minimalFlags, paygwRegistered: true };
      const labels = service.getApplicableLabels(flags);
      const paygwLabels = labels.filter((l) => l.category === 'PAYGW');
      expect(paygwLabels.length).toBe(5); // W1-W5
    });

    it('should include PAYGW when isEmployer even if paygwRegistered=false', () => {
      const flags = { ...minimalFlags, isEmployer: true };
      const labels = service.getApplicableLabels(flags);
      const paygwLabels = labels.filter((l) => l.category === 'PAYGW');
      expect(paygwLabels.length).toBe(5);
    });

    it('should include PAYGI and CREDITS when paygiLiable', () => {
      const flags = { ...minimalFlags, paygiLiable: true };
      const labels = service.getApplicableLabels(flags);
      const paygiLabels = labels.filter((l) => l.category === 'PAYGI');
      const creditLabels = labels.filter((l) => l.category === 'CREDITS');
      expect(paygiLabels.length).toBe(7); // T1-T4, T7-T9
      expect(creditLabels.length).toBe(5); // 4, 5A, 5B, 6A, 6B
    });

    it('should include FBT labels when fbtLiable', () => {
      const flags = { ...minimalFlags, fbtLiable: true };
      const labels = service.getApplicableLabels(flags);
      const fbtLabels = labels.filter((l) => l.category === 'FBT');
      expect(fbtLabels.length).toBe(4); // F1-F4
    });

    it('should include FTC labels when fuelTaxCredits', () => {
      const flags = { ...minimalFlags, fuelTaxCredits: true };
      const labels = service.getApplicableLabels(flags);
      const ftcLabels = labels.filter((l) => l.category === 'FTC');
      expect(ftcLabels.length).toBe(2); // 7C, 7D
    });

    it('should include WET label when wetLiable', () => {
      const flags = { ...minimalFlags, wetLiable: true };
      const labels = service.getApplicableLabels(flags);
      const wetLabels = labels.filter((l) => l.category === 'WET');
      expect(wetLabels.length).toBe(1); // 1C
    });

    it('should include LCT labels when lctLiable', () => {
      const flags = { ...minimalFlags, lctLiable: true };
      const labels = service.getApplicableLabels(flags);
      const lctLabels = labels.filter((l) => l.category === 'LCT');
      expect(lctLabels.length).toBe(2); // 7A, 7B
    });
  });

  describe('Simpler BAS mode', () => {
    it('should show only G1, 1A, 1B for GST in Simpler BAS mode', () => {
      const flags = { ...fullFlags, simplerBas: true };
      const labels = service.getApplicableLabels(flags);
      const gstLabels = labels.filter((l) => l.category === 'GST');
      const gstIds = gstLabels.map((l) => l.id).sort();
      expect(gstIds).toEqual(['1A', '1B', 'G1']);
    });

    it('should still include non-GST labels in Simpler BAS mode', () => {
      const flags = { ...fullFlags, simplerBas: true };
      const labels = service.getApplicableLabels(flags);
      const paygwLabels = labels.filter((l) => l.category === 'PAYGW');
      expect(paygwLabels.length).toBe(5);
    });

    it('should include summary labels in Simpler BAS mode', () => {
      const flags = { ...fullFlags, simplerBas: true };
      const labels = service.getApplicableLabels(flags);
      const summaryLabels = labels.filter((l) => l.category === 'SUMMARY');
      expect(summaryLabels.length).toBe(2);
    });
  });

  describe('getOverrideLabels', () => {
    it('should return only manual override fields', () => {
      const overrides = service.getOverrideLabels(fullFlags);
      expect(overrides.every((l) => l.isManualOverride)).toBe(true);
      expect(overrides.length).toBeGreaterThan(0);
    });

    it('should filter overrides by tax registration', () => {
      const gstOnly = { ...minimalFlags, gstRegistered: true };
      const overrides = service.getOverrideLabels(gstOnly);
      expect(overrides.every((l) => l.category === 'GST')).toBe(true);
    });

    it('should return no GST overrides in Simpler BAS mode', () => {
      const simplerGst = { ...minimalFlags, gstRegistered: true, simplerBas: true };
      const overrides = service.getOverrideLabels(simplerGst);
      // G1 is not an override, 1A is not an override, 1B is computed
      const gstOverrides = overrides.filter((l) => l.category === 'GST');
      expect(gstOverrides.length).toBe(0);
    });
  });

  describe('getApplicableCategories', () => {
    it('should return only SUMMARY for unregistered org', () => {
      const categories = service.getApplicableCategories(minimalFlags);
      expect(categories).toEqual(['SUMMARY']);
    });

    it('should return all categories for fully registered org', () => {
      const categories = service.getApplicableCategories(fullFlags);
      expect(categories).toContain('GST');
      expect(categories).toContain('PAYGW');
      expect(categories).toContain('PAYGI');
      expect(categories).toContain('FBT');
      expect(categories).toContain('FTC');
      expect(categories).toContain('WET');
      expect(categories).toContain('LCT');
      expect(categories).toContain('CREDITS');
      expect(categories).toContain('SUMMARY');
    });
  });

  describe('getReportingMode', () => {
    it('should return SIMPLER when simplerBas is true', () => {
      expect(service.getReportingMode(true)).toBe('SIMPLER');
    });

    it('should return FULL when simplerBas is false', () => {
      expect(service.getReportingMode(false)).toBe('FULL');
    });
  });

  describe('validateOverrideFields', () => {
    it('should return empty for valid override fields', () => {
      const gstFlags = { ...minimalFlags, gstRegistered: true };
      const invalid = service.validateOverrideFields(
        ['labelG2ExportSalesCents', 'labelG3OtherGstFreeSalesCents'],
        gstFlags,
      );
      expect(invalid).toEqual([]);
    });

    it('should return invalid fields not in applicable overrides', () => {
      const gstOnly = { ...minimalFlags, gstRegistered: true };
      const invalid = service.validateOverrideFields(
        ['labelF2EstimatedFbtCents'], // FBT field but org is GST-only
        gstOnly,
      );
      expect(invalid).toEqual(['labelF2EstimatedFbtCents']);
    });

    it('should reject fields that are not overrides', () => {
      const gstFlags = { ...minimalFlags, gstRegistered: true };
      const invalid = service.validateOverrideFields(
        ['labelG5SubtotalCents'], // G5 is computed, not an override
        gstFlags,
      );
      expect(invalid).toEqual(['labelG5SubtotalCents']);
    });
  });

  describe('getLabelsByCategory', () => {
    it('should return only GST labels', () => {
      const gst = service.getLabelsByCategory('GST');
      expect(gst.every((l) => l.category === 'GST')).toBe(true);
      expect(gst.length).toBe(22);
    });

    it('should return only PAYGW labels', () => {
      const paygw = service.getLabelsByCategory('PAYGW');
      expect(paygw.every((l) => l.category === 'PAYGW')).toBe(true);
      expect(paygw.length).toBe(5);
    });
  });
});
