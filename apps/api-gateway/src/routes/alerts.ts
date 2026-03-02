// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Alert API Routes
 *
 * Tracks compliance alerts with severity and acknowledgement workflow.
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { AuditLogService } from '../services/auditLogService.js';
import { AlertGeneratorService } from '../services/alertGeneratorService.js';

const ListAlertsQuerySchema = z.object({
  severity: z.enum(['INFO', 'WARNING', 'ERROR', 'CRITICAL']).optional(),
  acknowledged: z.coerce.boolean().optional(),
  periodId: z.string().optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(50),
});

const AcknowledgeAlertBodySchema = z.object({
  reason: z.string().min(1, 'Acknowledgement reason is required'),
});

export const alertsRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /alerts
   *
   * List alerts for the current organisation
   */
  fastify.get(
    '/alerts',
    {
      schema: {
        tags: ['alerts'],
        summary: 'List alerts',
        description: 'List compliance alerts for the current organisation with optional filters.',
        querystring: {
          type: 'object',
          properties: {
            severity: { type: 'string', enum: ['INFO', 'WARNING', 'ERROR', 'CRITICAL'] },
            acknowledged: { type: 'boolean' },
            periodId: { type: 'string' },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
          },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const query = ListAlertsQuerySchema.parse(request.query);

      const alerts = await fastify.prisma.alert.findMany({
        where: {
          organisationId: auth.organisationId,
          ...(query.severity && { severity: query.severity }),
          ...(typeof query.acknowledged === 'boolean' && {
            acknowledged: query.acknowledged,
          }),
          ...(query.periodId && { periodId: query.periodId }),
        },
        include: {
          period: {
            select: { periodType: true, startDate: true, endDate: true },
          },
        },
        orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
        take: query.limit,
      });

      return { alerts };
    },
  );

  /**
   * GET /alerts/:id
   *
   * Get a single alert by ID
   */
  fastify.get(
    '/alerts/:id',
    {
      schema: {
        tags: ['alerts'],
        summary: 'Get alert by ID',
        description: 'Retrieve a single alert by its ID.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const { id } = request.params as { id: string };

      const alert = await fastify.prisma.alert.findFirst({
        where: {
          id,
          organisationId: auth.organisationId,
        },
        include: {
          period: true,
        },
      });

      if (!alert) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Alert not found',
        });
      }

      return { alert };
    },
  );

  /**
   * POST /alerts/:id/acknowledge
   *
   * Acknowledge an alert with a reason
   */
  fastify.post(
    '/alerts/:id/acknowledge',
    {
      schema: {
        tags: ['alerts'],
        summary: 'Acknowledge alert',
        description: 'Acknowledge an alert with a reason.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['reason'],
          properties: { reason: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ALERT_ACKNOWLEDGE);
      const { id } = request.params as { id: string };
      const body = AcknowledgeAlertBodySchema.parse(request.body);

      const alert = await fastify.prisma.alert.findFirst({
        where: {
          id,
          organisationId: auth.organisationId,
        },
      });

      if (!alert) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Alert not found',
        });
      }

      if (alert.acknowledged) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'Alert is already acknowledged',
        });
      }

      const updated = await fastify.prisma.alert.update({
        where: { id },
        data: {
          acknowledged: true,
          acknowledgedAt: new Date(),
          acknowledgedByUserId: auth.userId,
          acknowledgementReason: body.reason,
        },
        include: {
          period: true,
        },
      });

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Alert',
        entityId: id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { subAction: 'ACKNOWLEDGE', reason: body.reason },
      });

      return { alert: updated };
    },
  );

  /**
   * POST /alerts/evaluate
   *
   * Run the automated alert generator to evaluate all rules.
   * Creates alerts for reconciliation variances, overdue obligations,
   * and connector failures. Deduplicates against existing alerts.
   */
  fastify.post(
    '/alerts/evaluate',
    {
      schema: {
        tags: ['alerts'],
        summary: 'Evaluate alert rules',
        description:
          'Run the automated alert generator. Evaluates reconciliation variance, ' +
          'overdue obligation, and connector failure rules. Creates alerts with deduplication.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ALERT_ACKNOWLEDGE);

      const generator = new AlertGeneratorService(fastify.prisma);
      const result = await generator.evaluate(auth.organisationId);

      if (result.alertsGenerated > 0) {
        const auditService = new AuditLogService(fastify.prisma);
        await auditService.emitAuditEvent({
          organisationId: auth.organisationId,
          entityType: 'Alert',
          entityId: 'evaluate',
          action: 'CREATE',
          actorUserId: auth.userId,
          requestId: request.id,
          metadata: {
            alertsGenerated: result.alertsGenerated,
            alertsSkipped: result.alertsSkipped,
            breakdown: result.breakdown,
          },
        });
      }

      return { evaluation: result };
    },
  );
};
