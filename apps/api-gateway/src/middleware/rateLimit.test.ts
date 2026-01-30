import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FastifyRequest, FastifyReply } from 'fastify';
import {
  rateLimitMiddleware,
  RATE_LIMITS,
  clearRateLimitStore,
} from './rateLimit.js';

describe('rateLimitMiddleware', () => {
  let mockRequest: Partial<FastifyRequest>;
  let mockReply: Partial<FastifyReply>;
  let headers: Record<string, string | number>;
  let statusCode: number;
  let sentBody: unknown;

  beforeEach(() => {
    clearRateLimitStore();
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

  it('should allow requests under the limit', async () => {
    await rateLimitMiddleware(
      mockRequest as FastifyRequest,
      mockReply as FastifyReply
    );

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.default.requests);
    expect(headers['X-RateLimit-Remaining']).toBe(RATE_LIMITS.default.requests - 1);
    expect(statusCode).toBe(200);
  });

  it('should block requests over the limit', async () => {
    // Make requests up to and over the limit
    for (let i = 0; i <= RATE_LIMITS.default.requests; i++) {
      await rateLimitMiddleware(
        mockRequest as FastifyRequest,
        mockReply as FastifyReply
      );
    }

    expect(statusCode).toBe(429);
    expect(sentBody).toMatchObject({
      error: 'Too Many Requests',
    });
  });

  it('should use different limits for regulator endpoints', async () => {
    mockRequest.url = '/regulator/periods';

    await rateLimitMiddleware(
      mockRequest as FastifyRequest,
      mockReply as FastifyReply
    );

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.regulator.requests);
  });

  it('should use different limits for evidence endpoints', async () => {
    mockRequest.url = '/periods/123/evidence';

    await rateLimitMiddleware(
      mockRequest as FastifyRequest,
      mockReply as FastifyReply
    );

    expect(headers['X-RateLimit-Limit']).toBe(RATE_LIMITS.evidence.requests);
  });

  it('should skip rate limiting for health check', async () => {
    mockRequest.url = '/health';

    await rateLimitMiddleware(
      mockRequest as FastifyRequest,
      mockReply as FastifyReply
    );

    expect(mockReply.header).not.toHaveBeenCalled();
  });

  it('should track requests per IP', async () => {
    // First IP
    mockRequest.ip = '1.1.1.1';
    await rateLimitMiddleware(
      mockRequest as FastifyRequest,
      mockReply as FastifyReply
    );

    const remainingIp1 = headers['X-RateLimit-Remaining'];

    // Second IP - should have fresh limit
    mockRequest.ip = '2.2.2.2';
    await rateLimitMiddleware(
      mockRequest as FastifyRequest,
      mockReply as FastifyReply
    );

    expect(headers['X-RateLimit-Remaining']).toBe(RATE_LIMITS.default.requests - 1);
  });
});
