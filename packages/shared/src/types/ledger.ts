// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Ledger Types (Phase B)
 *
 * @deprecated Phase D: Use contracts/validators/enums.ts and contracts/responses/ledger.ts instead
 * These types are kept for backward compatibility during Phase D migration
 * Will be removed in Phase E
 *
 * Corresponds to Prisma schema LedgerEntryType and AccountType enums
 */

/**
 * @deprecated Use LedgerEntryTypeZod from @clearcompliance/shared contracts
 */
export type LedgerEntryType =
  | 'FUNDING_ALLOCATED'
  | 'PAYROLL_GROSS'
  | 'PAYGW_WITHHELD'
  | 'GST_COLLECTED'
  | 'GST_PAID'
  | 'BAS_PAYMENT'
  | 'ADJUSTMENT'
  | 'REVERSAL';

/**
 * @deprecated Use AccountTypeZod from @clearcompliance/shared contracts
 */
export type AccountType =
  | 'OPERATING'
  | 'TAX_OBLIGATION'
  | 'REVENUE'
  | 'EXPENSE'
  | 'ASSET'
  | 'LIABILITY';

/**
 * @deprecated Use AccountSchema from @clearcompliance/shared contracts
 */
export interface Account {
  id: string;
  organisationId: string;
  code: string;
  name: string;
  accountType: AccountType;
  isDesignatedTaxAccount: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * @deprecated Use LedgerEntrySchema from @clearcompliance/shared contracts
 */
export interface LedgerEntry {
  id: string;
  organisationId: string;
  accountId: string;
  periodId: string;
  entryType: LedgerEntryType;
  amountCents: number;
  description: string | null;
  metadata: string | null;
  idempotencyKey: string | null;
  postedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * @deprecated Internal type - use BalanceListResponse from contracts
 */
export interface AccountBalance {
  accountId: string;
  balanceCents: number;
}
