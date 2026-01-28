/**
 * Authentication Middleware (Phase A - Mock Implementation)
 *
 * PHASE L will replace this with real JWT auth + RBAC
 * For Phase A testing, returns fake auth context
 */

import { FastifyRequest, FastifyReply } from 'fastify';

export interface AuthContext {
  organisationId: string;
  userId: string;
  role: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

/**
 * Mock authentication middleware for Phase A development
 * Returns a fake auth context for testing
 *
 * TODO Phase L: Replace with real JWT validation and RBAC
 */
export async function mockAuthMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  // Mock auth context - using header for testing convenience
  const orgId = request.headers['x-test-org-id'] as string;
  const userId = request.headers['x-test-user-id'] as string;

  if (!orgId || !userId) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Missing auth headers (x-test-org-id, x-test-user-id)',
    });
  }

  request.auth = {
    organisationId: orgId,
    userId: userId,
    role: 'ADMIN', // Mock role
  };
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
