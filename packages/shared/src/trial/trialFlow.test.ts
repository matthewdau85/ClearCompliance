// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  completeOnboardingStep,
  isOnboardingComplete,
  onboardingSlipsStart,
  outstandingOnboardingSteps,
  startOnboarding,
  trialMayStart,
} from './onboarding.js';
import {
  hasTrialClientApproval,
  mayLodgeTrialReturn,
  recordTrialClientApproval,
  TrialApprovalError,
} from './clientApproval.js';
import { emptyTrialMetricEvents, summariseTrialMetrics } from './trialMetrics.js';

describe('onboarding', () => {
  it('starts incomplete with all three steps outstanding', () => {
    const state = startOnboarding('agent-1');
    expect(isOnboardingComplete(state)).toBe(false);
    expect(outstandingOnboardingSteps(state)).toEqual(['SIGNED', 'DEMO_SEEN', 'SYNTHETIC_RUN_OK']);
  });

  it('steps must happen in order: demo before signature throws', () => {
    const state = startOnboarding('agent-1');
    expect(() => completeOnboardingStep(state, 'DEMO_SEEN')).toThrow(
      /requires SIGNED first/,
    );
  });

  it('completes in order and the trial may start', () => {
    let state = startOnboarding('agent-1');
    state = completeOnboardingStep(state, 'SIGNED');
    state = completeOnboardingStep(state, 'DEMO_SEEN');
    state = completeOnboardingStep(state, 'SYNTHETIC_RUN_OK');
    expect(isOnboardingComplete(state)).toBe(true);
    expect(trialMayStart([state]).mayStart).toBe(true);
  });

  it('one incomplete participant holds the cohort start', () => {
    let a = startOnboarding('agent-1');
    a = completeOnboardingStep(completeOnboardingStep(completeOnboardingStep(a, 'SIGNED'), 'DEMO_SEEN'), 'SYNTHETIC_RUN_OK');
    const b = completeOnboardingStep(startOnboarding('agent-2'), 'SIGNED');
    const result = trialMayStart([a, b]);
    expect(result.mayStart).toBe(false);
    expect(result.incomplete).toEqual(['agent-2']);
  });

  it('incomplete onboarding past week 2 slips the start', () => {
    const state = completeOnboardingStep(startOnboarding('agent-1'), 'SIGNED');
    expect(
      onboardingSlipsStart(state, new Date('2026-12-01T00:00:00Z'), new Date('2026-11-30T00:00:00Z')),
    ).toBe(true);
    // Before the week-2 deadline it has not slipped yet.
    expect(
      onboardingSlipsStart(state, new Date('2026-11-15T00:00:00Z'), new Date('2026-11-30T00:00:00Z')),
    ).toBe(false);
  });
});

describe('clientApproval', () => {
  it('records a client approval distinct from the preparer', () => {
    const approval = recordTrialClientApproval({
      id: 'appr-1',
      basReturnId: 'bas-1',
      preparedByAgentId: 'agent-1',
      approvedByClientId: 'client-1',
      evidencePackId: 'pack-1',
    });
    expect(approval.scope).toBe('TRIAL_REVIEW_ONLY');
    expect(hasTrialClientApproval('bas-1', [approval])).toBe(true);
  });

  it('an agent cannot approve their own work', () => {
    expect(() =>
      recordTrialClientApproval({
        id: 'appr-1',
        basReturnId: 'bas-1',
        preparedByAgentId: 'agent-1',
        approvedByClientId: 'agent-1',
      }),
    ).toThrow(TrialApprovalError);
  });

  it('a second approval on the same return is refused', () => {
    const first = recordTrialClientApproval({
      id: 'appr-1',
      basReturnId: 'bas-1',
      preparedByAgentId: 'agent-1',
      approvedByClientId: 'client-1',
    });
    expect(() =>
      recordTrialClientApproval({
        id: 'appr-2',
        basReturnId: 'bas-1',
        preparedByAgentId: 'agent-1',
        approvedByClientId: 'client-1',
        existingApprovalsForReturn: [first],
      }),
    ).toThrow(TrialApprovalError);
  });

  it('a trial approval never authorises lodgement', () => {
    expect(mayLodgeTrialReturn().allowed).toBe(false);
  });
});

describe('trialMetrics', () => {
  it('empty events: every metric null and every gap named', () => {
    const summary = summariseTrialMetrics(emptyTrialMetricEvents());
    expect(summary.accuracyRate).toBeNull();
    expect(summary.medianMinutesSaved).toBeNull();
    expect(summary.retentionRate).toBeNull();
    expect(summary.missingData.length).toBeGreaterThan(0);
  });

  it('accuracy counts only independent comparisons, all fields matching', () => {
    const summary = summariseTrialMetrics({
      ...emptyTrialMetricEvents(),
      agentsEnrolled: 3,
      accuracyComparisons: [
        { basReturnId: 'b1', agentId: 'a1', fieldsCompared: 12, fieldsMatching: 12, comparedBy: 'independent' },
        { basReturnId: 'b2', agentId: 'a1', fieldsCompared: 12, fieldsMatching: 11, comparedBy: 'independent' },
        // Preparer-compared: recorded, but does not count toward the trial rate.
        { basReturnId: 'b3', agentId: 'a1', fieldsCompared: 12, fieldsMatching: 12, comparedBy: 'preparer' },
      ],
    });
    expect(summary.accuracyRate).toBe(0.5);
    expect(summary.accuracyReturnsCounted).toBe(2);
  });

  it('median time saved is honest about a slower trial', () => {
    const summary = summariseTrialMetrics({
      ...emptyTrialMetricEvents(),
      agentsEnrolled: 3,
      timedRuns: [
        { agentId: 'a1', basReturnId: 'b1', minutesTrial: 50, minutesBaseline: 40 },
        { agentId: 'a2', basReturnId: 'b2', minutesTrial: 30, minutesBaseline: 40 },
      ],
    });
    // Savings: -10 and +10 → median 0, not a claimed win.
    expect(summary.medianMinutesSaved).toBe(0);
    expect(summary.timedRunsCounted).toBe(2);
  });

  it('retention uses the latest check-in per agent', () => {
    const summary = summariseTrialMetrics({
      ...emptyTrialMetricEvents(),
      agentsEnrolled: 3,
      checkIns: [
        { agentId: 'a1', week: 1, stillParticipating: true, distrustStated: false },
        { agentId: 'a2', week: 1, stillParticipating: true, distrustStated: false },
        { agentId: 'a2', week: 2, stillParticipating: false, distrustStated: false },
        { agentId: 'a3', week: 1, stillParticipating: true, distrustStated: true },
      ],
    });
    expect(summary.retentionRate).toBeCloseTo(2 / 3);
    expect(summary.distrustStatements).toBe(1);
  });
});
