// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Plugin Loader Tests
 *
 * Tests for plugin registration, validation, and retrieval.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PluginLoader, PluginLoadError } from './loader.js';
import { au2024Plugin } from './au-2024/index.js';
import { au2025Plugin } from './au-2025/index.js';
import { au2026Plugin } from './au-2026/index.js';
import type { Plugin } from './types.js';
import { sha256, canonicalJson } from '@clearcompliance/shared';

describe('PluginLoader', () => {
  let loader: PluginLoader;

  beforeEach(() => {
    loader = new PluginLoader();
  });

  describe('register', () => {
    it('should register a valid plugin', () => {
      loader.register(au2024Plugin);
      expect(loader.has('au-2024')).toBe(true);
    });

    it('should throw PluginLoadError for duplicate registration', () => {
      loader.register(au2024Plugin);
      expect(() => loader.register(au2024Plugin)).toThrow(PluginLoadError);
      expect(() => loader.register(au2024Plugin)).toThrow('already registered');
    });

    it('should throw PluginLoadError for missing id', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: { ...au2024Plugin.manifest, id: '' },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('Missing or invalid id');
    });

    it('should throw PluginLoadError for missing jurisdiction', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: { ...au2024Plugin.manifest, jurisdiction: '' },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('Missing or invalid jurisdiction');
    });

    it('should throw PluginLoadError for invalid date format', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: { ...au2024Plugin.manifest, effectiveFrom: '2024/07/01' },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('Invalid effectiveFrom date format');
    });

    it('should throw PluginLoadError when effectiveTo is before effectiveFrom', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: {
          ...au2024Plugin.manifest,
          effectiveFrom: '2025-01-01',
          effectiveTo: '2024-01-01',
        },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow(
        'effectiveTo must be after effectiveFrom',
      );
    });

    it('should throw PluginLoadError for checksum mismatch', () => {
      const invalidPlugin = {
        ...au2024Plugin,
        manifest: {
          ...au2024Plugin.manifest,
          id: 'invalid-checksum',
          checksums: {
            ...au2024Plugin.manifest.checksums,
            paygwTables: 'invalid_checksum',
          },
        },
      };
      expect(() => loader.register(invalidPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(invalidPlugin)).toThrow('PAYGW tables checksum mismatch');
    });
  });

  describe('get', () => {
    it('should return registered plugin by ID', () => {
      loader.register(au2024Plugin);
      const plugin = loader.get('au-2024');
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return undefined for unregistered plugin', () => {
      const plugin = loader.get('nonexistent');
      expect(plugin).toBeUndefined();
    });
  });

  describe('getEffective', () => {
    beforeEach(() => {
      loader.register(au2024Plugin);
    });

    it('should return plugin effective for date within range', () => {
      const date = new Date('2024-08-15');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return plugin effective on effectiveFrom date', () => {
      const date = new Date('2024-07-01');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return plugin effective on effectiveTo date', () => {
      const date = new Date('2025-06-30');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return undefined for date before effectiveFrom', () => {
      const date = new Date('2024-06-30');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeUndefined();
    });

    it('should return undefined for date after effectiveTo', () => {
      const date = new Date('2025-07-01');
      const plugin = loader.getEffective('AU', date);
      expect(plugin).toBeUndefined();
    });

    it('should return undefined for wrong jurisdiction', () => {
      const date = new Date('2024-08-15');
      const plugin = loader.getEffective('NZ', date);
      expect(plugin).toBeUndefined();
    });
  });

  describe('list', () => {
    it('should return empty array when no plugins registered', () => {
      const manifests = loader.list();
      expect(manifests).toEqual([]);
    });

    it('should return manifests of all registered plugins', () => {
      loader.register(au2024Plugin);
      const manifests = loader.list();
      expect(manifests).toHaveLength(1);
      expect(manifests[0].id).toBe('au-2024');
    });
  });

  describe('unregister', () => {
    it('should unregister a plugin', () => {
      loader.register(au2024Plugin);
      expect(loader.has('au-2024')).toBe(true);
      const result = loader.unregister('au-2024');
      expect(result).toBe(true);
      expect(loader.has('au-2024')).toBe(false);
    });

    it('should return false for nonexistent plugin', () => {
      const result = loader.unregister('nonexistent');
      expect(result).toBe(false);
    });
  });

  describe('clear', () => {
    it('should clear all plugins', () => {
      loader.register(au2024Plugin);
      expect(loader.list()).toHaveLength(1);
      loader.clear();
      expect(loader.list()).toHaveLength(0);
    });
  });

  describe('checksum verification', () => {
    it('should verify PAYGW coefficient tables checksum', () => {
      const expectedHash = sha256(canonicalJson(au2024Plugin.coefficientTables));
      expect(au2024Plugin.manifest.checksums.paygwTables).toBe(expectedHash);
    });

    it('should verify GST config checksum', () => {
      const expectedHash = sha256(canonicalJson(au2024Plugin.gstConfig));
      expect(au2024Plugin.manifest.checksums.gstConfig).toBe(expectedHash);
    });

    it('should verify Super config checksum', () => {
      const expectedHash = sha256(canonicalJson(au2024Plugin.superConfig));
      expect(au2024Plugin.manifest.checksums.superConfig).toBe(expectedHash);
    });

    it('should verify FBT config checksum', () => {
      const expectedHash = sha256(canonicalJson(au2024Plugin.fbtConfig));
      expect(au2024Plugin.manifest.checksums.fbtConfig).toBe(expectedHash);
    });
  });

  describe('multi-jurisdiction support', () => {
    // Build a minimal mock NZ plugin with coefficient-based format and valid checksums
    const nzCoefficientTables = [
      {
        taxType: 'PAYGW' as const,
        tableId: 'NZ_SCALE_M_2024',
        description: 'NZ PAYE M rate — weekly coefficients',
        effectiveFrom: '2024-04-01',
        effectiveTo: '2025-03-31',
        coefficients: [
          { maxWeeklyDollars: 270, a: 0.105, b: 0 },
          { maxWeeklyDollars: 923, a: 0.175, b: 18.9 },
          { maxWeeklyDollars: 1346, a: 0.3, b: 134.375 },
          { maxWeeklyDollars: null, a: 0.39, b: 255.54 },
        ],
      },
    ];

    const nzStslRatesTft = [{ maxWeeklyDollars: null as number | null, rate: 0 }];
    const nzStslRatesNoTft = [{ maxWeeklyDollars: null as number | null, rate: 0 }];

    const nzGstConfig = {
      standardRate: 0.15,
      reducedRates: [] as { category: string; rate: number; description: string }[],
      exemptions: ['FINANCIAL_SERVICES', 'RESIDENTIAL_RENT', 'DONATED_GOODS'],
      registrationThresholdCents: 6000000, // NZ$60,000
    };

    const nzSuperConfig = {
      guaranteeRate: 0.03, // NZ KiwiSaver minimum 3%
      maxContributionBaseCents: 0, // No cap in NZ KiwiSaver
      effectiveFrom: '2024-04-01',
    };

    const nzChecksums = {
      paygwTables: sha256(canonicalJson(nzCoefficientTables)),
      gstConfig: sha256(canonicalJson(nzGstConfig)),
      superConfig: sha256(canonicalJson(nzSuperConfig)),
    };

    const nz2024Plugin: Plugin = {
      manifest: {
        id: 'nz-2024',
        name: 'New Zealand 2024-25 Tax Year',
        version: '1.0.0',
        jurisdiction: 'NZ',
        effectiveFrom: '2024-04-01',
        effectiveTo: '2025-03-31',
        taxTypes: ['PAYGW', 'GST'],
        checksums: nzChecksums,
      },
      coefficientTables: nzCoefficientTables,
      stslRatesTft: nzStslRatesTft,
      stslRatesNoTft: nzStslRatesNoTft,
      gstConfig: nzGstConfig,
      superConfig: nzSuperConfig,
      statutoryDates: [
        {
          id: 'GST_Q1_DUE_NZ',
          name: 'NZ Q1 GST Due Date',
          date: '2024-07-28',
          taxType: 'GST' as const,
          description: 'GST return for April-June quarter',
        },
      ],
    };

    it('should register NZ plugin alongside AU plugin without conflicts', () => {
      loader.register(au2024Plugin);
      loader.register(nz2024Plugin);
      expect(loader.has('au-2024')).toBe(true);
      expect(loader.has('nz-2024')).toBe(true);
    });

    it('should return AU plugin for AU jurisdiction', () => {
      loader.register(au2024Plugin);
      loader.register(nz2024Plugin);
      const plugin = loader.getEffective('AU', new Date('2024-10-15'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
      expect(plugin?.manifest.jurisdiction).toBe('AU');
    });

    it('should return NZ plugin for NZ jurisdiction', () => {
      loader.register(au2024Plugin);
      loader.register(nz2024Plugin);
      const plugin = loader.getEffective('NZ', new Date('2024-10-15'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('nz-2024');
      expect(plugin?.manifest.jurisdiction).toBe('NZ');
    });

    it('should handle overlapping date ranges across jurisdictions', () => {
      loader.register(au2024Plugin);
      loader.register(nz2024Plugin);

      // 2024-10-15 falls within both AU (Jul-Jun) and NZ (Apr-Mar) effective ranges
      const auPlugin = loader.getEffective('AU', new Date('2024-10-15'));
      const nzPlugin = loader.getEffective('NZ', new Date('2024-10-15'));
      expect(auPlugin).toBeDefined();
      expect(nzPlugin).toBeDefined();
      expect(auPlugin?.manifest.id).toBe('au-2024');
      expect(nzPlugin?.manifest.id).toBe('nz-2024');
    });

    it('should return undefined for NZ jurisdiction before NZ effective date', () => {
      loader.register(au2024Plugin);
      loader.register(nz2024Plugin);

      const nzPlugin = loader.getEffective('NZ', new Date('2024-03-31'));
      expect(nzPlugin).toBeUndefined();
    });

    it('should list manifests for all registered jurisdictions', () => {
      loader.register(au2024Plugin);
      loader.register(nz2024Plugin);

      const manifests = loader.list();
      expect(manifests).toHaveLength(2);

      const ids = manifests.map((m) => m.id).sort();
      expect(ids).toEqual(['au-2024', 'nz-2024']);

      const jurisdictions = manifests.map((m) => m.jurisdiction).sort();
      expect(jurisdictions).toEqual(['AU', 'NZ']);
    });

    it('should verify NZ plugin checksums are valid', () => {
      expect(nz2024Plugin.manifest.checksums.paygwTables).toBe(
        sha256(canonicalJson(nz2024Plugin.coefficientTables)),
      );
      expect(nz2024Plugin.manifest.checksums.gstConfig).toBe(
        sha256(canonicalJson(nz2024Plugin.gstConfig)),
      );
      expect(nz2024Plugin.manifest.checksums.superConfig).toBe(
        sha256(canonicalJson(nz2024Plugin.superConfig)),
      );
    });
  });

  describe('au-2024 + au-2025 coexistence', () => {
    it('should register both plugins without conflict', () => {
      loader.register(au2024Plugin);
      loader.register(au2025Plugin);
      expect(loader.has('au-2024')).toBe(true);
      expect(loader.has('au-2025')).toBe(true);
    });

    it('should return au-2024 for date 2025-03-15 (within 2024-25 range)', () => {
      loader.register(au2024Plugin);
      loader.register(au2025Plugin);
      const plugin = loader.getEffective('AU', new Date('2025-03-15'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return au-2025 for date 2025-10-15 (within 2025-26 range)', () => {
      loader.register(au2024Plugin);
      loader.register(au2025Plugin);
      const plugin = loader.getEffective('AU', new Date('2025-10-15'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2025');
    });

    it('should return au-2024 on boundary date 2025-06-30', () => {
      loader.register(au2024Plugin);
      loader.register(au2025Plugin);
      const plugin = loader.getEffective('AU', new Date('2025-06-30'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2024');
    });

    it('should return au-2025 on boundary date 2025-07-01', () => {
      loader.register(au2024Plugin);
      loader.register(au2025Plugin);
      const plugin = loader.getEffective('AU', new Date('2025-07-01'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2025');
    });

    it('should have no gap: 2025-06-30 returns au-2024, 2025-07-01 returns au-2025', () => {
      loader.register(au2024Plugin);
      loader.register(au2025Plugin);
      const lastDay = loader.getEffective('AU', new Date('2025-06-30'));
      const firstDay = loader.getEffective('AU', new Date('2025-07-01'));
      expect(lastDay).toBeDefined();
      expect(firstDay).toBeDefined();
      expect(lastDay?.manifest.id).toBe('au-2024');
      expect(firstDay?.manifest.id).toBe('au-2025');
    });

    it('should return 2 manifests when both registered', () => {
      loader.register(au2024Plugin);
      loader.register(au2025Plugin);
      const manifests = loader.list();
      expect(manifests).toHaveLength(2);
      const ids = manifests.map((m) => m.id).sort();
      expect(ids).toEqual(['au-2024', 'au-2025']);
    });
  });

  describe('au-2025 + au-2026 coexistence', () => {
    it('should register both plugins without conflict', () => {
      loader.register(au2025Plugin);
      loader.register(au2026Plugin);
      expect(loader.has('au-2025')).toBe(true);
      expect(loader.has('au-2026')).toBe(true);
    });

    it('should return au-2025 for date 2026-03-15 (within 2025-26 range)', () => {
      loader.register(au2025Plugin);
      loader.register(au2026Plugin);
      const plugin = loader.getEffective('AU', new Date('2026-03-15'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2025');
    });

    it('should return au-2026 for date 2026-08-15 (within 2026-27 range)', () => {
      loader.register(au2025Plugin);
      loader.register(au2026Plugin);
      const plugin = loader.getEffective('AU', new Date('2026-08-15'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2026');
    });

    it('should return au-2025 on boundary date 2026-06-30', () => {
      loader.register(au2025Plugin);
      loader.register(au2026Plugin);
      const plugin = loader.getEffective('AU', new Date('2026-06-30'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2025');
    });

    it('should return au-2026 on boundary date 2026-07-01', () => {
      loader.register(au2025Plugin);
      loader.register(au2026Plugin);
      const plugin = loader.getEffective('AU', new Date('2026-07-01'));
      expect(plugin).toBeDefined();
      expect(plugin?.manifest.id).toBe('au-2026');
    });

    it('should have no gap: 2026-06-30 returns au-2025, 2026-07-01 returns au-2026', () => {
      loader.register(au2025Plugin);
      loader.register(au2026Plugin);
      const lastDay = loader.getEffective('AU', new Date('2026-06-30'));
      const firstDay = loader.getEffective('AU', new Date('2026-07-01'));
      expect(lastDay).toBeDefined();
      expect(firstDay).toBeDefined();
      expect(lastDay?.manifest.id).toBe('au-2025');
      expect(firstDay?.manifest.id).toBe('au-2026');
    });
  });

  describe('getExpiryWarnings', () => {
    it('should return empty array when no plugins registered', () => {
      const warnings = loader.getExpiryWarnings(30, new Date('2025-06-01'));
      expect(warnings).toEqual([]);
    });

    it('should return warning for au-2024 plugin (expired 2025-06-30) with reference date 2025-06-01 and daysAhead=30', () => {
      loader.register(au2024Plugin);
      const warnings = loader.getExpiryWarnings(30, new Date('2025-06-01'));
      expect(warnings).toHaveLength(1);
      expect(warnings[0].pluginId).toBe('au-2024');
      expect(warnings[0].expiresOn).toBe('2025-06-30');
      expect(warnings[0].daysRemaining).toBeGreaterThan(0);
      expect(warnings[0].daysRemaining).toBeLessThanOrEqual(30);
    });

    it('should return no warning for au-2024 with reference date 2024-08-01 and daysAhead=30 (not yet expiring)', () => {
      loader.register(au2024Plugin);
      const warnings = loader.getExpiryWarnings(30, new Date('2024-08-01'));
      expect(warnings).toHaveLength(0);
    });

    it('should return warning with daysRemaining=0 for already-expired plugin', () => {
      loader.register(au2024Plugin);
      // Well past expiry of 2025-06-30
      const warnings = loader.getExpiryWarnings(30, new Date('2025-08-15'));
      expect(warnings).toHaveLength(1);
      expect(warnings[0].pluginId).toBe('au-2024');
      expect(warnings[0].daysRemaining).toBe(0);
    });

    it('should return warnings for both plugins when both are near expiry', () => {
      loader.register(au2024Plugin);
      loader.register(au2025Plugin);
      // Use a date far in the future so both plugins have expired
      const warnings = loader.getExpiryWarnings(9999, new Date('2026-07-01'));
      expect(warnings).toHaveLength(2);
      const ids = warnings.map((w) => w.pluginId).sort();
      expect(ids).toEqual(['au-2024', 'au-2025']);
    });
  });

  describe('new checksum verification', () => {
    it('should verify STSL tables checksum for au-2025', () => {
      const expectedHash = sha256(canonicalJson(au2025Plugin.stslCoefficientTables));
      expect(au2025Plugin.manifest.checksums.stslTables).toBe(expectedHash);
    });

    it('should verify Medicare Levy config checksum for au-2025', () => {
      const expectedHash = sha256(canonicalJson(au2025Plugin.medicareLevyConfig));
      expect(au2025Plugin.manifest.checksums.medicareLevyConfig).toBe(expectedHash);
    });

    it('should verify PAYGI config checksum for au-2025', () => {
      const expectedHash = sha256(canonicalJson(au2025Plugin.paygiConfig));
      expect(au2025Plugin.manifest.checksums.paygiConfig).toBe(expectedHash);
    });

    it('should reject au-2025 plugin with tampered STSL checksum', () => {
      const tamperedPlugin: Plugin = {
        ...au2025Plugin,
        manifest: {
          ...au2025Plugin.manifest,
          id: 'au-2025-tampered',
          checksums: {
            ...au2025Plugin.manifest.checksums,
            stslTables: 'tampered_checksum_value',
          },
        },
      };
      expect(() => loader.register(tamperedPlugin)).toThrow(PluginLoadError);
      expect(() => loader.register(tamperedPlugin)).toThrow('STSL tables checksum mismatch');
    });
  });
});
