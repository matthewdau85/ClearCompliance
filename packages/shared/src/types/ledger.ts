/**
 * Ledger Types (Phase B)
 *
 * Corresponds to Prisma schema LedgerEntryType and AccountType enums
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

export type AccountType =
  | 'OPERATING'
  | 'TAX_OBLIGATION'
  | 'REVENUE'
  | 'EXPENSE'
  | 'ASSET'
  | 'LIABILITY';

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

export interface AccountBalance {
  accountId: string;
  balanceCents: number;
}
