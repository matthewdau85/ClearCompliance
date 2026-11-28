// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Brand logo lockup — inline SVG, Direction A (shield + tick, ledger columns)
 *
 * WHY: the Navbar rendered ClearCompliance.png at three different heights
 * (h-8 / h-10 / h-24) inside a navbar that was itself h-28 on desktop,
 * on a hardcoded bg-white bar — so the logo was a different size on every
 * breakpoint, the bar stayed white in dark mode, and the raster PNG went
 * soft on high-DPI screens. A PNG also can't adapt to dark mode.
 *
 * This lockup is one SVG at one height per breakpoint: 28px on mobile,
 * 32px on desktop (h-7 / sm:h-8). The mark is the brand teal shield with
 * a tick (verified) over two ledger lines; in dark mode the shield lightens
 * to brand-300 so it stays legible. The wordmark is real text in the app
 * font, so it follows the theme instead of being baked into pixels.
 *
 * @module @clearcompliance/webapp
 */

import { cn } from '@/lib/utils';

interface BrandLogoProps {
  className?: string;
  /** Show the "ClearCompliance" wordmark next to the mark. Defaults to true. */
  withWordmark?: boolean;
}

export function BrandLogo({ className, withWordmark = true }: BrandLogoProps) {
  return (
    <span
      className={cn('inline-flex items-center gap-2', className)}
      role="img"
      aria-label="ClearCompliance"
    >
      <svg
        viewBox="0 0 32 32"
        className="h-7 w-7 shrink-0 text-brand dark:text-brand-300 sm:h-8 sm:w-8"
        aria-hidden="true"
        focusable="false"
      >
        {/* Shield */}
        <path
          d="M16 1.5 28.5 6v9.2c0 7.6-5.4 13.2-12.5 15.3C8.9 28.4 3.5 22.8 3.5 15.2V6Z"
          fill="currentColor"
        />
        {/* Tick — the BAS is verified */}
        <path
          d="M10.5 15.8 14.3 19.6 22 11.5"
          fill="none"
          stroke="#fff"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Ledger columns */}
        <path
          d="M11 23.5h10M13.5 26.2h5"
          fill="none"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.75"
        />
      </svg>
      {withWordmark && (
        <span className="text-base font-bold tracking-tight text-foreground">
          ClearCompliance
        </span>
      )}
    </span>
  );
}
