// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trial client approval — the client’s say-so, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * In the trial the BAS agent prepares and the CLIENT approves: the
 * agent who prepared a return must never be able to approve their own
 * work, and a trial approval must never be mistaken for permission to
 * lodge. The framework (§8) is explicit — nothing prepared in the
 * trial will be lodged — so this module records approvals with scope
 * TRIAL_REVIEW_ONLY and refuses to answer "may this be lodged" with
 * anything but no.
 *
 * Relation to PR #128 (draft, unmerged): that PR adds the production
 * DRAFT → PENDING_APPROVAL → APPROVED → LODGED workflow to BasReturn.
 * This module deliberately does NOT depend on those statuses — it
 * branches from main, where BasReturnStatus is still only
 * DRAFT / LODGED / PAID / REJECTED — so it records approvals as a
 * standalone, trial-scoped record. When #128 lands, the two should be
 * reconciled; until then this record is the trial’s approval evidence.
 */

export type TrialApprovalScope = 'TRIAL_REVIEW_ONLY';

export interface TrialClientApproval {
  id: string;
  basReturnId: string;
  /** The agent who prepared the return. */
  preparedByAgentId: string;
  /** The client who reviewed it. Must differ from preparedByAgentId. */
  approvedByClientId: string;
  approvedAt: string;
  scope: TrialApprovalScope;
  /** What the client actually reviewed (e.g. evidence-pack id). */
  evidencePackId: string | null;
}

export class TrialApprovalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TrialApprovalError';
  }
}

/**
 * Record a client’s approval of a trial BAS. Throws when:
 * - the approver IS the preparer (an agent cannot approve their own work);
 * - an approval already exists for this return (one approval per return;
 *   a second approval is a re-review, recorded as a new return version,
 *   not a second stamp on the same one).
 */
export function recordTrialClientApproval(input: {
  id: string;
  basReturnId: string;
  preparedByAgentId: string;
  approvedByClientId: string;
  approvedAt?: string;
  evidencePackId?: string | null;
  existingApprovalsForReturn?: TrialClientApproval[];
}): TrialClientApproval {
  if (input.approvedByClientId === input.preparedByAgentId) {
    throw new TrialApprovalError(
      'The client approver must differ from the agent who prepared the return. ' +
        'An agent cannot approve their own work.',
    );
  }
  if ((input.existingApprovalsForReturn ?? []).some((a) => a.basReturnId === input.basReturnId)) {
    throw new TrialApprovalError(
      `Return ${input.basReturnId} already has a trial client approval. ` +
        'A re-review needs a new return version, not a second approval on the same return.',
    );
  }
  return {
    id: input.id,
    basReturnId: input.basReturnId,
    preparedByAgentId: input.preparedByAgentId,
    approvedByClientId: input.approvedByClientId,
    approvedAt: input.approvedAt ?? new Date().toISOString(),
    scope: 'TRIAL_REVIEW_ONLY',
    evidencePackId: input.evidencePackId ?? null,
  };
}

/** Has this return been reviewed by its client (in the trial sense)? */
export function hasTrialClientApproval(
  basReturnId: string,
  approvals: TrialClientApproval[],
): boolean {
  return approvals.some((a) => a.basReturnId === basReturnId);
}

/**
 * May this return be lodged? In the trial: never. A trial client
 * approval is a review of the figures, not a lodgement instruction.
 * This function exists so no caller can accidentally treat the
 * approval as a lodgement gate — the answer is a constant, and the
 * reason is in the message.
 */
export function mayLodgeTrialReturn(): { allowed: false; reason: string } {
  return {
    allowed: false,
    reason:
      'Nothing prepared in the trial will be lodged (trial framework §8). ' +
      'A trial client approval is a review of the figures only.',
  };
}
