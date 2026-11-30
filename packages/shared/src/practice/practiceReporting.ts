// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Practice reporting — one row per client, totals that add up.
 *
 * WHY THIS EXISTS
 * ---------------
 * A practice partner deciding whether the product is worth their
 * agents’ time asks for a report, not a dashboard: a list they can
 * print, check, and file. This module builds that report from the
 * same per-client summaries as the dashboard (see
 * practiceDashboard.ts), so the two can never disagree: same inputs,
 * same counts. Every figure in the report traces to a client row;
 * the totals are sums of the rows, and where a figure is unknown the
 * report says so instead of printing a zero.
 */
import type { ClientBasSummary } from './practiceDashboard.js';
import { buildPracticeDashboard } from './practiceDashboard.js';

export interface PracticeReportRow {
  clientId: string;
  clientDisplayName: string;
  state: ClientBasSummary['state'];
  dueDate: string | null;
  daysOverdue: number;
  amountPayableCents: number | null;
}

export interface PracticeReport {
  generatedAt: string;
  clientsTotal: number;
  rows: PracticeReportRow[];
  countsByState: Record<string, number>;
  /** Clients with an unknown amount payable (listed, not silently zeroed). */
  unknownAmountClientIds: string[];
  /** Sum of known amounts payable across unlodged returns (cents). Null when any is unknown. */
  totalPayableKnownCents: number | null;
  overdueCount: number;
  blockedCount: number;
}

/** Build the practice report. Rows are sorted by due date (earliest first, undated last). */
export function buildPracticeReport(
  clients: ClientBasSummary[],
  now: Date = new Date(),
): PracticeReport {
  const dashboard = buildPracticeDashboard(clients, now);
  const rows: PracticeReportRow[] = [...clients]
    .sort((a, b) => {
      if (a.dueDate === null && b.dueDate === null) return 0;
      if (a.dueDate === null) return 1;
      if (b.dueDate === null) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    })
    .map((c) => ({
      clientId: c.clientId,
      clientDisplayName: c.clientDisplayName,
      state: c.state,
      dueDate: c.dueDate,
      daysOverdue: c.daysOverdue,
      amountPayableCents: c.amountPayableCents,
    }));
  return {
    generatedAt: now.toISOString(),
    clientsTotal: clients.length,
    rows,
    countsByState: { ...dashboard.byState },
    unknownAmountClientIds: clients
      .filter((c) => c.state !== 'LODGED' && c.amountPayableCents === null)
      .map((c) => c.clientId),
    totalPayableKnownCents: dashboard.totalPayableKnownCents,
    overdueCount: dashboard.overdue.length,
    blockedCount: dashboard.blocked.length,
  };
}
