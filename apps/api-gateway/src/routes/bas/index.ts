// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Routes — Barrel Module
 *
 * Composes all BAS sub-route modules into a single Fastify plugin.
 * Maintains backward compatibility with server.ts registration:
 *   await v1.register(basRoutes);
 */

import type { FastifyInstance } from 'fastify';
import { basCoreRoutes } from './core.js';
import { basRefundVerificationRoutes } from './refund-verification.js';
import { basCalculationRoutes } from './calculations.js';
import { basWorkflowRoutes } from './workflow.js';

export async function basRoutes(fastify: FastifyInstance) {
  await fastify.register(basCoreRoutes);
  await fastify.register(basRefundVerificationRoutes);
  await fastify.register(basCalculationRoutes);
  await fastify.register(basWorkflowRoutes);
}
