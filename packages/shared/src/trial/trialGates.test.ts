// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  assertTrialScope,
  checkTrialScope,
  cleanSyntheticScopeFacts,
  TrialScopeError,
} from './trialScope.js';
import {
  decideGoNoGo,
  evaluateKillCriteria,
  evaluateSuccessCriteria,
  TRIAL_ACCURACY_RETURN_COUNT,
  type SuccessCriteriaInputs,
  type TrialObservations,
} from './killCriteria.js';

const cleanObs: TrialObservations = {
  basErrors: 0,
  dataLeaks: 0,
  distrustStatements: 0,
  simulationModeOn: true,
  realMoneyOrLodgement: false,
  realIdentifiersEntered: 0,
  piiOffshoreIncidents: 0,
  withdrawals: 0,
  cohortRemaining: 3,
};

const passingSuccess: SuccessCriteriaInputs = {
  basReturnsCompared: 10,
  basReturnsCorrect: 10,
  baselinesRecorded: 3,
  trialTimesRecorded: 3,
  evidencePacksGenerated: 10,
  evidencePacksVerifiedOffline: 10,
  crossTenantAttempts: 6,
  crossTenantSuccesses: 0,
  piiOffshoreIncidents: 0,
  distrustStatements: 0,
  openCriticalDefects: 0,
};

describe('trialScope', () => {
  it('a clean synthetic participant is inside scope', () => {
    expect(checkTrialScope(cleanSyntheticScopeFacts())).toEqual([]);
  });

  it('SIMULATION_MODE off is a violation, and assert throws listing it', () => {
    const violations = checkTrialScope(cleanSyntheticScopeFacts({ simulationModeOn: false }));
    expect(violations.map((v) => v.code)).toContain('SIMULATION_MODE_OFF');
    expect(() => assertTrialScope(cleanSyntheticScopeFacts({ simulationModeOn: false }))).toThrow(
      TrialScopeError,
    );
  });

  it('no access before the agreement is signed', () => {
    expect(
      checkTrialScope(cleanSyntheticScopeFacts({ agreementSigned: false })).map((v) => v.code),
    ).toContain('AGREEMENT_NOT_SIGNED');
  });

  it('offshore component without consent is a violation; with consent it is not', () => {
    expect(
      checkTrialScope(
        cleanSyntheticScopeFacts({ hasOffshoreComponent: true, offshoreConsentGiven: false }),
      ).map((v) => v.code),
    ).toContain('OFFSHORE_WITHOUT_CONSENT');
    expect(
      checkTrialScope(
        cleanSyntheticScopeFacts({ hasOffshoreComponent: true, offshoreConsentGiven: true }),
      ),
    ).toEqual([]);
  });

  it('sandbox client entity without client consent is a violation', () => {
    expect(
      checkTrialScope(
        cleanSyntheticScopeFacts({ involvesSandboxClientEntity: true, clientConsentOnFile: false }),
      ).map((v) => v.code),
    ).toContain('CLIENT_CONSENT_MISSING');
  });

  it('real identifiers, real money and real lodgement are each violations', () => {
    const codes = checkTrialScope(
      cleanSyntheticScopeFacts({
        realIdentifiersPresent: true,
        realMoneyMoved: true,
        realLodgementAttempted: true,
      }),
    ).map((v) => v.code);
    expect(codes).toEqual(
      expect.arrayContaining(['REAL_IDENTIFIERS_PRESENT', 'REAL_MONEY_MOVED', 'REAL_LODGEMENT_ATTEMPTED']),
    );
  });
});

