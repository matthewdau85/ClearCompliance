// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import {
  Action,
  Role,
  hasCapability,
  getCapabilities,
  isValidRole,
  CAPABILITY_MAP,
  INVITABLE_ROLES,
  ASSIGNABLE_ROLES,
} from './capabilities.js';
import { isPrivilegeSensitive, PRIVILEGE_SENSITIVE_ACTIONS } from './authorize.js';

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
    // ADMIN cannot reopen periods, delete periods, or issue/revoke regulator tokens
    expect(hasCapability(Role.ADMIN, Action.PERIOD_REOPEN)).toBe(false);
    expect(hasCapability(Role.ADMIN, Action.PERIOD_DELETE)).toBe(false);
    // ADMIN CAN manage users (hierarchy-restricted in route handler)
    expect(hasCapability(Role.ADMIN, Action.ORG_USERS_MANAGE)).toBe(true);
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

describe('AGENT role scoped permissions (Section C: Privilege Governance)', () => {
  const agentCaps = CAPABILITY_MAP[Role.AGENT];

  it('should have agent client management actions', () => {
    expect(agentCaps.has(Action.AGENT_CLIENT_GRANT)).toBe(true);
    expect(agentCaps.has(Action.AGENT_CLIENT_REVOKE)).toBe(true);
    expect(agentCaps.has(Action.AGENT_CLIENT_UPDATE)).toBe(true);
    expect(agentCaps.has(Action.AGENT_CLIENT_READ)).toBe(true);
  });

  it('should NOT have destructive period operations', () => {
    expect(agentCaps.has(Action.PERIOD_CREATE)).toBe(false);
    expect(agentCaps.has(Action.PERIOD_LOCK)).toBe(false);
    expect(agentCaps.has(Action.PERIOD_REOPEN)).toBe(false);
    expect(agentCaps.has(Action.PERIOD_DELETE)).toBe(false);
    expect(agentCaps.has(Action.PERIOD_ARCHIVE)).toBe(false);
  });

  it('should NOT have org administration actions', () => {
    expect(agentCaps.has(Action.ORG_USERS_MANAGE)).toBe(false);
    expect(agentCaps.has(Action.ORG_SETTINGS_MANAGE)).toBe(false);
  });

  it('should NOT have connector management', () => {
    expect(agentCaps.has(Action.CONNECTOR_CREATE)).toBe(false);
    expect(agentCaps.has(Action.CONNECTOR_DELETE)).toBe(false);
  });

  it('should NOT have regulator token issue/revoke', () => {
    expect(agentCaps.has(Action.REGULATOR_TOKEN_ISSUE)).toBe(false);
    expect(agentCaps.has(Action.REGULATOR_TOKEN_REVOKE)).toBe(false);
  });

  it('should NOT have PayTo management or incident resolution', () => {
    expect(agentCaps.has(Action.PAYTO_MANAGE)).toBe(false);
    expect(agentCaps.has(Action.INCIDENT_RESOLVE)).toBe(false);
  });

  it('should have fewer capabilities than OWNER (not blanket access)', () => {
    const allActions = new Set(Object.values(Action));
    expect(agentCaps.size).toBeLessThan(allActions.size);
    expect(agentCaps.size).toBeLessThan(CAPABILITY_MAP[Role.OWNER].size);
  });

  it('should have read access to all client data types', () => {
    expect(agentCaps.has(Action.PERIOD_READ)).toBe(true);
    expect(agentCaps.has(Action.ACCOUNT_READ)).toBe(true);
    expect(agentCaps.has(Action.LEDGER_READ)).toBe(true);
    expect(agentCaps.has(Action.AUDIT_READ)).toBe(true);
    expect(agentCaps.has(Action.EVIDENCE_READ)).toBe(true);
    expect(agentCaps.has(Action.OBLIGATION_READ)).toBe(true);
    expect(agentCaps.has(Action.BAS_READ)).toBe(true);
    expect(agentCaps.has(Action.PAYTO_READ)).toBe(true);
  });

  it('should have BAS preparation and lodgment capabilities', () => {
    expect(agentCaps.has(Action.BAS_PREPARE)).toBe(true);
    expect(agentCaps.has(Action.BAS_LODGE)).toBe(true);
  });

  it('should have calculation capabilities', () => {
    expect(agentCaps.has(Action.TAX_CALCULATE)).toBe(true);
    expect(agentCaps.has(Action.ALLOCATION_CALCULATE)).toBe(true);
    expect(agentCaps.has(Action.RECONCILIATION_RECONCILE)).toBe(true);
  });
});

