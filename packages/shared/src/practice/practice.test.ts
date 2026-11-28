// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  buildPracticeDashboard,
  clientsNeedingAttention,
  emptyPracticeDashboard,
  type ClientBasSummary,
} from './practiceDashboard.js';
import { buildPracticeReport } from './practiceReporting.js';
import { canAccessClient, canManagePracticeClients, canReadPracticeReport } from './practiceRbac.js';

const now = new Date('2026-11-29T00:00:00Z');

function client(overrides: Partial<ClientBasSummary> & { clientId: string }): ClientBasSummary {
  return {
    clientDisplayName: overrides.clientId,
    state: 'DRAFT',
    dueDate: null,
    daysOverdue: 0,
    amountPayableCents: null,
    ...overrides,
  };
}

describe('practiceDashboard', () => {
  it('an empty book is an empty dashboard, not a zeroed success', () => {
    const d = buildPracticeDashboard([], now);
    expect(d.clientsTotal).toBe(0);
    expect(d.totalPayableKnownCents).toBe(0);
    expect(emptyPracticeDashboard().clientsTotal).toBe(0);
  });

  it('rolls up states and picks out overdue, blocked, awaiting-client and due-soon', () => {
    const d = buildPracticeDashboard(
      [
        client({ clientId: 'c1', state: 'OVERDUE', daysOverdue: 5, amountPayableCents: 10000 }),
        client({ clientId: 'c2', state: 'BLOCKED', amountPayableCents: 20000 }),
        client({ clientId: 'c3', state: 'AWAITING_CLIENT', dueDate: '2026-12-02', amountPayableCents: 30000 }),
        client({ clientId: 'c4', state: 'LODGED', dueDate: '2026-12-02', amountPayableCents: 99999 }),
        client({ clientId: 'c5', state: 'NO_BAS', dueDate: '2027-06-01', amountPayableCents: null }),
      ],
      now,
    );
    expect(d.clientsTotal).toBe(5);
    expect(d.byState.OVERDUE).toBe(1);
    expect(d.byState.LODGED).toBe(1);
    expect(d.overdue.map((c) => c.clientId)).toEqual(['c1']);
    expect(d.blocked.map((c) => c.clientId)).toEqual(['c2']);
    expect(d.awaitingClient.map((c) => c.clientId)).toEqual(['c3']);
    // Lodged c4 is not due-soon; far-future c5 is not due-soon.
    expect(d.dueSoon.map((c) => c.clientId)).toEqual(['c3']);
    // Lodged amounts are not counted in the payable total.
    expect(d.totalPayableKnownCents).toBeNull(); // c5's amount is unknown
  });

  it('total payable is a sum when every unlodged amount is known', () => {
    const d = buildPracticeDashboard(
      [
        client({ clientId: 'c1', state: 'DRAFT', amountPayableCents: 10000 }),
        client({ clientId: 'c2', state: 'APPROVED', amountPayableCents: 5000 }),
      ],
      now,
    );
    expect(d.totalPayableKnownCents).toBe(15000);
  });

  it('attention order is overdue, then blocked, then due soon, without duplicates', () => {
    const d = buildPracticeDashboard(
      [
        client({ clientId: 'c1', state: 'OVERDUE', daysOverdue: 5, dueDate: '2026-11-20', amountPayableCents: 100 }),
        client({ clientId: 'c2', state: 'BLOCKED', dueDate: '2026-11-20', amountPayableCents: 100 }),
        client({ clientId: 'c3', state: 'DRAFT', dueDate: '2026-12-01', amountPayableCents: 100 }),
      ],
      now,
    );
    expect(clientsNeedingAttention(d).map((c) => c.clientId)).toEqual(['c1', 'c2', 'c3']);
  });
});

describe('practiceReporting', () => {
  it('rows sort by due date and totals match the dashboard', () => {
    const clients = [
      client({ clientId: 'c1', state: 'DRAFT', dueDate: '2026-12-10', amountPayableCents: 1000 }),
      client({ clientId: 'c2', state: 'DRAFT', dueDate: null, amountPayableCents: 2000 }),
      client({ clientId: 'c3', state: 'OVERDUE', dueDate: '2026-11-01', daysOverdue: 28, amountPayableCents: 3000 }),
    ];
    const report = buildPracticeReport(clients, now);
    expect(report.rows.map((r) => r.clientId)).toEqual(['c3', 'c1', 'c2']);
    expect(report.totalPayableKnownCents).toBe(6000);
    expect(report.overdueCount).toBe(1);
    expect(report.unknownAmountClientIds).toEqual([]);
    expect(report.countsByState.DRAFT).toBe(2);
  });

  it('unknown amounts are listed, not silently zeroed', () => {
    const report = buildPracticeReport(
      [client({ clientId: 'c1', state: 'DRAFT', amountPayableCents: null })],
      now,
    );
    expect(report.totalPayableKnownCents).toBeNull();
    expect(report.unknownAmountClientIds).toEqual(['c1']);
  });
});

describe('practiceRbac', () => {
  const practiceOrg = 'org-practice';
  const clientRef = { clientId: 'client-1', organisationId: practiceOrg };

  it('practice OWNER/ADMIN see any client of the practice, not other orgs', () => {
    expect(
      canAccessClient(
        { role: 'OWNER', organisationId: practiceOrg, memberClientId: null, grantedClientIds: [] },
        clientRef,
      ),
    ).toBe(true);
    expect(
      canAccessClient(
        { role: 'ADMIN', organisationId: practiceOrg, memberClientId: null, grantedClientIds: [] },
        { clientId: 'client-1', organisationId: 'org-other' },
      ),
    ).toBe(false);
  });

  it('AGENT sees only granted clients', () => {
    const ctx = {
      role: 'AGENT' as const,
      organisationId: practiceOrg,
      memberClientId: null,
      grantedClientIds: ['client-1'],
    };
    expect(canAccessClient(ctx, clientRef)).toBe(true);
    expect(canAccessClient(ctx, { clientId: 'client-2', organisationId: practiceOrg })).toBe(false);
  });

  it('MEMBER sees only their own client', () => {
    const ctx = {
      role: 'MEMBER' as const,
      organisationId: practiceOrg,
      memberClientId: 'client-1',
      grantedClientIds: [],
    };
    expect(canAccessClient(ctx, clientRef)).toBe(true);
    expect(canAccessClient(ctx, { clientId: 'client-2', organisationId: practiceOrg })).toBe(false);
  });

  it('REGULATOR_READONLY gets no practice client access', () => {
    expect(
      canAccessClient(
        { role: 'REGULATOR_READONLY', organisationId: practiceOrg, memberClientId: null, grantedClientIds: [] },
        clientRef,
      ),
    ).toBe(false);
  });

  it('only OWNER/ADMIN manage the client list; AGENT and MEMBER can read reports in scope', () => {
    expect(
      canManagePracticeClients({ role: 'ADMIN', organisationId: practiceOrg, memberClientId: null, grantedClientIds: [] }),
    ).toBe(true);
    expect(
      canManagePracticeClients({ role: 'AGENT', organisationId: practiceOrg, memberClientId: null, grantedClientIds: [] }),
    ).toBe(false);
    expect(
      canReadPracticeReport({ role: 'AGENT', organisationId: practiceOrg, memberClientId: null, grantedClientIds: [] }),
    ).toBe(true);
    expect(
      canReadPracticeReport({ role: 'MEMBER', organisationId: practiceOrg, memberClientId: 'client-1', grantedClientIds: [] }),
    ).toBe(false);
  });
});
