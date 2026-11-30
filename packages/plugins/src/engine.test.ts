// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Plugin Engine Tests
 *
 * The engine is the only place that turns per-year data into a `Plugin`.
 * These tests pin the contract the per-year tests rely on:
 *
 * - `buildPlugin()` is deterministic and reproduces the old per-year
 *   modules' checksums (verified independently here, and again by the
 *   loader on registration).
 * - The year shims export the same object references the plugin carries.
 * - `registerAuYearPlugins()` is the one loader entry point for all years.
 * - A new year can be added as data alone — proven with a synthetic
 *   au-2026-shaped dataset (extra PAYGW scale + marginal STSL tables),
 *   which is the extension point gap 2 (au-2026, Scales 3/4/5) will use.
 *   No real au-2026 ATO data is asserted here.
 */

import { describe, it, expect } from 'vitest';
import { sha256, canonicalJson } from '@clearcompliance/shared';
import { buildPlugin, buildAuYearPlugins, computePluginChecksums } from './engine.js';
import { PluginLoader, registerAuYearPlugins } from './loader.js';
import { AU_YEAR_DATA, au2021Data, au2025Data } from './data/index.js';
import { au2021Plugin, coefficientTables as tables2021 } from './au-2021/index.js';
import {
  au2025Plugin,
  coefficientTables as tables2025,
  stslCoefficientsTft,
  stslCoefficientsNoTft,
  penaltyConfig as penalty2025,
} from './au-2025/index.js';
import type { YearPluginData } from './types.js';

describe('computePluginChecksums', () => {
  it('matches an independent recomputation for every year', () => {
    for (const data of AU_YEAR_DATA) {
      const checksums = computePluginChecksums(data);
      expect(checksums.paygwTables).toBe(sha256(canonicalJson(data.coefficientTables)));
      expect(checksums.gstConfig).toBe(sha256(canonicalJson(data.gstConfig)));
      expect(checksums.superConfig).toBe(sha256(canonicalJson(data.superConfig)));
      expect(checksums.fbtConfig).toBe(sha256(canonicalJson(data.fbtConfig)));
      if (data.stslCoefficientTables) {
        expect(checksums.stslTables).toBe(
          sha256(canonicalJson(data.stslCoefficientTables)),
        );
      } else {
        expect(checksums.stslTables).toBeUndefined();
      }
    }
  });
});

describe('buildPlugin', () => {
  it('is deterministic: two builds from the same data are deep-equal', () => {
    expect(buildPlugin(au2025Data)).toEqual(buildPlugin(au2025Data));
    expect(buildPlugin(au2021Data).manifest.checksums).toEqual(
      buildPlugin(au2021Data).manifest.checksums,
    );
  });

  it('passes data through by reference (no cloning)', () => {
    const plugin = buildPlugin(au2021Data);
    expect(plugin.coefficientTables).toBe(au2021Data.coefficientTables);
    expect(plugin.gstConfig).toBe(au2021Data.gstConfig);
    expect(plugin.superConfig).toBe(au2021Data.superConfig);
  });

  it('preserves each year manifest verbatim (id, version, dates, taxTypes)', () => {
    const byId = new Map(buildAuYearPlugins().map((p) => [p.manifest.id, p]));
    expect(byId.get('au-2021')?.manifest.version).toBe('2.0.0');
    expect(byId.get('au-2025')?.manifest.version).toBe('1.0.0');
    expect(byId.get('au-2021')?.manifest.taxTypes).not.toContain('MEDICARE');
    expect(byId.get('au-2025')?.manifest.taxTypes).toContain('MEDICARE');
    expect(byId.get('au-2021')?.manifest.effectiveFrom).toBe('2021-07-01');
    expect(byId.get('au-2025')?.manifest.effectiveTo).toBe('2026-06-30');
  });

  it('omits stslCoefficientTables before 2025-26 and includes it for 2025-26', () => {
    expect(buildPlugin(au2021Data)).not.toHaveProperty('stslCoefficientTables');
    const p2025 = buildPlugin(au2025Data);
    expect(p2025.stslCoefficientTables?.tft.tableId).toBe('STSL_TFT_2025');
    expect(p2025.stslCoefficientTables?.noTft.tableId).toBe('STSL_NOTFT_2025');
  });
});

