// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import fp from 'fastify-plugin';
import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import type { FastifyPluginAsync } from 'fastify';
import { loadConfigOrExit } from '@clearcompliance/shared';
import { softDeleteMiddleware } from '../middleware/softDelete.js';
import { tenantIsolationMiddleware } from '../middleware/tenantIsolation.js';

declare module 'fastify' {
  interface FastifyInstance {
    prisma: InstanceType<typeof PrismaClient>;
  }
}

/**
 * Immutable models — update and delete operations are blocked at the
 * Prisma middleware layer to enforce append-only semantics.
 */
const IMMUTABLE_MODELS = ['LedgerEntry', 'AuditLog', 'SecurityAuditLog'];

const prismaPlugin: FastifyPluginAsync = async (fastify) => {
  const config = loadConfigOrExit();
  const poolSize = config.database.poolSize;
  const datasourceUrl = config.database.url
    ? `${config.database.url}${config.database.url.includes('?') ? '&' : '?'}connection_limit=${poolSize}`
    : undefined;
  const prisma = new PrismaClient(
    datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : undefined,
  );

  // ------------------------------------------------------------------
  // Ledger & Audit immutability middleware
  // Blocks update/delete/updateMany/deleteMany on immutable models.
  // ------------------------------------------------------------------
  prisma.$use(async (params, next) => {
    if (
      params.model &&
      IMMUTABLE_MODELS.includes(params.model) &&
      ['update', 'updateMany', 'delete', 'deleteMany', 'upsert'].includes(params.action)
    ) {
      throw new Error(
        `Immutability violation: ${params.action} is not allowed on ${params.model}. ` +
          `${params.model} records are append-only.`,
      );
    }
    return next(params);
  });

  // Soft delete middleware (M5) — converts hard deletes to soft deletes
  prisma.$use(softDeleteMiddleware);

  // Tenant isolation middleware (M6) — auto-injects organisationId on queries
  prisma.$use(tenantIsolationMiddleware);

  fastify.decorate('prisma', prisma);

  fastify.addHook('onClose', async () => {
    await prisma.$disconnect();
  });
};

export default fp(prismaPlugin, { name: 'prisma' });
