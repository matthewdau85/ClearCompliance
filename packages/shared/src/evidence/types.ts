// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Evidence Pack Types (Phase G)
 *
 * Defines the structure of evidence packs for compliance verification.
 */

export interface EvidenceManifest {
  version: '1.0';
  generatedAt: string; // ISO-8601 UTC
  organisationId: string;
  periodId: string;
  files: EvidenceFileEntry[];
  signature: EvidenceSignature;
}

export interface EvidenceFileEntry {
  path: string;
  sha256: string;
  sizeBytes: number;
}

export interface EvidenceSignature {
  algorithm: 'NONE' | 'ED25519' | 'RSA-SHA256';
  publicKey: string | null;
  signature: string;
}

export interface EvidencePeriod {
  id: string;
  organisationId: string;
  periodType: string;
  startDate: string;
  endDate: string;
  status: string;
  version: number;
  lockedAt: string | null;
  lockedByUserId: string | null;
}

export interface EvidenceLedgerEntry {
  id: string;
  accountId: string;
  entryType: string;
  amountCents: number;
  description: string | null;
  postedAt: string;
}

export interface EvidenceLedgerSnapshot {
  periodId: string;
  snapshotAt: string;
  rootHash: string;
  entries: EvidenceLedgerEntry[];
  balances: EvidenceAccountBalance[];
}

export interface EvidenceAccountBalance {
  accountId: string;
  accountCode: string;
  accountName: string;
  balanceCents: number;
}

export interface EvidenceAuditEntry {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actorUserId: string | null;
  previousHash: string | null;
  currentHash: string;
  createdAt: string;
}

export interface EvidenceAuditChain {
  organisationId: string;
  exportedAt: string;
  totalEvents: number;
  firstHash: string | null;
  lastHash: string | null;
  events: EvidenceAuditEntry[];
}

export interface EvidenceRunMetadata {
  generatorVersion: string;
  generatedAt: string;
  generatedBy: string | null;
  environment: string;
  checksumAlgorithm: 'SHA-256';
}

export interface VerificationResult {
  valid: boolean;
  packPath: string;
  verifiedAt: string;
  checks: VerificationCheck[];
  summary: {
    totalChecks: number;
    passedChecks: number;
    failedChecks: number;
    warnChecks: number;
  };
}

export interface VerificationCheck {
  name: string;
  status: 'PASS' | 'FAIL' | 'WARN' | 'SKIP';
  message: string;
  details?: Record<string, unknown>;
}
