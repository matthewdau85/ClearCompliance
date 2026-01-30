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
