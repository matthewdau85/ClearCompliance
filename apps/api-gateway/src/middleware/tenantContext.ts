/**
 * Tenant Context Middleware
 *
 * Sets the PostgreSQL session variable for Row-Level Security (RLS).
 * This must run AFTER authentication middleware sets request.auth.
 *
 * The session variable 'app.current_org' is used by RLS policies
 * to enforce multi-tenant data isolation at the database level.
 */

import { FastifyRequest, FastifyReply } from "fastify";
import { Prisma } from "@prisma/client";

/**
 * Sets the tenant context for RLS policies
 *
 * This middleware executes a raw SQL command to set the session variable
 * that PostgreSQL RLS policies use to filter data by organisation.
 */
export async function tenantContextMiddleware(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  // Skip for health check and unauthenticated routes
  if (request.url === "/health" || !request.auth) {
    return;
  }

  const { organisationId } = request.auth;

  if (!organisationId) {
    return;
  }

  try {
    // Set the session variable for RLS
    // Using SET LOCAL ensures it's scoped to the current transaction
    await request.server.prisma.$executeRaw`
      SELECT set_config('app.current_org', ${organisationId}, true)
    `;
  } catch (error) {
    // Log but don't fail - RLS is defense-in-depth
    // Application-level checks are the primary control
    request.log.warn(
      { error, organisationId },
      "Failed to set tenant context for RLS"
    );
  }
}

/**
 * Utility to manually set tenant context (for use in services)
 *
 * Use this when executing queries outside of the request context,
 * such as background jobs or scheduled tasks.
 */
export async function setTenantContext(
  prisma: {
    $executeRaw: (
      query: TemplateStringsArray,
      ...values: unknown[]
    ) => Promise<number>;
  },
  organisationId: string
): Promise<void> {
  await prisma.$executeRaw`
    SELECT set_config('app.current_org', ${organisationId}, true)
  `;
}

/**
 * Utility to clear tenant context
 *
 * Use this when you need to perform cross-tenant operations
 * (e.g., admin tasks, migrations).
 */
export async function clearTenantContext(prisma: {
  $executeRaw: (
    query: TemplateStringsArray,
    ...values: unknown[]
  ) => Promise<number>;
}): Promise<void> {
  await prisma.$executeRaw`
    SELECT set_config('app.current_org', '', true)
  `;
}
