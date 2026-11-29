// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Obligation API Routes
 *
 * Tracks tax obligations per period with status workflow:
 * PENDING -> SATISFIED/OVERDUE/WAIVED
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { AuditLogService } from '../services/auditLogService.js';
import {
  GicCalculator,
  ATO_GIC_QUARTERLY_RATES,
  getGicRateForDate,
} from '@clearcompliance/shared';

const ListObligationsQuerySchema = z.object({
  periodId: z.string().optional(),
  status: z.enum(['PENDING', 'SATISFIED', 'OVERDUE', 'WAIVED']).optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(50),
});

const SatisfyObligationBodySchema = z.object({
  evidencePackId: z.string().optional(),
  notes: z.string().optional(),
  version: z.number().int().min(1),
});

const WaiveObligationBodySchema = z.object({
  reason: z.string().min(1, 'Waiver reason is required'),
  version: z.number().int().min(1),
});

const CreateObligationBodySchema = z.object({
  periodId: z.string().min(1),
  obligationType: z.enum([
    'PAYGW_MONTHLY',
    'PAYGW_QUARTERLY',
    'GST_MONTHLY',
    'GST_QUARTERLY',
    'BAS_ANNUAL',
    'SUPER_QUARTERLY',
    'FBT_ANNUAL',
    'PAYGI_QUARTERLY',
    'WET_PERIODIC',
    'LCT_EVENT',
  ]),
  dueDate: z.coerce.date(),
  amountCents: z.number().int().min(0),
  notes: z.string().optional(),
});

const UpdateObligationBodySchema = z.object({
  dueDate: z.coerce.date().optional(),
  amountCents: z.number().int().min(0).optional(),
  notes: z.string().optional(),
  version: z.number().int().min(1),
});

