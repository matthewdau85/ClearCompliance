// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Plugin Engine — one engine for every AU tax-year plugin.
 *
 * Before this file, each `au-YYYY/index.ts` was a ~500-line near-copy of the
 * others: the same checksum builder, the same plugin-object assembly, and the
 * same config shapes, differing only in the numbers. The numbers now live as
 * data in `data/au-YYYY.ts` (`YearPluginData`); this file is the only place
 * that turns that data into a `Plugin`.
 *
 * Behaviour is pinned by the per-year tests (`au-YYYY/index.test.ts`) and the
 * conformance tests, which are unchanged: `buildPlugin()` reproduces the old
 * per-year modules exactly, including the checksum set each year computed
 * (nine base checksums, plus `stslTables` only when the year carries
 * `stslCoefficientTables`, i.e. 2025-26+). It passes the data objects through
 * by reference — it never clones — so the named exports of the per-year
 * shims are the same objects the plugin carries.
 *
 * Adding a year (including au-2026, gap 2): add one data file plus one entry
 * in `data/index.ts`. No engine change is needed. Extra PAYGW scales (e.g.
 * Scales 3/4/5) are just extra entries in `coefficientTables`; the marginal
 * STSL format is already supported via `stslCoefficientTables`.
 *
 * @module @clearcompliance/plugins
 */

import { sha256, canonicalJson } from '@clearcompliance/shared';
import type { Plugin, PluginManifest, YearPluginData } from './types.js';
import { AU_YEAR_DATA } from './data/index.js';

/**
 * Compute the manifest checksums for one year's data.
 *
 * Mirrors what the old per-year modules computed: SHA-256 of the canonical
 * JSON of each config. `stslTables` is included only when the year has
 * marginal STSL coefficient tables (2025-26 onwards).
 */
export function computePluginChecksums(data: YearPluginData): PluginManifest['checksums'] {
  const checksums: PluginManifest['checksums'] = {
    paygwTables: sha256(canonicalJson(data.coefficientTables)),
    gstConfig: sha256(canonicalJson(data.gstConfig)),
    superConfig: sha256(canonicalJson(data.superConfig)),
    ...(data.fbtConfig ? { fbtConfig: sha256(canonicalJson(data.fbtConfig)) } : {}),
    ...(data.stslCoefficientTables
      ? { stslTables: sha256(canonicalJson(data.stslCoefficientTables)) }
      : {}),
    ...(data.medicareLevyConfig
      ? { medicareLevyConfig: sha256(canonicalJson(data.medicareLevyConfig)) }
      : {}),
    ...(data.paygiConfig ? { paygiConfig: sha256(canonicalJson(data.paygiConfig)) } : {}),
    ...(data.ftcConfig ? { ftcConfig: sha256(canonicalJson(data.ftcConfig)) } : {}),
    ...(data.wetConfig ? { wetConfig: sha256(canonicalJson(data.wetConfig)) } : {}),
    ...(data.lctConfig ? { lctConfig: sha256(canonicalJson(data.lctConfig)) } : {}),
  };
  return checksums;
}

/**
 * Build a `Plugin` from one year's data.
 *
 * The returned plugin references the data objects directly (no cloning), so
 * `plugin.coefficientTables === data.coefficientTables` and the manifest
 * checksums verify against the same bytes the loader checks.
 */
export function buildPlugin(data: YearPluginData): Plugin {
  const plugin: Plugin = {
    manifest: {
      ...data.manifest,
      checksums: computePluginChecksums(data),
    },
    coefficientTables: data.coefficientTables,
    stslRatesTft: data.stslRatesTft,
    stslRatesNoTft: data.stslRatesNoTft,
    gstConfig: data.gstConfig,
    superConfig: data.superConfig,
    ...(data.fbtConfig ? { fbtConfig: data.fbtConfig } : {}),
    statutoryDates: data.statutoryDates,
    ...(data.helpRepaymentBrackets
      ? { helpRepaymentBrackets: data.helpRepaymentBrackets }
      : {}),
    ...(data.stslCoefficientTables
      ? { stslCoefficientTables: data.stslCoefficientTables }
      : {}),
    ...(data.medicareLevyConfig ? { medicareLevyConfig: data.medicareLevyConfig } : {}),
    ...(data.paygiConfig ? { paygiConfig: data.paygiConfig } : {}),
    ...(data.penaltyConfig ? { penaltyConfig: data.penaltyConfig } : {}),
    ...(data.ftcConfig ? { ftcConfig: data.ftcConfig } : {}),
    ...(data.wetConfig ? { wetConfig: data.wetConfig } : {}),
    ...(data.lctConfig ? { lctConfig: data.lctConfig } : {}),
  };
  return plugin;
}

/**
 * Build every AU tax-year plugin from the data registry, in year order.
 *
 * This is the single place the year list lives. Adding a year to
 * `data/index.ts` makes it appear here (and in `registerAuYearPlugins`)
 * with no other change.
 */
export function buildAuYearPlugins(): Plugin[] {
  return AU_YEAR_DATA.map((data) => buildPlugin(data));
}
