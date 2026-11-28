// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * APP 8 consent — cross-border disclosure of personal information.
 *
 * WHY THIS EXISTS
 * ---------------
 * Australian Privacy Principle 8: before personal information is
 * disclosed to an overseas recipient, the entity must take reasonable
 * steps to ensure the recipient does not breach the APPs — or obtain
 * the individual’s consent to the disclosure after informing them
 * that APP 8 will not apply. The trial framework (§4) makes this
 * concrete: no trial data (including PII) leaves Australia without
 * the participant’s consent, and any component that would send data
 * offshore is disabled for the trial.
 *
 * This module is the consent record and the gate: a transfer needs a
 * live, unwithdrawn consent naming the data, the recipient and the
 * country. Consent is per recipient-country, withdrawable at any
 * time, and withdrawal is immediate — there is no grace period in
 * which data may keep flowing.
 */

export interface App8Consent {
  id: string;
  /** Whose personal information this covers. */
  individualId: string;
  /** What is disclosed (e.g. 'trial feedback', 'BAS figures'). */
  dataKinds: string[];
  /** Overseas recipient (service / organisation name). */
  recipient: string;
  /** Country the data goes to (ISO country name). */
  recipientCountry: string;
  consentedAt: string;
  /** Set when withdrawn; a withdrawn consent never permits a transfer. */
  withdrawnAt: string | null;
  /** What the individual was told (that APP 8 would not apply). */
  informedText: string;
}

export class App8ConsentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'App8ConsentError';
  }
}

/** Record an APP 8 consent. The informed text is required — consent without it is not informed. */
export function recordApp8Consent(input: {
  id: string;
  individualId: string;
  dataKinds: string[];
  recipient: string;
  recipientCountry: string;
  informedText: string;
  consentedAt?: string;
}): App8Consent {
  if (input.dataKinds.length === 0) {
    throw new App8ConsentError('APP 8 consent must name the data kinds being disclosed.');
  }
  if (!input.informedText.trim()) {
    throw new App8ConsentError(
      'APP 8 consent needs the informed text — the individual must be told APP 8 will not apply.',
    );
  }
  return {
    id: input.id,
    individualId: input.individualId,
    dataKinds: [...input.dataKinds],
    recipient: input.recipient,
    recipientCountry: input.recipientCountry,
    consentedAt: input.consentedAt ?? new Date().toISOString(),
    withdrawnAt: null,
    informedText: input.informedText,
  };
}

/** Withdraw a consent. Withdrawal is immediate and permanent for this record. */
export function withdrawApp8Consent(consent: App8Consent, at: Date = new Date()): App8Consent {
  if (consent.withdrawnAt) return consent;
  return { ...consent, withdrawnAt: at.toISOString() };
}

/** Is this consent live (given and not withdrawn)? */
export function isApp8ConsentLive(consent: App8Consent): boolean {
  return consent.withdrawnAt === null;
}

/**
 * May this personal information be disclosed to this overseas
 * recipient? Needs a live consent from the same individual, for the
 * same recipient and country, covering every data kind in the
 * transfer. Returns the consent that permits it, or null.
 */
export function findApp8ConsentForTransfer(
  consents: App8Consent[],
  transfer: { individualId: string; recipient: string; recipientCountry: string; dataKinds: string[] },
): App8Consent | null {
  return (
    consents.find(
      (c) =>
        isApp8ConsentLive(c) &&
        c.individualId === transfer.individualId &&
        c.recipient === transfer.recipient &&
        c.recipientCountry === transfer.recipientCountry &&
        transfer.dataKinds.every((kind) => c.dataKinds.includes(kind)),
    ) ?? null
  );
}

/** Throwing form for call sites that must refuse the transfer. */
export function assertApp8Consent(
  consents: App8Consent[],
  transfer: { individualId: string; recipient: string; recipientCountry: string; dataKinds: string[] },
): App8Consent {
  const consent = findApp8ConsentForTransfer(consents, transfer);
  if (!consent) {
    throw new App8ConsentError(
      `No live APP 8 consent covers disclosing ${transfer.dataKinds.join(', ')} ` +
        `to ${transfer.recipient} (${transfer.recipientCountry}). The transfer is refused.`,
    );
  }
  return consent;
}
