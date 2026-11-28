// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2021-22 Tax Year Plugin
 *
 * Thin shim. The year's numbers live as data in `../data/au-2021.ts`
 * and the plugin object is built by `buildPlugin()` in `../engine.js`.
 * This module keeps the old import path and named exports working
 * unchanged — see `docs/architecture/PLUGIN_SPECIFICATION.md`.
 */

import { buildPlugin } from '../engine.js';
import { au2021Data } from '../data/au-2021.js';

export const au2021Plugin = buildPlugin(au2021Data);

// Re-export the year's data objects (the same references the plugin carries).
export const {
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
  statutoryDates,
  helpRepaymentBrackets,
} = au2021Data;

export const checksums = au2021Plugin.manifest.checksums;
