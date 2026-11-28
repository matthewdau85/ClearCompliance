// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Set-aside summary derivation (pure — unit-tested, no React).
 *
 * WHY this exists: the set-aside idea was split across five screens —
 * Allocations (recommended transfers), Accounts (ledger accounts), Trust
 * Accounts, PayTo, and the BAS page — so no single screen could answer
 * "how much tax money have I set aside for this period, how much is
 * still to set aside, and which account is it sitting in?" An agent had
 * to hold the answer together in their head across tabs. This module
 * derives the one-screen answer from the two sources that already exist:
 * the allocation calculation (expected / allocated / still to move, per
 * tax type and target account) and the tax-account balances (what is
 * actually sitting in each account).
 *
 * @module @clearcompliance/webapp
 */

import type { AllocationResult, TaxAccountBalance } from '@/api/client';

export interface SetAsideAccountRow {
  accountId: string;
  accountCode: string;
  /** Tax owed for the period that belongs in this account. */
  expectedCents: number;
  /** Already moved into this account for the period. */
  allocatedCents: number;
  /** Still to move into this account for the period. */
  stillToSetAsideCents: number;
  /** Money actually sitting in the account right now. */
  balanceCents: number;
}

export interface SetAsideSummary {
  totalExpectedCents: number;
  /** Amount set aside for the period (moved into tax accounts). */
  totalAllocatedCents: number;
  /** Amount still to set aside for the period. */
  totalStillToSetAsideCents: number;
  isFullySetAside: boolean;
  accounts: SetAsideAccountRow[];
}

export function deriveSetAsideSummary(
  allocation: AllocationResult | null | undefined,
  balances: TaxAccountBalance[] | null | undefined,
): SetAsideSummary {
  const byAccount = new Map<string, SetAsideAccountRow>();
  const balanceById = new Map((balances ?? []).map((b) => [b.accountId, b]));

  for (const rec of allocation?.recommendations ?? []) {
    const row = byAccount.get(rec.targetAccountId) ?? {
      accountId: rec.targetAccountId,
      accountCode: rec.targetAccountCode,
      expectedCents: 0,
      allocatedCents: 0,
      stillToSetAsideCents: 0,
      balanceCents: balanceById.get(rec.targetAccountId)?.balanceCents ?? 0,
    };
    row.expectedCents += rec.expectedAmountCents;
    row.allocatedCents += rec.currentAllocatedCents;
    row.stillToSetAsideCents += rec.recommendedAllocationCents;
    byAccount.set(rec.targetAccountId, row);
  }

  // Money can sit in a tax account with no recommendation for this period
  // (e.g. set aside last period). Show it — "which account is it in"
  // must not hide money.
  for (const balance of balances ?? []) {
    if (!byAccount.has(balance.accountId) && balance.balanceCents !== 0) {
      byAccount.set(balance.accountId, {
        accountId: balance.accountId,
        accountCode: balance.accountCode,
        expectedCents: 0,
        allocatedCents: 0,
        stillToSetAsideCents: 0,
        balanceCents: balance.balanceCents,
      });
    }
  }

  const accounts = [...byAccount.values()].sort((a, b) =>
    a.accountCode.localeCompare(b.accountCode),
  );
  const totalExpectedCents = allocation?.totalExpectedCents ?? 0;
  const totalAllocatedCents = allocation?.totalAllocatedCents ?? 0;
  const totalStillToSetAsideCents = allocation?.totalGapCents ?? 0;

  return {
    totalExpectedCents,
    totalAllocatedCents,
    totalStillToSetAsideCents,
    isFullySetAside: totalStillToSetAsideCents <= 0 && totalExpectedCents > 0,
    accounts,
  };
}
