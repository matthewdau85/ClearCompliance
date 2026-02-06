import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { tenantContextMiddleware } from './tenantContext';
import { getTenantContext, setTenantContext } from './tenantIsolation.js';

describe('tenantContextMiddleware', () => {
  let mockRequest: FastifyRequest;
  let mockReply: FastifyReply;
  let mockExecuteRaw: ReturnType<typeof vi.fn>;
  let mockSend: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    setTenantContext(null);
    mockExecuteRaw = vi.fn().mockResolvedValue(1);
    mockSend = vi.fn();

    mockRequest = {
      url: '/api/periods',
      auth: {
        organisationId: 'org-123',
        userId: 'user-456',
        role: 'ADMIN',
      },
      server: {
        prisma: {
          $executeRaw: mockExecuteRaw,
        },
      },
      log: {
        warn: vi.fn(),
        error: vi.fn(),
      },
    } as unknown as FastifyRequest;

    mockReply = {
      status: vi.fn().mockReturnThis(),
      send: mockSend,
    } as unknown as FastifyReply;
  });

  it('should set tenant context when auth is present', async () => {
    await tenantContextMiddleware(mockRequest, mockReply);

    expect(mockExecuteRaw).toHaveBeenCalled();
    expect(getTenantContext()).toBe('org-123');
  });

  it('should set AsyncLocalStorage context for Prisma middleware', async () => {
    await tenantContextMiddleware(mockRequest, mockReply);

    expect(getTenantContext()).toBe('org-123');
  });

  it('should skip health check endpoint', async () => {
    mockRequest.url = '/health';

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(mockExecuteRaw).not.toHaveBeenCalled();
  });

  it('should skip health/ready endpoint', async () => {
    mockRequest.url = '/health/ready';

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(mockExecuteRaw).not.toHaveBeenCalled();
  });

  it('should skip when auth is not present', async () => {
    mockRequest.auth = undefined;

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(mockExecuteRaw).not.toHaveBeenCalled();
  });

  it('should return 503 on DB error (fatal failure)', async () => {
    mockExecuteRaw.mockRejectedValue(new Error('DB error'));

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(mockReply.status).toHaveBeenCalledWith(503);
    expect(mockSend).toHaveBeenCalledWith({
      error: 'Service Unavailable',
      message: 'Failed to establish tenant context',
    });
    expect(mockRequest.log.error).toHaveBeenCalled();
  });

  it('should still set AsyncLocalStorage even if RLS fails', async () => {
    mockExecuteRaw.mockRejectedValue(new Error('DB error'));

    await tenantContextMiddleware(mockRequest, mockReply);

    // AsyncLocalStorage is set before the RLS call
    expect(getTenantContext()).toBe('org-123');
  });
});
