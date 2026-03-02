// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo Routes
 *
 * Endpoints for managing demo data — reset, seed datasets, list options.
 *
 * GET  /demo/datasets     — List available demo datasets
 * POST /demo/reset        — Reset demo data with a specific dataset
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { DemoResetService } from '../services/demoResetService.js';
import { AuditLogService } from '../services/auditLogService.js';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
// Resolve relative to source file: routes/ -> src/ -> api-gateway/ -> apps/ -> project root
const FIXTURES_PATH = join(__dirname, '..', '..', '..', '..', 'fixtures', 'demo', 'v1');

export async function demoRoutes(fastify: FastifyInstance) {
  /**
   * GET /demo/datasets
   *
   * List available demo datasets with descriptions.
   */
  fastify.get(
    '/demo/datasets',
    {
      schema: {
        tags: ['demo'],
        summary: 'List available demo datasets',
        description: 'Returns all demo dataset options with descriptions and feature lists.',
      },
    },
    async () => {
      const service = new DemoResetService(fastify.prisma);
      return { datasets: service.listDatasets() };
    },
  );

  /**
   * POST /demo/reset
   *
   * Full cleanup and reseed with the specified dataset.
   * Requires OWNER or ADMIN role (ORG_SETTINGS_MANAGE capability).
   */
  fastify.post(
    '/demo/reset',
    {
      schema: {
        tags: ['demo'],
        summary: 'Reset demo data with specified dataset',
        description:
          'Cleans all demo data and re-seeds with the chosen dataset. Only affects demo_ prefixed entities.',
        body: {
          type: 'object',
          required: ['dataset'],
          properties: {
            dataset: {
              type: 'string',
              enum: ['starter', 'active-business', 'full-compliance'],
              description: 'Dataset to seed',
            },
          },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const { dataset } = request.body as {
        dataset: 'starter' | 'active-business' | 'full-compliance';
      };
      const service = new DemoResetService(fastify.prisma);
      const result = await service.reset(dataset, FIXTURES_PATH);

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'DemoData',
        entityId: dataset,
        action: 'CREATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { dataset, seeded: result.seeded },
      });

      return result;
    },
  );
}
