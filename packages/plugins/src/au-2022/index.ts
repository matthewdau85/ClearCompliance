// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2022-23 Tax Year Plugin
 *
 * Thin shim. The year's numbers live as data in `../data/au-2022.ts`
 * and the plugin object is built by `buildPlugin()` in `../engine.js`.
 * This module keeps the old import path and named exports working
 * unchanged — see `docs/architecture/PLUGIN_SPECIFICATION.md`.
 */

import { buildPlugin } from '../engine.js';
import { au2022Data } from '../data/au-2022.js';

export const au2022Plugin = buildPlugin(au2022Data);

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
} = au2022Data;

export const checksums = au2022Plugin.manifest.checksums;
