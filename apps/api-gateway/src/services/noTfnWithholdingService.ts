// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * No-TFN Withholding Service
 *
 * Implements the ATO requirement to withhold at the top marginal rate
 * (47% = 45% + 2% Medicare Levy for residents; 45% for foreign
 * residents, who do not pay the Medicare levy) when a payee has not
 * provided a Tax File Number (TFN).
 *
 * Per TAA 1953 Schedule 1, s 12-140:
 * - Payers must withhold at the top marginal rate + Medicare Levy
 *   when a payee does not quote a TFN within 28 days
 * - This rate overrides all other withholding calculations
 * - No tax-free threshold, HELP/STSL, or other offsets apply
 *
 * The NO_TFN flag is stored in ledger entry metadata to allow
 * the BAS preparation engine to identify and correctly aggregate
 * these entries into W1 (gross) and W2 (withheld) fields.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';

/**
 * The no-TFN withholding rate for Australian tax residents.
 *
 * 47% = top marginal tax rate (45%) + Medicare Levy (2%)
 * This is the standard rate for Australian tax residents.
 *
 * Reference: ATO NAT 1004, Schedule 1 — "Payments where no TFN is quoted";
 * ATO "Tax file number (TFN) declarations": "You must withhold 47% from
 * any payment you make to a resident payee and 45% from a foreign
 * resident payee".
 */
export const NO_TFN_WITHHOLDING_RATE = 0.47;

/** Alias: the resident no-TFN rate (47%). */
export const NO_TFN_WITHHOLDING_RATE_RESIDENT = 0.47;

/**
 * The no-TFN withholding rate for foreign residents: 45%.
 *
 * Foreign residents do not pay the Medicare levy, so the rate is the top
 * marginal rate only. (NAT 1004 Schedule 1, Scale 4.) Previous versions
 * of this file wrongly claimed non-residents were also withheld at 47%.
 * Working holiday makers without a TFN are also withheld at 45%
 * (ATO Schedule 15).
 */
export const NO_TFN_WITHHOLDING_RATE_FOREIGN_RESIDENT = 0.45;

/**
 * No-TFN withholding rate for a residency status.
 *
 * - RESIDENT -> 0.47 (45% + 2% Medicare levy)
 * - FOREIGN_RESIDENT -> 0.45 (no Medicare levy)
 * - WORKING_HOLIDAY -> 0.45 (Schedule 15 no-TFN rate)
 */
export function getNoTfnWithholdingRate(
  residencyStatus: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY' = 'RESIDENT',
): number {
  return residencyStatus === 'RESIDENT'
    ? NO_TFN_WITHHOLDING_RATE_RESIDENT
    : NO_TFN_WITHHOLDING_RATE_FOREIGN_RESIDENT;
}

/**
 * Metadata key used to flag a ledger entry as a no-TFN withholding.
 * When present in the metadata JSON, indicates the entry was calculated
 * at the no-TFN rate rather than the standard PAYGW coefficient.
 */
export const NO_TFN_METADATA_KEY = 'noTfnWithholding';

/** Result of no-TFN withholding calculation */
export interface NoTfnWithholdingResult {
  /** Gross payment amount (cents) */
  grossPaymentCents: number;
  /** Withholding amount at the no-TFN rate (cents) */
  withholdingCents: number;
  /** Net payment after withholding (cents) */
  netPaymentCents: number;
  /** Rate applied (0.47 resident, 0.45 foreign resident / working holiday maker) */
  rateApplied: number;
  /** Residency status the rate was resolved from */
  residencyStatus: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY';
  /** Flag indicating this is a no-TFN withholding */
  isNoTfnWithholding: true;
}

/** Summary of no-TFN entries in a period */
export interface NoTfnPeriodSummary {
  /** Number of no-TFN entries found */
  entryCount: number;
  /** Total gross payments to no-TFN payees (cents) */
  totalGrossCents: number;
  /** Total withheld from no-TFN payees (cents) */
  totalWithheldCents: number;
  /** Entry IDs that were flagged as no-TFN */
  entryIds: string[];
}

