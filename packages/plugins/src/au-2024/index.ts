// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2024-25 Tax Year Plugin
 *
 * Thin shim. The year's numbers live as data in `../data/au-2024.ts`
 * and the plugin object is built by `buildPlugin()` in `../engine.js`.
 * This module keeps the old import path and named exports working
 * unchanged — see `docs/architecture/PLUGIN_SPECIFICATION.md`.
 */

import { buildPlugin } from '../engine.js';
import { au2024Data } from '../data/au-2024.js';

export const au2024Plugin = buildPlugin(au2024Data);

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
} = au2024Data;

export const checksums = au2024Plugin.manifest.checksums;
