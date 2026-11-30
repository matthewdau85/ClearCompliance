// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Core Routes
 *
 * CRUD endpoints for BAS preparation, lodgment, and management.
 *
 * POST   /bas/prepare       — Prepare BAS from locked period
 * POST   /bas/prepare-bulk  — Bulk-prepare BAS from multiple periods
 * POST   /bas/:id/lodge     — Lodge BAS + optional auto-pay
 * POST   /bas/:id/confirm-ato — Confirm ATO lodgment
 * PATCH  /bas/:id/adjustments — Update manual overrides
 * GET    /bas               — List BAS returns
 * GET    /bas/:id           — Get BAS return detail
 * DELETE /bas/:id           — Delete draft BAS return
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../../middleware/auth.js';
import {
  Action,
  PrepareBASRequestSchema,
  LodgeBASRequestSchema,
  ConfirmAtoLodgmentRequestSchema,
  BasOverridesSchema,
  UpdateBasAdjustmentsRequestSchema,
  RequestBasApprovalRequestSchema,
  ApproveBasRequestSchema,
  RejectBasRequestSchema,
} from '@clearcompliance/shared';
import '../../plugins/services.js';

export async function basCoreRoutes(fastify: FastifyInstance) {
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

      const service = fastify.services.bas;
      try {
        const basReturn = await service.prepareBas(
          auth.organisationId,
          body.periodId,
          auth.userId,
          body.autoPayOnLodge,
          request.id,
          overrides,
        );

        return reply.status(201).send({ basReturn });
      } catch (err: unknown) {
        // Handle duplicate BAS for same period (unique constraint violation)
        if (
          err &&
          typeof err === 'object' &&
          'code' in err &&
          (err as { code: string }).code === 'P2002'
        ) {
          return reply.status(409).send({
            error: 'Conflict',
            message: 'BAS already prepared for this period',
          });
        }
        throw err;
      }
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

      const service = fastify.services.bas;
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
   * POST /bas/:id/request-approval
   *
   * Submit a DRAFT BAS return for client approval.
   * Transitions DRAFT -> PENDING_APPROVAL and records the request.
   * The client approves (or rejects) it before it can be lodged.
   */
  fastify.post(
    '/bas/:id/request-approval',
    {
      schema: {
        tags: ['bas'],
        summary: 'Submit BAS for client approval',
        description:
          'Submits a DRAFT BAS return for client approval (DRAFT -> PENDING_APPROVAL). Lodgement is blocked until the client approves.',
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
      const body = RequestBasApprovalRequestSchema.parse(request.body ?? {});

      const service = fastify.services.bas;
      const approval = await service.requestApproval(
        auth.organisationId,
        id,
        auth.userId,
        request.id,
        body.note,
      );

      return { approval };
    },
  );

  /**
   * POST /bas/:id/approve
   *
   * Approve a BAS return that is pending client approval.
   * Transitions PENDING_APPROVAL -> APPROVED. Only then can it be lodged.
   * Requires the BAS_APPROVE capability (OWNER/ADMIN — the client side,
   * never the agent who prepared it). Self-approval needs explicit
   * acknowledgement and is flagged on the record.
   */
  fastify.post(
    '/bas/:id/approve',
    {
      schema: {
        tags: ['bas'],
        summary: 'Approve BAS (client sign-off)',
        description:
          'Approves a BAS return pending client approval (PENDING_APPROVAL -> APPROVED). Lodgement is unblocked only after this step.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.BAS_APPROVE);
      const { id } = request.params as { id: string };
      const body = ApproveBasRequestSchema.parse(request.body ?? {});

      const service = fastify.services.bas;
      const approval = await service.approveBas(
        auth.organisationId,
        id,
        auth.userId,
        { note: body.note, acknowledgeSelfApproval: body.acknowledgeSelfApproval },
        request.id,
      );

      return { approval };
    },
  );

  /**
   * POST /bas/:id/reject
   *
   * Reject a BAS return that is pending client approval.
   * Transitions PENDING_APPROVAL -> DRAFT so the preparer can correct it.
   * A reason is required.
   */
  fastify.post(
    '/bas/:id/reject',
    {
      schema: {
        tags: ['bas'],
        summary: 'Reject BAS (send back for correction)',
        description:
          'Rejects a BAS return pending client approval (PENDING_APPROVAL -> DRAFT). A reason is required so the preparer knows what to fix.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            reason: { type: 'string', minLength: 1 },
          },
          required: ['reason'],
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.BAS_APPROVE);
      const { id } = request.params as { id: string };
      const body = RejectBasRequestSchema.parse(request.body ?? {});

      const service = fastify.services.bas;
      const approval = await service.rejectApproval(
        auth.organisationId,
        id,
        auth.userId,
        body.reason,
        request.id,
      );

      return { approval };
    },
  );

  /**
   * GET /bas/:id/approvals
   *
   * List the approval history for a BAS return, newest first.
   */
  fastify.get(
    '/bas/:id/approvals',
    {
      schema: {
        tags: ['bas'],
        summary: 'List BAS approval history',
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

      const service = fastify.services.bas;
      const approvals = await service.getBasApprovals(auth.organisationId, id);

      return { approvals };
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

      const service = fastify.services.bas;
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

      const service = fastify.services.bas;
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

      const service = fastify.services.bas;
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

      const service = fastify.services.bas;
      const basReturn = await service.getBasReturn(auth.organisationId, id);

      return { basReturn };
    },
  );

  /**
   * DELETE /bas/:id
   *
   * Delete a DRAFT BAS return. Only DRAFT status can be deleted.
   */
  fastify.delete(
    '/bas/:id',
    {
      schema: {
        tags: ['bas'],
        summary: 'Delete draft BAS return',
        description:
          'Delete a BAS return that is still in DRAFT status. Lodged or paid returns cannot be deleted.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const { id } = request.params as { id: string };

      // Atomic delete — only deletes if status is DRAFT, avoiding TOCTOU race
      const deleted = await fastify.prisma.basReturn.deleteMany({
        where: { id, organisationId: auth.organisationId, status: 'DRAFT' },
      });

      if (deleted.count === 0) {
        // Could be not found or non-DRAFT — check which
        const existing = await fastify.prisma.basReturn.findFirst({
          where: { id, organisationId: auth.organisationId },
          select: { status: true },
        });
        if (!existing) {
          return reply.status(404).send({
            error: 'Not Found',
            message: 'BAS return not found',
          });
        }
        return reply.status(400).send({
          error: 'Bad Request',
          message: `Cannot delete BAS return with status ${existing.status}`,
        });
      }

      const auditService = fastify.services.auditLog;
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'BasReturn',
        entityId: id,
        action: 'DELETE',
        actorUserId: auth.userId,
        requestId: request.id,
      });

      return { success: true };
    },
  );

  /**
   * POST /bas/prepare-bulk
   *
   * Prepare BAS returns for multiple locked periods in one call.
   * Returns partial success — each period gets its own result or error.
   * Useful for tax agents preparing quarterly BAS across client portfolios.
   */
  fastify.post(
    '/bas/prepare-bulk',
    {
      schema: {
        tags: ['bas'],
        summary: 'Bulk-prepare BAS from multiple locked periods',
        body: {
          type: 'object',
          properties: {
            periodIds: {
              type: 'array',
              items: { type: 'string' },
              minItems: 1,
              maxItems: 52,
            },
            autoPayOnLodge: { type: 'boolean', default: true },
          },
          required: ['periodIds'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const { periodIds, autoPayOnLodge } = request.body as {
        periodIds: string[];
        autoPayOnLodge?: boolean;
      };

      const service = fastify.services.bas;
      const results: Array<{
        periodId: string;
        status: 'success' | 'error';
        basReturn?: unknown;
        error?: string;
      }> = [];

      for (const periodId of periodIds) {
        try {
          const basReturn = await service.prepareBas(
            auth.organisationId,
            periodId,
            auth.userId,
            autoPayOnLodge ?? true,
            request.id,
          );
          results.push({ periodId, status: 'success', basReturn });
        } catch (err: unknown) {
          const message =
            err &&
            typeof err === 'object' &&
            'code' in err &&
            (err as { code: string }).code === 'P2002'
              ? 'BAS already prepared for this period'
              : (err as Error).message || 'Unknown error';
          results.push({ periodId, status: 'error', error: message });
        }
      }

      const succeeded = results.filter((r) => r.status === 'success').length;
      const failed = results.filter((r) => r.status === 'error').length;

      return reply.status(succeeded > 0 ? 201 : 400).send({
        summary: { total: periodIds.length, succeeded, failed },
        results,
      });
    },
  );
}
