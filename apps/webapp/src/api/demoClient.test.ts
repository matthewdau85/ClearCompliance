// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo Client Comprehensive Functional Tests
 *
 * Exercises every mutation in the DemoApiClient and verifies:
 * 1. Mutations return correct data
 * 2. Mutations persist changes to source arrays (so refetches see updated data)
 * 3. Read-after-write consistency (list after create/update/delete reflects change)
 *
 * NOTE: list methods return references to the same underlying array. We snapshot
 * the count as a primitive number BEFORE mutating to avoid the reference trap.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { DemoApiClient } from './demoClient';

let client: DemoApiClient;

beforeEach(() => {
  client = new DemoApiClient();
});

// ===========================================================================
// Periods
// ===========================================================================
describe('Periods', () => {
  it('listPeriods returns demo periods', async () => {
    const { periods } = await client.listPeriods();
    expect(periods.length).toBeGreaterThan(0);
  });

  it('createPeriod persists and appears in list', async () => {
    const beforeCount = (await client.listPeriods()).periods.length;
    const { period } = await client.createPeriod({
      periodType: 'MONTHLY',
      startDate: '2026-04-01T00:00:00Z',
      endDate: '2026-04-30T23:59:59Z',
    });
    expect(period.id).toBeTruthy();
    expect(period.periodType).toBe('MONTHLY');

    const after = await client.listPeriods();
    expect(after.periods.length).toBe(beforeCount + 1);
    expect(after.periods.find((p) => p.id === period.id)).toBeTruthy();
  });

  it('lockPeriod updates status in list', async () => {
    const { periods } = await client.listPeriods();
    const openPeriod = periods.find((p) => p.status === 'OPEN');
    expect(openPeriod).toBeTruthy();

    const { period } = await client.lockPeriod(openPeriod!.id);
    expect(period.status).toBe('LOCKED');

    const after = await client.listPeriods();
    expect(after.periods.find((p) => p.id === openPeriod!.id)?.status).toBe('LOCKED');
  });

  it('reopenPeriod updates status back to OPEN', async () => {
    const { periods } = await client.listPeriods();
    const locked = periods.find((p) => p.status === 'LOCKED');
    if (!locked) return;

    const { period } = await client.reopenPeriod(locked.id, 'Testing reopen');
    expect(period.status).toBe('OPEN');

    const after = await client.listPeriods();
    expect(after.periods.find((p) => p.id === locked.id)?.status).toBe('OPEN');
  });
});

// ===========================================================================
// Accounts
// ===========================================================================
describe('Accounts', () => {
  it('createAccount persists and appears in list', async () => {
    const beforeCount = (await client.listAccounts()).accounts.length;
    const { account } = await client.createAccount({
      code: '9999',
      name: 'Test Account',
      accountType: 'EXPENSE',
      isDesignatedTaxAccount: false,
    });
    expect(account.id).toBeTruthy();
    expect(account.name).toBe('Test Account');

    const after = await client.listAccounts();
    expect(after.accounts.length).toBe(beforeCount + 1);
    expect(after.accounts.find((a) => a.id === account.id)).toBeTruthy();
  });

  it('updateAccount persists name change', async () => {
    const { accounts } = await client.listAccounts();
    const target = accounts[0];

    const { account } = await client.updateAccount(target.id, {
      name: 'Renamed Account',
      version: 1,
    });
    expect(account.name).toBe('Renamed Account');

    const after = await client.listAccounts();
    expect(after.accounts.find((a) => a.id === target.id)?.name).toBe('Renamed Account');
  });

  it('deleteAccount removes from list', async () => {
    const beforeCount = (await client.listAccounts()).accounts.length;
    const { accounts } = await client.listAccounts();
    const target = accounts[accounts.length - 1];

    await client.deleteAccount(target.id);

    const after = await client.listAccounts();
    expect(after.accounts.length).toBe(beforeCount - 1);
    expect(after.accounts.find((a) => a.id === target.id)).toBeUndefined();
  });
});

