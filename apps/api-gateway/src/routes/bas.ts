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
import { BasWorkflowService } from '../services/basWorkflowService.js';
import { BasLabelConfigService } from '../services/basLabelConfigService.js';
import { AuditLogService } from '../services/auditLogService.js';
import { RefundVerificationService } from '../services/refundVerificationService.js';
import {
  InstalmentVariationService,
  VARIATION_REASON_CODES,
} from '../services/instalmentVariationService.js';
import { NoTfnWithholdingService } from '../services/noTfnWithholdingService.js';
import { PaymentSummaryService } from '../services/paymentSummaryService.js';
import { GstApportionmentService } from '../services/gstApportionmentService.js';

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

      const auditService = new AuditLogService(fastify.prisma);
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

  // ==========================================================================
  // REFUND VERIFICATION ROUTES (TAA 1953 s 8AAZLGA)
  // ==========================================================================

  /**
   * GET /bas/:id/refund-verification
   *
   * Get the refund verification record for a BAS return, including
   * SLA status and evidence checklist.
   */
  fastify.get(
    '/bas/:id/refund-verification',
    {
      schema: {
        tags: ['bas', 'refund-verification'],
        summary: 'Get refund verification for BAS return',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_READ);
      const { id } = request.params as { id: string };

      const rvService = new RefundVerificationService(fastify.prisma);
      const verification = await rvService.getByBasReturnId(auth.organisationId, id);

      if (!verification) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'No refund verification found for this BAS return',
        });
      }

      const sla = rvService.checkSla(verification.createdAt);
      const checklist = await rvService.getEvidenceChecklist(auth.organisationId, id);

      return { verification, sla, checklist };
    },
  );

  /**
   * POST /bas/:id/refund-verification
   *
   * Create a refund verification record for a BAS return with a negative
   * Label 9 (refund owed by ATO). Typically called automatically on lodge,
   * but can be triggered manually.
   */
  fastify.post(
    '/bas/:id/refund-verification',
    {
      schema: {
        tags: ['bas', 'refund-verification'],
        summary: 'Create refund verification for BAS return',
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

      // Verify the BAS return exists and has negative total
      const basReturn = await fastify.prisma.basReturn.findFirst({
        where: { id, organisationId: auth.organisationId },
        select: { id: true, totalPayableCents: true, status: true },
      });

      if (!basReturn) {
        return reply.status(404).send({ error: 'Not Found', message: 'BAS return not found' });
      }

      if (basReturn.totalPayableCents >= 0) {
        return reply.status(400).send({
          error: 'Bad Request',
          message:
            'Refund verification only applies to BAS returns with negative total (refund owed)',
        });
      }

      // Check if already exists
      const rvService = new RefundVerificationService(fastify.prisma);
      const existing = await rvService.getByBasReturnId(auth.organisationId, id);
      if (existing) {
        return reply.status(409).send({
          error: 'Conflict',
          message: 'Refund verification already exists for this BAS return',
        });
      }

      const verification = await rvService.create(
        auth.organisationId,
        id,
        basReturn.totalPayableCents,
        auth.userId,
        request.id,
      );

      return reply.status(201).send({ verification });
    },
  );

  /**
   * PATCH /bas/:id/refund-verification
   *
   * Transition the refund verification to a new state.
   * Validates against the 6-state machine.
   */
  fastify.patch(
    '/bas/:id/refund-verification',
    {
      schema: {
        tags: ['bas', 'refund-verification'],
        summary: 'Update refund verification status',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            newStatus: {
              type: 'string',
              enum: ['REFUND_NOTIFIED', 'INFO_REQUESTED', 'UNDER_REVIEW', 'RELEASED', 'OFFSET'],
            },
            atoNoticeDate: { type: 'string', format: 'date-time' },
            infoRequestDate: { type: 'string', format: 'date-time' },
            releaseDate: { type: 'string', format: 'date-time' },
            retainedAmountCents: { type: 'integer', minimum: 0 },
            offsetAmountCents: { type: 'integer', minimum: 0 },
            notes: { type: 'string' },
            evidenceChecklist: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  checked: { type: 'boolean' },
                },
                required: ['id', 'label', 'checked'],
              },
            },
          },
          required: ['newStatus'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_PREPARE);
      const { id } = request.params as { id: string };
      const body = request.body as {
        newStatus: string;
        atoNoticeDate?: string;
        infoRequestDate?: string;
        releaseDate?: string;
        retainedAmountCents?: number;
        offsetAmountCents?: number;
        notes?: string;
        evidenceChecklist?: Array<{ id: string; label: string; checked: boolean }>;
      };

      const rvService = new RefundVerificationService(fastify.prisma);
      try {
        const verification = await rvService.transition(
          auth.organisationId,
          id,
          {
            newStatus: body.newStatus as any,
            atoNoticeDate: body.atoNoticeDate ? new Date(body.atoNoticeDate) : undefined,
            infoRequestDate: body.infoRequestDate ? new Date(body.infoRequestDate) : undefined,
            releaseDate: body.releaseDate ? new Date(body.releaseDate) : undefined,
            retainedAmountCents: body.retainedAmountCents,
            offsetAmountCents: body.offsetAmountCents,
            notes: body.notes,
            evidenceChecklist: body.evidenceChecklist,
          },
          auth.userId,
          request.id,
        );

        const sla = rvService.checkSla(verification.createdAt);
        return { verification, sla };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error';
        if (message.includes('Invalid transition') || message.includes('not found')) {
          return reply.status(400).send({ error: 'Bad Request', message });
        }
        throw err;
      }
    },
  );

  /**
   * GET /bas/:id/refund-verification/evidence
   *
   * Get the evidence checklist for a refund verification.
   */
  fastify.get(
    '/bas/:id/refund-verification/evidence',
    {
      schema: {
        tags: ['bas', 'refund-verification'],
        summary: 'Get refund verification evidence checklist',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_READ);
      const { id } = request.params as { id: string };

      const rvService = new RefundVerificationService(fastify.prisma);
      try {
        const checklist = await rvService.getEvidenceChecklist(auth.organisationId, id);
        return { checklist };
      } catch {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Refund verification not found',
        });
      }
    },
  );

  /**
   * GET /bas/:id/refund-verification/template/:templateId
   *
   * Get a populated messaging template for refund communication.
   */
  fastify.get(
    '/bas/:id/refund-verification/template/:templateId',
    {
      schema: {
        tags: ['bas', 'refund-verification'],
        summary: 'Get refund messaging template',
        params: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            templateId: { type: 'string', enum: ['INFO_RESPONSE', 'OBJECTION', 'FOLLOW_UP'] },
          },
          required: ['id', 'templateId'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_READ);
      const { id, templateId } = request.params as { id: string; templateId: string };

      const rvService = new RefundVerificationService(fastify.prisma);
      const verification = await rvService.getByBasReturnId(auth.organisationId, id);
      if (!verification) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Refund verification not found',
        });
      }

      // Fetch org details for template population
      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: { name: true, abn: true },
      });

      const basReturn = await fastify.prisma.basReturn.findFirst({
        where: { id, organisationId: auth.organisationId },
        select: { id: true, lodgedAt: true, period: { select: { endDate: true } } },
      });

      const sla = rvService.checkSla(verification.createdAt);

      try {
        const template = rvService.getMessagingTemplate(
          templateId as 'INFO_RESPONSE' | 'OBJECTION' | 'FOLLOW_UP',
          {
            expectedAmount: `$${(verification.expectedAmountCents / 100).toFixed(2)}`,
            basReturnId: id,
            orgName: org?.name ?? '',
            abn: org?.abn ?? '',
            lodgedDate: basReturn?.lodgedAt?.toISOString().split('T')[0] ?? '',
            periodEnd: basReturn?.period?.endDate?.toISOString().split('T')[0] ?? '',
            infoRequestDate: verification.infoRequestDate?.toISOString().split('T')[0] ?? '',
            daysElapsed: String(sla.daysElapsed),
            attachmentList: '(See attached)',
            objectionGrounds: '(Specify grounds)',
          },
        );
        return { template };
      } catch {
        return reply.status(400).send({
          error: 'Bad Request',
          message: `Unknown template: ${templateId}`,
        });
      }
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

      const service = new BasService(fastify.prisma);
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

  // ==========================================================================
  // PAYG DIVISION 45 — INSTALMENT VARIATION ROUTES
  // ==========================================================================

  /**
   * POST /bas/instalment/calculate
   *
   * Calculate PAYG instalment amount (Division 45).
   * Optionally apply an ATO-approved variation.
   */
  fastify.post(
    '/bas/instalment/calculate',
    {
      schema: {
        tags: ['bas'],
        summary: 'Calculate PAYG instalment with optional variation (Div 45)',
        description:
          'Calculates PAYG instalment T-label values. Supports standard calculation (T1 x T2) ' +
          'and ATO-approved variations under ITAA 1997 Division 45.',
        body: {
          type: 'object',
          properties: {
            t1InstalmentIncomeCents: { type: 'integer', minimum: 0 },
            t2RateBasisPoints: { type: 'integer', minimum: 0, maximum: 10000 },
            gdpUpliftFactor: { type: 'number', minimum: 1, maximum: 2, default: 1.0 },
            variation: {
              type: 'object',
              properties: {
                variedAmountCents: { type: 'integer', minimum: 0 },
                reasonCode: {
                  type: 'string',
                  enum: [...VARIATION_REASON_CODES],
                },
              },
              required: ['variedAmountCents', 'reasonCode'],
            },
          },
          required: ['t1InstalmentIncomeCents', 't2RateBasisPoints'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.BAS_PREPARE);
      const body = request.body as {
        t1InstalmentIncomeCents: number;
        t2RateBasisPoints: number;
        gdpUpliftFactor?: number;
        variation?: { variedAmountCents: number; reasonCode: string };
      };

      const service = new InstalmentVariationService();
      const result = service.calculateWithVariation(
        {
          t1InstalmentIncomeCents: body.t1InstalmentIncomeCents,
          t2RateBasisPoints: body.t2RateBasisPoints,
          gdpUpliftFactor: body.gdpUpliftFactor ?? 1.0,
        },
        body.variation,
      );

      return { instalment: result };
    },
  );

  /**
   * POST /bas/instalment/validate-variation
   *
   * Validate a proposed PAYG instalment variation against ATO
   * reasonableness thresholds to check for GIC shortfall risk.
   */
  fastify.post(
    '/bas/instalment/validate-variation',
    {
      schema: {
        tags: ['bas'],
        summary: 'Validate instalment variation reasonableness',
        description:
          'Checks whether a proposed variation is within ATO reasonableness thresholds. ' +
          'Warns if the varied amount may trigger GIC shortfall penalty.',
        body: {
          type: 'object',
          properties: {
            variedAmountCents: { type: 'integer', minimum: 0 },
            estimatedActualTaxCents: { type: 'integer', minimum: 0 },
          },
          required: ['variedAmountCents', 'estimatedActualTaxCents'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.BAS_PREPARE);
      const body = request.body as {
        variedAmountCents: number;
        estimatedActualTaxCents: number;
      };

      const service = new InstalmentVariationService();
      const validation = service.validateVariationReasonableness(
        body.variedAmountCents,
        body.estimatedActualTaxCents,
      );

      return { validation };
    },
  );

  // ==========================================================================
  // NO-TFN WITHHOLDING ROUTES
  // ==========================================================================

  /**
   * POST /bas/no-tfn/calculate
   *
   * Calculate withholding for a payment to a payee without a TFN.
   * Applies the flat 47% rate (top marginal + Medicare Levy).
   */
  fastify.post(
    '/bas/no-tfn/calculate',
    {
      schema: {
        tags: ['bas'],
        summary: 'Calculate no-TFN withholding (47% flat rate)',
        description:
          'Calculates PAYGW at the no-TFN rate (47% = 45% tax + 2% Medicare). ' +
          'Per TAA 1953 Schedule 1 s 12-140.',
        body: {
          type: 'object',
          properties: {
            grossPaymentCents: { type: 'integer', minimum: 0 },
          },
          required: ['grossPaymentCents'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = request.body as { grossPaymentCents: number };

      const service = new NoTfnWithholdingService();
      const result = service.calculateWithBreakdown(body.grossPaymentCents);

      return { withholding: result };
    },
  );

  /**
   * GET /bas/:id/no-tfn-summary
   *
   * Scan a BAS return's period for no-TFN entries and return a summary.
   */
  fastify.get(
    '/bas/:id/no-tfn-summary',
    {
      schema: {
        tags: ['bas'],
        summary: 'Get no-TFN withholding summary for BAS period',
        description:
          'Scans ledger entries in the BAS return period for no-TFN flagged entries ' +
          'and returns aggregate totals.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_READ);
      const { id } = request.params as { id: string };

      // Get BAS return to find the period
      const basReturn = await fastify.prisma.basReturn.findFirst({
        where: { id, organisationId: auth.organisationId },
        select: { periodId: true },
      });

      if (!basReturn) {
        return reply.status(404).send({ error: 'Not Found', message: 'BAS return not found' });
      }

      const noTfnService = new NoTfnWithholdingService(fastify.prisma);
      const summary = await noTfnService.scanPeriodForNoTfnEntries(
        auth.organisationId,
        basReturn.periodId,
      );

      return { summary };
    },
  );

  // ==========================================================================
  // PAYMENT SUMMARY ROUTES
  // ==========================================================================

  /**
   * POST /bas/payment-summaries/generate
   *
   * Generate PAYG Individual Non-Business payment summaries
   * for a financial year.
   */
  fastify.post(
    '/bas/payment-summaries/generate',
    {
      schema: {
        tags: ['bas'],
        summary: 'Generate individual non-business payment summaries',
        description:
          'Generates ATO NAT 0046 PAYG Payment Summary data for each payee ' +
          'identified in ledger entries for the specified financial year.',
        body: {
          type: 'object',
          properties: {
            financialYear: {
              type: 'string',
              pattern: '^\\d{4}-\\d{2}$',
              description: 'Financial year (e.g. "2025-26")',
            },
          },
          required: ['financialYear'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);
      const body = request.body as { financialYear: string };

      const service = new PaymentSummaryService(fastify.prisma);
      const summaries = await service.generateIndividualNonBusiness(
        auth.organisationId,
        body.financialYear,
      );

      return { summaries, count: summaries.length };
    },
  );

  /**
   * POST /bas/payment-summaries/annual-report
   *
   * Generate Annual Payment Summary Report (NAT 0053) for a financial year.
   */
  fastify.post(
    '/bas/payment-summaries/annual-report',
    {
      schema: {
        tags: ['bas'],
        summary: 'Generate annual payment summary report',
        description:
          'Generates ATO NAT 0053 annual report with total employees paid, ' +
          'total gross, total withheld, and total super for the financial year.',
        body: {
          type: 'object',
          properties: {
            financialYear: {
              type: 'string',
              pattern: '^\\d{4}-\\d{2}$',
              description: 'Financial year (e.g. "2025-26")',
            },
          },
          required: ['financialYear'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);
      const body = request.body as { financialYear: string };

      const service = new PaymentSummaryService(fastify.prisma);
      const report = await service.generateAnnualReport(auth.organisationId, body.financialYear);

      return { report };
    },
  );

  // ==========================================================================
  // GST APPORTIONMENT ROUTES
  // ==========================================================================

  /**
   * POST /bas/gst-apportionment/calculate
   *
   * Calculate GST input tax credit apportionment for mixed-supply acquisitions.
   */
  fastify.post(
    '/bas/gst-apportionment/calculate',
    {
      schema: {
        tags: ['bas'],
        summary: 'Calculate GST mixed-supply apportionment',
        description:
          'Calculates the creditable portion of GST on partly-creditable acquisitions. ' +
          'Supports direct attribution (ATO preferred) and turnover-based methods. ' +
          'Per GSTR 2006/3.',
        body: {
          type: 'object',
          properties: {
            method: {
              type: 'string',
              enum: ['DIRECT_ATTRIBUTION', 'TURNOVER_BASED'],
              default: 'DIRECT_ATTRIBUTION',
            },
            totalGstCents: { type: 'integer', minimum: 0 },
            taxableUsePercent: {
              type: 'number',
              minimum: 0,
              maximum: 100,
              description: 'Required for DIRECT_ATTRIBUTION method',
            },
            taxableSuppliesCents: {
              type: 'integer',
              minimum: 0,
              description: 'Required for TURNOVER_BASED method',
            },
            totalSuppliesCents: {
              type: 'integer',
              minimum: 1,
              description: 'Required for TURNOVER_BASED method',
            },
          },
          required: ['totalGstCents'],
        },
      },
    },
    async (request, reply) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = request.body as {
        method?: string;
        totalGstCents: number;
        taxableUsePercent?: number;
        taxableSuppliesCents?: number;
        totalSuppliesCents?: number;
      };

      const service = new GstApportionmentService();

      if (body.method === 'TURNOVER_BASED') {
        if (body.taxableSuppliesCents === undefined || body.totalSuppliesCents === undefined) {
          return reply.status(400).send({
            error: 'Bad Request',
            message: 'TURNOVER_BASED method requires taxableSuppliesCents and totalSuppliesCents',
          });
        }
        const result = service.calculateTurnoverBased({
          totalGstCents: body.totalGstCents,
          taxableSuppliesCents: body.taxableSuppliesCents,
          totalSuppliesCents: body.totalSuppliesCents,
        });
        return { apportionment: result };
      }

      // Default: DIRECT_ATTRIBUTION
      if (body.taxableUsePercent === undefined) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'DIRECT_ATTRIBUTION method requires taxableUsePercent',
        });
      }
      const result = service.calculateApportionment({
        totalGstCents: body.totalGstCents,
        taxableUsePercent: body.taxableUsePercent,
      });
      return { apportionment: result };
    },
  );

  /**
   * POST /bas/gst-apportionment/batch
   *
   * Batch-calculate GST apportionment for multiple acquisitions.
   */
  fastify.post(
    '/bas/gst-apportionment/batch',
    {
      schema: {
        tags: ['bas'],
        summary: 'Batch GST apportionment for multiple acquisitions',
        description:
          'Processes multiple mixed-supply acquisitions and returns individual ' +
          'and aggregate creditable amounts using direct attribution.',
        body: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  acquisitionId: { type: 'string' },
                  totalGstCents: { type: 'integer', minimum: 0 },
                  taxableUsePercent: { type: 'number', minimum: 0, maximum: 100 },
                },
                required: ['acquisitionId', 'totalGstCents', 'taxableUsePercent'],
              },
              minItems: 1,
              maxItems: 500,
            },
          },
          required: ['items'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = request.body as {
        items: Array<{
          acquisitionId: string;
          totalGstCents: number;
          taxableUsePercent: number;
        }>;
      };

      const service = new GstApportionmentService();
      const result = service.calculateBatch(body.items);

      return { batch: result };
    },
  );

  /**
   * POST /bas/gst-apportionment/annual-adjustment
   *
   * Calculate Division 129 annual adjustment for changing creditable use.
   */
  fastify.post(
    '/bas/gst-apportionment/annual-adjustment',
    {
      schema: {
        tags: ['bas'],
        summary: 'Calculate Div 129 annual GST adjustment',
        description:
          'Calculates the increasing or decreasing adjustment when the creditable ' +
          'proportion of an acquisition changes between financial years.',
        body: {
          type: 'object',
          properties: {
            originalGstCents: { type: 'integer', minimum: 0 },
            originalCreditablePercent: { type: 'number', minimum: 0, maximum: 100 },
            currentCreditablePercent: { type: 'number', minimum: 0, maximum: 100 },
            adjustmentPeriodNumber: { type: 'integer', minimum: 1 },
            totalAdjustmentPeriods: { type: 'integer', enum: [5, 10] },
          },
          required: [
            'originalGstCents',
            'originalCreditablePercent',
            'currentCreditablePercent',
            'adjustmentPeriodNumber',
            'totalAdjustmentPeriods',
          ],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = request.body as {
        originalGstCents: number;
        originalCreditablePercent: number;
        currentCreditablePercent: number;
        adjustmentPeriodNumber: number;
        totalAdjustmentPeriods: number;
      };

      const service = new GstApportionmentService();
      const result = service.calculateAnnualAdjustment(body);

      return { adjustment: result };
    },
  );

  // ─── BAS Workflow Status ─────────────────────────────────────────────────

  /**
   * GET /bas/workflow-status
   *
   * Aggregated workflow status endpoint. Returns integration count,
   * period info, ledger summary, allocation gaps, reconciliation status,
   * BAS fields, upcoming obligations, and derived step statuses — all
   * in a single API call.
   */
  fastify.get(
    '/bas/workflow-status',
    {
      schema: {
        tags: ['bas'],
        summary: 'Get aggregated BAS workflow status',
        description:
          'Returns a unified workflow status combining integration, period, ledger, allocation, ' +
          'reconciliation, BAS, and obligation data. Replaces 6 parallel API calls.',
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

      const workflowService = new BasWorkflowService(fastify.prisma);
      const status = await workflowService.getWorkflowStatus(auth.organisationId, periodId);

      return { workflowStatus: status };
    },
  );

  // ─── BAS Label Configuration ─────────────────────────────────────────────

  /**
   * GET /bas/labels
   *
   * Returns the applicable BAS labels for the current organisation
   * based on its tax registration profile and BAS reporting mode.
   */
  fastify.get(
    '/bas/labels',
    {
      schema: {
        tags: ['bas'],
        summary: 'Get applicable BAS labels for the organisation',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);

      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          gstRegistered: true,
          paygwRegistered: true,
          isEmployer: true,
          fbtLiable: true,
          paygiLiable: true,
          fuelTaxCredits: true,
          wetLiable: true,
          lctLiable: true,
          simplerBas: true,
        },
      });

      if (!org) throw new Error('Organisation not found');

      const labelService = new BasLabelConfigService();
      const labels = labelService.getApplicableLabels(org);
      const overrides = labelService.getOverrideLabels(org);
      const categories = labelService.getApplicableCategories(org);
      const mode = labelService.getReportingMode(org.simplerBas);

      return {
        reportingMode: mode,
        applicableCategories: categories,
        totalLabels: labels.length,
        labels,
        overrideFields: overrides,
      };
    },
  );
}
