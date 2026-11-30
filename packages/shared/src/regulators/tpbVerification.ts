// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * TPB verification — the tax-agent registration gate.
 *
 * WHY THIS EXISTS
 * ---------------
 * A BAS agent using ClearCompliance for clients is a registered tax
 * agent (or BAS agent) under the Tax Agent Services Act, overseen by
 * the Tax Practitioners Board. The product must not let an
 * unverified, expired, or lapsed registration act for clients. This
 * module is the record and the gate for that check.
 *
 * What this does NOT do: it does not call the TPB register. There is
 * no TPB lookup API in this repo and no credential for one; the
 * register check is an EXTERNAL, human step (look the number up on
 * the TPB register, record the outcome here with who checked it and
 * when). The code enforces everything around that fact: a
 * registration with no verification record, an expired verification,
 * or a verification older than its validity window does not pass the
 * gate. The number itself gets only a shape sanity check — the
 * register, not this module, decides whether it is real.
 */

export type TpbVerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'EXPIRED' | 'REVOKED';

/** A TPB registration as recorded for an agent user. */
export interface TpbRegistration {
  /** Registration number as supplied (e.g. as printed on the TPB register). */
  registrationNumber: string;
  /** 'TAX_AGENT' or 'BAS_AGENT'. */
  registrationKind: 'TAX_AGENT' | 'BAS_AGENT';
  /** Outcome of the (external) register check. */
  verificationStatus: TpbVerificationStatus;
  /** Who checked the register. */
  verifiedByUserId: string | null;
  /** When the register was checked (ISO string). */
  verifiedAt: string | null;
  /** When this verification stops being valid (ISO string). */
  validUntil: string | null;
  /** Where the check is evidenced (register printout / file id). */
  evidenceReference: string | null;
}

export class TpbVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TpbVerificationError';
  }
}

/**
 * Shape sanity only: non-empty, 1–20 characters, letters, digits and
 * hyphens. This does NOT verify the number — only the TPB register
 * does that (recorded via recordTpbVerification).
 */
export function isPlausibleTpbNumber(value: string): boolean {
  return /^[A-Za-z0-9-]{1,20}$/.test(value);
}

/**
 * Record the outcome of a TPB register check. Throws when the number
 * is not even plausibly shaped, or when a VERIFIED outcome has no
 * verifier, date, or validity end — a verification without a who,
 * when, and until is not evidence.
 */
export function recordTpbVerification(input: {
  registrationNumber: string;
  registrationKind: 'TAX_AGENT' | 'BAS_AGENT';
  verificationStatus: TpbVerificationStatus;
  verifiedByUserId?: string | null;
  verifiedAt?: string | null;
  validUntil?: string | null;
  evidenceReference?: string | null;
}): TpbRegistration {
  if (!isPlausibleTpbNumber(input.registrationNumber)) {
    throw new TpbVerificationError(
      `Registration number '${input.registrationNumber}' is not plausibly shaped. ` +
        'Check the number and record the TPB register outcome.',
    );
  }
  if (input.verificationStatus === 'VERIFIED') {
    if (!input.verifiedByUserId || !input.verifiedAt || !input.validUntil) {
      throw new TpbVerificationError(
        'A VERIFIED outcome needs a verifier, a verification date, and a validity end date.',
      );
    }
  }
  return {
    registrationNumber: input.registrationNumber,
    registrationKind: input.registrationKind,
    verificationStatus: input.verificationStatus,
    verifiedByUserId: input.verifiedByUserId ?? null,
    verifiedAt: input.verifiedAt ?? null,
    validUntil: input.validUntil ?? null,
    evidenceReference: input.evidenceReference ?? null,
  };
}

/**
 * May this registration act for clients now? VERIFIED, with a
 * validity window that has not ended. Anything else — unverified,
 * expired, revoked, or past its valid-until — fails closed.
 * `now` is injectable for tests.
 */
export function isTpbRegistrationCurrent(
  registration: TpbRegistration,
  now: Date = new Date(),
): boolean {
  if (registration.verificationStatus !== 'VERIFIED') return false;
  if (!registration.validUntil) return false;
  return new Date(registration.validUntil).getTime() > now.getTime();
}

/** Throwing form for call sites that must refuse to proceed. */
export function assertTpbRegistrationCurrent(
  registration: TpbRegistration,
  now: Date = new Date(),
): void {
  if (!isTpbRegistrationCurrent(registration, now)) {
    throw new TpbVerificationError(
      `TPB registration ${registration.registrationNumber} is not current ` +
        `(${registration.verificationStatus}). Check the TPB register and re-verify before acting for clients.`,
    );
  }
}
