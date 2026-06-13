// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trial configuration — the client-side reflection of the server legal fence.
 *
 * The trial runs behind a server-enforced `SIMULATION_MODE` flag (the technical
 * embodiment of the legal fence — no real money moves, nothing is lodged with
 * the ATO) and an `AI_ENABLED` flag (the AI surface is OFF for the trial). The
 * server is the source of truth and enforces both at the service layer; these
 * client flags exist only so the UI can *reflect* the fence — labelling every
 * money/lodgment action as simulated and degrading the AI surface gracefully.
 *
 * FAIL-CLOSED, mirroring `packages/shared/src/config/simulationMode.ts`:
 *   - SIMULATION_MODE defaults to ON. It only turns OFF when
 *     `VITE_SIMULATION_MODE` is explicitly a falsey value ('false' / '0' / 'no').
 *   - AI_ENABLED defaults to OFF. It only turns ON when `VITE_AI_ENABLED` is
 *     explicitly a truthy value ('true' / '1' / 'yes').
 *
 * @module @clearcompliance/webapp
 */

const TRUE_VALUES = new Set(['true', '1', 'yes']);
const FALSE_VALUES = new Set(['false', '0', 'no']);

function readEnv(key: string): string | undefined {
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    return (import.meta.env as Record<string, string | undefined>)[key];
  }
  return undefined;
}

/** Whether the simulated-money / no-live-lodgment fence is ON (default ON). */
export const SIMULATION_MODE: boolean = (() => {
  const raw = readEnv('VITE_SIMULATION_MODE');
  if (raw === undefined) return true; // fail-closed
  const lower = raw.toLowerCase().trim();
  if (FALSE_VALUES.has(lower)) return false;
  return true; // truthy or unparseable -> fail-closed
})();

/** Whether the AI assistant surface is enabled (default OFF for the trial). */
export const AI_ENABLED: boolean = (() => {
  const raw = readEnv('VITE_AI_ENABLED');
  if (raw === undefined) return false; // default OFF
  return TRUE_VALUES.has(raw.toLowerCase().trim());
})();

/** Canonical app-wide simulation banner copy (legal fence + user trust). */
export const SIMULATION_BANNER_TEXT =
  'Simulation trial — no real money is moved and nothing is lodged with the ATO.';

/** Short inline label for individual simulated money/lodgment actions. */
export const SIMULATED_ACTION_LABEL = 'Simulated';

/** One-line note appended to simulated money-action confirmations. */
export const SIMULATED_ACTION_NOTE =
  'This is a simulated action — no real money will move and nothing will be lodged with the ATO.';
