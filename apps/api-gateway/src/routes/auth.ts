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
}
