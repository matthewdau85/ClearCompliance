// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Practice dashboard — the multi-client view, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * A BAS agent does not have one business; they have a book of clients,
 * each with its own BAS, its own due date, its own state. The single-
 * organisation dashboard answers "how is THIS business doing" and says
 * nothing about the other forty. An agent deciding whether to run a
 * trial on their book needs, at a glance: which clients are due, which
 * are stuck waiting on the client, which are ready to lodge, and which
 * have a problem. This module computes that rollup from per-client
 * summaries. It holds no client PII beyond the display name the
 * practice already holds, and it never invents a client, a figure, or
 * a status: a client with no BAS yet is reported as NO_BAS, not as
 * "on track".
 *
 * Statuses here are the practice’s working view, not BasReturnStatus:
 * the production approval workflow (PR #128, draft) owns the return’s
 * own status; this rollup only reads the summary the caller supplies.
 */

/** The practice’s working view of one client’s BAS position. */
export type ClientBasState =
  | 'NO_BAS' // No BAS prepared for the current period yet.
  | 'DRAFT' // Being prepared by the agent.
  | 'AWAITING_CLIENT' // Prepared; waiting on the client’s approval.
  | 'APPROVED' // Client approved; not yet lodged.
  | 'LODGED' // Lodged (through the agent’s normal process in the trial).
  | 'OVERDUE' // Past its due date without lodgement.
  | 'BLOCKED'; // A critical defect or kill event stops this client’s work.

export interface ClientBasSummary {
  clientId: string;
  /** Display name the practice already holds. No other PII here. */
  clientDisplayName: string;
  state: ClientBasState;
  /** ISO date the current BAS is due, if known. */
  dueDate: string | null;
  /** Days overdue; 0 when not overdue. */
  daysOverdue: number;
  /** Amount payable for the current BAS, in cents, if known. */
  amountPayableCents: number | null;
}

export interface PracticeDashboard {
  clientsTotal: number;
  byState: Record<ClientBasState, number>;
  /** Clients whose BAS is due within the next 7 days (and not lodged). */
  dueSoon: ClientBasSummary[];
  /** Clients past due. */
  overdue: ClientBasSummary[];
  /** Clients blocked by a defect or kill event. */
  blocked: ClientBasSummary[];
  /** Clients still waiting on the client’s approval. */
  awaitingClient: ClientBasSummary[];
  /** Sum of known amounts payable across unlodged returns (cents). Null when any unlodged return has an unknown amount. */
  totalPayableKnownCents: number | null;
}

const ALL_STATES: ClientBasState[] = [
  'NO_BAS',
  'DRAFT',
  'AWAITING_CLIENT',
  'APPROVED',
  'LODGED',
  'OVERDUE',
  'BLOCKED',
];

export function emptyPracticeDashboard(): PracticeDashboard {
  const byState = {} as Record<ClientBasState, number>;
  for (const s of ALL_STATES) byState[s] = 0;
  return {
    clientsTotal: 0,
    byState,
    dueSoon: [],
    overdue: [],
    blocked: [],
    awaitingClient: [],
    totalPayableKnownCents: 0,
  };
}

/**
 * Build the multi-client dashboard from per-client summaries.
 * `now` is injectable for tests; defaults to the current time.
 */
export function buildPracticeDashboard(
  clients: ClientBasSummary[],
  now: Date = new Date(),
): PracticeDashboard {
  const dashboard = emptyPracticeDashboard();
  dashboard.clientsTotal = clients.length;
  const dueSoonCutoff = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  let totalKnown: number | null = 0;
  for (const client of clients) {
    dashboard.byState[client.state] += 1;
    if (client.state === 'OVERDUE') dashboard.overdue.push(client);
    if (client.state === 'BLOCKED') dashboard.blocked.push(client);
    if (client.state === 'AWAITING_CLIENT') dashboard.awaitingClient.push(client);
    if (
      client.dueDate &&
      client.state !== 'LODGED' &&
      client.state !== 'OVERDUE' &&
      new Date(client.dueDate) <= dueSoonCutoff
    ) {
      dashboard.dueSoon.push(client);
    }
    if (client.state !== 'LODGED') {
      if (client.amountPayableCents === null) totalKnown = null;
      else if (totalKnown !== null) totalKnown += client.amountPayableCents;
    }
  }
  dashboard.totalPayableKnownCents = totalKnown;
  return dashboard;
}

/** Clients needing the agent’s attention first: overdue, then blocked, then due soon. */
export function clientsNeedingAttention(dashboard: PracticeDashboard): ClientBasSummary[] {
  const seen = new Set<string>();
  const ordered: ClientBasSummary[] = [];
  for (const client of [...dashboard.overdue, ...dashboard.blocked, ...dashboard.dueSoon]) {
    if (!seen.has(client.clientId)) {
      seen.add(client.clientId);
      ordered.push(client);
    }
  }
  return ordered;
}
