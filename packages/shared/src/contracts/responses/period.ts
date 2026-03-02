// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Period Response Schemas (Phase D)
 *
 * Response validation for period management endpoints
 */

import { z } from 'zod';
import { CuidZod, IsoUtcZod } from '../validators/common.js';
import { PeriodTypeZod, PeriodStatusZod } from '../validators/enums.js';

/**
 * Period entity schema
 *
 * Represents an accounting period (QUARTERLY or MONTHLY)
 */
export const PeriodSchema = z.object({
  id: CuidZod,
  organisationId: CuidZod,
  periodType: PeriodTypeZod,
  startDate: IsoUtcZod,
  endDate: IsoUtcZod,
  status: PeriodStatusZod,
  version: z.number().int(),
  createdAt: IsoUtcZod,
  updatedAt: IsoUtcZod,
});
export type Period = z.infer<typeof PeriodSchema>;

/**
 * Period snapshot schema
 *
 * Immutable snapshot created when period is locked
 */
export const PeriodSnapshotSchema = z.object({
  id: CuidZod,
  periodId: CuidZod,
  version: z.number().int(),
  canonicalJson: z.string(),
  rootHash: z.string().length(64), // SHA-256 hex
  createdAt: IsoUtcZod,
});
export type PeriodSnapshot = z.infer<typeof PeriodSnapshotSchema>;

/**
 * Single period response
 *
 * GET /periods/:periodId
 * POST /periods
 */
export const PeriodResponseSchema = z.object({
  period: PeriodSchema,
});
export type PeriodResponse = z.infer<typeof PeriodResponseSchema>;

/**
 * Period list response
 *
 * GET /periods
 */
export const PeriodListResponseSchema = z.object({
  periods: z.array(PeriodSchema),
});
export type PeriodListResponse = z.infer<typeof PeriodListResponseSchema>;

/**
 * Period with snapshot response
 *
 * POST /periods/:periodId/lock
 */
export const PeriodWithSnapshotResponseSchema = z.object({
  period: PeriodSchema,
  snapshot: PeriodSnapshotSchema,
});
export type PeriodWithSnapshotResponse = z.infer<typeof PeriodWithSnapshotResponseSchema>;

/**
 * Period reopen response
 *
 * POST /periods/:periodId/reopen
 */
export const PeriodReopenResponseSchema = z.object({
  period: PeriodSchema,
  reopenReason: z.string(),
});
export type PeriodReopenResponse = z.infer<typeof PeriodReopenResponseSchema>;
