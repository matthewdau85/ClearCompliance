// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import { sha256CanonicalJson } from '../utils/hash.js';
import {
  assertDspReady,
  DspNotReadyError,
  evaluateDspReadiness,
  type DspReadinessItem,
} from './evtePvtReadiness.js';
import {
  appendLodgementTrailEntry,
  verifyLodgementTrail,
} from './lodgementAuditTrail.js';
import { compareAtoCalculatorScenario } from './atoCalculatorScenario.js';

const COMMIT = 'a0c0d34';

function readyItems(commit: string = COMMIT): DspReadinessItem[] {
  return (['DSP_ONBOARDING', 'M2M_CREDENTIAL', 'WHITELISTING', 'EVTE_PASSED', 'PVT_PASSED'] as const).map(
    (id) => ({ id, status: 'PASS', evidenceReference: `ev-${id}`, evidenceCommit: commit }),
  );
}

describe('evtePvtReadiness', () => {
  it('READY only when every item passes on the same commit', () => {
    const report = evaluateDspReadiness(readyItems(), COMMIT);
    expect(report.ready).toBe(true);
    expect(report.readyCommit).toBe(COMMIT);
    expect(() => assertDspReady(report)).not.toThrow();
  });

  it('missing items are NOT_STARTED, not passing', () => {
    const report = evaluateDspReadiness([], COMMIT);
    expect(report.ready).toBe(false);
    expect(report.outstanding).toHaveLength(5);
  });

  it('a PASS on a different commit does not count', () => {
    const items = readyItems('deadbee');
    const report = evaluateDspReadiness(items, COMMIT);
    expect(report.ready).toBe(false);
    expect(report.outstanding).toContain('EVTE_PASSED');
    expect(report.outstanding).toContain('PVT_PASSED');
  });

  it('live lodgement is refused while anything is outstanding', () => {
    const report = evaluateDspReadiness(
      readyItems().map((i) => (i.id === 'PVT_PASSED' ? { ...i, status: 'NOT_STARTED' as const } : i)),
      COMMIT,
    );
    expect(() => assertDspReady(report)).toThrow(DspNotReadyError);
  });
});

describe('lodgementAuditTrail', () => {
  it('appends hash-chained entries and verifies', () => {
    let trail = appendLodgementTrailEntry([], {
      submissionId: 'SIMULATED-SBR-001',
      payloadHash: sha256CanonicalJson({ label9: 5500 }),
      action: 'SIMULATED',
    });
    trail = appendLodgementTrailEntry(trail, {
      submissionId: 'SIM-002',
      payloadHash: sha256CanonicalJson({ label9: 6600 }),
      action: 'REFUSED',
      reason: 'DSP readiness outstanding: PVT_PASSED.',
    });
    expect(trail).toHaveLength(2);
    expect(trail[1]!.sequence).toBe(2);
    expect(trail[1]!.previousHash).toBe(trail[0]!.hash);
    expect(verifyLodgementTrail(trail).valid).toBe(true);
  });

  it('a REFUSED entry without a reason is refused', () => {
    expect(() =>
      appendLodgementTrailEntry([], {
        submissionId: 'SIM-001',
        payloadHash: 'abc',
        action: 'REFUSED',
      }),
    ).toThrow(/must state the reason/);
  });

  it('a SIMULATED entry must carry a simulated id', () => {
    expect(() =>
      appendLodgementTrailEntry([], {
        submissionId: 'real-001',
        payloadHash: 'abc',
        action: 'SIMULATED',
      }),
    ).toThrow(/simulated submission id/);
  });

  it('tampering is detected at the right sequence', () => {
    const trail = appendLodgementTrailEntry([], {
      submissionId: 'SIMULATED-SBR-001',
      payloadHash: sha256CanonicalJson({ label9: 5500 }),
      action: 'SIMULATED',
    });
    const tampered = [{ ...trail[0]!, payloadHash: 'tampered' }];
    const result = verifyLodgementTrail(tampered);
    expect(result.valid).toBe(false);
    expect(result.brokenAtSequence).toBe(1);
  });
});

describe('atoCalculatorScenario', () => {
  it('matches when every compared field agrees in cents', () => {
    const result = compareAtoCalculatorScenario({
      scenarioId: 'scenario-11',
      description: 'Single employee, weekly, Scale 2 (NAT 1004)',
      atoSource: 'ATO PAYG withholding calculator, Scale 2 weekly',
      expectedFromAtoCalculator: { w2: 12300, w1: 100000 },
      actualFromClearCompliance: { w2: 12300, w1: 100000 },
    });
    expect(result.allMatched).toBe(true);
    expect(result.mismatches).toEqual([]);
  });

  it('a one-cent difference is a MISMATCH', () => {
    const result = compareAtoCalculatorScenario({
      scenarioId: 'scenario-11',
      description: 'Single employee, weekly, Scale 2 (NAT 1004)',
      atoSource: 'ATO PAYG withholding calculator, Scale 2 weekly',
      expectedFromAtoCalculator: { w2: 12300 },
      actualFromClearCompliance: { w2: 12301 },
    });
    expect(result.allMatched).toBe(false);
    expect(result.mismatches[0]!.differenceCents).toBe(1);
  });

  it('a field on one side only is NOT_COMPARED, never a silent pass', () => {
    const result = compareAtoCalculatorScenario({
      scenarioId: 's1',
      description: 'test',
      atoSource: 'ATO calculator',
      expectedFromAtoCalculator: { w2: 100 },
      actualFromClearCompliance: { w2: 100, t9: 500 },
    });
    expect(result.allMatched).toBe(false);
    expect(result.notCompared).toEqual(['t9']);
  });
});