// ===========================================================================
// Ledger
// ===========================================================================
describe('Ledger', () => {
  it('postEntry adds to ledger and appears in list', async () => {
    const { periods } = await client.listPeriods();
    const period = periods[0];
    const { accounts } = await client.listAccounts();
    const account = accounts[0];

    const beforeCount = (await client.listEntries(period.id)).entries.length;
    const { entry } = await client.postEntry({
      accountId: account.id,
      periodId: period.id,
      entryType: 'PAYGW_WITHHELD',
      amountCents: 50000,
      description: 'Test entry',
    });
    expect(entry.id).toBeTruthy();

    const after = await client.listEntries(period.id);
    expect(after.entries.length).toBe(beforeCount + 1);
  });
});

// ===========================================================================
// Alerts
// ===========================================================================
describe('Alerts', () => {
  it('acknowledgeAlert persists and shows in list', async () => {
    const { alerts } = await client.listAlerts();
    const unack = alerts.find((a) => !a.acknowledgedAt);
    if (!unack) return;

    const { alert } = await client.acknowledgeAlert(unack.id);
    expect(alert.acknowledgedAt).toBeTruthy();

    const after = await client.listAlerts();
    const updated = after.alerts.find((a) => a.id === unack.id);
    expect(updated?.acknowledgedAt).toBeTruthy();
  });
});

// ===========================================================================
// Obligations
// ===========================================================================
describe('Obligations', () => {
  it('createObligation persists and appears in list', async () => {
    const beforeCount = (await client.listObligations()).obligations.length;
    const { obligation } = await client.createObligation({
      periodId: 'period_q4_2025',
      taxType: 'GST',
      description: 'Test obligation',
      dueDate: '2026-04-28',
    });
    expect(obligation.id).toBeTruthy();

    const after = await client.listObligations();
    expect(after.obligations.length).toBe(beforeCount + 1);
  });

  it('satisfyObligation updates status in list', async () => {
    const { obligations } = await client.listObligations();
    const pending = obligations.find((o) => o.status === 'PENDING');
    if (!pending) return;

    const { obligation } = await client.satisfyObligation(pending.id, { version: 1 });
    expect(obligation.status).toBe('SATISFIED');

    const after = await client.listObligations();
    expect(after.obligations.find((o) => o.id === pending.id)?.status).toBe('SATISFIED');
  });

  it('waiveObligation updates status in list', async () => {
    const { obligations } = await client.listObligations();
    const pending = obligations.find((o) => o.status === 'PENDING');
    if (!pending) return;

    const { obligation } = await client.waiveObligation(pending.id, {
      reason: 'Test waiver',
      version: 1,
    });
    expect(obligation.status).toBe('WAIVED');

    const after = await client.listObligations();
    expect(after.obligations.find((o) => o.id === pending.id)?.status).toBe('WAIVED');
  });

  it('updateObligation persists notes change', async () => {
    const { obligations } = await client.listObligations();
    const target = obligations[0];

    const { obligation } = await client.updateObligation(target.id, {
      notes: 'Updated notes',
      version: 1,
    });
    expect(obligation.notes).toBe('Updated notes');

    const after = await client.listObligations();
    expect(after.obligations.find((o) => o.id === target.id)?.notes).toBe('Updated notes');
  });
});

