// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { obligationsRoutes } from './obligations.js';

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
    obligation: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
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

  app.register(obligationsRoutes);

  return app;
}

describe('Obligation Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /obligations', () => {
    it('returns empty list when no obligations exist', async () => {
      prismaMock.obligation.findMany.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/obligations' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.obligations).toEqual([]);
    });

    it('returns obligations with period and evidencePack relations', async () => {
      const mockObligations = [
        {
          id: 'obl-1',
          organisationId: 'org-1',
          obligationType: 'PAYGW_QUARTERLY',
          status: 'PENDING',
          dueDate: '2026-04-28',
          amountCents: 150000,
          period: { periodType: 'QUARTERLY', startDate: '2026-01-01', endDate: '2026-03-31' },
          evidencePack: null,
        },
      ];
      prismaMock.obligation.findMany.mockResolvedValue(mockObligations);

      const res = await app.inject({ method: 'GET', url: '/obligations' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.obligations).toHaveLength(1);
      expect(body.obligations[0].obligationType).toBe('PAYGW_QUARTERLY');
      expect(body.obligations[0].period.periodType).toBe('QUARTERLY');
    });

    it('filters by periodId', async () => {
      const res = await app.inject({ method: 'GET', url: '/obligations?periodId=period-1' });
      expect(res.statusCode).toBe(200);
      expect(prismaMock.obligation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ periodId: 'period-1' }),
        }),
      );
    });

    it('filters by status', async () => {
      const res = await app.inject({ method: 'GET', url: '/obligations?status=PENDING' });
      expect(res.statusCode).toBe(200);
      expect(prismaMock.obligation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'PENDING' }),
        }),
      );
    });
  });

  describe('GET /obligations/:id', () => {
    it('returns a single obligation', async () => {
      const mockObligation = {
        id: 'obl-1',
        organisationId: 'org-1',
        obligationType: 'GST_QUARTERLY',
        status: 'PENDING',
        dueDate: '2026-04-28',
        amountCents: 250000,
        period: { periodType: 'QUARTERLY', startDate: '2026-01-01', endDate: '2026-03-31' },
        evidencePack: { id: 'ep-1', packId: 'pack-123', generatedAt: new Date().toISOString() },
      };
      prismaMock.obligation.findFirst.mockResolvedValue(mockObligation);

      const res = await app.inject({ method: 'GET', url: '/obligations/obl-1' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.obligation.id).toBe('obl-1');
      expect(body.obligation.amountCents).toBe(250000);
    });

    it('returns 404 when obligation not found', async () => {
      prismaMock.obligation.findFirst.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/obligations/nonexistent' });
      expect(res.statusCode).toBe(404);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Not Found');
    });
  });

  describe('POST /obligations/:id/satisfy', () => {
    it('satisfies a PENDING obligation', async () => {
      prismaMock.obligation.findFirst
        .mockResolvedValueOnce({
          id: 'obl-1',
          organisationId: 'org-1',
          status: 'PENDING',
          version: 1,
        })
        .mockResolvedValueOnce({
          id: 'obl-1',
          organisationId: 'org-1',
          status: 'SATISFIED',
          satisfiedAt: new Date().toISOString(),
          satisfiedByUserId: 'user-1',
          version: 2,
          period: { periodType: 'QUARTERLY', startDate: '2026-01-01', endDate: '2026-03-31' },
          evidencePack: null,
        });
      prismaMock.obligation.updateMany.mockResolvedValue({ count: 1 });

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/obl-1/satisfy',
        payload: { version: 1 },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.obligation.status).toBe('SATISFIED');
    });

    it('satisfies an OVERDUE obligation', async () => {
      prismaMock.obligation.findFirst
        .mockResolvedValueOnce({
          id: 'obl-1',
          organisationId: 'org-1',
          status: 'OVERDUE',
          version: 1,
        })
        .mockResolvedValueOnce({
          id: 'obl-1',
          status: 'SATISFIED',
          satisfiedAt: new Date().toISOString(),
          version: 2,
          period: {},
          evidencePack: null,
        });
      prismaMock.obligation.updateMany.mockResolvedValue({ count: 1 });

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/obl-1/satisfy',
        payload: { notes: 'Late payment processed', version: 1 },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.obligation.status).toBe('SATISFIED');
    });

    it('returns 409 on version conflict', async () => {
      prismaMock.obligation.findFirst.mockResolvedValueOnce({
        id: 'obl-1',
        organisationId: 'org-1',
        status: 'PENDING',
        version: 2,
      });
      prismaMock.obligation.updateMany.mockResolvedValue({ count: 0 });

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/obl-1/satisfy',
        payload: { version: 1 },
      });
      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Conflict');
    });

    it('returns 400 for SATISFIED obligation', async () => {
      prismaMock.obligation.findFirst.mockResolvedValue({
        id: 'obl-1',
        organisationId: 'org-1',
        status: 'SATISFIED',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/obl-1/satisfy',
        payload: { version: 1 },
      });
      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('SATISFIED');
    });

    it('returns 400 for WAIVED obligation', async () => {
      prismaMock.obligation.findFirst.mockResolvedValue({
        id: 'obl-1',
        organisationId: 'org-1',
        status: 'WAIVED',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/obl-1/satisfy',
        payload: { version: 1 },
      });
      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('WAIVED');
    });

    it('returns 404 when obligation not found', async () => {
      prismaMock.obligation.findFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/nonexistent/satisfy',
        payload: { version: 1 },
      });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /obligations/:id/waive', () => {
    it('waives a PENDING obligation with reason', async () => {
      prismaMock.obligation.findFirst
        .mockResolvedValueOnce({
          id: 'obl-1',
          organisationId: 'org-1',
          status: 'PENDING',
          version: 1,
        })
        .mockResolvedValueOnce({
          id: 'obl-1',
          status: 'WAIVED',
          notes: 'Exempt for this period',
          version: 2,
          period: { periodType: 'QUARTERLY', startDate: '2026-01-01', endDate: '2026-03-31' },
        });
      prismaMock.obligation.updateMany.mockResolvedValue({ count: 1 });

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/obl-1/waive',
        payload: { reason: 'Exempt for this period', version: 1 },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.obligation.status).toBe('WAIVED');
    });

    it('returns 409 on version conflict', async () => {
      prismaMock.obligation.findFirst.mockResolvedValueOnce({
        id: 'obl-1',
        organisationId: 'org-1',
        status: 'PENDING',
        version: 2,
      });
      prismaMock.obligation.updateMany.mockResolvedValue({ count: 0 });

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/obl-1/waive',
        payload: { reason: 'Stale waive', version: 1 },
      });
      expect(res.statusCode).toBe(409);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Conflict');
    });

    it('returns 400 for SATISFIED obligation', async () => {
      prismaMock.obligation.findFirst.mockResolvedValue({
        id: 'obl-1',
        organisationId: 'org-1',
        status: 'SATISFIED',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/obl-1/waive',
        payload: { reason: 'Want to waive', version: 1 },
      });
      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('SATISFIED');
    });

    it('returns 404 when obligation not found', async () => {
      prismaMock.obligation.findFirst.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/obligations/nonexistent/waive',
        payload: { reason: 'Waive reason', version: 1 },
      });
      expect(res.statusCode).toBe(404);
    });
  });
});

