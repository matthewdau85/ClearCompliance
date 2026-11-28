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
 * import { pluginLoader, au2024Plugin } from '@clearcompliance/plugins';
 *
 * // Register the AU 2024-25 plugin
 * pluginLoader.register(au2024Plugin);
 *
 * // Get plugin for a specific date
 * const plugin = pluginLoader.getEffective('AU', new Date('2024-08-15'));
 *
 * // Use plugin data
 * const gstRate = plugin.gstConfig.standardRate; // 0.10
 * const superRate = plugin.superConfig.guaranteeRate; // 0.115
 * ```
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
  HelpMarginalBand,
  WhmTaxBand,
  FbtConfig,
  GstConfig,
  GstReducedRate,
  SuperConfig,
  StatutoryDate,
  MedicareLevyConfig,
  MedicareSurchargeThreshold,
  PaygiConfig,
  PenaltyConfig,
} from './types.js';

// Plugin loader
export { PluginLoader, PluginLoadError, pluginLoader } from './loader.js';

// Plugins
export { au2021Plugin } from './au-2021/index.js';
export { au2022Plugin } from './au-2022/index.js';
export { au2023Plugin } from './au-2023/index.js';
export { au2024Plugin } from './au-2024/index.js';
export { au2025Plugin } from './au-2025/index.js';
export { au2026Plugin } from './au-2026/index.js';