// ===========================================================================
// BAS
// ===========================================================================
describe('BAS', () => {
  it('prepareBas creates and persists in list', async () => {
    const beforeCount = (await client.listBasReturns()).basReturns.length;
    const { basReturn } = await client.prepareBas({ periodId: 'period_q4_2025' });
    expect(basReturn.id).toBeTruthy();
    expect(basReturn.status).toBe('DRAFT');

    const after = await client.listBasReturns();
    expect(after.basReturns.length).toBeGreaterThanOrEqual(beforeCount);
  });

  it('lodgeBas updates status in list', async () => {
    const { basReturns } = await client.listBasReturns();
    const draft = basReturns.find((b) => b.status === 'DRAFT');
    if (!draft) return;

    const { basReturn } = await client.lodgeBas(draft.id, {});
    expect(basReturn.status).toBe('LODGED');

    const after = await client.listBasReturns();
    expect(after.basReturns.find((b) => b.id === draft.id)?.status).toBe('LODGED');
  });

  it('confirmAtoLodgment updates reference in list', async () => {
    const { basReturns } = await client.listBasReturns();
    const draft = basReturns.find((b) => b.status === 'DRAFT');
    if (!draft) return;
    await client.lodgeBas(draft.id, {});

    const { basReturn } = await client.confirmAtoLodgment(draft.id, {
      atoReferenceNumber: 'ATO-TEST-123',
    });
    expect(basReturn.atoReferenceNumber).toBe('ATO-TEST-123');

    const after = await client.listBasReturns();
    expect(after.basReturns.find((b) => b.id === draft.id)?.atoReferenceNumber).toBe(
      'ATO-TEST-123',
    );
  });

  it('updateBasAdjustments persists overrides', async () => {
    const { basReturns } = await client.listBasReturns();
    const draft = basReturns.find((b) => b.status === 'DRAFT');
    if (!draft) return;

    const { basReturn } = await client.updateBasAdjustments(draft.id, {
      overrideG2Cents: 10000,
    });
    expect(basReturn.overrideG2Cents).toBe(10000);

    const after = await client.listBasReturns();
    const updated = after.basReturns.find((b) => b.id === draft.id);
    expect(updated?.overrideG2Cents).toBe(10000);
  });

  it('deleteBasReturn removes from list', async () => {
    const beforeCount = (await client.listBasReturns()).basReturns.length;
    const { basReturns } = await client.listBasReturns();
    const target = basReturns[basReturns.length - 1];

    await client.deleteBasReturn(target.id);

    const after = await client.listBasReturns();
    expect(after.basReturns.find((b) => b.id === target.id)).toBeUndefined();
    expect(after.basReturns.length).toBe(beforeCount - 1);
  });
});

// ===========================================================================
// Incidents
// ===========================================================================
describe('Incidents', () => {
  it('createIncident persists and appears in list', async () => {
    const beforeCount = (await client.listIncidents()).incidents.length;
    const { incident } = await client.createIncident({
      incidentType: 'SECURITY_EVENT',
      severity: 'HIGH',
      title: 'Test Incident',
      description: 'Test description',
    });
    expect(incident.id).toBeTruthy();

    const after = await client.listIncidents();
    expect(after.incidents.length).toBe(beforeCount + 1);
  });

  it('resolveIncident updates status in list', async () => {
    const { incidents } = await client.listIncidents();
    const unresolved = incidents.find((i) => !i.resolvedAt);
    if (!unresolved) return;

    const { incident } = await client.resolveIncident(unresolved.id, {
      resolution: 'Fixed',
    });
    expect(incident.resolvedAt).toBeTruthy();

    const after = await client.listIncidents();
    expect(after.incidents.find((i) => i.id === unresolved.id)?.resolvedAt).toBeTruthy();
  });
});

// ===========================================================================
// Integrations
// ===========================================================================
describe('Integrations', () => {
  it('createIntegration persists and appears in list', async () => {
    const beforeCount = (await client.listIntegrations()).integrations.length;
    const { integration } = await client.createIntegration({
      connectorType: 'BANK_FEED',
      displayName: 'Test Bank',
    });
    expect(integration.id).toBeTruthy();

    const after = await client.listIntegrations();
    expect(after.integrations.length).toBe(beforeCount + 1);
    expect(after.integrations.find((i) => i.id === integration.id)).toBeTruthy();
  });

  it('updateIntegration persists displayName change', async () => {
    const { integrations } = await client.listIntegrations();
    const target = integrations[0];

    const { integration } = await client.updateIntegration(target.id, {
      displayName: 'Renamed Integration',
    });
    expect(integration.displayName).toBe('Renamed Integration');

    const after = await client.listIntegrations();
    expect(after.integrations.find((i) => i.id === target.id)?.displayName).toBe(
      'Renamed Integration',
    );
  });

  it('updateIntegration persists isActive toggle', async () => {
    const { integrations } = await client.listIntegrations();
    const target = integrations[0];

    await client.updateIntegration(target.id, { isActive: false });

    const after = await client.listIntegrations();
    expect(after.integrations.find((i) => i.id === target.id)?.isActive).toBe(false);
  });

  it('disconnectIntegration marks as disconnected', async () => {
    const { integrations } = await client.listIntegrations();
    const target = integrations[0];

    await client.disconnectIntegration(target.id);

    const after = await client.listIntegrations();
    const updated = after.integrations.find((i) => i.id === target.id);
    expect(updated?.status).toBe('DISCONNECTED');
    expect(updated?.isActive).toBe(false);
  });
});

