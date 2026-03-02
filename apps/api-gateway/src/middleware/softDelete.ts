// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Soft Delete Prisma Middleware (M5)
 *
 * Converts hard deletes to soft deletes for supported models.
 * Auto-filters deleted records on read queries.
 */

import type { Prisma } from '@prisma/client';

/** Models that support soft delete (have deletedAt field) */
const SOFT_DELETE_MODELS = ['Account', 'Obligation', 'Alert', 'Incident'];

/** Read operations that should filter out soft-deleted records */
const READ_OPERATIONS = [
  'findFirst',
  'findMany',
  'findUnique',
  'findFirstOrThrow',
  'findUniqueOrThrow',
  'count',
  'aggregate',
  'groupBy',
];

/**
 * Prisma middleware that enables soft delete behavior.
 *
 * - Read queries automatically exclude records where deletedAt is not null
 * - Delete operations are converted to updates that set deletedAt
 * - To include deleted records, pass `{ where: { deletedAt: { not: null } } }` explicitly
 * - To force hard delete, use the `forceHardDelete` function instead
 */
export function softDeleteMiddleware(
  params: Prisma.MiddlewareParams,
  next: (params: Prisma.MiddlewareParams) => Promise<any>,
): Promise<any> {
  if (!params.model || !SOFT_DELETE_MODELS.includes(params.model)) {
    return next(params);
  }

  // Auto-filter soft-deleted records on read operations
  if (READ_OPERATIONS.includes(params.action)) {
    // Only add filter if deletedAt is not explicitly in the query
    if (params.args?.where) {
      if (params.args.where.deletedAt === undefined) {
        params.args.where.deletedAt = null;
      }
    } else {
      if (!params.args) params.args = {};
      params.args.where = { deletedAt: null };
    }
    return next(params);
  }

  // Convert delete to soft delete (set deletedAt)
  if (params.action === 'delete') {
    params.action = 'update';
    params.args.data = { deletedAt: new Date() };
    return next(params);
  }

  if (params.action === 'deleteMany') {
    params.action = 'updateMany';
    if (!params.args) params.args = {};
    params.args.data = { deletedAt: new Date() };
    return next(params);
  }

  return next(params);
}
