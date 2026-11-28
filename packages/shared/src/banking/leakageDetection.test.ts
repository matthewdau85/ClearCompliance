// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  BANK_PROOF_TARGET_ACCOUNTS,
  detectLeakage,
  zeroLeakageReport,
  type BankMovementRecord,
  type PostedFundingRecord,
} from './leakageDetection.js';
import { evaluateLeakageAlerts, leakageFindingKey } from './leakageAlerts.js';

function funding(overrides: Partial<PostedFundingRecord> = {}): PostedFundingRecord {
  return {
    ledgerEntryId: 'le-1',
    organisationId: 'org-1',
    linkedBankAccountId: 'lba-1',
    amountCents: 100000,
    evidenceReference: 'STATEMENT:stmt-1',
    accountVerificationStatus: 'VERIFIED',
    accountStatus: 'ACTIVE',
    ...overrides,
  };
}

function movement(overrides: Partial<BankMovementRecord> = {}): BankMovementRecord {
  return {
    transactionId: 'tx-1',
    linkedBankAccountId: 'lba-1',
    amountCents: 100000,
    accountLast4: '1234',
    evidenceReference: 'STATEMENT:stmt-1',
    ...overrides,
  };
}

const last4 = { 'lba-1': '1234' };

describe('detectLeakage', () => {
  it('a clean funding with matching bank movement has no findings', () => {
    expect(detectLeakage({ fundings: [funding()], movements: [movement()], accountLast4ById: last4 })).toEqual([]);
  });

  it('funding without evidence is a CRITICAL finding', () => {
    const findings = detectLeakage({
      fundings: [funding({ evidenceReference: null })],
      movements: [],
      accountLast4ById: last4,
    });
    expect(findings.map((f) => f.code)).toEqual(['FUNDING_WITHOUT_EVIDENCE']);
    expect(findings[0]!.severity).toBe('CRITICAL');
  });

  it('amount mismatch between funding and bank movement is flagged', () => {
    const findings = detectLeakage({
      fundings: [funding()],
      movements: [movement({ amountCents: 99999 })],
      accountLast4ById: last4,
    });
    expect(findings.map((f) => f.code)).toContain('EVIDENCE_AMOUNT_MISMATCH');
  });

  it('the same evidence funding two entries is flagged', () => {
    const findings = detectLeakage({
      fundings: [funding(), funding({ ledgerEntryId: 'le-2' })],
      movements: [movement()],
      accountLast4ById: last4,
    });
    expect(findings.filter((f) => f.code === 'EVIDENCE_REUSED')).toHaveLength(2);
  });

  it('funding from an unverified or suspended account is flagged', () => {
    const findings = detectLeakage({
      fundings: [funding({ accountVerificationStatus: 'PENDING' })],
      movements: [movement()],
      accountLast4ById: last4,
    });
    expect(findings.map((f) => f.code)).toContain('UNVERIFIED_ACCOUNT_FUNDING');
  });

  it('a bank movement on a different account than the linked account is flagged', () => {
    const findings = detectLeakage({
      fundings: [funding()],
      movements: [movement({ accountLast4: '9999' })],
      accountLast4ById: last4,
    });
    expect(findings.map((f) => f.code)).toContain('CROSS_ACCOUNT_MOVEMENT');
  });

  it('a bank movement with no funding is an unrecorded-movement finding', () => {
    const findings = detectLeakage({
      fundings: [],
      movements: [movement({ evidenceReference: 'STATEMENT:stmt-9' })],
      accountLast4ById: last4,
    });
    expect(findings.map((f) => f.code)).toEqual(['UNRECORDED_BANK_MOVEMENT']);
    expect(findings[0]!.severity).toBe('HIGH');
  });
});

describe('zeroLeakageReport', () => {
  it('the bank target is 100 funded accounts', () => {
    expect(BANK_PROOF_TARGET_ACCOUNTS).toBe(100);
  });

  it('zero findings over zero accounts is NOT zero leakage', () => {
    const report = zeroLeakageReport({ fundedAccounts: 0, findings: [] });
    expect(report.zeroLeakage).toBe(false);
    expect(report.state).toMatch(/not demonstrated/);
  });

  it('zero findings over some accounts is progress, not proof', () => {
    const report = zeroLeakageReport({ fundedAccounts: 12, findings: [] });
    expect(report.zeroLeakage).toBe(true);
    expect(report.state).toMatch(/Proof incomplete/);
  });

  it('any finding means not zero leakage', () => {
    const findings = detectLeakage({
      fundings: [funding({ evidenceReference: null })],
      movements: [],
      accountLast4ById: last4,
    });
    const report = zeroLeakageReport({ fundedAccounts: 100, findings });
    expect(report.zeroLeakage).toBe(false);
  });

  it('100 funded accounts with zero findings meets the proof', () => {
    const report = zeroLeakageReport({ fundedAccounts: 100, findings: [] });
    expect(report.zeroLeakage).toBe(true);
    expect(report.state).toMatch(/bank proof met/);
  });
});

describe('leakageAlerts', () => {
  it('raises one CRITICAL alert per finding and deduplicates on re-run', () => {
    const findings = detectLeakage({
      fundings: [funding({ evidenceReference: null })],
      movements: [],
      accountLast4ById: last4,
    });
    const seen = new Set<string>();
    const first = evaluateLeakageAlerts(findings, seen);
    expect(first).toHaveLength(1);
    expect(first[0]!.severity).toBe('CRITICAL');
    expect(first[0]!.title).toMatch(/FUNDING_WITHOUT_EVIDENCE/);
    // Second run over the same data raises nothing new.
    expect(evaluateLeakageAlerts(findings, seen)).toEqual([]);
    expect(leakageFindingKey(findings[0]!)).toBe(
      'FUNDING_WITHOUT_EVIDENCE|le-1|-',
    );
  });
});
