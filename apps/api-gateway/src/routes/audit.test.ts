// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { auditRoutes } from './audit.js';

const mockListAuditLogs = vi.fn();
const mockGetAuditLog = vi.fn();
const mockVerifyChain = vi.fn();

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      listAuditLogs: mockListAuditLogs,
      getAuditLog: mockGetAuditLog,
      verifyChain: mockVerifyChain,
    };
  }),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const MOCK_DATE = new Date('2026-01-15T00:00:00.000Z');
const ORG_ID = 'corg00000000000000001';

function makeAuditLog(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cauditlog00000000001',
    organisationId: ORG_ID,
    entityType: 'Period',
    entityId: 'cperiod0000000000001',
    action: 'CREATE',
    actorUserId: 'cuser0000000000000001',
    metadata: null,
    changes: null,
    previousHash: null,
    currentHash: 'a'.repeat(64),
    requestId: 'req-1',
    createdAt: MOCK_DATE,
    ...overrides,
  };
}

function createApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: 'cuser0000000000000001', role: 'ADMIN' };
  });
  app.register(auditRoutes);
  return app;
}

describe('Audit Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  describe('GET /audit/logs', () => {
    it('returns list of audit logs', async () => {
      const logs = [makeAuditLog(), makeAuditLog({ id: 'cauditlog00000000002', action: 'UPDATE' })];
      mockListAuditLogs.mockResolvedValue(logs);

      const res = await app.inject({ method: 'GET', url: '/audit/logs' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.auditLogs).toHaveLength(2);
      expect(body.auditLogs[0].action).toBe('CREATE');
    });

    it('returns empty list when no logs', async () => {
      mockListAuditLogs.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/audit/logs' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).auditLogs).toEqual([]);
    });

    it('passes query filters to service', async () => {
      mockListAuditLogs.mockResolvedValue([]);

      await app.inject({
        method: 'GET',
        url: '/audit/logs?entityType=Period&entityId=cperiod0000000000001&limit=10&offset=5',
      });

      expect(mockListAuditLogs).toHaveBeenCalledWith(ORG_ID, {
        entityType: 'Period',
        entityId: 'cperiod0000000000001',
        limit: 10,
        offset: 5,
      });
    });
  });

  describe('GET /audit/logs/:auditLogId', () => {
    it('returns a single audit log entry', async () => {
      mockGetAuditLog.mockResolvedValue(makeAuditLog());

      const res = await app.inject({ method: 'GET', url: '/audit/logs/cauditlog00000000001' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.auditLog.id).toBe('cauditlog00000000001');
      expect(body.auditLog.entityType).toBe('Period');
    });

    it('returns 404 when audit log not found', async () => {
      mockGetAuditLog.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/audit/logs/nonexistent' });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('GET /audit/verify', () => {
    it('returns chain verification result when valid', async () => {
      mockVerifyChain.mockResolvedValue({
        valid: true,
        totalEvents: 42,
        verifiedEvents: 42,
      });

      const res = await app.inject({ method: 'GET', url: '/audit/verify' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.valid).toBe(true);
      expect(body.totalEvents).toBe(42);
    });

    it('returns chain verification failure details', async () => {
      mockVerifyChain.mockResolvedValue({
        valid: false,
        totalEvents: 42,
        verifiedEvents: 10,
        brokenAt: {
          eventId: 'cauditlog00000000010',
          expectedHash: 'a'.repeat(64),
          actualHash: 'b'.repeat(64),
        },
      });

      const res = await app.inject({ method: 'GET', url: '/audit/verify' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.valid).toBe(false);
      expect(body.brokenAt.eventId).toBe('cauditlog00000000010');
    });
  });
});
