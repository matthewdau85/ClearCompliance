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

      // Get the most recent ingest sweep run for this org
      const lastRun = await fastify.prisma.ingestSweepRun.findFirst({
        where: { organisationId: auth.organisationId },
        orderBy: { startedAt: 'desc' },
        select: { startedAt: true, status: true },
      });

      // Count pending (OPEN) periods as a proxy for pending work
      const pendingPeriods = await fastify.prisma.period.count({
        where: {
          organisationId: auth.organisationId,
          status: 'OPEN',
        },
      });

      return {
        lastSyncAt: lastRun?.startedAt?.toISOString() ?? null,
        lastSyncStatus: lastRun?.status ?? null,
        pendingChanges: pendingPeriods,
        isOnline: true,
      };
    },
  );
}
