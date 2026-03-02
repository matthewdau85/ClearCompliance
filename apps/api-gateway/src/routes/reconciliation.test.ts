// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { reconciliationRoutes } from './reconciliation.js';

const mockReconcilePeriod = vi.fn();
const mockCanLockPeriod = vi.fn();
const mockRecordReconciliation = vi.fn();
const mockGetReconciliationHistory = vi.fn();
const mockGetConfig = vi.fn();

vi.mock('../services/reconciliationService.js', () => ({
  ReconciliationService: vi.fn().mockImplementation(function () {
    return {
      reconcilePeriod: mockReconcilePeriod,
      canLockPeriod: mockCanLockPeriod,
      recordReconciliation: mockRecordReconciliation,
      getReconciliationHistory: mockGetReconciliationHistory,
      getConfig: mockGetConfig,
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

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const mockOrganisationFindUnique = vi.fn();
const mockOrganisationUpdate = vi.fn();

function createApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {
    organisation: {
      findUnique: mockOrganisationFindUnique,
      update: mockOrganisationUpdate,
    },
  });
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: 'org-1', userId: 'user-1', role: 'ADMIN' };
  });
  app.register(reconciliationRoutes);
  return app;
}

const mockReconciliationResult = {
  periodId: 'period-1',
  reconciledAt: new Date().toISOString(),
  status: 'BALANCED',
  canLock: true,
  variances: [
    {
      taxType: 'PAYGW',
      accountId: 'acc-1',
      accountCode: 'PAYGW-HOLDING',
      expectedCents: 50000,
      actualCents: 50000,
      varianceCents: 0,
      variancePercent: 0,
      status: 'MATCHED',
    },
  ],
  totalExpectedCents: 50000,
  totalActualCents: 50000,
  totalVarianceCents: 0,
  thresholdPercent: 1,
};

describe('Reconciliation Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockOrganisationFindUnique.mockResolvedValue({ reconciliationThresholdPercent: 0.01 });
    app = createApp();
    await app.ready();
  });

  describe('POST /reconciliation/reconcile', () => {
    it('reconciles a period and records audit event', async () => {
      mockReconcilePeriod.mockResolvedValue(mockReconciliationResult);
      mockRecordReconciliation.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'POST',
        url: '/reconciliation/reconcile',
        payload: { periodId: 'period-1' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.reconciliation.status).toBe('BALANCED');
      expect(body.reconciliation.canLock).toBe(true);
      expect(mockRecordReconciliation).toHaveBeenCalled();
    });

    it('returns unbalanced status with variances', async () => {
      const unbalanced = {
        ...mockReconciliationResult,
        status: 'UNBALANCED',
        canLock: false,
        lockBlockReason: 'Under-allocated PAYGW',
        variances: [
          {
            taxType: 'PAYGW',
            accountId: 'acc-1',
            accountCode: 'PAYGW-HOLDING',
            expectedCents: 50000,
            actualCents: 30000,
            varianceCents: -20000,
            variancePercent: -40,
            status: 'UNDER',
          },
        ],
        totalVarianceCents: -20000,
      };
      mockReconcilePeriod.mockResolvedValue(unbalanced);

      const res = await app.inject({
        method: 'POST',
        url: '/reconciliation/reconcile',
        payload: { periodId: 'period-1' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.reconciliation.canLock).toBe(false);
      expect(body.reconciliation.variances[0].status).toBe('UNDER');
    });
  });

  describe('GET /reconciliation/:periodId', () => {
    it('returns reconciliation result', async () => {
      mockReconcilePeriod.mockResolvedValue(mockReconciliationResult);

      const res = await app.inject({ method: 'GET', url: '/reconciliation/period-1' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.reconciliation.periodId).toBe('period-1');
    });
  });

  describe('GET /reconciliation/:periodId/can-lock', () => {
    it('returns can-lock status', async () => {
      mockCanLockPeriod.mockResolvedValue({ canLock: true });

      const res = await app.inject({ method: 'GET', url: '/reconciliation/period-1/can-lock' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.canLock).toBe(true);
    });

    it('returns blocked reason when cannot lock', async () => {
      mockCanLockPeriod.mockResolvedValue({ canLock: false, reason: 'Under-allocated' });

      const res = await app.inject({ method: 'GET', url: '/reconciliation/period-1/can-lock' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.canLock).toBe(false);
      expect(body.reason).toBe('Under-allocated');
    });
  });

  describe('GET /reconciliation/:periodId/history', () => {
    it('returns reconciliation history', async () => {
      mockGetReconciliationHistory.mockResolvedValue([
        { id: 'event-1', action: 'RECONCILIATION', timestamp: new Date().toISOString() },
      ]);

      const res = await app.inject({ method: 'GET', url: '/reconciliation/period-1/history' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).history).toHaveLength(1);
    });
  });

  describe('GET /reconciliation/config', () => {
    it('returns reconciliation configuration', async () => {
      mockGetConfig.mockReturnValue({ thresholdPercent: 1, strictMode: false });

      const res = await app.inject({ method: 'GET', url: '/reconciliation/config' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.config.thresholdPercent).toBe(1);
    });
  });

  describe('PUT /reconciliation/config', () => {
    it('updates reconciliation threshold for organisation', async () => {
      mockOrganisationUpdate.mockResolvedValue({
        id: 'org-1',
        reconciliationThresholdPercent: 0.02,
      });

      const res = await app.inject({
        method: 'PUT',
        url: '/reconciliation/config',
        payload: { varianceThresholdPercent: 0.02 },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.config.varianceThresholdPercent).toBe(0.02);
      expect(mockOrganisationUpdate).toHaveBeenCalledWith({
        where: { id: 'org-1' },
        data: { reconciliationThresholdPercent: 0.02 },
      });
    });

    it('rejects threshold outside valid range', async () => {
      const res = await app.inject({
        method: 'PUT',
        url: '/reconciliation/config',
        payload: { varianceThresholdPercent: 1.5 },
      });
      expect(res.statusCode).toBe(400); // Schema validation error
    });
  });

  describe('org-specific threshold', () => {
    it('passes org threshold to ReconciliationService constructor', async () => {
      mockOrganisationFindUnique.mockResolvedValue({ reconciliationThresholdPercent: 0.05 });
      mockReconcilePeriod.mockResolvedValue(mockReconciliationResult);

      const { ReconciliationService } = await import('../services/reconciliationService.js');

      await app.inject({ method: 'GET', url: '/reconciliation/period-1' });
      expect(ReconciliationService).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ varianceThresholdPercent: 0.05 }),
      );
    });
  });
});
