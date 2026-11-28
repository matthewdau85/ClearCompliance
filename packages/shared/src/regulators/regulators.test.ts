// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import { computeEventHash } from '../utils/hash.js';
import {
  assertTpbRegistrationCurrent,
  isPlausibleTpbNumber,
  recordTpbVerification,
  TpbVerificationError,
} from './tpbVerification.js';
import { checkLicenceGate, isLicenceBlocked, LicenceGateError, NO_LICENCES } from './licenceGates.js';
import {
  assertApp8Consent,
  findApp8ConsentForTransfer,
  isApp8ConsentLive,
  recordApp8Consent,
  withdrawApp8Consent,
} from './privacyConsent.js';
import {
  buildRegulatorTrailExport,
  verifyRegulatorChain,
  type RegulatorTrailEntry,
} from './auditTrail.js';

describe('tpbVerification', () => {
  it('records a verification with verifier, date and validity end', () => {
    const reg = recordTpbVerification({
      registrationNumber: '12345678',
      registrationKind: 'TAX_AGENT',
      verificationStatus: 'VERIFIED',
      verifiedByUserId: 'user-1',
      verifiedAt: '2026-11-01T00:00:00Z',
      validUntil: '2027-11-01T00:00:00Z',
      evidenceReference: 'tpt-register-printout-1',
    });
    expect(isPlausibleTpbNumber(reg.registrationNumber)).toBe(true);
    expect(reg.verificationStatus).toBe('VERIFIED');
  });

  it('a VERIFIED outcome without verifier/date/validity is refused', () => {
    expect(() =>
      recordTpbVerification({
        registrationNumber: '12345678',
        registrationKind: 'BAS_AGENT',
        verificationStatus: 'VERIFIED',
      }),
    ).toThrow(TpbVerificationError);
  });

  it('an implausible number is refused', () => {
    expect(isPlausibleTpbNumber('')).toBe(false);
    expect(isPlausibleTpbNumber('abc def!')).toBe(false);
  });

  it('current means VERIFIED and inside its validity window', () => {
    const now = new Date('2026-11-29T00:00:00Z');
    const current = recordTpbVerification({
      registrationNumber: '12345678',
      registrationKind: 'TAX_AGENT',
      verificationStatus: 'VERIFIED',
      verifiedByUserId: 'user-1',
      verifiedAt: '2026-11-01T00:00:00Z',
      validUntil: '2027-11-01T00:00:00Z',
    });
    expect(() => assertTpbRegistrationCurrent(current, now)).not.toThrow();
    const expired = { ...current, validUntil: '2026-11-01T00:00:00Z' };
    expect(() => assertTpbRegistrationCurrent(expired, now)).toThrow(TpbVerificationError);
    const unverified = { ...current, verificationStatus: 'UNVERIFIED' as const };
    expect(() => assertTpbRegistrationCurrent(unverified, now)).toThrow(TpbVerificationError);
  });
});

describe('licenceGates', () => {
  it('in simulation every licensed action runs as SIMULATED', () => {
    expect(checkLicenceGate('OUTBOUND_PAYMENT', true, NO_LICENCES)).toBe('SIMULATED');
    expect(checkLicenceGate('SBR_LODGMENT', true, NO_LICENCES)).toBe('SIMULATED');
    expect(isLicenceBlocked('OUTBOUND_PAYMENT', true, NO_LICENCES)).toBe(false);
  });

  it('outside simulation, money movement needs AFSL + AML program', () => {
    expect(() => checkLicenceGate('OUTBOUND_PAYMENT', false, NO_LICENCES)).toThrow(LicenceGateError);
    expect(
      checkLicenceGate('OUTBOUND_PAYMENT', false, { afslHeld: true, amlProgramInPlace: true, dspProductionOnboarded: false }),
    ).toBe('LIVE');
    expect(
      () => checkLicenceGate('OUTBOUND_PAYMENT', false, { afslHeld: true, amlProgramInPlace: false, dspProductionOnboarded: false }),
    ).toThrow(/AML\/CTF/);
  });

  it('outside simulation, SBR lodgement needs DSP production onboarding', () => {
    expect(() => checkLicenceGate('SBR_LODGMENT', false, NO_LICENCES)).toThrow(LicenceGateError);
    expect(
      checkLicenceGate('SBR_LODGMENT', false, { afslHeld: false, amlProgramInPlace: false, dspProductionOnboarded: true }),
    ).toBe('LIVE');
    expect(isLicenceBlocked('SBR_LODGMENT', false, NO_LICENCES)).toBe(true);
  });
});

