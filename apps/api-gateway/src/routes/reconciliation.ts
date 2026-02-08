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
import { AuditLogService } from '../services/auditLogService.js';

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

/**
 * Build a ReconciliationService using the organisation's stored threshold.
 */
async function buildService(prisma: any, organisationId: string): Promise<ReconciliationService> {
  const org = await prisma.organisation.findUnique({
    where: { id: organisationId },
    select: { reconciliationThresholdPercent: true },
  });

  const config =
    org?.reconciliationThresholdPercent != null
      ? { varianceThresholdPercent: org.reconciliationThresholdPercent, allowOverAllocation: true }
      : undefined;

  return new ReconciliationService(prisma, config);
}

export const reconciliationRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * Reconcile a period
   * POST /api/reconciliation/reconcile
   *
   * Compares expected allocations against actual balances.
   */
  fastify.post(
    '/reconciliation/reconcile',
    {
      schema: {
        tags: ['reconciliation'],
        summary: 'Reconcile a period',
        description:
          'Compare expected allocations against actual balances and record in audit log.',
        body: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.RECONCILIATION_RECONCILE);

      const BodySchema = z.object({
        periodId: z.string().min(1),
      });

      const body = BodySchema.parse(request.body);

      const service = await buildService(fastify.prisma, auth.organisationId);
      const result = await service.reconcilePeriod(auth.organisationId, body.periodId);

      // Record the reconciliation in audit log
      await service.recordReconciliation(
        auth.organisationId,
        body.periodId,
        result,
        auth.userId,
        (request as any).requestId,
      );

      // Validate response
      const response = ReconciliationResultSchema.parse(result);
      return { reconciliation: response };
    },
  );

  /**
   * Get reconciliation for a period
   * GET /api/reconciliation/:periodId
   *
   * Returns reconciliation result without recording in audit log.
   */
  fastify.get(
    '/reconciliation/:periodId',
    {
      schema: {
        tags: ['reconciliation'],
        summary: 'Get reconciliation for period',
        description: 'Returns reconciliation result without recording in audit log.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const params = request.params as { periodId: string };

      if (!params.periodId) {
        reply.status(400);
        return { error: 'Bad Request', message: 'periodId is required' };
      }

      const service = await buildService(fastify.prisma, auth.organisationId);
      const result = await service.reconcilePeriod(auth.organisationId, params.periodId);

      // Validate response
      const response = ReconciliationResultSchema.parse(result);
      return { reconciliation: response };
    },
  );

  /**
   * Check if period can be locked
   * GET /api/reconciliation/:periodId/can-lock
   *
   * Quick check for lock eligibility.
   */
  fastify.get(
    '/reconciliation/:periodId/can-lock',
    {
      schema: {
        tags: ['reconciliation'],
        summary: 'Check if period can be locked',
        description: 'Quick check for lock eligibility based on reconciliation status.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const params = request.params as { periodId: string };

      if (!params.periodId) {
        reply.status(400);
        return { error: 'Bad Request', message: 'periodId is required' };
      }

      const service = await buildService(fastify.prisma, auth.organisationId);
      const result = await service.canLockPeriod(auth.organisationId, params.periodId);

      // Validate response
      const response = CanLockResultSchema.parse(result);
      return response;
    },
  );

  /**
   * Get reconciliation history for a period
   * GET /api/reconciliation/:periodId/history
   *
   * Returns all reconciliation audit events for a period.
   */
  fastify.get(
    '/reconciliation/:periodId/history',
    {
      schema: {
        tags: ['reconciliation'],
        summary: 'Get reconciliation history',
        description: 'Returns all reconciliation audit events for a period.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const params = request.params as { periodId: string };

      if (!params.periodId) {
        reply.status(400);
        return { error: 'Bad Request', message: 'periodId is required' };
      }

      const service = await buildService(fastify.prisma, auth.organisationId);
      const history = await service.getReconciliationHistory(auth.organisationId, params.periodId);

      return { history };
    },
  );

  /**
   * Get reconciliation configuration
   * GET /api/reconciliation/config
   *
   * Returns the current reconciliation thresholds for the caller's org.
   */
  fastify.get(
    '/reconciliation/config',
    {
      schema: {
        tags: ['reconciliation'],
        summary: 'Get reconciliation config',
        description: 'Returns the current reconciliation thresholds for the organisation.',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const service = await buildService(fastify.prisma, auth.organisationId);
      const config = service.getConfig();

      return { config };
    },
  );

  /**
   * Update reconciliation configuration
   * PUT /api/reconciliation/config
   *
   * Allows OWNER to update variance threshold for their organisation.
   */
  fastify.put(
    '/reconciliation/config',
    {
      schema: {
        tags: ['reconciliation'],
        summary: 'Update reconciliation config',
        description: 'Update the variance threshold for the organisation (OWNER only).',
        body: {
          type: 'object',
          required: ['varianceThresholdPercent'],
          properties: {
            varianceThresholdPercent: { type: 'number', minimum: 0, maximum: 1 },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PERIOD_LOCK);

      const BodySchema = z.object({
        varianceThresholdPercent: z.number().min(0).max(1),
      });

      const body = BodySchema.parse(request.body);

      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: { reconciliationThresholdPercent: true },
      });
      const oldThreshold = org?.reconciliationThresholdPercent ?? 0.01;

      await fastify.prisma.organisation.update({
        where: { id: auth.organisationId },
        data: { reconciliationThresholdPercent: body.varianceThresholdPercent },
      });

      // Audit trail for config change
      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Organisation',
        entityId: auth.organisationId,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        changes: {
          reconciliationThresholdPercent: {
            old: oldThreshold,
            new: body.varianceThresholdPercent,
          },
        },
      });

      reply.status(200);
      return {
        config: {
          varianceThresholdPercent: body.varianceThresholdPercent,
          allowOverAllocation: true,
        },
      };
    },
  );
};
