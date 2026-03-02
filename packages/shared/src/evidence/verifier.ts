// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Evidence Pack Verifier (Phase G)
 *
 * Verifies the integrity of evidence packs:
 * - Required files present
 * - File checksums match manifest
 * - Audit chain valid
 * - rootHash matches computed value
 */

import { sha256 } from '../utils/hash.js';
import { canonicalJson } from '../utils/canonicalJson.js';
import { verifySignature } from '../utils/signing.js';
import type {
  EvidenceManifest,
  EvidenceLedgerSnapshot,
  EvidenceAuditChain,
  EvidenceRunMetadata,
  EvidencePeriod,
  VerificationResult,
  VerificationCheck,
} from './types.js';

export interface EvidencePackContents {
  manifest: EvidenceManifest;
  period: EvidencePeriod;
  ledgerSnapshot: EvidenceLedgerSnapshot;
  auditChain: EvidenceAuditChain;
  runMetadata: EvidenceRunMetadata;
  rawFiles: Map<string, Buffer>;
}

const REQUIRED_FILES = [
  'manifest.json',
  'period.json',
  'ledger_snapshot.json',
  'audit_chain.json',
  'run_metadata.json',
];

/**
 * Verify an evidence pack's integrity
 */
export function verifyEvidencePack(
  contents: EvidencePackContents,
  packPath: string,
): VerificationResult {
  const checks: VerificationCheck[] = [];
  const verifiedAt = new Date().toISOString();

  // Check 1: Required files present
  checks.push(checkRequiredFiles(contents.rawFiles));

  // Check 2: Manifest schema valid
  checks.push(checkManifestSchema(contents.manifest));

  // Check 3: File checksums match manifest
  checks.push(...checkFileChecksums(contents.manifest, contents.rawFiles));

  // Check 4: Period is locked
  checks.push(checkPeriodLocked(contents.period));

  // Check 5: Ledger snapshot rootHash valid
  checks.push(checkLedgerRootHash(contents.ledgerSnapshot));

  // Check 6: Audit chain valid
  checks.push(checkAuditChain(contents.auditChain));

  // Check 7: Signature valid
  checks.push(checkSignature(contents.manifest));

  // Calculate summary — WARN does not block validity
  const passedChecks = checks.filter((c) => c.status === 'PASS').length;
  const failedChecks = checks.filter((c) => c.status === 'FAIL').length;
  const warnChecks = checks.filter((c) => c.status === 'WARN').length;

  return {
    valid: failedChecks === 0,
    packPath,
    verifiedAt,
    checks,
    summary: {
      totalChecks: checks.length,
      passedChecks,
      failedChecks,
      warnChecks,
    },
  };
}

function checkRequiredFiles(rawFiles: Map<string, Buffer>): VerificationCheck {
  const missing: string[] = [];

  for (const file of REQUIRED_FILES) {
    if (!rawFiles.has(file)) {
      missing.push(file);
    }
  }

  if (missing.length > 0) {
    return {
      name: 'required_files',
      status: 'FAIL',
      message: `Missing required files: ${missing.join(', ')}`,
      details: { missing },
    };
  }

  return {
    name: 'required_files',
    status: 'PASS',
    message: `All ${REQUIRED_FILES.length} required files present`,
  };
}

function checkManifestSchema(manifest: EvidenceManifest): VerificationCheck {
  const errors: string[] = [];

  if (manifest.version !== '1.0') {
    errors.push(`Invalid version: ${manifest.version}`);
  }

  if (!manifest.generatedAt) {
    errors.push('Missing generatedAt');
  }

  if (!manifest.organisationId) {
    errors.push('Missing organisationId');
  }

  if (!manifest.periodId) {
    errors.push('Missing periodId');
  }

  if (!Array.isArray(manifest.files)) {
    errors.push('Missing or invalid files array');
  }

  if (!manifest.signature) {
    errors.push('Missing signature');
  }

  if (errors.length > 0) {
    return {
      name: 'manifest_schema',
      status: 'FAIL',
      message: `Manifest schema invalid: ${errors.join('; ')}`,
      details: { errors },
    };
  }

  return {
    name: 'manifest_schema',
    status: 'PASS',
    message: 'Manifest schema valid',
  };
}

function checkFileChecksums(
  manifest: EvidenceManifest,
  rawFiles: Map<string, Buffer>,
): VerificationCheck[] {
  const checks: VerificationCheck[] = [];

  for (const fileEntry of manifest.files) {
    const content = rawFiles.get(fileEntry.path);

    if (!content) {
      checks.push({
        name: `checksum_${fileEntry.path}`,
        status: 'FAIL',
        message: `File not found: ${fileEntry.path}`,
      });
      continue;
    }

    const computedHash = sha256(content.toString('utf-8'));

    if (computedHash !== fileEntry.sha256) {
      checks.push({
        name: `checksum_${fileEntry.path}`,
        status: 'FAIL',
        message: `Checksum mismatch for ${fileEntry.path}`,
        details: {
          expected: fileEntry.sha256,
          computed: computedHash,
        },
      });
    } else {
      checks.push({
        name: `checksum_${fileEntry.path}`,
        status: 'PASS',
        message: `Checksum valid for ${fileEntry.path}`,
      });
    }
  }

  return checks;
}

function checkPeriodLocked(period: EvidencePeriod): VerificationCheck {
  if (period.status !== 'LOCKED') {
    return {
      name: 'period_locked',
      status: 'FAIL',
      message: `Period is not locked (status: ${period.status})`,
    };
  }

  if (!period.lockedAt) {
    return {
      name: 'period_locked',
      status: 'FAIL',
      message: 'Period marked as LOCKED but lockedAt is null',
    };
  }

  return {
    name: 'period_locked',
    status: 'PASS',
    message: `Period locked at ${period.lockedAt}`,
  };
}

