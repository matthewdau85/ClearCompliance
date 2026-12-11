// Proprietary and confidential. Unauthorized copying is prohibited.

import type { FastifyRequest, FastifyReply } from 'fastify';
import { RegulatorTokenService } from '../services/regulatorTokenService.js';
import { setTenantContext, setAccessLevel } from './tenantIsolation.js';

declare module 'fastify' {
  interface FastifyRequest {
    regulatorAuth?: {
      tokenId: string;
      organisationId: string;
      tokenName: string;
    };
  }
}

/**
 * Middleware to authenticate regulator requests via Bearer token
 *
 * Expects: Authorization: Bearer rgtr_<token>
 *
 * On success, sets request.regulatorAuth with token info.
 * On failure, returns 401 Unauthorized.
 */
export async function regulatorAuthMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const authHeader = request.headers.authorization;

  if (!authHeader) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Missing Authorization header',
    });
  }

  if (!authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Invalid Authorization header format. Expected: Bearer <token>',
    });
  }

  const token = authHeader.slice(7); // Remove 'Bearer ' prefix

  if (!token.startsWith('rgtr_')) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Invalid token format. Regulator tokens start with rgtr_',
    });
  }

  // Validate the token
  const tokenService = new RegulatorTokenService(request.server.prisma);
  const result = await tokenService.validateToken(token);

  if (!result.valid) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: result.reason ?? 'Invalid token',
    });
  }

  // Bind all resource queries and access logging to the validated token's tenant.
  // Never use caller-supplied organisation or role headers to choose this context.
  setTenantContext(result.token!.organisationId);
  setAccessLevel(null);

  // Set regulator auth context
  request.regulatorAuth = {
    tokenId: result.token!.id,
    organisationId: result.token!.organisationId,
    tokenName: result.token!.name,
  };

  // Record access for audit trail
  const resource = `${request.method} ${request.url}`;
  await tokenService.recordAccess(
    result.token!.id,
    result.token!.organisationId,
    resource,
    request.requestId,
  );
}

/**
 * Helper to require regulator auth and get the context
 */
export function requireRegulatorAuth(request: FastifyRequest): {
  tokenId: string;
  organisationId: string;
  tokenName: string;
} {
  if (!request.regulatorAuth) {
    throw new Error('Regulator auth context not set');
  }
  return request.regulatorAuth;
}