describe('POST /obligations/:id/calculate-gic (PR2 hardening)', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  const overdueObligation = {
    id: 'obl-1',
    organisationId: 'org-1',
    status: 'OVERDUE',
    amountCents: 100000, // $1,000 principal
    dueDate: new Date('2026-10-01T00:00:00Z'),
    period: { periodType: 'QUARTERLY', startDate: new Date('2026-10-01'), endDate: new Date('2026-12-31') },
  };

  it('uses the ATO-published quarterly rate and returns rate + as-at on the figure', async () => {
    prismaMock.obligation.findFirst.mockResolvedValue(overdueObligation);

    const res = await app.inject({
      method: 'POST',
      url: '/obligations/obl-1/calculate-gic',
      payload: { asAtDate: '2026-11-15T00:00:00Z' },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    // Oct–Dec 2026 published GIC: 11.51% annual, 0.03153425% daily
    expect(body.gic.annualRate).toBe(0.1151);
    expect(body.gic.dailyRate).toBe(0.0003153425);
    expect(body.gic.ratePeriod).toEqual({
      effectiveFrom: '2026-10-01',
      effectiveTo: '2026-12-31',
    });
    expect(body.gic.asAt).toBe('2026-11-15');
    expect(body.gic.gicAmountCents).toBeGreaterThan(0);
    expect(body.gic.daysOverdue).toBe(45);
  });

  it('ignores a caller-supplied gicAnnualRate override', async () => {
    prismaMock.obligation.findFirst.mockResolvedValue(overdueObligation);

    const res = await app.inject({
      method: 'POST',
      url: '/obligations/obl-1/calculate-gic',
      payload: { asAtDate: '2026-11-15T00:00:00Z', gicAnnualRate: 0.99 },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    // 99% was asked for; the published 11.51% must be what is charged.
    expect(body.gic.annualRate).toBe(0.1151);
    expect(body.gic.dailyRate).toBe(0.0003153425);
  });

  it('fails closed when the ATO has not published the quarter yet', async () => {
    prismaMock.obligation.findFirst.mockResolvedValue(overdueObligation);

    const res = await app.inject({
      method: 'POST',
      url: '/obligations/obl-1/calculate-gic',
      payload: { asAtDate: '2027-01-15T00:00:00Z' },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.message).toMatch(/No published GIC rate for 2027-01-15/);
    expect(body.message).not.toMatch(/gicAnnualRate/);
  });

  it('still requires an OVERDUE obligation', async () => {
    prismaMock.obligation.findFirst.mockResolvedValue({
      ...overdueObligation,
      status: 'PENDING',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/obligations/obl-1/calculate-gic',
      payload: { asAtDate: '2026-11-15T00:00:00Z' },
    });

    expect(res.statusCode).toBe(400);
  });
});
