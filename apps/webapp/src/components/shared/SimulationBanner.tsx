// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Simulation Trial Banner & Badge
 *
 * The app-wide, persistent, accessible banner that makes the legal fence
 * unmistakable: during the trial the app runs in SIMULATION_MODE — no real
 * money is moved and nothing is lodged with the ATO. Both a user-trust and a
 * legal-fence requirement.
 *
 * `SimulatedBadge` is the inline counterpart used to label any individual
 * surface that implies real money movement (sweeps, funding, lodgment, PayTo).
 *
 * Persistent and non-dismissable by design — unlike the demo banner, the
 * simulation notice is a legal fence and must remain visible.
 *
 * @module @clearcompliance/webapp
 */

import { FlaskConical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SIMULATION_MODE, SIMULATED_ACTION_LABEL } from '@/lib/trialConfig';

/**
 * App-wide simulation banner. Renders only when SIMULATION_MODE is ON (default).
 * Placed once in the Layout so it sits above all routed content.
 */
export function SimulationBanner() {
  if (!SIMULATION_MODE) {
    return null;
  }

  return (
    <div
      role="status"
      className="bg-indigo-600 text-white px-4 py-2 text-sm font-medium flex items-center justify-center gap-2 text-center"
    >
      <FlaskConical className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      <span>
        <strong>Simulation trial</strong> — no real money is moved and nothing is lodged with the
        ATO.
      </span>
    </div>
  );
}

/**
 * Inline badge for labelling a simulated money/lodgment action (sweep, fund,
 * lodge, PayTo). Renders only when SIMULATION_MODE is ON.
 */
export function SimulatedBadge({ className, label }: { className?: string; label?: string }) {
  if (!SIMULATION_MODE) {
    return null;
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300 px-2 py-0.5 text-xs font-medium',
        className,
      )}
    >
      <FlaskConical className="h-3 w-3" aria-hidden="true" />
      {label ?? SIMULATED_ACTION_LABEL}
    </span>
  );
}
