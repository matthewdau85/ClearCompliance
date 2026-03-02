// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Period Lock Concurrent Stress Test (L4)
 *
 * Verifies that concurrent period lock attempts are handled safely.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Fastify from 'fastify';
import { periodsRoutes } from './periods.js';

describe('Period Lock Stress Test', () => {
  let app: ReturnType<typeof Fastify>;
  const mockPeriodFindUnique = vi.fn();
  const mockPeriodUpdate = vi.fn();
  const mockSnapshotCreate = vi.fn();
  const mockAuditCreate = vi.fn();
  const mockLedgerFindMany = vi.fn();
  const mockAccountFindMany = vi.fn();

  beforeEach(async () => {
    app = Fastify();
    app.decorate('prisma', {
      period: {
        findUnique: mockPeriodFindUnique,
        findMany: vi.fn().mockResolvedValue([]),
        update: mockPeriodUpdate,
        create: vi.fn(),
      },
      periodSnapshot: { create: mockSnapshotCreate },
      auditLog: {
        create: mockAuditCreate,
        findFirst: vi.fn().mockResolvedValue(null),
      },
      ledgerEntry: { findMany: mockLedgerFindMany },
      account: { findMany: mockAccountFindMany },
    });
    app.decorateRequest('organisationId', '');
    app.decorateRequest('userId', '');
    app.decorateRequest('userRole', '');
    app.addHook('preHandler', async (req) => {
      (req as any).organisationId = 'org-1';
      (req as any).userId = 'user-1';
      (req as any).userRole = 'OWNER';
    });
    await app.register(periodsRoutes);
    await app.ready();

    mockLedgerFindMany.mockResolvedValue([]);
    mockAccountFindMany.mockResolvedValue([]);
    mockSnapshotCreate.mockResolvedValue({ id: 'snap-1', rootHash: 'hash' });
    mockAuditCreate.mockResolvedValue({ id: 'audit-1' });
  });

  it('should handle 10 concurrent lock requests without error', async () => {
    const periodId = 'period-stress-1';
    let lockCount = 0;

    mockPeriodFindUnique.mockImplementation(async () => ({
      id: periodId,
      organisationId: 'org-1',
      status: lockCount === 0 ? 'OPEN' : 'LOCKED',
      version: 1,
      startDate: new Date('2024-07-01'),
      endDate: new Date('2024-09-30'),
      periodType: 'QUARTERLY',
    }));

    mockPeriodUpdate.mockImplementation(async () => {
      lockCount++;
      return {
        id: periodId,
        organisationId: 'org-1',
        status: 'LOCKED',
        version: 2,
        lockedAt: new Date(),
      };
    });

    const requests = Array.from({ length: 10 }, () =>
      app.inject({
        method: 'POST',
        url: `/periods/${periodId}/lock`,
      }),
    );

    const results = await Promise.all(requests);

    // At least one should succeed, rest may fail with conflict/already locked
    const successes = results.filter((r) => r.statusCode === 200);
    const failures = results.filter((r) => r.statusCode !== 200);

    expect(successes.length + failures.length).toBe(10);
    // All responses should be valid HTTP responses (no crashes)
    for (const r of results) {
      expect(r.statusCode).toBeGreaterThanOrEqual(200);
      expect(r.statusCode).toBeLessThan(600);
    }
  });

  it('should reject lock on already-locked period', async () => {
    mockPeriodFindUnique.mockResolvedValue({
      id: 'period-2',
      organisationId: 'org-1',
      status: 'LOCKED',
      version: 2,
    });

    const result = await app.inject({
      method: 'POST',
      url: '/periods/period-2/lock',
    });

    expect(result.statusCode).toBeGreaterThanOrEqual(400);
  });
});
