/**
 * Authentication Middleware (Phase L - RBAC Implementation)
 *
 * Provides mock authentication for development/testing.
 * In production, this would be replaced with JWT validation.
 *
 * Headers for mock auth:
 * - X-Organisation-Id: Organisation context
 * - X-User-Id: User ID (looked up from database)
 *
 * The middleware looks up the user from the database to get the actual role.
 */

import { FastifyRequest, FastifyReply } from 'fastify';
import type { Role } from '@clearcompliance/shared';

export interface AuthContext {
  organisationId: string;
  userId: string;
  role: Role;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

/**
 * Mock authentication middleware
 *
 * Looks up user from database to get actual role.
 * Falls back to ADMIN role if user not found (for backward compatibility).
 */
export async function mockAuthMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  // Skip auth for health check
  if (request.url === '/health') {
    return;
  }

  // Get headers (support both x-organisation-id and x-test-org-id for backward compat)
  const orgId =
    (request.headers['x-organisation-id'] as string) ||
    (request.headers['x-test-org-id'] as string);
  const userId =
    (request.headers['x-user-id'] as string) ||
    (request.headers['x-test-user-id'] as string);

  if (!orgId || !userId) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Missing auth headers (X-Organisation-Id, X-User-Id)',
    });
  }

  // Look up user to verify they exist and get role
  try {
    const user = await request.server.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, organisationId: true },
    });

    // Check organisation exists
    const org = await request.server.prisma.organisation.findUnique({
      where: { id: orgId },
      select: { id: true },
    });

    if (!org) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Organisation not found',
      });
    }

    // If user exists, verify they belong to this org
    if (user) {
      if (user.organisationId !== orgId) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'User not found in this organisation',
        });
      }

      request.auth = {
        organisationId: orgId,
        userId: user.id,
        role: user.role as Role,
      };
    } else {
      // User not found - for backward compatibility in tests, allow with ADMIN role
      // In production, this would return 401
      request.auth = {
        organisationId: orgId,
        userId: userId,
        role: 'ADMIN' as Role,
      };
    }
  } catch {
    // Database error - fail open for tests (closed in production)
    request.auth = {
      organisationId: orgId,
      userId: userId,
      role: 'ADMIN' as Role,
    };
  }
}

/**
 * Require auth context to be present
 */
export function requireAuth(request: FastifyRequest): AuthContext {
  if (!request.auth) {
    throw new Error('Auth context not found - middleware not registered?');
  }
  return request.auth;
}

/**
 * Get auth context (may be undefined)
 */
export function getAuth(request: FastifyRequest): AuthContext | undefined {
  return request.auth;
}
