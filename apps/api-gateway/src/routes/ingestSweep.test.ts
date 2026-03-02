// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { ingestSweepRoutes } from './ingestSweep.js';

// ── Mock IngestSweepService ─────────────────────────────────────────────────
const mockRunForOrg = vi.fn();
const mockIsDue = vi.fn();

vi.mock('../services/ingestSweepService.js', () => ({
  IngestSweepService: vi.fn().mockImplementation(function () {
    return {
      runForOrg: mockRunForOrg,
      isDue: mockIsDue,
    };
  }),
}));

// ── Type augmentation for test auth ─────────────────────────────────────────
declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';

function createPrismaMock() {
  return {
    organisation: {
      findUnique: vi.fn(),
    },
    ingestSweepLog: {
      findMany: vi.fn(),
    },
  };
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
): FastifyInstance {
  const app = Fastify();

  app.decorate('prisma', prismaMock);

  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role };
  });

  app.register(ingestSweepRoutes);
  return app;
}

describe('Ingest-Sweep Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ===========================================================================
  // POST /ingest-sweep/trigger
  // ===========================================================================

  describe('POST /ingest-sweep/trigger', () => {
    it('returns result for authorized user', async () => {
      prismaMock = createPrismaMock();
      const sweepResult = {
        logId: 'clog0000000000000001',
        organisationId: ORG_ID,
        status: 'SUCCESS',
        integrationsSynced: 2,
        transactionsFetched: 50,
        transactionsImported: 48,
        allocationsCreated: 3,
        totalSweptCents: 150000,
        sweepDetails: [
          { taxType: 'GST', amountCents: 100000, accountCode: 'GST-TRUST' },
          { taxType: 'PAYGW', amountCents: 50000, accountCode: 'PAYGW-TRUST' },
        ],
        errors: [],
        durationMs: 1234,
      };
      mockRunForOrg.mockResolvedValue(sweepResult);

      app = createApp(prismaMock, 'ADMIN');
      await app.ready();

      const res = await app.inject({
        method: 'POST',
        url: '/ingest-sweep/trigger',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.result).toBeDefined();
      expect(body.result.status).toBe('SUCCESS');
      expect(body.result.integrationsSynced).toBe(2);
      expect(body.result.transactionsImported).toBe(48);
      expect(mockRunForOrg).toHaveBeenCalledWith(ORG_ID, 'MANUAL');
    });

    it('requires CONNECTOR_CREATE permission', async () => {
      prismaMock = createPrismaMock();
      app = createApp(prismaMock, 'MEMBER');
      await app.ready();

      const res = await app.inject({
        method: 'POST',
        url: '/ingest-sweep/trigger',
      });

      expect(res.statusCode).toBe(403);
      expect(mockRunForOrg).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // GET /ingest-sweep/status
  // ===========================================================================

  describe('GET /ingest-sweep/status', () => {
    it('returns config with autoIngestEnabled, sweepFrequency, etc.', async () => {
      prismaMock = createPrismaMock();
      const lastIngest = new Date('2026-02-10T00:00:00.000Z');
      prismaMock.organisation.findUnique.mockResolvedValue({
        autoIngestEnabled: true,
        sweepFrequency: 'WEEKLY',
        enabledTaxTypes: ['GST', 'PAYGW'],
        lastIngestAt: lastIngest,
      });
      mockIsDue.mockReturnValue(false);

      app = createApp(prismaMock, 'ADMIN');
      await app.ready();

      const res = await app.inject({
        method: 'GET',
        url: '/ingest-sweep/status',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.autoIngestEnabled).toBe(true);
      expect(body.sweepFrequency).toBe('WEEKLY');
      expect(body.enabledTaxTypes).toEqual(['GST', 'PAYGW']);
      expect(body.lastIngestAt).toBe('2026-02-10T00:00:00.000Z');
      expect(body.isDue).toBe(false);
      expect(body.nextRunAt).toBeDefined();
    });

    it('returns nextRunAt as null when autoIngestEnabled is false', async () => {
      prismaMock = createPrismaMock();
      prismaMock.organisation.findUnique.mockResolvedValue({
        autoIngestEnabled: false,
        sweepFrequency: 'MONTHLY',
        enabledTaxTypes: [],
        lastIngestAt: new Date('2026-02-01T00:00:00.000Z'),
      });
      mockIsDue.mockReturnValue(true);

      app = createApp(prismaMock, 'ADMIN');
      await app.ready();

      const res = await app.inject({
        method: 'GET',
        url: '/ingest-sweep/status',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.autoIngestEnabled).toBe(false);
      expect(body.nextRunAt).toBeNull();
    });

    it('requires CONNECTOR_READ permission', async () => {
      prismaMock = createPrismaMock();
      app = createApp(prismaMock, 'REGULATOR_READONLY');
      await app.ready();

      const res = await app.inject({
        method: 'GET',
        url: '/ingest-sweep/status',
      });

      expect(res.statusCode).toBe(403);
      expect(prismaMock.organisation.findUnique).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // GET /ingest-sweep/history
  // ===========================================================================

  describe('GET /ingest-sweep/history', () => {
    it('returns paginated logs', async () => {
      prismaMock = createPrismaMock();
      const mockLogs = [
        {
          id: 'clog0000000000000001',
          organisationId: ORG_ID,
          triggeredBy: 'MANUAL',
          status: 'SUCCESS',
          integrationsSynced: 2,
          transactionsFetched: 50,
          transactionsImported: 48,
          allocationsCreated: 3,
          totalSweptCents: 150000,
          startedAt: new Date('2026-02-14T10:00:00.000Z'),
          completedAt: new Date('2026-02-14T10:00:01.234Z'),
          durationMs: 1234,
        },
        {
          id: 'clog0000000000000002',
          organisationId: ORG_ID,
          triggeredBy: 'SCHEDULED',
          status: 'PARTIAL',
          integrationsSynced: 1,
          transactionsFetched: 20,
          transactionsImported: 18,
          allocationsCreated: 1,
          totalSweptCents: 50000,
          startedAt: new Date('2026-02-13T10:00:00.000Z'),
          completedAt: new Date('2026-02-13T10:00:02.000Z'),
          durationMs: 2000,
        },
      ];
      prismaMock.ingestSweepLog.findMany.mockResolvedValue(mockLogs);

      app = createApp(prismaMock, 'ADMIN');
      await app.ready();

      const res = await app.inject({
        method: 'GET',
        url: '/ingest-sweep/history',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.logs).toHaveLength(2);
      expect(body.logs[0].id).toBe('clog0000000000000001');
      expect(body.logs[1].status).toBe('PARTIAL');

      // Verify the Prisma call uses default limit of 20
      expect(prismaMock.ingestSweepLog.findMany).toHaveBeenCalledWith({
        where: { organisationId: ORG_ID },
        orderBy: { startedAt: 'desc' },
        take: 20,
      });
    });

    it('respects custom limit query parameter', async () => {
      prismaMock = createPrismaMock();
      prismaMock.ingestSweepLog.findMany.mockResolvedValue([]);

      app = createApp(prismaMock, 'ADMIN');
      await app.ready();

      const res = await app.inject({
        method: 'GET',
        url: '/ingest-sweep/history?limit=5',
      });

      expect(res.statusCode).toBe(200);
      expect(prismaMock.ingestSweepLog.findMany).toHaveBeenCalledWith({
        where: { organisationId: ORG_ID },
        orderBy: { startedAt: 'desc' },
        take: 5,
      });
    });

    it('limits to max 100 records', async () => {
      prismaMock = createPrismaMock();
      prismaMock.ingestSweepLog.findMany.mockResolvedValue([]);

      app = createApp(prismaMock, 'ADMIN');
      await app.ready();

      const res = await app.inject({
        method: 'GET',
        url: '/ingest-sweep/history?limit=500',
      });

      expect(res.statusCode).toBe(200);
      expect(prismaMock.ingestSweepLog.findMany).toHaveBeenCalledWith({
        where: { organisationId: ORG_ID },
        orderBy: { startedAt: 'desc' },
        take: 100,
      });
    });

    it('requires CONNECTOR_READ permission', async () => {
      prismaMock = createPrismaMock();
      app = createApp(prismaMock, 'REGULATOR_READONLY');
      await app.ready();

      const res = await app.inject({
        method: 'GET',
        url: '/ingest-sweep/history',
      });

      expect(res.statusCode).toBe(403);
      expect(prismaMock.ingestSweepLog.findMany).not.toHaveBeenCalled();
    });
  });
});
