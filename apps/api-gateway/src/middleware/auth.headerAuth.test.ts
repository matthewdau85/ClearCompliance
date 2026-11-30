// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Header-auth allow-list tests (security hardening, Nov 2026).
 *
 * The old gate was "not production", so a staging host with
 * NODE_ENV=staging accepted X-Organisation-Id / X-User-Id headers as
 * authentication — and with TRUST_AUTH_HEADERS=true it trusted
 * X-User-Role straight from the header. These tests pin the new rule:
 * header auth exists ONLY in development and test.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { FastifyRequest, FastifyReply } from 'fastify';

// Mock loadConfigOrExit with a STAGING config (the hole this PR closes).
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

const { mockVerifyAccessToken } = vi.hoisted(() => ({
  mockVerifyAccessToken: vi.fn(),
}));
vi.mock('../services/authService.js', () => ({
  verifyAccessTokenStandalone: mockVerifyAccessToken,
}));

import {
  authMiddleware,
  isHeaderAuthAllowed,
  isTrustHeadersAllowed,
} from './auth.js';

describe('header-auth allow-list', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.TRUST_AUTH_HEADERS;
  });

  afterEach(() => {
    delete process.env.TRUST_AUTH_HEADERS;
  });

  it('allows header auth only in development and test', () => {
    expect(isHeaderAuthAllowed('development')).toBe(true);
    expect(isHeaderAuthAllowed('test')).toBe(true);
    expect(isHeaderAuthAllowed('staging')).toBe(false);
    expect(isHeaderAuthAllowed('production')).toBe(false);
    expect(isHeaderAuthAllowed(undefined)).toBe(false);
    expect(isHeaderAuthAllowed('')).toBe(false);
  });

  it('allows trust-headers only where header auth is allowed', () => {
    process.env.TRUST_AUTH_HEADERS = 'true';
    expect(isTrustHeadersAllowed('development')).toBe(true);
    expect(isTrustHeadersAllowed('test')).toBe(true);
    expect(isTrustHeadersAllowed('staging')).toBe(false);
    expect(isTrustHeadersAllowed('production')).toBe(false);
    process.env.TRUST_AUTH_HEADERS = 'false';
    expect(isTrustHeadersAllowed('development')).toBe(false);
  });

  it('rejects X-header auth on staging (NODE_ENV=staging is not production, but header auth is still off)', async () => {
    let statusCode = 200;
    let sentBody: unknown = null;
    const mockReply = {
      status: vi.fn((code: number) => {
        statusCode = code;
        return mockReply;
      }),
      send: vi.fn((body: unknown) => {
        sentBody = body;
        return mockReply;
      }),
    };
    const mockRequest = {
      url: '/v1/periods',
      method: 'GET',
      headers: {
        'x-organisation-id': 'org-1',
        'x-user-id': 'user-1',
        'x-user-role': 'OWNER',
      },
    };

    await authMiddleware(mockRequest as unknown as FastifyRequest, mockReply as FastifyReply);

    expect(statusCode).toBe(401);
    expect(sentBody).toMatchObject({
      error: 'Unauthorized',
      message: expect.stringContaining('disabled outside development/test'),
    });
    expect((mockRequest as Record<string, unknown>).auth).toBeUndefined();
  });

  it('refuses to start with TRUST_AUTH_HEADERS=true on staging', async () => {
    vi.resetModules();
    process.env.TRUST_AUTH_HEADERS = 'true';
    await expect(import('./auth.js')).rejects.toThrow('TRUST_AUTH_HEADERS');
    delete process.env.TRUST_AUTH_HEADERS;
  });
});
