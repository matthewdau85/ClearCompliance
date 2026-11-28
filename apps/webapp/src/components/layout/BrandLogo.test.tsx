// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BrandLogo tests (gap: PNG logo at three heights, h-28 navbar, white bar)
 *
 * Pins the SVG lockup: one inline SVG (no raster img), a single height
 * per breakpoint (28px mobile / 32px desktop), a dark-mode variant, and
 * no remaining ClearCompliance.png usage in the Navbar or the wizard.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { BrandLogo } from './BrandLogo';

const webappSrc = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
);

describe('BrandLogo', () => {
  it('renders one inline SVG lockup with the wordmark', () => {
    const { container } = render(<BrandLogo />);
    expect(container.querySelector('img')).toBeNull();
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(screen.getByRole('img', { name: 'ClearCompliance' })).toBeTruthy();
    expect(screen.getByText('ClearCompliance')).toBeTruthy();
  });

  it('uses a single height per breakpoint: 28px mobile / 32px desktop', () => {
    const { container } = render(<BrandLogo />);
    const svg = container.querySelector('svg')!;
    // h-7 = 28px, sm:h-8 = 32px. Exactly one height class per breakpoint —
    // never the old h-8 / h-10 / h-24 spread.
    expect(svg.getAttribute('class')).toContain('h-7');
    expect(svg.getAttribute('class')).toContain('sm:h-8');
    expect(svg.getAttribute('class')).not.toMatch(/h-10|h-24|h-40/);
  });

  it('has a dark-mode variant for the mark', () => {
    const { container } = render(<BrandLogo />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('class')).toContain('dark:text-brand-300');
  });

  it('can render the mark without the wordmark', () => {
    const { container } = render(<BrandLogo withWordmark={false} />);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('ClearCompliance')).toBeNull();
  });

  it('leaves no ClearCompliance.png logo usage in Navbar or StartupWizard', () => {
    for (const file of [
      'components/layout/Navbar.tsx',
      'pages/wizard/StartupWizard.tsx',
    ]) {
      const src = readFileSync(path.join(webappSrc, file), 'utf-8');
      expect(src).not.toContain('ClearCompliance.png');
    }
    const navbar = readFileSync(
      path.join(webappSrc, 'components/layout/Navbar.tsx'),
      'utf-8',
    );
    expect(navbar).not.toContain('lg:h-28');
    expect(navbar).not.toContain('bg-white');
    expect(navbar).toContain('<BrandLogo />');
  });

  it('matches the brand teal PWA theme-color', () => {
    const indexHtml = readFileSync(path.join(webappSrc, '..', 'index.html'), 'utf-8');
    expect(indexHtml).toContain('content="#0E7C6B"');
    expect(indexHtml).not.toContain('#1c1e2d');
    const viteConfig = readFileSync(path.join(webappSrc, '..', 'vite.config.ts'), 'utf-8');
    expect(viteConfig).toContain("theme_color: '#0E7C6B'");
  });
});
