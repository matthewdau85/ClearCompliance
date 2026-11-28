// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Viewport regression test (gap: user-scalable=no)
 *
 * WHY: index.html set `maximum-scale=1.0, user-scalable=no`, which blocks
 * pinch-zoom on mobile — a WCAG 2.1 failure under SC 1.4.4 Resize text.
 * A BAS agent on a phone who zooms to read a figure was locked out, with
 * no in-app alternative. The viewport must allow scaling; nothing in the
 * app depends on zoom being disabled (layout is responsive, not fixed).
 *
 * This test reads the served index.html and pins the zoomable viewport.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const indexHtml = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.html'),
  'utf-8',
);

function viewportContent(html: string): string {
  const match = html.match(/<meta\s+name="viewport"\s+content="([^"]*)"/);
  expect(match, 'index.html must contain a viewport meta tag').not.toBeNull();
  return match![1];
}

describe('viewport (WCAG 2.1 SC 1.4.4)', () => {
  it('does not disable pinch-zoom', () => {
    const content = viewportContent(indexHtml);
    expect(content).not.toContain('user-scalable=no');
    expect(content).not.toContain('maximum-scale');
  });

  it('keeps a responsive viewport (device width, initial scale 1)', () => {
    const content = viewportContent(indexHtml);
    expect(content).toContain('width=device-width');
    expect(content).toContain('initial-scale=1.0');
  });
});
