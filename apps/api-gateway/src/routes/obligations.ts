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

const ListObligationsQuerySchema = z.object({
  periodId: z.string().optional(),
  status: z.enum(['PENDING', 'SATISFIED', 'OVERDUE', 'WAIVED']).optional(),
  limit: z.coerce.number().min(1).max(100).optional().default(50),
});

const SatisfyObligationBodySchema = z.object({
  evidencePackId: z.string().optional(),
  notes: z.string().optional(),
});

const WaiveObligationBodySchema = z.object({
  reason: z.string().min(1, 'Waiver reason is required'),
});

export const obligationsRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /obligations
   *
   * List obligations for the current organisation
   */
  fastify.get('/obligations', async (request) => {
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
  });

  /**
   * GET /obligations/:id
   *
   * Get a single obligation by ID
   */
  fastify.get('/obligations/:id', async (request, reply) => {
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
  });

  /**
   * POST /obligations/:id/satisfy
   *
   * Mark an obligation as satisfied, optionally linking to an evidence pack
   */
  fastify.post('/obligations/:id/satisfy', async (request, reply) => {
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

    const updated = await fastify.prisma.obligation.update({
      where: { id },
      data: {
        status: 'SATISFIED',
        satisfiedAt: new Date(),
        satisfiedByUserId: auth.userId,
        evidencePackId: body.evidencePackId,
        notes: body.notes,
      },
      include: {
        period: true,
        evidencePack: true,
      },
    });

    return { obligation: updated };
  });

  /**
   * POST /obligations/:id/waive
   *
   * Mark an obligation as waived with a reason
   */
  fastify.post('/obligations/:id/waive', async (request, reply) => {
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

    const updated = await fastify.prisma.obligation.update({
      where: { id },
      data: {
        status: 'WAIVED',
        notes: body.reason,
      },
      include: {
        period: true,
      },
    });

    return { obligation: updated };
  });
};
