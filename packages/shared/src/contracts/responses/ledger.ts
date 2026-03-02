// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Ledger Response Schemas (Phase D)
 *
 * Response validation for ledger posting and balance endpoints
 */

import { z } from 'zod';
import { CuidZod, IsoUtcZod, MoneyAmountZod } from '../validators/common.js';
import { LedgerEntryTypeZod } from '../validators/enums.js';
import { AccountSchema } from './account.js';

/**
 * Ledger entry entity schema
 *
 * Represents a single ledger posting
 */
export const LedgerEntrySchema = z.object({
  id: CuidZod,
  organisationId: CuidZod,
  accountId: CuidZod,
  periodId: CuidZod,
  entryType: LedgerEntryTypeZod,
  amountCents: MoneyAmountZod,
  description: z.string().nullable(),
  metadata: z.string().nullable(), // JSON string
  idempotencyKey: z.string().nullable(),
  postedAt: IsoUtcZod,
  createdAt: IsoUtcZod,
  // Optional include (from Prisma relations)
  account: AccountSchema.optional(),
});
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

/**
 * Single entry response
 *
 * POST /ledger/entries
 */
export const EntryResponseSchema = z.object({
  entry: LedgerEntrySchema,
});
export type EntryResponse = z.infer<typeof EntryResponseSchema>;

/**
 * Entry list response
 *
 * GET /periods/:periodId/ledger/entries
 */
export const EntryListResponseSchema = z.object({
  entries: z.array(LedgerEntrySchema),
});
export type EntryListResponse = z.infer<typeof EntryListResponseSchema>;

/**
 * Balance list response
 *
 * POST /periods/:periodId/recompute
 *
 * Returns map of accountId -> balance in cents
 */
export const BalanceListResponseSchema = z.object({
  balances: z.record(z.string(), MoneyAmountZod), // accountId -> balanceCents
});
export type BalanceListResponse = z.infer<typeof BalanceListResponseSchema>;
