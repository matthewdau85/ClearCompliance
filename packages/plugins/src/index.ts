// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * @clearcompliance/plugins
 *
 * Plugin system for versioned regulatory knowledge.
 *
 * Plugins provide:
 * - Tax tables (PAYGW brackets, rates)
 * - GST rules (rate, thresholds, exemptions)
 * - Super guarantee rates
 * - Statutory dates and deadlines
 *
 * Usage:
 * ```typescript
 * import { pluginLoader, registerAuYearPlugins } from '@clearcompliance/plugins';
 *
 * // Register every AU tax-year plugin from the data registry (one call)
 * registerAuYearPlugins();
 *
 * // Get plugin for a specific date
 * const plugin = pluginLoader.getEffective('AU', new Date('2024-08-15'));
 *
 * // Use plugin data
 * const gstRate = plugin.gstConfig.standardRate; // 0.10
 * const superRate = plugin.superConfig.guaranteeRate; // 0.115
 * ```
 *
 * Adding a tax year: add one data file under `data/` (`au-YYYY.ts`) and one
 * entry in `data/index.ts`. The engine (`engine.ts`) builds the plugin;
 * no new engine code is needed.
 *
 * @module @clearcompliance/plugins
 */

// Types
export type {
  TaxType,
  PayPeriod,
  Plugin,
  PluginManifest,
  CoefficientTable,
  TaxCoefficient,
  StslComponentRate,
  DebtRepaymentBracket,
  FbtConfig,
  GstConfig,
  GstReducedRate,
  SuperConfig,
  StatutoryDate,
  MedicareLevyConfig,
  MedicareSurchargeThreshold,
  PaygiConfig,
  PenaltyConfig,
  YearPluginData,
} from './types.js';

// Plugin engine — one engine builds every year plugin from data
export {
  buildPlugin,
  buildAuYearPlugins,
  computePluginChecksums,
} from './engine.js';

// Per-year data (data only — no logic). Add a year by adding one file here.
export { AU_YEAR_DATA } from './data/index.js';

// Plugin loader
export { PluginLoader, PluginLoadError, pluginLoader, registerAuYearPlugins } from './loader.js';

// Plugins
export { au2021Plugin } from './au-2021/index.js';
export { au2022Plugin } from './au-2022/index.js';
export { au2023Plugin } from './au-2023/index.js';
export { au2024Plugin } from './au-2024/index.js';
export { au2025Plugin } from './au-2025/index.js';
