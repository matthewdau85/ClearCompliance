// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { allocationRoutes } from './allocations.js';
import { AllocationExecutionError } from '../services/allocationExecutionError.js';
import { AllocationIncompleteError } from '../services/allocationIncompleteError.js';

const mockCalculateAllocations = vi.fn();
const mockExecuteAllocations = vi.fn();
const mockGetTaxAccountBalances = vi.fn();
const mockGetAllocationHistory = vi.fn();
const mockValidateTaxAccountWithdrawal = vi.fn();

vi.mock('../services/allocationService.js', () => ({
  AllocationService: vi.fn().mockImplementation(function () {
    return {
      calculateAllocations: mockCalculateAllocations,
      executeAllocations: mockExecuteAllocations,
      getTaxAccountBalances: mockGetTaxAccountBalances,
      getAllocationHistory: mockGetAllocationHistory,
      validateTaxAccountWithdrawal: mockValidateTaxAccountWithdrawal,
    };
  }),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

function createApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: 'org-1', userId: 'user-1', role: 'ADMIN' };
  });
  app.register(allocationRoutes);
  return app;
}

describe('Allocation Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  it('enables rehearsal only by opt-in outside production', async () => {
    const request = {
      method: 'POST' as const,
      url: '/allocations/rehearse',
      payload: { scenario: 'shortfall', decision: 'preview', withdrawalCents: 150000 },
    };
    try {
      vi.stubEnv('AEGIS_REHEARSAL', 'true');
      vi.stubEnv('NODE_ENV', 'test');
      const demo = createApp();
      expect((await demo.inject(request)).json().projectedGap).toBe(360000);
      await demo.close();
      vi.stubEnv('NODE_ENV', 'production');
      const prod = createApp();
      expect((await prod.inject(request)).statusCode).toBe(404);
      await prod.close();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  describe('POST /allocations/calculate', () => {
    it.each([
      ['PAYGW', 'CALCULATION_FAILED'],
      ['GST', 'MISSING_DESIGNATED_ACCOUNT'],
    ] as const)('returns an explicit unavailable response for %s (%s)', async (taxType, reason) => {
      mockCalculateAllocations.mockRejectedValueOnce(
        new AllocationIncompleteError(taxType, reason),
      );
      const result = await app.inject({
        method: 'POST',
        url: '/allocations/calculate',
        payload: { periodId: 'period-1' },
      });
      expect(result.statusCode).toBe(422);
      expect(result.json()).toEqual({
        code: 'ALLOCATION_INCOMPLETE',
        reason,
        taxType,
        message: 'Allocation unavailable. Check source records and designated tax accounts.',
      });
      expect(result.json()).not.toHaveProperty('allocation');
      expect(mockExecuteAllocations).not.toHaveBeenCalled();
    });

    it('does not classify unexpected errors as incomplete allocations', async () => {
      mockCalculateAllocations.mockRejectedValueOnce(new Error('Unexpected synthetic failure'));
      const result = await app.inject({
        method: 'POST',
        url: '/allocations/calculate',
        payload: { periodId: 'period-1' },
      });
      expect(result.statusCode).toBe(500);
      expect(result.json()).not.toHaveProperty('code', 'ALLOCATION_INCOMPLETE');
    });

    it('calculates allocation recommendations', async () => {
      const result = {
        periodId: 'period-1',
        calculatedAt: new Date().toISOString(),
        recommendations: [
          {
            taxType: 'PAYGW',
            sourceEntryIds: ['e1', 'e2'],
            expectedAmountCents: 50000,
            currentAllocatedCents: 20000,
            recommendedAllocationCents: 30000,
            targetAccountId: 'acc-1',
            targetAccountCode: 'PAYGW-HOLDING',
          },
        ],
        totalExpectedCents: 50000,
        totalAllocatedCents: 20000,
        totalGapCents: 30000,
        pluginId: 'au-2024',
      };
      mockCalculateAllocations.mockResolvedValue(result);

      const res = await app.inject({
        method: 'POST',
        url: '/allocations/calculate',
        payload: { periodId: 'period-1' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.allocation.recommendations).toHaveLength(1);
      expect(body.allocation.totalGapCents).toBe(30000);
    });
  });

  describe('POST /allocations/execute', () => {
    it.each([
      [
        new AllocationExecutionError('PERIOD_NOT_FOUND', 'Period not found'),
        404,
        'ALLOCATION_EXECUTION_REJECTED',
      ],
      [
        new AllocationExecutionError('PERIOD_NOT_OPEN', 'Cannot allocate to non-open period'),
        409,
        'ALLOCATION_EXECUTION_REJECTED',
      ],
      [
        new AllocationExecutionError('INVALID_REQUEST', 'Duplicate allocation tax type'),
        422,
        'ALLOCATION_EXECUTION_REJECTED',
      ],
      [
        new AllocationExecutionError(
          'STALE_RECOMMENDATION',
          'Allocation no longer matches the current recommendation',
        ),
        409,
        'ALLOCATION_EXECUTION_REJECTED',
      ],
      [new AllocationIncompleteError('PAYGW', 'CALCULATION_FAILED'), 422, 'ALLOCATION_INCOMPLETE'],
    ] as const)('rejects execution with explicit error %s', async (error, status, code) => {
      mockExecuteAllocations.mockRejectedValueOnce(error);
      const result = await app.inject({
        method: 'POST',
        url: '/allocations/execute',
        payload: {
          periodId: 'period-1',
          allocations: [{ taxType: 'PAYGW', amountCents: 100, targetAccountId: 'acc-1' }],
        },
      });
      expect(result.statusCode).toBe(status);
      expect(result.json()).toMatchObject({ code, reason: error.reason });
      expect(result.json()).not.toHaveProperty('entryIds');
    });

    it('executes allocations and returns 201', async () => {
      mockExecuteAllocations.mockResolvedValue({
        entriesCreated: 2,
        entryIds: ['entry-1', 'entry-2'],
      });

      const res = await app.inject({
        method: 'POST',
        url: '/allocations/execute',
        payload: {
          periodId: 'period-1',
          allocations: [
            { taxType: 'PAYGW', amountCents: 30000, targetAccountId: 'acc-1' },
            { taxType: 'GST', amountCents: 15000, targetAccountId: 'acc-2' },
          ],
        },
      });
      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(true);
      expect(body.entriesCreated).toBe(2);
    });
  });

  describe('GET /allocations/balances', () => {
    it('returns tax account balances', async () => {
      mockGetTaxAccountBalances.mockResolvedValue([
        { accountId: 'acc-1', accountCode: 'PAYGW-HOLDING', balanceCents: 120000 },
        { accountId: 'acc-2', accountCode: 'GST-COLLECTED', balanceCents: 45000 },
      ]);

      const res = await app.inject({ method: 'GET', url: '/allocations/balances' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.balances).toHaveLength(2);
      expect(body.balances[0].balanceCents).toBe(120000);
    });

    it('returns empty balances when no tax accounts', async () => {
      mockGetTaxAccountBalances.mockResolvedValue([]);
      const res = await app.inject({ method: 'GET', url: '/allocations/balances' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).balances).toEqual([]);
    });
  });

  describe('GET /allocations/history/:periodId', () => {
    it('returns allocation history for a period', async () => {
      mockGetAllocationHistory.mockResolvedValue([
        { id: 'event-1', action: 'ALLOCATION_EXECUTED', timestamp: new Date().toISOString() },
      ]);

      const res = await app.inject({ method: 'GET', url: '/allocations/history/period-1' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.history).toHaveLength(1);
    });
  });

  describe('POST /allocations/validate-withdrawal', () => {
    it('validates a tax account withdrawal', async () => {
      mockValidateTaxAccountWithdrawal.mockResolvedValue({
        allowed: true,
        currentBalance: 120000,
        afterBalance: 70000,
      });

      const res = await app.inject({
        method: 'POST',
        url: '/allocations/validate-withdrawal',
        payload: { accountId: 'acc-1', amountCents: 50000, entryType: 'BAS_PAYMENT' },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(mockValidateTaxAccountWithdrawal).toHaveBeenCalledWith(
        'org-1',
        'acc-1',
        -50000,
        'BAS_PAYMENT',
      );
      expect(body.allowed).toBe(true);
    });
  });
});
