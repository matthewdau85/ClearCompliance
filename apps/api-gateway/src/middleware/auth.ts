// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Authentication Middleware
 *
 * Dual-mode authentication:
 * 1. JWT Bearer tokens (production)
 * 2. Header-based mock auth (development/testing backward compat)
 *
 * JWT is tried first. If no Authorization header, falls back to
 * X-Organisation-Id / X-User-Id headers.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  type Role,
  type Action,
  authorizeOrThrow,
  loadConfigOrExit,
  isPrivilegeSensitive,
} from '@clearcompliance/shared';
import { verifyAccessTokenStandalone } from '../services/authService.js';
import { setTenantContext, setAccessLevel } from './tenantIsolation.js';

const config = loadConfigOrExit();
const isProduction = config.nodeEnv === 'production';

/**
 * Header-based (mock) auth is allowed ONLY in development and test.
 *
 * SECURITY (Nov 2026): the old gate was "not production", so a staging host
 * with NODE_ENV=staging (or any other non-production value) accepted
 * X-Organisation-Id / X-User-Id headers as authentication — and with
 * TRUST_AUTH_HEADERS=true it trusted X-User-Role straight from the header,
 * a full auth bypass on any host that was not literally NODE_ENV=production.
 * The gate is now an allow-list (development, test), not a denylist.
 */
export function isHeaderAuthAllowed(nodeEnv: string | undefined): boolean {
  return nodeEnv === 'development' || nodeEnv === 'test';
}

/** Trust-headers mode is allowed only where header auth itself is allowed. */
export function isTrustHeadersAllowed(nodeEnv: string | undefined): boolean {
  return process.env.TRUST_AUTH_HEADERS === 'true' && isHeaderAuthAllowed(nodeEnv);
}

// Fail fast at startup: a host that sets TRUST_AUTH_HEADERS=true outside
// development/test is misconfigured (or hostile) — refuse to start rather
// than silently running with an auth bypass.
if (process.env.TRUST_AUTH_HEADERS === 'true' && !isHeaderAuthAllowed(config.nodeEnv)) {
  throw new Error(
    'TRUST_AUTH_HEADERS=true is only allowed when NODE_ENV is development or test. ' +
      `Refusing to start with NODE_ENV=${config.nodeEnv}: header-based auth would be a full auth bypass.`,
  );
}

/** Session inactivity timeout in milliseconds (30 minutes) */
const SESSION_INACTIVITY_MS = 30 * 60 * 1000;

export interface AuthContext {
  organisationId: string;
  userId: string;
  role: Role;
  homeOrgId?: string;
  accessLevel?: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth?: AuthContext;
  }
}

/** Routes that skip authentication entirely */
const PUBLIC_PATHS = ['/health', '/health/ready'];

/** Auth route prefixes that skip authentication (signup, login, refresh, logout, MFA challenge/verify) */
const AUTH_PUBLIC_PREFIXES = [
  '/v1/auth/signup',
  '/v1/auth/login',
  '/v1/auth/refresh',
  '/v1/auth/logout',
  '/v1/auth/mfa/challenge',
  '/v1/auth/mfa/verify',
  '/v1/auth/mfa/recovery',
  '/v1/auth/xero/',
  '/v1/connectors/webhooks/',
  // OAuth callback: hit by the provider's browser redirect, which carries no
  // JWT. It authenticates via the `state` parameter (CSRF) + integration lookup,
  // so it must be public or the connection can never complete (401 on redirect).
  '/v1/connectors/callback/',
  '/v1/xero/launch',
];

/**
 * Authentication middleware — JWT-first with header fallback
 */
