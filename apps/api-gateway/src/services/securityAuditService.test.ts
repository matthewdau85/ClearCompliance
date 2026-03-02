// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyRequest } from 'fastify';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }),
}));

import type { SecurityAuditEvent } from './securityAuditService';
import { extractRequestContext, logSecurityEvent } from './securityAuditService';
import type { PrismaClient } from '@prisma/client';

describe('securityAuditService', () => {
  describe('extractRequestContext', () => {
    it('should extract basic request context', () => {
      const request = {
        headers: {
          'user-agent': 'Mozilla/5.0',
          'x-request-id': 'req-123',
        },
        ip: '192.168.1.1',
        url: '/api/periods',
        method: 'GET',
        auth: {
          userId: 'user-123',
          organisationId: 'org-456',
          role: 'ADMIN',
        },
      } as unknown as FastifyRequest;

      const context = extractRequestContext(request);

      expect(context.ipAddress).toBe('192.168.1.1');
      expect(context.userAgent).toBe('Mozilla/5.0');
      expect(context.requestId).toBe('req-123');
      expect(context.endpoint).toBe('/api/periods');
      expect(context.method).toBe('GET');
      expect(context.userId).toBe('user-123');
      expect(context.organisationId).toBe('org-456');
    });

    it('should handle x-forwarded-for header', () => {
      const request = {
        headers: {
          'x-forwarded-for': '10.0.0.1, 192.168.1.1',
          'user-agent': 'Test',
          'x-request-id': 'req-123',
        },
        ip: '127.0.0.1',
        url: '/api/test',
        method: 'POST',
      } as unknown as FastifyRequest;

      const context = extractRequestContext(request);

      expect(context.ipAddress).toBe('10.0.0.1');
    });

    it('should handle missing auth context', () => {
      const request = {
        headers: {},
        ip: '127.0.0.1',
        url: '/health',
        method: 'GET',
      } as unknown as FastifyRequest;

      const context = extractRequestContext(request);

      expect(context.userId).toBeUndefined();
      expect(context.organisationId).toBeUndefined();
    });
  });

  describe('logSecurityEvent', () => {
    let mockPrisma: { securityAuditLog: { create: ReturnType<typeof vi.fn> } };

    beforeEach(() => {
      mockPrisma = {
        securityAuditLog: {
          create: vi.fn().mockResolvedValue({ id: 'event-123' }),
        },
      };
    });

    it('should create a security audit log entry', async () => {
      const event: SecurityAuditEvent = {
        eventType: 'AUTH_SUCCESS',
        severity: 'INFO',
        userId: 'user-123',
        message: 'User logged in',
      };

      await logSecurityEvent(mockPrisma as unknown as PrismaClient, event);

      expect(mockPrisma.securityAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          eventType: 'AUTH_SUCCESS',
          severity: 'INFO',
          userId: 'user-123',
          message: 'User logged in',
        }),
      });
    });

    it('should use defaults for optional fields', async () => {
      const event: SecurityAuditEvent = {
        eventType: 'AUTH_FAILURE',
      };

      await logSecurityEvent(mockPrisma as unknown as PrismaClient, event);

      expect(mockPrisma.securityAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          severity: 'INFO',
          riskScore: 0,
          blocked: false,
        }),
      });
    });

    it('should not throw on database error', async () => {
      mockPrisma.securityAuditLog.create.mockRejectedValue(new Error('DB error'));

      const event: SecurityAuditEvent = {
        eventType: 'AUTH_SUCCESS',
      };

      // Should not throw
      await expect(
        logSecurityEvent(mockPrisma as unknown as PrismaClient, event),
      ).resolves.not.toThrow();
    });
  });
});
