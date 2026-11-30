// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * EVTE / PVT readiness — the ATO DSP checklist, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * The ATO’s proof is "passed PVT/EVTE on merged CI-green code". That
 * proof is EXTERNAL: it needs an ATO DSP onboarding (a ticket, a
 * machine credential, an EVTE run, a PVT run, whitelisting) that no
 * code in this repo can perform. What code CAN do is hold the
 * checklist, refuse live lodgement until every item passes, and make
 * the state of the checklist visible — so nobody lodges live on the
 * strength of a demo, and nobody has to ask in a meeting whether
 * EVTE passed.
 *
 * Relation to the existing service: SbrSubmissionService already
 * refuses live lodgement with SbrNotAvailableError when a
 * prerequisite outside the code is missing, and never retries that
 * failure. This module is the checklist that decision reads: the
 * service asks "are we ready?", this module answers, with evidence
 * references for each item.
 */

export type DspReadinessItemId =
  | 'DSP_ONBOARDING'
  | 'M2M_CREDENTIAL'
  | 'WHITELISTING'
  | 'EVTE_PASSED'
  | 'PVT_PASSED';

export const DSP_READINESS_ITEMS: Record<DspReadinessItemId, string> = {
  DSP_ONBOARDING: 'ATO DSP production onboarding (ticket DSPPT-53522 or its successor) is complete.',
  M2M_CREDENTIAL: 'A machine-to-machine (M2M) credential is issued and installed.',
  WHITELISTING: 'The ATO has whitelisted the production endpoint / credential.',
  EVTE_PASSED: 'EVTE (External Vendor Testing Environment) passed on the code to be lodged with.',
  PVT_PASSED: 'PVT (Production Verification Testing) passed on the code to be lodged with.',
};

export type DspReadinessStatus = 'PASS' | 'FAIL' | 'NOT_STARTED' | 'BLOCKED';

export interface DspReadinessItem {
  id: DspReadinessItemId;
  status: DspReadinessStatus;
  /** Evidence reference (ticket, test report id, whitelisting notice). */
  evidenceReference: string | null;
  /** Commit the evidence applies to — EVTE/PVT pass on OTHER code does not count. */
  evidenceCommit: string | null;
}

export interface DspReadinessReport {
  items: DspReadinessItem[];
  /** Every item PASS. */
  ready: boolean;
  /** Items not passing. */
  outstanding: DspReadinessItemId[];
  /**
   * The commit the readiness applies to, when every PASS item agrees
   * on one commit. Null when items disagree or any item lacks a
   * commit — a pass on mixed commits is not a pass.
   */
  readyCommit: string | null;
}

/**
 * Evaluate DSP readiness. `expectedCommit` is the merged CI-green
 * commit that would actually lodge: a PASS whose evidence commit
 * differs from it does not count (EVTE passed on other code is not
 * evidence for this code).
 */
export function evaluateDspReadiness(
  items: DspReadinessItem[],
  expectedCommit: string | null = null,
): DspReadinessReport {
  const byId = new Map(items.map((i) => [i.id, i]));
  const evaluated: DspReadinessItem[] = (Object.keys(DSP_READINESS_ITEMS) as DspReadinessItemId[]).map(
    (id) => {
      const item = byId.get(id);
      if (!item) return { id, status: 'NOT_STARTED', evidenceReference: null, evidenceCommit: null };
      if (item.status === 'PASS' && expectedCommit && item.evidenceCommit !== expectedCommit) {
        return { ...item, status: 'FAIL' };
      }
      return item;
    },
  );
  const outstanding = evaluated.filter((i) => i.status !== 'PASS').map((i) => i.id);
  const commits = new Set(
    evaluated.filter((i) => i.status === 'PASS').map((i) => i.evidenceCommit),
  );
  return {
    items: evaluated,
    ready: outstanding.length === 0,
    outstanding,
    readyCommit: outstanding.length === 0 && commits.size === 1 ? [...commits][0] ?? null : null,
  };
}

export class DspNotReadyError extends Error {
  readonly outstanding: DspReadinessItemId[];
  constructor(outstanding: DspReadinessItemId[]) {
    super(
      `Live SBR lodgement is not available: DSP readiness outstanding: ${outstanding.join(', ')}. ` +
        'This is a permanent prerequisite failure, never a retryable error.',
    );
    this.name = 'DspNotReadyError';
    this.outstanding = outstanding;
  }
}

/** Throwing form: live lodgement requires a READY checklist. */
export function assertDspReady(report: DspReadinessReport): void {
  if (!report.ready) throw new DspNotReadyError(report.outstanding);
}
