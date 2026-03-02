// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Common Zod Validators (Phase D)
 *
 * Reusable validators for API request/response validation
 */

import { z } from 'zod';

/**
 * ISO-8601 UTC timestamp ending with Z
 * Example: "2024-01-15T10:30:00.000Z"
 *
 * Used for all date/time fields to ensure deterministic serialization.
 * Accepts both Date objects (from Prisma) and ISO strings, normalising to string.
 */
export const IsoUtcZod = z.preprocess(
  (val) => (val instanceof Date ? val.toISOString() : val),
  z.string().refine((val) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(val), {
    message: 'Must be ISO-8601 UTC timestamp ending with Z',
  }),
);

/**
 * CUID validator
 *
 * Accepts any non-empty string identifier.
 * Prisma generates CUIDs by default; demo fixtures use readable IDs.
 */
export const CuidZod = z.string().min(1);

/**
 * Money amount in integer cents
 *
 * Must be integer (no floats) to prevent precision issues
 * Validates amount is whole number without decimal places
 *
 * Example: 100000 = $1,000.00
 */
export const MoneyAmountZod = z.number().int({ message: 'Amount must be integer cents' });

/**
 * Account code validator
 *
 * Uppercase alphanumeric + hyphens only
 * Used for chart of accounts naming
 *
 * Examples: "PAYGW-HOLDING", "GST-COLLECTED", "OPERATING-CASH"
 */
export const AccountCodeZod = z.string().regex(/^[A-Z0-9-]+$/, {
  message: 'Account code must be uppercase alphanumeric with hyphens',
});
