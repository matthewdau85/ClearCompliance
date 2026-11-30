// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2023-24 Tax Year Plugin
 *
 * Thin shim. The year's numbers live as data in `../data/au-2023.ts`
 * and the plugin object is built by `buildPlugin()` in `../engine.js`.
 * This module keeps the old import path and named exports working
 * unchanged — see `docs/architecture/PLUGIN_SPECIFICATION.md`.
 */

import { buildPlugin } from '../engine.js';
import { au2023Data } from '../data/au-2023.js';

export const au2023Plugin = buildPlugin(au2023Data);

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
} = au2023Data;

export const checksums = au2023Plugin.manifest.checksums;