describe('INVITABLE_ROLES — privilege escalation prevention', () => {
  it('OWNER can invite ADMIN and subordinate roles', () => {
    expect(INVITABLE_ROLES[Role.OWNER]).toContain(Role.ADMIN);
    expect(INVITABLE_ROLES[Role.OWNER]).toContain(Role.MEMBER);
    expect(INVITABLE_ROLES[Role.OWNER]).toContain(Role.AGENT);
    expect(INVITABLE_ROLES[Role.OWNER]).toContain(Role.REGULATOR_READONLY);
  });

  it('ADMIN cannot invite peer ADMINs (prevents horizontal privilege proliferation)', () => {
    expect(INVITABLE_ROLES[Role.ADMIN]).not.toContain(Role.ADMIN);
  });

  it('ADMIN can invite subordinate roles', () => {
    expect(INVITABLE_ROLES[Role.ADMIN]).toContain(Role.MEMBER);
    expect(INVITABLE_ROLES[Role.ADMIN]).toContain(Role.AGENT);
    expect(INVITABLE_ROLES[Role.ADMIN]).toContain(Role.REGULATOR_READONLY);
  });

  it('OWNER cannot be invited (set at signup only)', () => {
    for (const roles of Object.values(INVITABLE_ROLES)) {
      expect(roles).not.toContain(Role.OWNER);
    }
  });

  it('MEMBER and below cannot invite anyone', () => {
    expect(INVITABLE_ROLES[Role.MEMBER]).toBeUndefined();
    expect(INVITABLE_ROLES[Role.AGENT]).toBeUndefined();
    expect(INVITABLE_ROLES[Role.REGULATOR_READONLY]).toBeUndefined();
  });
});

describe('ASSIGNABLE_ROLES — role change restrictions', () => {
  it('ADMIN cannot assign ADMIN role (no self-promotion)', () => {
    expect(ASSIGNABLE_ROLES[Role.ADMIN]).not.toContain(Role.ADMIN);
  });

  it('OWNER cannot be assigned through the platform', () => {
    for (const roles of Object.values(ASSIGNABLE_ROLES)) {
      expect(roles).not.toContain(Role.OWNER);
    }
  });
});

describe('Privilege Audit Logging', () => {
  it('should mark destructive operations as privilege-sensitive', () => {
    expect(isPrivilegeSensitive('period:lock')).toBe(true);
    expect(isPrivilegeSensitive('period:delete')).toBe(true);
    expect(isPrivilegeSensitive('period:archive')).toBe(true);
    expect(isPrivilegeSensitive('ledger:create')).toBe(true);
    expect(isPrivilegeSensitive('bas:lodge')).toBe(true);
    expect(isPrivilegeSensitive('agent:client:grant')).toBe(true);
    expect(isPrivilegeSensitive('agent:client:revoke')).toBe(true);
    expect(isPrivilegeSensitive('org:users:manage')).toBe(true);
    expect(isPrivilegeSensitive('org:settings:manage')).toBe(true);
  });

  it('should NOT mark read operations as privilege-sensitive', () => {
    expect(isPrivilegeSensitive('period:read')).toBe(false);
    expect(isPrivilegeSensitive('account:read')).toBe(false);
    expect(isPrivilegeSensitive('ledger:read')).toBe(false);
    expect(isPrivilegeSensitive('tax:read')).toBe(false);
  });

  it('should have at least 15 sensitive actions defined', () => {
    expect(PRIVILEGE_SENSITIVE_ACTIONS.size).toBeGreaterThanOrEqual(15);
  });
});
