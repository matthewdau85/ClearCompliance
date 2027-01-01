// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Allocation Routes (Phase S)
 *
 * API endpoints for tax allocation management.
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyPluginAsync } from 'fastify';
import { rehearsalInput, rehearse } from '../services/reserveRehearsal.js';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { AllocationService } from '../services/allocationService.js';
import { AllocationExecutionError } from '../services/allocationExecutionError.js';
import { AllocationIncompleteError } from '../services/allocationIncompleteError.js';

// Request schema for calculating allocations
const CalculateAllocationsRequestSchema = z.object({
  periodId: z.string().min(1),
});

// Request schema for executing allocations
const ExecuteAllocationsRequestSchema = z.object({
  periodId: z.string().min(1),
  allocations: z
    .array(
      z.object({
        taxType: z.enum(['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE', 'FTC', 'WET', 'LCT']),
        amountCents: z.number().int().positive(),
        targetAccountId: z.string().min(1),
      }),
    )
    .min(1)
    .max(10),
});

// Response schema for allocation recommendations
const AllocationRecommendationSchema = z.object({
  taxType: z.enum(['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE', 'FTC', 'WET', 'LCT']),
  sourceEntryIds: z.array(z.string()),
  expectedAmountCents: z.number(),
  currentAllocatedCents: z.number(),
  recommendedAllocationCents: z.number(),
  targetAccountId: z.string(),
  targetAccountCode: z.string(),
});

const AllocationResultSchema = z.object({
  periodId: z.string(),
  calculatedAt: z.string(),
  recommendations: z.array(AllocationRecommendationSchema),
  totalExpectedCents: z.number(),
  totalAllocatedCents: z.number(),
  totalGapCents: z.number(),
  pluginId: z.string(),
});

// Response schema for execute result
const ExecuteResultSchema = z.object({
  success: z.boolean(),
  entriesCreated: z.number(),
  entryIds: z.array(z.string()),
});

// Response schema for tax account balances
const TaxAccountBalanceSchema = z.object({
  accountId: z.string(),
  accountCode: z.string(),
  balanceCents: z.number(),
});

