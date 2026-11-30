// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * RBAC Capability Map
 *
 * Central definition of all actions and which roles can perform them.
 * This is the single source of truth for authorization decisions.
 */

/**
 * All possible actions in the system
 */
export const Action = {
  // Period actions
  PERIOD_CREATE: 'period:create',
  PERIOD_READ: 'period:read',
  PERIOD_LOCK: 'period:lock',
  PERIOD_REOPEN: 'period:reopen',
  PERIOD_DELETE: 'period:delete',
  PERIOD_ARCHIVE: 'period:archive',

  // Account actions
  ACCOUNT_CREATE: 'account:create',
  ACCOUNT_READ: 'account:read',
  ACCOUNT_UPDATE: 'account:update',
  ACCOUNT_DELETE: 'account:delete',

  // Ledger actions
  LEDGER_CREATE: 'ledger:create',
  LEDGER_READ: 'ledger:read',

  // Connector credential actions
  CONNECTOR_CREATE: 'connector:create',
  CONNECTOR_READ: 'connector:read',
  CONNECTOR_DELETE: 'connector:delete',

  // Audit log actions
  AUDIT_READ: 'audit:read',
  AUDIT_VERIFY: 'audit:verify',

  // Ledger admin actions
  LEDGER_RECOMPUTE: 'ledger:recompute',

  // Evidence actions
  EVIDENCE_GENERATE: 'evidence:generate',
  EVIDENCE_READ: 'evidence:read',
  EVIDENCE_VERIFY: 'evidence:verify',

  // Allocation actions
  ALLOCATION_CALCULATE: 'allocation:calculate',
  ALLOCATION_EXECUTE: 'allocation:execute',
  ALLOCATION_READ: 'allocation:read',

  // Reconciliation actions
  RECONCILIATION_RECONCILE: 'reconciliation:reconcile',
  RECONCILIATION_READ: 'reconciliation:read',

  // Tax actions
  TAX_CALCULATE: 'tax:calculate',
  TAX_READ: 'tax:read',

  // Regulator token actions
  REGULATOR_TOKEN_ISSUE: 'regulator-token:issue',
  REGULATOR_TOKEN_LIST: 'regulator-token:list',
  REGULATOR_TOKEN_REVOKE: 'regulator-token:revoke',

  // Organisation admin actions
  ORG_USERS_MANAGE: 'org:users:manage',
  ORG_SETTINGS_MANAGE: 'org:settings:manage',

  // Obligation actions
  OBLIGATION_READ: 'obligation:read',
  OBLIGATION_UPDATE: 'obligation:update',

  // Alert actions
  ALERT_READ: 'alert:read',
  ALERT_ACKNOWLEDGE: 'alert:acknowledge',

  // Incident actions
  INCIDENT_READ: 'incident:read',
  INCIDENT_RESOLVE: 'incident:resolve',

  // BAS actions
  BAS_PREPARE: 'bas:prepare',
  BAS_LODGE: 'bas:lodge',
  BAS_READ: 'bas:read',
  // Client approval of a prepared BAS before lodgement.
  // Granted to OWNER/ADMIN (the client side) only — never to the AGENT
  // who prepared it, and never to MEMBER. See capabilities below.
  BAS_APPROVE: 'bas:approve',

  // PayTo actions
  PAYTO_MANAGE: 'payto:manage',
  PAYTO_READ: 'payto:read',

  // Dashboard actions
  DASHBOARD_READ: 'dashboard:read',

  // Agent client management actions
  AGENT_CLIENT_GRANT: 'agent:client:grant',
  AGENT_CLIENT_REVOKE: 'agent:client:revoke',
  AGENT_CLIENT_UPDATE: 'agent:client:update',
  AGENT_CLIENT_READ: 'agent:client:read',

  // Practice actions (multi-client book). Role capability is only half
  // the check — practiceRbac.canAccessClient() also enforces the client
  // scope (practice OWNER/ADMIN: any client of the practice; AGENT: a
  // granted client; MEMBER: only their own client).
  PRACTICE_CLIENT_READ: 'practice:client:read',
  PRACTICE_REPORT_READ: 'practice:report:read',
  PRACTICE_CLIENT_MANAGE: 'practice:client:manage',
} as const;