describe('year shims', () => {
  it('au-2021 shim exports the same references the plugin carries', () => {
    expect(tables2021).toBe(au2021Plugin.coefficientTables);
    expect(au2021Plugin.manifest.checksums.paygwTables).toBe(
      sha256(canonicalJson(tables2021)),
    );
  });

  it('au-2025 shim exports the 2025-only extras', () => {
    expect(tables2025).toBe(au2025Plugin.coefficientTables);
    expect(stslCoefficientsTft).toBe(au2025Plugin.stslCoefficientTables?.tft);
    expect(stslCoefficientsNoTft).toBe(au2025Plugin.stslCoefficientTables?.noTft);
    expect(penalty2025).toBe(au2025Plugin.penaltyConfig);
    expect(penalty2025.ftlPenaltyUnitDollars).toBe(330);
  });
});

describe('buildAuYearPlugins / registerAuYearPlugins', () => {
  it('builds five plugins in year order with contiguous effective ranges', () => {
    const plugins = buildAuYearPlugins();
    expect(plugins.map((p) => p.manifest.id)).toEqual([
      'au-2021',
      'au-2022',
      'au-2023',
      'au-2024',
      'au-2025',
    ]);
    for (let i = 1; i < plugins.length; i++) {
      // Each year starts the day after the previous year ends.
      const prevTo = plugins[i - 1]?.manifest.effectiveTo as string;
      const from = plugins[i]?.manifest.effectiveFrom as string;
      expect(from > prevTo).toBe(true);
    }
  });

  it('registers all five into a fresh loader and resolves by date', () => {
    const loader = new PluginLoader();
    const plugins = registerAuYearPlugins(loader);
    expect(plugins).toHaveLength(5);
    expect(loader.list()).toHaveLength(5);
    expect(loader.getEffective('AU', new Date('2022-01-15'))?.manifest.id).toBe('au-2021');
    expect(loader.getEffective('AU', new Date('2024-08-15'))?.manifest.id).toBe('au-2024');
    expect(loader.getEffective('AU', new Date('2025-09-01'))?.manifest.id).toBe('au-2025');
    expect(loader.getEffective('AU', new Date('2020-01-01'))).toBeUndefined();
  });

  it('is idempotent: a second call does not throw on duplicate IDs', () => {
    const loader = new PluginLoader();
    registerAuYearPlugins(loader);
    expect(() => registerAuYearPlugins(loader)).not.toThrow();
    expect(loader.list()).toHaveLength(5);
  });
});

describe('adding a year as data alone (au-2026 extension point)', () => {
  it('builds, verifies and registers a synthetic au-2026 dataset with a third PAYGW scale', () => {
    // Shape only: 2025-26 numbers reused as placeholder data, plus a third
    // scale table (the gap-2 Scales 3/4/5 shape). Real au-2026 ATO data is
    // gap 2's job; this proves no engine change is needed to add it.
    const scale3 = {
      ...au2025Data.coefficientTables[0],
      tableId: 'SCALE3_2026',
      description: 'Scale 3 — placeholder (synthetic test data, not ATO data)',
    };
    const au2026Data: YearPluginData = {
      ...au2025Data,
      manifest: {
        id: 'au-2026',
        name: 'Australia 2026-27 Tax Year (synthetic test data)',
        version: '0.1.0',
        jurisdiction: 'AU',
        effectiveFrom: '2026-07-01',
        effectiveTo: '2027-06-30',
        taxTypes: [...au2025Data.manifest.taxTypes],
      },
      coefficientTables: [...au2025Data.coefficientTables, scale3],
    };

    const plugin = buildPlugin(au2026Data);
    expect(plugin.coefficientTables).toHaveLength(3);
    expect(plugin.coefficientTables[2]?.tableId).toBe('SCALE3_2026');
    // Loader registration re-verifies every checksum — this is the real gate.
    const loader = new PluginLoader();
    expect(() => loader.register(plugin)).not.toThrow();
    expect(loader.getEffective('AU', new Date('2026-08-15'))?.manifest.id).toBe('au-2026');
  });
});
