// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Account Request Schemas (Phase D)
 *
 * Request validation for account management endpoints
 */

import { z } from 'zod';
import { AccountCodeZod } from '../validators/common.js';
import { AccountTypeZod } from '../validators/enums.js';

/**
 * Create Account Request
 *
 * POST /accounts
 *
 * Creates a new chart of accounts entry
 */
export const CreateAccountRequestSchema = z.object({
  code: AccountCodeZod,
  name: z.string().min(1),
  accountType: AccountTypeZod,
  isDesignatedTaxAccount: z.boolean().default(false),
});
export type CreateAccountRequest = z.infer<typeof CreateAccountRequestSchema>;
