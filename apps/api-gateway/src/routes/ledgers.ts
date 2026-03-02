// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Ledger Routes (Phase B + C + D)
 *
 * Endpoints for ledger posting and balance recompute
 * Phase D: Uses shared contracts for validation
 */

import type { FastifyPluginAsync } from 'fastify';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { LedgerService, LatePostingError } from '../services/ledgerService.js';
import { AuditLogService } from '../services/auditLogService.js';
import {
  Action,
  PostEntryRequestSchema,
  EntryResponseSchema,
  EntryListResponseSchema,
  BalanceListResponseSchema,
} from '@clearcompliance/shared';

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
  fastify.post(
    '/ledger/entries',
    {
      schema: {
        tags: ['ledgers'],
        summary: 'Post ledger entry',
        description: 'Post a new ledger entry. Supports idempotency via Idempotency-Key header.',
        body: {
          type: 'object',
          required: ['accountId', 'periodId', 'entryType', 'amountCents'],
          properties: {
            accountId: { type: 'string' },
            periodId: { type: 'string' },
            entryType: {
              type: 'string',
              enum: [
                'FUNDING_ALLOCATED',
                'PAYROLL_GROSS',
                'PAYGW_WITHHELD',
                'GST_COLLECTED',
                'GST_PAID',
                'BAS_PAYMENT',
                'ADJUSTMENT',
                'REVERSAL',
              ],
            },
            amountCents: { type: 'integer' },
            description: { type: 'string' },
            postedAt: {
              type: 'string',
              format: 'date-time',
              description: 'Optional entry date; defaults to now()',
            },
            metadata: { type: 'object' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.LEDGER_CREATE);
      const body = PostEntryRequestSchema.parse(request.body);

      // Phase C: Idempotency-Key attached by middleware
      const idempotencyKey = request.idempotencyKey;

      const service = new LedgerService(fastify.prisma);

      try {
        const postedAt = (request.body as any).postedAt
          ? new Date((request.body as any).postedAt)
          : undefined;

        const result = await service.postEntry(
          auth.organisationId,
          body.accountId,
          body.periodId,
          body.entryType,
          body.amountCents,
          body.description ?? null,
          body.metadata ?? null,
          idempotencyKey ?? null,
          postedAt,
        );

        // Handle response with status code (may be cached response)
        // Validate response (even if cached)
        const response = EntryResponseSchema.parse(result.body);

        // Emit audit event for new entries (not cached idempotent responses)
        if (result.statusCode === 201) {
          const auditService = new AuditLogService(fastify.prisma);
          await auditService.emitAuditEvent({
            organisationId: auth.organisationId,
            entityType: 'LedgerEntry',
            entityId: response.entry.id,
            action: 'CREATE',
            actorUserId: auth.userId,
            metadata: {
              entryType: body.entryType,
              amountCents: body.amountCents,
              accountId: body.accountId,
              periodId: body.periodId,
            },
          });
        }

        reply.status(result.statusCode);
        return response;
      } catch (error) {
        if (error instanceof LatePostingError) {
          reply.status(422);
          return { error: 'Unprocessable Entity', code: 'LATE_POSTING', message: error.message };
        }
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
    },
  );

  /**
   * List entries for period
   * GET /periods/:periodId/ledger/entries
   */
  fastify.get(
    '/periods/:periodId/ledger/entries',
    {
      schema: {
        tags: ['ledgers'],
        summary: 'List entries for period',
        description: 'List all ledger entries for a specific period.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const periodId = (request.params as any).periodId as string;
      const service = new LedgerService(fastify.prisma);

      const entries = await service.listEntries(auth.organisationId, periodId);

      // Validate response
      const response = EntryListResponseSchema.parse({ entries });
      return response;
    },
  );

  /**
   * List entries for period (query-based alias)
   * GET /ledger/entries?periodId=xxx
   */
  fastify.get(
    '/ledger/entries',
    {
      schema: {
        tags: ['ledgers'],
        summary: 'List entries by query',
        description: 'List ledger entries filtered by periodId query parameter.',
        querystring: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const periodId = (request.query as any).periodId as string;
      if (!periodId) {
        return reply.status(400).send({ error: 'periodId query parameter is required' });
      }
      const service = new LedgerService(fastify.prisma);

      const entries = await service.listEntries(auth.organisationId, periodId);

      // Validate response
      const response = EntryListResponseSchema.parse({ entries });
      return response;
    },
  );

  /**
   * Export ledger entries as CSV
   * GET /periods/:periodId/ledger/export
   */
  fastify.get(
    '/periods/:periodId/ledger/export',
    {
      schema: {
        tags: ['ledgers'],
        summary: 'Export ledger entries as CSV',
        description: 'Export all ledger entries for a period as a CSV file.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
        querystring: {
          type: 'object',
          properties: {
            format: { type: 'string', enum: ['csv'], default: 'csv' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const periodId = (request.params as any).periodId as string;
      const service = new LedgerService(fastify.prisma);

      const entries = await service.listEntries(auth.organisationId, periodId);

      // CSV helper: escape fields containing commas, quotes, or newlines
      const escapeCsv = (val: string): string => {
        if (val.includes(',') || val.includes('"') || val.includes('\n')) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      };

      const headers = ['Date', 'Type', 'Description', 'Debit', 'Credit', 'Account', 'Reference'];
      const rows = entries.map((entry: any) => {
        const amountDollars = Math.abs(entry.amountCents) / 100;
        const debit = entry.amountCents > 0 ? amountDollars.toFixed(2) : '';
        const credit = entry.amountCents < 0 ? amountDollars.toFixed(2) : '';
        const accountCode = entry.account?.code || entry.accountId;
        const ref = entry.id;
        return [
          escapeCsv(new Date(entry.postedAt).toISOString().slice(0, 10)),
          escapeCsv(entry.entryType),
          escapeCsv(entry.description || ''),
          debit,
          credit,
          escapeCsv(accountCode),
          escapeCsv(ref),
        ].join(',');
      });

      const csv = [headers.join(','), ...rows].join('\n');

      reply.header('Content-Type', 'text/csv');
      reply.header('Content-Disposition', `attachment; filename="ledger-${periodId}.csv"`);
      return reply.send(csv);
    },
  );

  /**
   * Recompute balances for period
   * POST /periods/:periodId/recompute
   *
   * Returns deterministic balance for all accounts in period
   */
  fastify.post(
    '/periods/:periodId/recompute',
    {
      schema: {
        tags: ['ledgers'],
        summary: 'Recompute balances',
        description: 'Recompute deterministic balances for all accounts in a period.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.LEDGER_RECOMPUTE);
      const periodId = (request.params as any).periodId as string;
      const service = new LedgerService(fastify.prisma);

      const balances = await service.recomputePeriodBalances(auth.organisationId, periodId);

      // Validate response
      const response = BalanceListResponseSchema.parse({ balances });
      return response;
    },
  );
};
