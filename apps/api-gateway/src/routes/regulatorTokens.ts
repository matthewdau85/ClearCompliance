// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { RegulatorTokenService } from '../services/regulatorTokenService.js';

const IssueTokenRequestSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  expiryDays: z.number().int().min(1).max(30).optional().default(7),
});

export async function regulatorTokenRoutes(fastify: FastifyInstance) {
  /**
   * POST /regulator-tokens
   * Issue a new regulator token
   *
   * Returns the plaintext token ONCE - cannot be retrieved again.
   */
  fastify.post(
    '/regulator-tokens',
    {
      schema: {
        tags: ['regulator'],
        summary: 'Issue regulator token',
        description:
          'Issue a new regulator token. The plaintext token is returned ONCE and cannot be retrieved again.',
        body: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 100 },
            expiryDays: { type: 'integer', minimum: 1, maximum: 30, default: 7 },
          },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.REGULATOR_TOKEN_ISSUE);
      const body = IssueTokenRequestSchema.parse(request.body);

      const service = new RegulatorTokenService(fastify.prisma);

      const issued = await service.issueToken(
        auth.organisationId,
        auth.userId,
        body.name,
        body.expiryDays,
        request.requestId,
      );

      // Return with warning that plaintext is only shown once
      return reply.status(201).send({
        token: {
          id: issued.id,
          organisationId: issued.organisationId,
          name: issued.name,
          plaintext: issued.plaintext,
          expiresAt: issued.expiresAt.toISOString(),
          issuedAt: issued.issuedAt.toISOString(),
        },
        warning: 'Save this token now. It cannot be retrieved again.',
      });
    },
  );

  /**
   * GET /regulator-tokens
   * List all regulator tokens for the organisation
   */
  fastify.get(
    '/regulator-tokens',
    {
      schema: {
        tags: ['regulator'],
        summary: 'List regulator tokens',
        description: 'List all regulator tokens for the organisation (no secrets).',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const service = new RegulatorTokenService(fastify.prisma);
      const tokens = await service.listTokens(auth.organisationId);

      return {
        tokens: tokens.map((t) => ({
          id: t.id,
          name: t.name,
          issuedByUserId: t.issuedByUserId,
          issuedAt: t.issuedAt.toISOString(),
          expiresAt: t.expiresAt.toISOString(),
          revokedAt: t.revokedAt?.toISOString() ?? null,
          lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
          useCount: t.useCount,
          isValid: t.isValid,
        })),
      };
    },
  );

  /**
   * DELETE /regulator-tokens/:tokenId
   * Revoke a regulator token
   */
  fastify.delete(
    '/regulator-tokens/:tokenId',
    {
      schema: {
        tags: ['regulator'],
        summary: 'Revoke regulator token',
        description: 'Revoke a regulator token so it can no longer be used.',
        params: {
          type: 'object',
          required: ['tokenId'],
          properties: { tokenId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.REGULATOR_TOKEN_REVOKE);
      const { tokenId } = request.params as { tokenId: string };

      const service = new RegulatorTokenService(fastify.prisma);

      await service.revokeToken(auth.organisationId, tokenId, auth.userId, request.requestId);

      return reply.status(204).send();
    },
  );
}
