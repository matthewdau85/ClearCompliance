// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO-calculator-verifiable scenario — the check a human runs, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * "The BAS calculator is right" is a claim about arithmetic, and
 * arithmetic is checked against the ATO’s own calculators — not
 * against itself. PR #120 (draft) added ATO golden fixtures and PR
 * #127 (draft) added a calculator-verifiable scenario 11 (single
 * employee, weekly, Scale 2, NAT 1004). This module is the runner
 * those scenarios plug into: it takes the figures a human read off
 * the ATO calculator (the EXPECTED values — this module never
 * generates them) and the figures ClearCompliance produced (the
 * ACTUAL values), and compares them field by field, in cents. A one-
 * cent difference is a MISMATCH. There is no tolerance, no rounding
 * forgiveness, and no "close enough": a wrong cent is a wrong BAS.
 *
 * The runner does not run the ATO calculator (it cannot — that is a
 * human step on the ATO’s site) and it does not run the
 * ClearCompliance calculator either; both sides are inputs. Its job
 * is to make the comparison mechanical, complete, and honest about
 * which fields were never compared.
 */

/** One field of a scenario: what the ATO calculator said vs what we produced. */
export interface ScenarioFieldComparison {
  field: string;
  expectedCents: number | null;
  actualCents: number | null;
  result: 'MATCH' | 'MISMATCH' | 'NOT_COMPARED';
  differenceCents: number | null;
}

export interface ScenarioComparison {
  scenarioId: string;
  description: string;
  /** The ATO calculator / publication the expected values came from. */
  atoSource: string;
  fields: ScenarioFieldComparison[];
  /** Every compared field matched. */
  allMatched: boolean;
  mismatches: ScenarioFieldComparison[];
  notCompared: string[];
}

/**
 * Compare a scenario. A field present on only one side is
 * NOT_COMPARED (not a pass, not a fail — it was not checked). A field
 * present on both sides must match exactly, in cents.
 */
export function compareAtoCalculatorScenario(input: {
  scenarioId: string;
  description: string;
  atoSource: string;
  expectedFromAtoCalculator: Record<string, number>;
  actualFromClearCompliance: Record<string, number>;
}): ScenarioComparison {
  const allFields = new Set([
    ...Object.keys(input.expectedFromAtoCalculator),
    ...Object.keys(input.actualFromClearCompliance),
  ]);
  const fields: ScenarioFieldComparison[] = [...allFields].sort().map((field) => {
    const expected = input.expectedFromAtoCalculator[field] ?? null;
    const actual = input.actualFromClearCompliance[field] ?? null;
    if (expected === null || actual === null) {
      return { field, expectedCents: expected, actualCents: actual, result: 'NOT_COMPARED', differenceCents: null };
    }
    return {
      field,
      expectedCents: expected,
      actualCents: actual,
      result: expected === actual ? 'MATCH' : 'MISMATCH',
      differenceCents: expected === actual ? 0 : actual - expected,
    };
  });
  const mismatches = fields.filter((f) => f.result === 'MISMATCH');
  const notCompared = fields.filter((f) => f.result === 'NOT_COMPARED').map((f) => f.field);
  return {
    scenarioId: input.scenarioId,
    description: input.description,
    atoSource: input.atoSource,
    fields,
    allMatched: mismatches.length === 0 && notCompared.length === 0,
    mismatches,
    notCompared,
  };
}
