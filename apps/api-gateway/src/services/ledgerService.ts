// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Ledger Service (Phase B + C + S)
 *
 * Business logic for ledger posting and balance recompute
 * Enforces compliance rules: integer cents, designated tax account rules, locked period checks
 * Phase C: Idempotency with dedup and response caching
 * Phase S: Integration with allocation service for one-way tax account rules
 */

import type { PrismaClient } from '@prisma/client';
import { validateAmountCents } from '@clearcompliance/shared';
import { IdempotencyService } from './idempotencyService.js';
import { AllocationService } from './allocationService.js';

/**
 * Late-Posting Date Guard mode.
 *
 * WARN (default): entry is created with `metadata.latePosting: true`
 * BLOCK: entry is rejected with 422
 *
 * Per Phase 6 / Control C5: prevents backdated or future-dated entries
 * from being posted outside the period's date range.
 */
export type LatePostingGuardMode = 'WARN' | 'BLOCK';

const LATE_POSTING_GUARD_MODE: LatePostingGuardMode =
  (process.env.LATE_POSTING_GUARD as LatePostingGuardMode) || 'WARN';

export class LedgerService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Post ledger entry with validation and idempotency
   *
   * Validation rules:
   * 1. Amount must be integer cents (no floats)
   * 2. Amount cannot be zero
   * 3. Period must be OPEN (reject LOCKED periods)
   * 4. Designated tax account rules:
   *    - No negative amounts
   *    - No BAS_PAYMENT entry type
   * 5. REVERSAL must reference a prior entry in metadata.reversesEntryId
   *    AND offset it: same account, opposite sign, no larger than the
   *    referenced entry (otherwise a REVERSAL of a deposit could drain
   *    a designated tax account).
   *
   * Idempotency (Phase C):
   * - Checks for duplicate request before processing
   * - Returns cached response if duplicate detected
   * - Stores response for future duplicate detection
   *
   * @returns Object with statusCode and body (for route handler)
   */
  async postEntry(
    organisationId: string,
    accountId: string,
    periodId: string,
    entryType: string,
    amountCents: number,
    description: string | null,
    metadata: Record<string, unknown> | null,
    idempotencyKey: string | null,
    postedAt?: Date,
  ): Promise<{ statusCode: number; body: unknown }> {
    // Wrap in transaction for atomicity
    return this.prisma.$transaction(async (tx) => {
      // 1. Check for duplicate request
      const idempotencyService = new IdempotencyService(tx);
      const requestBody = {
        accountId,
        periodId,
        entryType,
        amountCents,
        description,
        metadata,
      };

      const cached = await idempotencyService.checkDuplicate(
        organisationId,
        'POST',
        '/ledger/entries',
        requestBody,
      );

      if (cached) {
        // Duplicate detected - return cached response
        return cached;
      }

      // 2. Perform validation (existing code)
      validateAmountCents(amountCents);

      if (amountCents === 0) {
        throw new Error('Amount cannot be zero');
      }

      // Fetch period to check status
      const period = await tx.period.findFirst({
        where: { id: periodId, organisationId },
      });

      if (!period) {
        throw new Error('Period not found');
      }

      if (period.status !== 'OPEN') {
        throw new Error(`Cannot post to ${period.status.toLowerCase()} period`);
      }

      // Late-Posting Date Guard (Phase 6 / C5)
      const entryDate = postedAt ?? new Date();
      if (entryDate < period.startDate || entryDate > period.endDate) {
        if (LATE_POSTING_GUARD_MODE === 'BLOCK') {
          throw new LatePostingError(
            `Entry date ${entryDate.toISOString()} is outside period range ` +
              `${period.startDate.toISOString()} to ${period.endDate.toISOString()}`,
          );
        }
        // WARN mode: flag in metadata, continue with posting
        metadata = {
          ...metadata,
          latePosting: true,
          latePostingEntryDate: entryDate.toISOString(),
          periodStart: period.startDate.toISOString(),
          periodEnd: period.endDate.toISOString(),
        };
      }

      // Fetch account for designated tax account rules
      const account = await tx.account.findFirst({
        where: { id: accountId, organisationId },
      });

      if (!account) {
        throw new Error('Account not found');
      }

      // Designated tax account rules (Phase S: one-way enforcement)
      // Use AllocationService for centralized validation
      const allocationService = new AllocationService(tx as unknown as PrismaClient);
      const withdrawalValidation = await allocationService.validateTaxAccountWithdrawal(
        organisationId,
        accountId,
        amountCents,
        entryType,
      );

      if (!withdrawalValidation.allowed) {
        throw new Error(withdrawalValidation.reason ?? 'Tax account withdrawal not allowed');
      }

      // REVERSAL validation — a reversal must offset a specific prior
      // entry: same organisation, same account, opposite sign, and no
      // larger than the referenced entry. Without this, a REVERSAL of a
      // deposit could drain a designated tax account: the one-way
      // held-money rule allows REVERSAL withdrawals, trusting the
      // reference. (PR5, blind-spot review.)
      if (entryType === 'REVERSAL') {
        if (!metadata?.reversesEntryId) {
          throw new Error('REVERSAL must reference prior entry in metadata.reversesEntryId');
        }
        const referenced = await tx.ledgerEntry.findFirst({
          where: { id: metadata.reversesEntryId as string, organisationId },
        });
        if (!referenced) {
          throw new Error(
            `REVERSAL references unknown entry ${metadata.reversesEntryId as string}`,
          );
        }
        if (referenced.accountId !== accountId) {
          throw new Error('REVERSAL must reference an entry on the same account');
        }
        if (Math.sign(amountCents) === Math.sign(referenced.amountCents)) {
          throw new Error('REVERSAL amount must have the opposite sign to the referenced entry');
        }
        if (Math.abs(amountCents) > Math.abs(referenced.amountCents)) {
          throw new Error('REVERSAL amount cannot exceed the referenced entry amount');
        }
      }

      // 3. Create ledger entry
      const entry = await tx.ledgerEntry.create({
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

      // 4. Store response for future dedup
      const responseBody = { entry };
      await idempotencyService.storeResponse(
        organisationId,
        'POST',
        '/ledger/entries',
        requestBody,
        201,
        responseBody,
      );

      return { statusCode: 201, body: responseBody };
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
    periodId: string,
  ): Promise<number> {
    const entries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        accountId,
        periodId,
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], // Deterministic order
    });

    const balance = entries.reduce((sum: number, entry) => sum + entry.amountCents, 0);
    return balance;
  }

  /**
   * Recompute all account balances for period
   *
   * Returns map of accountId -> balanceCents
   */
  async recomputePeriodBalances(
    organisationId: string,
    periodId: string,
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
        periodId,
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

/**
 * Error thrown when a late-posting guard blocks an entry in BLOCK mode.
 * Maps to HTTP 422 in the route handler.
 */
export class LatePostingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LatePostingError';
  }
}
