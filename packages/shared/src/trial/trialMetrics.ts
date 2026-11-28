// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trial metrics — instrumented, not invented.
 *
 * WHY THIS EXISTS
 * ---------------
 * The investor question — "did the trial work?" — can only be answered
 * from measurements taken during the trial: BAS accuracy against the
 * manual calculation, time saved against a recorded baseline, and
 * whether agents stayed in. This module is the recording side: events
 * go in, aggregates come out. Where there is no data, the aggregate is
 * null and the gap is NAMED (missingData), never filled with a zero, a
 * guess, or a target.
 *
 * What is deliberately NOT here: revenue, paying users, conversion,
 * market size, or any projection. There are no paying users in a $0
 * trial and this module has no field that could hold one. The first
 * paying revenue is an EXTERNAL event (a real sale, after the trial);
 * code cannot close it and this module does not pretend to.
 *
 * Accuracy counts a return as correct only when EVERY compared field
 * matches; the comparison must be recorded as independent (calculated
 * by hand or in the agent’s existing tool, not by the person who
 * generated the figures) to count toward the trial accuracy rate.
 */

export interface AccuracyComparison {
  basReturnId: string;
  agentId: string;
  fieldsCompared: number;
  fieldsMatching: number;
  /** Who did the comparison. Only 'independent' counts toward the trial rate. */
  comparedBy: 'independent' | 'preparer';
}

export interface TimedRun {
  agentId: string;
  basReturnId: string;
  /** Minutes on the trial workflow for this return. */
  minutesTrial: number;
  /** Minutes on the agent’s current process for the same kind of return. */
  minutesBaseline: number;
}

export interface WeeklyCheckIn {
  agentId: string;
  week: number;
  /** Still participating at this check-in. */
  stillParticipating: boolean;
  /** "I wouldn’t trust this with a client" — in those words or in substance. */
  distrustStated: boolean;
}

export interface TrialMetricEvents {
  accuracyComparisons: AccuracyComparison[];
  timedRuns: TimedRun[];
  checkIns: WeeklyCheckIn[];
  /** Agents enrolled in the trial (count is recorded, not claimed). */
  agentsEnrolled: number;
}

export interface TrialMetricsSummary {
  /** Share of independently-compared returns with every field matching. Null when no independent comparison exists. */
  accuracyRate: number | null;
  /** Independently-compared returns behind the rate. */
  accuracyReturnsCounted: number;
  /** Median minutes saved per return (trial vs baseline). Null when no paired timed run exists. Negative means the trial was slower — reported honestly. */
  medianMinutesSaved: number | null;
  /** Paired timed runs behind the median. */
  timedRunsCounted: number;
  /** Share of enrolled agents still participating at the latest check-in. Null when nobody was enrolled or no check-in exists. */
  retentionRate: number | null;
  /** Agents who stated distrust at any check-in. */
  distrustStatements: number;
  /** What is missing before a metric can be reported. */
  missingData: string[];
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;
}

/**
 * Aggregate recorded trial events into reportable metrics. No data →
 * null + a named gap. Never a zero, never a guess.
 */
export function summariseTrialMetrics(events: TrialMetricEvents): TrialMetricsSummary {
  const missingData: string[] = [];

  const independent = events.accuracyComparisons.filter((c) => c.comparedBy === 'independent');
  let accuracyRate: number | null = null;
  if (independent.length === 0) {
    missingData.push('No independent accuracy comparison recorded yet.');
  } else {
    const correct = independent.filter((c) => c.fieldsCompared > 0 && c.fieldsMatching === c.fieldsCompared).length;
    accuracyRate = correct / independent.length;
  }

  let medianMinutesSaved: number | null = null;
  if (events.timedRuns.length === 0) {
    missingData.push('No paired timed run recorded yet (trial time vs baseline time).');
  } else {
    medianMinutesSaved = median(events.timedRuns.map((r) => r.minutesBaseline - r.minutesTrial));
  }

  let retentionRate: number | null = null;
  if (events.agentsEnrolled === 0) {
    missingData.push('No agents enrolled yet.');
  } else if (events.checkIns.length === 0) {
    missingData.push('No weekly check-in recorded yet.');
  } else {
    const latestByAgent = new Map<string, WeeklyCheckIn>();
    for (const checkIn of events.checkIns) {
      const prev = latestByAgent.get(checkIn.agentId);
      if (!prev || checkIn.week >= prev.week) latestByAgent.set(checkIn.agentId, checkIn);
    }
    const still = [...latestByAgent.values()].filter((c) => c.stillParticipating).length;
    retentionRate = still / events.agentsEnrolled;
  }

  return {
    accuracyRate,
    accuracyReturnsCounted: independent.length,
    medianMinutesSaved,
    timedRunsCounted: events.timedRuns.length,
    retentionRate,
    distrustStatements: events.checkIns.filter((c) => c.distrustStated).length,
    missingData,
  };
}

/** An empty event log: every metric null, every gap named. */
export function emptyTrialMetricEvents(): TrialMetricEvents {
  return { accuracyComparisons: [], timedRuns: [], checkIns: [], agentsEnrolled: 0 };
}
