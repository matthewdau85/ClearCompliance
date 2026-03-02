// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Period Request Schemas (Phase D)
 *
 * Request validation for period management endpoints
 */

import { z } from 'zod';
import { IsoUtcZod } from '../validators/common.js';
import { PeriodTypeZod } from '../validators/enums.js';

/**
 * Create Period Request
 *
 * POST /periods
 *
 * Creates a new accounting period for BAS reporting
 */
export const CreatePeriodRequestSchema = z.object({
  periodType: PeriodTypeZod.default('QUARTERLY'),
  startDate: IsoUtcZod,
  endDate: IsoUtcZod,
});
export type CreatePeriodRequest = z.infer<typeof CreatePeriodRequestSchema>;

/**
 * Reopen Period Request
 *
 * POST /periods/:periodId/reopen
 *
 * Reopens a locked period with audit trail reason
 */
export const ReopenPeriodRequestSchema = z.object({
  reason: z.string().min(1, 'Reason is required'),
});
export type ReopenPeriodRequest = z.infer<typeof ReopenPeriodRequestSchema>;