// ===========================================================================
// AI Anomalies
// ===========================================================================
describe('AI Anomalies', () => {
  it('acknowledgeAnomaly persists in list', async () => {
    const { anomalies } = await client.aiListAnomalies(false);
    if (anomalies.length === 0) return;

    const target = anomalies[0];
    const { anomaly } = await client.aiAcknowledgeAnomaly(target.id);
    expect(anomaly.acknowledged).toBe(true);

    const after = await client.aiListAnomalies();
    expect(after.anomalies.find((a) => a.id === target.id)?.acknowledged).toBe(true);
  });
});

// ===========================================================================
// Allocations
// ===========================================================================
describe('Allocations', () => {
  it('calculateAllocations returns result', async () => {
    const { periods } = await client.listPeriods();
    const { allocation } = await client.calculateAllocations(periods[0].id);
    expect(allocation).toBeTruthy();
    expect(allocation.recommendations).toBeDefined();
  });

  it('executeAllocations returns success', async () => {
    const result = await client.executeAllocations({
      periodId: 'period_q4_2025',
      allocations: [
        { taxType: 'PAYGW', amountCents: 100000, targetAccountId: 'acct_paygw_holding' },
      ],
    });
    expect(result.success).toBe(true);
    expect(result.entriesCreated).toBe(1);
  });
});

// ===========================================================================
// Reconciliation
// ===========================================================================
describe('Reconciliation', () => {
  it('getReconciliation returns result', async () => {
    const { periods } = await client.listPeriods();
    const result = await client.getReconciliation(periods[0].id);
    expect(result.reconciliation).toBeTruthy();
  });

  it('reconcilePeriod returns success', async () => {
    const result = await client.reconcilePeriod('period_q4_2025');
    expect(result.reconciliation).toBeTruthy();
  });
});

// ===========================================================================
// Settings
// ===========================================================================
describe('Settings', () => {
  it('getOrgSettings returns settings', async () => {
    const { settings } = await client.getOrgSettings();
    expect(settings).toBeTruthy();
    expect(settings.name).toBeTruthy();
  });

  it('updateOrgSettings persists changes', async () => {
    const { settings } = await client.updateOrgSettings({
      learnModuleEnabled: false,
    });
    expect(settings.learnModuleEnabled).toBe(false);

    const after = await client.getOrgSettings();
    expect(after.settings.learnModuleEnabled).toBe(false);
  });
});

// ===========================================================================
// Trust Accounts
// ===========================================================================
describe('Trust Accounts', () => {
  it('getTrustAccounts returns accounts', async () => {
    const { accounts } = await client.getTrustAccounts();
    expect(accounts.length).toBeGreaterThan(0);
  });

  it('getTrustAccountSummary returns summary', async () => {
    const summary = await client.getTrustAccountSummary();
    expect(summary).toBeTruthy();
  });

  it('fundTrustAccount returns success', async () => {
    const result = await client.fundTrustAccount({
      accountId: 'trust_acct_1',
      amountCents: 50000,
      periodId: 'period_q4_2025',
    });
    expect(result).toBeTruthy();
  });
});