describe('killCriteria', () => {
  it('a clean trial fires nothing and the cohort holds', () => {
    const kill = evaluateKillCriteria(cleanObs);
    expect(kill.trialStopped).toBe(false);
    expect(kill.fired).toEqual([]);
    expect(kill.cohortBelowMinimum).toBe(false);
  });

  it('one wrong cent is a BAS_ERROR kill event', () => {
    const kill = evaluateKillCriteria({ ...cleanObs, basErrors: 1 });
    expect(kill.trialStopped).toBe(true);
    expect(kill.fired).toContain('BAS_ERROR');
  });

  it('each kill trigger fires its own criterion', () => {
    expect(evaluateKillCriteria({ ...cleanObs, dataLeaks: 1 }).fired).toContain('DATA_LEAK');
    expect(evaluateKillCriteria({ ...cleanObs, distrustStatements: 1 }).fired).toContain('AGENT_DISTRUST');
    expect(evaluateKillCriteria({ ...cleanObs, simulationModeOn: false }).fired).toContain('SIMULATION_OFF');
    expect(evaluateKillCriteria({ ...cleanObs, realMoneyOrLodgement: true }).fired).toContain('SIMULATION_OFF');
    expect(evaluateKillCriteria({ ...cleanObs, realIdentifiersEntered: 1 }).fired).toContain(
      'REAL_IDENTIFIER_ENTERED',
    );
    expect(evaluateKillCriteria({ ...cleanObs, piiOffshoreIncidents: 1 }).fired).toContain('PII_OFFSHORE');
    expect(evaluateKillCriteria({ ...cleanObs, withdrawals: 1 }).fired).toContain('PARTICIPANT_WITHDREW');
  });

  it('withdrawals below the 3-agent minimum are flagged', () => {
    const kill = evaluateKillCriteria({ ...cleanObs, withdrawals: 1, cohortRemaining: 2 });
    expect(kill.cohortBelowMinimum).toBe(true);
    expect(kill.trialStopped).toBe(true); // the withdrawal itself is a kill event for that participant
  });

  it('all seven success criteria pass on a clean trial', () => {
    const success = evaluateSuccessCriteria(passingSuccess);
    expect(success.allPassed).toBe(true);
    expect(success.unconditionalFailures).toEqual([]);
  });

  it('one wrong BAS field fails criterion 1 and it is unconditional', () => {
    const success = evaluateSuccessCriteria({ ...passingSuccess, basReturnsCorrect: 9 });
    expect(success.allPassed).toBe(false);
    expect(success.results[0]!.passed).toBe(false);
    expect(success.unconditionalFailures).toContain(1);
  });

  it('partial pass is a fail: 9 of 10 returns compared is not enough', () => {
    const success = evaluateSuccessCriteria({
      ...passingSuccess,
      basReturnsCompared: 9,
      basReturnsCorrect: 9,
    });
    expect(success.results[0]!.passed).toBe(false);
  });

  it('criterion 4 fails when no cross-tenant attempt was ever made', () => {
    const success = evaluateSuccessCriteria({
      ...passingSuccess,
      crossTenantAttempts: 0,
      crossTenantSuccesses: 0,
    });
    expect(success.results[3]!.passed).toBe(false);
  });

  it('criterion 2 passes on a measured nil result, fails on no measurement', () => {
    // Measured: baseline + trial times recorded (even if the trial was slower).
    expect(evaluateSuccessCriteria(passingSuccess).results[1]!.passed).toBe(true);
    expect(
      evaluateSuccessCriteria({ ...passingSuccess, baselinesRecorded: 0, trialTimesRecorded: 0 })
        .results[1]!.passed,
    ).toBe(false);
  });

  it('accuracy target is the framework’s 10 returns', () => {
    expect(TRIAL_ACCURACY_RETURN_COUNT).toBe(10);
  });
});

describe('decideGoNoGo', () => {
  it('GO on a clean trial', () => {
    expect(
      decideGoNoGo(evaluateSuccessCriteria(passingSuccess), evaluateKillCriteria(cleanObs)).decision,
    ).toBe('GO');
  });

  it('NO_GO when a kill criterion fired, even if the table passed', () => {
    expect(
      decideGoNoGo(
        evaluateSuccessCriteria(passingSuccess),
        evaluateKillCriteria({ ...cleanObs, dataLeaks: 1 }),
      ).decision,
    ).toBe('NO_GO');
  });

  it('NO_GO (never conditional) on a failed accuracy criterion', () => {
    expect(
      decideGoNoGo(
        evaluateSuccessCriteria({ ...passingSuccess, basReturnsCorrect: 9 }),
        evaluateKillCriteria(cleanObs),
      ).decision,
    ).toBe('NO_GO');
  });

  it('GO_WITH_CONDITIONS only for non-critical failures', () => {
    expect(
      decideGoNoGo(
        evaluateSuccessCriteria({ ...passingSuccess, openCriticalDefects: 1 }),
        evaluateKillCriteria(cleanObs),
      ).decision,
    ).toBe('GO_WITH_CONDITIONS');
  });
});
