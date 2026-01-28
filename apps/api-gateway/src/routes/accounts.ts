/**
 * Account Routes (Phase B)
 *
 * Endpoints for account management
 */

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { AccountService } from '../services/accountService';

const CreateAccountSchema = z.object({
  code: z
    .string()
    .regex(/^[A-Z0-9-]+$/, 'Code must be alphanumeric with hyphens'),
  name: z.string().min(1),
  accountType: z.enum([
    'OPERATING',
    'TAX_OBLIGATION',
    'REVENUE',
    'EXPENSE',
    'ASSET',
    'LIABILITY',
  ]),
  isDesignatedTaxAccount: z.boolean().default(false),
});

export const accountsRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * List accounts for organisation
   * GET /accounts
   */
  fastify.get('/accounts', async (request) => {
    const auth = requireAuth(request);
    const service = new AccountService(fastify.prisma);
    const accounts = await service.listAccounts(auth.organisationId);
    return { accounts };
  });

  /**
   * Create new account
   * POST /accounts
   */
  fastify.post('/accounts', async (request, _reply) => {
    const auth = requireAuth(request);
    const body = CreateAccountSchema.parse(request.body);
    const service = new AccountService(fastify.prisma);

    const account = await service.createAccount(
      auth.organisationId,
      body.code,
      body.name,
      body.accountType,
      body.isDesignatedTaxAccount
    );

    return { account };
  });

  /**
   * Get account by ID
   * GET /accounts/:id
   */
  fastify.get('/accounts/:id', async (request, _reply) => {
    const auth = requireAuth(request);
    const id = (request.params as any).id as string;
    const service = new AccountService(fastify.prisma);

    const account = await service.getAccount(auth.organisationId, id);
    if (!account) {
      _reply.status(404);
      return { error: 'Not Found', message: 'Account not found' };
    }

    return { account };
  });
};
