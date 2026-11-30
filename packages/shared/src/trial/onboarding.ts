// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trial onboarding — the week 1–2 gate, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * The trial framework (§6) makes onboarding a GATE, not a checklist
 * that can be waved through: no access before the participation
 * agreement is signed, every agent gets a 1-hour guided demo in which
 * the mock boundaries are shown explicitly, and every agent completes
 * a synthetic-data run end-to-end. "Onboarding is not complete until
 * every agent has signed, seen the demo, and had a successful
 * synthetic-data run." If onboarding is not complete by the end of
 * week 2, the trial start SLIPS — it does not start incomplete.
 *
 * This module is the state machine for one participant. Steps must
 * happen in order (sign → demo → synthetic run); the trial may not
 * start for that participant until all three are done.
 */

export type OnboardingStep = 'SIGNED' | 'DEMO_SEEN' | 'SYNTHETIC_RUN_OK';

export const ONBOARDING_STEPS: OnboardingStep[] = ['SIGNED', 'DEMO_SEEN', 'SYNTHETIC_RUN_OK'];

export interface OnboardingState {
  participantId: string;
  completed: OnboardingStep[];
}

/** A fresh onboarding record: nothing done, no access. */
export function startOnboarding(participantId: string): OnboardingState {
  return { participantId, completed: [] };
}

export class OnboardingOrderError extends Error {
  constructor(step: OnboardingStep, missing: OnboardingStep[]) {
    super(`Onboarding step ${step} requires ${missing.join(', ')} first.`);
    this.name = 'OnboardingOrderError';
  }
}

/**
 * Record a completed step. Steps must complete in framework order;
 * recording a later step first throws — a demo before a signature is
 * not onboarding, it is access before signature.
 */
export function completeOnboardingStep(
  state: OnboardingState,
  step: OnboardingStep,
): OnboardingState {
  if (state.completed.includes(step)) return state;
  const stepIndex = ONBOARDING_STEPS.indexOf(step);
  const missing = ONBOARDING_STEPS.slice(0, stepIndex).filter((s) => !state.completed.includes(s));
  if (missing.length > 0) throw new OnboardingOrderError(step, missing);
  return { ...state, completed: [...state.completed, step] };
}

/** Every step done: signed, demo seen, synthetic run end-to-end. */
export function isOnboardingComplete(state: OnboardingState): boolean {
  return ONBOARDING_STEPS.every((s) => state.completed.includes(s));
}

/** Steps still outstanding for this participant. */
export function outstandingOnboardingSteps(state: OnboardingState): OnboardingStep[] {
  return ONBOARDING_STEPS.filter((s) => !state.completed.includes(s));
}

/**
 * Whether the trial may start. The cohort may start only when EVERY
 * participant is onboarded; a single incomplete participant holds the
 * start (or that participant sits out — the operator decides, the
 * code only reports who is incomplete).
 */
export function trialMayStart(states: OnboardingState[]): { mayStart: boolean; incomplete: string[] } {
  const incomplete = states.filter((s) => !isOnboardingComplete(s)).map((s) => s.participantId);
  return { mayStart: incomplete.length === 0 && states.length > 0, incomplete };
}

/**
 * The week-2 rule: if onboarding is not complete by the end of week 2,
 * the trial start slips — it does not start incomplete. Returns true
 * when the start must slip.
 */
export function onboardingSlipsStart(state: OnboardingState, now: Date, week2EndsAt: Date): boolean {
  return !isOnboardingComplete(state) && now > week2EndsAt;
}
