// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Zod Enum Validators (Phase D)
 *
 * Enum schemas with runtime validation
 * Replaces string unions in types/ for single source of truth
 */

import { z } from 'zod';

/**
 * Period type (QUARTERLY or MONTHLY)
 *
 * Used for BAS reporting periods
 * - QUARTERLY: Jan-Mar, Apr-Jun, Jul-Sep, Oct-Dec
 * - MONTHLY: Calendar month periods
 */
export const PeriodTypeZod = z.enum(['QUARTERLY', 'MONTHLY']);
export type PeriodType = z.infer<typeof PeriodTypeZod>;

/**
 * Period status
 *
 * - OPEN: Period accepts new ledger entries
 * - LOCKED: Period is immutable, snapshot created
 * - ARCHIVED: Period is archived (read-only, hidden from active views)
 */
export const PeriodStatusZod = z.enum(['OPEN', 'LOCKED', 'ARCHIVED']);
export type PeriodStatus = z.infer<typeof PeriodStatusZod>;

/**
 * Account type
 *
 * Chart of accounts categories:
 * - OPERATING: General operating account
 * - TAX_OBLIGATION: Tax liability accounts (PAYG, GST)
 * - REVENUE: Revenue/income accounts
 * - EXPENSE: Expense accounts
 * - ASSET: Asset accounts
 * - LIABILITY: Liability accounts
 */
export const AccountTypeZod = z.enum([
  'OPERATING',
  'TAX_OBLIGATION',
  'REVENUE',
  'EXPENSE',
  'ASSET',
  'LIABILITY',
]);
export type AccountType = z.infer<typeof AccountTypeZod>;

/**
 * Ledger entry type (8 types)
 *
 * Phase B entry types with business rules:
 * - FUNDING_ALLOCATED: Initial capital allocation
 * - PAYROLL_GROSS: Gross payroll amount
 * - PAYGW_WITHHELD: PAYG withholding tax deduction
 * - GST_COLLECTED: GST collected on sales
 * - GST_PAID: GST paid on purchases
 * - SUPER_CONTRIBUTED: Superannuation guarantee contribution
 * - BAS_PAYMENT: BAS payment to ATO
 * - ADJUSTMENT: Manual adjustment entry
 * - REVERSAL: Reverses a prior entry (requires metadata.reversesEntryId)
 */
export const LedgerEntryTypeZod = z.enum([
  'FUNDING_ALLOCATED',
  'PAYROLL_GROSS',
  'PAYGW_WITHHELD',
  'GST_COLLECTED',
  'GST_PAID',
  'SUPER_CONTRIBUTED',
  'BAS_PAYMENT',
  'ADJUSTMENT',
  'REVERSAL',
  'ABN_WITHHOLDING',
  'VOLUNTARY_WITHHOLDING',
  'PAYG_INSTALMENT',
  'FBT_INSTALMENT',
  'FUEL_TAX_CREDIT',
  'WET_PAYABLE',
  'LCT_PAYABLE',
  'LCT_REFUNDABLE',
  'NON_CASH_BENEFIT',
  'PAYG_CREDIT',
  'UNCLASSIFIED',
]);
export type LedgerEntryType = z.infer<typeof LedgerEntryTypeZod>;
