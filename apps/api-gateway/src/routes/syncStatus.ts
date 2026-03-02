// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Sync Status Routes
 *
 * GET /sync/status — Lightweight endpoint for mobile sync indicator.
 * Returns last ingest timestamp and connectivity status.
 */

import type { FastifyInstance } from 'fastify';
import { Action } from '@clearcompliance/shared';
import { requireRole } from '../middleware/auth.js';

export async function syncStatusRoutes(fastify: FastifyInstance) {
  /**
   * GET /sync/status
   * Returns the most recent ingest timestamp and pending change count.
   */
  fastify.get(
    '/sync/status',
    {
      schema: {
        tags: ['sync'],
        summary: 'Get sync status for mobile indicator',
        description: 'Returns last sync timestamp, pending changes count, and online status.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.DASHBOARD_READ);

      // Get the most recent audit log entry as a proxy for last sync time
      const lastAudit = await fastify.prisma.auditLog.findFirst({
        where: { organisationId: auth.organisationId },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });

      // Count pending (OPEN) periods as a proxy for pending work
      const pendingPeriods = await fastify.prisma.period.count({
        where: {
          organisationId: auth.organisationId,
          status: 'OPEN',
        },
      });

      return {
        lastSyncAt: lastAudit?.createdAt?.toISOString() ?? null,
        lastSyncStatus: lastAudit ? 'COMPLETED' : null,
        pendingChanges: pendingPeriods,
        isOnline: true,
      };
    },
  );
}
