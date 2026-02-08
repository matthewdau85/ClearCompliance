/**
 * Account Routes (Phase B + D)
 *
 * Endpoints for account management
 * Phase D: Uses shared contracts for validation
 */

import type { FastifyPluginAsync } from 'fastify';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AccountService } from '../services/accountService.js';
import { AuditLogService } from '../services/auditLogService.js';
import {
  Action,
  CreateAccountRequestSchema,
  AccountResponseSchema,
  AccountListResponseSchema,
} from '@clearcompliance/shared';

export const accountsRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * List accounts for organisation
   * GET /accounts
   */
  fastify.get(
    '/accounts',
    {
      schema: {
        tags: ['accounts'],
        summary: 'List accounts',
        description: 'List all accounts for the authenticated organisation.',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const service = new AccountService(fastify.prisma);
      const accounts = await service.listAccounts(auth.organisationId);

      // Validate response
      const response = AccountListResponseSchema.parse({ accounts });
      return response;
    },
  );

  /**
   * Create new account
   * POST /accounts
   */
  fastify.post(
    '/accounts',
    {
      schema: {
        tags: ['accounts'],
        summary: 'Create account',
        description: 'Create a new account within the organisation.',
        body: {
          type: 'object',
          required: ['code', 'name', 'accountType'],
          properties: {
            code: { type: 'string' },
            name: { type: 'string' },
            accountType: {
              type: 'string',
              enum: ['OPERATING', 'TAX_OBLIGATION', 'REVENUE', 'EXPENSE', 'ASSET', 'LIABILITY'],
            },
            isDesignatedTaxAccount: { type: 'boolean' },
          },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireRole(request, Action.ACCOUNT_CREATE);
      const body = CreateAccountRequestSchema.parse(request.body);
      const service = new AccountService(fastify.prisma);

      const account = await service.createAccount(
        auth.organisationId,
        body.code,
        body.name,
        body.accountType,
        body.isDesignatedTaxAccount,
      );

      // Audit trail for account creation
      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Account',
        entityId: account.id,
        action: 'CREATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: {
          code: body.code,
          name: body.name,
          accountType: body.accountType,
          isDesignatedTaxAccount: body.isDesignatedTaxAccount,
        },
      });

      // Validate response
      const response = AccountResponseSchema.parse({ account });
      return response;
    },
  );

  /**
   * Get account by ID
   * GET /accounts/:id
   */
  fastify.get(
    '/accounts/:id',
    {
      schema: {
        tags: ['accounts'],
        summary: 'Get account by ID',
        description: 'Retrieve a single account by its ID.',
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string' },
          },
        },
      },
    },
    async (request, _reply) => {
      const auth = requireAuth(request);
      const id = (request.params as any).id as string;
      const service = new AccountService(fastify.prisma);

      const account = await service.getAccount(auth.organisationId, id);
      if (!account) {
        _reply.status(404);
        return { error: 'Not Found', message: 'Account not found' };
      }

      // Validate response
      const response = AccountResponseSchema.parse({ account });
      return response;
    },
  );
};
