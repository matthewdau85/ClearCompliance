// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Linked Bank Account Routes
 *
 * GET    /linked-bank-accounts                    — List (masked, never full numbers)
 * POST   /linked-bank-accounts                    — Link an account (starts PENDING)
 * GET    /linked-bank-accounts/:id                — Get one (masked)
 * POST   /linked-bank-accounts/:id/verify-basiq   — Verify via Basiq/CDR feed match
 * POST   /linked-bank-accounts/:id/verify         — Record a statement/micro-deposit/manual verification
 *
 * Full BSB/account numbers are accepted only on creation (over HTTPS) and
 * are encrypted at rest with CONNECTOR_SECRET_KEY. No endpoint ever
 * returns them; reads return maskedLast4 + bsbMasked only.
 *
 * NOTE: this file is written against the Prisma model added by
 * 03-prisma-linked-bank-account.patch. In production the route should use
 * a Prisma-backed LinkedBankAccountStore; the in-memory store is kept
 * here only as the fallback the service tests use. Wire the Prisma store
 * in plugins/services.ts when the migration has been applied.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireRole } from '../middleware/auth.js';
import { Action, CreateLinkedBankAccountSchema } from '@clearcompliance/shared';
import {
  InMemoryLinkedBankAccountStore,
  LinkedBankAccountService,
} from '../services/linkedBankAccountService.js';
import { BasiqBankFeedService } from '../services/basiqBankFeedService.js';
import { loadConfigOrExit } from '@clearcompliance/shared';

const RecordVerificationSchema = z.object({
  method: z.enum(['STATEMENT', 'MICRO_DEPOSIT', 'BASIQ_CDR', 'MANUAL']),
  verified: z.boolean(),
  notes: z.string().max(1000).optional(),
  basiqAccountId: z.string().optional(),
});

const VerifyBasiqSchema = z.object({
  basiqUserId: z.string().min(1),
});

export async function linkedBankAccountRoutes(fastify: FastifyInstance) {
  const config = loadConfigOrExit();
  const keyHex = config.security.connectorSecretKey;
  if (!keyHex) {
    throw new Error('CONNECTOR_SECRET_KEY is required for linked bank accounts');
  }
  // TODO: replace with a Prisma-backed store once migration
  // 20261129000000_linked_bank_accounts has been applied.
  const service = new LinkedBankAccountService(new InMemoryLinkedBankAccountStore(), keyHex);

  fastify.get('/linked-bank-accounts', async (request) => {
    const auth = requireRole(request, Action.PAYTO_READ);
    return { accounts: await service.list(auth.organisationId) };
  });

  fastify.post('/linked-bank-accounts', async (request, reply) => {
    const auth = requireRole(request, Action.PAYTO_MANAGE);
    const body = CreateLinkedBankAccountSchema.parse(request.body);
    const created = await service.create(auth.organisationId, body);
    return reply.status(201).send({ account: created });
  });

  fastify.get('/linked-bank-accounts/:id', async (request, reply) => {
    const auth = requireRole(request, Action.PAYTO_READ);
    const { id } = request.params as { id: string };
    try {
      return { account: await service.get(auth.organisationId, id) };
    } catch {
      return reply.status(404).send({ error: 'Linked bank account not found' });
    }
  });

  fastify.post('/linked-bank-accounts/:id/verify', async (request, reply) => {
    const auth = requireRole(request, Action.PAYTO_MANAGE);
    const { id } = request.params as { id: string };
    const body = RecordVerificationSchema.parse(request.body);
    try {
      const account = await service.recordVerification(auth.organisationId, id, body);
      return { account };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });

  fastify.post('/linked-bank-accounts/:id/verify-basiq', async (request, reply) => {
    const auth = requireRole(request, Action.PAYTO_MANAGE);
    const { id } = request.params as { id: string };
    const body = VerifyBasiqSchema.parse(request.body);
    try {
      const account = await service.get(auth.organisationId, id);
      const { bsb } = await service.getDecryptedForVerification(auth.organisationId, id);
      const basiq = new BasiqBankFeedService(
        {
          apiKey: config.security.basiqApiKey ?? null,
          apiUrl: config.security.basiqApiUrl,
          consentUrl: config.security.basiqConsentUrl,
        },
        {
          // Node 20+ global fetch, adapted to the BasiqHttp surface.
          request: async ({ method, url, headers, body: reqBody }) => {
            const res = await fetch(url, {
              method,
              headers,
              body: reqBody === undefined ? undefined : JSON.stringify(reqBody),
            });
            return { status: res.status, json: (await res.json()) as unknown };
          },
        },
      );
      const match = await basiq.verifyLinkedBankAccount({
        basiqUserId: body.basiqUserId,
        linkedBankAccount: {
          bsb,
          maskedLast4: account.maskedLast4,
          holderLegalName: account.holderLegalName,
        },
      });
      const verified = await service.recordVerification(auth.organisationId, id, {
        method: 'BASIQ_CDR',
        verified: true,
        notes: `Basiq/CDR match: account ${match.basiqAccountId}` +
          (match.institutionName ? ` (${match.institutionName})` : ''),
        basiqAccountId: match.basiqAccountId,
      });
      return { account: verified };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });
}
