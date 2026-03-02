// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tenant Context Middleware
 *
 * Sets the request-scoped tenant context via AsyncLocalStorage
 * (tenantIsolation.ts), which the Prisma middleware uses to
 * auto-inject organisationId into all tenant-scoped queries.
 *
 * This must run AFTER authentication middleware sets request.auth.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { setTenantContext as setIsolationContext } from './tenantIsolation.js';

/**
 * Sets the tenant context for the current request.
 *
 * Uses AsyncLocalStorage so the Prisma middleware can read the
 * organisationId for automatic tenant isolation on all queries.
 */
export async function tenantContextMiddleware(
  request: FastifyRequest,
  _reply: FastifyReply,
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
}
