// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Simulation Mode — the technical embodiment of the legal fence.
 *
 * SIMULATION_MODE hard-blocks, at the SERVICE layer, every real-world,
 * irreversible, money-moving or live-lodgment action that would otherwise
 * require a licence the product does not yet hold (AFSL / non-cash payment
 * facility, AUSTRAC remittance, ATO DSP production lodgment).
 *
 * The flag is read directly from the environment here (mirroring the
 * `booleanFromString` parsing used by the config schema) so that any service
 * — many of which read `process.env` directly rather than receiving the
 * validated config object — can enforce the fence without plumbing config
 * through every constructor.
 *
 * FAIL-CLOSED: the default is ON. A missing, blank or unparseable
 * SIMULATION_MODE value is treated as simulation (safe). The fence only opens
 * when SIMULATION_MODE is *explicitly* set to a falsey value
 * ('false' / '0' / 'no').
 */

const TRUE_VALUES = new Set(['true', '1', 'yes']);
const FALSE_VALUES = new Set(['false', '0', 'no']);

/**
 * Whether the server is running with the simulated-money / no-live-lodgment
 * fence ON. Defaults to true (fail-closed) unless explicitly disabled.
 */
export function isSimulationMode(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.SIMULATION_MODE;
  if (raw === undefined) return true; // fail-closed
  const lower = raw.toLowerCase().trim();
  if (FALSE_VALUES.has(lower)) return false;
  if (TRUE_VALUES.has(lower)) return true;
  return true; // unparseable -> fail-closed
}

/**
 * Whether the AI assistant surface is enabled. Defaults to false (OFF) for the
 * trial unless explicitly enabled with 'true' / '1' / 'yes'.
 */
export function isAiEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.AI_ENABLED;
  if (raw === undefined) return false; // default OFF for the trial
  const lower = raw.toLowerCase().trim();
  return TRUE_VALUES.has(lower);
}

/**
 * The category of real-world action the fence blocks. Used in the simulated
 * result and audit/log records so the evidence trail clearly shows what would
 * have happened in production.
 */
export type SimulatedActionType =
  | 'OUTBOUND_PAYMENT'
  | 'PAYTO_AGREEMENT'
  | 'PAYTO_PAYMENT'
  | 'AUTO_SWEEP_TRANSFER'
  | 'ALLOCATION_TRANSFER'
  | 'SBR_LODGMENT';

/**
 * A structured, honest result returned in place of a real action when
 * SIMULATION_MODE is ON. Consumers should surface `simulated: true` to the
 * user and never treat it as a settled/lodged real-world outcome.
 */
export interface SimulatedActionResult {
  simulated: true;
  action: SimulatedActionType;
  message: string;
  /** ISO timestamp the simulated action was recorded. */
  at: string;
  /** Optional structured context (amounts, ids) for logs/evidence. */
  details?: Record<string, unknown>;
}

/**
 * Build a standard simulated-action result.
 */
export function simulatedResult(
  action: SimulatedActionType,
  message: string,
  details?: Record<string, unknown>,
): SimulatedActionResult {
  return {
    simulated: true,
    action,
    message,
    at: new Date().toISOString(),
    details,
  };
}
