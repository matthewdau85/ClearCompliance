// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trust-account funding service — funding requires bank evidence
 *
 * WHY THIS EXISTS
 * ---------------
 * POST /trust-accounts/fund previously accepted a bare amount and wrote a
 * ledger entry. Nothing proved money had moved at the bank, so the trust
 * ledger could assert funds that did not exist. This service is the gate:
 * the caller supplies bank evidence (statement / micro-deposit / Basiq-CDR
 * match) and the service verifies it against the funding request and the
 * linked bank account BEFORE the injected `postLedgerEntry` runs. If
 * verification throws, nothing is posted — funding fails closed.
 *
 * The ledger writer is injected so the gate is unit-testable without
 * Prisma, and so the existing trust-accounts route can adopt it without
 * rewriting its posting logic (see the route-integration note in
 * patches/08-trust-accounts-fund-route-note.md — the route file itself
 * was not present in the working copy used for this patch).
 *
 * SIMULATION_MODE: when the server runs in simulation mode (the default,
 * features.simulationMode=true), the caller must still supply evidence —
 * the gate does not relax. What simulation changes is only whether the
 * downstream money movement is real; the evidence requirement is about
 * the truth of the ledger, and a simulated ledger that can be funded
 * without evidence is a ledger that teaches the wrong thing.
 */

import {
  verifyBankEvidence,
  type BankEvidence,
  type BasiqTransactionMatch,
  type MicroDepositExpectation,
  type VerifiedBankEvidence,
} from '@clearcompliance/shared';
import type { LinkedBankAccountService } from './linkedBankAccountService.js';

export interface FundTrustAccountInput {
  organisationId: string;
  /** The trust ledger account being funded (internal Account id). */
  accountId: string;
  amountCents: number;
  periodId: string;
  description?: string;
  /** The verified linked bank account the money came from. */
  linkedBankAccountId: string;
  /** Bank evidence — required, no exceptions. */
  bankEvidence: BankEvidence;
  /** Facts the caller looked up to support the evidence. */
  lookups: {
    microDeposit?: MicroDepositExpectation;
    basiqTransaction?: BasiqTransactionMatch;
    statementLine?: { amountCents: number; valueDate: string };
  };
}

export interface PostedFunding {
  ledgerEntryId: string;
  verifiedEvidence: VerifiedBankEvidence;
}

export class TrustAccountFundingService {
  constructor(
    private readonly linkedBankAccounts: LinkedBankAccountService,
    private readonly postLedgerEntry: (input: {
      organisationId: string;
      accountId: string;
      periodId: string;
      amountCents: number;
      description?: string;
      evidenceReference: string;
    }) => Promise<{ ledgerEntryId: string }>,
  ) {}

  /**
   * Fund a trust account. Order matters and is load-bearing:
   *   1. Linked account must exist, be ACTIVE and VERIFIED.
   *   2. Bank evidence must verify against this exact funding.
   *   3. Only then is the ledger entry posted, carrying the evidence
   *      reference so the entry is traceable to the bank fact.
   */
  async fund(input: FundTrustAccountInput): Promise<PostedFunding> {
    if (!input.bankEvidence) {
      throw new Error(
        'Bank evidence is required to fund a trust account: supply statement, ' +
          'micro-deposit, or Basiq/CDR evidence — a ledger entry alone is not funding',
      );
    }
    if (!input.linkedBankAccountId) {
      throw new Error(
        'A verified linked bank account is required to fund a trust account',
      );
    }
    // (1) Fail closed on unverified / suspended / closed accounts.
    const { response: account } = await this.linkedBankAccounts.requireUsableForPayments(
      input.organisationId,
      input.linkedBankAccountId,
    );
    void account;

    // (2) Evidence must support THIS funding (amount, account, date).
    const verifiedEvidence = verifyBankEvidence(
      input.bankEvidence,
      { amountCents: input.amountCents, linkedBankAccountId: input.linkedBankAccountId },
      input.lookups,
    );

    // (3) Only now post the ledger entry, with the evidence reference on it.
    const posted = await this.postLedgerEntry({
      organisationId: input.organisationId,
      accountId: input.accountId,
      periodId: input.periodId,
      amountCents: input.amountCents,
      description: input.description,
      evidenceReference: `${verifiedEvidence.type}:${verifiedEvidence.reference}`,
    });
    return { ledgerEntryId: posted.ledgerEntryId, verifiedEvidence };
  }
}
