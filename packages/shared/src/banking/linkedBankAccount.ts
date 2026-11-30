// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Linked Bank Account — shared contracts
 *
 * WHY THIS EXISTS
 * ---------------
 * Organisation settings previously stored a trust account as three plain
 * strings — trustAccountBSB / trustAccountNumber / trustAccountName
 * (infra/prisma/schema.prisma, Organisation model; PATCH /org/settings in
 * apps/api-gateway/src/routes/orgSettings.ts). That is a bare assertion:
 * anyone with settings access could type any BSB/account/name, nothing
 * proved the account exists, belongs to the legal entity, or is the account
 * money actually moves through. A trust-account number stored in plaintext
 * is also a needless exposure in every settings read.
 *
 * LinkedBankAccount replaces that triple. The full BSB/account number are
 * stored only as an AES-256-GCM blob (the same encryptSecret used for
 * connector credentials); every read surface exposes only the masked
 * last-4. The holder's LEGAL name is required (not a trading name, not a
 * placeholder), the purpose is explicit, and the account carries its own
 * verification lifecycle — nothing downstream (funding, PayTo, Basiq
 * matching) may use an account that is not VERIFIED.
 *
 * This module is pure (zod + string helpers only) so it can be unit-tested
 * without Prisma or a database.
 */

import { z } from 'zod';

/** Australian BSB: exactly 6 digits. */
export const BSB_REGEX = /^\d{6}$/;

/** Australian bank account number: 4–20 digits (no spaces, no letters). */
export const ACCOUNT_NUMBER_REGEX = /^\d{4,20}$/;

export function isValidBsb(value: string): boolean {
  return BSB_REGEX.test(value);
}

export function isValidAccountNumber(value: string): boolean {
  return ACCOUNT_NUMBER_REGEX.test(value);
}

/**
 * Mask an account number for display. Only the last 4 digits ever leave
 * the server. Anything shorter than 4 digits is fully masked.
 */
export function maskAccountNumber(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, '');
  if (digits.length <= 4) return '****';
  return `****${digits.slice(-4)}`;
}

export function last4(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, '');
  return digits.slice(-4);
}

/** What the account is used for. Exactly one purpose per linked account. */
export const LinkedBankAccountPurposeSchema = z.enum([
  'TRUST', // Trust account holding client/tax-obligation money
  'OPERATING', // Ordinary business operating account
  'TAX_PAYMENT', // Account ATO payments are debited from (PayTo / EFT)
]);
export type LinkedBankAccountPurpose = z.infer<typeof LinkedBankAccountPurposeSchema>;

/** How the account was proven to exist and belong to the holder. */
export const BankVerificationMethodSchema = z.enum([
  'STATEMENT', // Bank statement uploaded, name/BSB/account matched
  'MICRO_DEPOSIT', // Two micro-deposits confirmed by the holder
  'BASIQ_CDR', // Basiq / CDR feed matched BSB + last-4 + holder name
  'MANUAL', // Manual check by staff, with a note — never the default
]);
export type BankVerificationMethod = z.infer<typeof BankVerificationMethodSchema>;

export const BankVerificationStatusSchema = z.enum([
  'PENDING', // Linked, not yet proven
  'VERIFIED', // Proven by one of the methods above
  'FAILED', // A verification attempt failed (see verificationNotes)
  'EXPIRED', // Verification is stale (re-verify before use)
]);
export type BankVerificationStatus = z.infer<typeof BankVerificationStatusSchema>;

export const LinkedBankAccountStatusSchema = z.enum([
  'ACTIVE',
  'SUSPENDED',
  'CLOSED',
]);
export type LinkedBankAccountStatus = z.infer<typeof LinkedBankAccountStatusSchema>;

/**
 * Create a linked bank account. Full BSB/account number are accepted here
 * (over HTTPS, encrypted at rest by the service layer) and NEVER returned
 * by any read schema.
 */
export const CreateLinkedBankAccountSchema = z.object({
  bankName: z.string().min(1).max(200),
  bsb: z.string().regex(BSB_REGEX, 'BSB must be exactly 6 digits'),
  accountNumber: z
    .string()
    .regex(ACCOUNT_NUMBER_REGEX, 'Account number must be 4–20 digits'),
  /** Legal name of the account holder — the entity name, not a nickname. */
  holderLegalName: z.string().min(1).max(200),
  purpose: LinkedBankAccountPurposeSchema,
});
export type CreateLinkedBankAccountRequest = z.infer<typeof CreateLinkedBankAccountSchema>;

/**
 * What a linked bank account looks like on the wire. Note what is absent:
 * no full BSB, no full account number — only maskedLast4.
 */
export const LinkedBankAccountResponseSchema = z.object({
  id: z.string(),
  organisationId: z.string(),
  bankName: z.string(),
  bsbMasked: z.string(), // e.g. '063-***' — first 3 digits only, never the full BSB
  maskedLast4: z.string().regex(/^\*{4}\d{4}$/),
  holderLegalName: z.string(),
  purpose: LinkedBankAccountPurposeSchema,
  verificationStatus: BankVerificationStatusSchema,
  verificationMethod: BankVerificationMethodSchema.nullable(),
  verifiedAt: z.string().datetime().nullable(),
  verificationNotes: z.string().nullable(),
  status: LinkedBankAccountStatusSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type LinkedBankAccountResponse = z.infer<typeof LinkedBankAccountResponseSchema>;

/** Mask a BSB for display: first three digits, the rest hidden. */
export function maskBsb(bsb: string): string {
  if (!BSB_REGEX.test(bsb)) return '***-***';
  return `${bsb.slice(0, 3)}-***`;
}

/**
 * Fail-closed check used by every downstream consumer: an account may fund
 * or pay only when it is ACTIVE and VERIFIED. Anything else is refused,
 * with the reason named so the caller can fix it.
 */
export function assertUsableForPayments(account: {
  status: LinkedBankAccountStatus;
  verificationStatus: BankVerificationStatus;
}): void {
  if (account.status !== 'ACTIVE') {
    throw new Error(
      `Linked bank account is ${account.status} and cannot be used for payments`,
    );
  }
  if (account.verificationStatus !== 'VERIFIED') {
    throw new Error(
      `Linked bank account is not verified (status: ${account.verificationStatus}); ` +
        'verify the account by statement, micro-deposit, or Basiq/CDR match before use',
    );
  }
}
