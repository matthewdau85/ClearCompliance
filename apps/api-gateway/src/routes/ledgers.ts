/**
 * Ledger Routes (Phase B)
 *
 * Endpoints for ledger posting and balance recompute
 */

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { LedgerService } from '../services/ledgerService';

const PostEntrySchema = z.object({
  accountId: z.string().cuid(),
  periodId: z.string().cuid(),
  entryType: z.enum([
    'FUNDING_ALLOCATED',
    'PAYROLL_GROSS',
    'PAYGW_WITHHELD',
    'GST_COLLECTED',
    'GST_PAID',
    'BAS_PAYMENT',
    'ADJUSTMENT',
    'REVERSAL',
  ]),
  amountCents: z.number().int('Amount must be integer cents'),
  description: z.string().optional().nullable(),
  metadata: z.record(z.unknown()).optional().nullable(),
});

export const ledgersRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * Post ledger entry
   * POST /ledger/entries
   *
   * Validation:
   * - Amount must be integer cents
   * - Period must be OPEN
   * - Designated tax account rules enforced
   * - REVERSAL requires metadata.reversesEntryId
   */
  fastify.post('/ledger/entries', async (request, reply) => {
    const auth = requireAuth(request);
    const body = PostEntrySchema.parse(request.body);

    // Phase C: Idempotency-Key attached by middleware
    const idempotencyKey = request.idempotencyKey;

    const service = new LedgerService(fastify.prisma);

    try {
      const result = await service.postEntry(
        auth.organisationId,
        body.accountId,
        body.periodId,
        body.entryType,
        body.amountCents,
        body.description ?? null,
        body.metadata ?? null,
        idempotencyKey ?? null
      );

      // Handle response with status code (may be cached response)
      reply.status(result.statusCode);
      return result.body;
    } catch (error) {
      if (error instanceof Error) {
        // Map domain errors to HTTP status codes
        if (
          error.message.includes('locked period') ||
          error.message.includes('negative amounts') ||
          error.message.includes('BAS_PAYMENT')
        ) {
          reply.status(422);
          return { error: 'Unprocessable Entity', message: error.message };
        }
        if (error.message.includes('not found')) {
          reply.status(404);
          return { error: 'Not Found', message: error.message };
        }
      }
      throw error;
    }
  });

  /**
   * List entries for period
   * GET /periods/:periodId/ledger/entries
   */
  fastify.get('/periods/:periodId/ledger/entries', async (request) => {
    const auth = requireAuth(request);
    const periodId = (request.params as any).periodId as string;
    const service = new LedgerService(fastify.prisma);

    const entries = await service.listEntries(auth.organisationId, periodId);
    return { entries };
  });

  /**
   * Recompute balances for period
   * POST /periods/:periodId/recompute
   *
   * Returns deterministic balance for all accounts in period
   */
  fastify.post('/periods/:periodId/recompute', async (request) => {
    const auth = requireAuth(request);
    const periodId = (request.params as any).periodId as string;
    const service = new LedgerService(fastify.prisma);

    const balances = await service.recomputePeriodBalances(
      auth.organisationId,
      periodId
    );
    return { balances };
  });
};
