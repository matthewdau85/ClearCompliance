// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AlertGeneratorService } from './alertGeneratorService.js';

const mockPrisma = {
  period: { findMany: vi.fn() },
  obligation: { findMany: vi.fn() },
  ledgerEntry: { findMany: vi.fn() },
  connectorIntegration: { findMany: vi.fn() },
  connectorSyncLog: { findMany: vi.fn() },
  alert: { findFirst: vi.fn(), create: vi.fn() },
} as any;

describe('AlertGeneratorService', () => {
  let service: AlertGeneratorService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AlertGeneratorService(mockPrisma);
  });

  describe('checkReconciliationVariances', () => {
    it('should generate CRITICAL alert for >5% variance', async () => {
      mockPrisma.period.findMany.mockResolvedValue([
        { id: 'p1', startDate: new Date(), endDate: new Date() },
      ]);
      mockPrisma.obligation.findMany.mockResolvedValue([{ amountCents: 100000 }]);
      // 10% variance: ledger=110000, obligation=100000
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([{ amountCents: 110000 }]);

      const alerts = await service.checkReconciliationVariances('org-1');

      expect(alerts).toHaveLength(1);
      expect(alerts[0].severity).toBe('CRITICAL');
      expect(alerts[0].alertType).toBe('RECONCILIATION_VARIANCE');
    });

    it('should generate ERROR alert for >2% variance', async () => {
      mockPrisma.period.findMany.mockResolvedValue([
        { id: 'p1', startDate: new Date(), endDate: new Date() },
      ]);
      mockPrisma.obligation.findMany.mockResolvedValue([{ amountCents: 100000 }]);
      // 3% variance
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([{ amountCents: 103000 }]);

      const alerts = await service.checkReconciliationVariances('org-1');

      expect(alerts).toHaveLength(1);
      expect(alerts[0].severity).toBe('ERROR');
    });

    it('should generate WARNING alert for >1% variance', async () => {
      mockPrisma.period.findMany.mockResolvedValue([
        { id: 'p1', startDate: new Date(), endDate: new Date() },
      ]);
      mockPrisma.obligation.findMany.mockResolvedValue([{ amountCents: 100000 }]);
      // 1.5% variance
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([{ amountCents: 101500 }]);

      const alerts = await service.checkReconciliationVariances('org-1');

      expect(alerts).toHaveLength(1);
      expect(alerts[0].severity).toBe('WARNING');
    });

    it('should NOT alert for <=1% variance', async () => {
      mockPrisma.period.findMany.mockResolvedValue([
        { id: 'p1', startDate: new Date(), endDate: new Date() },
      ]);
      mockPrisma.obligation.findMany.mockResolvedValue([{ amountCents: 100000 }]);
      mockPrisma.ledgerEntry.findMany.mockResolvedValue([{ amountCents: 100500 }]);

      const alerts = await service.checkReconciliationVariances('org-1');

      expect(alerts).toHaveLength(0);
    });

    it('should skip periods with no obligations', async () => {
      mockPrisma.period.findMany.mockResolvedValue([
        { id: 'p1', startDate: new Date(), endDate: new Date() },
      ]);
      mockPrisma.obligation.findMany.mockResolvedValue([]);

      const alerts = await service.checkReconciliationVariances('org-1');
      expect(alerts).toHaveLength(0);
    });
  });

  describe('checkOverdueObligations', () => {
    it('should generate ERROR for past-due obligations', async () => {
      const pastDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      mockPrisma.obligation.findMany.mockResolvedValue([
        {
          id: 'obl-1',
          periodId: 'p1',
          obligationType: 'BAS_LODGMENT',
          status: 'PENDING',
          dueDate: pastDate,
        },
      ]);

      const alerts = await service.checkOverdueObligations('org-1');

      expect(alerts).toHaveLength(1);
      expect(alerts[0].severity).toBe('ERROR');
      expect(alerts[0].title).toContain('overdue');
    });

    it('should generate WARNING for obligations due within 7 days', async () => {
      const soonDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      mockPrisma.obligation.findMany.mockResolvedValue([
        {
          id: 'obl-2',
          periodId: 'p1',
          obligationType: 'SUPER_PAYMENT',
          status: 'PENDING',
          dueDate: soonDate,
        },
      ]);

      const alerts = await service.checkOverdueObligations('org-1');

      expect(alerts).toHaveLength(1);
      expect(alerts[0].severity).toBe('WARNING');
      expect(alerts[0].title).toContain('due soon');
    });

    it('should return empty when no pending obligations due soon', async () => {
      mockPrisma.obligation.findMany.mockResolvedValue([]);

      const alerts = await service.checkOverdueObligations('org-1');
      expect(alerts).toHaveLength(0);
    });
  });

  describe('checkConnectorFailures', () => {
    it('should generate ERROR for 3+ consecutive failures', async () => {
      mockPrisma.connectorIntegration.findMany.mockResolvedValue([
        { id: 'c1', name: 'Xero', connectorType: 'ACCOUNTING_SOFTWARE' },
      ]);
      mockPrisma.connectorSyncLog.findMany.mockResolvedValue([
        { id: 's1', status: 'FAILED' },
        { id: 's2', status: 'FAILED' },
        { id: 's3', status: 'FAILED' },
      ]);

      const alerts = await service.checkConnectorFailures('org-1');

      expect(alerts).toHaveLength(1);
      expect(alerts[0].alertType).toBe('MISSING_EVIDENCE');
      expect(alerts[0].severity).toBe('ERROR');
    });

    it('should NOT alert when latest sync succeeded', async () => {
      mockPrisma.connectorIntegration.findMany.mockResolvedValue([
        { id: 'c1', name: 'Xero', connectorType: 'ACCOUNTING_SOFTWARE' },
      ]);
      mockPrisma.connectorSyncLog.findMany.mockResolvedValue([
        { id: 's1', status: 'SUCCESS' },
        { id: 's2', status: 'FAILED' },
        { id: 's3', status: 'FAILED' },
      ]);

      const alerts = await service.checkConnectorFailures('org-1');
      expect(alerts).toHaveLength(0);
    });

    it('should NOT alert when fewer than 3 sync logs', async () => {
      mockPrisma.connectorIntegration.findMany.mockResolvedValue([
        { id: 'c1', name: 'Xero', connectorType: 'ACCOUNTING_SOFTWARE' },
      ]);
      mockPrisma.connectorSyncLog.findMany.mockResolvedValue([
        { id: 's1', status: 'FAILED' },
        { id: 's2', status: 'FAILED' },
      ]);

      const alerts = await service.checkConnectorFailures('org-1');
      expect(alerts).toHaveLength(0);
    });
  });

  describe('evaluate (full pipeline)', () => {
    it('should run all checks and persist new alerts', async () => {
      // Setup: no periods (skip variance), one overdue obligation, no connectors
      mockPrisma.period.findMany.mockResolvedValue([]);
      const pastDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      mockPrisma.obligation.findMany.mockResolvedValue([
        {
          id: 'obl-1',
          periodId: 'p1',
          obligationType: 'BAS_LODGMENT',
          status: 'PENDING',
          dueDate: pastDate,
        },
      ]);
      mockPrisma.connectorIntegration.findMany.mockResolvedValue([]);

      // No existing alerts (dedup check)
      mockPrisma.alert.findFirst.mockResolvedValue(null);
      mockPrisma.alert.create.mockResolvedValue({ id: 'alert-1' });

      const result = await service.evaluate('org-1');

      expect(result.alertsGenerated).toBe(1);
      expect(result.alertsSkipped).toBe(0);
      expect(result.breakdown.overdueObligation).toBe(1);
      expect(mockPrisma.alert.create).toHaveBeenCalledTimes(1);
    });

    it('should skip duplicate alerts (deduplication)', async () => {
      mockPrisma.period.findMany.mockResolvedValue([]);
      const pastDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      mockPrisma.obligation.findMany.mockResolvedValue([
        {
          id: 'obl-1',
          periodId: 'p1',
          obligationType: 'BAS_LODGMENT',
          status: 'PENDING',
          dueDate: pastDate,
        },
      ]);
      mockPrisma.connectorIntegration.findMany.mockResolvedValue([]);

      // Existing unacknowledged alert found
      mockPrisma.alert.findFirst.mockResolvedValue({ id: 'existing-alert' });

      const result = await service.evaluate('org-1');

      expect(result.alertsGenerated).toBe(0);
      expect(result.alertsSkipped).toBe(1);
      expect(mockPrisma.alert.create).not.toHaveBeenCalled();
    });

    it('should return zero counts when no issues found', async () => {
      mockPrisma.period.findMany.mockResolvedValue([]);
      mockPrisma.obligation.findMany.mockResolvedValue([]);
      mockPrisma.connectorIntegration.findMany.mockResolvedValue([]);

      const result = await service.evaluate('org-1');

      expect(result.alertsGenerated).toBe(0);
      expect(result.alertsSkipped).toBe(0);
    });
  });
});