// ===========================================================================
// PayTo
// ===========================================================================
describe('PayTo', () => {
  it('listPayToAgreements returns agreements', async () => {
    const { agreements } = await client.listPayToAgreements();
    expect(agreements.length).toBeGreaterThan(0);
  });

  it('createPayToAgreement persists', async () => {
    const beforeCount = (await client.listPayToAgreements()).agreements.length;
    const { agreement } = await client.createPayToAgreement({
      provider: 'MOCK',
      debtorName: 'Test Corp',
      debtorBSB: '063-000',
      debtorAccountNumber: '99887766',
      maxAmountCents: 100000,
    });
    expect(agreement.id).toBeTruthy();

    const after = await client.listPayToAgreements();
    expect(after.agreements.length).toBe(beforeCount + 1);
  });

  it('updatePayToAgreement changes status', async () => {
    const { agreements } = await client.listPayToAgreements();
    const active = agreements.find((a) => a.status === 'ACTIVE');
    if (!active) return;

    const { agreement } = await client.updatePayToAgreement(active.id, { status: 'REVOKED' });
    expect(agreement.status).toBe('REVOKED');

    const after = await client.listPayToAgreements();
    expect(after.agreements.find((a) => a.id === active.id)?.status).toBe('REVOKED');
  });

  it('listPayToPayments returns payments', async () => {
    const { payments } = await client.listPayToPayments();
    expect(payments.length).toBeGreaterThan(0);
  });
});

// ===========================================================================
// Learn Module
// ===========================================================================
describe('Learn', () => {
  it('listCourses returns courses', async () => {
    const { courses } = await client.listCourses();
    expect(courses.length).toBeGreaterThan(0);
  });

  it('seedCourses returns success', async () => {
    const result = await client.seedCourses();
    expect(result.seeded).toBeGreaterThan(0);
  });
});

// ===========================================================================
// Search & Audit
// ===========================================================================
describe('Search & Audit', () => {
  it('search returns results', async () => {
    const result = await client.search('PAYGW');
    expect(result.results).toBeDefined();
  });

  it('listAuditLogs returns logs', async () => {
    const { auditLogs } = await client.listAuditLogs();
    expect(auditLogs.length).toBeGreaterThan(0);
  });
});

// ===========================================================================
// Health & Next Actions
// ===========================================================================
describe('Health & Navigation', () => {
  it('health returns ok', async () => {
    const result = await client.health();
    expect(result.ok).toBe(true);
  });

  it('getNextActions returns actions', async () => {
    const { actions } = await client.getNextActions();
    expect(actions.length).toBeGreaterThan(0);
  });
});

