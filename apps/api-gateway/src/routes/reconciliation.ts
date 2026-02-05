/**
 * Reconciliation Routes (Phase T)
 *
 * API endpoints for reconciliation management.
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { ReconciliationService } from '../services/reconciliationService.js';

// Response schema for variance
const VarianceSchema = z.object({
  taxType: z.string(),
  accountId: z.string(),
  accountCode: z.string(),
  expectedCents: z.number(),
  actualCents: z.number(),
  varianceCents: z.number(),
  variancePercent: z.number(),
  status: z.enum(['MATCHED', 'UNDER', 'OVER']),
});

// Response schema for reconciliation result
const ReconciliationResultSchema = z.object({
  periodId: z.string(),
  reconciledAt: z.string(),
  status: z.enum(['BALANCED', 'UNBALANCED']),
  canLock: z.boolean(),
  lockBlockReason: z.string().optional(),
  variances: z.array(VarianceSchema),
  totalExpectedCents: z.number(),
  totalActualCents: z.number(),
  totalVarianceCents: z.number(),
  thresholdPercent: z.number(),
});

// Response schema for can-lock check
const CanLockResultSchema = z.object({
  canLock: z.boolean(),
  reason: z.string().optional(),
});

export const reconciliationRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * Reconcile a period
   * POST /api/reconciliation/reconcile
   *
   * Compares expected allocations against actual balances.
   */
  fastify.post('/reconciliation/reconcile', async (request, _reply) => {
    const auth = requireRole(request, Action.RECONCILIATION_RECONCILE);

    const BodySchema = z.object({
      periodId: z.string().min(1),
    });

    const body = BodySchema.parse(request.body);

    const service = new ReconciliationService(fastify.prisma);
    const result = await service.reconcilePeriod(auth.organisationId, body.periodId);

    // Record the reconciliation in audit log
    await service.recordReconciliation(
      auth.organisationId,
      body.periodId,
      result,
      auth.userId,
      (request as any).requestId
    );

    // Validate response
    const response = ReconciliationResultSchema.parse(result);
    return { reconciliation: response };
  });

  /**
   * Get reconciliation for a period
   * GET /api/reconciliation/:periodId
   *
   * Returns reconciliation result without recording in audit log.
   */
  fastify.get('/reconciliation/:periodId', async (request, reply) => {
    const auth = requireAuth(request);
    const params = request.params as { periodId: string };

    if (!params.periodId) {
      reply.status(400);
      return { error: 'Bad Request', message: 'periodId is required' };
    }

    const service = new ReconciliationService(fastify.prisma);
    const result = await service.reconcilePeriod(auth.organisationId, params.periodId);

    // Validate response
    const response = ReconciliationResultSchema.parse(result);
    return { reconciliation: response };
  });

  /**
   * Check if period can be locked
   * GET /api/reconciliation/:periodId/can-lock
   *
   * Quick check for lock eligibility.
   */
  fastify.get('/reconciliation/:periodId/can-lock', async (request, reply) => {
    const auth = requireAuth(request);
    const params = request.params as { periodId: string };

    if (!params.periodId) {
      reply.status(400);
      return { error: 'Bad Request', message: 'periodId is required' };
    }

    const service = new ReconciliationService(fastify.prisma);
    const result = await service.canLockPeriod(auth.organisationId, params.periodId);

    // Validate response
    const response = CanLockResultSchema.parse(result);
    return response;
  });

  /**
   * Get reconciliation history for a period
   * GET /api/reconciliation/:periodId/history
   *
   * Returns all reconciliation audit events for a period.
   */
  fastify.get('/reconciliation/:periodId/history', async (request, reply) => {
    const auth = requireAuth(request);
    const params = request.params as { periodId: string };

    if (!params.periodId) {
      reply.status(400);
      return { error: 'Bad Request', message: 'periodId is required' };
    }

    const service = new ReconciliationService(fastify.prisma);
    const history = await service.getReconciliationHistory(
      auth.organisationId,
      params.periodId
    );

    return { history };
  });

  /**
   * Get reconciliation configuration
   * GET /api/reconciliation/config
   *
   * Returns the current reconciliation thresholds.
   */
  fastify.get('/reconciliation/config', async (request) => {
    requireAuth(request);

    const service = new ReconciliationService(fastify.prisma);
    const config = service.getConfig();

    return { config };
  });
};
