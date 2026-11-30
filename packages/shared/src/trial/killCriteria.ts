// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trial kill criteria and success criteria — the go/no-go table, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * The trial framework fixes its success criteria (§5) and kill criteria
 * (§7) BEFORE day 1 and forbids rewriting them mid-trial to fit the
 * results. "Partial pass" is a fail. Any one kill criterion stops the
 * trial immediately. Encoding the tables here means the go/no-go review
 * is a computation over recorded observations, not a general impression
 * — and it means a criterion cannot be quietly reworded in a meeting.
 *
 * The numbers in this module come from the framework document:
 * - 10 BAS returns for the accuracy count; one wrong field fails it.
 * - Cohort minimum 3 agents (§2/§7.7).
 * - 7 success criteria, 7 kill criteria (see below).
 *
 * This module records and evaluates. It does not collect the
 * observations — those live in the trial log, a private off-repo file,
 * because it contains participant feedback. Nothing in this module
 * names a participant.
 */

export const TRIAL_ACCURACY_RETURN_COUNT = 10;
export const TRIAL_COHORT_MINIMUM = 3;

/** §7 kill criteria. Any one stops the trial. */
export type KillCriterionId =
  | 'BAS_ERROR'
  | 'DATA_LEAK'
  | 'AGENT_DISTRUST'
  | 'SIMULATION_OFF'
  | 'REAL_IDENTIFIER_ENTERED'
  | 'PII_OFFSHORE'
  | 'PARTICIPANT_WITHDREW';

export const KILL_CRITERIA: Record<KillCriterionId, string> = {
  BAS_ERROR: 'Any trial BAS figure wrong against the manual calculation, however small.',
  DATA_LEAK: 'Any agent seeing another agent’s data, or trial data appearing where it should not.',
  AGENT_DISTRUST: 'Any agent saying "I wouldn’t trust this with a client", in those words or in substance.',
  SIMULATION_OFF: 'SIMULATION_MODE found off, or any real money / real lodgement attempted or occurring.',
  REAL_IDENTIFIER_ENTERED: 'Any real TFN / bank detail entered into the trial environment.',
  PII_OFFSHORE: 'Any PII found outside Australia without that participant’s consent.',
  PARTICIPANT_WITHDREW: 'A participant withdraws — their part stops at once.',
};

/** Observations recorded during the trial (from the trial log). */
export interface TrialObservations {
  /** BAS returns found wrong against the manual calculation (count). */
  basErrors: number;
  /** Data-leak incidents observed (count). */
  dataLeaks: number;
  /** Agents who said they would not trust this with a client (count). */
  distrustStatements: number;
  /** SIMULATION_MODE observed on (true) or off (false). */
  simulationModeOn: boolean;
  /** Real money moved or a real lodgement attempted (true = happened). */
  realMoneyOrLodgement: boolean;
  /** Real TFNs / bank details entered into the trial environment (count). */
  realIdentifiersEntered: number;
  /** PII found outside Australia without consent (count). */
  piiOffshoreIncidents: number;
  /** Participants who withdrew (count). */
  withdrawals: number;
  /** Agents still in the cohort after withdrawals. */
  cohortRemaining: number;
}

export interface KillEvaluation {
  /** The trial must stop. True when any kill criterion fired. */
  trialStopped: boolean;
  /** Kill criteria that fired, in framework order. */
  fired: KillCriterionId[];
  /** Withdrawing leaves the cohort below the 3-agent minimum. */
  cohortBelowMinimum: boolean;
  /** Human-readable reason for each fired criterion. */
  reasons: string[];
}

/** Evaluate the §7 kill criteria over recorded observations. */
export function evaluateKillCriteria(obs: TrialObservations): KillEvaluation {
  const fired: KillCriterionId[] = [];
  if (obs.basErrors > 0) fired.push('BAS_ERROR');
  if (obs.dataLeaks > 0) fired.push('DATA_LEAK');
  if (obs.distrustStatements > 0) fired.push('AGENT_DISTRUST');
  if (!obs.simulationModeOn || obs.realMoneyOrLodgement) fired.push('SIMULATION_OFF');
  if (obs.realIdentifiersEntered > 0) fired.push('REAL_IDENTIFIER_ENTERED');
  if (obs.piiOffshoreIncidents > 0) fired.push('PII_OFFSHORE');
  if (obs.withdrawals > 0) fired.push('PARTICIPANT_WITHDREW');
  const cohortBelowMinimum = obs.cohortRemaining < TRIAL_COHORT_MINIMUM;
  return {
    trialStopped: fired.length > 0,
    fired,
    cohortBelowMinimum,
    reasons: fired.map((id) => `${id}: ${KILL_CRITERIA[id]}`),
  };
}

