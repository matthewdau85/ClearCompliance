// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Licence gates — AFSL / AML / DSP, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * Three different licences fence three different live actions, and
 * confusing them is how a product breaks the law politely:
 * - Moving client money / operating a non-cash payment facility
 *   (outbound payments, PayTo, auto-sweeps) needs an AFSL or an
 *   authorised arrangement — which ClearCompliance does not hold.
 * - Moving money as a remitter needs an AUSTRAC AML/CTF program.
 * - Lodging to the ATO in production needs ATO DSP onboarding
 *   (M2M credential, EVTE, PVT, whitelisting).
 *
 * The existing simulation fence (config/simulationMode.ts) already
 * blocks these actions while SIMULATION_MODE is on. This module is
 * the other side of the same fence: what must be true for the fence
 * to EVER open. In simulation, live actions run as simulated results
 * (clearly marked, never settled). Outside simulation, each action
 * needs its licence flag — and the flags default to false. No flag
 * can be set by this module; setting one is an operator decision,
 * evidenced outside the code (the licence itself).
 *
 * Nothing here grants a licence, claims one, or checks one with a
 * regulator. It records the claim and enforces the gate.
 */

/** Live actions the licence fence guards. */
export type LicensedAction = 'OUTBOUND_PAYMENT' | 'PAYTO_AGREEMENT' | 'PAYTO_PAYMENT' | 'AUTO_SWEEP' | 'SBR_LODGMENT';

export interface LicenceFlags {
  /** AFSL held, or an authorised AFSL arrangement in place. */
  afslHeld: boolean;
  /** AUSTRAC AML/CTF program in place (remittance). */
  amlProgramInPlace: boolean;
  /** ATO DSP production onboarding complete (M2M + EVTE + PVT + whitelisting). */
  dspProductionOnboarded: boolean;
}

export const NO_LICENCES: LicenceFlags = {
  afslHeld: false,
  amlProgramInPlace: false,
  dspProductionOnboarded: false,
};

export class LicenceGateError extends Error {
  readonly action: LicensedAction;
  constructor(action: LicensedAction, message: string) {
    super(message);
    this.name = 'LicenceGateError';
    this.action = action;
  }
}

/**
 * Check whether a live action may proceed.
 * - Simulation mode ON: allowed as a SIMULATED action only (the
 *   caller must return a simulated result, never move money/lodge).
 * - Simulation mode OFF: the action needs its licence flag(s).
 * Returns 'SIMULATED' or 'LIVE'; throws LicenceGateError otherwise.
 */
export function checkLicenceGate(
  action: LicensedAction,
  simulationModeOn: boolean,
  licences: LicenceFlags,
): 'SIMULATED' | 'LIVE' {
  if (simulationModeOn) return 'SIMULATED';
  switch (action) {
    case 'OUTBOUND_PAYMENT':
    case 'PAYTO_AGREEMENT':
    case 'PAYTO_PAYMENT':
    case 'AUTO_SWEEP':
      if (!licences.afslHeld) {
        throw new LicenceGateError(
          action,
          `${action} outside simulation requires an AFSL (or authorised arrangement). None is recorded.`,
        );
      }
      if (!licences.amlProgramInPlace) {
        throw new LicenceGateError(
          action,
          `${action} outside simulation requires an AUSTRAC AML/CTF program. None is recorded.`,
        );
      }
      return 'LIVE';
    case 'SBR_LODGMENT':
      if (!licences.dspProductionOnboarded) {
        throw new LicenceGateError(
          action,
          'SBR lodgement outside simulation requires ATO DSP production onboarding (M2M, EVTE, PVT, whitelisting). None is recorded.',
        );
      }
      return 'LIVE';
  }
}

/** Convenience: is this action blocked outright (no simulation, no licence)? */
export function isLicenceBlocked(
  action: LicensedAction,
  simulationModeOn: boolean,
  licences: LicenceFlags,
): boolean {
  try {
    return checkLicenceGate(action, simulationModeOn, licences) === 'SIMULATED' ? false : false;
  } catch {
    return true;
  }
}
