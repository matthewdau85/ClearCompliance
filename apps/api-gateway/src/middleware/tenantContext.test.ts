// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { tenantContextMiddleware } from './tenantContext';
import { getTenantContext, setTenantContext } from './tenantIsolation.js';

describe('tenantContextMiddleware', () => {
  let mockRequest: FastifyRequest;
  let mockReply: FastifyReply;

  beforeEach(() => {
    mockRequest = {
      url: '/api/periods',
      auth: {
        organisationId: 'org-123',
        userId: 'user-456',
        role: 'ADMIN',
      },
    } as unknown as FastifyRequest;

    mockReply = {} as unknown as FastifyReply;
  });

  it('should set AsyncLocalStorage tenant context when auth is present', async () => {
    setTenantContext(null);
    await tenantContextMiddleware(mockRequest, mockReply);

    expect(getTenantContext()).toBe('org-123');
  });

  it('should skip health check endpoint', async () => {
    setTenantContext(null);
    mockRequest.url = '/health';

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(getTenantContext()).toBeNull();
  });

  it('should skip health/ready endpoint', async () => {
    setTenantContext(null);
    mockRequest.url = '/health/ready';

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(getTenantContext()).toBeNull();
  });

  it('should skip when auth is not present', async () => {
    setTenantContext(null);
    mockRequest.auth = undefined;

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(getTenantContext()).toBeNull();
  });

  it('should skip when organisationId is empty', async () => {
    setTenantContext(null);
    (mockRequest as any).auth.organisationId = '';

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(getTenantContext()).toBeNull();
  });
});
