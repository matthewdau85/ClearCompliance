// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { securityHeadersMiddleware } from './securityHeaders';

describe('securityHeadersMiddleware', () => {
  let mockRequest: FastifyRequest;
  let mockReply: FastifyReply;
  const headers: Record<string, string> = {};

  beforeEach(() => {
    headers.length = 0;
    Object.keys(headers).forEach((key) => delete headers[key]);

    mockRequest = {} as FastifyRequest;
    mockReply = {
      header: vi.fn((name: string, value: string) => {
        headers[name] = value;
        return mockReply;
      }),
      removeHeader: vi.fn((name: string) => {
        delete headers[name];
        return mockReply;
      }),
    } as unknown as FastifyReply;
  });

  it('should set X-Content-Type-Options header', async () => {
    await securityHeadersMiddleware(mockRequest, mockReply);
    expect(mockReply.header).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
  });

  it('should set X-Frame-Options header to DENY', async () => {
    await securityHeadersMiddleware(mockRequest, mockReply);
    expect(mockReply.header).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
  });

  it('should set X-XSS-Protection header', async () => {
    await securityHeadersMiddleware(mockRequest, mockReply);
    expect(mockReply.header).toHaveBeenCalledWith('X-XSS-Protection', '1; mode=block');
  });

  it('should set Content-Security-Policy header', async () => {
    await securityHeadersMiddleware(mockRequest, mockReply);
    expect(mockReply.header).toHaveBeenCalledWith(
      'Content-Security-Policy',
      expect.stringContaining("default-src 'self'"),
    );
  });

  it('should set Referrer-Policy header', async () => {
    await securityHeadersMiddleware(mockRequest, mockReply);
    expect(mockReply.header).toHaveBeenCalledWith(
      'Referrer-Policy',
      'strict-origin-when-cross-origin',
    );
  });

  it('should set Permissions-Policy header', async () => {
    await securityHeadersMiddleware(mockRequest, mockReply);
    expect(mockReply.header).toHaveBeenCalledWith(
      'Permissions-Policy',
      expect.stringContaining('geolocation=()'),
    );
  });

  it('should set cache control headers', async () => {
    await securityHeadersMiddleware(mockRequest, mockReply);
    expect(mockReply.header).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private',
    );
    expect(mockReply.header).toHaveBeenCalledWith('Pragma', 'no-cache');
    expect(mockReply.header).toHaveBeenCalledWith('Expires', '0');
  });

  it('should remove X-Powered-By header', async () => {
    await securityHeadersMiddleware(mockRequest, mockReply);
    expect(mockReply.removeHeader).toHaveBeenCalledWith('X-Powered-By');
  });

  describe('HSTS header', () => {
    const originalEnv = process.env.NODE_ENV;

    it('should set HSTS header in production', async () => {
      process.env.NODE_ENV = 'production';
      await securityHeadersMiddleware(mockRequest, mockReply);
      expect(mockReply.header).toHaveBeenCalledWith(
        'Strict-Transport-Security',
        expect.stringContaining('max-age=31536000'),
      );
      process.env.NODE_ENV = originalEnv;
    });

    it('should not set HSTS header in development', async () => {
      process.env.NODE_ENV = 'development';
      await securityHeadersMiddleware(mockRequest, mockReply);
      expect(mockReply.header).not.toHaveBeenCalledWith(
        'Strict-Transport-Security',
        expect.anything(),
      );
      process.env.NODE_ENV = originalEnv;
    });
  });
});
