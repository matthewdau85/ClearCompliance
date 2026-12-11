// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FastifyRequest, FastifyReply } from 'fastify';

vi.mock('@clearcompliance/shared', async (importOriginal) => {
  const original = (await importOriginal()) as Record<string, unknown>;
  return {
    ...original,
    loadConfigOrExit: () => ({
      nodeEnv: 'staging',
      security: {
        jwtSecret: 'staging-jwt-secret-at-least-32-chars-long',
        jwtExpiresIn: '15m',
      },
    }),
  };
});

const { mockVerifyAccessToken } = vi.hoisted(() => ({ mockVerifyAccessToken: vi.fn() }));
vi.mock('../services/authService.js', () => ({
  verifyAccessTokenStandalone: mockVerifyAccessToken,
}));

import { authMiddleware } from './auth.js';

describe('Staging authentication hardening', () => {
  let statusCode: number;
  let sentBody: unknown;
  let reply: any;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.TRUST_AUTH_HEADERS = 'true';
    statusCode = 200;
    sentBody = undefined;
    reply = {
      status: vi.fn((code: number) => {
        statusCode = code;
        return reply;
      }),
      send: vi.fn((body: unknown) => {
        sentBody = body;
        return reply;
      }),
    };
  });

  it('rejects caller-controlled identity and role headers even when TRUST_AUTH_HEADERS is set', async () => {
    const request = {
      url: '/v1/periods',
      method: 'GET',
      headers: {
        'x-organisation-id': 'victim-org',
        'x-user-id': 'attacker',
        'x-user-role': 'OWNER',
      },
    };

    await authMiddleware(request as unknown as FastifyRequest, reply as FastifyReply);

    expect(statusCode).toBe(401);
    expect(sentBody).toMatchObject({
      error: 'Unauthorized',
      message: expect.stringContaining('disabled in this environment'),
    });
    expect(mockVerifyAccessToken).not.toHaveBeenCalled();
  });
});
