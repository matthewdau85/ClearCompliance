// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Leakage detection — the "zero leakage" proof, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * A bank deciding whether to hold segregated trust money asks one
 * question: can money leave without being seen? The funding gate
 * (apps/api-gateway/src/services/trustAccountFundingService.ts)
 * proves money came IN with evidence. It does not prove nothing
 * leaked OUT, or that the same evidence was not used twice, or that a
 * bank movement was never recorded in the ledger at all. This module
 * is the reconciliation that closes the loop: fundings, linked
 * accounts, and the bank feed are compared against each other, and
 * every mismatch is a named finding with a severity.
 *
 * The bank’s proof — "100 active funded segregated accounts with zero
 * leakage" — is EXTERNAL: it needs 100 real funded accounts and a
 * real bank feed, neither of which exists in this repo. What this
 * module supplies is the detector and the report that states, from
 * recorded inputs only, how many accounts are funded and whether any
 * finding exists. It never invents accounts, movements, or a clean
 * bill: zero findings over zero accounts is reported as "no accounts
 * checked", not as "zero leakage".
 */

export type LeakageFindingCode =
  | 'FUNDING_WITHOUT_EVIDENCE'
  | 'EVIDENCE_AMOUNT_MISMATCH'
  | 'EVIDENCE_REUSED'
  | 'CROSS_ACCOUNT_MOVEMENT'
  | 'UNVERIFIED_ACCOUNT_FUNDING'
  | 'UNRECORDED_BANK_MOVEMENT';

export type LeakageSeverity = 'CRITICAL' | 'HIGH';

/** One posted trust funding, as the ledger records it. */
export interface PostedFundingRecord {
  ledgerEntryId: string;
  organisationId: string;
  linkedBankAccountId: string;
  amountCents: number;
  /** Evidence reference carried on the ledger entry (`type:reference`), or null when absent. */
  evidenceReference: string | null;
  /** The linked account’s verification status at funding time. */
  accountVerificationStatus: string;
  /** The linked account’s status at funding time. */
  accountStatus: string;
}

/** One bank-feed movement on a linked account (Basiq/CDR or statement). */
export interface BankMovementRecord {
  transactionId: string;
  linkedBankAccountId: string;
  amountCents: number;
  /** Last-4 of the account the movement was seen on, when the feed reports it. */
  accountLast4: string | null;
  /** Evidence reference this movement supports, when known. */
  evidenceReference: string | null;
}

export interface LeakageFinding {
  code: LeakageFindingCode;
  severity: LeakageSeverity;
  message: string;
  ledgerEntryId: string | null;
  transactionId: string | null;
  linkedBankAccountId: string | null;
  organisationId: string | null;
}

/**
 * Reconcile fundings against the bank feed. Every finding names the
 * ledger entry and/or transaction involved so an operator can check
 * it, and every funding is accounted for exactly once.
 */
