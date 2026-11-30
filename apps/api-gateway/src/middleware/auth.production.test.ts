// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Production Auth Hardening Tests
 *
 * Verifies that header-based fallback authentication is impossible
 * when NODE_ENV=production. This is a certification-critical test.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyRequest, FastifyReply } from 'fastify';

// Mock loadConfigOrExit WITH production mode
vi.mock('@clearcompliance/shared', async (importOriginal) => {
  const original = (await importOriginal()) as Record<string, unknown>;
  return {
    ...original,
    loadConfigOrExit: () => ({
      nodeEnv: 'production',
      security: {
        jwtSecret: 'production-jwt-secret-at-least-32-chars-long-for-testing',
        jwtExpiresIn: '15m',
      },
    }),
  };
});

// Mock verifyAccessTokenStandalone
const { mockVerifyAccessToken } = vi.hoisted(() => ({
  mockVerifyAccessToken: vi.fn(),
}));
vi.mock('../services/authService.js', () => ({
  verifyAccessTokenStandalone: mockVerifyAccessToken,
}));

import { authMiddleware } from './auth.js';

describe('Production Auth Hardening', () => {
  let mockReply: any;
  let statusCode: number;
  let sentBody: unknown;

  beforeEach(() => {
    vi.clearAllMocks();
    statusCode = 200;
    sentBody = null;

    mockReply = {
      status: vi.fn((code: number) => {
        statusCode = code;
        return mockReply;
      }),
      send: vi.fn((body: unknown) => {
        sentBody = body;
        return mockReply;
      }),
    };
  });

  it('should reject X-header auth in production and require Bearer token', async () => {
    const mockRequest = {
      url: '/v1/periods',
      method: 'GET',
      headers: {
        'x-organisation-id': 'org-1',
        'x-user-id': 'user-1',
      },
    };

    await authMiddleware(mockRequest as unknown as FastifyRequest, mockReply as FastifyReply);

    expect(statusCode).toBe(401);
    expect(sentBody).toMatchObject({
      error: 'Unauthorized',
      message: expect.stringContaining('disabled outside development/test'),
    });
    expect((mockRequest as any).auth).toBeUndefined();
  });

  it('should reject X-test headers in production', async () => {
    const mockRequest = {
      url: '/v1/periods',
      method: 'GET',
      headers: {
        'x-test-org-id': 'org-1',
        'x-test-user-id': 'user-1',
      },
    };

    await authMiddleware(mockRequest as unknown as FastifyRequest, mockReply as FastifyReply);

    expect(statusCode).toBe(401);
    expect(sentBody).toMatchObject({
      error: 'Unauthorized',
      message: expect.stringContaining('disabled outside development/test'),
    });
  });

  it('should reject requests with no auth at all in production', async () => {
    const mockRequest = {
      url: '/v1/periods',
      method: 'GET',
      headers: {},
    };

    await authMiddleware(mockRequest as unknown as FastifyRequest, mockReply as FastifyReply);

    expect(statusCode).toBe(401);
    expect(sentBody).toMatchObject({ error: 'Unauthorized' });
  });

  it('should still allow valid JWT Bearer tokens in production', async () => {
    mockVerifyAccessToken.mockReturnValue({ sub: 'user-1', org: 'org-1', role: 'ADMIN' });

    const mockRequest: any = {
      url: '/v1/periods',
      method: 'GET',
      headers: { authorization: 'Bearer valid-production-token' },
      server: {
        prisma: {
          user: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'user-1',
              role: 'ADMIN',
              organisationId: 'org-1',
            }),
          },
        },
      },
    };

    await authMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(mockRequest.auth).toEqual({
      organisationId: 'org-1',
      userId: 'user-1',
      role: 'ADMIN',
    });
    expect(mockReply.status).not.toHaveBeenCalled();
  });

  it('should still allow public paths in production', async () => {
    const mockRequest = { url: '/health', headers: {}, method: 'GET' };
    await authMiddleware(mockRequest as unknown as FastifyRequest, mockReply as FastifyReply);
    expect(mockReply.status).not.toHaveBeenCalled();
  });
});