export type Action = (typeof Action)[keyof typeof Action];

/**
 * User roles
 */
export const Role = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
  AGENT: 'AGENT',
  REGULATOR_READONLY: 'REGULATOR_READONLY',
  SYSTEM: 'SYSTEM',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

/**
 * Capability map: which roles can perform which actions
 *
 * Rules:
 * - OWNER can do everything
 * - ADMIN can do most things except org ownership transfer
 * - MEMBER can read most things, create ledger entries
 * - REGULATOR_READONLY can only read evidence and audit logs
 * - SYSTEM is for internal operations (no external auth)
 */
export const CAPABILITY_MAP: Record<Role, Set<Action>> = {
  [Role.OWNER]: new Set([
    // All period actions
    Action.PERIOD_CREATE,
    Action.PERIOD_READ,
    Action.PERIOD_LOCK,
    Action.PERIOD_REOPEN,
    Action.PERIOD_DELETE,
    Action.PERIOD_ARCHIVE,
    // All account actions
    Action.ACCOUNT_CREATE,
    Action.ACCOUNT_READ,
    Action.ACCOUNT_UPDATE,
    Action.ACCOUNT_DELETE,
    // All ledger actions
    Action.LEDGER_CREATE,
    Action.LEDGER_READ,
    Action.LEDGER_RECOMPUTE,
    // All connector actions
    Action.CONNECTOR_CREATE,
    Action.CONNECTOR_READ,
    Action.CONNECTOR_DELETE,
    // All audit actions
    Action.AUDIT_READ,
    Action.AUDIT_VERIFY,
    // All evidence actions
    Action.EVIDENCE_GENERATE,
    Action.EVIDENCE_READ,
    Action.EVIDENCE_VERIFY,
    // All allocation actions
    Action.ALLOCATION_CALCULATE,
    Action.ALLOCATION_EXECUTE,
    Action.ALLOCATION_READ,
    // All reconciliation actions
    Action.RECONCILIATION_RECONCILE,
    Action.RECONCILIATION_READ,
    // All tax actions
    Action.TAX_CALCULATE,
    Action.TAX_READ,
    // All regulator token actions
    Action.REGULATOR_TOKEN_ISSUE,
    Action.REGULATOR_TOKEN_LIST,
    Action.REGULATOR_TOKEN_REVOKE,
    // All org admin actions
    Action.ORG_USERS_MANAGE,
    Action.ORG_SETTINGS_MANAGE,
    // All obligation actions
    Action.OBLIGATION_READ,
    Action.OBLIGATION_UPDATE,
    // All alert actions
    Action.ALERT_READ,
    Action.ALERT_ACKNOWLEDGE,
    // All incident actions
    Action.INCIDENT_READ,
    Action.INCIDENT_RESOLVE,
    // All BAS actions
    Action.BAS_PREPARE,
    Action.BAS_LODGE,
    Action.BAS_READ,
    Action.BAS_APPROVE,
    // Practice actions (OWNER administers the whole book)
    Action.PRACTICE_CLIENT_READ,
    Action.PRACTICE_REPORT_READ,
    Action.PRACTICE_CLIENT_MANAGE,
    // All PayTo actions
    Action.PAYTO_MANAGE,
    Action.PAYTO_READ,
    // Dashboard
    Action.DASHBOARD_READ,
  ]),

  [Role.ADMIN]: new Set([
    // Period actions (no reopen/delete - OWNER only)
    Action.PERIOD_CREATE,
    Action.PERIOD_READ,
    Action.PERIOD_LOCK,
    Action.PERIOD_ARCHIVE,
    // All account actions
    Action.ACCOUNT_CREATE,
    Action.ACCOUNT_READ,
    Action.ACCOUNT_UPDATE,
    Action.ACCOUNT_DELETE,
    // All ledger actions
    Action.LEDGER_CREATE,
    Action.LEDGER_READ,
    Action.LEDGER_RECOMPUTE,
    // All connector actions
    Action.CONNECTOR_CREATE,
    Action.CONNECTOR_READ,
    Action.CONNECTOR_DELETE,
    // All audit actions
    Action.AUDIT_READ,
    Action.AUDIT_VERIFY,
    // All evidence actions
    Action.EVIDENCE_GENERATE,
    Action.EVIDENCE_READ,
    Action.EVIDENCE_VERIFY,
    // All allocation actions
    Action.ALLOCATION_CALCULATE,
    Action.ALLOCATION_EXECUTE,
    Action.ALLOCATION_READ,
    // All reconciliation actions
    Action.RECONCILIATION_RECONCILE,
    Action.RECONCILIATION_READ,
    // All tax actions
    Action.TAX_CALCULATE,
    Action.TAX_READ,
    // Regulator token list only (issue/revoke is OWNER only)
    Action.REGULATOR_TOKEN_LIST,
    // All obligation actions
    Action.OBLIGATION_READ,
    Action.OBLIGATION_UPDATE,
    // All alert actions
    Action.ALERT_READ,
    Action.ALERT_ACKNOWLEDGE,
    // All incident actions
    Action.INCIDENT_READ,
    Action.INCIDENT_RESOLVE,
    // All BAS actions
    Action.BAS_PREPARE,
    Action.BAS_LODGE,
    Action.BAS_READ,
    Action.BAS_APPROVE,
    // Practice actions (ADMIN administers the book; client scope still enforced by practiceRbac)
    Action.PRACTICE_CLIENT_READ,
    Action.PRACTICE_REPORT_READ,
    Action.PRACTICE_CLIENT_MANAGE,
    // PayTo actions (manage + read for ADMIN)
    Action.PAYTO_MANAGE,
    Action.PAYTO_READ,
    // Team management (hierarchy-restricted in route handler)
    Action.ORG_USERS_MANAGE,
    // Dashboard
    Action.DASHBOARD_READ,
  ]),

  [Role.MEMBER]: new Set([
    // Read-only period access
    Action.PERIOD_READ,
    // Account create and read
    Action.ACCOUNT_CREATE,
    Action.ACCOUNT_READ,
    // Ledger create and read
    Action.LEDGER_CREATE,
    Action.LEDGER_READ,
    // Connector read only
    Action.CONNECTOR_READ,
    // Audit read only
    Action.AUDIT_READ,
    // Evidence read and verify
    Action.EVIDENCE_READ,
    Action.EVIDENCE_VERIFY,
    // Allocation actions
    Action.ALLOCATION_CALCULATE,
    Action.ALLOCATION_EXECUTE,
    Action.ALLOCATION_READ,
    // Reconciliation actions
    Action.RECONCILIATION_RECONCILE,
    Action.RECONCILIATION_READ,
    // Tax actions
    Action.TAX_CALCULATE,
    Action.TAX_READ,
    // Obligation read only
    Action.OBLIGATION_READ,
    // Alert read only
    Action.ALERT_READ,
    // Incident read only
    Action.INCIDENT_READ,
    // BAS read only
    Action.BAS_READ,
    // Practice read, scoped to the member's own client by practiceRbac (never the whole book)
    Action.PRACTICE_CLIENT_READ,
    // PayTo read only
    Action.PAYTO_READ,
    // Dashboard
    Action.DASHBOARD_READ,
  ]),

  [Role.REGULATOR_READONLY]: new Set([
    // Evidence and audit read/verify only
    Action.EVIDENCE_READ,
    Action.EVIDENCE_VERIFY,
    Action.AUDIT_READ,
    Action.AUDIT_VERIFY,
    Action.PERIOD_READ,
    Action.ALLOCATION_READ,
    Action.RECONCILIATION_READ,
    // Obligation read only
    Action.OBLIGATION_READ,
    // Alert read only
    Action.ALERT_READ,
    // Incident read only
    Action.INCIDENT_READ,
    // BAS read only
    Action.BAS_READ,
    // PayTo read only
    Action.PAYTO_READ,
    // Dashboard
    Action.DASHBOARD_READ,
  ]),

  [Role.AGENT]: new Set([
    // Agent client management (exclusive to AGENT role)
    Action.AGENT_CLIENT_GRANT,
    Action.AGENT_CLIENT_REVOKE,
    Action.AGENT_CLIENT_UPDATE,
    Action.AGENT_CLIENT_READ,
    // Read access to all client data
    Action.PERIOD_READ,
    Action.ACCOUNT_READ,
    Action.LEDGER_READ,
    Action.CONNECTOR_READ,
    Action.AUDIT_READ,
    Action.AUDIT_VERIFY,
    Action.EVIDENCE_READ,
    Action.EVIDENCE_VERIFY,
    Action.ALLOCATION_READ,
    Action.RECONCILIATION_READ,
    Action.TAX_READ,
    Action.OBLIGATION_READ,
    Action.ALERT_READ,
    Action.INCIDENT_READ,
    Action.BAS_READ,
    Action.PAYTO_READ,
    Action.REGULATOR_TOKEN_LIST,
    // Calculation capabilities (agents run calculations for clients)
    Action.ALLOCATION_CALCULATE,
    Action.RECONCILIATION_RECONCILE,
    Action.TAX_CALCULATE,
    // Write capabilities appropriate for agent work
    Action.LEDGER_CREATE,
    Action.ACCOUNT_CREATE,
    Action.ACCOUNT_UPDATE,
    Action.ALLOCATION_EXECUTE,
    Action.BAS_PREPARE,
    Action.BAS_LODGE,
    Action.EVIDENCE_GENERATE,
    Action.ALERT_ACKNOWLEDGE,
    Action.OBLIGATION_UPDATE,
    // Practice read/report, scoped to granted clients by practiceRbac
    Action.PRACTICE_CLIENT_READ,
    Action.PRACTICE_REPORT_READ,
    // Dashboard
    Action.DASHBOARD_READ,
    // Scoped out: PERIOD_CREATE, PERIOD_LOCK, PERIOD_REOPEN, PERIOD_DELETE,
    // PERIOD_ARCHIVE, ACCOUNT_DELETE, CONNECTOR_CREATE, CONNECTOR_DELETE,
    // LEDGER_RECOMPUTE, REGULATOR_TOKEN_ISSUE, REGULATOR_TOKEN_REVOKE,
    // ORG_USERS_MANAGE, ORG_SETTINGS_MANAGE, PAYTO_MANAGE, INCIDENT_RESOLVE,
    // PRACTICE_CLIENT_MANAGE (OWNER/ADMIN only)
  ]),

  [Role.SYSTEM]: new Set([
    // System has all capabilities (for internal operations)
    ...Object.values(Action),
  ]),
};

