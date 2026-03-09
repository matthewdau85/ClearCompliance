// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { rateLimitMiddleware, RATE_LIMITS, clearRateLimitStore } from './rateLimit.js';

describe('rateLimitMiddleware', () => {
  let mockRequest: Partial<FastifyRequest>;
  let mockReply: Partial<FastifyReply>;
  let headers: Record<string, string | number>;
  let statusCode: number;
  let sentBody: unknown;

  beforeEach(async () => {
    await clearRateLimitStore();
    headers = {};
    statusCode = 200;
    sentBody = null;

    mockRequest = {
      url: '/periods',
      ip: '127.0.0.1',
      headers: {},
    };

    mockReply = {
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
    };
  });

  // -----------------------------------------------------------------------
  // Basic allow / block
  // -----------------------------------------------------------------------

  it('should allow requests under the limit', async () => {
    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.default.requests);
    expect(headers['X-RateLimit-Remaining']).toBe(RATE_LIMITS.default.requests - 1);
    expect(statusCode).toBe(200);
  });

  it('should block requests over the limit', async () => {
    // Make requests up to and over the limit
    for (let i = 0; i <= RATE_LIMITS.default.requests; i++) {
      await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    }

    expect(statusCode).toBe(429);
    expect(sentBody).toMatchObject({
      error: 'Too Many Requests',
    });
  });

  it('should decrement remaining count with each request', async () => {
    const remaining: number[] = [];

    for (let i = 0; i < 5; i++) {
      await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
      remaining.push(headers['X-RateLimit-Remaining'] as number);
    }

    expect(remaining).toEqual([99, 98, 97, 96, 95]);
  });

  // -----------------------------------------------------------------------
  // Category routing via /v1/ prefix
  // -----------------------------------------------------------------------

  it('should use auth limits for /v1/auth/login', async () => {
    mockRequest.url = '/v1/auth/login';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.auth.requests);
    expect(headers['X-RateLimit-Remaining']).toBe(RATE_LIMITS.auth.requests - 1);
  });

  it('should use auth limits for /v1/auth/signup', async () => {
    mockRequest.url = '/v1/auth/signup';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.auth.requests);
  });

  it('should block auth requests after 20', async () => {
    mockRequest.url = '/v1/auth/login';

    for (let i = 0; i <= RATE_LIMITS.auth.requests; i++) {
      await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    }

    expect(statusCode).toBe(429);
  });

  it('should use regulator limits for /v1/regulator/periods', async () => {
    mockRequest.url = '/v1/regulator/periods';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.regulator.requests);
  });

  it('should use evidence limits for /v1/periods/123/evidence', async () => {
    mockRequest.url = '/v1/periods/123/evidence';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.evidence.requests);
  });

  it('should use different limits for regulator endpoints', async () => {
    mockRequest.url = '/regulator/periods';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.regulator.requests);
  });

  it('should use different limits for evidence endpoints', async () => {
    mockRequest.url = '/periods/123/evidence';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.evidence.requests);
  });

  it('should use AI limits for /v1/ai endpoints', async () => {
    mockRequest.url = '/v1/ai/chat';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.ai.requests);
    expect(headers['X-RateLimit-Remaining']).toBe(RATE_LIMITS.ai.requests - 1);
  });

  it('should use AI limits for /ai endpoints without v1 prefix', async () => {
    mockRequest.url = '/ai/anomaly';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.ai.requests);
  });

  it('should block AI requests after 15', async () => {
    mockRequest.url = '/v1/ai/chat';

    for (let i = 0; i <= RATE_LIMITS.ai.requests; i++) {
      await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    }

    expect(statusCode).toBe(429);
  });

  // -----------------------------------------------------------------------
  // Health check exclusion
  // -----------------------------------------------------------------------

  it('should skip rate limiting for /health', async () => {
    mockRequest.url = '/health';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(mockReply.header).not.toHaveBeenCalled();
  });

  it('should rate limit /health/ready (not excluded)', async () => {
    mockRequest.url = '/health/ready';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.default.requests);
  });

  // -----------------------------------------------------------------------
  // IP tracking
  // -----------------------------------------------------------------------

  it('should track requests per IP', async () => {
    // First IP
    mockRequest.ip = '1.1.1.1';
    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    // Second IP - should have fresh limit
    mockRequest.ip = '2.2.2.2';
    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Remaining']).toBe(RATE_LIMITS.default.requests - 1);
  });

  it('should use X-Forwarded-For header for client IP', async () => {
    mockRequest.headers = { 'x-forwarded-for': '10.0.0.1, 192.168.1.1' };
    mockRequest.ip = '127.0.0.1';

    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    const remaining1 = headers['X-RateLimit-Remaining'];

    // Same forwarded IP should share the counter
    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    const remaining2 = headers['X-RateLimit-Remaining'];

    expect(remaining1).toBe(RATE_LIMITS.default.requests - 1);
    expect(remaining2).toBe(RATE_LIMITS.default.requests - 2);
  });

  // -----------------------------------------------------------------------
  // Response headers
  // -----------------------------------------------------------------------

  it('should set X-RateLimit-Reset as a positive number', async () => {
    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['X-RateLimit-Reset']).toBeGreaterThan(0);
  });

  it('should not set Retry-After on normal response', async () => {
    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(headers['Retry-After']).toBeUndefined();
  });

  it('should set Retry-After on 429 response', async () => {
    for (let i = 0; i <= RATE_LIMITS.default.requests; i++) {
      await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    }

    expect(statusCode).toBe(429);
    expect(headers['Retry-After']).toBeDefined();
    expect(headers['Retry-After']).toBeGreaterThan(0);
  });

  it('should include all required fields in 429 response body', async () => {
    for (let i = 0; i <= RATE_LIMITS.default.requests; i++) {
      await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    }

    expect(sentBody).toMatchObject({
      error: 'Too Many Requests',
      message: expect.stringContaining('Rate limit exceeded'),
      retryAfter: expect.any(Number),
    });
  });

  // -----------------------------------------------------------------------
  // Independent category counters
  // -----------------------------------------------------------------------

  it('should track auth and default categories independently', async () => {
    // Exhaust auth limit
    mockRequest.url = '/v1/auth/login';
    for (let i = 0; i <= RATE_LIMITS.auth.requests; i++) {
      await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    }
    expect(statusCode).toBe(429);

    // Reset status tracking
    statusCode = 200;

    // Default category should still work
    mockRequest.url = '/v1/periods';
    await rateLimitMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);

    expect(statusCode).toBe(200);
    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.default.requests);
  });
});