export class NoTfnWithholdingService {
  constructor(private prisma?: PrismaClient) {}

  /**
   * Calculate withholding for a payee who has not provided a TFN.
   *
   * Applies the flat no-TFN rate for the payee's residency: 47% for
   * residents (top marginal + Medicare Levy), 45% for foreign residents
   * and working holiday makers (no Medicare levy). This overrides any
   * standard PAYGW coefficient calculation.
   *
   * @param grossPaymentCents - The gross payment amount in cents
   * @param residencyStatus - Payee residency (default RESIDENT, back-compatible)
   * @returns The withholding amount in cents (rounded to nearest cent)
   */
  calculateNoTfnWithholding(
    grossPaymentCents: number,
    residencyStatus: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY' = 'RESIDENT',
  ): number {
    if (grossPaymentCents < 0) {
      throw new Error('Gross payment cannot be negative');
    }
    return Math.round(grossPaymentCents * getNoTfnWithholdingRate(residencyStatus));
  }

  /**
   * Calculate full no-TFN withholding result with breakdown.
   *
   * @param grossPaymentCents - The gross payment amount in cents
   * @param residencyStatus - Payee residency (default RESIDENT, back-compatible)
   * @returns Full withholding result including net payment
   */
  calculateWithBreakdown(
    grossPaymentCents: number,
    residencyStatus: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY' = 'RESIDENT',
  ): NoTfnWithholdingResult {
    const withholdingCents = this.calculateNoTfnWithholding(grossPaymentCents, residencyStatus);
    return {
      grossPaymentCents,
      withholdingCents,
      netPaymentCents: grossPaymentCents - withholdingCents,
      rateApplied: getNoTfnWithholdingRate(residencyStatus),
      residencyStatus,
      isNoTfnWithholding: true,
    };
  }

  /**
   * Check if a ledger entry is flagged as a no-TFN withholding.
   *
   * Inspects the entry's metadata JSON for the noTfnWithholding flag.
   *
   * @param metadata - The metadata string from a LedgerEntry
   * @returns true if the entry is flagged as no-TFN
   */
  isNoTfnEntry(metadata: string | null | undefined): boolean {
    if (!metadata) return false;
    try {
      const parsed = JSON.parse(metadata);
      return parsed[NO_TFN_METADATA_KEY] === true;
    } catch {
      return false;
    }
  }

  /**
   * Build metadata JSON for a no-TFN ledger entry.
   *
   * Creates the metadata string to be stored with a PAYGW_WITHHELD
   * or PAYROLL_GROSS ledger entry when the payee has no TFN.
   *
   * @param additionalMetadata - Optional extra metadata to merge
   * @param residencyStatus - Payee residency, recorded so verifyNoTfnRates
   *   can check the right rate (47% resident, 45% foreign/WHM)
   * @returns JSON string with noTfnWithholding flag set
   */
  buildNoTfnMetadata(
    additionalMetadata?: Record<string, unknown>,
    residencyStatus?: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY',
  ): string {
    return JSON.stringify({
      ...additionalMetadata,
      [NO_TFN_METADATA_KEY]: true,
      noTfnRate: getNoTfnWithholdingRate(residencyStatus ?? 'RESIDENT'),
      ...(residencyStatus !== undefined && { residencyStatus }),
    });
  }

