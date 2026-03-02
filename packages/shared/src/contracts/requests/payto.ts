// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PayTo Request Schemas
 *
 * Request validation for PayTo agreement and payment endpoints
 */

import { z } from 'zod';
import { CuidZod } from '../validators/common.js';

/**
 * Create PayTo Agreement Request
 *
 * POST /payto/agreements
 */
export const CreatePayToAgreementSchema = z.object({
  provider: z.enum(['ZEPTO', 'MONOOVA', 'MOCK']),
  debtorName: z.string().min(1).max(200),
  debtorBSB: z.string().regex(/^\d{6}$/, 'BSB must be exactly 6 digits'),
  debtorAccountNumber: z.string().min(4).max(20),
  maxAmountCents: z.number().int().positive(),
  frequency: z.enum(['QUARTERLY', 'MONTHLY', 'AD_HOC']).optional().default('QUARTERLY'),
});
export type CreatePayToAgreementRequest = z.infer<typeof CreatePayToAgreementSchema>;

/**
 * Update PayTo Agreement Request
 *
 * PATCH /payto/agreements/:id
 */
export const UpdatePayToAgreementSchema = z.object({
  status: z.enum(['SUSPENDED', 'REVOKED']),
});
export type UpdatePayToAgreementRequest = z.infer<typeof UpdatePayToAgreementSchema>;

/**
 * Submit PayTo Payment Request
 *
 * POST /payto/agreements/:id/pay
 */
export const SubmitPayToPaymentSchema = z.object({
  basReturnId: CuidZod,
  amountCents: z.number().int().positive(),
});
export type SubmitPayToPaymentRequest = z.infer<typeof SubmitPayToPaymentSchema>;

/**
 * Fund Trust Account Request
 *
 * POST /trust-accounts/fund
 */
export const FundTrustAccountSchema = z.object({
  accountId: CuidZod,
  amountCents: z.number().int().positive(),
  description: z.string().max(500).optional(),
  periodId: CuidZod,
});
export type FundTrustAccountRequest = z.infer<typeof FundTrustAccountSchema>;