export async function authMiddleware(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  // Skip auth for health checks and CORS preflight
  if (PUBLIC_PATHS.includes(request.url) || request.method === 'OPTIONS') {
    return;
  }

  // Skip auth for public auth routes
  if (AUTH_PUBLIC_PREFIXES.some((p) => request.url.startsWith(p))) {
    return;
  }

  // --- Path 1: JWT Bearer token ---
  const authHeader = request.headers['authorization'];
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const jwtSecret = config.security.jwtSecret;

    if (!jwtSecret) {
      // JWT not configured — fall through to header-based auth
    } else {
      try {
        const jwtSecretPrevious = config.security.jwtSecretPrevious;
        const payload = verifyAccessTokenStandalone(token, jwtSecret, jwtSecretPrevious);

        const isAgentSwitched = !!payload.homeOrg && payload.homeOrg !== payload.org;

        if (isAgentSwitched) {
          // Agent on client org: look up user in their home org.
          // Temporarily set tenant context to agent's home org so Prisma
          // middleware allows the query (tenant isolation would otherwise
          // filter by client org and miss the agent's User record).
          setTenantContext(payload.homeOrg!); // Guard above ensures homeOrg is truthy
          const user = await request.server.prisma.user.findUnique({
            where: { id: payload.sub },
            select: { id: true, role: true, organisationId: true },
          });

          if (!user || user.organisationId !== payload.homeOrg) {
            return reply.status(401).send({ error: 'Unauthorized', message: 'User not found' });
          }

          // Set tenant context to the client org for all subsequent queries
          setTenantContext(payload.org);

          request.auth = {
            organisationId: payload.org,
            userId: payload.sub,
            role: user.role as Role,
            homeOrgId: payload.homeOrg,
            accessLevel: payload.accessLevel,
          };
          setAccessLevel(payload.accessLevel ?? null);
        } else {
          // Normal auth: user is on their home org
          setTenantContext(payload.org);

          const user = await request.server.prisma.user.findUnique({
            where: { id: payload.sub },
            select: { id: true, role: true, organisationId: true },
          });

          if (!user || user.organisationId !== payload.org) {
            return reply.status(401).send({ error: 'Unauthorized', message: 'User not found' });
          }

          request.auth = {
            organisationId: payload.org,
            userId: payload.sub,
            role: user.role as Role,
          };
        }

        // Session inactivity check (production only, skip for agents)
        if (isProduction && !request.auth?.homeOrgId) {
          const lastActivity = (
            await request.server.prisma.user.findUnique({
              where: { id: request.auth!.userId },
              select: { lastActivityAt: true },
            })
          )?.lastActivityAt;
          if (lastActivity && Date.now() - lastActivity.getTime() > SESSION_INACTIVITY_MS) {
            return reply.status(401).send({
              error: 'Unauthorized',
              message: 'Session expired due to inactivity. Please log in again.',
            });
          }
        }

        return;
      } catch {
        return reply
          .status(401)
          .send({ error: 'Unauthorized', message: 'Invalid or expired token' });
      }
    }
  }

  // --- Path 2: Header-based mock auth (development/test ONLY) ---
  // SECURITY: Disabled everywhere else — Bearer token is mandatory.
  // The gate is an allow-list (development, test), NOT "not production":
  // a staging host with NODE_ENV=staging must not accept header auth.
  if (!isHeaderAuthAllowed(config.nodeEnv)) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message:
        'Bearer token required. Header-based authentication is disabled outside development/test.',
    });
  }

  const orgId =
    (request.headers['x-organisation-id'] as string) ||
    (request.headers['x-test-org-id'] as string);
  const userId =
    (request.headers['x-user-id'] as string) || (request.headers['x-test-user-id'] as string);

  if (!orgId || !userId) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message:
        'Missing authentication. Provide a Bearer token or X-Organisation-Id / X-User-Id headers.',
    });
  }

  // --- Trust-headers mode: skip DB lookup, trust X-User-Role directly ---
  // SECURITY: Only active when TRUST_AUTH_HEADERS=true AND NODE_ENV is
  // development or test (enforced at startup too — see above). Used by
  // test tooling (user-journey-sim) when no database is available.
  const trustHeaders = isTrustHeadersAllowed(config.nodeEnv);
  if (trustHeaders) {
    const role = (request.headers['x-user-role'] as string) || 'MEMBER';
    setTenantContext(orgId);
    request.auth = { organisationId: orgId, userId, role: role as Role };
    return;
  }

  try {
    // Set tenant context before querying User (tenant-scoped model)
    setTenantContext(orgId);

    const user = await request.server.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, organisationId: true },
    });

    const org = await request.server.prisma.organisation.findUnique({
      where: { id: orgId },
      select: { id: true },
    });

    if (!org) {
      return reply.status(404).send({ error: 'Not Found', message: 'Organisation not found' });
    }

    if (user) {
      if (user.organisationId !== orgId) {
        return reply
          .status(404)
          .send({ error: 'Not Found', message: 'User not found in this organisation' });
      }

      request.auth = {
        organisationId: orgId,
        userId: user.id,
        role: user.role as Role,
      };
    } else {
      return reply.status(401).send({ error: 'Unauthorized', message: 'User not found' });
    }
  } catch (error) {
    request.server.log.error({ err: error }, 'Auth middleware database error');
    return reply
      .status(500)
      .send({ error: 'Internal Server Error', message: 'Authentication service unavailable' });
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
 * Require auth + authorization for a specific action.
 * Throws AuthorizationError (caught by errorHandler) if denied.
 * Logs privilege-sensitive operations for audit trail.
 */
export function requireRole(request: FastifyRequest, action: Action): AuthContext {
  const auth = requireAuth(request);
  authorizeOrThrow(auth, action);

  // Log privilege-sensitive operations
  if (isPrivilegeSensitive(action)) {
    request.server?.log?.info(
      {
        event: 'privilege_check',
        action,
        userId: auth.userId,
        organisationId: auth.organisationId,
        role: auth.role,
        homeOrgId: auth.homeOrgId,
        requestId: request.id,
      },
      `Privilege-sensitive action: ${action} by ${auth.role} user ${auth.userId}`,
    );
  }

  return auth;
}

/**
 * Get auth context (may be undefined)
 */
export function getAuth(request: FastifyRequest): AuthContext | undefined {
  return request.auth;
}

/**
 * Track user activity (onResponse hook) — updates lastActivityAt for inactivity timeout.
 * Fire-and-forget: errors are logged but do not affect the response.
 */
export async function trackActivity(request: FastifyRequest): Promise<void> {
  if (!request.auth?.userId) return;
  try {
    await request.server.prisma.user.update({
      where: { id: request.auth.userId },
      data: { lastActivityAt: new Date() },
    });
  } catch {
    // Non-critical — activity tracking failure should not affect user
  }
}
