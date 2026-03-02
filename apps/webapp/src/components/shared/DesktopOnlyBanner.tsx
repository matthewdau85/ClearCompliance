// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Desktop-Only Banner
 *
 * Shown on mobile (< lg breakpoint) for pages that work best on desktop.
 * Now includes a "View Anyway" dismiss option for power users and dark mode support.
 */

import { useState } from 'react';
import { Monitor } from 'lucide-react';

interface DesktopOnlyBannerProps {
  feature?: string;
  /** If provided, children render when user dismisses the banner */
  children?: React.ReactNode;
}

export function DesktopOnlyBanner({ feature = 'This feature', children }: DesktopOnlyBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return <>{children}</>;
  }

  return (
    <div className="lg:hidden mb-4 p-4 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg text-center">
      <Monitor
        className="h-8 w-8 mx-auto text-blue-500 dark:text-blue-400 mb-2"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
        {feature} works best on a larger screen.
      </p>
      <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
        For full functionality, use ClearCompliance on a tablet or desktop.
      </p>
      <button
        onClick={() => setDismissed(true)}
        className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200 underline underline-offset-2 transition-colors"
      >
        View anyway
      </button>
    </div>
  );
}
