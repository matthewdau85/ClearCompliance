// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { sha256, canonicalJson } from '@clearcompliance/shared';
import type {
  EvidenceManifest,
  EvidencePeriod,
  EvidenceLedgerSnapshot,
  EvidenceAuditChain,
  EvidenceRunMetadata,
} from '@clearcompliance/shared';

/**
 * Tests for POST /evidence/verify endpoint logic.
 *
 * Since the route uses verifyEvidencePack from @clearcompliance/shared,
 * we test the integration: building pack contents from API-shaped input
 * and verifying that canonicalJson serialization produces correct checksums.
 */

// Helper: Build a valid evidence pack matching how the generate endpoint produces them
function buildValidEvidencePack() {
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

  const ledgerSnapshot: EvidenceLedgerSnapshot = {
    periodId: 'period_1',
    snapshotAt: '2026-04-01T10:00:00.000Z',
    rootHash: '', // Will be computed
    entries: [
      {
        id: 'entry_1',
        accountId: 'acc_1',
        entryType: 'FUNDING_ALLOCATED',
        amountCents: 100000,
        description: 'Initial funding',
        postedAt: '2026-01-15T09:00:00.000Z',
      },
    ],
    balances: [
      {
        accountId: 'acc_1',
        accountCode: 'BAS-PAYGW',
        accountName: 'PAYGW Holding',
        balanceCents: 100000,
      },
    ],
  };

  // Compute rootHash the same way verifier.ts does
  const entriesForHash = ledgerSnapshot.entries.map((e) => ({
    id: e.id,
    accountId: e.accountId,
    entryType: e.entryType,
    amountCents: e.amountCents,
    description: e.description,
    postedAt: e.postedAt,
  }));
  const balancesForHash = ledgerSnapshot.balances.map((b) => ({
    accountId: b.accountId,
    accountCode: b.accountCode,
    accountName: b.accountName,
    balanceCents: b.balanceCents,
  }));
  ledgerSnapshot.rootHash = sha256(
    canonicalJson({
      periodId: ledgerSnapshot.periodId,
      entries: entriesForHash,
      balances: balancesForHash,
    }),
  );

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

  // Build files object (as the API returns them)
  const files: Record<string, unknown> = {
    'period.json': period,
    'ledger_snapshot.json': ledgerSnapshot,
    'audit_chain.json': auditChain,
    'run_metadata.json': runMetadata,
  };

  // Build manifest with checksums computed using canonicalJson (matching how packs are generated)
  const fileEntries = Object.entries(files).map(([path, content]) => {
    const serialized = canonicalJson(content);
    return {
      path,
      sha256: sha256(serialized),
      sizeBytes: Buffer.byteLength(serialized, 'utf-8'),
    };
  });

  const manifest: EvidenceManifest = {
    version: '1.0',
    generatedAt: '2026-04-01T10:00:00.000Z',
    organisationId: 'org_1',
    periodId: 'period_1',
    files: fileEntries,
    signature: {
      algorithm: 'NONE',
      publicKey: null,
      signature: 'unsigned',
    },
  };

  // Add manifest itself to file entries for manifest checksum verification
  const manifestSerialized = canonicalJson(manifest);
  // Note: manifest.json is added to rawFiles but not to manifest.files
  // (it's the manifest itself)

  return { manifest, files };
}

describe('Evidence verification pack building', () => {
  it('should produce valid checksums using canonicalJson', () => {
    const { manifest, files } = buildValidEvidencePack();

    // Verify each file in the manifest has a matching checksum
    for (const fileEntry of manifest.files) {
      const content = files[fileEntry.path];
      expect(content).toBeDefined();
      const computed = sha256(canonicalJson(content));
      expect(computed).toBe(fileEntry.sha256);
    }
  });

  it('should detect tampered data', () => {
    const { manifest, files } = buildValidEvidencePack();

    // Tamper with a value
    (files['period.json'] as any).status = 'OPEN';

    // Checksums should no longer match
    const periodEntry = manifest.files.find((f) => f.path === 'period.json')!;
    const computed = sha256(canonicalJson(files['period.json']));
    expect(computed).not.toBe(periodEntry.sha256);
  });
});