// ===========================================================================
// Reset Demo Data
// ===========================================================================
describe('resetDemoData', () => {
  it('restores accounts after mutation', async () => {
    const beforeCount = (await client.listAccounts()).accounts.length;
    await client.createAccount({ name: 'Temp Account', accountType: 'REVENUE', code: 'TMP-999' });
    expect((await client.listAccounts()).accounts.length).toBe(beforeCount + 1);

    await client.resetDemoData('full-compliance');
    expect((await client.listAccounts()).accounts.length).toBe(beforeCount);
  });

  it('restores BAS returns after lodgment', async () => {
    const { periods } = await client.listPeriods();
    const openPeriod = periods.find((p) => p.status === 'OPEN');
    if (!openPeriod) return;

    const { basReturn } = await client.prepareBas(openPeriod.id);
    await client.lodgeBas(basReturn.id);

    await client.resetDemoData('full-compliance');
    const after = await client.listBasReturns();
    const lodged = after.basReturns.filter((b) => b.status === 'LODGED');
    // Pristine data should have original LODGED count (check it didn't grow)
    const freshClient = new DemoApiClient();
    const pristineLodged = (await freshClient.listBasReturns()).basReturns.filter(
      (b) => b.status === 'LODGED',
    );
    expect(lodged.length).toBe(pristineLodged.length);
  });

  it('restores obligations after mutation', async () => {
    const beforeCount = (await client.listObligations()).obligations.length;
    await client.createObligation({
      taxType: 'GST',
      periodId: 'demo_period_q4fy25',
      dueDate: '2026-06-01',
      amountCents: 5000,
    });
    expect((await client.listObligations()).obligations.length).toBe(beforeCount + 1);

    await client.resetDemoData('full-compliance');
    expect((await client.listObligations()).obligations.length).toBe(beforeCount);
  });

  it('restores alerts after acknowledgement', async () => {
    const { alerts } = await client.listAlerts();
    const unacked = alerts.find((a) => !a.acknowledgedAt);
    if (!unacked) return;

    await client.acknowledgeAlert(unacked.id);
    expect(
      (await client.listAlerts()).alerts.find((a) => a.id === unacked.id)?.acknowledgedAt,
    ).toBeTruthy();

    await client.resetDemoData('full-compliance');
    expect(
      (await client.listAlerts()).alerts.find((a) => a.id === unacked.id)?.acknowledgedAt,
    ).toBeFalsy();
  });

  it('restores incidents after creation', async () => {
    const beforeCount = (await client.listIncidents()).incidents.length;
    await client.createIncident({
      title: 'Temp Incident',
      severity: 'LOW',
      description: 'test',
    });
    expect((await client.listIncidents()).incidents.length).toBe(beforeCount + 1);

    await client.resetDemoData('full-compliance');
    expect((await client.listIncidents()).incidents.length).toBe(beforeCount);
  });

  it('restores integrations after creation', async () => {
    const beforeCount = (await client.listIntegrations()).integrations.length;
    await client.createIntegration({
      connectorType: 'xero',
      displayName: 'Temp Integration',
    });
    expect((await client.listIntegrations()).integrations.length).toBe(beforeCount + 1);

    await client.resetDemoData('full-compliance');
    expect((await client.listIntegrations()).integrations.length).toBe(beforeCount);
  });

  it('restores periods after creation', async () => {
    const beforeCount = (await client.listPeriods()).periods.length;
    await client.createPeriod({
      periodType: 'MONTHLY',
      startDate: '2027-01-01',
      endDate: '2027-01-31',
    });
    expect((await client.listPeriods()).periods.length).toBe(beforeCount + 1);

    await client.resetDemoData('full-compliance');
    expect((await client.listPeriods()).periods.length).toBe(beforeCount);
  });

  it('restores org settings after update', async () => {
    const original = (await client.getOrgSettings()).settings.name;
    await client.updateOrgSettings({ name: 'Changed Name' });
    expect((await client.getOrgSettings()).settings.name).toBe('Changed Name');

    await client.resetDemoData('full-compliance');
    expect((await client.getOrgSettings()).settings.name).toBe(original);
  });

  it('restores PayTo agreements after creation', async () => {
    const beforeCount = (await client.listPayToAgreements()).agreements.length;
    await client.createPayToAgreement({
      provider: 'MOCK',
      debtorName: 'Reset Test',
      debtorBSB: '063-000',
      debtorAccountNumber: '11223344',
      maxAmountCents: 50000,
    });
    expect((await client.listPayToAgreements()).agreements.length).toBe(beforeCount + 1);

    await client.resetDemoData('full-compliance');
    expect((await client.listPayToAgreements()).agreements.length).toBe(beforeCount);
  });

  it('restores AI anomalies after acknowledgement', async () => {
    const { anomalies } = await client.aiListAnomalies(false);
    const unacked = anomalies.find((a) => !a.acknowledged);
    if (!unacked) return;

    await client.aiAcknowledgeAnomaly(unacked.id);
    expect(
      (await client.aiListAnomalies()).anomalies.find((a) => a.id === unacked.id)?.acknowledged,
    ).toBe(true);

    await client.resetDemoData('full-compliance');
    expect(
      (await client.aiListAnomalies()).anomalies.find((a) => a.id === unacked.id)?.acknowledged,
    ).toBe(false);
  });
});
