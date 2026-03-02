// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Workflow & Label Configuration Routes
 *
 * GET /bas/workflow-status — Aggregated BAS workflow status
 * GET /bas/labels          — Applicable BAS labels for the organisation
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import '../../plugins/services.js';

export async function basWorkflowRoutes(fastify: FastifyInstance) {
  /**
   * GET /bas/workflow-status
   *
   * Aggregated workflow status endpoint. Returns integration count,
   * period info, ledger summary, allocation gaps, reconciliation status,
   * BAS fields, upcoming obligations, and derived step statuses — all
   * in a single API call.
   */
  fastify.get(
    '/bas/workflow-status',
    {
      schema: {
        tags: ['bas'],
        summary: 'Get aggregated BAS workflow status',
        description:
          'Returns a unified workflow status combining integration, period, ledger, allocation, ' +
          'reconciliation, BAS, and obligation data. Replaces 6 parallel API calls.',
        querystring: {
          type: 'object',
          properties: {
            periodId: { type: 'string' },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);
      const { periodId } = request.query as { periodId?: string };

      const workflowService = fastify.services.basWorkflow;
      const status = await workflowService.getWorkflowStatus(auth.organisationId, periodId);

      return { workflowStatus: status };
    },
  );

  /**
   * GET /bas/labels
   *
   * Returns the applicable BAS labels for the current organisation
   * based on its tax registration profile and BAS reporting mode.
   */
  fastify.get(
    '/bas/labels',
    {
      schema: {
        tags: ['bas'],
        summary: 'Get applicable BAS labels for the organisation',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);

      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: {
          gstRegistered: true,
          paygwRegistered: true,
          isEmployer: true,
          fbtLiable: true,
          paygiLiable: true,
          fuelTaxCredits: true,
          wetLiable: true,
          lctLiable: true,
          simplerBas: true,
        },
      });

      if (!org) throw new Error('Organisation not found');

      const labelService = fastify.services.basLabels;
      const labels = labelService.getApplicableLabels(org);
      const overrides = labelService.getOverrideLabels(org);
      const categories = labelService.getApplicableCategories(org);
      const mode = labelService.getReportingMode(org.simplerBas);

      return {
        reportingMode: mode,
        applicableCategories: categories,
        totalLabels: labels.length,
        labels,
        overrideFields: overrides,
      };
    },
  );
}
