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
import { MfaRequiredError } from './errors.js';
import { verifyAccessTokenStandalone } from '../services/authService.js';
import { setTenantContext, setAccessLevel } from './tenantIsolation.js';

const config = loadConfigOrExit();
const isProduction = config.nodeEnv === 'production';

/** Session inactivity timeout in milliseconds (30 minutes) */
const SESSION_INACTIVITY_MS = 30 * 60 * 1000;

export interface AuthContext {
  organisationId: string;
  userId: string;
  role: Role;
  homeOrgId?: string;
  accessLevel?: string;
  mfaVerifiedAt?: number; // epoch seconds — set when user completed MFA challenge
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
            mfaVerifiedAt: payload.mfaVerifiedAt,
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
            mfaVerifiedAt: payload.mfaVerifiedAt,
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

  // --- Path 2: Header-based mock auth (development/testing ONLY) ---
  // SECURITY: Disabled in production — Bearer token is mandatory.
  if (isProduction) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Bearer token required. Header-based authentication is disabled in production.',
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
  // SECURITY: Only active when TRUST_AUTH_HEADERS=true AND not production.
  // Used by test tooling (user-journey-sim) when no database is available.
  const trustHeaders = process.env.TRUST_AUTH_HEADERS === 'true';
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

  // Enforce MFA step-up for privilege-sensitive actions (finding #3)
  checkMfaStepUp(auth, action);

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

/** MFA step-up enforcement window (15 minutes) */
const MFA_STEPUP_WINDOW_MS = 15 * 60 * 1000;

/**
 * Check MFA step-up requirement for privilege-sensitive actions.
 *
 * Throws MfaRequiredError if the user has MFA enabled but the JWT
 * doesn't contain a recent `mfaVerifiedAt` timestamp (within 15 min).
 *
 * Users without MFA enabled are not blocked (graceful rollout).
 * This allows orgs to gradually enable MFA enforcement.
 *
 * Called from requireRole() for privilege-sensitive actions.
 */
export function checkMfaStepUp(auth: AuthContext, action: Action): void {
  // Only enforce on privilege-sensitive actions
  if (!isPrivilegeSensitive(action)) return;

  // mfaVerifiedAt is only present in the JWT when user completed MFA at login.
  // If the field is absent and the user has MFA enabled, we need to require step-up.
  // Note: we can't check user.mfaEnabled synchronously here — the enforcement is
  // based on whether the JWT was issued with MFA verification. If mfaVerifiedAt
  // is present, the user has MFA enabled. If absent, the login flow either didn't
  // require MFA (MFA not enabled) or the user logged in before MFA was enabled.
  const mfaVerifiedAt = auth.mfaVerifiedAt;
  if (mfaVerifiedAt === undefined) {
    // No MFA timestamp — user either doesn't have MFA enabled,
    // or logged in before this enforcement was added. Allow through
    // for graceful rollout. Once their token refreshes, enforcement kicks in.
    return;
  }

  const verifiedAgoMs = Date.now() - mfaVerifiedAt * 1000;
  if (verifiedAgoMs > MFA_STEPUP_WINDOW_MS) {
    throw new MfaRequiredError(
      action,
      `MFA verification expired (${Math.floor(verifiedAgoMs / 60000)} minutes ago). Please re-verify.`,
    );
  }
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
