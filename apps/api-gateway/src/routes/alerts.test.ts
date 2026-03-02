// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { alertsRoutes } from './alerts.js';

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
    alert: {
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

  app.register(alertsRoutes);

  return app;
}

describe('Alert Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /alerts', () => {
    it('returns empty list when no alerts exist', async () => {
      prismaMock.alert.findMany.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/alerts' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.alerts).toEqual([]);
    });

    it('returns alerts with period relation', async () => {
      const mockAlerts = [
        {
          id: 'alert-1',
          organisationId: 'org-1',
          alertType: 'RECONCILIATION_VARIANCE',
          severity: 'WARNING',
          title: 'Under-allocated PAYGW',
          description: 'PAYGW allocation is below threshold',
          acknowledged: false,
          createdAt: new Date().toISOString(),
          period: { periodType: 'QUARTERLY', startDate: '2026-01-01', endDate: '2026-03-31' },
        },
      ];
      prismaMock.alert.findMany.mockResolvedValue(mockAlerts);

      const res = await app.inject({ method: 'GET', url: '/alerts' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.alerts).toHaveLength(1);
      expect(body.alerts[0].alertType).toBe('RECONCILIATION_VARIANCE');
      expect(body.alerts[0].period.periodType).toBe('QUARTERLY');
    });

    it('filters by severity', async () => {
      const res = await app.inject({ method: 'GET', url: '/alerts?severity=CRITICAL' });
      expect(res.statusCode).toBe(200);
      expect(prismaMock.alert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ severity: 'CRITICAL' }),
        }),
      );
    });

    it('filters by acknowledged status', async () => {
      const res = await app.inject({ method: 'GET', url: '/alerts?acknowledged=true' });
      expect(res.statusCode).toBe(200);
      expect(prismaMock.alert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ acknowledged: true }),
        }),
      );
    });

    it('filters by periodId', async () => {
      const res = await app.inject({ method: 'GET', url: '/alerts?periodId=period-1' });
      expect(res.statusCode).toBe(200);
      expect(prismaMock.alert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ periodId: 'period-1' }),
        }),
      );
    });
  });

  describe('GET /alerts/:id', () => {
    it('returns a single alert', async () => {
      const mockAlert = {
        id: 'alert-1',
        organisationId: 'org-1',
        alertType: 'OVERDUE_OBLIGATION',
        severity: 'ERROR',
        title: 'Overdue BAS obligation',
        description: 'BAS obligation is past due date',
        acknowledged: false,
        createdAt: new Date().toISOString(),
        period: { periodType: 'QUARTERLY', startDate: '2026-01-01', endDate: '2026-03-31' },
      };
      prismaMock.alert.findFirst.mockResolvedValue(mockAlert);

      const res = await app.inject({ method: 'GET', url: '/alerts/alert-1' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.alert.id).toBe('alert-1');
      expect(body.alert.alertType).toBe('OVERDUE_OBLIGATION');
    });

    it('returns 404 when alert not found', async () => {
      prismaMock.alert.findFirst.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/alerts/nonexistent' });
      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Not Found');
    });
  });

  describe('POST /alerts/:id/acknowledge', () => {
    it('successfully acknowledges an unacknowledged alert', async () => {
      const mockAlert = {
        id: 'alert-1',
        organisationId: 'org-1',
        acknowledged: false,
      };
      prismaMock.alert.findFirst.mockResolvedValue(mockAlert);

      const updatedAlert = {
        ...mockAlert,
        acknowledged: true,
        acknowledgedAt: new Date().toISOString(),
        acknowledgedByUserId: 'user-1',
        acknowledgementReason: 'Reviewed and accepted risk',
        period: { periodType: 'QUARTERLY', startDate: '2026-01-01', endDate: '2026-03-31' },
      };
      prismaMock.alert.update.mockResolvedValue(updatedAlert);

      const res = await app.inject({
        method: 'POST',
        url: '/alerts/alert-1/acknowledge',
        payload: { reason: 'Reviewed and accepted risk' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.alert.acknowledged).toBe(true);
      expect(body.alert.acknowledgementReason).toBe('Reviewed and accepted risk');
    });

    it('returns 400 when alert is already acknowledged', async () => {
      prismaMock.alert.findFirst.mockResolvedValue({
        id: 'alert-1',
        organisationId: 'org-1',
        acknowledged: true,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/alerts/alert-1/acknowledge',
        payload: { reason: 'Trying again' },
      });
      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('already acknowledged');
    });

    it('returns 404 when alert not found', async () => {
      prismaMock.alert.findFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/alerts/nonexistent/acknowledge',
        payload: { reason: 'Acknowledge' },
      });
      expect(res.statusCode).toBe(404);
    });

    it('rejects when reason is missing', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/alerts/alert-1/acknowledge',
        payload: {},
      });
      // Zod validation error — no error handler registered in test app
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });
  });
});
