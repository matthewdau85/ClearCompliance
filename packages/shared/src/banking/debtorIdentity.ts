// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Debtor identity — fail-closed guard for outbound payments
 *
 * WHY THIS EXISTS
 * ---------------
 * OutboundPaymentService previously defaulted an unset debtor name to the
 * invented string 'APGMS Trust'. That name is not a legal entity, not a
 * bank account holder, and not anything a bank or the ATO recognises: a
 * payment filed under it misidentifies the payer, breaks reconciliation
 * against the real bank account, and — worst — silently succeeds while
 * looking legitimate. A missing debtor identity is a data error and must
 * fail loudly at creation time, never be papered over with a placeholder.
 *
 * The contract layer already requires a debtor name
 * (CreatePayToAgreementSchema.debtorName, min 1), so the invented default
 * could only have lived in the service layer. This module is the single
 * place that rule lives now: every outbound-payment / PayTo creation path
 * must pass its debtor identity through requireRealDebtorIdentity() before
 * anything is persisted or submitted.
 */

import { BSB_REGEX, ACCOUNT_NUMBER_REGEX } from './linkedBankAccount.js';

/**
 * Names that are placeholders, product names, or generic labels — never a
 * real account holder. Matching is case-insensitive and ignores extra
 * whitespace. If a new placeholder is found in the codebase, add it here
 * (with a comment naming where it was found) rather than special-casing
 * it at a call site.
 */
export const FORBIDDEN_DEBTOR_NAMES = [
  'APGMS Trust', // Invented default formerly used by OutboundPaymentService
  'APGMS',
  'ClearCompliance',
  'ClearCompliance APGMS',
  'Trust Account',
  'Trust',
  'Test',
  'Test Account',
  'TBA',
  'N/A',
  'Unknown',
  'Placeholder',
] as const;

export interface DebtorIdentity {
  /** Legal name of the account holder, exactly as the bank holds it. */
  debtorName: string;
  /** 6-digit BSB of the account the money leaves. */
  debtorBSB: string;
  /** 4–20 digit account number of the account the money leaves. */
  debtorAccountNumber: string;
}

export function normaliseDebtorName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function isForbiddenDebtorName(name: string): boolean {
  const normalised = normaliseDebtorName(name).toLowerCase();
  return (FORBIDDEN_DEBTOR_NAMES as readonly string[]).some(
    (forbidden) => forbidden.toLowerCase() === normalised,
  );
}

/**
 * Validate a debtor identity. Returns the normalised identity, or throws
 * with a specific reason. Never returns a default, never substitutes a
 * placeholder, never truncates silently.
 *
 * @throws Error naming exactly which field is missing, malformed, or a
 *   known placeholder — so the caller (and the user) can fix the data.
 */
export function requireRealDebtorIdentity(input: {
  debtorName?: string | null;
  debtorBSB?: string | null;
  debtorAccountNumber?: string | null;
}): DebtorIdentity {
  const debtorName = input.debtorName == null ? '' : normaliseDebtorName(input.debtorName);
  if (!debtorName) {
    throw new Error(
      'Debtor name is required: refusing to create a payment without a real ' +
        'account-holder legal name (no placeholder or invented default is used)',
    );
  }
  if (isForbiddenDebtorName(debtorName)) {
    throw new Error(
      `Debtor name "${debtorName}" is a placeholder or product name, not a real ` +
        'account-holder legal name; supply the legal name exactly as the bank holds it',
    );
  }
  const debtorBSB = (input.debtorBSB ?? '').trim();
  if (!BSB_REGEX.test(debtorBSB)) {
    throw new Error('Debtor BSB is required and must be exactly 6 digits');
  }
  const debtorAccountNumber = (input.debtorAccountNumber ?? '').trim();
  if (!ACCOUNT_NUMBER_REGEX.test(debtorAccountNumber)) {
    throw new Error('Debtor account number is required and must be 4–20 digits');
  }
  return { debtorName, debtorBSB, debtorAccountNumber };
}
