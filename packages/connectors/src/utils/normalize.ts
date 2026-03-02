// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Transaction Normalization Utilities
 *
 * Provides utilities for normalizing external transactions
 * into the internal ledger format.
 *
 * @module @clearcompliance/connectors
 */

import type { Transaction } from '../types.js';

/**
 * Ledger entry type for mapping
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
 * Normalized entry ready for ledger posting
 */
export interface NormalizedEntry {
  /** Target account ID */
  accountId: string;
  /** Entry type */
  entryType: LedgerEntryType;
  /** Amount in cents */
  amountCents: number;
  /** Entry description */
  description: string;
  /** Idempotency key (unique per entry) */
  idempotencyKey: string;
  /** Effective date */
  effectiveDate: Date;
  /** Additional metadata */
  metadata: Record<string, unknown>;
}

/**
 * Account mapping for normalization
 */
export interface AccountMap {
  /** Operating/bank account ID */
  operatingAccountId?: string;
  /** Revenue account ID */
  revenueAccountId?: string;
  /** GST collected account ID */
  gstCollectedAccountId?: string;
  /** GST paid account ID */
  gstPaidAccountId?: string;
  /** PAYGW account ID */
  paygwAccountId?: string;
  /** Custom mappings by code */
  customMappings?: Map<string, string>;
}

/**
 * Options for transaction normalization
 */
export interface NormalizationOptions {
  /** Source connector type */
  connectorType: string;
  /** Account mappings */
  accountMap: AccountMap;
  /** Whether to include GST extraction */
  extractGst?: boolean;
  /** GST rate (default 0.10 for 10%) */
  gstRate?: number;
  /** Prefix for idempotency keys */
  idempotencyPrefix?: string;
}

/**
 * Normalize a transaction into ledger entries
 *
 * Converts an external transaction into one or more normalized
 * ledger entries based on the transaction type and configuration.
 *
 * @param transaction External transaction
 * @param options Normalization options
 * @returns Array of normalized entries
 *
 * @example
 * ```typescript
 * const entries = normalizeTransaction(bankTransaction, {
 *   connectorType: 'BASIQ',
 *   accountMap: {
 *     operatingAccountId: 'acc_123',
 *     gstCollectedAccountId: 'acc_gst_123'
 *   },
 *   extractGst: true,
 *   gstRate: 0.10
 * });
 * ```
 */
export function normalizeTransaction(
  transaction: Transaction,
  options: NormalizationOptions,
): NormalizedEntry[] {
  const entries: NormalizedEntry[] = [];
  const {
    connectorType,
    accountMap,
    extractGst = false,
    gstRate = 0.1,
    idempotencyPrefix = '',
  } = options;

  // Base idempotency key
  const baseKey = idempotencyPrefix
    ? `${idempotencyPrefix}_${connectorType}_${transaction.externalId}`
    : `${connectorType}_${transaction.externalId}`;

  // Create primary entry
  if (accountMap.operatingAccountId) {
    const primaryEntry: NormalizedEntry = {
      accountId: accountMap.operatingAccountId,
      entryType: 'FUNDING_ALLOCATED',
      amountCents: transaction.amountCents,
      description: transaction.description,
      idempotencyKey: `${baseKey}_primary`,
      effectiveDate: transaction.date,
      metadata: {
        connectorType,
        externalId: transaction.externalId,
        category: transaction.category,
        externalAccountId: transaction.externalAccountId,
        ...transaction.metadata,
      },
    };

    // If extracting GST and this is income (positive amount)
    if (extractGst && transaction.amountCents > 0) {
      // Calculate GST component (GST inclusive)
      const gstCents = Math.round((transaction.amountCents * gstRate) / (1 + gstRate));
      const netCents = transaction.amountCents - gstCents;

      // Adjust primary to net amount
      primaryEntry.amountCents = netCents;

      entries.push(primaryEntry);

      // Add GST entry
      if (accountMap.gstCollectedAccountId && gstCents > 0) {
        entries.push({
          accountId: accountMap.gstCollectedAccountId,
          entryType: 'GST_COLLECTED',
          amountCents: gstCents,
          description: `GST on ${transaction.description}`,
          idempotencyKey: `${baseKey}_gst`,
          effectiveDate: transaction.date,
          metadata: {
            connectorType,
            externalId: transaction.externalId,
            relatedEntryKey: `${baseKey}_primary`,
            gstRate,
          },
        });
      }
    } else if (extractGst && transaction.amountCents < 0) {
      // For expenses, extract GST paid
      const gstCents = Math.round((Math.abs(transaction.amountCents) * gstRate) / (1 + gstRate));
      const netCents = transaction.amountCents + gstCents; // Add back because amount is negative

      primaryEntry.amountCents = netCents;

      entries.push(primaryEntry);

      // Add GST paid entry
      if (accountMap.gstPaidAccountId && gstCents > 0) {
        entries.push({
          accountId: accountMap.gstPaidAccountId,
          entryType: 'GST_PAID',
          amountCents: -gstCents, // Negative because it's a refundable asset
          description: `GST on ${transaction.description}`,
          idempotencyKey: `${baseKey}_gst`,
          effectiveDate: transaction.date,
          metadata: {
            connectorType,
            externalId: transaction.externalId,
            relatedEntryKey: `${baseKey}_primary`,
            gstRate,
          },
        });
      }
    } else {
      entries.push(primaryEntry);
    }
  }

  return entries;
}

