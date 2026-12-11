// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { searchRoutes } from './search.js';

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
    ledgerEntry: { findMany: vi.fn().mockResolvedValue([]) },
    auditLog: { findMany: vi.fn().mockResolvedValue([]) },
    account: { findMany: vi.fn().mockResolvedValue([]) },
    obligation: { findMany: vi.fn().mockResolvedValue([]) },
    alert: { findMany: vi.fn().mockResolvedValue([]) },
    incident: { findMany: vi.fn().mockResolvedValue([]) },
    learnCourse: { findMany: vi.fn().mockResolvedValue([]) },
    learnLesson: { findMany: vi.fn().mockResolvedValue([]) },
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

  app.register(searchRoutes);

  return app;
}

describe('GET /search', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  it('returns 400 when query is missing', async () => {
    const res = await app.inject({ method: 'GET', url: '/search' });
    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('Bad Request');
  });

  it('returns 400 when query is less than 2 characters', async () => {
    const res = await app.inject({ method: 'GET', url: '/search?q=a' });
    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.message).toMatch(/2 characters|fewer than 2/);
  });

  it('returns empty results when nothing matches', async () => {
    const res = await app.inject({ method: 'GET', url: '/search?q=test' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.query).toBe('test');
    expect(body.results).toEqual([]);
    expect(body.totalResults).toBe(0);
  });

  it('searches periods and returns formatted results', async () => {
    prismaMock.period.findMany.mockResolvedValueOnce([
      {
        id: 'period-1',
        periodType: 'QUARTERLY',
        status: 'OPEN',
        version: 1,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-03-31'),
      },
    ]);

    const res = await app.inject({ method: 'GET', url: '/search?q=quart' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    expect(body.results.length).toBeGreaterThan(0);
    const periodResult = body.results.find((r: any) => r.type === 'Period');
    expect(periodResult).toBeDefined();
    expect(periodResult.id).toBe('period-1');
    expect(periodResult.title).toContain('QUARTERLY');
    expect(periodResult.metadata.status).toBe('OPEN');
  });

  it('searches ledger entries with account relation', async () => {
    prismaMock.ledgerEntry.findMany.mockResolvedValueOnce([
      {
        id: 'entry-1',
        entryType: 'FUNDING_ALLOCATED',
        amountCents: 150000,
        description: 'Test funding',
        account: { name: 'Operating Account' },
        period: { id: 'period-1' },
        accountId: 'acc-1',
        periodId: 'period-1',
      },
    ]);

    const res = await app.inject({ method: 'GET', url: '/search?q=funding' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    const entryResult = body.results.find((r: any) => r.type === 'LedgerEntry');
    expect(entryResult).toBeDefined();
    expect(entryResult.title).toContain('FUNDING_ALLOCATED');
    expect(entryResult.title).toContain('$1,500.00');
    expect(entryResult.subtitle).toContain('Operating Account');
  });

  it('searches evidence packs (locked periods with snapshots)', async () => {
    // First call is for regular periods, second is for evidence (locked periods)
    prismaMock.period.findMany
      .mockResolvedValueOnce([]) // periods search
      .mockResolvedValueOnce([
        {
          id: 'period-locked-1',
          periodType: 'QUARTERLY',
          status: 'LOCKED',
          lockedAt: new Date('2026-04-01'),
          snapshots: [{ id: 'snapshot-1', rootHash: 'abc123' }],
        },
      ]); // evidence search

    const res = await app.inject({ method: 'GET', url: '/search?q=quart' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    const evidenceResult = body.results.find((r: any) => r.type === 'EvidencePack');
    expect(evidenceResult).toBeDefined();
    expect(evidenceResult.id).toBe('period-locked-1');
    expect(evidenceResult.title).toContain('Evidence Pack');
    expect(evidenceResult.metadata.snapshotId).toBe('snapshot-1');
  });

  it('searches audit logs by entityType/entityId/action', async () => {
    prismaMock.auditLog.findMany.mockResolvedValueOnce([
      {
        id: 'audit-1',
        entityType: 'Period',
        entityId: 'period-1',
        action: 'LOCK',
        actorUserId: 'user-1',
        createdAt: new Date('2026-04-01T10:00:00Z'),
      },
    ]);

    const res = await app.inject({ method: 'GET', url: '/search?q=lock' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    const auditResult = body.results.find((r: any) => r.type === 'AuditLog');
    expect(auditResult).toBeDefined();
    expect(auditResult.title).toContain('LOCK');
    expect(auditResult.metadata.entityType).toBe('Period');
  });

  it('searches accounts by code and name', async () => {
    prismaMock.account.findMany.mockResolvedValueOnce([
      {
        id: 'acc-1',
        code: 'BAS-PAYGW',
        name: 'PAYGW Holding',
        accountType: 'LIABILITY',
        isDesignatedTaxAccount: true,
      },
    ]);

    const res = await app.inject({ method: 'GET', url: '/search?q=paygw' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    const accountResult = body.results.find((r: any) => r.type === 'Account');
    expect(accountResult).toBeDefined();
    expect(accountResult.title).toContain('BAS-PAYGW');
    expect(accountResult.subtitle).toContain('Tax Account');
  });

  it('filters by types param', async () => {
    prismaMock.period.findMany.mockResolvedValue([
      {
        id: 'period-1',
        periodType: 'QUARTERLY',
        status: 'OPEN',
        version: 1,
        startDate: new Date(),
        endDate: new Date(),
      },
    ]);
    prismaMock.account.findMany.mockResolvedValue([
      {
        id: 'acc-1',
        code: 'TEST',
        name: 'Test Account',
        accountType: 'ASSET',
        isDesignatedTaxAccount: false,
      },
    ]);

    const res = await app.inject({ method: 'GET', url: '/search?q=test&types=Period,Account' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    // Should only have Period and Account results
    const types = body.results.map((r: any) => r.type);
    expect(types.every((t: string) => ['Period', 'Account'].includes(t))).toBe(true);

    // LedgerEntry and AuditLog should NOT have been queried
    expect(prismaMock.ledgerEntry.findMany).not.toHaveBeenCalled();
    expect(prismaMock.auditLog.findMany).not.toHaveBeenCalled();
  });

  it('respects limit param', async () => {
    // Return more items than limit
    // First call: periods, Second call: evidence packs
    prismaMock.period.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 10 }, (_, i) => ({
          id: `period-${i}`,
          periodType: 'QUARTERLY',
          status: 'OPEN',
          version: 1,
          startDate: new Date(),
          endDate: new Date(),
        })),
      )
      .mockResolvedValueOnce([]); // evidence packs

    const res = await app.inject({ method: 'GET', url: '/search?q=quart&limit=3' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);

    expect(body.results.length).toBeLessThanOrEqual(3);
  });
});
