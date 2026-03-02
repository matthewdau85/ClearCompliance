// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { sha256 } from '../utils/hash.js';
import { canonicalJson } from '../utils/canonicalJson.js';
import { generateSigningKeyPair, signData } from '../utils/signing.js';
import {
  verifyEvidencePack,
  formatVerificationSummary,
  type EvidencePackContents,
} from './verifier.js';
import type {
  EvidenceManifest,
  EvidencePeriod,
  EvidenceLedgerSnapshot,
  EvidenceAuditChain,
  EvidenceRunMetadata,
} from './types.js';

function createValidPack(): EvidencePackContents {
  const period: EvidencePeriod = {
    id: 'period_1',
    organisationId: 'org_1',
    periodType: 'QUARTERLY',
    startDate: '2026-01-01T00:00:00.000Z',
    endDate: '2026-03-31T23:59:59.999Z',
    status: 'LOCKED',
    version: 1,
    lockedAt: '2026-04-01T10:00:00.000Z',
    lockedByUserId: 'user_1',
  };

  const entries = [
    {
      id: 'entry_1',
      accountId: 'acc_1',
      entryType: 'FUNDING_ALLOCATED',
      amountCents: 100000,
      description: 'Initial funding',
      postedAt: '2026-01-15T09:00:00.000Z',
    },
  ];

  const balances = [
    {
      accountId: 'acc_1',
      accountCode: 'OPERATING-001',
      accountName: 'Main Operating',
      balanceCents: 100000,
    },
  ];

  // Compute rootHash
  const hashInput = {
    periodId: period.id,
    entries: entries.map((e) => ({
      id: e.id,
      accountId: e.accountId,
      entryType: e.entryType,
      amountCents: e.amountCents,
      description: e.description,
      postedAt: e.postedAt,
    })),
    balances: balances.map((b) => ({
      accountId: b.accountId,
      accountCode: b.accountCode,
      accountName: b.accountName,
      balanceCents: b.balanceCents,
    })),
  };
  const rootHash = sha256(canonicalJson(hashInput));

  const ledgerSnapshot: EvidenceLedgerSnapshot = {
    periodId: period.id,
    snapshotAt: '2026-04-01T10:00:00.000Z',
    rootHash,
    entries,
    balances,
  };

  const auditChain: EvidenceAuditChain = {
    organisationId: 'org_1',
    exportedAt: '2026-04-01T10:00:00.000Z',
    totalEvents: 0,
    firstHash: null,
    lastHash: null,
    events: [],
  };

  const runMetadata: EvidenceRunMetadata = {
    generatorVersion: '1.0.0',
    generatedAt: '2026-04-01T10:00:00.000Z',
    generatedBy: 'user_1',
    environment: 'test',
    checksumAlgorithm: 'SHA-256',
  };

  // Create raw file contents
  const periodJson = canonicalJson(period);
  const ledgerJson = canonicalJson(ledgerSnapshot);
  const auditJson = canonicalJson(auditChain);
  const runMetadataJson = canonicalJson(runMetadata);

  const manifest: EvidenceManifest = {
    version: '1.0',
    generatedAt: '2026-04-01T10:00:00.000Z',
    organisationId: 'org_1',
    periodId: 'period_1',
    files: [
      { path: 'period.json', sha256: sha256(periodJson), sizeBytes: periodJson.length },
      { path: 'ledger_snapshot.json', sha256: sha256(ledgerJson), sizeBytes: ledgerJson.length },
      { path: 'audit_chain.json', sha256: sha256(auditJson), sizeBytes: auditJson.length },
      {
        path: 'run_metadata.json',
        sha256: sha256(runMetadataJson),
        sizeBytes: runMetadataJson.length,
      },
    ],
    signature: {
      algorithm: 'NONE',
      publicKey: null,
      signature: '',
    },
  };

  const manifestJson = canonicalJson(manifest);

  const rawFiles = new Map<string, Buffer>();
  rawFiles.set('manifest.json', Buffer.from(manifestJson, 'utf-8'));
  rawFiles.set('period.json', Buffer.from(periodJson, 'utf-8'));
  rawFiles.set('ledger_snapshot.json', Buffer.from(ledgerJson, 'utf-8'));
  rawFiles.set('audit_chain.json', Buffer.from(auditJson, 'utf-8'));
  rawFiles.set('run_metadata.json', Buffer.from(runMetadataJson, 'utf-8'));

  return {
    manifest,
    period,
    ledgerSnapshot,
    auditChain,
    runMetadata,
    rawFiles,
  };
}