  /**
   * Scan a period's ledger entries to find and summarise no-TFN withholdings.
   *
   * Used during BAS preparation to ensure W1/W2 correctly reflect
   * the higher withholding rate for payees without a TFN.
   *
   * @param organisationId - Organisation ID
   * @param periodId - Period to scan
   * @returns Summary of no-TFN entries and totals
   */
  async scanPeriodForNoTfnEntries(
    organisationId: string,
    periodId: string,
  ): Promise<NoTfnPeriodSummary> {
    if (!this.prisma) {
      throw new Error('PrismaClient required for database operations');
    }

    // Fetch PAYROLL_GROSS and PAYGW_WITHHELD entries for the period
    const entries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        periodId,
        entryType: { in: ['PAYROLL_GROSS', 'PAYGW_WITHHELD'] as any },
      },
    });

    const noTfnEntries = entries.filter((e) => this.isNoTfnEntry(e.metadata));

    const grossEntries = noTfnEntries.filter((e) => e.entryType === 'PAYROLL_GROSS');
    const withheldEntries = noTfnEntries.filter((e) => e.entryType === 'PAYGW_WITHHELD');

    return {
      entryCount: noTfnEntries.length,
      totalGrossCents: grossEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0),
      totalWithheldCents: withheldEntries.reduce((sum, e) => sum + e.amountCents, 0),
      entryIds: noTfnEntries.map((e) => e.id),
    };
  }

  /**
   * Verify that no-TFN entries have the correct withholding rate applied.
   *
   * Cross-checks that the withheld amount matches the expected no-TFN
   * rate (47% resident, 45% foreign resident / working holiday maker —
   * read from the entry metadata's residencyStatus when recorded,
   * otherwise assumed resident) within a small tolerance (rounding).
   * Returns entries that appear to have been withheld at an incorrect rate.
   *
   * @param organisationId - Organisation ID
   * @param periodId - Period to verify
   * @returns List of entries with mismatched withholding rates
   */
  async verifyNoTfnRates(
    organisationId: string,
    periodId: string,
  ): Promise<
    Array<{
      entryId: string;
      grossCents: number;
      actualWithheldCents: number;
      expectedWithheldCents: number;
      varianceCents: number;
    }>
  > {
    if (!this.prisma) {
      throw new Error('PrismaClient required for database operations');
    }

    const entries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        periodId,
        entryType: { in: ['PAYROLL_GROSS', 'PAYGW_WITHHELD'] as any },
      },
      orderBy: { postedAt: 'asc' },
    });

    // Group entries by description to pair GROSS + WITHHELD for same payee/payment
    const grouped = new Map<
      string,
      {
        gross: number;
        withheld: number;
        grossId: string;
        withheldId: string;
        residencyStatus?: 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY';
      }
    >();

    for (const entry of entries) {
      if (!this.isNoTfnEntry(entry.metadata)) continue;

      const key = entry.description ?? entry.id;
      const existing = grouped.get(key) ?? { gross: 0, withheld: 0, grossId: '', withheldId: '' };
      // Residency recorded in the entry metadata (see buildNoTfnMetadata);
      // entries written before this change carry no residency and verify
      // as resident (47%).
      try {
        const parsed = JSON.parse(entry.metadata ?? '{}');
        if (
          parsed.residencyStatus === 'FOREIGN_RESIDENT' ||
          parsed.residencyStatus === 'WORKING_HOLIDAY'
        ) {
          existing.residencyStatus = parsed.residencyStatus;
        }
      } catch {
        // Ignore unparsable metadata — isNoTfnEntry already returned true.
      }

      if (entry.entryType === 'PAYROLL_GROSS') {
        existing.gross += Math.abs(entry.amountCents);
        existing.grossId = entry.id;
      } else if (entry.entryType === 'PAYGW_WITHHELD') {
        existing.withheld += entry.amountCents;
        existing.withheldId = entry.id;
      }

      grouped.set(key, existing);
    }

    const mismatches: Array<{
      entryId: string;
      grossCents: number;
      actualWithheldCents: number;
      expectedWithheldCents: number;
      varianceCents: number;
    }> = [];

    for (const [, data] of grouped) {
      if (data.gross > 0 && data.withheld > 0) {
        const expected = this.calculateNoTfnWithholding(
          data.gross,
          data.residencyStatus ?? 'RESIDENT',
        );
        const variance = Math.abs(data.withheld - expected);

        // Allow $1 tolerance for rounding
        if (variance > 100) {
          mismatches.push({
            entryId: data.withheldId || data.grossId,
            grossCents: data.gross,
            actualWithheldCents: data.withheld,
            expectedWithheldCents: expected,
            varianceCents: variance,
          });
        }
      }
    }

    return mismatches;
  }
}
