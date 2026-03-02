// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Ledger Request Schemas (Phase D)
 *
 * Request validation for ledger posting endpoints
 */

import { z } from 'zod';
import { CuidZod, MoneyAmountZod } from '../validators/common.js';
import { LedgerEntryTypeZod } from '../validators/enums.js';

/**
 * Post Ledger Entry Request
 *
 * POST /ledger/entries
 *
 * Posts a new ledger entry with validation (Phase B business rules)
 */
export const PostEntryRequestSchema = z.object({
  accountId: CuidZod,
  periodId: CuidZod,
  entryType: LedgerEntryTypeZod,
  amountCents: MoneyAmountZod,
  description: z.string().optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
});
export type PostEntryRequest = z.infer<typeof PostEntryRequestSchema>;
