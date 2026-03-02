// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Authorization Logic
 *
 * Central authorize() function that checks if a user can perform an action.
 * Returns detailed error information for proper HTTP status codes.
 */

import { hasCapability, type Action, type Role, isValidRole } from './capabilities.js';

/**
 * Auth context passed from authentication middleware
 */
export interface AuthContext {
  organisationId: string;
  userId: string;
  role: Role;
}

/**
 * Authorization result
 */
export interface AuthorizeResult {
  allowed: boolean;
  reason?: 'UNAUTHENTICATED' | 'INVALID_ROLE' | 'FORBIDDEN';
  message?: string;
}

/**
 * Authorization error for throwing in routes
 */
export class AuthorizationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'AuthorizationError';
  }

  static unauthenticated(message = 'Authentication required'): AuthorizationError {
    return new AuthorizationError(message, 401, 'UNAUTHENTICATED');
  }

  static forbidden(action: Action, role: Role): AuthorizationError {
    return new AuthorizationError(
      `Role ${role} is not authorized to perform action: ${action}`,
      403,
      'FORBIDDEN',
    );
  }

  static invalidRole(role: string): AuthorizationError {
    return new AuthorizationError(`Invalid role: ${role}`, 403, 'INVALID_ROLE');
  }
}

/**
 * Check if auth context can perform an action
 *
 * @param auth - Auth context from request
 * @param action - Action to perform
 * @returns AuthorizeResult with allowed status
 */
export function authorize(auth: AuthContext | undefined, action: Action): AuthorizeResult {
  // Check authentication
  if (!auth) {
    return {
      allowed: false,
      reason: 'UNAUTHENTICATED',
      message: 'Authentication required',
    };
  }

  // Validate role
  if (!isValidRole(auth.role)) {
    return {
      allowed: false,
      reason: 'INVALID_ROLE',
      message: `Invalid role: ${auth.role}`,
    };
  }

  // Check capability
  if (!hasCapability(auth.role, action)) {
    return {
      allowed: false,
      reason: 'FORBIDDEN',
      message: `Role ${auth.role} is not authorized to perform action: ${action}`,
    };
  }

  return { allowed: true };
}

/**
 * Authorize or throw - convenience function for routes
 *
 * @param auth - Auth context from request
 * @param action - Action to perform
 * @throws AuthorizationError if not allowed
 */
export function authorizeOrThrow(
  auth: AuthContext | undefined,
  action: Action,
): asserts auth is AuthContext {
  if (!auth) {
    throw AuthorizationError.unauthenticated();
  }

  if (!isValidRole(auth.role)) {
    throw AuthorizationError.invalidRole(auth.role);
  }

  if (!hasCapability(auth.role, action)) {
    throw AuthorizationError.forbidden(action, auth.role);
  }
}

/**
 * Check if auth context is for a regulator token
 */
export function isRegulatorAuth(auth: AuthContext | undefined): boolean {
  return auth?.role === 'REGULATOR_READONLY';
}

/**
 * Actions that are considered privilege-sensitive and should be logged.
 * Covers destructive, administrative, and financial operations.
 */
export const PRIVILEGE_SENSITIVE_ACTIONS: ReadonlySet<string> = new Set([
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

/**
 * Check if an action requires privilege audit logging.
 */
export function isPrivilegeSensitive(action: string): boolean {
  return PRIVILEGE_SENSITIVE_ACTIONS.has(action);
}
