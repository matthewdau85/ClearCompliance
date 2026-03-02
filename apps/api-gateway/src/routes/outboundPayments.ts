// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Outbound Payment Routes
 *
 * Endpoints for viewing and managing outbound ATO payments.
 *
 * GET    /outbound-payments              — List outbound payments
 * GET    /outbound-payments/summary      — Aggregate stats
 * GET    /outbound-payments/:id          — Get payment detail with event history
 * POST   /outbound-payments/:id/cancel   — Cancel a pending/held payment
 * POST   /outbound-payments/:id/retry    — Manual retry of a failed payment
 * POST   /outbound-payments/reconcile    — Trigger on-demand reconciliation
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../middleware/auth.js';
import {
  Action,
  CancelOutboundPaymentSchema,
  ListOutboundPaymentsQuerySchema,
} from '@clearcompliance/shared';
import { OutboundPaymentService } from '../services/outboundPaymentService.js';
import { PaymentReconciliationService } from '../services/paymentReconciliationService.js';

export async function outboundPaymentRoutes(fastify: FastifyInstance) {
  /**
   * GET /outbound-payments — List outbound payments
   */
  fastify.get(
    '/outbound-payments',
    {
      schema: {
        tags: ['outbound-payments'],
        summary: 'List outbound payments',
        description: 'List outbound ATO payments with optional filtering.',
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.PAYTO_READ);
      const query = ListOutboundPaymentsQuerySchema.parse(request.query);

      const service = new OutboundPaymentService(fastify.prisma);
      const result = await service.listPayments(auth.organisationId, query);

      return result;
    },
  );

  /**
   * GET /outbound-payments/summary — Aggregate stats
   */
  fastify.get(
    '/outbound-payments/summary',
    {
      schema: {
        tags: ['outbound-payments'],
        summary: 'Get payment summary',
        description: 'Get aggregate counts and totals by payment status.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PAYTO_READ);
      const service = new OutboundPaymentService(fastify.prisma);
      return service.getSummary(auth.organisationId);
    },
  );

  /**
   * GET /outbound-payments/:id — Get payment detail with event history
   */
  fastify.get(
    '/outbound-payments/:id',
    {
      schema: {
        tags: ['outbound-payments'],
        summary: 'Get outbound payment detail',
        description: 'Get a single outbound payment with full event history.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PAYTO_READ);
      const { id } = request.params as { id: string };

      const service = new OutboundPaymentService(fastify.prisma);
      const result = await service.getPaymentWithEvents(auth.organisationId, id);

      if (!result) {
        return reply.status(404).send({ error: 'Outbound payment not found' });
      }

      return result;
    },
  );

  /**
   * POST /outbound-payments/:id/cancel — Cancel a pending/held payment
   */
  fastify.post(
    '/outbound-payments/:id/cancel',
    {
      schema: {
        tags: ['outbound-payments'],
        summary: 'Cancel outbound payment',
        description: 'Cancel a payment that is in PENDING_BALANCE_CHECK, HELD, or FAILED status.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PAYTO_MANAGE);
      const { id } = request.params as { id: string };
      const body = CancelOutboundPaymentSchema.parse(request.body);

      const service = new OutboundPaymentService(fastify.prisma);
      try {
        await service.cancelPayment(id, auth.userId, body.reason);
        return { success: true };
      } catch (err) {
        if ((err as Error).message.includes('not found')) {
          return reply.status(404).send({ error: (err as Error).message });
        }
        if ((err as Error).message.includes('Cannot cancel')) {
          return reply.status(422).send({ error: (err as Error).message });
        }
        throw err;
      }
    },
  );

  /**
   * POST /outbound-payments/:id/retry — Manual retry
   */
  fastify.post(
    '/outbound-payments/:id/retry',
    {
      schema: {
        tags: ['outbound-payments'],
        summary: 'Retry failed payment',
        description: 'Manually retry a failed outbound payment.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PAYTO_MANAGE);
      const { id } = request.params as { id: string };

      const service = new OutboundPaymentService(fastify.prisma);

      // Verify the payment exists and belongs to the org
      const existing = await service.getPaymentWithEvents(auth.organisationId, id);
      if (!existing) {
        return reply.status(404).send({ error: 'Outbound payment not found' });
      }

      if ((existing.payment as { status: string }).status !== 'FAILED') {
        return reply.status(422).send({ error: 'Only FAILED payments can be retried' });
      }

      const result = await service.retryFailedPayments();
      return { success: true, ...result };
    },
  );

  /**
   * POST /outbound-payments/reconcile — Trigger reconciliation
   */
  fastify.post(
    '/outbound-payments/reconcile',
    {
      schema: {
        tags: ['outbound-payments'],
        summary: 'Trigger payment reconciliation',
        description: 'Run on-demand reconciliation of all SUBMITTED payments.',
      },
    },
    async (request) => {
      requireRole(request, Action.PAYTO_MANAGE);

      const service = new PaymentReconciliationService(fastify.prisma);
      const result = await service.reconcileAll();
      return result;
    },
  );
}
