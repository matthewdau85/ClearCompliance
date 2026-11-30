// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Bank evidence for trust-account funding
 *
 * WHY THIS EXISTS
 * ---------------
 * POST /trust-accounts/fund accepted { accountId, amountCents, description,
 * periodId } and nothing else (FundTrustAccountSchema in
 * packages/shared/src/contracts/requests/payto.ts). A funding was therefore
 * a bare ledger entry: the system recorded that money had been set aside
 * while no bank transfer had been shown, checked, or even claimed. A trust
 * ledger that can be funded without money moving is a ledger that can be
 * wrong by exactly the amount that matters — and, under SIMULATION_MODE,
 * the difference between a simulated funding and a real one was invisible
 * to the reader.
 *
 * Funding now requires bank evidence, one of three kinds, and the evidence
 * is verified against the funding request before any ledger entry is
 * written. The evidence is also recorded on the funding (evidence type +
 * reference), so the ledger entry is traceable back to the bank fact that
 * supports it.
 */

import { z } from 'zod';

/**
 * Evidence that money actually moved (or was confirmed) at the bank.
 * Exactly one kind per funding; the kind decides what must accompany it.
 */
export const BankEvidenceSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('STATEMENT'),
    /** Evidence-pack / uploaded-file ID of the bank statement. */
    statementId: z.string().min(1),
    /** SHA-256 of the statement file, as stored. */
    statementSha256: z.string().regex(/^[0-9a-f]{64}$/i),
    /** The statement line that is this funding: amount, date, reference. */
    amountCents: z.number().int().positive(),
    /** ISO date of the statement line (YYYY-MM-DD). */
    valueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reference: z.string().max(200).optional(),
  }),
  z.object({
    type: z.literal('MICRO_DEPOSIT'),
    /** The linked bank account the micro-deposits went to. */
    linkedBankAccountId: z.string().min(1),
    /** The two micro-deposit amounts, in cents, as confirmed by the holder. */
    depositAmountsCents: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  }),
  z.object({
    type: z.literal('BASIQ_CDR'),
    /** The linked bank account the Basiq feed matched. */
    linkedBankAccountId: z.string().min(1),
    /** Basiq transaction ID of the matching bank transaction. */
    basiqTransactionId: z.string().min(1),
    /** Amount of that transaction, in cents (must equal the funding). */
    amountCents: z.number().int().positive(),
    /** ISO date of the transaction (YYYY-MM-DD). */
    valueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  }),
]);
export type BankEvidence = z.infer<typeof BankEvidenceSchema>;

/** A stored, verified funding's evidence summary (no raw bank detail). */
export type VerifiedBankEvidence = {
  type: BankEvidence['type'];
  reference: string;
  verifiedAt: string;
};

export interface MicroDepositExpectation {
  /** The two micro-deposit amounts actually sent, in cents. */
  expectedCents: [number, number];
  /** When the deposits were sent; confirmations after this are stale. */
  expiresAt: Date;
}

export interface BasiqTransactionMatch {
  basiqTransactionId: string;
  amountCents: number;
  /** ISO date (YYYY-MM-DD). */
  valueDate: string;
  /** BSB/account last-4 the transaction was seen on, if the feed reports it. */
  accountLast4?: string;
}

/**
 * Verify bank evidence against a funding request. Pure function — the
 * caller supplies the facts it looked up (expected micro-deposits, the
 * Basiq transaction, the statement line); this function decides whether
 * the evidence actually supports THIS funding.
 *
 * @param evidence - the evidence submitted with the funding request.
 * @param funding - the funding it must support (amount + linked account).
 * @param lookups - facts the caller verified out-of-band.
 * @param now - override for tests; defaults to the current time.
 * @returns a verified-evidence summary to store on the funding record.
 * @throws Error with a specific reason when the evidence does not support
 *   the funding. Funding must be refused in that case — never posted.
 */
export function verifyBankEvidence(
  evidence: BankEvidence,
  funding: { amountCents: number; linkedBankAccountId?: string },
  lookups: {
    microDeposit?: MicroDepositExpectation;
    basiqTransaction?: BasiqTransactionMatch;
    /** Statement line already matched by the caller (amount/date checked here). */
    statementLine?: { amountCents: number; valueDate: string };
  },
  now: Date = new Date(),
): VerifiedBankEvidence {
  const verifiedAt = now.toISOString();

  switch (evidence.type) {
    case 'STATEMENT': {
      if (!lookups.statementLine) {
        throw new Error(
          'Statement evidence requires a matched statement line (amount and value date); ' +
            'no matching line was supplied',
        );
      }
      if (lookups.statementLine.amountCents !== funding.amountCents) {
        throw new Error(
          `Statement line amount ${lookups.statementLine.amountCents}c does not equal ` +
            `the funding amount ${funding.amountCents}c`,
        );
      }
      if (lookups.statementLine.valueDate !== evidence.valueDate) {
        throw new Error('Statement line value date does not match the submitted evidence');
      }
      return { type: 'STATEMENT', reference: evidence.statementId, verifiedAt };
    }

    case 'MICRO_DEPOSIT': {
      if (!lookups.microDeposit) {
        throw new Error(
          'Micro-deposit evidence requires the expected deposit amounts; none were supplied',
        );
      }
      if (funding.linkedBankAccountId && evidence.linkedBankAccountId !== funding.linkedBankAccountId) {
        throw new Error('Micro-deposit evidence is for a different linked bank account');
      }
      if (now > lookups.microDeposit.expiresAt) {
        throw new Error('Micro-deposit confirmation has expired; request new micro-deposits');
      }
      const [a, b] = evidence.depositAmountsCents;
      const [x, y] = lookups.microDeposit.expectedCents;
      // Order-insensitive: the holder may report the two amounts either way.
      const matches =
        (a === x && b === y) || (a === y && b === x);
      if (!matches) {
        throw new Error('Micro-deposit amounts do not match the deposits that were sent');
      }
      return { type: 'MICRO_DEPOSIT', reference: evidence.linkedBankAccountId, verifiedAt };
    }

    case 'BASIQ_CDR': {
      if (!lookups.basiqTransaction) {
        throw new Error(
          'Basiq/CDR evidence requires the matched bank transaction; none was supplied',
        );
      }
      if (funding.linkedBankAccountId && evidence.linkedBankAccountId !== funding.linkedBankAccountId) {
        throw new Error('Basiq evidence is for a different linked bank account');
      }
      if (lookups.basiqTransaction.basiqTransactionId !== evidence.basiqTransactionId) {
        throw new Error('Basiq transaction ID does not match the submitted evidence');
      }
      if (lookups.basiqTransaction.amountCents !== funding.amountCents) {
        throw new Error(
          `Basiq transaction amount ${lookups.basiqTransaction.amountCents}c does not equal ` +
            `the funding amount ${funding.amountCents}c`,
        );
      }
      if (lookups.basiqTransaction.amountCents !== evidence.amountCents) {
        throw new Error('Basiq evidence amount does not match the matched transaction');
      }
      if (lookups.basiqTransaction.valueDate !== evidence.valueDate) {
        throw new Error('Basiq transaction value date does not match the submitted evidence');
      }
      return { type: 'BASIQ_CDR', reference: evidence.basiqTransactionId, verifiedAt };
    }
  }
}
