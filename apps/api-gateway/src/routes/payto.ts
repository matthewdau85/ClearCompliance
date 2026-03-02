// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PayTo Routes
 *
 * Endpoints for PayTo agreement management and payment submission.
 *
 * POST   /payto/agreements          — Create a new PayTo agreement
 * GET    /payto/agreements          — List all agreements
 * GET    /payto/agreements/:id      — Get agreement detail
 * PATCH  /payto/agreements/:id      — Update agreement status (suspend/revoke)
 * POST   /payto/agreements/:id/pay  — Submit a payment against an agreement
 * GET    /payto/payments            — List all payments
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../middleware/auth.js';
import {
  Action,
  CreatePayToAgreementSchema,
  UpdatePayToAgreementSchema,
  SubmitPayToPaymentSchema,
} from '@clearcompliance/shared';
import { PayToService } from '../services/paytoService.js';

export async function paytoRoutes(fastify: FastifyInstance) {
  /**
   * POST /payto/agreements
   *
   * Create a new PayTo agreement (mandate) for the organisation.
   * In MOCK mode, the agreement is auto-activated immediately.
   */
  fastify.post(
    '/payto/agreements',
    {
      schema: {
        tags: ['payto'],
        summary: 'Create PayTo agreement',
        description:
          'Creates a new PayTo mandate linking a debtor bank account. In MOCK mode the agreement is auto-activated.',
        body: {
          type: 'object',
          properties: {
            provider: { type: 'string', enum: ['ZEPTO', 'MONOOVA', 'MOCK'] },
            debtorName: { type: 'string', minLength: 1, maxLength: 200 },
            debtorBSB: { type: 'string', pattern: '^\\d{6}$' },
            debtorAccountNumber: { type: 'string', minLength: 4, maxLength: 20 },
            maxAmountCents: { type: 'integer', minimum: 1 },
            frequency: { type: 'string', enum: ['QUARTERLY', 'MONTHLY', 'AD_HOC'] },
          },
          required: [
            'provider',
            'debtorName',
            'debtorBSB',
            'debtorAccountNumber',
            'maxAmountCents',
          ],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PAYTO_MANAGE);
      const body = CreatePayToAgreementSchema.parse(request.body);

      const service = new PayToService(fastify.prisma);
      const agreement = await service.createAgreement(
        auth.organisationId,
        body,
        auth.userId,
        request.id,
      );

      return reply.status(201).send({ agreement });
    },
  );

  /**
   * GET /payto/agreements
   *
   * List all PayTo agreements for the organisation.
   */
  fastify.get(
    '/payto/agreements',
    {
      schema: {
        tags: ['payto'],
        summary: 'List PayTo agreements',
        description: 'Returns all PayTo agreements for the organisation.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PAYTO_READ);

      const service = new PayToService(fastify.prisma);
      const agreements = await service.listAgreements(auth.organisationId);

      return { agreements };
    },
  );

  /**
   * GET /payto/agreements/:id
   *
   * Get a single PayTo agreement by ID.
   */
  fastify.get(
    '/payto/agreements/:id',
    {
      schema: {
        tags: ['payto'],
        summary: 'Get PayTo agreement detail',
        description: 'Returns a single PayTo agreement with full details.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PAYTO_READ);
      const { id } = request.params as { id: string };

      const service = new PayToService(fastify.prisma);
      const agreement = await service.getAgreement(auth.organisationId, id);

      return { agreement };
    },
  );

  /**
   * PATCH /payto/agreements/:id
   *
   * Update a PayTo agreement status (SUSPENDED or REVOKED).
   */
  fastify.patch(
    '/payto/agreements/:id',
    {
      schema: {
        tags: ['payto'],
        summary: 'Update PayTo agreement status',
        description:
          'Suspends or revokes a PayTo agreement. Only ACTIVE agreements can be suspended; ACTIVE or SUSPENDED can be revoked.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['SUSPENDED', 'REVOKED'] },
          },
          required: ['status'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PAYTO_MANAGE);
      const { id } = request.params as { id: string };
      const body = UpdatePayToAgreementSchema.parse(request.body);

      const service = new PayToService(fastify.prisma);
      const agreement = await service.updateAgreementStatus(
        auth.organisationId,
        id,
        body.status,
        auth.userId,
        request.id,
      );

      return { agreement };
    },
  );

  /**
   * POST /payto/agreements/:id/pay
   *
   * Submit a PayTo payment against an active agreement.
   * Links the payment to a BAS return.
   */
  fastify.post(
    '/payto/agreements/:id/pay',
    {
      schema: {
        tags: ['payto'],
        summary: 'Submit PayTo payment',
        description:
          'Submits a PayTo payment against an active agreement for a specific BAS return. In MOCK mode the payment is auto-settled.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          properties: {
            basReturnId: { type: 'string' },
            amountCents: { type: 'integer', minimum: 1 },
          },
          required: ['basReturnId', 'amountCents'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PAYTO_MANAGE);
      const { id } = request.params as { id: string };
      const body = SubmitPayToPaymentSchema.parse(request.body);

      const service = new PayToService(fastify.prisma);
      const payment = await service.submitPayment(
        auth.organisationId,
        id,
        body.basReturnId,
        body.amountCents,
        auth.userId,
        request.id,
      );

      return reply.status(201).send({ payment });
    },
  );

  /**
   * GET /payto/payments
   *
   * List all PayTo payments for the organisation with agreement details.
   */
  fastify.get(
    '/payto/payments',
    {
      schema: {
        tags: ['payto'],
        summary: 'List PayTo payments',
        description:
          'Returns all PayTo payments for the organisation, including linked agreement info.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PAYTO_READ);

      const service = new PayToService(fastify.prisma);
      const payments = await service.listPayments(auth.organisationId);

      return { payments };
    },
  );
}
