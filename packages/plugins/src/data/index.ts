// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AU tax-year plugin data registry.
 *
 * One entry per tax year. Each entry is pure data — no logic, no checksums
 * (those are computed by `buildPlugin()` in `../engine.js`). To add a year
 * (e.g. au-2026): add `data/au-YYYY.ts` and one line here.
 */

import type { YearPluginData } from '../types.js';
import { au2021Data } from './au-2021.js';
import { au2022Data } from './au-2022.js';
import { au2023Data } from './au-2023.js';
import { au2024Data } from './au-2024.js';
import { au2025Data } from './au-2025.js';

export { au2021Data } from './au-2021.js';
export { au2022Data } from './au-2022.js';
export { au2023Data } from './au-2023.js';
export { au2024Data } from './au-2024.js';
export { au2025Data } from './au-2025.js';

/** Every AU tax-year dataset, in year order. */
export const AU_YEAR_DATA: YearPluginData[] = [
  au2021Data,
  au2022Data,
  au2023Data,
  au2024Data,
  au2025Data,
];
