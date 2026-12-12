// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Default landing route per role.
 *
 * WHY: App.tsx landed every signed-in user on `/` (Dashboard). But the
 * Dashboard is an overview — the real product, the thing a BAS agent or a
 * business owner opens ClearCompliance to do, is the BAS workflow: connect,
 * review, reconcile, prepare, lodge. Landing agents and owners on a
 * summary page added a click to every session and hid the work behind a
 * second nav item. For an SME owner who only checks status, the Dashboard
 * is still the right home — so the landing is role-based, not one-size:
 * AGENT/OWNER go to the Workflow, everyone else (MEMBER, REGULATOR_READONLY,
 * SYSTEM) goes to the Dashboard, which stays reachable at /dashboard.
 *
 * @module @clearcompliance/webapp
 */

import type { Role } from '@/contexts/AuthContext';

/** Roles whose day job is the BAS workflow, not the overview. */
export const WORKFLOW_FIRST_ROLES: readonly Role[] = ['AGENT', 'OWNER'];

export function resolveDefaultLanding(role: Role): '/workflow' | '/dashboard' {
  return WORKFLOW_FIRST_ROLES.includes(role) ? '/workflow' : '/dashboard';
}
