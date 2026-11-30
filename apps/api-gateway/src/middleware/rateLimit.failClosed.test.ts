// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Rate-limit fail-closed + TOTP bucket tests (security hardening, Nov 2026).
 *
 * The old Redis store silently returned count 1 forever when Redis was
 * down — rate limiting effectively off, with no alert. These tests prove
 * the middleware now answers 503 instead, and that TOTP verification has
 * its own tight bucket (5/min) instead of sharing the generic 20/min
 * auth bucket.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  rateLimitMiddleware,
  RATE_LIMITS,
  RedisRateLimitStore,
  RateLimitStoreUnavailableError,
  resolveRateLimitCategory,
  setActiveStoreForTesting,
  clearRateLimitStore,
  initRateLimitStore,
  type RateLimitStore,
} from './rateLimit.js';

function makeMocks(url: string) {
  const headers: Record<string, string | number> = {};
  let statusCode = 200;
  let sentBody: unknown = null;
  const mockRequest = {
    url,
    ip: '127.0.0.1',
    headers: {},
  } as unknown as FastifyRequest;
  const mockReply = {
    header: vi.fn((name: string, value: string | number) => {
      headers[name] = value;
      return mockReply as FastifyReply;
    }),
    status: vi.fn((code: number) => {
      statusCode = code;
      return mockReply as FastifyReply;
    }),
    send: vi.fn((body: unknown) => {
      sentBody = body;
      return mockReply as FastifyReply;
    }),
  } as unknown as FastifyReply;
  return {
    mockRequest,
    mockReply,
    headers,
    get statusCode() {
      return statusCode;
    },
    get sentBody() {
      return sentBody;
    },
  };
}

describe('rate-limit fail-closed + TOTP bucket', () => {
  beforeEach(async () => {
    // Back to the default in-memory store before each test.
    initRateLimitStore();
    await clearRateLimitStore();
  });

  afterEach(async () => {
    initRateLimitStore();
    await clearRateLimitStore();
  });

  it('routes TOTP verify/challenge to the totp bucket, not the auth bucket', () => {
    expect(resolveRateLimitCategory('/v1/auth/mfa/verify')).toBe('totp');
    expect(resolveRateLimitCategory('/v1/auth/mfa/challenge')).toBe('totp');
    expect(resolveRateLimitCategory('/v1/auth/login')).toBe('auth');
    expect(resolveRateLimitCategory('/auth/mfa/verify')).toBe('totp');
    // A missing leading slash (e.g. after a prefix strip) must not silently
    // fall through to the default bucket.
    expect(resolveRateLimitCategory('auth/mfa/verify')).toBe('totp');
  });

  it('blocks TOTP verification after 5 attempts per minute', async () => {
    for (let i = 0; i < RATE_LIMITS.totp.requests; i++) {
      const m = makeMocks('/v1/auth/mfa/verify');
      await rateLimitMiddleware(m.mockRequest, m.mockReply);
      expect(m.statusCode).toBe(200);
      expect(m.headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.totp.requests);
    }
    const blocked = makeMocks('/v1/auth/mfa/verify');
    await rateLimitMiddleware(blocked.mockRequest, blocked.mockReply);
    expect(blocked.statusCode).toBe(429);
  });

  it('answers 503 (not unlimited access) when the store is unavailable', async () => {
    const failingStore: RateLimitStore = {
      increment: async () => {
        throw new RateLimitStoreUnavailableError('Redis down (test stub)');
      },
      get: async () => undefined,
      clear: async () => undefined,
      shutdown: () => undefined,
    };
    setActiveStoreForTesting(failingStore);

    const m = makeMocks('/v1/periods');
    await rateLimitMiddleware(m.mockRequest, m.mockReply);

    expect(m.statusCode).toBe(503);
    expect(m.sentBody).toMatchObject({
      error: 'Service Unavailable',
      message: expect.stringContaining('Rate limiting is temporarily unavailable'),
    });
  });

  it('Redis store throws (fail-closed) when Redis is unreachable', async () => {
    // Requires ioredis (a real api-gateway dependency). Points at a port
    // nothing listens on, so the connect fails fast.
    const store = new RedisRateLimitStore('redis://127.0.0.1:6399', 'test-rl:');
    await expect(store.increment('k', 60000)).rejects.toBeInstanceOf(
      RateLimitStoreUnavailableError,
    );
    store.shutdown();
  }, 15000);
});
