// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Regulator audit-trail export — what a regulator is shown, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * TPB, ASIC, AUSTRAC and the OAIC each ask a different question, but
 * they all start from the same artefact: a complete, verifiable,
 * redacted trail of what happened, in order, with nothing missing.
 * The audit log already hash-chains its events
 * (apps/api-gateway/src/services/auditLogService.ts). This module
 * builds the EXPORT a regulator receives: the entries in order, the
 * chain verification result, a statement of what was redacted (and
 * why), and the scope of the export — so the regulator can see both
 * what is in the trail and what was deliberately left out.
 *
 * CHAIN VERIFICATION, EXACTLY
 * ---------------------------
 * Verification recomputes each entry’s hash exactly the way the
 * audit service wrote it: sha256(canonicalJson({ organisationId,
 * entityType, entityId, action, actorUserId, requestId, changes,
 * metadata, previousHash })). The entry therefore carries the hashed
 * fields (requestId, changes, metadata) as well as the display fields
 * (id, createdAt). A projection that drops a hashed field cannot
 * verify — that is intentional: a verifiable export must carry the
 * evidence, not a summary of it.
 *
 * This module does not decide what a regulator may see (that is a
 * legal decision per request) and it does not contact any regulator.
 * It assembles the export from entries the caller supplies, verifies
 * the chain, and refuses to export a broken chain without saying so.
 */
import { computeEventHash } from '../utils/hash.js';

export interface RegulatorTrailEntry {
  id: string;
  organisationId: string;
  entityType: string;
  entityId: string;
  action: string;
  actorUserId: string | null;
  requestId: string | null;
  /** Changes/metadata as stored (redacted by the caller before export). */
  changes: unknown;
  metadata: unknown;
  previousHash: string | null;
  currentHash: string;
  createdAt: string;
}

export interface RegulatorTrailExport {
  exportedAt: string;
  organisationId: string;
  /** Inclusive range of the export. */
  from: string;
  to: string;
  entries: RegulatorTrailEntry[];
  /** Chain verification over exactly these entries, in order. */
  chainValid: boolean;
  chainBrokenAtEntryId: string | null;
  /** What was redacted from the entries before export, and why. */
  redactionsApplied: string[];
  /** What this export deliberately does NOT contain. */
  exclusions: string[];
}

/**
 * Verify a hash chain over entries in order, recomputing each hash
 * exactly as AuditLogService wrote it. Each entry’s previousHash must
 * equal the prior entry’s currentHash (or the genesis value for the
 * first entry).
 */
export function verifyRegulatorChain(
  entries: RegulatorTrailEntry[],
  genesisPreviousHash: string | null = null,
): { valid: boolean; brokenAtEntryId: string | null } {
  let expectedPrevious = genesisPreviousHash;
  for (const entry of entries) {
    if (entry.previousHash !== expectedPrevious) {
      return { valid: false, brokenAtEntryId: entry.id };
    }
    const recomputed = computeEventHash(
      {
        organisationId: entry.organisationId,
        entityType: entry.entityType,
        entityId: entry.entityId,
        action: entry.action,
        actorUserId: entry.actorUserId,
        requestId: entry.requestId,
        changes: entry.changes,
        metadata: entry.metadata,
      },
      entry.previousHash,
    );
    if (recomputed !== entry.currentHash) {
      return { valid: false, brokenAtEntryId: entry.id };
    }
    expectedPrevious = entry.currentHash;
  }
  return { valid: true, brokenAtEntryId: null };
}

/**
 * Build the export. A broken chain does not silently export: the
 * export is still built (the regulator must see what exists) but
 * chainValid is false and the break is named. Redactions and
 * exclusions must be stated by the caller — an export that hides
 * something without saying so is not an export.
 */
export function buildRegulatorTrailExport(input: {
  organisationId: string;
  from: string;
  to: string;
  entries: RegulatorTrailEntry[];
  genesisPreviousHash?: string | null;
  redactionsApplied: string[];
  exclusions: string[];
  exportedAt?: string;
}): RegulatorTrailExport {
  const chain = verifyRegulatorChain(input.entries, input.genesisPreviousHash ?? null);
  return {
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    organisationId: input.organisationId,
    from: input.from,
    to: input.to,
    entries: input.entries,
    chainValid: chain.valid,
    chainBrokenAtEntryId: chain.brokenAtEntryId,
    redactionsApplied: [...input.redactionsApplied],
    exclusions: [...input.exclusions],
  };
}
