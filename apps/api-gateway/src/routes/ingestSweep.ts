// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Ingest-Sweep Routes
 *
 * POST /ingest-sweep/trigger  — Manual trigger
 * GET  /ingest-sweep/status   — Current config + next/last run
 * GET  /ingest-sweep/history  — Paginated run logs
 */

import type { FastifyInstance } from 'fastify';
import { Action } from '@clearcompliance/shared';
import { requireRole } from '../middleware/auth.js';
import { IngestSweepService } from '../services/ingestSweepService.js';

/** Frequency intervals in milliseconds */
const FREQUENCY_MS: Record<string, number> = {
  WEEKLY: 7 * 24 * 60 * 60 * 1000,
  FORTNIGHTLY: 14 * 24 * 60 * 60 * 1000,
  MONTHLY: 30 * 24 * 60 * 60 * 1000,
};

export async function ingestSweepRoutes(fastify: FastifyInstance) {
  /**
   * POST /ingest-sweep/trigger
   * Manually trigger an ingest-sweep cycle for the current org.
   */
  fastify.post(
    '/ingest-sweep/trigger',
    {
      schema: {
        tags: ['ingest-sweep'],
        summary: 'Trigger manual ingest-sweep cycle',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.CONNECTOR_CREATE);
      const service = new IngestSweepService(fastify.prisma);
      const result = await service.runForOrg(auth.organisationId, 'MANUAL');
      return { result };
    },
  );

  /**
   * GET /ingest-sweep/status
   * Get current ingest-sweep configuration and next scheduled run.
   */
  fastify.get(
    '/ingest-sweep/status',
    {
      schema: {
        tags: ['ingest-sweep'],
        summary: 'Get ingest-sweep status',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.CONNECTOR_READ);
      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          autoIngestEnabled: true,
          sweepFrequency: true,
          enabledTaxTypes: true,
          lastIngestAt: true,
        },
      });

      if (!org) throw new Error('Organisation not found');

      const service = new IngestSweepService(fastify.prisma);
      const isDue = service.isDue(org.lastIngestAt, org.sweepFrequency);

      const interval = FREQUENCY_MS[org.sweepFrequency] ?? FREQUENCY_MS['MONTHLY']!;
      const nextRunAt = org.lastIngestAt
        ? new Date(new Date(org.lastIngestAt).getTime() + interval)
        : null;

      return {
        autoIngestEnabled: org.autoIngestEnabled,
        sweepFrequency: org.sweepFrequency,
        enabledTaxTypes: org.enabledTaxTypes,
        lastIngestAt: org.lastIngestAt?.toISOString() ?? null,
        isDue,
        nextRunAt: org.autoIngestEnabled ? (nextRunAt?.toISOString() ?? 'Pending first run') : null,
      };
    },
  );

  /**
   * GET /ingest-sweep/history
   * Get ingest-sweep run history.
   */
  fastify.get(
    '/ingest-sweep/history',
    {
      schema: {
        tags: ['ingest-sweep'],
        summary: 'Get ingest-sweep history',
        querystring: {
          type: 'object',
          properties: { limit: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.CONNECTOR_READ);
      const { limit } = request.query as { limit?: string };
      const take = Math.min(Math.max(1, parseInt(limit ?? '', 10) || 20), 100);

      const logs = await fastify.prisma.ingestSweepLog.findMany({
        where: { organisationId: auth.organisationId },
        orderBy: { startedAt: 'desc' },
        take,
      });
      return { logs };
    },
  );
}
