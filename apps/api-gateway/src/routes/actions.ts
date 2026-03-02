// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Next Actions API Routes (UX-C6)
 *
 * Computes prioritized compliance actions based on:
 * - Open periods with reconciliation issues
 * - Locked periods without evidence packs
 * - Periods with under-allocated tax accounts
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyPluginAsync } from 'fastify';
import { requireAuth } from '../middleware/auth.js';
import { ReconciliationService } from '../services/reconciliationService.js';

interface NextAction {
  id: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  targetPath: string;
}

const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };

function formatCents(cents: number): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
  }).format(cents / 100);
}

function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-AU', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const actionsRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * Shared handler for compliance actions endpoint
   */
  const actionsHandler = async (request: any) => {
    const auth = requireAuth(request);
    const actions: NextAction[] = [];

    // 1. Check for open periods with reconciliation issues
    const openPeriods = await fastify.prisma.period.findMany({
      where: {
        organisationId: auth.organisationId,
        status: 'OPEN',
      },
      orderBy: { startDate: 'asc' },
    });

    const reconciliationService = new ReconciliationService(fastify.prisma);

    for (const period of openPeriods) {
      try {
        const reconciliation = await reconciliationService.reconcilePeriod(
          auth.organisationId,
          period.id,
        );

        if (!reconciliation.canLock) {
          const totalGap = reconciliation.variances
            .filter((v) => v.status === 'UNDER')
            .reduce((sum, v) => sum + Math.abs(v.varianceCents), 0);

          actions.push({
            id: `reconcile-${period.id}`,
            priority: 'high',
            title: `Resolve ${period.periodType} ${formatDate(period.startDate)} reconciliation`,
            description:
              totalGap > 0
                ? `Under-allocated by ${formatCents(totalGap)}. ${reconciliation.lockBlockReason ?? 'Reconciliation issues must be resolved before locking.'}`
                : (reconciliation.lockBlockReason ??
                  'Reconciliation issues must be resolved before locking.'),
            targetPath: `/periods/${period.id}`,
          });
        }
      } catch {
        // Period may not have enough data for reconciliation yet
      }
    }

    // 2. Check for locked periods without evidence packs
    const lockedPeriods = await fastify.prisma.period.findMany({
      where: {
        organisationId: auth.organisationId,
        status: 'LOCKED',
      },
      include: {
        snapshots: {
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { lockedAt: 'desc' },
    });

    for (const period of lockedPeriods) {
      // Check if evidence pack has been generated (using EvidencePack model)
      const evidencePack = await fastify.prisma.evidencePack.findFirst({
        where: {
          organisationId: auth.organisationId,
          periodId: period.id,
        },
      });

      if (!evidencePack) {
        actions.push({
          id: `evidence-${period.id}`,
          priority: 'medium',
          title: `Generate evidence pack for ${period.periodType} ${formatDate(period.startDate)}`,
          description: `This period is locked but no evidence pack has been generated. Generate one for compliance records.`,
          targetPath: `/evidence?periodId=${period.id}`,
        });
      }
    }

    // Sort by priority
    actions.sort((a, b) => (priorityOrder[a.priority] ?? 99) - (priorityOrder[b.priority] ?? 99));

    return { actions };
  };

  /**
   * GET /api/next-actions
   *
   * Returns prioritized list of compliance actions for the current organisation.
   */
  fastify.get(
    '/next-actions',
    {
      schema: {
        tags: ['actions'],
        summary: 'Get next compliance actions',
        description:
          'Returns prioritized list of compliance actions based on open periods, reconciliation issues, and missing evidence packs.',
      },
    },
    actionsHandler,
  );

  /**
   * GET /api/actions (alias for backward compatibility)
   */
  fastify.get(
    '/actions',
    {
      schema: {
        tags: ['actions'],
        summary: 'Get next compliance actions (alias)',
        description:
          'Returns prioritized list of compliance actions based on open periods, reconciliation issues, and missing evidence packs. Alias for /next-actions.',
      },
    },
    actionsHandler,
  );
};