describe('Evidence Verifier', () => {
  describe('verifyEvidencePack', () => {
    it('should pass verification for valid pack', () => {
      const pack = createValidPack();
      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      expect(result.valid).toBe(true);
      expect(result.summary.failedChecks).toBe(0);
    });

    it('should fail if required files are missing', () => {
      const pack = createValidPack();
      pack.rawFiles.delete('period.json');

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      expect(result.valid).toBe(false);
      const check = result.checks.find((c) => c.name === 'required_files');
      expect(check?.status).toBe('FAIL');
      expect(check?.message).toContain('period.json');
    });

    it('should fail if manifest version is invalid', () => {
      const pack = createValidPack();
      pack.manifest.version = '2.0' as any;

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      expect(result.valid).toBe(false);
      const check = result.checks.find((c) => c.name === 'manifest_schema');
      expect(check?.status).toBe('FAIL');
    });

    it('should fail if file checksum does not match', () => {
      const pack = createValidPack();
      // Corrupt a file
      pack.rawFiles.set('period.json', Buffer.from('corrupted content', 'utf-8'));

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      expect(result.valid).toBe(false);
      const check = result.checks.find((c) => c.name === 'checksum_period.json');
      expect(check?.status).toBe('FAIL');
    });

    it('should fail if period is not locked', () => {
      const pack = createValidPack();
      pack.period.status = 'OPEN';

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      expect(result.valid).toBe(false);
      const check = result.checks.find((c) => c.name === 'period_locked');
      expect(check?.status).toBe('FAIL');
    });

    it('should fail if ledger rootHash does not match', () => {
      const pack = createValidPack();
      pack.ledgerSnapshot.rootHash = 'invalid_hash';

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      expect(result.valid).toBe(false);
      const check = result.checks.find((c) => c.name === 'ledger_root_hash');
      expect(check?.status).toBe('FAIL');
    });

    it('should WARN for empty audit chain (pack still valid)', () => {
      const pack = createValidPack();
      pack.auditChain.events = [];

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      const check = result.checks.find((c) => c.name === 'audit_chain');
      expect(check?.status).toBe('WARN');
      expect(check?.message).toContain('no events');
      // WARN should not block overall validity
      expect(result.valid).toBe(true);
      expect(result.summary.warnChecks).toBe(1);
    });

    it('should verify audit chain with events', () => {
      const pack = createValidPack();

      // Add valid audit events
      const event1Hash = sha256(canonicalJson({ test: 'event1' }));
      const event2Hash = sha256(canonicalJson({ test: 'event2', prev: event1Hash }));

      pack.auditChain.events = [
        {
          id: 'audit_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'CREATE',
          actorUserId: 'user_1',
          previousHash: null,
          currentHash: event1Hash,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'audit_2',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'UPDATE',
          actorUserId: 'user_1',
          previousHash: event1Hash,
          currentHash: event2Hash,
          createdAt: '2026-01-02T00:00:00.000Z',
        },
      ];
      pack.auditChain.totalEvents = 2;
      pack.auditChain.firstHash = null;
      pack.auditChain.lastHash = event2Hash;

      // Update raw file
      pack.rawFiles.set('audit_chain.json', Buffer.from(canonicalJson(pack.auditChain), 'utf-8'));
      // Update manifest checksum
      const auditJson = canonicalJson(pack.auditChain);
      const fileEntry = pack.manifest.files.find((f) => f.path === 'audit_chain.json');
      if (fileEntry) {
        fileEntry.sha256 = sha256(auditJson);
        fileEntry.sizeBytes = auditJson.length;
      }

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      const check = result.checks.find((c) => c.name === 'audit_chain');
      expect(check?.status).toBe('PASS');
    });

    it('should fail if audit chain is broken', () => {
      const pack = createValidPack();

      const event1Hash = sha256(canonicalJson({ test: 'event1' }));

      pack.auditChain.events = [
        {
          id: 'audit_1',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'CREATE',
          actorUserId: 'user_1',
          previousHash: null,
          currentHash: event1Hash,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'audit_2',
          entityType: 'Account',
          entityId: 'acc_1',
          action: 'UPDATE',
          actorUserId: 'user_1',
          previousHash: 'wrong_hash', // Should be event1Hash
          currentHash: 'some_hash',
          createdAt: '2026-01-02T00:00:00.000Z',
        },
      ];
      pack.auditChain.totalEvents = 2;
      pack.auditChain.lastHash = 'some_hash';

      // Update raw file (even though chain is broken)
      pack.rawFiles.set('audit_chain.json', Buffer.from(canonicalJson(pack.auditChain), 'utf-8'));
      const auditJson = canonicalJson(pack.auditChain);
      const fileEntry = pack.manifest.files.find((f) => f.path === 'audit_chain.json');
      if (fileEntry) {
        fileEntry.sha256 = sha256(auditJson);
      }

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      const check = result.checks.find((c) => c.name === 'audit_chain');
      expect(check?.status).toBe('FAIL');
      expect(check?.message).toContain('broken');
    });
  });

  describe('signature verification', () => {
    it('should SKIP for unsigned pack (NONE)', () => {
      const pack = createValidPack();
      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      const check = result.checks.find((c) => c.name === 'signature');
      expect(check?.status).toBe('SKIP');
      expect(check?.message).toContain('unsigned');
    });

    it('should PASS for correctly signed pack', () => {
      const pack = createValidPack();
      const { privateKey } = generateSigningKeyPair();

      // Sign the manifest (excluding signature field)
      const { signature: _sig, ...manifestBase } = pack.manifest;
      const dataToSign = sha256(canonicalJson(manifestBase));
      pack.manifest.signature = signData(dataToSign, privateKey);

      // Re-serialize manifest in rawFiles
      pack.rawFiles.set('manifest.json', Buffer.from(canonicalJson(pack.manifest), 'utf-8'));

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      const check = result.checks.find((c) => c.name === 'signature');
      expect(check?.status).toBe('PASS');
      expect(check?.message).toContain('ED25519');
    });

    it('should FAIL for tampered signed pack', () => {
      const pack = createValidPack();
      const { privateKey } = generateSigningKeyPair();

      // Sign the manifest
      const { signature: _sig, ...manifestBase } = pack.manifest;
      const dataToSign = sha256(canonicalJson(manifestBase));
      pack.manifest.signature = signData(dataToSign, privateKey);

      // Tamper with the manifest after signing
      pack.manifest.periodId = 'tampered_period';

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      const check = result.checks.find((c) => c.name === 'signature');
      expect(check?.status).toBe('FAIL');
    });

    it('should FAIL for unsupported algorithm', () => {
      const pack = createValidPack();
      pack.manifest.signature = {
        algorithm: 'RSA-SHA256',
        publicKey: 'abc',
        signature: 'def',
      };

      const result = verifyEvidencePack(pack, '/test/evidence.zip');

      const check = result.checks.find((c) => c.name === 'signature');
      expect(check?.status).toBe('FAIL');
      expect(check?.message).toContain('Unsupported');
    });
  });

  describe('formatVerificationSummary', () => {
    it('should format valid result', () => {
      const pack = createValidPack();
      const result = verifyEvidencePack(pack, '/test/evidence.zip');
      const summary = formatVerificationSummary(result);

      expect(summary).toContain('EVIDENCE PACK VERIFICATION REPORT');
      expect(summary).toContain('/test/evidence.zip');
      expect(summary).toContain('RESULT: VALID');
    });

    it('should format invalid result', () => {
      const pack = createValidPack();
      pack.period.status = 'OPEN';
      const result = verifyEvidencePack(pack, '/test/evidence.zip');
      const summary = formatVerificationSummary(result);

      expect(summary).toContain('RESULT: INVALID');
      expect(summary).toContain('[FAIL]');
    });
  });
});