export const allocationRoutes: FastifyPluginAsync = async (fastify) => {
  if (process.env.AEGIS_REHEARSAL === 'true' && process.env.NODE_ENV !== 'production') {
    fastify.post('/allocations/rehearse', async (request, reply) => {
      requireRole(request, Action.ALLOCATION_CALCULATE);
      const parsed = rehearsalInput.safeParse(request.body);
      if (!parsed.success) return reply.status(400).send({ message: 'Invalid rehearsal input' });
      try {
        return rehearse(parsed.data);
      } catch (error) {
        if (error instanceof RangeError) return reply.status(422).send({ message: error.message });
        throw error;
      }
    });
  }

  /**
   * Calculate allocation recommendations
   * POST /api/allocations/calculate
   *
   * Analyzes ledger entries and calculates expected tax obligations.
   */
  fastify.post(
    '/allocations/calculate',
    {
      schema: {
        tags: ['allocations'],
        summary: 'Calculate allocation recommendations',
        description:
          'Analyze ledger entries and calculate expected tax obligation allocations for a period.',
        body: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ALLOCATION_CALCULATE);
      const body = CalculateAllocationsRequestSchema.parse(request.body);

      const service = new AllocationService(fastify.prisma);
      try {
        const result = await service.calculateAllocations(auth.organisationId, body.periodId);
        // Validate response
        const response = AllocationResultSchema.parse(result);
        return { allocation: response };
      } catch (error) {
        if (!(error instanceof AllocationIncompleteError)) throw error;
        return reply.status(422).send({
          code: 'ALLOCATION_INCOMPLETE',
          reason: error.reason,
          taxType: error.taxType,
          message: 'Allocation unavailable. Check source records and designated tax accounts.',
        });
      }
    },
  );

  /**
   * Execute allocations
   * POST /api/allocations/execute
   *
   * Creates ledger entries for the specified allocations.
   */
  fastify.post(
    '/allocations/execute',
    {
      schema: {
        tags: ['allocations'],
        summary: 'Execute allocations',
        description: 'Create ledger entries for the specified tax allocations.',
        body: {
          type: 'object',
          required: ['periodId', 'allocations'],
          properties: {
            periodId: { type: 'string' },
            allocations: {
              type: 'array',
              minItems: 1,
              maxItems: 10,
              items: {
                type: 'object',
                required: ['taxType', 'amountCents', 'targetAccountId'],
                properties: {
                  taxType: {
                    type: 'string',
                    enum: [
                      'PAYGW',
                      'GST',
                      'SUPER',
                      'FBT',
                      'PAYGI',
                      'MEDICARE',
                      'FTC',
                      'WET',
                      'LCT',
                    ],
                  },
                  amountCents: { type: 'integer' },
                  targetAccountId: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ALLOCATION_EXECUTE);
      const body = ExecuteAllocationsRequestSchema.parse(request.body);

      const service = new AllocationService(fastify.prisma);
      let result: Awaited<ReturnType<AllocationService['executeAllocations']>>;
      try {
        result = await service.executeAllocations(auth.organisationId, {
          periodId: body.periodId,
          allocations: body.allocations,
          actorUserId: auth.userId,
          requestId: (request as any).requestId,
        });
      } catch (error) {
        if (error instanceof AllocationIncompleteError) {
          return reply.status(422).send({
            code: 'ALLOCATION_INCOMPLETE',
            reason: error.reason,
            taxType: error.taxType,
            message: 'Allocation unavailable. Check source records and designated tax accounts.',
          });
        }
        if (error instanceof AllocationExecutionError) {
          const status =
            error.reason === 'PERIOD_NOT_FOUND'
              ? 404
              : error.reason === 'INVALID_REQUEST'
                ? 422
                : 409;
          return reply.status(status).send({
            code: 'ALLOCATION_EXECUTION_REJECTED',
            reason: error.reason,
            message: error.message,
          });
        }
        throw error;
      }

      // Validate response
      const response = ExecuteResultSchema.parse({
        success: true,
        entriesCreated: result.entriesCreated,
        entryIds: result.entryIds,
      });

      reply.status(201);
      return response;
    },
  );

  /**
   * Get tax account balances
   * GET /api/allocations/balances
   *
   * Returns current balances for all designated tax accounts.
   */
  fastify.get(
    '/allocations/balances',
    {
      schema: {
        tags: ['allocations'],
        summary: 'Get tax account balances',
        description: 'Returns current balances for all designated tax accounts.',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const service = new AllocationService(fastify.prisma);
      const balances = await service.getTaxAccountBalances(auth.organisationId);

      // Validate response
      const response = z.array(TaxAccountBalanceSchema).parse(balances);
      return { balances: response };
    },
  );

  /**
   * Get allocation history for a period
   * GET /api/allocations/history/:periodId
   *
   * Returns allocation audit events for a period.
   */
  fastify.get(
    '/allocations/history/:periodId',
    {
      schema: {
        tags: ['allocations'],
        summary: 'Get allocation history',
        description: 'Returns allocation audit events for a period.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const { periodId } = request.params as { periodId: string };

      const service = new AllocationService(fastify.prisma);
      const history = await service.getAllocationHistory(auth.organisationId, periodId);

      return { history };
    },
  );

  /**
   * Validate tax account withdrawal
   * POST /api/allocations/validate-withdrawal
   *
   * Checks if a withdrawal from a tax account is allowed.
   */
  fastify.post(
    '/allocations/validate-withdrawal',
    {
      schema: {
        tags: ['allocations'],
        summary: 'Validate tax account withdrawal',
        description: 'Check if a withdrawal from a tax account is allowed.',
        body: {
          type: 'object',
          required: ['accountId', 'amountCents', 'entryType'],
          properties: {
            accountId: { type: 'string' },
            amountCents: { type: 'integer' },
            entryType: { type: 'string' },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ALLOCATION_CALCULATE);

      const ValidateWithdrawalSchema = z.object({
        accountId: z.string().min(1),
        amountCents: z.number().int().positive(),
        entryType: z.string().min(1),
      });

      const body = ValidateWithdrawalSchema.parse(request.body);

      const service = new AllocationService(fastify.prisma);
      const result = await service.validateTaxAccountWithdrawal(
        auth.organisationId,
        body.accountId,
        // Public API uses a magnitude. Ledger debits are signed.
        -body.amountCents,
        body.entryType,
      );

      return result;
    },
  );
};
