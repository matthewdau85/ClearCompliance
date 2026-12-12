// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Brand colour system tests (gap: no brand colour, ~20 icon colours)
 *
 * WHY: tailwind.config.ts only had generic shadcn slate tokens and a
 * near-black primary, so the product had no brand colour and every page
 * invented its own accent. HelpPage alone used ~20 icon colours, which
 * meant colour carried no meaning — a red icon looked as urgent as a
 * decorative one, and a genuinely urgent red (overdue BAS) blended in.
 *
 * Pins: one brand teal (#0E7C6B) + ink (#14213D), status colours reserved
 * for status, primary/ring driven by the brand hue, and a single icon
 * colour on the Help page.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import config from '../../tailwind.config';

const webappRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const indexCss = readFileSync(path.join(webappRoot, 'src', 'index.css'), 'utf-8');
const helpPageSrc = readFileSync(
  path.join(webappRoot, 'src', 'pages', 'help', 'HelpPage.tsx'),
  'utf-8',
);

describe('brand colour system', () => {
  it('defines one brand teal and one ink in tailwind config', () => {
    const colors = (config.theme?.extend as { colors?: Record<string, unknown> })?.colors ?? {};
    const brand = colors.brand as Record<string, string>;
    const ink = colors.ink as Record<string, string>;
    expect(brand?.DEFAULT).toBe('#0E7C6B');
    expect(brand?.[500]).toBe('#0E7C6B');
    expect(ink?.DEFAULT).toBe('#14213D');
  });

  it('reserves status colours for status only (due / paid / error)', () => {
    const colors = (config.theme?.extend as { colors?: Record<string, unknown> })?.colors ?? {};
    const status = colors.status as Record<string, string>;
    expect(status?.due).toBe('#D97706');
    expect(status?.paid).toBe('#16A34A');
    expect(status?.error).toBe('#DC2626');
  });

  it('drives --primary and --ring from the brand teal hue in index.css', () => {
    // Light mode: #0E7C6B is hsl(173 79% 27%); dark mode: lighter teal.
    expect(indexCss).toMatch(/--primary:\s*173 79% 27%/);
    expect(indexCss).toMatch(/--ring:\s*173 79% 27%/);
    expect(indexCss).toMatch(/--primary:\s*172 55% 55%/);
    // The generic near-black shadcn primary must be gone.
    expect(indexCss).not.toContain('--primary: 222.2 47.4% 11.2%');
  });

  it('gives every Help section the same single icon colour', () => {
    // No per-section rainbow colours may remain in the section list.
    const rainbow = helpPageSrc.match(
      /color:\s*'text-(blue|indigo|green|orange|purple|red|rose|cyan|violet|amber|yellow|emerald|sky|lime|fuchsia|pink|stone|slate|gray|teal)-\d{3}'/g,
    );
    expect(rainbow ?? []).toEqual([]);
    expect(helpPageSrc).toContain("HELP_SECTION_ICON_CLASS = 'text-brand'");
  });
});