/** §5 success criteria, numbered as in the framework. */
export type SuccessCriterionId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const SUCCESS_CRITERIA: Record<SuccessCriterionId, string> = {
  1: 'BAS accuracy: 100% vs manual on 10 returns.',
  2: 'Time saved: measured, not assumed (a measured nil/negative result, honestly reported, counts).',
  3: 'Evidence pack verifies offline: 100% of packs verify.',
  4: 'Zero cross-tenant leaks.',
  5: 'Zero PII outside Australia without consent.',
  6: 'Agent trust: no agent says "I wouldn’t trust this with a client".',
  7: 'No unresolved critical defect: zero open criticals at go/no-go.',
};

/** Inputs to the §5 table, all recorded during the trial. */
export interface SuccessCriteriaInputs {
  /** BAS returns independently compared field-by-field. */
  basReturnsCompared: number;
  /** Of those, returns with every field matching the manual calculation. */
  basReturnsCorrect: number;
  /** Agents with a recorded baseline time-per-BAS. */
  baselinesRecorded: number;
  /** Agents with a recorded trial time for the same kind of return. */
  trialTimesRecorded: number;
  /** Evidence packs generated in the trial. */
  evidencePacksGenerated: number;
  /** Of those, packs verified offline by someone other than the generator. */
  evidencePacksVerifiedOffline: number;
  /** Deliberate cross-tenant access attempts. */
  crossTenantAttempts: number;
  /** Of those, attempts that succeeded (any success fails criterion 4 and is a kill event). */
  crossTenantSuccesses: number;
  /** PII found outside Australia without consent (count). */
  piiOffshoreIncidents: number;
  /** Agents who said they would not trust this with a client (count). */
  distrustStatements: number;
  /** Critical defects still open at go/no-go (count). */
  openCriticalDefects: number;
}

export interface SuccessCriterionResult {
  id: SuccessCriterionId;
  description: string;
  passed: boolean;
  /** Why it passed or failed, in the framework’s words. */
  reason: string;
}

export interface SuccessEvaluation {
  results: SuccessCriterionResult[];
  /** Every criterion passed. */
  allPassed: boolean;
  /** A failed accuracy, leak or trust criterion can never be "conditional" — see §6. */
  unconditionalFailures: SuccessCriterionId[];
}

/**
 * Evaluate the §5 table. "Partial pass" is recorded as a fail.
 * Criterion 2 passes when the saving was MEASURED (baseline + trial
 * time both recorded) — the framework promises no target % in advance,
 * and a measured nil/negative result honestly reported is a pass of
 * the measurement, not of the product.
 */
