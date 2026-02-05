import { describe, it, expect } from 'vitest';
import {
  Action,
  Role,
  hasCapability,
  getCapabilities,
  isValidRole,
  CAPABILITY_MAP,
} from './capabilities.js';

describe('hasCapability', () => {
  it('OWNER should have all capabilities', () => {
    expect(hasCapability(Role.OWNER, Action.PERIOD_CREATE)).toBe(true);
    expect(hasCapability(Role.OWNER, Action.PERIOD_DELETE)).toBe(true);
    expect(hasCapability(Role.OWNER, Action.ORG_USERS_MANAGE)).toBe(true);
    expect(hasCapability(Role.OWNER, Action.REGULATOR_TOKEN_ISSUE)).toBe(true);
  });

  it('ADMIN should have most capabilities except org admin and OWNER-only actions', () => {
    expect(hasCapability(Role.ADMIN, Action.PERIOD_CREATE)).toBe(true);
    expect(hasCapability(Role.ADMIN, Action.PERIOD_LOCK)).toBe(true);
    expect(hasCapability(Role.ADMIN, Action.ALLOCATION_EXECUTE)).toBe(true);
    expect(hasCapability(Role.ADMIN, Action.TAX_CALCULATE)).toBe(true);
    // ADMIN cannot reopen periods, delete periods, manage org, or issue/revoke regulator tokens
    expect(hasCapability(Role.ADMIN, Action.PERIOD_REOPEN)).toBe(false);
    expect(hasCapability(Role.ADMIN, Action.PERIOD_DELETE)).toBe(false);
    expect(hasCapability(Role.ADMIN, Action.ORG_USERS_MANAGE)).toBe(false);
    expect(hasCapability(Role.ADMIN, Action.REGULATOR_TOKEN_ISSUE)).toBe(false);
    expect(hasCapability(Role.ADMIN, Action.REGULATOR_TOKEN_REVOKE)).toBe(false);
  });

  it('MEMBER should have read + ledger/allocation/reconciliation/tax actions', () => {
    expect(hasCapability(Role.MEMBER, Action.PERIOD_READ)).toBe(true);
    expect(hasCapability(Role.MEMBER, Action.ACCOUNT_CREATE)).toBe(true);
    expect(hasCapability(Role.MEMBER, Action.ACCOUNT_READ)).toBe(true);
    expect(hasCapability(Role.MEMBER, Action.LEDGER_CREATE)).toBe(true);
    expect(hasCapability(Role.MEMBER, Action.LEDGER_READ)).toBe(true);
    expect(hasCapability(Role.MEMBER, Action.ALLOCATION_EXECUTE)).toBe(true);
    expect(hasCapability(Role.MEMBER, Action.RECONCILIATION_RECONCILE)).toBe(true);
    expect(hasCapability(Role.MEMBER, Action.TAX_CALCULATE)).toBe(true);
    // MEMBER cannot create periods, manage tokens, or connectors
    expect(hasCapability(Role.MEMBER, Action.PERIOD_CREATE)).toBe(false);
    expect(hasCapability(Role.MEMBER, Action.REGULATOR_TOKEN_ISSUE)).toBe(false);
    expect(hasCapability(Role.MEMBER, Action.CONNECTOR_CREATE)).toBe(false);
  });

  it('REGULATOR_READONLY should only have read evidence/audit/period', () => {
    expect(hasCapability(Role.REGULATOR_READONLY, Action.EVIDENCE_READ)).toBe(true);
    expect(hasCapability(Role.REGULATOR_READONLY, Action.AUDIT_READ)).toBe(true);
    expect(hasCapability(Role.REGULATOR_READONLY, Action.PERIOD_READ)).toBe(true);
    // REGULATOR cannot create or modify
    expect(hasCapability(Role.REGULATOR_READONLY, Action.LEDGER_CREATE)).toBe(false);
    expect(hasCapability(Role.REGULATOR_READONLY, Action.PERIOD_LOCK)).toBe(false);
  });

  it('SYSTEM should have all capabilities', () => {
    expect(hasCapability(Role.SYSTEM, Action.PERIOD_CREATE)).toBe(true);
    expect(hasCapability(Role.SYSTEM, Action.PERIOD_DELETE)).toBe(true);
    expect(hasCapability(Role.SYSTEM, Action.ORG_USERS_MANAGE)).toBe(true);
  });
});

describe('getCapabilities', () => {
  it('should return all capabilities for a role', () => {
    const memberCaps = getCapabilities(Role.MEMBER);
    expect(memberCaps).toContain(Action.PERIOD_READ);
    expect(memberCaps).toContain(Action.LEDGER_CREATE);
    expect(memberCaps).not.toContain(Action.PERIOD_CREATE);
  });

  it('should return empty array for invalid role', () => {
    const caps = getCapabilities('INVALID' as Role);
    expect(caps).toEqual([]);
  });
});

describe('isValidRole', () => {
  it('should return true for valid roles', () => {
    expect(isValidRole('OWNER')).toBe(true);
    expect(isValidRole('ADMIN')).toBe(true);
    expect(isValidRole('MEMBER')).toBe(true);
    expect(isValidRole('REGULATOR_READONLY')).toBe(true);
    expect(isValidRole('SYSTEM')).toBe(true);
  });

  it('should return false for invalid roles', () => {
    expect(isValidRole('INVALID')).toBe(false);
    expect(isValidRole('admin')).toBe(false); // case sensitive
    expect(isValidRole('')).toBe(false);
  });
});

describe('CAPABILITY_MAP completeness', () => {
  it('should have entries for all roles', () => {
    for (const role of Object.values(Role)) {
      expect(CAPABILITY_MAP[role]).toBeDefined();
      expect(CAPABILITY_MAP[role]).toBeInstanceOf(Set);
    }
  });
});