function checkLedgerRootHash(snapshot: EvidenceLedgerSnapshot): VerificationCheck {
  // Compute root hash from entries
  const entriesForHash = snapshot.entries.map((e) => ({
    id: e.id,
    accountId: e.accountId,
    entryType: e.entryType,
    amountCents: e.amountCents,
    description: e.description,
    postedAt: e.postedAt,
  }));

  const balancesForHash = snapshot.balances.map((b) => ({
    accountId: b.accountId,
    accountCode: b.accountCode,
    accountName: b.accountName,
    balanceCents: b.balanceCents,
  }));

  const hashInput = {
    periodId: snapshot.periodId,
    entries: entriesForHash,
    balances: balancesForHash,
  };

  const computedHash = sha256(canonicalJson(hashInput));

  if (computedHash !== snapshot.rootHash) {
    return {
      name: 'ledger_root_hash',
      status: 'FAIL',
      message: 'Ledger rootHash does not match computed value',
      details: {
        expected: snapshot.rootHash,
        computed: computedHash,
      },
    };
  }

  return {
    name: 'ledger_root_hash',
    status: 'PASS',
    message: 'Ledger rootHash verified',
  };
}

function checkAuditChain(auditChain: EvidenceAuditChain): VerificationCheck {
  if (auditChain.events.length === 0) {
    return {
      name: 'audit_chain',
      status: 'WARN',
      message: 'Audit chain contains no events — evidence pack may be incomplete',
    };
  }

  let expectedPrevHash: string | null = null;
  const events = auditChain.events;

  for (let i = 0; i < events.length; i++) {
    const event = events[i]!;

    // Check chain link
    if (event.previousHash !== expectedPrevHash) {
      return {
        name: 'audit_chain',
        status: 'FAIL',
        message: `Audit chain broken at event ${i} (${event.id})`,
        details: {
          eventId: event.id,
          expectedPrevHash: expectedPrevHash ?? '(null)',
          actualPrevHash: event.previousHash ?? '(null)',
        },
      };
    }

    expectedPrevHash = event.currentHash;
  }

  // Verify first and last hashes match metadata
  const firstEvent = events[0]!;
  const lastEvent = events[events.length - 1]!;

  if (auditChain.firstHash !== null && firstEvent.previousHash !== null) {
    // First event should have null previousHash
    return {
      name: 'audit_chain',
      status: 'FAIL',
      message: 'First event should have null previousHash',
    };
  }

  if (auditChain.lastHash !== lastEvent.currentHash) {
    return {
      name: 'audit_chain',
      status: 'FAIL',
      message: 'lastHash does not match final event currentHash',
      details: {
        expected: auditChain.lastHash,
        actual: lastEvent.currentHash,
      },
    };
  }

  return {
    name: 'audit_chain',
    status: 'PASS',
    message: `Audit chain valid (${auditChain.events.length} events)`,
  };
}

function checkSignature(manifest: EvidenceManifest): VerificationCheck {
  if (manifest.signature.algorithm === 'NONE') {
    return {
      name: 'signature',
      status: 'SKIP',
      message: 'Pack is unsigned (algorithm: NONE)',
    };
  }

  if (manifest.signature.algorithm !== 'ED25519') {
    return {
      name: 'signature',
      status: 'FAIL',
      message: `Unsupported signature algorithm: ${manifest.signature.algorithm}`,
    };
  }

  // Reconstruct the data that was signed: manifest without the signature field
  const { signature: _sig, ...manifestWithoutSignature } = manifest;
  const dataToSign = sha256(canonicalJson(manifestWithoutSignature));

  const result = verifySignature(dataToSign, manifest.signature);

  if (!result.valid) {
    return {
      name: 'signature',
      status: 'FAIL',
      message: `ED25519 signature verification failed: ${result.reason}`,
    };
  }

  return {
    name: 'signature',
    status: 'PASS',
    message: 'ED25519 signature verified',
  };
}

/**
 * Format verification result as human-readable summary
 */
export function formatVerificationSummary(result: VerificationResult): string {
  const lines: string[] = [];

  lines.push('═'.repeat(60));
  lines.push(`EVIDENCE PACK VERIFICATION REPORT`);
  lines.push('═'.repeat(60));
  lines.push('');
  lines.push(`Pack: ${result.packPath}`);
  lines.push(`Verified: ${result.verifiedAt}`);
  lines.push('');
  lines.push('─'.repeat(60));
  lines.push('CHECKS');
  lines.push('─'.repeat(60));

  for (const check of result.checks) {
    const icons: Record<string, string> = {
      PASS: '[PASS]',
      FAIL: '[FAIL]',
      WARN: '[WARN]',
      SKIP: '[SKIP]',
    };
    const icon = icons[check.status] ?? '[????]';
    lines.push(`${icon} ${check.name}: ${check.message}`);
  }

  lines.push('');
  lines.push('─'.repeat(60));
  lines.push('SUMMARY');
  lines.push('─'.repeat(60));
  lines.push(`Total: ${result.summary.totalChecks}`);
  lines.push(`Passed: ${result.summary.passedChecks}`);
  lines.push(`Failed: ${result.summary.failedChecks}`);
  if (result.summary.warnChecks > 0) {
    lines.push(`Warnings: ${result.summary.warnChecks}`);
  }
  lines.push('');
  lines.push('═'.repeat(60));
  lines.push(result.valid ? 'RESULT: VALID' : 'RESULT: INVALID');
  lines.push('═'.repeat(60));

  return lines.join('\n');
}
