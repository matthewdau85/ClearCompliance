// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Automated Alert Generator (Phase 7 / Control C7)
 *
 * Evaluates reconciliation variances, overdue obligations, and connector
 * failures to automatically generate compliance alerts.
 *
 * Alert Generation Rules:
 * - Variance > 5%  → RECONCILIATION_VARIANCE / CRITICAL
 * - Variance > 2%  → RECONCILIATION_VARIANCE / ERROR
 * - Variance > 1%  → RECONCILIATION_VARIANCE / WARNING
 * - Obligation due in <=7 days, PENDING → OVERDUE_OBLIGATION / WARNING
 * - Obligation past due, PENDING → OVERDUE_OBLIGATION / ERROR
 * - 3+ consecutive connector FAILED → MISSING_EVIDENCE / ERROR
 *
 * Deduplication: one alert per (alertType, periodId/obligationId, ruleId)
 * per evaluation. Existing unacknowledged alerts are not duplicated.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';

/** Result of evaluating all alert rules for an organisation */
export interface AlertEvaluationResult {
  /** Total alerts generated (new only, not duplicates) */
  alertsGenerated: number;
  /** Total alerts skipped (already existed unacknowledged) */
  alertsSkipped: number;
  /** Breakdown by alert type */
  breakdown: {
    reconciliationVariance: number;
    overdueObligation: number;
    missingEvidence: number;
  };
}

/** Individual generated alert data */
export interface GeneratedAlert {
  alertType: string;
  severity: string;
  title: string;
  description: string;
  periodId?: string;
  ruleId: string;
  evidence?: Record<string, unknown>;
}

