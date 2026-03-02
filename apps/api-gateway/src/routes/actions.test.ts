// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { actionsRoutes } from './actions.js';

// Mock ReconciliationService before importing
vi.mock('../services/reconciliationService.js', () => ({
  ReconciliationService: vi.fn().mockImplementation(function () {
    return {
      reconcilePeriod: vi.fn().mockResolvedValue({ canLock: true, variances: [] }),
    };
  }),
}));

import { ReconciliationService } from '../services/reconciliationService.js';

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
    period: { findMany: vi.fn().mockResolvedValue([]) },
    evidencePack: { findFirst: vi.fn().mockResolvedValue(null) },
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

  app.register(actionsRoutes);

  return app;
}

describe('GET /next-actions', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;
  let mockReconcilePeriod: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);

    // Setup default reconciliation mock
    mockReconcilePeriod = vi.fn().mockResolvedValue({ canLock: true, variances: [] });
    vi.mocked(ReconciliationService).mockImplementation(function () {
      return {
        reconcilePeriod: mockReconcilePeriod,
      } as any;
    });

    await app.ready();
  });

  it('returns empty actions when no periods exist', async () => {
    prismaMock.period.findMany.mockResolvedValue([]);

    const res = await app.inject({ method: 'GET', url: '/next-actions' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.actions).toEqual([]);
  });

  it('returns high-priority action for open period that cannot lock', async () => {
    prismaMock.period.findMany
      .mockResolvedValueOnce([
        {
          id: 'period-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: new Date('2026-01-01'),
        },
      ])
      .mockResolvedValueOnce([]); // locked periods

    mockReconcilePeriod.mockResolvedValue({
      canLock: false,
      variances: [
        { status: 'UNDER', varianceCents: -5000 },
        { status: 'BALANCED', varianceCents: 0 },
      ],
      lockBlockReason: 'Under-allocated funds',
    });

    const res = await app.inject({ method: 'GET', url: '/next-actions' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    expect(body.actions.length).toBe(1);
    expect(body.actions[0].priority).toBe('high');
    expect(body.actions[0].id).toBe('reconcile-period-1');
    expect(body.actions[0].title).toContain('QUARTERLY');
    expect(body.actions[0].description).toContain('$50.00');
  });

  it('skips open period when reconciliation succeeds', async () => {
    prismaMock.period.findMany
      .mockResolvedValueOnce([
        {
          id: 'period-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: new Date('2026-01-01'),
        },
      ])
      .mockResolvedValueOnce([]); // locked periods

    mockReconcilePeriod.mockResolvedValue({ canLock: true, variances: [] });

    const res = await app.inject({ method: 'GET', url: '/next-actions' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    expect(body.actions).toEqual([]);
  });

  it('returns medium-priority action for locked period without evidence', async () => {
    prismaMock.period.findMany
      .mockResolvedValueOnce([]) // open periods
      .mockResolvedValueOnce([
        {
          id: 'period-locked-1',
          periodType: 'QUARTERLY',
          status: 'LOCKED',
          startDate: new Date('2026-01-01'),
          lockedAt: new Date('2026-04-01'),
          snapshots: [{ id: 'snap-1' }],
        },
      ]);

    prismaMock.evidencePack.findFirst.mockResolvedValue(null); // no evidence

    const res = await app.inject({ method: 'GET', url: '/next-actions' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    expect(body.actions.length).toBe(1);
    expect(body.actions[0].priority).toBe('medium');
    expect(body.actions[0].id).toBe('evidence-period-locked-1');
    expect(body.actions[0].title).toContain('Generate evidence pack');
  });

  it('skips locked period when evidence already exists', async () => {
    prismaMock.period.findMany
      .mockResolvedValueOnce([]) // open periods
      .mockResolvedValueOnce([
        {
          id: 'period-locked-1',
          periodType: 'QUARTERLY',
          status: 'LOCKED',
          startDate: new Date('2026-01-01'),
          lockedAt: new Date('2026-04-01'),
          snapshots: [{ id: 'snap-1' }],
        },
      ]);

    prismaMock.evidencePack.findFirst.mockResolvedValue({ id: 'audit-1' }); // evidence exists

    const res = await app.inject({ method: 'GET', url: '/next-actions' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    expect(body.actions).toEqual([]);
  });

  it('sorts high-priority before medium-priority actions', async () => {
    prismaMock.period.findMany
      .mockResolvedValueOnce([
        {
          id: 'period-open',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: new Date('2026-01-01'),
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'period-locked',
          periodType: 'MONTHLY',
          status: 'LOCKED',
          startDate: new Date('2026-02-01'),
          lockedAt: new Date('2026-03-01'),
          snapshots: [{ id: 'snap-1' }],
        },
      ]);

    mockReconcilePeriod.mockResolvedValue({
      canLock: false,
      variances: [{ status: 'UNDER', varianceCents: -1000 }],
      lockBlockReason: 'Issues found',
    });

    prismaMock.evidencePack.findFirst.mockResolvedValue(null); // no evidence

    const res = await app.inject({ method: 'GET', url: '/next-actions' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    expect(body.actions.length).toBe(2);
    expect(body.actions[0].priority).toBe('high');
    expect(body.actions[1].priority).toBe('medium');
  });

  it('handles reconciliation errors gracefully', async () => {
    prismaMock.period.findMany
      .mockResolvedValueOnce([
        {
          id: 'period-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: new Date('2026-01-01'),
        },
      ])
      .mockResolvedValueOnce([]); // locked periods

    mockReconcilePeriod.mockRejectedValue(new Error('Reconciliation failed'));

    const res = await app.inject({ method: 'GET', url: '/next-actions' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    // Should not crash, just skip the period
    expect(body.actions).toEqual([]);
  });

  it('calculates totalGap from multiple UNDER variances only', async () => {
    prismaMock.period.findMany
      .mockResolvedValueOnce([
        {
          id: 'period-1',
          periodType: 'QUARTERLY',
          status: 'OPEN',
          startDate: new Date('2026-01-01'),
        },
      ])
      .mockResolvedValueOnce([]); // locked periods

    mockReconcilePeriod.mockResolvedValue({
      canLock: false,
      variances: [
        { status: 'UNDER', varianceCents: -3000 },
        { status: 'OVER', varianceCents: 2000 }, // should NOT contribute
        { status: 'UNDER', varianceCents: -7000 },
        { status: 'BALANCED', varianceCents: 0 },
      ],
      lockBlockReason: 'Multiple issues',
    });

    const res = await app.inject({ method: 'GET', url: '/next-actions' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    expect(body.actions.length).toBe(1);
    // Total gap should be 3000 + 7000 = 10000 cents = $100.00
    expect(body.actions[0].description).toContain('$100.00');
  });
});
