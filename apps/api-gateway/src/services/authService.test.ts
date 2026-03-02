// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { AuthService, ConflictError, UnauthorizedError } from './authService.js';

const JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long';

function createMockPrisma(overrides?: {
  user?: Record<string, ReturnType<typeof vi.fn>>;
  organisation?: Record<string, ReturnType<typeof vi.fn>>;
  refreshToken?: Record<string, ReturnType<typeof vi.fn>>;
  $transaction?: ReturnType<typeof vi.fn>;
  $queryRaw?: ReturnType<typeof vi.fn>;
}): PrismaClient {
  return {
    user: {
      findUnique: overrides?.user?.findUnique ?? vi.fn().mockResolvedValue(null),
      create: overrides?.user?.create ?? vi.fn(),
      update: overrides?.user?.update ?? vi.fn().mockResolvedValue({}),
    },
    organisation: {
      create: overrides?.organisation?.create ?? vi.fn(),
      findUnique: overrides?.organisation?.findUnique ?? vi.fn(),
    },
    refreshToken: {
      create: overrides?.refreshToken?.create ?? vi.fn().mockResolvedValue({}),
      findUnique: overrides?.refreshToken?.findUnique ?? vi.fn().mockResolvedValue(null),
      update: overrides?.refreshToken?.update ?? vi.fn().mockResolvedValue({}),
      updateMany: overrides?.refreshToken?.updateMany ?? vi.fn().mockResolvedValue({ count: 1 }),
    },
    $queryRaw: overrides?.$queryRaw ?? vi.fn().mockResolvedValue([{ count: 0n }]),
    $transaction:
      overrides?.$transaction ??
      vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
        const txPrisma = {
          organisation: {
            create: vi.fn().mockResolvedValue({
              id: 'org-new',
              name: 'Test Org',
              learnModuleEnabled: true,
              wizardCompletedAt: null,
            }),
          },
          user: {
            create: vi.fn().mockResolvedValue({
              id: 'user-new',
              email: 'test@example.com',
              role: 'OWNER',
              organisationId: 'org-new',
              passwordHash: '$2a$12$hashed',
            }),
          },
          account: {
            create: vi.fn().mockResolvedValue({ id: 'acct-new' }),
          },
        };
        return fn(txPrisma);
      }),
  } as unknown as PrismaClient;
}

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaClient;

  describe('signup', () => {
    it('should create org, user, and return tokens', async () => {
      prisma = createMockPrisma();
      service = new AuthService(prisma, JWT_SECRET, '15m', 7);

      const result = await service.signup('Test Org', 'test@example.com', 'password123');

      expect(result.user.email).toBe('test@example.com');
      expect(result.user.role).toBe('OWNER');
      expect(result.organisation.name).toBe('Test Org');
      expect(result.tokens.accessToken).toBeTruthy();
      expect(result.tokens.refreshToken).toBeTruthy();
    });

    it('should throw ConflictError if email already exists', async () => {
      prisma = createMockPrisma({
        $queryRaw: vi.fn().mockResolvedValue([{ count: 1n }]),
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.signup('Org', 'test@example.com', 'pass1234')).rejects.toThrow(
        ConflictError,
      );
    });

    it('should store refresh token hash in database', async () => {
      const createRefresh = vi.fn().mockResolvedValue({});
      prisma = createMockPrisma({
        refreshToken: { create: createRefresh },
      });
      service = new AuthService(prisma, JWT_SECRET, '15m', 7);

      await service.signup('Org', 'new@test.com', 'password123');

      expect(createRefresh).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-new',
            organisationId: 'org-new',
            tokenHash: expect.any(String),
            expiresAt: expect.any(Date),
          }),
        }),
      );
    });
  });

  describe('login', () => {
    it('should return tokens for valid credentials', async () => {
      // bcrypt hash of 'correctpassword'
      const bcrypt = await import('bcryptjs');
      const hash = await bcrypt.hash('correctpassword', 4);

      prisma = createMockPrisma({
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: 'user-1',
            email: 'user@test.com',
            role: 'ADMIN',
            organisationId: 'org-1',
            passwordHash: hash,
          },
        ]),
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'org-1',
            name: 'Test Org',
            learnModuleEnabled: true,
            wizardCompletedAt: null,
          }),
        },
      });
      service = new AuthService(prisma, JWT_SECRET, '15m', 7);

      const result = await service.login('user@test.com', 'correctpassword');

      expect(result.user.id).toBe('user-1');
      expect(result.user.role).toBe('ADMIN');
      expect(result.tokens.accessToken).toBeTruthy();
      expect(result.tokens.refreshToken).toBeTruthy();
    });

    it('should throw UnauthorizedError for non-existent email', async () => {
      prisma = createMockPrisma({
        $queryRaw: vi.fn().mockResolvedValue([]),
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.login('noone@test.com', 'pass')).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError for wrong password', async () => {
      const bcrypt = await import('bcryptjs');
      const hash = await bcrypt.hash('correctpassword', 4);

      prisma = createMockPrisma({
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: 'user-1',
            email: 'user@test.com',
            role: 'ADMIN',
            organisationId: 'org-1',
            passwordHash: hash,
          },
        ]),
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.login('user@test.com', 'wrongpassword')).rejects.toThrow(
        UnauthorizedError,
      );
    });

    it('should throw UnauthorizedError if user has no passwordHash', async () => {
      prisma = createMockPrisma({
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: 'user-1',
            email: 'user@test.com',
            role: 'ADMIN',
            organisationId: 'org-1',
            passwordHash: null,
          },
        ]),
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.login('user@test.com', 'anything')).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError if organisation not found', async () => {
      const bcrypt = await import('bcryptjs');
      const hash = await bcrypt.hash('pass', 4);

      prisma = createMockPrisma({
        $queryRaw: vi.fn().mockResolvedValue([
          {
            id: 'u1',
            email: 'u@test.com',
            role: 'ADMIN',
            organisationId: 'org-missing',
            passwordHash: hash,
          },
        ]),
        organisation: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.login('u@test.com', 'pass')).rejects.toThrow(UnauthorizedError);
    });
  });

  describe('refreshAccessToken', () => {
    it('should return new access token for valid refresh token', async () => {
      const crypto = await import('crypto');
      const rawToken = 'valid-refresh-token';
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      prisma = createMockPrisma({
        refreshToken: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'rt-1',
            tokenHash,
            userId: 'user-1',
            organisationId: 'org-1',
            revokedAt: null,
            expiresAt: new Date(Date.now() + 86400000), // tomorrow
          }),
          update: vi.fn().mockResolvedValue({}),
          create: vi.fn().mockResolvedValue({}),
        },
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'user-1',
            role: 'ADMIN',
            organisationId: 'org-1',
          }),
        },
        $transaction: vi.fn().mockResolvedValue([{}, {}]),
      });
      service = new AuthService(prisma, JWT_SECRET);

      const result = await service.refreshAccessToken(rawToken);
      expect(result.accessToken).toBeTruthy();
      expect(result.refreshToken).toBeTruthy();
      // Verify the old token was revoked (via $transaction)
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('should throw UnauthorizedError for revoked token', async () => {
      const crypto = await import('crypto');
      const rawToken = 'revoked-token';
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      prisma = createMockPrisma({
        refreshToken: {
          findUnique: vi.fn().mockResolvedValue({
            tokenHash,
            userId: 'user-1',
            revokedAt: new Date(), // revoked
            expiresAt: new Date(Date.now() + 86400000),
          }),
        },
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.refreshAccessToken(rawToken)).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError for expired token', async () => {
      const crypto = await import('crypto');
      const rawToken = 'expired-token';
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      prisma = createMockPrisma({
        refreshToken: {
          findUnique: vi.fn().mockResolvedValue({
            tokenHash,
            userId: 'user-1',
            revokedAt: null,
            expiresAt: new Date(Date.now() - 86400000), // yesterday
          }),
        },
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.refreshAccessToken(rawToken)).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError if token not found', async () => {
      prisma = createMockPrisma({
        refreshToken: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.refreshAccessToken('unknown')).rejects.toThrow(UnauthorizedError);
    });
  });

  describe('revokeRefreshToken', () => {
    it('should update revokedAt for the token', async () => {
      const updateMany = vi.fn().mockResolvedValue({ count: 1 });
      prisma = createMockPrisma({
        refreshToken: { updateMany },
      });
      service = new AuthService(prisma, JWT_SECRET);

      await service.revokeRefreshToken('some-token');

      expect(updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ revokedAt: null }),
          data: expect.objectContaining({ revokedAt: expect.any(Date) }),
        }),
      );
    });
  });

  describe('getMe', () => {
    it('should return user and organisation info', async () => {
      prisma = createMockPrisma({
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'user-1',
            email: 'user@test.com',
            role: 'ADMIN',
            organisationId: 'org-1',
          }),
        },
        organisation: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'org-1',
            name: 'Test Org',
            learnModuleEnabled: true,
            wizardCompletedAt: null,
          }),
        },
      });
      service = new AuthService(prisma, JWT_SECRET);

      const result = await service.getMe('user-1', 'org-1');

      expect(result.user.email).toBe('user@test.com');
      expect(result.organisation.name).toBe('Test Org');
    });

    it('should throw UnauthorizedError if user not found', async () => {
      prisma = createMockPrisma({
        user: { findUnique: vi.fn().mockResolvedValue(null) },
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.getMe('noone', 'org-1')).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError if organisation not found', async () => {
      prisma = createMockPrisma({
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'user-1',
            email: 'a@b.com',
            role: 'ADMIN',
            organisationId: 'org-1',
          }),
        },
        organisation: { findUnique: vi.fn().mockResolvedValue(null) },
      });
      service = new AuthService(prisma, JWT_SECRET);

      await expect(service.getMe('user-1', 'org-1')).rejects.toThrow(UnauthorizedError);
    });
  });

  describe('verifyAccessToken', () => {
    it('should verify a valid JWT and return payload', async () => {
      prisma = createMockPrisma();
      service = new AuthService(prisma, JWT_SECRET, '15m', 7);

      // Generate a token first via signup
      const result = await service.signup('Org', 'v@test.com', 'password123');
      const payload = service.verifyAccessToken(result.tokens.accessToken);

      expect(payload.sub).toBe('user-new');
      expect(payload.org).toBe('org-new');
      expect(payload.role).toBe('OWNER');
    });

    it('should round-trip homeOrg and accessLevel in JWT', () => {
      prisma = createMockPrisma();
      service = new AuthService(prisma, JWT_SECRET);

      const token = service.generateAccessToken('user-1', 'client-org', 'AGENT' as any, {
        homeOrg: 'agent-org',
        accessLevel: 'READ_ONLY',
      });
      const payload = service.verifyAccessToken(token);

      expect(payload.sub).toBe('user-1');
      expect(payload.org).toBe('client-org');
      expect(payload.homeOrg).toBe('agent-org');
      expect(payload.accessLevel).toBe('READ_ONLY');
    });

    it('should omit homeOrg/accessLevel when not provided', () => {
      prisma = createMockPrisma();
      service = new AuthService(prisma, JWT_SECRET);

      const token = service.generateAccessToken('user-1', 'org-1', 'OWNER' as any);
      const payload = service.verifyAccessToken(token);

      expect(payload.homeOrg).toBeUndefined();
      expect(payload.accessLevel).toBeUndefined();
    });

    it('should throw UnauthorizedError for invalid token', () => {
      prisma = createMockPrisma();
      service = new AuthService(prisma, JWT_SECRET);

      expect(() => service.verifyAccessToken('invalid.token.here')).toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError for token signed with different secret', async () => {
      prisma = createMockPrisma();
      const service1 = new AuthService(prisma, 'secret-one-is-32-chars-long!!!!!', '15m', 7);
      const service2 = new AuthService(prisma, 'secret-two-is-32-chars-long!!!!!');

      const result = await service1.signup('Org', 'x@test.com', 'password123');

      expect(() => service2.verifyAccessToken(result.tokens.accessToken)).toThrow(
        UnauthorizedError,
      );
    });
  });

  describe('ConflictError', () => {
    it('should have statusCode 409', () => {
      const err = new ConflictError('duplicate');
      expect(err.statusCode).toBe(409);
      expect(err.name).toBe('ConflictError');
      expect(err.message).toBe('duplicate');
    });
  });

  describe('UnauthorizedError', () => {
    it('should have statusCode 401', () => {
      const err = new UnauthorizedError('nope');
      expect(err.statusCode).toBe(401);
      expect(err.name).toBe('UnauthorizedError');
      expect(err.message).toBe('nope');
    });
  });
});
