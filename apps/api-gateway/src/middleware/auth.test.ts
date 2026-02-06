import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { mockAuthMiddleware, requireAuth, requireRole } from './auth.js';
import { AuthorizationError, Role, Action } from '@clearcompliance/shared';

describe('mockAuthMiddleware', () => {
  let mockRequest: any;
  let mockReply: any;
  let statusCode: number;
  let sentBody: unknown;

  beforeEach(() => {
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

  it('should skip auth for health check', async () => {
    mockRequest = { url: '/health', headers: {} };
    await mockAuthMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    expect(mockReply.status).not.toHaveBeenCalled();
  });

  it('should return 401 when headers missing', async () => {
    mockRequest = { url: '/periods', headers: {} };
    await mockAuthMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    expect(statusCode).toBe(401);
    expect(sentBody).toMatchObject({ error: 'Unauthorized' });
  });

  it('should return 401 when user not found (no ADMIN fallback)', async () => {
    mockRequest = {
      url: '/periods',
      headers: { 'x-organisation-id': 'org-1', 'x-user-id': 'nonexistent' },
      server: {
        prisma: {
          user: { findUnique: vi.fn().mockResolvedValue(null) },
          organisation: { findUnique: vi.fn().mockResolvedValue({ id: 'org-1' }) },
        },
      },
    };
    await mockAuthMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    expect(statusCode).toBe(401);
    expect(sentBody).toMatchObject({
      error: 'Unauthorized',
      message: 'User not found',
    });
    expect(mockRequest.auth).toBeUndefined();
  });

  it('should return 500 on database error (no ADMIN fallback)', async () => {
    mockRequest = {
      url: '/periods',
      headers: { 'x-organisation-id': 'org-1', 'x-user-id': 'user-1' },
      server: {
        prisma: {
          user: { findUnique: vi.fn().mockRejectedValue(new Error('DB down')) },
        },
        log: { error: vi.fn() },
      },
    };
    await mockAuthMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    expect(statusCode).toBe(500);
    expect(sentBody).toMatchObject({
      error: 'Internal Server Error',
      message: 'Authentication service unavailable',
    });
    expect(mockRequest.auth).toBeUndefined();
  });

  it('should return 404 when organisation not found', async () => {
    mockRequest = {
      url: '/periods',
      headers: { 'x-organisation-id': 'org-missing', 'x-user-id': 'user-1' },
      server: {
        prisma: {
          user: {
            findUnique: vi
              .fn()
              .mockResolvedValue({ id: 'user-1', role: 'ADMIN', organisationId: 'org-1' }),
          },
          organisation: { findUnique: vi.fn().mockResolvedValue(null) },
        },
      },
    };
    await mockAuthMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    expect(statusCode).toBe(404);
    expect(sentBody).toMatchObject({ message: 'Organisation not found' });
  });

  it('should return 404 when user belongs to different org', async () => {
    mockRequest = {
      url: '/periods',
      headers: { 'x-organisation-id': 'org-2', 'x-user-id': 'user-1' },
      server: {
        prisma: {
          user: {
            findUnique: vi
              .fn()
              .mockResolvedValue({ id: 'user-1', role: 'ADMIN', organisationId: 'org-1' }),
          },
          organisation: { findUnique: vi.fn().mockResolvedValue({ id: 'org-2' }) },
        },
      },
    };
    await mockAuthMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    expect(statusCode).toBe(404);
    expect(sentBody).toMatchObject({ message: 'User not found in this organisation' });
  });

  it('should set auth context for valid user', async () => {
    mockRequest = {
      url: '/periods',
      headers: { 'x-organisation-id': 'org-1', 'x-user-id': 'user-1' },
      server: {
        prisma: {
          user: {
            findUnique: vi
              .fn()
              .mockResolvedValue({ id: 'user-1', role: 'MEMBER', organisationId: 'org-1' }),
          },
          organisation: { findUnique: vi.fn().mockResolvedValue({ id: 'org-1' }) },
        },
      },
    };
    await mockAuthMiddleware(mockRequest as FastifyRequest, mockReply as FastifyReply);
    expect(mockRequest.auth).toEqual({
      organisationId: 'org-1',
      userId: 'user-1',
      role: 'MEMBER',
    });
  });
});

describe('requireAuth', () => {
  it('should return auth context when present', () => {
    const mockRequest = {
      auth: { organisationId: 'org-1', userId: 'user-1', role: Role.ADMIN },
    } as unknown as FastifyRequest;

    const auth = requireAuth(mockRequest);
    expect(auth.organisationId).toBe('org-1');
    expect(auth.userId).toBe('user-1');
    expect(auth.role).toBe(Role.ADMIN);
  });

  it('should throw when auth context missing', () => {
    const mockRequest = { auth: undefined } as unknown as FastifyRequest;
    expect(() => requireAuth(mockRequest)).toThrow('Auth context not found');
  });
});

describe('requireRole', () => {
  it('should return auth when role has capability', () => {
    const mockRequest = {
      auth: { organisationId: 'org-1', userId: 'user-1', role: Role.ADMIN },
    } as unknown as FastifyRequest;

    const auth = requireRole(mockRequest, Action.PERIOD_CREATE);
    expect(auth.organisationId).toBe('org-1');
  });

  it('should throw AuthorizationError when role lacks capability', () => {
    const mockRequest = {
      auth: { organisationId: 'org-1', userId: 'user-2', role: Role.MEMBER },
    } as unknown as FastifyRequest;

    expect(() => requireRole(mockRequest, Action.PERIOD_CREATE)).toThrow(AuthorizationError);
  });

  it('should throw 403 for MEMBER trying PERIOD_CREATE', () => {
    const mockRequest = {
      auth: { organisationId: 'org-1', userId: 'user-2', role: Role.MEMBER },
    } as unknown as FastifyRequest;

    try {
      requireRole(mockRequest, Action.PERIOD_CREATE);
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(AuthorizationError);
      expect((error as AuthorizationError).statusCode).toBe(403);
    }
  });

  it('should throw 403 for ADMIN trying PERIOD_REOPEN', () => {
    const mockRequest = {
      auth: { organisationId: 'org-1', userId: 'user-1', role: Role.ADMIN },
    } as unknown as FastifyRequest;

    try {
      requireRole(mockRequest, Action.PERIOD_REOPEN);
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(AuthorizationError);
      expect((error as AuthorizationError).statusCode).toBe(403);
    }
  });

  it('should allow OWNER to do PERIOD_REOPEN', () => {
    const mockRequest = {
      auth: { organisationId: 'org-1', userId: 'owner-1', role: Role.OWNER },
    } as unknown as FastifyRequest;

    const auth = requireRole(mockRequest, Action.PERIOD_REOPEN);
    expect(auth.role).toBe(Role.OWNER);
  });

  it('should throw when auth context missing', () => {
    const mockRequest = { auth: undefined } as unknown as FastifyRequest;
    expect(() => requireRole(mockRequest, Action.PERIOD_READ)).toThrow('Auth context not found');
  });
});