/**
 * Map a normalized entry to the format expected by ledger service
 *
 * @param entry Normalized entry
 * @param organisationId Organisation ID
 * @param periodId Period ID
 * @returns Object ready for ledger entry creation
 */
export function mapToLedgerEntry(
  entry: NormalizedEntry,
  organisationId: string,
  periodId: string,
): {
  organisationId: string;
  accountId: string;
  periodId: string;
  entryType: string;
  amountCents: number;
  description: string;
  idempotencyKey: string;
  postedAt: Date;
  metadata: string;
} {
  return {
    organisationId,
    accountId: entry.accountId,
    periodId,
    entryType: entry.entryType,
    amountCents: entry.amountCents,
    description: entry.description,
    idempotencyKey: entry.idempotencyKey,
    postedAt: entry.effectiveDate,
    metadata: JSON.stringify(entry.metadata),
  };
}

/**
 * Detect likely transaction category from description
 *
 * Uses simple heuristics to categorize transactions
 * based on common patterns in descriptions.
 *
 * @param description Transaction description
 * @returns Detected category or 'UNCATEGORIZED'
 */
export function detectCategory(description: string): string {
  const lower = description.toLowerCase();

  // Payroll patterns
  if (
    lower.includes('salary') ||
    lower.includes('wage') ||
    lower.includes('payroll') ||
    lower.includes('pay run')
  ) {
    return 'PAYROLL';
  }

  // Tax patterns
  if (
    lower.includes('ato') ||
    lower.includes('tax') ||
    lower.includes('bas') ||
    lower.includes('gst')
  ) {
    return 'TAX';
  }

  // Superannuation
  if (lower.includes('super') || lower.includes('superannuation')) {
    return 'SUPERANNUATION';
  }

  // Utilities
  if (
    lower.includes('electricity') ||
    lower.includes('gas') ||
    lower.includes('water') ||
    lower.includes('internet') ||
    lower.includes('phone')
  ) {
    return 'UTILITIES';
  }

  // Rent
  if (lower.includes('rent') || lower.includes('lease')) {
    return 'RENT';
  }

  // Bank fees
  if (lower.includes('fee') || lower.includes('charge') || lower.includes('interest')) {
    return 'BANK_FEES';
  }

  // Transfer
  if (lower.includes('transfer') || lower.includes('tfr')) {
    return 'TRANSFER';
  }

  return 'UNCATEGORIZED';
}

/**
 * Generate idempotency key for a transaction
 *
 * Creates a deterministic key based on transaction properties
 * to prevent duplicate imports.
 *
 * @param connectorType Connector type
 * @param externalId External transaction ID
 * @param suffix Optional suffix for multiple entries from same transaction
 * @returns Idempotency key
 */
export function generateIdempotencyKey(
  connectorType: string,
  externalId: string,
  suffix?: string,
): string {
  const base = `${connectorType}_${externalId}`;
  return suffix ? `${base}_${suffix}` : base;
}
