// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Practice RBAC — who in a practice may see which client.
 *
 * WHY THIS EXISTS
 * ---------------
 * The existing capability map (rbac/capabilities.ts) answers "may this
 * ROLE do this ACTION" — but a practice is not one organisation: an
 * agent may serve forty clients and must see exactly the ones they are
 * granted, and a client-side user (MEMBER) must see exactly their own
 * client, never the practice’s whole book. A role check alone cannot
 * express that; it needs the client grant as well. This module is the
 * second half of the check: role capability AND client scope.
 *
 * Grants mirror the existing AgentClientAccess model (Prisma):
 * an AGENT’s access to a client is a granted record, revocable by the
 * practice. OWNER/ADMIN of the practice organisation are not scoped
 * per client — they administer the book. MEMBER is scoped to exactly
 * one client (their own). REGULATOR_READONLY gets no practice access
 * here at all (regulators read evidence and audit, not client books).
 *
 * This module is pure: the caller supplies the role, the capability
 * result, and the grant facts. Route wiring (calling hasCapability
 * first, then this) is a follow-up at the route layer.
 */
import { Action, hasCapability, type Role } from '../rbac/capabilities.js';

export interface PracticeAccessContext {
  role: Role;
  /** The user’s organisation (the practice, or the client’s org). */
  organisationId: string;
  /** For MEMBER: the one client organisation they belong to. */
  memberClientId: string | null;
  /** Client ids this AGENT has a live grant for. */
  grantedClientIds: string[];
}

/** The client being accessed. */
export interface PracticeClientRef {
  clientId: string;
  organisationId: string;
}

/**
 * May this user read this client’s BAS data? Both halves must pass:
 * the role must hold PRACTICE_CLIENT_READ, and the client must be in
 * scope for that user (practice OWNER/ADMIN: any client of the
 * practice; AGENT: a granted client; MEMBER: only their own client).
 */
export function canAccessClient(ctx: PracticeAccessContext, client: PracticeClientRef): boolean {
  if (!hasCapability(ctx.role, Action.PRACTICE_CLIENT_READ)) return false;
  if (ctx.role === 'OWNER' || ctx.role === 'ADMIN' || ctx.role === 'SYSTEM') {
    return client.organisationId === ctx.organisationId;
  }
  if (ctx.role === 'AGENT') {
    return ctx.grantedClientIds.includes(client.clientId);
  }
  if (ctx.role === 'MEMBER') {
    return ctx.memberClientId !== null && ctx.memberClientId === client.clientId;
  }
  return false;
}

/** May this user manage the practice’s client list (grant/revoke)? OWNER/ADMIN only. */
export function canManagePracticeClients(ctx: PracticeAccessContext): boolean {
  return hasCapability(ctx.role, Action.PRACTICE_CLIENT_MANAGE);
}

/** May this user read practice reports (the multi-client rollup)? */
export function canReadPracticeReport(ctx: PracticeAccessContext): boolean {
  return hasCapability(ctx.role, Action.PRACTICE_REPORT_READ);
}
