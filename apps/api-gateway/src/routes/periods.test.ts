// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { periodsRoutes } from './periods.js';

vi.mock('../services/periodService.js', () => ({
  PeriodService: vi.fn().mockImplementation(function () {
    return {
      createSnapshot: vi.fn().mockResolvedValue({
        id: 'csnap000000000000001',
        periodId: 'cperiod0000000000001',
        canonicalManifest: '{}',
        rootHash: 'a'.repeat(64),
        createdAt: new Date().toISOString(),
      }),
    };
  }),
}));

vi.mock('../services/reconciliationService.js', () => ({
  ReconciliationService: vi.fn().mockImplementation(function () {
    return {
      canLockPeriod: vi.fn().mockResolvedValue({ canLock: true }),
      reconcilePeriod: vi.fn().mockResolvedValue({
        periodId: 'cperiod0000000000001',
        status: 'BALANCED',
        canLock: true,
        variances: [],
        totalExpectedCents: 0,
        totalActualCents: 0,
        totalVarianceCents: 0,
        thresholdPercent: 0.01,
        reconciledAt: new Date().toISOString(),
      }),
      recordReconciliation: vi.fn().mockResolvedValue(undefined),
    };
  }),
}));

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(function () {
    return {
      emitAuditEvent: vi.fn().mockResolvedValue(undefined),
    };
  }),
}));

vi.mock('../services/autoSweepService.js', () => ({
  AutoSweepService: vi.fn().mockImplementation(function () {
    return {
      sweep: vi.fn().mockResolvedValue({
        periodId: 'cperiod0000000000001',
        swept: true,
        entriesCreated: 0,
        entryIds: [],
        sweepDetails: [],
      }),
      reverseSweep: vi.fn().mockResolvedValue({ reversed: false, reversalCount: 0 }),
    };
  }),
}));

import { PeriodService } from '../services/periodService.js';
import { ReconciliationService } from '../services/reconciliationService.js';
import { AuditLogService } from '../services/auditLogService.js';

declare module 'fastify' {
  interface FastifyRequest {
    auth?: {
      organisationId: string;
      userId: string;
      role: string;
    };
  }
}

const MOCK_DATE = '2026-01-01T00:00:00.000Z';
const MOCK_DATE_END = '2026-03-31T00:00:00.000Z';

function makePeriod(overrides: Record<string, unknown> = {}) {
  return {
    id: 'cperiod0000000000001',
    organisationId: 'corg00000000000000001',
    periodType: 'QUARTERLY',
    startDate: MOCK_DATE,
    endDate: MOCK_DATE_END,
    status: 'OPEN',
    version: 1,
    createdAt: MOCK_DATE,
    updatedAt: MOCK_DATE,
    ...overrides,
  };
}

function createPrismaMock() {
  const mock = {
    period: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(makePeriod()),
      update: vi.fn().mockResolvedValue(makePeriod()),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    basReturn: {
      findFirst: vi.fn().mockResolvedValue(null),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    ledgerEntry: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({}),
    },
    auditLog: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({}),
    },
    $transaction: vi.fn(),
  };
  // $transaction calls its callback with the mock itself as tx
  mock.$transaction.mockImplementation(async (cb: any) => cb(mock));
  return mock;
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: 'corg00000000000000001',
      userId: 'cuser0000000000000001',
      role,
    };
  });
  app.register(periodsRoutes);
  return app;
}

