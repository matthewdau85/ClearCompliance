// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Australia 2025-26 Tax Year Plugin
 *
 * Thin shim. The year's numbers live as data in `../data/au-2025.ts`
 * and the plugin object is built by `buildPlugin()` in `../engine.js`.
 * This module keeps the old import path and named exports working
 * unchanged — see `docs/architecture/PLUGIN_SPECIFICATION.md`.
 */

import { buildPlugin } from '../engine.js';
import { au2025Data } from '../data/au-2025.js';
import type { CoefficientTable, PenaltyConfig } from '../types.js';

export const au2025Plugin = buildPlugin(au2025Data);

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
} = au2025Data;

// 2025-26-only extras. The `as` casts reflect that these are always
// present in this year's data (the type keeps them optional so a
// future year may omit them).
export const stslCoefficientsTft: CoefficientTable =
  au2025Data.stslCoefficientTables?.tft as CoefficientTable;
export const stslCoefficientsNoTft: CoefficientTable =
  au2025Data.stslCoefficientTables?.noTft as CoefficientTable;
export const penaltyConfig: PenaltyConfig = au2025Data.penaltyConfig as PenaltyConfig;

export const checksums = au2025Plugin.manifest.checksums;
