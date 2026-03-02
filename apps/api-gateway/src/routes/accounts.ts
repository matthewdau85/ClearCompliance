// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
import { z } from 'zod';
import {
  Action,
  CreateAccountRequestSchema,
  AccountResponseSchema,
  AccountListResponseSchema,
} from '@clearcompliance/shared';

const UpdateAccountBodySchema = z.object({
  name: z.string().min(1).optional(),
  isDesignatedTaxAccount: z.boolean().optional(),
  version: z.number().int().min(1),
});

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

  /**
   * Update account
   * PATCH /accounts/:id
   *
   * Uses optimistic concurrency control via version field.
   * Returns 409 Conflict if the version has changed since the client last read.
   */
  fastify.patch(
    '/accounts/:id',
    {
      schema: {
        tags: ['accounts'],
        summary: 'Update account',
        description:
          'Update an account. Requires version field for optimistic concurrency control.',
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string' },
          },
        },
        body: {
          type: 'object',
          required: ['version'],
          properties: {
            name: { type: 'string' },
            isDesignatedTaxAccount: { type: 'boolean' },
            version: { type: 'integer' },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ACCOUNT_UPDATE);
      const { id } = request.params as { id: string };
      const body = UpdateAccountBodySchema.parse(request.body);
      const { version, ...data } = body;

      const service = new AccountService(fastify.prisma);
      const account = await service.updateAccount(auth.organisationId, id, version, data);

      if (!account) {
        return reply.status(409).send({
          error: 'Conflict',
          message: 'Account was modified by another request. Please refresh and try again.',
        });
      }

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Account',
        entityId: id,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        changes: Object.fromEntries(
          Object.entries(data).map(([k, v]) => [k, { old: null, new: v }]),
        ),
      });

      const response = AccountResponseSchema.parse({ account });
      return response;
    },
  );

  /**
   * Delete (archive) account
   * DELETE /accounts/:id
   */
  fastify.delete(
    '/accounts/:id',
    {
      schema: {
        tags: ['accounts'],
        summary: 'Delete account',
        description: 'Soft-delete an account (archive). Can be restored later.',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.ACCOUNT_DELETE);
      const { id } = request.params as { id: string };
      const service = new AccountService(fastify.prisma);

      const deleted = await service.deleteAccount(auth.organisationId, id);
      if (!deleted) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Account not found',
        });
      }

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'Account',
        entityId: id,
        action: 'DELETE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { code: deleted.code, name: deleted.name },
      });

      return { success: true };
    },
  );
};
