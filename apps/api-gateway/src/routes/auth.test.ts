// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';

// Mock loadConfigOrExit before importing routes
vi.mock('@clearcompliance/shared', async (importOriginal) => {
  const original = (await importOriginal()) as Record<string, unknown>;
  return {
    ...original,
    loadConfigOrExit: () => ({
      security: {
        jwtSecret: 'test-jwt-secret-at-least-32-chars-long',
        jwtExpiresIn: '15m',
      },
    }),
  };
});

// Mock AuthService
const mockSignup = vi.fn();
const mockLogin = vi.fn();
const mockValidateCredentials = vi.fn();
const mockGenerateAuthResult = vi.fn();
const mockGenerateMfaSessionToken = vi.fn();
const mockRefreshAccessToken = vi.fn();
const mockRevokeRefreshToken = vi.fn();
const mockGetMe = vi.fn();

vi.mock('../services/authService.js', () => ({
  AuthService: vi.fn().mockImplementation(function () {
    return {
      signup: mockSignup,
      login: mockLogin,
      validateCredentials: mockValidateCredentials,
      generateAuthResult: mockGenerateAuthResult,
      generateMfaSessionToken: mockGenerateMfaSessionToken,
      refreshAccessToken: mockRefreshAccessToken,
      revokeRefreshToken: mockRevokeRefreshToken,
      getMe: mockGetMe,
    };
  }),
  ConflictError: class ConflictError extends Error {
    readonly statusCode = 409;
    constructor(msg: string) {
      super(msg);
      this.name = 'ConflictError';
      Object.setPrototypeOf(this, ConflictError.prototype);
    }
  },
  UnauthorizedError: class UnauthorizedError extends Error {
    readonly statusCode = 401;
    constructor(msg: string) {
      super(msg);
      this.name = 'UnauthorizedError';
      Object.setPrototypeOf(this, UnauthorizedError.prototype);
    }
  },
  TooManyRequestsError: class TooManyRequestsError extends Error {
    readonly statusCode = 429;
    constructor(msg: string) {
      super(msg);
      this.name = 'TooManyRequestsError';
      Object.setPrototypeOf(this, TooManyRequestsError.prototype);
    }
  },
}));

import { authRoutes } from './auth.js';
import { ConflictError, UnauthorizedError } from '../services/authService.js';

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const mockAuthResult = {
  user: { id: 'user-1', email: 'test@example.com', role: 'OWNER', organisationId: 'org-1' },
  organisation: {
    id: 'org-1',
    name: 'Test Org',
    learnModuleEnabled: true,
    wizardCompletedAt: null,
  },
  tokens: { accessToken: 'jwt-access', refreshToken: 'refresh-token' },
};

function createApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  // Add auth middleware for /auth/me
  app.addHook('preHandler', async (request) => {
    if (request.url === '/auth/me') {
      request.auth = { organisationId: 'org-1', userId: 'user-1', role: 'ADMIN' };
    }
  });
  app.register(authRoutes);
  return app;
}

describe('Auth Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  describe('POST /auth/signup', () => {
    it('should return 201 on successful signup', async () => {
      mockSignup.mockResolvedValue(mockAuthResult);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/signup',
        payload: {
          orgName: 'My Company',
          email: 'me@company.com',
          password: 'securepass',
          acceptTerms: true,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.user.email).toBe('test@example.com');
      expect(body.tokens.accessToken).toBe('jwt-access');
      expect(mockSignup).toHaveBeenCalledWith(
        'My Company',
        'me@company.com',
        'securepass',
        expect.any(Object),
      );
    });

    it('should return 409 on duplicate email', async () => {
      mockSignup.mockRejectedValue(new ConflictError('Email exists'));

      const res = await app.inject({
        method: 'POST',
        url: '/auth/signup',
        payload: {
          orgName: 'Org',
          email: 'dupe@test.com',
          password: 'password1',
          acceptTerms: true,
        },
      });

      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Conflict');
    });

    it('should return 400 for invalid email', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/signup',
        payload: { orgName: 'Org', email: 'not-an-email', password: 'password1' },
      });

      expect(res.statusCode).toBe(400);
    });

    it('should return 400 for short password', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/signup',
        payload: { orgName: 'Org', email: 'a@b.com', password: 'short' },
      });

      expect(res.statusCode).toBe(400);
    });

    it('should return 400 when acceptTerms is missing (APP 5 enforcement)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/signup',
        payload: { orgName: 'Org', email: 'noterms@test.com', password: 'password1' },
      });

      expect(res.statusCode).toBe(400);
    });

    it('should return 400 when acceptTerms is false (APP 5 enforcement)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/signup',
        payload: {
          orgName: 'Org',
          email: 'falseterms@test.com',
          password: 'password1',
          acceptTerms: false,
        },
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('POST /auth/login', () => {
    it('should return 200 on successful login (no MFA)', async () => {
      mockValidateCredentials.mockResolvedValue({
        id: 'user-1',
        email: 'user@test.com',
        role: 'OWNER',
        organisationId: 'org-1',
        mfaEnabled: false,
        mfaMethod: null,
      });
      mockGenerateAuthResult.mockResolvedValue(mockAuthResult);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: 'user@test.com', password: 'password123' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.tokens.accessToken).toBe('jwt-access');
    });

    it('should return MFA challenge when MFA is enabled', async () => {
      mockValidateCredentials.mockResolvedValue({
        id: 'user-1',
        email: 'user@test.com',
        role: 'OWNER',
        organisationId: 'org-1',
        mfaEnabled: true,
        mfaMethod: 'TOTP',
      });
      mockGenerateMfaSessionToken.mockReturnValue('mfa-session-jwt');

      const res = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: 'user@test.com', password: 'password123' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.requiresMfa).toBe(true);
      expect(body.mfaSessionToken).toBe('mfa-session-jwt');
      expect(body.mfaMethod).toBe('TOTP');
    });

    it('should return 401 on invalid credentials', async () => {
      mockValidateCredentials.mockRejectedValue(new UnauthorizedError('Invalid email or password'));

      const res = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: 'user@test.com', password: 'wrong' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Unauthorized');
    });
  });

  describe('POST /auth/refresh', () => {
    it('should return 200 with new access token', async () => {
      mockRefreshAccessToken.mockResolvedValue({ accessToken: 'new-jwt' });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
        payload: { refreshToken: 'valid-refresh' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.accessToken).toBe('new-jwt');
    });

    it('should return 401 for invalid refresh token', async () => {
      mockRefreshAccessToken.mockRejectedValue(new UnauthorizedError('Invalid refresh'));

      const res = await app.inject({
        method: 'POST',
        url: '/auth/refresh',
        payload: { refreshToken: 'invalid' },
      });

      expect(res.statusCode).toBe(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('should return 200 and revoke token', async () => {
      mockRevokeRefreshToken.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/logout',
        payload: { refreshToken: 'my-refresh' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.ok).toBe(true);
      expect(mockRevokeRefreshToken).toHaveBeenCalledWith('my-refresh');
    });
  });

  describe('GET /auth/me', () => {
    it('should return user and org info', async () => {
      mockGetMe.mockResolvedValue({
        user: { id: 'user-1', email: 'user@test.com', role: 'ADMIN', organisationId: 'org-1' },
        organisation: {
          id: 'org-1',
          name: 'Test Org',
          learnModuleEnabled: true,
          wizardCompletedAt: null,
        },
      });

      const res = await app.inject({
        method: 'GET',
        url: '/auth/me',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.user.email).toBe('user@test.com');
      expect(body.organisation.name).toBe('Test Org');
    });
  });
});