export const obligationsRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /obligations
   *
   * List obligations for the current organisation
   */
  fastify.get(
    '/obligations',
    {
      schema: {
        tags: ['obligations'],
        summary: 'List obligations',
        description: 'List tax obligations for the current organisation with optional filters.',
        querystring: {
          type: 'object',
          properties: {
            periodId: { type: 'string' },
            status: { type: 'string', enum: ['PENDING', 'SATISFIED', 'OVERDUE', 'WAIVED'] },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
          },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const query = ListObligationsQuerySchema.parse(request.query);

      const obligations = await fastify.prisma.obligation.findMany({
        where: {
          organisationId: auth.organisationId,
          ...(query.periodId && { periodId: query.periodId }),
          ...(query.status && { status: query.status }),
        },
        include: {
          period: {
            select: { periodType: true, startDate: true, endDate: true },
          },
          evidencePack: {
            select: { id: true, packId: true, generatedAt: true },
          },
        },
        orderBy: { dueDate: 'asc' },
        take: query.limit,
      });

      return { obligations };
    },
  );

  /**
   * GET /obligations/:id
   *
   * Get a single obligation by ID
   */
  fastify.get(
    '/obligations/:id',
    {
      schema: {
        tags: ['obligations'],
        summary: 'Get obligation by ID',
        description: 'Retrieve a single obligation by its ID.',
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

      const obligation = await fastify.prisma.obligation.findFirst({
        where: {
          id,
          organisationId: auth.organisationId,
        },
        include: {
          period: true,
          evidencePack: true,
        },
      });

      if (!obligation) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Obligation not found',
        });
      }

      return { obligation };
    },
  );

  /**
   * POST /obligations/:id/satisfy
   *
   * Mark an obligation as satisfied, optionally linking to an evidence pack
   */
  fastify.post(
    '/obligations/:id/satisfy',
    {
      schema: {
        tags: ['obligations'],
        summary: 'Satisfy obligation',
        description: 'Mark an obligation as satisfied, optionally linking to an evidence pack.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['version'],
          properties: {
            evidencePackId: { type: 'string' },
            notes: { type: 'string' },
            version: { type: 'integer' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.OBLIGATION_UPDATE);
      const { id } = request.params as { id: string };
      const body = SatisfyObligationBodySchema.parse(request.body);

      const obligation = await fastify.prisma.obligation.findFirst({
        where: {
          id,
          organisationId: auth.organisationId,
        },
      });

      if (!obligation) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Obligation not found',
        });
      }

      if (obligation.status !== 'PENDING' && obligation.status !== 'OVERDUE') {
        return reply.status(400).send({
          error: 'Bad Request',
          message: `Cannot satisfy obligation with status ${obligation.status}`,
        });
      }

      const result = await fastify.prisma.obligation.updateMany({
        where: {
          id,
          organisationId: auth.organisationId,
          version: body.version,
        },
        data: {
          status: 'SATISFIED',
          satisfiedAt: new Date(),
          satisfiedByUserId: auth.userId,
          evidencePackId: body.evidencePackId,
          notes: body.notes,
          version: body.version + 1,
        },
      });

      if (result.count === 0) {
        return reply.status(409).send({
          error: 'Conflict',
          message: 'Obligation was modified by another request. Please refresh and try again.',
        });
      }

      const updated = await fastify.prisma.obligation.findFirst({
        where: { id, organisationId: auth.organisationId },
        include: { period: true, evidencePack: true },
      });

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Obligation',
        entityId: id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { subAction: 'SATISFY', evidencePackId: body.evidencePackId, notes: body.notes },
      });

      return { obligation: updated };
    },
  );

  /**
   * POST /obligations/:id/waive
   *
   * Mark an obligation as waived with a reason
   */
  fastify.post(
    '/obligations/:id/waive',
    {
      schema: {
        tags: ['obligations'],
        summary: 'Waive obligation',
        description: 'Mark an obligation as waived with a reason.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['reason', 'version'],
          properties: {
            reason: { type: 'string' },
            version: { type: 'integer' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.OBLIGATION_UPDATE);
      const { id } = request.params as { id: string };
      const body = WaiveObligationBodySchema.parse(request.body);

      const obligation = await fastify.prisma.obligation.findFirst({
        where: {
          id,
          organisationId: auth.organisationId,
        },
      });

      if (!obligation) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Obligation not found',
        });
      }

      if (obligation.status !== 'PENDING' && obligation.status !== 'OVERDUE') {
        return reply.status(400).send({
          error: 'Bad Request',
          message: `Cannot waive obligation with status ${obligation.status}`,
        });
      }

      const result = await fastify.prisma.obligation.updateMany({
        where: {
          id,
          organisationId: auth.organisationId,
          version: body.version,
        },
        data: {
          status: 'WAIVED',
          notes: body.reason,
          version: body.version + 1,
        },
      });

      if (result.count === 0) {
        return reply.status(409).send({
          error: 'Conflict',
          message: 'Obligation was modified by another request. Please refresh and try again.',
        });
      }

      const updated = await fastify.prisma.obligation.findFirst({
        where: { id, organisationId: auth.organisationId },
        include: { period: true },
      });

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Obligation',
        entityId: id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { subAction: 'WAIVE', reason: body.reason },
      });

      return { obligation: updated };
    },
  );

  /**
   * POST /obligations
   * Create a manual obligation
   */
  fastify.post(
    '/obligations',
    {
      schema: {
        tags: ['obligations'],
        summary: 'Create obligation',
        description: 'Create a manual tax obligation.',
        body: {
          type: 'object',
          required: ['periodId', 'obligationType', 'dueDate', 'amountCents'],
          properties: {
            periodId: { type: 'string' },
            obligationType: {
              type: 'string',
              enum: [
                'PAYGW_MONTHLY',
                'PAYGW_QUARTERLY',
                'GST_MONTHLY',
                'GST_QUARTERLY',
                'BAS_ANNUAL',
              ],
            },
            dueDate: { type: 'string', format: 'date-time' },
            amountCents: { type: 'integer', minimum: 0 },
            notes: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.OBLIGATION_UPDATE);
      const body = CreateObligationBodySchema.parse(request.body);

      // Verify period belongs to org
      const period = await fastify.prisma.period.findFirst({
        where: { id: body.periodId, organisationId: auth.organisationId },
      });
      if (!period) {
        return reply.status(404).send({ error: 'Not Found', message: 'Period not found' });
      }

      const obligation = await fastify.prisma.obligation.create({
        data: {
          organisationId: auth.organisationId,
          periodId: body.periodId,
          obligationType: body.obligationType,
          dueDate: body.dueDate,
          amountCents: body.amountCents,
          notes: body.notes,
        },
        include: { period: { select: { periodType: true, startDate: true, endDate: true } } },
      });

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Obligation',
        entityId: obligation.id,
        action: 'CREATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { obligationType: body.obligationType, amountCents: body.amountCents },
      });

      return { obligation };
    },
  );

  /**
   * PATCH /obligations/:id
   * Update obligation metadata (due date, amount, notes)
   */
  fastify.patch(
    '/obligations/:id',
    {
      schema: {
        tags: ['obligations'],
        summary: 'Update obligation',
        description:
          'Update obligation due date, amount, or notes. Only PENDING/OVERDUE obligations can be edited.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['version'],
          properties: {
            dueDate: { type: 'string', format: 'date-time' },
            amountCents: { type: 'integer', minimum: 0 },
            notes: { type: 'string' },
            version: { type: 'integer' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.OBLIGATION_UPDATE);
      const { id } = request.params as { id: string };
      const body = UpdateObligationBodySchema.parse(request.body);
      const { version, ...data } = body;

      const obligation = await fastify.prisma.obligation.findFirst({
        where: { id, organisationId: auth.organisationId },
      });
      if (!obligation) {
        return reply.status(404).send({ error: 'Not Found', message: 'Obligation not found' });
      }
      if (obligation.status !== 'PENDING' && obligation.status !== 'OVERDUE') {
        return reply.status(400).send({
          error: 'Bad Request',
          message: `Cannot edit obligation with status ${obligation.status}`,
        });
      }

      const result = await fastify.prisma.obligation.updateMany({
        where: { id, organisationId: auth.organisationId, version },
        data: { ...data, version: version + 1 },
      });

      if (result.count === 0) {
        return reply.status(409).send({
          error: 'Conflict',
          message: 'Obligation was modified by another request. Please refresh and try again.',
        });
      }

      const updated = await fastify.prisma.obligation.findFirst({
        where: { id, organisationId: auth.organisationId },
        include: { period: { select: { periodType: true, startDate: true, endDate: true } } },
      });

      return { obligation: updated };
    },
  );

  /**
   * POST /obligations/:id/calculate-gic
   *
   * Calculate General Interest Charge (GIC) for an overdue obligation.
   * Uses the ATO-published quarterly GIC rate for the calculation date
   * (11.51% p.a. for Oct–Dec 2026). When the caller does not supply an
   * explicit rate and the ATO has not published the rate for that
   * quarter yet, this returns 400 instead of charging a stale rate.
   * Updates the obligation's GIC fields.
   */
  fastify.post(
    '/obligations/:id/calculate-gic',
    {
      schema: {
        tags: ['obligations'],
        summary: 'Calculate GIC for overdue obligation',
        description:
          'Calculates the General Interest Charge accrued on an overdue tax obligation using the current ATO GIC rate.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          properties: {
            asAtDate: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.OBLIGATION_UPDATE);
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        asAtDate?: string;
      };

      const obligation = await fastify.prisma.obligation.findFirst({
        where: { id, organisationId: auth.organisationId },
      });

      if (!obligation) {
        return reply.status(404).send({ error: 'Not Found', message: 'Obligation not found' });
      }

      if (obligation.status !== 'OVERDUE') {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'GIC can only be calculated for OVERDUE obligations',
        });
      }

      // GIC rate: ALWAYS the ATO-published quarterly rate for the
      // calculation date. A caller-supplied rate override was previously
      // accepted here (and a hardcoded 11.22% fallback before that,
      // which matches no published quarter — Jan–Mar 2026 was 10.65%).
      // Both let the wrong rate be charged silently, so the override is
      // removed: if the ATO has not published the quarter's rate yet,
      // the caller gets a 400 and must retry once it is published.
      // The quarterly table applies each quarter's own published daily
      // rate (a debt spanning a quarter boundary accrues at each
      // quarter's rate) — never annualRate / 365 recomputed here.
      const asAt = body.asAtDate ? new Date(body.asAtDate) : new Date();
      const publishedRate = getGicRateForDate(asAt, ATO_GIC_QUARTERLY_RATES);
      if (!publishedRate) {
        return reply.status(400).send({
          error: 'Bad Request',
          message:
            `No published GIC rate for ${asAt.toISOString().slice(0, 10)}: ` +
            `the ATO has not published the rate for that quarter yet. ` +
            `Retry once published.`,
        });
      }
      const annualRate = publishedRate.annualRate;
      const rates = ATO_GIC_QUARTERLY_RATES;
      const calc = new GicCalculator({
        annualRate,
        dailyRate: publishedRate.dailyRate,
        rates,
      });

      const gicResult = calc.calculateBetweenDates(
        obligation.amountCents,
        obligation.dueDate,
        asAt,
      );

      // Update obligation with GIC data (fields added in Phase 4 migration)
      await (fastify.prisma.obligation as any).updateMany({
        where: { id, organisationId: auth.organisationId },
        data: {
          gicAmountCents: gicResult.gicAmountCents,
          gicDaysOverdue: gicResult.daysOverdue,
          gicCalculatedAt: asAt,
        },
      });

      const updated = await fastify.prisma.obligation.findFirst({
        where: { id, organisationId: auth.organisationId },
        include: { period: { select: { periodType: true, startDate: true, endDate: true } } },
      });

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Obligation',
        entityId: id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: {
          subAction: 'GIC_CALCULATION',
          gicAmountCents: gicResult.gicAmountCents,
          gicDaysOverdue: gicResult.daysOverdue,
          annualRate,
          dailyRate: publishedRate.dailyRate,
          ratePeriod: {
            effectiveFrom: publishedRate.effectiveFrom,
            effectiveTo: publishedRate.effectiveTo,
          },
          asAt: asAt.toISOString().slice(0, 10),
        },
      });

      return {
        obligation: updated,
        gic: {
          principalCents: gicResult.principalCents,
          gicAmountCents: gicResult.gicAmountCents,
          totalPayableCents: gicResult.totalPayableCents,
          daysOverdue: gicResult.daysOverdue,
          annualRate: gicResult.annualRate,
          // Rate + as-at on every GIC figure: the published daily rate
          // actually applied, the quarter it came from, and the date
          // the calculation was run as at.
          dailyRate: publishedRate.dailyRate,
          ratePeriod: {
            effectiveFrom: publishedRate.effectiveFrom,
            effectiveTo: publishedRate.effectiveTo,
          },
          asAt: asAt.toISOString().slice(0, 10),
          compounded: gicResult.compounded,
        },
      };
    },
  );
};
