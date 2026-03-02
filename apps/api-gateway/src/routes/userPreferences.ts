// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * User Preferences Routes
 *
 * GET    /users/me/preferences    — Get current user's preferences
 * PATCH  /users/me/preferences    — Merge-update preferences
 * GET    /users/me/re-engagement  — Check if re-engagement banner should show
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';

const PreferencesPatchSchema = z
  .object({
    tourCompleted: z.boolean().optional(),
    reEngagementDismissedAt: z.string().datetime().optional(),
  })
  .strict();

export async function userPreferencesRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/users/me/preferences',
    {
      schema: {
        tags: ['auth'],
        summary: 'Get current user preferences',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const user = await (fastify.prisma as any).user.findUnique({
        where: { id: auth.userId },
        select: { preferences: true },
      });

      return { preferences: user?.preferences ?? {} };
    },
  );

  fastify.patch(
    '/users/me/preferences',
    {
      schema: {
        tags: ['auth'],
        summary: 'Merge-update user preferences',
        body: {
          type: 'object',
          properties: {
            tourCompleted: { type: 'boolean' },
            reEngagementDismissedAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const body = PreferencesPatchSchema.parse(request.body);

      const user = await (fastify.prisma as any).user.findUnique({
        where: { id: auth.userId },
        select: { preferences: true },
      });

      const current = (user?.preferences as Record<string, unknown>) ?? {};
      const merged = { ...current, ...body };

      await (fastify.prisma as any).user.update({
        where: { id: auth.userId },
        data: { preferences: merged },
      });

      return { preferences: merged };
    },
  );

  fastify.get(
    '/users/me/re-engagement',
    {
      schema: {
        tags: ['auth'],
        summary: 'Check if re-engagement banner should show',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const user = await (fastify.prisma as any).user.findUnique({
        where: { id: auth.userId },
        select: { lastLoginAt: true, preferences: true },
      });

      if (!user?.lastLoginAt) {
        return { show: false };
      }

      const prefs = (user.preferences as Record<string, unknown>) ?? {};
      const daysSinceLastLogin = Math.floor(
        (Date.now() - new Date(user.lastLoginAt).getTime()) / (1000 * 60 * 60 * 24),
      );

      // Don't show if logged in within 60 days
      if (daysSinceLastLogin < 60) {
        return { show: false };
      }

      // Don't show if dismissed recently (within 7 days)
      if (prefs.reEngagementDismissedAt) {
        const dismissedAt = new Date(prefs.reEngagementDismissedAt as string).getTime();
        const daysSinceDismissed = Math.floor((Date.now() - dismissedAt) / (1000 * 60 * 60 * 24));
        if (daysSinceDismissed < 7) {
          return { show: false };
        }
      }

      // Count relevant items for the banner
      const [alertCount, obligationCount, basCount] = await Promise.all([
        fastify.prisma.alert.count({
          where: {
            organisationId: auth.organisationId,
            acknowledged: false,
            deletedAt: null,
          },
        }),
        fastify.prisma.obligation.count({
          where: {
            organisationId: auth.organisationId,
            status: { in: ['PENDING', 'OVERDUE'] },
            deletedAt: null,
          },
        }),
        fastify.prisma.basReturn.count({
          where: {
            organisationId: auth.organisationId,
            status: 'DRAFT',
          },
        }),
      ]);

      return {
        show: true,
        daysSinceLastLogin,
        newAlertCount: alertCount,
        upcomingObligationCount: obligationCount,
        pendingBasCount: basCount,
      };
    },
  );
}
