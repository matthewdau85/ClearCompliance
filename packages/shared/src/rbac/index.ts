// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * RBAC Module
 *
 * Role-Based Access Control for ClearCompliance.
 *
 * Usage:
 *   import { authorize, Action, Role, authorizeOrThrow } from '@clearcompliance/shared';
 *
 *   // Check if user can perform action
 *   const result = authorize(auth, Action.PERIOD_CREATE);
 *   if (!result.allowed) {
 *     return reply.status(403).send({ error: result.message });
 *   }
 *
 *   // Or throw directly
 *   authorizeOrThrow(auth, Action.LEDGER_CREATE);
 */

export {
  // Constants
  Action,
  Role,
  CAPABILITY_MAP,
  // Functions
  hasCapability,
  getCapabilities,
  isValidRole,
  // Role hierarchy
  INVITABLE_ROLES,
  ASSIGNABLE_ROLES,
} from './capabilities.js';

export {
  // Types
  type AuthContext,
  type AuthorizeResult,
  // Functions
  authorize,
  authorizeOrThrow,
  isRegulatorAuth,
  isPrivilegeSensitive,
  // Constants
  PRIVILEGE_SENSITIVE_ACTIONS,
  // Errors
  AuthorizationError,
} from './authorize.js';
