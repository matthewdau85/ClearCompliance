// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trust Account Routes
 *
 * Endpoints for designated tax (trust) account balances and funding.
 *
 * GET  /trust-accounts          — List designated tax accounts with balances
 * GET  /trust-accounts/summary  — Aggregated trust balance breakdown
 * POST /trust-accounts/fund     — Create a funding ledger entry
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../middleware/auth.js';
import { Action, FundTrustAccountSchema, sha256 } from '@clearcompliance/shared';
import { AuditLogService } from '../services/auditLogService.js';

export async function trustAccountsRoutes(fastify: FastifyInstance) {
  /**
   * GET /trust-accounts
   *
   * List all designated tax accounts with their current balances.
   * Balance is computed by summing all ledger entries for each account.
   */
  fastify.get(
    '/trust-accounts',
    {
      schema: {
        tags: ['payto'],
        summary: 'List designated tax accounts with balances',
        description:
          'Returns all designated tax accounts with their current balance computed from ledger entry sums. Optionally filter by periodId.',
        querystring: {
          type: 'object',
          properties: {
            periodId: { type: 'string', description: 'Optional period ID to filter balances' },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PAYTO_READ);
      const query = request.query as { periodId?: string };

      // Fetch designated tax accounts
      const accounts = await fastify.prisma.account.findMany({
        where: {
          organisationId: auth.organisationId,
          isDesignatedTaxAccount: true,
        },
        orderBy: { code: 'asc' },
      });

      // Aggregate ledger entry sums grouped by accountId
      const entryWhere: any = {
        organisationId: auth.organisationId,
        accountId: { in: accounts.map((a) => a.id) },
      };
      if (query.periodId) {
        entryWhere.periodId = query.periodId;
      }
      const balances = await fastify.prisma.ledgerEntry.groupBy({
        by: ['accountId'],
        where: entryWhere,
        _sum: { amountCents: true },
      });

      // Map balances to accounts
      const balanceMap = new Map(balances.map((b) => [b.accountId, b._sum.amountCents ?? 0]));

      const trustAccounts = accounts.map((account) => ({
        ...account,
        balanceCents: balanceMap.get(account.id) ?? 0,
      }));

      return { trustAccounts };
    },
  );

  /**
   * GET /trust-accounts/summary
   *
   * Returns total trust balance and breakdown by account code (PAYGW vs GST vs SUPER).
   */
  fastify.get(
    '/trust-accounts/summary',
    {
      schema: {
        tags: ['payto'],
        summary: 'Trust account balance summary',
        description:
          'Returns the total trust balance across all designated tax accounts, with per-account breakdown by code (PAYGW, GST, SUPER).',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PAYTO_READ);

      // Fetch designated tax accounts
      const accounts = await fastify.prisma.account.findMany({
        where: {
          organisationId: auth.organisationId,
          isDesignatedTaxAccount: true,
        },
        orderBy: { code: 'asc' },
      });

      // Aggregate ledger entry sums grouped by accountId
      const balances = await fastify.prisma.ledgerEntry.groupBy({
        by: ['accountId'],
        where: {
          organisationId: auth.organisationId,
          accountId: { in: accounts.map((a) => a.id) },
        },
        _sum: { amountCents: true },
      });

      const balanceMap = new Map(balances.map((b) => [b.accountId, b._sum.amountCents ?? 0]));

      let totalBalanceCents = 0;
      const breakdown = accounts.map((account) => {
        const balanceCents = balanceMap.get(account.id) ?? 0;
        totalBalanceCents += balanceCents;
        return {
          accountId: account.id,
          code: account.code,
          name: account.name,
          balanceCents,
        };
      });

      return {
        summary: {
          totalBalanceCents,
          breakdown,
        },
      };
    },
  );

  /**
   * POST /trust-accounts/fund
   *
   * Create a FUNDING_ALLOCATED ledger entry on a designated tax account.
   * Uses sha256 for idempotency key generation.
   */
  fastify.post(
    '/trust-accounts/fund',
    {
      schema: {
        tags: ['payto'],
        summary: 'Fund a trust account',
        description:
          'Creates a FUNDING_ALLOCATED ledger entry on the specified designated tax account.',
        body: {
          type: 'object',
          properties: {
            accountId: { type: 'string' },
            amountCents: { type: 'integer', minimum: 1 },
            description: { type: 'string', maxLength: 500 },
            periodId: { type: 'string' },
          },
          required: ['accountId', 'amountCents', 'periodId'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.PAYTO_MANAGE);
      const body = FundTrustAccountSchema.parse(request.body);

      // Verify the account exists and is a designated tax account
      const account = await fastify.prisma.account.findFirst({
        where: {
          id: body.accountId,
          organisationId: auth.organisationId,
          isDesignatedTaxAccount: true,
        },
      });

      if (!account) {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: 'Designated tax account not found' },
        });
      }

      // Verify the period exists
      const period = await fastify.prisma.period.findFirst({
        where: {
          id: body.periodId,
          organisationId: auth.organisationId,
        },
      });

      if (!period) {
        return reply.status(404).send({
          error: { code: 'NOT_FOUND', message: 'Period not found' },
        });
      }

      if (period.status !== 'OPEN') {
        return reply.status(422).send({
          error: {
            code: 'UNPROCESSABLE',
            message: `Cannot fund a ${period.status} period. Only OPEN periods accept funding.`,
          },
        });
      }

      // Generate idempotency key (deterministic within the same hour)
      const nonce = new Date().toISOString().substring(0, 13); // YYYY-MM-DDTHH
      const idempotencyKey = sha256(
        `fund_trust_${auth.organisationId}_${body.accountId}_${body.periodId}_${body.amountCents}_${nonce}`,
      );

      // Create FUNDING_ALLOCATED ledger entry
      const entry = await fastify.prisma.ledgerEntry.create({
        data: {
          organisationId: auth.organisationId,
          accountId: body.accountId,
          periodId: body.periodId,
          entryType: 'FUNDING_ALLOCATED',
          amountCents: body.amountCents,
          description: body.description ?? `Trust account funding - ${account.code}`,
          idempotencyKey,
        },
      });

      // Audit trail
      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'LedgerEntry',
        entityId: entry.id,
        action: 'CREATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: {
          entryType: 'FUNDING_ALLOCATED',
          accountId: body.accountId,
          accountCode: account.code,
          amountCents: body.amountCents,
          periodId: body.periodId,
        },
      });

      return reply.status(201).send({ entry });
    },
  );
}
