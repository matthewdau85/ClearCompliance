// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trial scope — the $0 closed technical trial, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * The trial framework (docs: $0 closed technical trial, PR #125, and
 * ~/workspace/clearcompliance-trial/CLOSED_TECHNICAL_TRIAL.md) says, in
 * prose, what the trial is: $0, simulated money only, synthetic data
 * first, then a read-only Xero sandbox, never real TFNs / bank details /
 * client names, no data (including PII) leaving Australia without the
 * participant's consent, and no access before the participation
 * agreement is signed. Prose does not stop anyone. This module is the
 * check the trial operator runs before any participant is given access
 * and before any trial run starts: it takes the facts as declared /
 * observed and returns every scope violation, or nothing when the
 * trial is inside its scope.
 *
 * What this does NOT do: it cannot detect a real TFN typed into a free
 * text field — that is a kill criterion (see killCriteria.ts), caught
 * when observed, not prevented by this gate. It also does not verify
 * SIMULATION_MODE itself; the caller passes the live value of
 * isSimulationMode() (packages/shared/src/config/simulationMode.ts),
 * so the gate is testable without reading process.env.
 */

/** The two trial phases, in order. Nothing else is a trial phase. */
export type TrialPhase = 'SYNTHETIC' | 'XERO_SANDBOX';

/** The facts the scope gate checks. All are supplied by the caller. */
export interface TrialScopeFacts {
  /** Live value of isSimulationMode(). Must be true for the whole trial. */
  simulationModeOn: boolean;
  /** Current phase of this participant's trial work. */
  phase: TrialPhase;
  /** The participation agreement is signed by this participant. */
  agreementSigned: boolean;
  /** Client consent is on file where a sandbox client entity is involved. */
  clientConsentOnFile: boolean;
  /** Whether this participant's trial work involves a sandbox client entity. */
  involvesSandboxClientEntity: boolean;
  /** Any trial component in use would send data offshore. */
  hasOffshoreComponent: boolean;
  /** The participant consented to that offshore transfer (APP 8). */
  offshoreConsentGiven: boolean;
  /** Real identifiers (TFN, bank details, real names/addresses) declared present. */
  realIdentifiersPresent: boolean;
  /** A real lodgement has been attempted or has occurred from trial work. */
  realLodgementAttempted: boolean;
  /** Any real money has moved because of trial work. */
  realMoneyMoved: boolean;
}

export type TrialScopeViolationCode =
  | 'SIMULATION_MODE_OFF'
  | 'AGREEMENT_NOT_SIGNED'
  | 'CLIENT_CONSENT_MISSING'
  | 'OFFSHORE_WITHOUT_CONSENT'
  | 'REAL_IDENTIFIERS_PRESENT'
  | 'REAL_LODGEMENT_ATTEMPTED'
  | 'REAL_MONEY_MOVED';

export interface TrialScopeViolation {
  code: TrialScopeViolationCode;
  message: string;
}

/**
 * Check a trial run against its scope. Returns every violation found;
 * an empty array means the run is inside scope. Never throws — the
 * caller decides what a violation means (before access: refuse access;
 * during the trial: a kill event, see killCriteria.ts).
 */
export function checkTrialScope(facts: TrialScopeFacts): TrialScopeViolation[] {
  const violations: TrialScopeViolation[] = [];
  if (!facts.simulationModeOn) {
    violations.push({
      code: 'SIMULATION_MODE_OFF',
      message: 'SIMULATION_MODE is off. The trial runs on simulated money only; stop.',
    });
  }
  if (!facts.agreementSigned) {
    violations.push({
      code: 'AGREEMENT_NOT_SIGNED',
      message: 'Participation agreement is not signed. No access before signature.',
    });
  }
  if (facts.involvesSandboxClientEntity && !facts.clientConsentOnFile) {
    violations.push({
      code: 'CLIENT_CONSENT_MISSING',
      message: 'A sandbox client entity is involved but client consent is not on file.',
    });
  }
  if (facts.hasOffshoreComponent && !facts.offshoreConsentGiven) {
    violations.push({
      code: 'OFFSHORE_WITHOUT_CONSENT',
      message:
        'A trial component would send data offshore without the participant’s consent. ' +
        'That component must be disabled for the trial.',
    });
  }
  if (facts.realIdentifiersPresent) {
    violations.push({
      code: 'REAL_IDENTIFIERS_PRESENT',
      message:
        'Real identifiers (TFN, bank details, real names/addresses) are present in the ' +
        'trial environment. Trial data is synthetic or Xero-sandbox only.',
    });
  }
  if (facts.realLodgementAttempted) {
    violations.push({
      code: 'REAL_LODGEMENT_ATTEMPTED',
      message: 'A real lodgement was attempted from trial work. Nothing prepared in the trial is lodged.',
    });
  }
  if (facts.realMoneyMoved) {
    violations.push({
      code: 'REAL_MONEY_MOVED',
      message: 'Real money moved because of trial work. The trial is $0 with simulated money only.',
    });
  }
  return violations;
}

export class TrialScopeError extends Error {
  readonly violations: TrialScopeViolation[];
  constructor(violations: TrialScopeViolation[]) {
    super(`Trial scope violation: ${violations.map((v) => v.code).join(', ')}`);
    this.name = 'TrialScopeError';
    this.violations = violations;
  }
}

/** Throwing variant for call sites that must refuse to proceed. */
export function assertTrialScope(facts: TrialScopeFacts): void {
  const violations = checkTrialScope(facts);
  if (violations.length > 0) throw new TrialScopeError(violations);
}

/** A scope-facts object for a clean synthetic-phase participant. */
export function cleanSyntheticScopeFacts(overrides: Partial<TrialScopeFacts> = {}): TrialScopeFacts {
  return {
    simulationModeOn: true,
    phase: 'SYNTHETIC',
    agreementSigned: true,
    clientConsentOnFile: false,
    involvesSandboxClientEntity: false,
    hasOffshoreComponent: false,
    offshoreConsentGiven: false,
    realIdentifiersPresent: false,
    realLodgementAttempted: false,
    realMoneyMoved: false,
    ...overrides,
  };
}
