// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Common Response Schemas (Phase D)
 *
 * Shared response schemas used across all endpoints
 */

import { z } from 'zod';

/**
 * Standard error response
 *
 * Used for all error cases (400, 404, 422, 500)
 */
export const ErrorResponseSchema = z.object({
  error: z.string(),
  message: z.string(),
  code: z.string().optional(),
  meta: z.unknown().optional(),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;