export class AlertGeneratorService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Evaluate all alert rules for an organisation.
   *
   * Runs reconciliation variance, overdue obligation, and connector
   * failure checks. Creates alerts for any violations found, with
   * deduplication to prevent alert storms.
   */
  async evaluate(organisationId: string): Promise<AlertEvaluationResult> {
    const alerts: GeneratedAlert[] = [];

    // Run all checks in parallel
    const [varianceAlerts, obligationAlerts, connectorAlerts] = await Promise.all([
      this.checkReconciliationVariances(organisationId),
      this.checkOverdueObligations(organisationId),
      this.checkConnectorFailures(organisationId),
    ]);

    alerts.push(...varianceAlerts, ...obligationAlerts, ...connectorAlerts);

    // Deduplicate and persist
    let generated = 0;
    let skipped = 0;

    for (const alert of alerts) {
      const exists = await this.prisma.alert.findFirst({
        where: {
          organisationId,
          alertType: alert.alertType as any,
          ruleId: alert.ruleId,
          acknowledged: false,
          ...(alert.periodId && { periodId: alert.periodId }),
        },
      });

      if (exists) {
        skipped++;
        continue;
      }

      await this.prisma.alert.create({
        data: {
          organisationId,
          alertType: alert.alertType as any,
          severity: alert.severity as any,
          title: alert.title,
          description: alert.description,
          periodId: alert.periodId ?? null,
          ruleId: alert.ruleId,
          evidence: (alert.evidence ?? undefined) as any,
        },
      });
      generated++;
    }

    return {
      alertsGenerated: generated,
      alertsSkipped: skipped,
      breakdown: {
        reconciliationVariance: varianceAlerts.length,
        overdueObligation: obligationAlerts.length,
        missingEvidence: connectorAlerts.length,
      },
    };
  }

  /**
   * Check for reconciliation variances across open/locked periods.
   *
   * Compares ledger totals against expected amounts from obligations.
   * Variance thresholds: >5% CRITICAL, >2% ERROR, >1% WARNING.
   */
  async checkReconciliationVariances(organisationId: string): Promise<GeneratedAlert[]> {
    const alerts: GeneratedAlert[] = [];

    // Find periods with both obligations and ledger entries
    const periods = await this.prisma.period.findMany({
      where: {
        organisationId,
        status: { in: ['OPEN', 'LOCKED'] as any },
      },
      select: { id: true, startDate: true, endDate: true },
    });

    for (const period of periods) {
      // Get obligations for this period
      const obligations = await this.prisma.obligation.findMany({
        where: { organisationId, periodId: period.id },
      });

      if (obligations.length === 0) continue;

      // Get ledger entry totals for this period
      const entries = await this.prisma.ledgerEntry.findMany({
        where: { organisationId, periodId: period.id },
      });

      const ledgerTotal = entries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);
      const obligationTotal = obligations.reduce(
        (sum, o) => sum + Math.abs((o as any).amountCents ?? 0),
        0,
      );

      if (obligationTotal === 0) continue;

      const variancePercent = Math.abs(((ledgerTotal - obligationTotal) / obligationTotal) * 100);

      if (variancePercent > 1) {
        const severity =
          variancePercent > 5 ? 'CRITICAL' : variancePercent > 2 ? 'ERROR' : 'WARNING';

        alerts.push({
          alertType: 'RECONCILIATION_VARIANCE',
          severity,
          title: `Reconciliation variance ${variancePercent.toFixed(1)}%`,
          description:
            `Ledger total ($${(ledgerTotal / 100).toFixed(2)}) differs from obligation ` +
            `total ($${(obligationTotal / 100).toFixed(2)}) by ${variancePercent.toFixed(1)}%.`,
          periodId: period.id,
          ruleId: `RECON_VARIANCE_${period.id}`,
          evidence: {
            ledgerTotalCents: ledgerTotal,
            obligationTotalCents: obligationTotal,
            variancePercent: Math.round(variancePercent * 100) / 100,
          },
        });
      }
    }

    return alerts;
  }

  /**
   * Check for overdue or soon-due obligations.
   *
   * Rules:
   * - Past due + PENDING → ERROR
   * - Due within 7 days + PENDING → WARNING
   */
  async checkOverdueObligations(organisationId: string): Promise<GeneratedAlert[]> {
    const alerts: GeneratedAlert[] = [];
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Find pending obligations with due dates
    const obligations = await this.prisma.obligation.findMany({
      where: {
        organisationId,
        status: 'PENDING' as any,
        dueDate: { lte: sevenDaysFromNow },
      },
    });

    for (const obligation of obligations) {
      const dueDate = (obligation as any).dueDate as Date;
      const isPastDue = dueDate < now;

      alerts.push({
        alertType: 'OVERDUE_OBLIGATION',
        severity: isPastDue ? 'ERROR' : 'WARNING',
        title: isPastDue
          ? `Obligation overdue: ${(obligation as any).obligationType}`
          : `Obligation due soon: ${(obligation as any).obligationType}`,
        description: isPastDue
          ? `${(obligation as any).obligationType} obligation was due ${dueDate.toISOString().slice(0, 10)} and is still PENDING.`
          : `${(obligation as any).obligationType} obligation due ${dueDate.toISOString().slice(0, 10)} (within 7 days).`,
        periodId: obligation.periodId,
        ruleId: `OBLIGATION_DUE_${obligation.id}`,
        evidence: {
          obligationId: obligation.id,
          obligationType: (obligation as any).obligationType,
          dueDate: dueDate.toISOString(),
          isPastDue,
        },
      });
    }

    return alerts;
  }

  /**
   * Check for consecutive connector sync failures.
   *
   * Rule: 3+ consecutive FAILED sync logs for any connector → ERROR.
   */
  async checkConnectorFailures(organisationId: string): Promise<GeneratedAlert[]> {
    const alerts: GeneratedAlert[] = [];

    // Get all connectors for this org
    const connectors = await (this.prisma as any).connectorIntegration.findMany({
      where: { organisationId, isActive: true },
      select: { id: true, name: true, connectorType: true },
    });

    for (const connector of connectors) {
      // Get last 3 sync logs for this connector
      const syncLogs = await (this.prisma as any).connectorSyncLog.findMany({
        where: { organisationId, integrationId: connector.id },
        orderBy: { createdAt: 'desc' },
        take: 3,
      });

      // Check if all 3 are FAILED
      if (syncLogs.length >= 3 && syncLogs.every((log: any) => (log as any).status === 'FAILED')) {
        alerts.push({
          alertType: 'MISSING_EVIDENCE',
          severity: 'ERROR',
          title: `Connector sync failing: ${connector.name}`,
          description:
            `${connector.name} (${connector.connectorType}) has failed 3+ consecutive syncs. ` +
            'Evidence data may be missing or stale.',
          ruleId: `CONNECTOR_FAIL_${connector.id}`,
          evidence: {
            connectorId: connector.id,
            connectorType: connector.connectorType,
            failedSyncIds: syncLogs.map((l: any) => l.id),
          },
        });
      }
    }

    return alerts;
  }
}
