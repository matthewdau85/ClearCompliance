/**
 * Authentication Routes
 *
 * Public endpoints for signup, login, token refresh, and logout.
 * Protected endpoint for fetching current user info.
 *
 * POST /auth/signup   — Create organisation + first user
 * POST /auth/login    — Authenticate with email + password
 * POST /auth/refresh  — Refresh access token
 * POST /auth/logout   — Revoke refresh token
 * GET  /auth/me       — Get current user + org (requires JWT)
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { randomBytes, createHash } from 'node:crypto';
import { loadConfigOrExit } from '@clearcompliance/shared';
import { AuthService, ConflictError, UnauthorizedError } from '../services/authService.js';
import { requireAuth } from '../middleware/auth.js';

const config = loadConfigOrExit();

const SignupSchema = z.object({
  orgName: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

function getAuthService(prisma: import('@prisma/client').PrismaClient): AuthService {
  const jwtSecret = config.security.jwtSecret;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required for authentication');
  }
  return new AuthService(
    prisma,
    jwtSecret,
    config.security.jwtExpiresIn,
    7,
    config.security.jwtSecretPrevious,
  );
}

export async function authRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/auth/signup',
    {
      schema: {
        tags: ['auth'],
        summary: 'Create a new organisation and admin user',
        body: {
          type: 'object',
          properties: {
            orgName: { type: 'string' },
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
          },
          required: ['orgName', 'email', 'password'],
        },
      },
    },
    async (request, reply) => {
      const body = SignupSchema.parse(request.body);
      const service = getAuthService(fastify.prisma);

      try {
        const result = await service.signup(body.orgName, body.email, body.password);
        return reply.status(201).send(result);
      } catch (err) {
        if (err instanceof ConflictError) {
          return reply.status(409).send({ error: 'Conflict', message: err.message });
        }
        throw err;
      }
    },
  );

  fastify.post(
    '/auth/login',
    {
      schema: {
        tags: ['auth'],
        summary: 'Authenticate with email and password',
        body: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string' },
          },
          required: ['email', 'password'],
        },
      },
    },
    async (request, reply) => {
      const body = LoginSchema.parse(request.body);
      const service = getAuthService(fastify.prisma);

      try {
        const user = await service.validateCredentials(body.email, body.password);

        // If MFA is enabled, return a challenge instead of full tokens
        if (user.mfaEnabled && user.mfaMethod) {
          const mfaSessionToken = service.generateMfaSessionToken(
            user.id,
            user.organisationId,
            user.role,
          );
          return {
            requiresMfa: true,
            mfaSessionToken,
            mfaMethod: user.mfaMethod,
          };
        }

        const result = await service.generateAuthResult(
          user.id,
          user.email,
          user.role,
          user.organisationId,
        );
        return result;
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          return reply.status(401).send({ error: 'Unauthorized', message: err.message });
        }
        throw err;
      }
    },
  );

  fastify.post(
    '/auth/refresh',
    {
      schema: {
        tags: ['auth'],
        summary: 'Refresh access token using refresh token',
        body: {
          type: 'object',
          properties: { refreshToken: { type: 'string' } },
          required: ['refreshToken'],
        },
      },
    },
    async (request, reply) => {
      const body = RefreshSchema.parse(request.body);
      const service = getAuthService(fastify.prisma);

      try {
        const result = await service.refreshAccessToken(body.refreshToken);
        return result;
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          return reply.status(401).send({ error: 'Unauthorized', message: err.message });
        }
        throw err;
      }
    },
  );

  fastify.post(
    '/auth/logout',
    {
      schema: {
        tags: ['auth'],
        summary: 'Revoke refresh token',
        body: {
          type: 'object',
          properties: { refreshToken: { type: 'string' } },
          required: ['refreshToken'],
        },
      },
    },
    async (request) => {
      const body = RefreshSchema.parse(request.body);
      const service = getAuthService(fastify.prisma);
      await service.revokeRefreshToken(body.refreshToken);
      return { ok: true };
    },
  );

  fastify.get(
    '/auth/me',
    {
      schema: {
        tags: ['auth'],
        summary: 'Get current authenticated user and organisation',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const service = getAuthService(fastify.prisma);
      return service.getMe(auth.userId, auth.organisationId);
    },
  );

  /**
   * POST /auth/change-password
   *
   * Change the current user's password. Requires JWT auth.
   */
  fastify.post(
    '/auth/change-password',
    {
      schema: {
        tags: ['auth'],
        summary: 'Change password for the authenticated user',
        body: {
          type: 'object',
          properties: {
            currentPassword: { type: 'string' },
            newPassword: { type: 'string', minLength: 8 },
          },
          required: ['currentPassword', 'newPassword'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const body = ChangePasswordSchema.parse(request.body);

      const user = await fastify.prisma.user.findUnique({
        where: { id: auth.userId },
      });

      if (!user || !user.passwordHash) {
        return reply.status(404).send({ error: 'Not Found', message: 'User not found' });
      }

      const valid = await bcrypt.compare(body.currentPassword, user.passwordHash);
      if (!valid) {
        return reply
          .status(401)
          .send({ error: 'Unauthorized', message: 'Current password is incorrect' });
      }

      const passwordHash = await bcrypt.hash(body.newPassword, 12);
      await fastify.prisma.user.update({
        where: { id: auth.userId },
        data: { passwordHash },
      });

      return { success: true };
    },
  );

  // =========================================================================
  // Xero SSO (OpenID Connect)
  // =========================================================================

  /** In-memory state store for Xero OAuth PKCE — TTL: 10 minutes */
  const xeroOAuthStates = new Map<
    string,
    { codeVerifier: string; mode: 'login' | 'signup'; redirectUri: string; createdAt: number }
  >();

  // Clean up expired states every 5 minutes
  const XO_TTL = 10 * 60 * 1000;
  setInterval(
    () => {
      const now = Date.now();
      for (const [state, data] of xeroOAuthStates.entries()) {
        if (now - data.createdAt > XO_TTL) {
          xeroOAuthStates.delete(state);
        }
      }
    },
    5 * 60 * 1000,
  ).unref();

  /**
   * POST /auth/xero/authorize — Start Xero SSO flow
   */
  fastify.post(
    '/auth/xero/authorize',
    {
      schema: {
        tags: ['auth'],
        summary: 'Start Xero SSO authorization',
        body: {
          type: 'object',
          properties: {
            mode: { type: 'string', enum: ['login', 'signup'] },
            redirectUri: { type: 'string' },
          },
          required: ['mode', 'redirectUri'],
        },
      },
    },
    async (request, reply) => {
      const { mode, redirectUri } = request.body as {
        mode: 'login' | 'signup';
        redirectUri: string;
      };

      const xeroClientId = config.security.xeroClientId;
      if (!xeroClientId) {
        return reply.status(503).send({ error: 'Xero SSO not configured' });
      }

      // Generate state + PKCE
      const state = randomBytes(32).toString('hex');
      const codeVerifier = randomBytes(64).toString('hex').substring(0, 128);
      const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

      xeroOAuthStates.set(state, { codeVerifier, mode, redirectUri, createdAt: Date.now() });

      const authUrl = new URL('https://login.xero.com/identity/connect/authorize');
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('client_id', xeroClientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('scope', 'openid profile email offline_access');
      authUrl.searchParams.set('state', state);
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');

      return { authorizationUrl: authUrl.toString(), state };
    },
  );

  /**
   * POST /auth/xero/callback — Complete Xero SSO
   */
  fastify.post(
    '/auth/xero/callback',
    {
      schema: {
        tags: ['auth'],
        summary: 'Complete Xero SSO callback',
        body: {
          type: 'object',
          properties: {
            code: { type: 'string' },
            state: { type: 'string' },
            orgName: { type: 'string' },
          },
          required: ['code', 'state'],
        },
      },
    },
    async (request, reply) => {
      const { code, state, orgName } = request.body as {
        code: string;
        state: string;
        orgName?: string;
      };

      const stateData = xeroOAuthStates.get(state);
      if (!stateData) {
        return reply.status(400).send({ error: 'Invalid or expired state parameter' });
      }
      xeroOAuthStates.delete(state);

      const xeroClientId = config.security.xeroClientId!;
      const xeroClientSecret = config.security.xeroClientSecret;
      if (!xeroClientSecret) {
        return reply.status(503).send({ error: 'Xero SSO not configured' });
      }

      // Exchange code for tokens
      const tokenResponse = await fetch('https://identity.xero.com/connect/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(`${xeroClientId}:${xeroClientSecret}`).toString('base64')}`,
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: stateData.redirectUri,
          code_verifier: stateData.codeVerifier,
        }),
      });

      if (!tokenResponse.ok) {
        const errText = await tokenResponse.text();
        fastify.log.error({ error: errText }, 'Xero token exchange failed');
        return reply.status(400).send({ error: 'Token exchange failed' });
      }

      const tokens = (await tokenResponse.json()) as { id_token?: string; access_token: string };

      // Decode ID token to get email (no verification needed — obtained directly from Xero)
      if (!tokens.id_token) {
        return reply.status(400).send({ error: 'No ID token in response' });
      }

      const idTokenParts = tokens.id_token.split('.');
      if (idTokenParts.length !== 3) {
        return reply.status(400).send({ error: 'Invalid ID token format' });
      }

      let idPayload: { email?: string; given_name?: string; family_name?: string };
      try {
        idPayload = JSON.parse(Buffer.from(idTokenParts[1]!, 'base64').toString('utf-8'));
      } catch {
        return reply.status(400).send({ error: 'Failed to decode ID token' });
      }

      const email = idPayload.email;
      if (!email) {
        return reply.status(400).send({ error: 'No email in Xero ID token' });
      }

      const service = getAuthService(fastify.prisma);

      try {
        if (stateData.mode === 'login') {
          // Find user by email (raw SQL to bypass tenant isolation)
          const users = await fastify.prisma.$queryRaw<
            Array<{ id: string; email: string; role: string; organisationId: string }>
          >`SELECT id, email, role, "organisationId" FROM users WHERE email = ${email} LIMIT 1`;

          const user = users[0];
          if (!user) {
            return reply
              .status(404)
              .send({ error: 'No account found with this Xero email. Please sign up first.' });
          }

          return service.generateAuthResult(user.id, user.email, user.role, user.organisationId);
        } else {
          // Signup mode
          if (!orgName) {
            return reply.status(400).send({ error: 'Organisation name is required for signup' });
          }
          return service.signupWithXero(email, orgName);
        }
      } catch (err) {
        if (err instanceof ConflictError) {
          return reply.status(409).send({ error: 'Conflict', message: err.message });
        }
        fastify.log.error({ err }, 'Xero SSO callback error');
        return reply.status(500).send({ error: 'Authentication failed' });
      }
    },
  );
}