/**
 * Check if a role has a specific capability
 */
export function hasCapability(role: Role, action: Action): boolean {
  const capabilities = CAPABILITY_MAP[role];
  if (!capabilities) return false;
  return capabilities.has(action);
}

/**
 * Get all capabilities for a role
 */
export function getCapabilities(role: Role): Action[] {
  const capabilities = CAPABILITY_MAP[role];
  if (!capabilities) return [];
  return Array.from(capabilities);
}

/**
 * Check if role is valid
 */
export function isValidRole(role: string): role is Role {
  return Object.values(Role).includes(role as Role);
}

/**
 * Which roles each role can invite to the organisation.
 * OWNER is a locked role (set at signup only) — it cannot be invited.
 * OWNER can invite ADMIN and below; ADMIN can invite peers and below.
 */
export const INVITABLE_ROLES: Record<string, readonly string[]> = {
  [Role.OWNER]: [Role.ADMIN, Role.MEMBER, Role.AGENT, Role.REGULATOR_READONLY],
  [Role.ADMIN]: [Role.ADMIN, Role.MEMBER, Role.AGENT, Role.REGULATOR_READONLY],
};

/**
 * Which roles each role can assign (change a member's role to).
 * OWNER is locked — cannot be assigned through the platform.
 * OWNER can assign ADMIN and below; ADMIN can only assign subordinate roles.
 */
export const ASSIGNABLE_ROLES: Record<string, readonly string[]> = {
  [Role.OWNER]: [Role.ADMIN, Role.MEMBER, Role.AGENT, Role.REGULATOR_READONLY],
  [Role.ADMIN]: [Role.MEMBER, Role.AGENT, Role.REGULATOR_READONLY],
};
