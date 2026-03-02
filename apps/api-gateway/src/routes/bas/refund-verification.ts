// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Refund Verification Routes (TAA 1953 s 8AAZLGA)
 *
 * GET    /bas/:id/refund-verification             — Get verification + SLA
 * POST   /bas/:id/refund-verification             — Create verification
 * PATCH  /bas/:id/refund-verification             — Transition state
 * GET    /bas/:id/refund-verification/evidence     — Get evidence checklist
 * GET    /bas/:id/refund-verification/template/:id — Get messaging template
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import '../../plugins/services.js';

export async function basRefundVerificationRoutes(fastify: FastifyInstance) {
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

      const rvService = fastify.services.refundVerification;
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
      const rvService = fastify.services.refundVerification;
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

      const rvService = fastify.services.refundVerification;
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

      const rvService = fastify.services.refundVerification;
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

      const rvService = fastify.services.refundVerification;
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
}
