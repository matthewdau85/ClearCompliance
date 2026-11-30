// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * MFA gate — privileged actions require a fresh second factor.
 *
 * WHY THIS EXISTS
 * ---------------
 * MFA exists in the product (TOTP + WebAuthn, apps/api-gateway/src/
 * routes/mfa.ts, MfaService; users carry mfaEnabled). What does NOT
 * exist is the rule that says WHEN it matters: today, a user who
 * enrolled in MFA and a user who never did are treated the same by
 * the privileged routes. An auditor asks exactly that question —
 * "who can lock a period, issue a regulator token, or delete a
 * connector, and did they prove it with a second factor just now?"
 * This module is the gate: the list of privileged actions, and the
 * check that a caller has BOTH enrolled MFA and verified it recently.
 *
 * Freshness: a verification older than MFA_FRESHNESS_MINUTES (15)
 * does not count — a second factor from this morning is not proof
 * for a lodgement now. The gate fails closed: no MFA state, no
 * verification timestamp, or a stale verification all deny.
 */

/** Actions that require a fresh MFA verification. */
export const MFA_PRIVILEGED_ACTIONS = [
  'period:lock',
  'period:reopen',
  'bas:lodge',
  'connector:delete',
  'connector:create',
  'org:settings:manage',
  'org:users:manage',
  'regulator-token:issue',
  'regulator-token:revoke',
  'ledger:recompute',
  'allocation:execute',
] as const;

export type MfaPrivilegedAction = (typeof MFA_PRIVILEGED_ACTIONS)[number];

/** An MFA verification counts for 15 minutes. */
export const MFA_FRESHNESS_MINUTES = 15;

export interface MfaState {
  /** The user enrolled in MFA (TOTP or WebAuthn). */
  mfaEnabled: boolean;
  /** When the user last completed an MFA challenge (ISO string), if ever. */
  lastVerifiedAt: string | null;
}

export interface MfaGateResult {
  allowed: boolean;
  /** Why the gate denied, when it did. */
  reason?: string;
}

/** Is this action privileged (MFA-gated)? */
export function isMfaPrivilegedAction(action: string): boolean {
  return (MFA_PRIVILEGED_ACTIONS as readonly string[]).includes(action);
}

/**
 * Check the MFA gate for one action. Non-privileged actions always
 * pass (the gate does not invent friction where none is required).
 * `now` is injectable for tests.
 */
export function checkMfaGate(action: string, mfa: MfaState, now: Date = new Date()): MfaGateResult {
  if (!isMfaPrivilegedAction(action)) return { allowed: true };
  if (!mfa.mfaEnabled) {
    return {
      allowed: false,
      reason: `Action ${action} requires MFA, but MFA is not enabled for this user.`,
    };
  }
  if (!mfa.lastVerifiedAt) {
    return {
      allowed: false,
      reason: `Action ${action} requires a fresh MFA verification; none has ever been completed.`,
    };
  }
  const verifiedAt = new Date(mfa.lastVerifiedAt);
  if (Number.isNaN(verifiedAt.getTime())) {
    return { allowed: false, reason: 'Last MFA verification timestamp is not a valid date.' };
  }
  const ageMs = now.getTime() - verifiedAt.getTime();
  if (ageMs < 0) {
    return { allowed: false, reason: 'Last MFA verification timestamp is in the future.' };
  }
  if (ageMs > MFA_FRESHNESS_MINUTES * 60 * 1000) {
    return {
      allowed: false,
      reason:
        `Action ${action} requires an MFA verification within the last ` +
        `${MFA_FRESHNESS_MINUTES} minutes; the last verification was ` +
        `${Math.floor(ageMs / 60000)} minutes ago.`,
    };
  }
  return { allowed: true };
}