describe('Evidence pack verification integration', () => {
  it('should verify a valid evidence pack', async () => {
    const { verifyEvidencePack, canonicalJson: cj } = await import('@clearcompliance/shared');
    const { manifest, files } = buildValidEvidencePack();

    // Build rawFiles map the same way the API endpoint does
    const rawFiles = new Map<string, Buffer>();
    rawFiles.set('manifest.json', Buffer.from(canonicalJson(manifest), 'utf-8'));
    for (const [path, content] of Object.entries(files)) {
      rawFiles.set(path, Buffer.from(canonicalJson(content), 'utf-8'));
    }

    const contents = {
      manifest,
      period: files['period.json'] as EvidencePeriod,
      ledgerSnapshot: files['ledger_snapshot.json'] as EvidenceLedgerSnapshot,
      auditChain: files['audit_chain.json'] as EvidenceAuditChain,
      runMetadata: files['run_metadata.json'] as EvidenceRunMetadata,
      rawFiles,
    };

    const result = verifyEvidencePack(contents, 'test-verify');
    expect(result.valid).toBe(true);
    expect(result.summary.failedChecks).toBe(0);
    expect(result.summary.passedChecks).toBeGreaterThan(0);
  });

  it('should detect invalid period status', async () => {
    const { verifyEvidencePack } = await import('@clearcompliance/shared');
    const { manifest, files } = buildValidEvidencePack();

    // Tamper with period status
    (files['period.json'] as any).status = 'OPEN';

    const rawFiles = new Map<string, Buffer>();
    rawFiles.set('manifest.json', Buffer.from(canonicalJson(manifest), 'utf-8'));
    for (const [path, content] of Object.entries(files)) {
      rawFiles.set(path, Buffer.from(canonicalJson(content), 'utf-8'));
    }

    const contents = {
      manifest,
      period: files['period.json'] as EvidencePeriod,
      ledgerSnapshot: files['ledger_snapshot.json'] as EvidenceLedgerSnapshot,
      auditChain: files['audit_chain.json'] as EvidenceAuditChain,
      runMetadata: files['run_metadata.json'] as EvidenceRunMetadata,
      rawFiles,
    };

    const result = verifyEvidencePack(contents, 'test-verify');
    expect(result.valid).toBe(false);

    // Should fail on both checksum mismatch (period.json was tampered) and period_locked check
    const failedChecks = result.checks.filter((c) => c.status === 'FAIL');
    expect(failedChecks.length).toBeGreaterThan(0);

    const periodCheck = result.checks.find((c) => c.name === 'period_locked');
    expect(periodCheck?.status).toBe('FAIL');
  });

  it('should detect missing required files', async () => {
    const { verifyEvidencePack } = await import('@clearcompliance/shared');
    const { manifest, files } = buildValidEvidencePack();

    // Build rawFiles but omit audit_chain.json
    const rawFiles = new Map<string, Buffer>();
    rawFiles.set('manifest.json', Buffer.from(canonicalJson(manifest), 'utf-8'));
    for (const [path, content] of Object.entries(files)) {
      if (path !== 'audit_chain.json') {
        rawFiles.set(path, Buffer.from(canonicalJson(content), 'utf-8'));
      }
    }

    const contents = {
      manifest,
      period: files['period.json'] as EvidencePeriod,
      ledgerSnapshot: files['ledger_snapshot.json'] as EvidenceLedgerSnapshot,
      auditChain: files['audit_chain.json'] as EvidenceAuditChain,
      runMetadata: files['run_metadata.json'] as EvidenceRunMetadata,
      rawFiles,
    };

    const result = verifyEvidencePack(contents, 'test-verify');
    expect(result.valid).toBe(false);

    const requiredFilesCheck = result.checks.find((c) => c.name === 'required_files');
    expect(requiredFilesCheck?.status).toBe('FAIL');
  });
});
