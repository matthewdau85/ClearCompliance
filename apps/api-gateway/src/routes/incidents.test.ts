// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { incidentsRoutes } from './incidents.js';

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      emitAuditEvent: vi.fn().mockResolvedValue(undefined),
    };
  }),
}));

// Extend FastifyRequest for auth
declare module 'fastify' {
  interface FastifyRequest {
    auth?: {
      organisationId: string;
      userId: string;
      role: string;
    };
  }
}

function createPrismaMock() {
  return {
    incident: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue({}),
    },
  };
}

function createApp(prismaMock: ReturnType<typeof createPrismaMock>): FastifyInstance {
  const app = Fastify();

  app.decorate('prisma', prismaMock);

  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: 'org-1',
      userId: 'user-1',
      role: 'ADMIN',
    };
  });

  app.register(incidentsRoutes);

  return app;
}

describe('Incident Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /incidents', () => {
    it('returns empty list when no incidents exist', async () => {
      prismaMock.incident.findMany.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/incidents' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.incidents).toEqual([]);
    });

    it('returns incidents ordered by severity and creation date', async () => {
      const mockIncidents = [
        {
          id: 'inc-1',
          organisationId: 'org-1',
          incidentType: 'SECURITY_EVENT',
          severity: 'HIGH',
          title: 'Unauthorized access attempt',
          description: 'Multiple failed login attempts detected',
          resolvedAt: null,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'inc-2',
          organisationId: 'org-1',
          incidentType: 'DATA_INTEGRITY_ISSUE',
          severity: 'MEDIUM',
          title: 'Hash mismatch',
          description: 'Audit log hash chain validation failed',
          resolvedAt: null,
          createdAt: new Date().toISOString(),
        },
      ];
      prismaMock.incident.findMany.mockResolvedValue(mockIncidents);

      const res = await app.inject({ method: 'GET', url: '/incidents' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.incidents).toHaveLength(2);
      expect(prismaMock.incident.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
        }),
      );
    });

    it('filters by severity', async () => {
      const res = await app.inject({ method: 'GET', url: '/incidents?severity=HIGH' });
      expect(res.statusCode).toBe(200);
      expect(prismaMock.incident.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ severity: 'HIGH' }),
        }),
      );
    });

    it('filters by resolved status', async () => {
      // z.coerce.boolean() coerces any non-empty string to true,
      // so we just verify the resolvedAt filter is applied
      const res = await app.inject({ method: 'GET', url: '/incidents?resolved=true' });
      expect(res.statusCode).toBe(200);
      expect(prismaMock.incident.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ resolvedAt: { not: null } }),
        }),
      );
    });

    it('filters by incident type', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/incidents?incidentType=SECURITY_EVENT',
      });
      expect(res.statusCode).toBe(200);
      expect(prismaMock.incident.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ incidentType: 'SECURITY_EVENT' }),
        }),
      );
    });
  });

  describe('GET /incidents/:id', () => {
    it('returns a single incident', async () => {
      const mockIncident = {
        id: 'inc-1',
        organisationId: 'org-1',
        incidentType: 'COMPLIANCE_BREACH',
        severity: 'CRITICAL',
        title: 'Period unlocked after submission',
        description: 'A locked period was reopened after BAS submission',
        resolvedAt: null,
        createdAt: new Date().toISOString(),
      };
      prismaMock.incident.findFirst.mockResolvedValue(mockIncident);

      const res = await app.inject({ method: 'GET', url: '/incidents/inc-1' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.incident.id).toBe('inc-1');
      expect(body.incident.severity).toBe('CRITICAL');
    });

    it('returns 404 when incident not found', async () => {
      prismaMock.incident.findFirst.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/incidents/nonexistent' });
      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Not Found');
    });
  });

  describe('POST /incidents/:id/resolve', () => {
    it('successfully resolves an open incident', async () => {
      prismaMock.incident.findFirst.mockResolvedValue({
        id: 'inc-1',
        organisationId: 'org-1',
        resolvedAt: null,
      });

      const updated = {
        id: 'inc-1',
        organisationId: 'org-1',
        resolution: 'IP blocked and user account locked',
        rootCause: 'Brute force attempt from external IP',
        resolvedAt: new Date().toISOString(),
        resolvedByUserId: 'user-1',
      };
      prismaMock.incident.update.mockResolvedValue(updated);

      const res = await app.inject({
        method: 'POST',
        url: '/incidents/inc-1/resolve',
        payload: {
          resolution: 'IP blocked and user account locked',
          rootCause: 'Brute force attempt from external IP',
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.incident.resolution).toBe('IP blocked and user account locked');
      expect(body.incident.resolvedAt).toBeDefined();
    });

    it('returns 400 when incident is already resolved', async () => {
      prismaMock.incident.findFirst.mockResolvedValue({
        id: 'inc-1',
        organisationId: 'org-1',
        resolvedAt: new Date().toISOString(),
      });

      const res = await app.inject({
        method: 'POST',
        url: '/incidents/inc-1/resolve',
        payload: { resolution: 'Resolved again' },
      });
      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('already resolved');
    });

    it('returns 404 when incident not found', async () => {
      prismaMock.incident.findFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/incidents/nonexistent/resolve',
        payload: { resolution: 'Fix applied' },
      });
      expect(res.statusCode).toBe(404);
    });

    it('rejects when resolution is missing', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/incidents/inc-1/resolve',
        payload: {},
      });
      // Zod validation error — no error handler registered in test app
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });
  });
});
