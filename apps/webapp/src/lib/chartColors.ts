// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Colour-Blind Safe Chart Palette
 *
 * Based on the Wong (2011) palette, distinguishable by deuteranopia,
 * protanopia, and tritanopia. Each colour has been verified against
 * all three common forms of colour vision deficiency.
 *
 * @see https://www.nature.com/articles/nmeth.1618
 */

export const CB_PALETTE = {
  blue: '#0072B2',
  orange: '#E69F00',
  green: '#009E73',
  yellow: '#F0E442',
  skyBlue: '#56B4E9',
  red: '#D55E00',
  pink: '#CC79A7',
  grey: '#999999',
} as const;

/** Ordered array for indexed chart series. */
export const CB_SERIES = [
  CB_PALETTE.blue,
  CB_PALETTE.orange,
  CB_PALETTE.green,
  CB_PALETTE.skyBlue,
  CB_PALETTE.red,
  CB_PALETTE.pink,
  CB_PALETTE.yellow,
  CB_PALETTE.grey,
] as const;

/**
 * Semantic colour mapping for the platform's common chart categories.
 * Replaces the hardcoded COLORS objects across pages.
 *
 * Charts keep the colour-blind-safe Wong palette for multi-series data:
 * in a chart, distinct hues ARE the information (one hue per series), so
 * restricting charts to one brand colour would make series unreadable.
 * Single-series charts should use `brand` below. UI icons, by contrast,
 * use neutral + brand only — see tailwind.config.ts.
 */
export const CHART_COLORS = {
  /** Brand teal — the default for single-series charts. */
  brand: '#0E7C6B',
  ink: '#14213D',
  // Status colours
  blue: CB_PALETTE.blue,
  green: CB_PALETTE.green,
  amber: CB_PALETTE.orange,
  red: CB_PALETTE.red,
  purple: CB_PALETTE.pink,
  cyan: CB_PALETTE.skyBlue,
  indigo: '#6366f1', // Keep indigo for AI (not in chart data, UI only)
  rose: CB_PALETTE.red,
  slate: CB_PALETTE.grey,
} as const;
