/**
 * BAS Routes
 *
 * Endpoints for BAS preparation, lodgment, and auto-payment.
 *
 * POST /bas/prepare    — Prepare BAS from locked period
 * POST /bas/:id/lodge  — Lodge BAS + optional auto-pay
 * GET  /bas            — List BAS returns
 * GET  /bas/:id        — Get BAS return detail with field mapping
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../middleware/auth.js';
import {
  Action,
  PrepareBASRequestSchema,
  LodgeBASRequestSchema,
  ConfirmAtoLodgmentRequestSchema,
  BasOverridesSchema,
  UpdateBasAdjustmentsRequestSchema,
} from '@clearcompliance/shared';
import { BasService } from '../services/basService.js';

export async function basRoutes(fastify: FastifyInstance) {
  /**
   * POST /bas/prepare
   *
   * Prepare a BAS return from a LOCKED period's ledger entries.
   * Maps every BAS field to its source ledger entries.
   */
  fastify.post(
    '/bas/prepare',
    {
      schema: {
        tags: ['bas'],
        summary: 'Prepare BAS from locked period',
        description:
          'Aggregates ledger entries into BAS fields (W1, W2, 1A, 1B, Label 9) with full source mapping.',
        body: {
          type: 'object',
          properties: {
            periodId: { type: 'string' },
            autoPayOnLodge: { type: 'boolean', default: true },
          },
          required: ['periodId'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const body = PrepareBASRequestSchema.parse(request.body);
      const rawBody = request.body as Record<string, unknown>;
      const overrides = rawBody.overrides ? BasOverridesSchema.parse(rawBody.overrides) : undefined;

      const service = new BasService(fastify.prisma);
      const basReturn = await service.prepareBas(
        auth.organisationId,
        body.periodId,
        auth.userId,
        body.autoPayOnLodge,
        request.id,
        overrides,
      );

      return reply.status(201).send({ basReturn });
    },
  );

  /**
   * POST /bas/:id/lodge
   *
   * Lodge a prepared BAS return.
   * When autoPayOnLodge is true, creates BAS_PAYMENT entries
   * on designated tax accounts and transitions to PAID.
   */
  fastify.post(
    '/bas/:id/lodge',
    {
      schema: {
        tags: ['bas'],
        summary: 'Lodge BAS and optionally auto-pay',
        description:
          'Lodges a DRAFT BAS return. If autoPayOnLodge is enabled, automatically creates BAS_PAYMENT entries withdrawing from designated tax accounts.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            autoPayOnLodge: { type: 'boolean' },
          },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.BAS_LODGE);
      const { id } = request.params as { id: string };
      const body = LodgeBASRequestSchema.parse(request.body ?? {});

      const service = new BasService(fastify.prisma);
      const basReturn = await service.lodgeAndPay(
        auth.organisationId,
        id,
        auth.userId,
        body.autoPayOnLodge,
        request.id,
      );

      return { basReturn };
    },
  );

  /**
   * POST /bas/:id/confirm-ato
   *
   * Record the ATO reference number after manual lodgment
   * via the ATO Business Portal.
   */
  fastify.post(
    '/bas/:id/confirm-ato',
    {
      schema: {
        tags: ['bas'],
        summary: 'Confirm ATO lodgment with reference number',
        description:
          'Records the ATO reference number after the user has manually lodged the BAS via the ATO Business Portal or their tax agent.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            atoReferenceNumber: { type: 'string', minLength: 1, maxLength: 50 },
          },
          required: ['atoReferenceNumber'],
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.BAS_LODGE);
      const { id } = request.params as { id: string };
      const body = ConfirmAtoLodgmentRequestSchema.parse(request.body);

      const service = new BasService(fastify.prisma);
      const basReturn = await service.confirmAtoLodgment(
        auth.organisationId,
        id,
        body.atoReferenceNumber,
        auth.userId,
        request.id,
      );

      return { basReturn };
    },
  );

  /**
   * PATCH /bas/:id/adjustments
   *
   * Update manual override fields on a DRAFT BAS return.
   * Recalculates derived GST fields and Label 9.
   */
  fastify.patch(
    '/bas/:id/adjustments',
    {
      schema: {
        tags: ['bas'],
        summary: 'Update BAS manual adjustments',
        description:
          'Updates manual classification and credit fields on a DRAFT BAS return. Recalculates all derived GST fields (G5-G8, G12-G20) and Label 9.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const { id } = request.params as { id: string };
      const overrides = UpdateBasAdjustmentsRequestSchema.parse(request.body);

      const service = new BasService(fastify.prisma);
      const basReturn = await service.updateBasAdjustments(
        auth.organisationId,
        id,
        overrides,
        auth.userId,
        request.id,
      );

      return { basReturn };
    },
  );

  /**
   * GET /bas
   *
   * List all BAS returns for the organisation.
   * Optional query parameter: periodId
   */
  fastify.get(
    '/bas',
    {
      schema: {
        tags: ['bas'],
        summary: 'List BAS returns',
        querystring: {
          type: 'object',
          properties: {
            periodId: { type: 'string' },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);
      const { periodId } = request.query as { periodId?: string };

      const service = new BasService(fastify.prisma);
      const basReturns = await service.listBasReturns(auth.organisationId, periodId);

      return { basReturns };
    },
  );

  /**
   * GET /bas/:id
   *
   * Get a single BAS return with full field mapping detail.
   */
  fastify.get(
    '/bas/:id',
    {
      schema: {
        tags: ['bas'],
        summary: 'Get BAS return detail',
        description: 'Returns the BAS return with full field-to-ledger-entry mapping.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);
      const { id } = request.params as { id: string };

      const service = new BasService(fastify.prisma);
      const basReturn = await service.getBasReturn(auth.organisationId, id);

      return { basReturn };
    },
  );
}
