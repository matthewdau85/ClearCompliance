// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Account Response Schemas (Phase D)
 *
 * Response validation for account management endpoints
 */

import { z } from 'zod';
import { CuidZod, IsoUtcZod, AccountCodeZod } from '../validators/common.js';
import { AccountTypeZod } from '../validators/enums.js';

/**
 * Account entity schema
 *
 * Represents a chart of accounts entry
 */
export const AccountSchema = z.object({
  id: CuidZod,
  organisationId: CuidZod,
  code: AccountCodeZod,
  name: z.string(),
  accountType: AccountTypeZod,
  isDesignatedTaxAccount: z.boolean(),
  version: z.number().int().min(1),
  createdAt: IsoUtcZod,
});
export type Account = z.infer<typeof AccountSchema>;

/**
 * Single account response
 *
 * GET /accounts/:accountId
 * POST /accounts
 */
export const AccountResponseSchema = z.object({
  account: AccountSchema,
});
export type AccountResponse = z.infer<typeof AccountResponseSchema>;

/**
 * Account list response
 *
 * GET /accounts
 */
export const AccountListResponseSchema = z.object({
  accounts: z.array(AccountSchema),
});
export type AccountListResponse = z.infer<typeof AccountListResponseSchema>;
