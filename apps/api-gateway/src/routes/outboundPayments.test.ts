// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';

vi.mock('../utils/logger.js', () => ({
  createLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

const mockListPayments = vi.fn();
const mockGetPaymentWithEvents = vi.fn();
const mockGetSummary = vi.fn();
const mockCancelPayment = vi.fn();
const mockRetryFailedPayments = vi.fn();

vi.mock('../services/outboundPaymentService.js', () => ({
  OutboundPaymentService: vi.fn().mockImplementation(function () {
    return {
      listPayments: mockListPayments,
      getPaymentWithEvents: mockGetPaymentWithEvents,
      getSummary: mockGetSummary,
      cancelPayment: mockCancelPayment,
      retryFailedPayments: mockRetryFailedPayments,
    };
  }),
}));

const mockReconcileAll = vi.fn();

vi.mock('../services/paymentReconciliationService.js', () => ({
  PaymentReconciliationService: vi.fn().mockImplementation(function () {
    return {
      reconcileAll: mockReconcileAll,
    };
  }),
}));

vi.mock('../middleware/tenantIsolation.js', () => ({
  runWithTenantContext: vi.fn().mockImplementation((_orgId: string, fn: () => unknown) => fn()),
}));

vi.mock('../events/typedEventEmitter.js', () => ({
  domainEvents: { emit: vi.fn(), on: vi.fn(), off: vi.fn(), removeAllListeners: vi.fn() },
}));

import { outboundPaymentRoutes } from './outboundPayments.js';

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';

function createApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.addHook('preHandler', async (request) => {
    (request as unknown as Record<string, unknown>).auth = {
      organisationId: ORG_ID,
      userId: USER_ID,
      role: 'ADMIN',
    };
  });
  app.register(outboundPaymentRoutes);
  return app;
}

describe('Outbound Payment Routes', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = createApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /outbound-payments', () => {
    it('returns list of payments', async () => {
      mockListPayments.mockResolvedValue({
        payments: [{ id: 'op-1', status: 'SETTLED', amountCents: 250000 }],
        total: 1,
      });

      const res = await app.inject({
        method: 'GET',
        url: '/outbound-payments',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.payments).toHaveLength(1);
      expect(body.total).toBe(1);
    });

    it('passes filters to service', async () => {
      mockListPayments.mockResolvedValue({ payments: [], total: 0 });

      await app.inject({
        method: 'GET',
        url: '/outbound-payments?status=FAILED&limit=10',
      });

      expect(mockListPayments).toHaveBeenCalledWith(
        ORG_ID,
        expect.objectContaining({ status: 'FAILED', limit: 10 }),
      );
    });
  });

  describe('GET /outbound-payments/summary', () => {
    it('returns aggregate stats', async () => {
      mockGetSummary.mockResolvedValue({
        pending: { count: 1, totalCents: 50000 },
        submitted: { count: 0, totalCents: 0 },
        settled: { count: 5, totalCents: 1250000 },
        failed: { count: 0, totalCents: 0 },
      });

      const res = await app.inject({
        method: 'GET',
        url: '/outbound-payments/summary',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.settled.count).toBe(5);
    });
  });

  describe('GET /outbound-payments/:id', () => {
    it('returns payment with events', async () => {
      mockGetPaymentWithEvents.mockResolvedValue({
        payment: { id: 'op-1', status: 'SETTLED' },
        events: [{ eventType: 'CREATED' }, { eventType: 'SETTLED' }],
      });

      const res = await app.inject({
        method: 'GET',
        url: '/outbound-payments/op-1',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.payment.id).toBe('op-1');
      expect(body.events).toHaveLength(2);
    });

    it('returns 404 when not found', async () => {
      mockGetPaymentWithEvents.mockResolvedValue(null);

      const res = await app.inject({
        method: 'GET',
        url: '/outbound-payments/nonexistent',
      });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('POST /outbound-payments/:id/cancel', () => {
    it('cancels a payment', async () => {
      mockCancelPayment.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'POST',
        url: '/outbound-payments/op-1/cancel',
        payload: { reason: 'Manual cancellation' },
      });

      expect(res.statusCode).toBe(200);
      expect(mockCancelPayment).toHaveBeenCalledWith('op-1', USER_ID, 'Manual cancellation');
    });

    it('returns 404 when payment not found', async () => {
      mockCancelPayment.mockRejectedValue(new Error('Outbound payment not found'));

      const res = await app.inject({
        method: 'POST',
        url: '/outbound-payments/nonexistent/cancel',
        payload: { reason: 'Test' },
      });

      expect(res.statusCode).toBe(404);
    });

    it('returns 422 when payment cannot be cancelled', async () => {
      mockCancelPayment.mockRejectedValue(new Error('Cannot cancel payment in SUBMITTED status'));

      const res = await app.inject({
        method: 'POST',
        url: '/outbound-payments/op-1/cancel',
        payload: { reason: 'Test' },
      });

      expect(res.statusCode).toBe(422);
    });
  });

  describe('POST /outbound-payments/reconcile', () => {
    it('triggers reconciliation and returns result', async () => {
      mockReconcileAll.mockResolvedValue({
        processed: 3,
        matched: 2,
        failed: 0,
        staleSubmitted: 1,
        details: [],
      });

      const res = await app.inject({
        method: 'POST',
        url: '/outbound-payments/reconcile',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.processed).toBe(3);
      expect(body.matched).toBe(2);
    });
  });
});