describe('Period Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  describe('GET /periods', () => {
    it('returns empty list when no periods', async () => {
      prismaMock.period.findMany.mockResolvedValue([]);
      const res = await app.inject({ method: 'GET', url: '/periods' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).periods).toEqual([]);
    });

    it('returns periods for the organisation', async () => {
      prismaMock.period.findMany.mockResolvedValue([makePeriod()]);
      const res = await app.inject({ method: 'GET', url: '/periods' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.periods).toHaveLength(1);
      expect(body.periods[0].periodType).toBe('QUARTERLY');
    });
  });

  describe('POST /periods', () => {
    it('creates a new period', async () => {
      prismaMock.period.create.mockResolvedValue(makePeriod());
      const res = await app.inject({
        method: 'POST',
        url: '/periods',
        payload: {
          periodType: 'QUARTERLY',
          startDate: MOCK_DATE,
          endDate: MOCK_DATE_END,
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.period.status).toBe('OPEN');
    });
  });

  describe('GET /periods/:id', () => {
    it('returns a single period', async () => {
      prismaMock.period.findFirst.mockResolvedValue(makePeriod({ snapshots: [] }));
      const res = await app.inject({ method: 'GET', url: '/periods/cperiod0000000000001' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).period.id).toBe('cperiod0000000000001');
    });

    it('returns 404 when not found', async () => {
      prismaMock.period.findFirst.mockResolvedValue(null);
      const res = await app.inject({ method: 'GET', url: '/periods/nonexistent' });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /periods/:id/lock', () => {
    it('locks an open period', async () => {
      prismaMock.period.findFirst
        .mockResolvedValueOnce(makePeriod({ status: 'OPEN' }))
        .mockResolvedValueOnce(makePeriod({ status: 'LOCKED', lockedAt: MOCK_DATE, version: 2 }));
      prismaMock.period.updateMany.mockResolvedValue({ count: 1 });

      const res = await app.inject({ method: 'POST', url: '/periods/cperiod0000000000001/lock' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.period.status).toBe('LOCKED');
      expect(body.snapshot).toBeDefined();
      expect(body.snapshot.version).toBe(1);
      expect(body.snapshot.canonicalJson).toBe('{}');
    });

    it('returns 404 when period not found', async () => {
      prismaMock.period.findFirst.mockResolvedValue(null);
      const res = await app.inject({ method: 'POST', url: '/periods/nonexistent/lock' });
      expect(res.statusCode).toBe(404);
    });

    it('returns 400 when period is already locked', async () => {
      prismaMock.period.findFirst.mockResolvedValue(makePeriod({ status: 'LOCKED' }));
      const res = await app.inject({ method: 'POST', url: '/periods/cperiod0000000000001/lock' });
      expect(res.statusCode).toBe(400);
    });

    it('returns 422 when reconciliation blocks lock', async () => {
      prismaMock.period.findFirst.mockResolvedValue(makePeriod({ status: 'OPEN' }));
      vi.mocked(ReconciliationService).mockImplementation(function () {
        return {
          reconcilePeriod: vi.fn().mockResolvedValue({
            periodId: 'cperiod0000000000001',
            status: 'UNBALANCED',
            canLock: false,
            lockBlockReason: 'Under-allocated PAYGW',
            variances: [],
            totalExpectedCents: 0,
            totalActualCents: 0,
            totalVarianceCents: 0,
            thresholdPercent: 0.01,
            reconciledAt: new Date().toISOString(),
          }),
        } as any;
      });

      const res = await app.inject({ method: 'POST', url: '/periods/cperiod0000000000001/lock' });
      expect(res.statusCode).toBe(422);
      expect(JSON.parse(res.body).message).toContain('Under-allocated');
    });

    it('allows force lock when reconciliation fails', async () => {
      prismaMock.period.findFirst
        .mockResolvedValueOnce(makePeriod({ status: 'OPEN' }))
        .mockResolvedValueOnce(makePeriod({ status: 'LOCKED', lockedAt: MOCK_DATE, version: 2 }));
      vi.mocked(ReconciliationService).mockImplementation(function () {
        return {
          reconcilePeriod: vi.fn().mockResolvedValue({
            periodId: 'cperiod0000000000001',
            status: 'UNBALANCED',
            canLock: false,
            lockBlockReason: 'Issues',
            variances: [],
            totalExpectedCents: 0,
            totalActualCents: 0,
            totalVarianceCents: 0,
            thresholdPercent: 0.01,
            reconciledAt: new Date().toISOString(),
          }),
          recordReconciliation: vi.fn().mockResolvedValue(undefined),
        } as any;
      });
      prismaMock.period.updateMany.mockResolvedValue({ count: 1 });

      const res = await app.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/lock?force=true',
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).period.status).toBe('LOCKED');
    });
  });

  describe('POST /periods/:id/reopen', () => {
    // PERIOD_REOPEN is OWNER-only
    let ownerApp: FastifyInstance;

    beforeEach(async () => {
      ownerApp = createApp(prismaMock, 'OWNER');
      await ownerApp.ready();
    });

    it('reopens a locked period', async () => {
      prismaMock.period.findFirst
        .mockResolvedValueOnce(makePeriod({ status: 'LOCKED', version: 1 }))
        .mockResolvedValueOnce(makePeriod({ status: 'OPEN', version: 2 }));
      prismaMock.period.updateMany.mockResolvedValue({ count: 1 });

      const res = await ownerApp.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/reopen',
        payload: { reason: 'Correction needed' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.period.status).toBe('OPEN');
      expect(body.reopenReason).toBe('Correction needed');
    });

    it('returns 404 when period not found', async () => {
      prismaMock.period.findFirst.mockResolvedValue(null);
      const res = await ownerApp.inject({
        method: 'POST',
        url: '/periods/nonexistent/reopen',
        payload: { reason: 'Test' },
      });
      expect(res.statusCode).toBe(404);
    });

    it('returns 400 when period is not locked', async () => {
      prismaMock.period.findFirst.mockResolvedValue(makePeriod({ status: 'OPEN' }));
      const res = await ownerApp.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/reopen',
        payload: { reason: 'Test' },
      });
      expect(res.statusCode).toBe(400);
    });

    it('emits audit event on reopen', async () => {
      prismaMock.period.findFirst
        .mockResolvedValueOnce(makePeriod({ status: 'LOCKED', version: 1 }))
        .mockResolvedValueOnce(makePeriod({ status: 'OPEN', version: 2 }));
      prismaMock.period.updateMany.mockResolvedValue({ count: 1 });

      const res = await ownerApp.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/reopen',
        payload: { reason: 'Correction needed' },
      });
      expect(res.statusCode).toBe(200);

      // Verify AuditLogService.emitAuditEvent was called
      const mockInstance = vi.mocked(AuditLogService).mock.results[0]?.value;
      expect(mockInstance.emitAuditEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          entityType: 'Period',
          entityId: 'cperiod0000000000001',
          action: 'UPDATE',
          changes: expect.objectContaining({
            status: { old: 'LOCKED', new: 'OPEN' },
            reason: { old: null, new: 'Correction needed' },
          }),
        }),
      );
    });

    it('returns 409 Conflict when version is stale (concurrent modification)', async () => {
      prismaMock.period.findFirst.mockResolvedValueOnce(
        makePeriod({ status: 'LOCKED', version: 1 }),
      );
      // Simulate concurrent modification: updateMany matches 0 rows
      prismaMock.period.updateMany.mockResolvedValue({ count: 0 });

      const res = await ownerApp.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/reopen',
        payload: { reason: 'Too late' },
      });
      expect(res.statusCode).toBe(409);
      expect(JSON.parse(res.body).error).toBe('Conflict');
      expect(JSON.parse(res.body).message).toContain('concurrently modified');
    });

    it('passes version in updateMany WHERE clause for optimistic locking', async () => {
      prismaMock.period.findFirst
        .mockResolvedValueOnce(makePeriod({ status: 'LOCKED', version: 3 }))
        .mockResolvedValueOnce(makePeriod({ status: 'OPEN', version: 4 }));
      prismaMock.period.updateMany.mockResolvedValue({ count: 1 });

      await ownerApp.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/reopen',
        payload: { reason: 'Test OCC' },
      });

      expect(prismaMock.period.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'cperiod0000000000001',
            version: 3,
            status: 'LOCKED',
          }),
          data: expect.objectContaining({
            status: 'OPEN',
            version: 4,
          }),
        }),
      );
    });
  });

  describe('POST /periods/:id/archive', () => {
    it('should archive a LOCKED period', async () => {
      prismaMock.period.findFirst
        .mockResolvedValueOnce(makePeriod({ status: 'LOCKED' }))
        .mockResolvedValueOnce(makePeriod({ status: 'ARCHIVED', version: 2 }));
      prismaMock.period.updateMany.mockResolvedValue({ count: 1 });

      const res = await app.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/archive',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.period.status).toBe('ARCHIVED');
    });

    it('should reject archiving an OPEN period', async () => {
      prismaMock.period.findFirst.mockResolvedValue(makePeriod({ status: 'OPEN' }));

      const res = await app.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/archive',
      });
      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).message).toContain('OPEN');
    });

    it('should reject archiving an already ARCHIVED period', async () => {
      prismaMock.period.findFirst.mockResolvedValue(makePeriod({ status: 'ARCHIVED' }));

      const res = await app.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/archive',
      });
      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).message).toContain('ARCHIVED');
    });

    it('returns 409 Conflict when version is stale on archive', async () => {
      prismaMock.period.findFirst.mockResolvedValueOnce(
        makePeriod({ status: 'LOCKED', version: 2 }),
      );
      prismaMock.period.updateMany.mockResolvedValue({ count: 0 });

      const res = await app.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/archive',
      });
      expect(res.statusCode).toBe(409);
      expect(JSON.parse(res.body).error).toBe('Conflict');
    });

    it('passes version in updateMany WHERE clause for optimistic locking on archive', async () => {
      prismaMock.period.findFirst
        .mockResolvedValueOnce(makePeriod({ status: 'LOCKED', version: 5 }))
        .mockResolvedValueOnce(makePeriod({ status: 'ARCHIVED', version: 6 }));
      prismaMock.period.updateMany.mockResolvedValue({ count: 1 });

      await app.inject({
        method: 'POST',
        url: '/periods/cperiod0000000000001/archive',
      });

      expect(prismaMock.period.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'cperiod0000000000001',
            version: 5,
            status: 'LOCKED',
          }),
          data: expect.objectContaining({
            status: 'ARCHIVED',
            version: 6,
          }),
        }),
      );
    });
  });
});
