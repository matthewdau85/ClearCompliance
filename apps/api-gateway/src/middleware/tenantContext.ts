/**
 * Tenant Context Middleware
 *
 * Sets the request-scoped tenant context for both:
 * 1. Prisma middleware (via AsyncLocalStorage in tenantIsolation.ts)
 * 2. PostgreSQL RLS session variable (defense-in-depth)
 *
 * This must run AFTER authentication middleware sets request.auth.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { setTenantContext as setIsolationContext } from './tenantIsolation.js';

/**
 * Sets the tenant context for the current request.
 *
 * Sets AsyncLocalStorage for Prisma middleware tenant isolation,
 * and the PostgreSQL session variable for RLS policies.
 * Failure is fatal — returns 503 to prevent cross-tenant data leaks.
 */
export async function tenantContextMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  // Skip for health check and unauthenticated routes
  if (request.url === '/health' || request.url === '/health/ready' || !request.auth) {
    return;
  }

  const { organisationId } = request.auth;

  if (!organisationId) {
    return;
  }

  // Set the Prisma middleware tenant context (AsyncLocalStorage)
  setIsolationContext(organisationId);

  try {
    // Set the PostgreSQL session variable for RLS (defense-in-depth)
    // Using SET LOCAL ensures it's scoped to the current transaction
    await request.server.prisma.$executeRaw`
      SELECT set_config('app.current_org', ${organisationId}, true)
    `;
  } catch (error) {
    // Tenant context failure is fatal — continuing without it risks cross-tenant data leaks
    request.log.error({ error, organisationId }, 'Failed to set tenant context for RLS');
    return reply.status(503).send({
      error: 'Service Unavailable',
      message: 'Failed to establish tenant context',
    });
  }
}