export function detectLeakage(input: {
  fundings: PostedFundingRecord[];
  movements: BankMovementRecord[];
  /** last-4 per linked account id, for cross-account checks. */
  accountLast4ById: Record<string, string>;
}): LeakageFinding[] {
  const findings: LeakageFinding[] = [];
  const movementByEvidence = new Map<string, BankMovementRecord>();
  for (const movement of input.movements) {
    if (movement.evidenceReference) movementByEvidence.set(movement.evidenceReference, movement);
  }

  const evidenceUseCount = new Map<string, number>();
  for (const funding of input.fundings) {
    if (funding.evidenceReference) {
      evidenceUseCount.set(
        funding.evidenceReference,
        (evidenceUseCount.get(funding.evidenceReference) ?? 0) + 1,
      );
    }
  }

  for (const funding of input.fundings) {
    const base = {
      ledgerEntryId: funding.ledgerEntryId,
      transactionId: null as string | null,
      linkedBankAccountId: funding.linkedBankAccountId,
      organisationId: funding.organisationId,
    };
    if (!funding.evidenceReference) {
      findings.push({
        ...base,
        code: 'FUNDING_WITHOUT_EVIDENCE',
        severity: 'CRITICAL',
        message:
          `Funding ${funding.ledgerEntryId} has no bank evidence on the ledger entry. ` +
          'A funding without evidence is a funding that cannot be proved.',
      });
      continue;
    }
    if ((evidenceUseCount.get(funding.evidenceReference) ?? 0) > 1) {
      findings.push({
        ...base,
        code: 'EVIDENCE_REUSED',
        severity: 'CRITICAL',
        message:
          `Evidence ${funding.evidenceReference} supports more than one funding. ` +
          'The same bank movement cannot fund two ledger entries.',
      });
    }
    if (funding.accountVerificationStatus !== 'VERIFIED' || funding.accountStatus !== 'ACTIVE') {
      findings.push({
        ...base,
        code: 'UNVERIFIED_ACCOUNT_FUNDING',
        severity: 'CRITICAL',
        message:
          `Funding ${funding.ledgerEntryId} came from an account that is ` +
          `${funding.accountVerificationStatus}/${funding.accountStatus}, not VERIFIED/ACTIVE.`,
      });
    }
    const movement = movementByEvidence.get(funding.evidenceReference);
    if (movement) {
      if (movement.amountCents !== funding.amountCents) {
        findings.push({
          ...base,
          transactionId: movement.transactionId,
          code: 'EVIDENCE_AMOUNT_MISMATCH',
          severity: 'CRITICAL',
          message:
            `Funding ${funding.ledgerEntryId} is ${funding.amountCents} cents but the bank ` +
            `movement it cites is ${movement.amountCents} cents.`,
        });
      }
      const expectedLast4 = input.accountLast4ById[funding.linkedBankAccountId];
      if (
        movement.accountLast4 &&
        expectedLast4 &&
        movement.accountLast4 !== expectedLast4
      ) {
        findings.push({
          ...base,
          transactionId: movement.transactionId,
          code: 'CROSS_ACCOUNT_MOVEMENT',
          severity: 'CRITICAL',
          message:
            `Funding ${funding.ledgerEntryId} cites a bank movement seen on ****${movement.accountLast4} ` +
            `but the linked account ends ****${expectedLast4}. Money moved through a different account.`,
        });
      }
    }
  }

  // Bank movements with no funding at all: money the ledger never recorded.
  const fundedEvidence = new Set(
    input.fundings.map((f) => f.evidenceReference).filter((r): r is string => r !== null),
  );
  for (const movement of input.movements) {
    if (movement.evidenceReference && !fundedEvidence.has(movement.evidenceReference)) {
      findings.push({
        code: 'UNRECORDED_BANK_MOVEMENT',
        severity: 'HIGH',
        message:
          `Bank movement ${movement.transactionId} has no funding in the ledger. ` +
          'Money moved at the bank that the trust ledger does not record.',
        ledgerEntryId: null,
        transactionId: movement.transactionId,
        linkedBankAccountId: movement.linkedBankAccountId,
        organisationId: null,
      });
    }
  }
  return findings;
}

/** The bank’s target: 100 active funded segregated accounts. */
export const BANK_PROOF_TARGET_ACCOUNTS = 100;

export interface ZeroLeakageReport {
  /** Funded linked accounts counted from the inputs (recorded, never claimed). */
  fundedAccounts: number;
  /** Target the bank set. */
  targetAccounts: number;
  findings: LeakageFinding[];
  /** True only when there are findings === 0 AND at least one account was checked. */
  zeroLeakage: boolean;
  /** Human-readable state of the proof. */
  state: string;
}

/**
 * The zero-leakage report. Zero findings over zero accounts is NOT
 * "zero leakage" — it is "nothing checked". The proof is complete
 * only at the target account count with zero findings; anything else
 * states its progress honestly.
 */
export function zeroLeakageReport(input: {
  fundedAccounts: number;
  findings: LeakageFinding[];
}): ZeroLeakageReport {
  const zeroLeakage = input.findings.length === 0 && input.fundedAccounts > 0;
  let state: string;
  if (input.fundedAccounts === 0) {
    state = 'No funded accounts checked — zero leakage is not demonstrated.';
  } else if (input.findings.length > 0) {
    state = `${input.findings.length} leakage finding(s) across ${input.fundedAccounts} funded account(s) — not zero leakage.`;
  } else if (input.fundedAccounts < BANK_PROOF_TARGET_ACCOUNTS) {
    state =
      `Zero findings across ${input.fundedAccounts} funded account(s); ` +
      `target is ${BANK_PROOF_TARGET_ACCOUNTS}. Proof incomplete.`;
  } else {
    state = `Zero leakage across ${input.fundedAccounts} funded accounts — bank proof met.`;
  }
  return {
    fundedAccounts: input.fundedAccounts,
    targetAccounts: BANK_PROOF_TARGET_ACCOUNTS,
    findings: input.findings,
    zeroLeakage,
    state,
  };
}
