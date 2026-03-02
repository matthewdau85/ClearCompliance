// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import {
  authorize,
  authorizeOrThrow,
  AuthorizationError,
  isRegulatorAuth,
  type AuthContext,
} from './authorize.js';
import { Action, Role } from './capabilities.js';

describe('authorize', () => {
  const adminAuth: AuthContext = {
    organisationId: 'org-1',
    userId: 'user-1',
    role: Role.ADMIN,
  };

  const memberAuth: AuthContext = {
    organisationId: 'org-1',
    userId: 'user-2',
    role: Role.MEMBER,
  };

  const regulatorAuth: AuthContext = {
    organisationId: 'org-1',
    userId: 'regulator-1',
    role: Role.REGULATOR_READONLY,
  };

  it('should allow action when role has capability', () => {
    const result = authorize(adminAuth, Action.PERIOD_CREATE);
    expect(result.allowed).toBe(true);
    expect(result.reason).toBeUndefined();
  });

  it('should deny action when role lacks capability', () => {
    const result = authorize(memberAuth, Action.PERIOD_CREATE);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('FORBIDDEN');
  });

  it('should deny when auth is undefined', () => {
    const result = authorize(undefined, Action.PERIOD_READ);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('UNAUTHENTICATED');
  });

  it('should deny when role is invalid', () => {
    const invalidAuth = { ...adminAuth, role: 'INVALID' as Role };
    const result = authorize(invalidAuth, Action.PERIOD_READ);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('INVALID_ROLE');
  });

  it('should allow regulator to read evidence', () => {
    const result = authorize(regulatorAuth, Action.EVIDENCE_READ);
    expect(result.allowed).toBe(true);
  });

  it('should deny regulator from creating entries', () => {
    const result = authorize(regulatorAuth, Action.LEDGER_CREATE);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('FORBIDDEN');
  });
});

describe('authorizeOrThrow', () => {
  const adminAuth: AuthContext = {
    organisationId: 'org-1',
    userId: 'user-1',
    role: Role.ADMIN,
  };

  it('should not throw when authorized', () => {
    expect(() => authorizeOrThrow(adminAuth, Action.PERIOD_CREATE)).not.toThrow();
  });

  it('should throw 401 when unauthenticated', () => {
    try {
      authorizeOrThrow(undefined, Action.PERIOD_READ);
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(AuthorizationError);
      const authError = error as AuthorizationError;
      expect(authError.statusCode).toBe(401);
      expect(authError.code).toBe('UNAUTHENTICATED');
    }
  });

  it('should throw 403 when forbidden', () => {
    const memberAuth: AuthContext = {
      organisationId: 'org-1',
      userId: 'user-2',
      role: Role.MEMBER,
    };

    try {
      authorizeOrThrow(memberAuth, Action.PERIOD_CREATE);
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(AuthorizationError);
      const authError = error as AuthorizationError;
      expect(authError.statusCode).toBe(403);
      expect(authError.code).toBe('FORBIDDEN');
    }
  });
});

describe('AuthorizationError', () => {
  it('should create unauthenticated error with 401', () => {
    const error = AuthorizationError.unauthenticated();
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe('UNAUTHENTICATED');
  });

  it('should create forbidden error with 403', () => {
    const error = AuthorizationError.forbidden(Action.PERIOD_CREATE, Role.MEMBER);
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe('FORBIDDEN');
    expect(error.message).toContain('MEMBER');
    expect(error.message).toContain('period:create');
  });
});

describe('Sprint 1: RBAC enforcement for new actions', () => {
  const ownerAuth: AuthContext = {
    organisationId: 'org-1',
    userId: 'owner-1',
    role: 'OWNER' as any,
  };

  const adminAuth: AuthContext = {
    organisationId: 'org-1',
    userId: 'admin-1',
    role: 'ADMIN' as any,
  };

  const memberAuth: AuthContext = {
    organisationId: 'org-1',
    userId: 'member-1',
    role: 'MEMBER' as any,
  };

  const regulatorAuth: AuthContext = {
    organisationId: 'org-1',
    userId: 'regulator-1',
    role: 'REGULATOR_READONLY' as any,
  };

  it('should allow OWNER to reopen periods', () => {
    expect(authorize(ownerAuth, Action.PERIOD_REOPEN).allowed).toBe(true);
  });

  it('should deny ADMIN from reopening periods', () => {
    const result = authorize(adminAuth, Action.PERIOD_REOPEN);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe('FORBIDDEN');
  });

  it('should deny ADMIN from issuing regulator tokens', () => {
    expect(authorize(adminAuth, Action.REGULATOR_TOKEN_ISSUE).allowed).toBe(false);
  });

  it('should deny ADMIN from revoking regulator tokens', () => {
    expect(authorize(adminAuth, Action.REGULATOR_TOKEN_REVOKE).allowed).toBe(false);
  });

  it('should allow MEMBER to execute allocations', () => {
    expect(authorize(memberAuth, Action.ALLOCATION_EXECUTE).allowed).toBe(true);
  });

  it('should allow MEMBER to reconcile', () => {
    expect(authorize(memberAuth, Action.RECONCILIATION_RECONCILE).allowed).toBe(true);
  });

  it('should allow MEMBER to calculate tax', () => {
    expect(authorize(memberAuth, Action.TAX_CALCULATE).allowed).toBe(true);
  });

  it('should allow MEMBER to verify evidence', () => {
    expect(authorize(memberAuth, Action.EVIDENCE_VERIFY).allowed).toBe(true);
  });

  it('should allow REGULATOR to verify evidence', () => {
    expect(authorize(regulatorAuth, Action.EVIDENCE_VERIFY).allowed).toBe(true);
  });

  it('should allow REGULATOR to verify audit', () => {
    expect(authorize(regulatorAuth, Action.AUDIT_VERIFY).allowed).toBe(true);
  });

  it('should allow REGULATOR to read allocations', () => {
    expect(authorize(regulatorAuth, Action.ALLOCATION_READ).allowed).toBe(true);
  });

  it('should deny REGULATOR from executing allocations', () => {
    expect(authorize(regulatorAuth, Action.ALLOCATION_EXECUTE).allowed).toBe(false);
  });

  it('should deny REGULATOR from creating ledger entries', () => {
    expect(authorize(regulatorAuth, Action.LEDGER_CREATE).allowed).toBe(false);
  });
});

describe('isRegulatorAuth', () => {
  it('should return true for regulator role', () => {
    const auth: AuthContext = {
      organisationId: 'org-1',
      userId: 'reg-1',
      role: Role.REGULATOR_READONLY,
    };
    expect(isRegulatorAuth(auth)).toBe(true);
  });

  it('should return false for other roles', () => {
    const auth: AuthContext = {
      organisationId: 'org-1',
      userId: 'user-1',
      role: Role.ADMIN,
    };
    expect(isRegulatorAuth(auth)).toBe(false);
  });

  it('should return false for undefined', () => {
    expect(isRegulatorAuth(undefined)).toBe(false);
  });
});
