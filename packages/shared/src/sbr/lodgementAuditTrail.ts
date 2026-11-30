// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Lodgement audit trail — every lodgement attempt, hash-chained.
 *
 * WHY THIS EXISTS
 * ---------------
 * When the ATO (or an auditor) asks "what did you lodge, when, and
 * what exactly did you send?", the answer must be a trail, not a
 * memory. SbrSubmissionService already records submissions and
 * receipts; this module is the append-only trail over lodgement
 * ATTEMPTS — including refused and simulated ones — so the record
 * shows the attempts that did not happen as well as the ones that
 * did. A simulated lodgement is recorded as simulated (receipts are
 * prefixed SIMULATED-SBR by the service); a refused live attempt is
 * recorded as refused, with the reason. Nothing in the trail can be
 * edited or deleted: each entry chains to the previous entry’s hash,
 * and verification recomputes the chain.
 */
import { sha256CanonicalJson } from '../utils/hash.js';

export type LodgementTrailAction = 'SIMULATED' | 'SUBMITTED' | 'REFUSED' | 'ACCEPTED' | 'REJECTED';

export interface LodgementTrailEntry {
  sequence: number;
  submissionId: string;
  /** SHA-256 of the canonical payload that was (or would have been) sent. */
  payloadHash: string;
  action: LodgementTrailAction;
  actorUserId: string | null;
  /** Why a REFUSED entry was refused (licence/DSP reason). */
  reason: string | null;
  at: string;
  previousHash: string | null;
  hash: string;
}

export class LodgementTrailError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LodgementTrailError';
  }
}

function entryHash(entry: Omit<LodgementTrailEntry, 'hash'>): string {
  return sha256CanonicalJson(entry);
}

/**
 * Append an entry to the trail. The caller supplies the existing
 * trail (in order); the new entry chains to its last hash. Sequence
 * numbers must be contiguous from 1 — a gap is refused, because a
 * gap is a missing attempt.
 */
export function appendLodgementTrailEntry(
  trail: LodgementTrailEntry[],
  input: {
    submissionId: string;
    payloadHash: string;
    action: LodgementTrailAction;
    actorUserId?: string | null;
    reason?: string | null;
    at?: string;
  },
): LodgementTrailEntry[] {
  const expectedSequence = trail.length + 1;
  const entry: Omit<LodgementTrailEntry, 'hash'> = {
    sequence: expectedSequence,
    submissionId: input.submissionId,
    payloadHash: input.payloadHash,
    action: input.action,
    actorUserId: input.actorUserId ?? null,
    reason: input.reason ?? null,
    at: input.at ?? new Date().toISOString(),
    previousHash: trail.length > 0 ? trail[trail.length - 1]!.hash : null,
  };
  if (entry.action === 'REFUSED' && !entry.reason) {
    throw new LodgementTrailError('A REFUSED trail entry must state the reason it was refused.');
  }
  if (entry.action === 'SIMULATED' && !input.submissionId.startsWith('SIMULATED-SBR') && !input.submissionId.startsWith('SIM-')) {
    throw new LodgementTrailError(
      'A SIMULATED trail entry must carry a simulated submission id (SIMULATED-SBR… / SIM-…).',
    );
  }
  return [...trail, { ...entry, hash: entryHash(entry) }];
}

/** Verify the whole trail: contiguous sequences, correct chaining, correct hashes. */
export function verifyLodgementTrail(trail: LodgementTrailEntry[]): {
  valid: boolean;
  brokenAtSequence: number | null;
  reason: string | null;
} {
  let expectedPrevious: string | null = null;
  for (let i = 0; i < trail.length; i += 1) {
    const entry = trail[i]!;
    if (entry.sequence !== i + 1) {
      return { valid: false, brokenAtSequence: entry.sequence, reason: 'Sequence numbers are not contiguous from 1.' };
    }
    if (entry.previousHash !== expectedPrevious) {
      return { valid: false, brokenAtSequence: entry.sequence, reason: 'previousHash does not match the prior entry’s hash.' };
    }
    const { hash, ...rest } = entry;
    if (entryHash(rest) !== hash) {
      return { valid: false, brokenAtSequence: entry.sequence, reason: 'Entry hash does not recompute.' };
    }
    expectedPrevious = hash;
  }
  return { valid: true, brokenAtSequence: null, reason: null };
}