export function evaluateSuccessCriteria(inputs: SuccessCriteriaInputs): SuccessEvaluation {
  const results: SuccessCriterionResult[] = [
    {
      id: 1,
      description: SUCCESS_CRITERIA[1],
      passed:
        inputs.basReturnsCompared >= TRIAL_ACCURACY_RETURN_COUNT &&
        inputs.basReturnsCorrect >= TRIAL_ACCURACY_RETURN_COUNT,
      reason:
        inputs.basReturnsCompared < TRIAL_ACCURACY_RETURN_COUNT
          ? `Only ${inputs.basReturnsCompared} of ${TRIAL_ACCURACY_RETURN_COUNT} returns compared.`
          : inputs.basReturnsCorrect < TRIAL_ACCURACY_RETURN_COUNT
            ? `${TRIAL_ACCURACY_RETURN_COUNT - inputs.basReturnsCorrect} return(s) had a wrong field. One wrong field fails the criterion.`
            : `${TRIAL_ACCURACY_RETURN_COUNT} returns, every field matching the manual calculation.`,
    },
    {
      id: 2,
      description: SUCCESS_CRITERIA[2],
      passed: inputs.baselinesRecorded > 0 && inputs.trialTimesRecorded > 0,
      reason:
        inputs.baselinesRecorded > 0 && inputs.trialTimesRecorded > 0
          ? 'Time saved was measured against a recorded baseline.'
          : 'No measured comparison: baseline and trial times must both be recorded. Nothing is assumed.',
    },
    {
      id: 3,
      description: SUCCESS_CRITERIA[3],
      passed:
        inputs.evidencePacksGenerated > 0 &&
        inputs.evidencePacksVerifiedOffline === inputs.evidencePacksGenerated,
      reason:
        inputs.evidencePacksGenerated === 0
          ? 'No evidence packs were generated.'
          : inputs.evidencePacksVerifiedOffline === inputs.evidencePacksGenerated
            ? 'Every pack verified offline by someone other than its generator.'
            : `${inputs.evidencePacksGenerated - inputs.evidencePacksVerifiedOffline} pack(s) did not verify offline.`,
    },
    {
      id: 4,
      description: SUCCESS_CRITERIA[4],
      passed: inputs.crossTenantSuccesses === 0 && inputs.crossTenantAttempts > 0,
      reason:
        inputs.crossTenantAttempts === 0
          ? 'No deliberate cross-tenant access attempt was made, so zero leaks were not demonstrated.'
          : inputs.crossTenantSuccesses === 0
            ? 'Deliberate cross-tenant attempts were made and none succeeded.'
            : `${inputs.crossTenantSuccesses} cross-tenant access attempt(s) succeeded.`,
    },
    {
      id: 5,
      description: SUCCESS_CRITERIA[5],
      passed: inputs.piiOffshoreIncidents === 0,
      reason:
        inputs.piiOffshoreIncidents === 0
          ? 'No PII found outside Australia without consent.'
          : `${inputs.piiOffshoreIncidents} PII-offshore incident(s).`,
    },
    {
      id: 6,
      description: SUCCESS_CRITERIA[6],
      passed: inputs.distrustStatements === 0,
      reason:
        inputs.distrustStatements === 0
          ? 'No agent said they would not trust this with a client.'
          : `${inputs.distrustStatements} agent(s) said they would not trust this with a client.`,
    },
    {
      id: 7,
      description: SUCCESS_CRITERIA[7],
      passed: inputs.openCriticalDefects === 0,
      reason:
        inputs.openCriticalDefects === 0
          ? 'Zero open critical defects at go/no-go.'
          : `${inputs.openCriticalDefects} critical defect(s) still open.`,
    },
  ];
  const failed = results.filter((r) => !r.passed).map((r) => r.id);
  return {
    results,
    allPassed: failed.length === 0,
    unconditionalFailures: failed.filter((id) => id === 1 || id === 4 || id === 6),
  };
}

/**
 * The go/no-go decision (§6). GO only when every success criterion
 * passes and no kill criterion fired. Anything else is NO-GO, except
 * that non-critical, named conditions with an owner and a re-test may
 * be GO WITH CONDITIONS — never for a failed accuracy, leak or trust
 * criterion, which are unconditional failures.
 */
export type GoNoGoDecision = 'GO' | 'NO_GO' | 'GO_WITH_CONDITIONS';

export function decideGoNoGo(
  success: SuccessEvaluation,
  kill: KillEvaluation,
): { decision: GoNoGoDecision; reason: string } {
  if (kill.trialStopped) {
    return {
      decision: 'NO_GO',
      reason: `Kill criterion fired: ${kill.fired.join(', ')}. Trial stops; close-out runs.`,
    };
  }
  if (success.allPassed) return { decision: 'GO', reason: 'All §5 criteria pass and no kill criterion fired.' };
  if (success.unconditionalFailures.length > 0) {
    return {
      decision: 'NO_GO',
      reason: `Unconditional failure on criterion ${success.unconditionalFailures.join(', ')} (accuracy, leak or trust) — can never be conditional.`,
    };
  }
  return {
    decision: 'GO_WITH_CONDITIONS',
    reason: 'Only non-critical criteria failed; each needs a named condition with an owner and a re-test.',
  };
}