describe('privacyConsent (APP 8)', () => {
  const informed = 'You consent to disclosure to Example Analytics (USA). APP 8 will not apply to that disclosure.';

  it('records consent and permits a matching transfer', () => {
    const consent = recordApp8Consent({
      id: 'c-1',
      individualId: 'person-1',
      dataKinds: ['trial feedback'],
      recipient: 'Example Analytics',
      recipientCountry: 'USA',
      informedText: informed,
    });
    expect(isApp8ConsentLive(consent)).toBe(true);
    expect(
      findApp8ConsentForTransfer([consent], {
        individualId: 'person-1',
        recipient: 'Example Analytics',
        recipientCountry: 'USA',
        dataKinds: ['trial feedback'],
      }),
    ).toBe(consent);
  });

  it('consent without informed text or without data kinds is refused', () => {
    expect(() =>
      recordApp8Consent({
        id: 'c-1', individualId: 'p', dataKinds: ['trial feedback'],
        recipient: 'X', recipientCountry: 'USA', informedText: '  ',
      }),
    ).toThrow(/informed text/);
    expect(() =>
      recordApp8Consent({
        id: 'c-1', individualId: 'p', dataKinds: [],
        recipient: 'X', recipientCountry: 'USA', informedText: informed,
      }),
    ).toThrow(/data kinds/);
  });

  it('withdrawal is immediate: the same transfer is then refused', () => {
    const consent = recordApp8Consent({
      id: 'c-1', individualId: 'person-1', dataKinds: ['trial feedback'],
      recipient: 'Example Analytics', recipientCountry: 'USA', informedText: informed,
    });
    const withdrawn = withdrawApp8Consent(consent);
    expect(isApp8ConsentLive(withdrawn)).toBe(false);
    expect(() =>
      assertApp8Consent([withdrawn], {
        individualId: 'person-1', recipient: 'Example Analytics',
        recipientCountry: 'USA', dataKinds: ['trial feedback'],
      }),
    ).toThrow(/No live APP 8 consent/);
  });

  it('a consent does not cover a different country, recipient, or data kind', () => {
    const consent = recordApp8Consent({
      id: 'c-1', individualId: 'person-1', dataKinds: ['trial feedback'],
      recipient: 'Example Analytics', recipientCountry: 'USA', informedText: informed,
    });
    expect(
      findApp8ConsentForTransfer([consent], {
        individualId: 'person-1', recipient: 'Example Analytics',
        recipientCountry: 'Canada', dataKinds: ['trial feedback'],
      }),
    ).toBeNull();
    expect(
      findApp8ConsentForTransfer([consent], {
        individualId: 'person-1', recipient: 'Example Analytics',
        recipientCountry: 'USA', dataKinds: ['BAS figures'],
      }),
    ).toBeNull();
  });
});

describe('auditTrail export', () => {
  function makeEntry(
    id: string,
    action: string,
    previousHash: string | null,
  ): RegulatorTrailEntry {
    const fields = {
      organisationId: 'org-1',
      entityType: 'BasReturn',
      entityId: 'bas-1',
      action,
      actorUserId: 'user-1',
      requestId: 'req-1',
      changes: null,
      metadata: null,
    };
    return {
      id,
      ...fields,
      previousHash,
      currentHash: computeEventHash(fields, previousHash),
      createdAt: '2026-11-29T00:00:00Z',
    };
  }

  it('verifies a well-formed chain and exports it as valid', () => {
    const first = makeEntry('e1', 'CREATE', null);
    const second = makeEntry('e2', 'UPDATE', first.currentHash);
    expect(verifyRegulatorChain([first, second]).valid).toBe(true);
    const exported = buildRegulatorTrailExport({
      organisationId: 'org-1',
      from: '2026-11-01',
      to: '2026-11-29',
      entries: [first, second],
      redactionsApplied: ['TFNs redacted (security/auditRedaction.ts)'],
      exclusions: ['Other organisations’ entries (tenant isolation)'],
    });
    expect(exported.chainValid).toBe(true);
    expect(exported.chainBrokenAtEntryId).toBeNull();
    expect(exported.redactionsApplied).toHaveLength(1);
  });

  it('names the entry where a tampered chain breaks', () => {
    const first = makeEntry('e1', 'CREATE', null);
    const second = makeEntry('e2', 'UPDATE', first.currentHash);
    const tampered = { ...second, action: 'DELETE' }; // hash no longer recomputes
    const result = verifyRegulatorChain([first, tampered]);
    expect(result.valid).toBe(false);
    expect(result.brokenAtEntryId).toBe('e2');
    const exported = buildRegulatorTrailExport({
      organisationId: 'org-1',
      from: '2026-11-01',
      to: '2026-11-29',
      entries: [first, tampered],
      redactionsApplied: [],
      exclusions: [],
    });
    expect(exported.chainValid).toBe(false);
    expect(exported.chainBrokenAtEntryId).toBe('e2');
  });
});
