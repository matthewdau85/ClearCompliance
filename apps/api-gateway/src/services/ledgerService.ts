/**
 * Ledger Service (Phase B)
 *
 * Business logic for ledger posting and balance recompute
 * Enforces compliance rules: integer cents, designated tax account rules, locked period checks
 */

import type { PrismaClient } from '@prisma/client';
import { validateAmountCents } from '@clearcompliance/shared';

export class LedgerService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Post ledger entry with validation
   *
   * Validation rules:
   * 1. Amount must be integer cents (no floats)
   * 2. Amount cannot be zero
   * 3. Period must be OPEN (reject LOCKED periods)
   * 4. Designated tax account rules:
   *    - No negative amounts
   *    - No BAS_PAYMENT entry type
   * 5. REVERSAL must reference prior entry in metadata.reversesEntryId
   */
  async postEntry(
    organisationId: string,
    accountId: string,
    periodId: string,
    entryType: string,
    amountCents: number,
    description: string | null,
    metadata: Record<string, unknown> | null,
    idempotencyKey: string | null
  ) {
    // Validate amount is integer cents
    validateAmountCents(amountCents);

    if (amountCents === 0) {
      throw new Error('Amount cannot be zero');
    }

    // Fetch period to check status
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    if (period.status === 'LOCKED') {
      throw new Error('Cannot post to locked period');
    }

    // Fetch account for designated tax account rules
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, organisationId },
    });

    if (!account) {
      throw new Error('Account not found');
    }

    // Designated tax account rules
    if (account.isDesignatedTaxAccount) {
      if (amountCents < 0) {
        throw new Error('Designated tax account cannot have negative amounts');
      }
      if (entryType === 'BAS_PAYMENT') {
        throw new Error('BAS_PAYMENT not allowed on designated tax account');
      }
    }

    // REVERSAL validation
    if (entryType === 'REVERSAL' && !metadata?.reversesEntryId) {
      throw new Error(
        'REVERSAL must reference prior entry in metadata.reversesEntryId'
      );
    }

    // Create entry
    return this.prisma.ledgerEntry.create({
      data: {
        organisationId,
        accountId,
        periodId,
        entryType: entryType as any,
        amountCents,
        description,
        metadata: metadata ? JSON.stringify(metadata) : null,
        idempotencyKey,
      },
    });
  }

  /**
   * Recompute account balance for period (deterministic)
   *
   * Algorithm:
   * 1. Fetch all ledger entries for (organisationId, accountId, periodId)
   * 2. Order by: createdAt ASC, id ASC (deterministic order)
   * 3. Sum amountCents
   * 4. Return integer cents balance
   *
   * Must be idempotent: same inputs → same output
   */
  async recomputeAccountBalanceCents(
    organisationId: string,
    accountId: string,
    periodId: string
  ): Promise<number> {
    const entries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        accountId,
        periodId,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], // Deterministic order
    });

    const balance = entries.reduce(
      (sum: number, entry) => sum + entry.amountCents,
      0
    );
    return balance;
  }

  /**
   * Recompute all account balances for period
   *
   * Returns map of accountId -> balanceCents
   */
  async recomputePeriodBalances(
    organisationId: string,
    periodId: string
  ): Promise<Record<string, number>> {
    // Get all unique accounts with entries in this period
    const accounts = await this.prisma.account.findMany({
      where: {
        organisationId,
        ledgerEntries: {
          some: {
            periodId,
          },
        },
      },
    });

    const balances: Record<string, number> = {};
    for (const account of accounts) {
      balances[account.id] = await this.recomputeAccountBalanceCents(
        organisationId,
        account.id,
        periodId
      );
    }

    return balances;
  }

  /**
   * List entries for period
   */
  async listEntries(organisationId: string, periodId: string) {
    return this.prisma.ledgerEntry.findMany({
      where: { organisationId, periodId },
      include: { account: true },
      orderBy: [{ postedAt: 'asc' }, { id: 'asc' }],
    });
  }
}
