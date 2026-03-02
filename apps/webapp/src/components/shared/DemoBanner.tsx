// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo Mode Banner
 *
 * Displays a warning banner when the app is running in demo/prototype mode.
 * Controlled by VITE_DEMO_MODE environment variable.
 *
 * @module @clearcompliance/webapp
 */

import { AlertTriangle, X } from 'lucide-react';
import { useState } from 'react';

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

export function DemoBanner() {
  const [dismissed, setDismissed] = useState(false);

  if (!DEMO_MODE || dismissed) {
    return null;
  }

  return (
    <div className="bg-amber-500 text-amber-950 px-4 py-2 text-sm font-medium flex items-center justify-center gap-2 relative">
      <AlertTriangle className="h-4 w-4 flex-shrink-0" />
      <span>
        <strong>Demo Mode</strong> — This is a prototype for demonstration purposes only. Do not use
        with real financial data.
      </span>
      <button
        onClick={() => setDismissed(true)}
        className="absolute right-4 p-1 hover:bg-amber-600 rounded"
        aria-label="Dismiss demo banner"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

/**
 * Demo watermark overlay for screenshots/recordings
 */
export function DemoWatermark() {
  if (!DEMO_MODE) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 bg-amber-500/20 text-amber-600 px-3 py-1 rounded-full text-xs font-medium pointer-events-none select-none z-50">
      DEMO
    </div>
  );
}

/**
 * Check if demo mode is enabled
 */
export function isDemoMode(): boolean {
  return DEMO_MODE;
}
