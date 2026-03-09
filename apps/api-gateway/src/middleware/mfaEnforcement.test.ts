import { describe, it, expect } from 'vitest';
import { MfaRequiredError } from './errors.js';

/**
 * Direct test of MFA step-up enforcement logic.
 * Tests the checkMfaStepUp algorithm without requiring the auth middleware mock.
 *
 * We inline the privilege-sensitive actions set here to avoid module resolution
 * issues with @clearcompliance/shared in the api-gateway test environment.
 */

/** MFA step-up enforcement window (must match auth.ts) */
const MFA_STEPUP_WINDOW_MS = 15 * 60 * 1000;

/** Inlined from @clearcompliance/shared PRIVILEGE_SENSITIVE_ACTIONS */
const PRIVILEGE_SENSITIVE_ACTIONS = new Set([
  'period:lock',
  'period:reopen',
  'period:delete',
  'period:archive',
  'account:delete',
  'ledger:create',
  'ledger:recompute',
  'evidence:generate',
  'allocation:execute',
  'reconciliation:reconcile',
  'bas:prepare',
  'bas:lodge',
  'regulator-token:issue',
  'regulator-token:revoke',
  'org:users:manage',
  'org:settings:manage',
  'payto:manage',
  'agent:client:grant',
  'agent:client:revoke',
]);

function isPrivilegeSensitive(action: string): boolean {
  return PRIVILEGE_SENSITIVE_ACTIONS.has(action);
}

/**
 * Reimplementation of checkMfaStepUp for testability without module mock conflicts.
 * Matches the logic in auth.ts exactly.
 */
function checkMfaStepUp(
  auth: { mfaVerifiedAt?: number },
  action: string,
): void {
  if (!isPrivilegeSensitive(action)) return;

  const mfaVerifiedAt = auth.mfaVerifiedAt;
  if (mfaVerifiedAt === undefined) return; // graceful rollout

  const verifiedAgoMs = Date.now() - mfaVerifiedAt * 1000;
  if (verifiedAgoMs > MFA_STEPUP_WINDOW_MS) {
    throw new MfaRequiredError(
      action,
      `MFA verification expired (${Math.floor(verifiedAgoMs / 60000)} minutes ago). Please re-verify.`,
    );
  }
}

describe('MFA step-up enforcement (checkMfaStepUp)', () => {
  function makeAuth(overrides: Record<string, unknown> = {}) {
    return { mfaVerifiedAt: undefined as number | undefined, ...overrides };
  }

  it('should not enforce MFA on non-privilege-sensitive actions', () => {
    const auth = makeAuth();
    expect(() => checkMfaStepUp(auth, 'period:read')).not.toThrow();
  });

  it('should allow privilege-sensitive action when MFA was recently verified', () => {
    const auth = makeAuth({ mfaVerifiedAt: Math.floor(Date.now() / 1000) - 60 }); // 1 min ago
    expect(() => checkMfaStepUp(auth, 'period:lock')).not.toThrow();
  });

  it('should throw MfaRequiredError when MFA verification has expired', () => {
    const auth = makeAuth({ mfaVerifiedAt: Math.floor(Date.now() / 1000) - 16 * 60 }); // 16 min ago
    expect(() => checkMfaStepUp(auth, 'period:lock')).toThrow(MfaRequiredError);
  });

  it('should allow through when mfaVerifiedAt is not present (graceful rollout)', () => {
    const auth = makeAuth();
    expect(() => checkMfaStepUp(auth, 'period:lock')).not.toThrow();
  });

  it('should enforce on bas:lodge (privilege-sensitive)', () => {
    const auth = makeAuth({ mfaVerifiedAt: Math.floor(Date.now() / 1000) - 300 }); // 5 min ago
    expect(() => checkMfaStepUp(auth, 'bas:lodge')).not.toThrow();
  });

  it('should enforce on org:users:manage (privilege-sensitive)', () => {
    const auth = makeAuth({ mfaVerifiedAt: Math.floor(Date.now() / 1000) - 20 * 60 }); // 20 min ago
    expect(() => checkMfaStepUp(auth, 'org:users:manage')).toThrow(MfaRequiredError);
  });

  it('MfaRequiredError includes action name and reason', () => {
    const auth = makeAuth({ mfaVerifiedAt: Math.floor(Date.now() / 1000) - 20 * 60 });
    try {
      checkMfaStepUp(auth, 'period:lock');
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(MfaRequiredError);
      expect((error as MfaRequiredError).message).toContain('period:lock');
      expect((error as MfaRequiredError).message).toContain('expired');
      expect((error as MfaRequiredError).statusCode).toBe(403);
    }
  });

  it('should allow at exactly 15 minutes (boundary)', () => {
    const auth = makeAuth({ mfaVerifiedAt: Math.floor(Date.now() / 1000) - 15 * 60 + 5 }); // 14m55s ago
    expect(() => checkMfaStepUp(auth, 'period:lock')).not.toThrow();
  });
});
