// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { z } from 'zod';

export const CancelOutboundPaymentSchema = z.object({
  reason: z.string().min(1).max(500),
});

export type CancelOutboundPaymentRequest = z.infer<typeof CancelOutboundPaymentSchema>;

export const ListOutboundPaymentsQuerySchema = z.object({
  status: z
    .enum([
      'PENDING_BALANCE_CHECK',
      'HELD',
      'SUBMITTING',
      'SUBMITTED',
      'SETTLED',
      'FAILED',
      'REVERSED',
      'CANCELLED',
    ])
    .optional(),
  basReturnId: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export type ListOutboundPaymentsQuery = z.infer<typeof ListOutboundPaymentsQuerySchema>;
