// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Workflow Status Service
 *
 * Aggregates data from 6 sub-services into a single workflow status response,
 * enabling the frontend to load the BAS workflow page with a single API call
 * instead of 6 parallel calls.
 *
 * Returns: integration count, period info, ledger summary, allocation gaps,
 * reconciliation status, BAS fields, and upcoming obligations.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';

export type WorkflowReadiness = 'NOT_STARTED' | 'IN_PROGRESS' | 'READY' | 'COMPLETE';

export interface WorkflowStepStatus {
  status: 'complete' | 'current' | 'pending';
  detail: string;
}

export interface WorkflowStatusResponse {
  readiness: WorkflowReadiness;
  periodId: string | null;
  period: {
    id: string;
    periodType: string;
    startDate: string;
    endDate: string;
    status: string;
  } | null;

  // Step 1: Ingest
  integrations: {
    connectedCount: number;
    hasSynced: boolean;
    entryCount: number;
  };

  // Step 2: Review & Allocate
  ledger: {
    entryCount: number;
    totalDebitsCents: number;
    totalCreditsCents: number;
  };
  allocation: {
    totalExpectedCents: number;
    totalAllocatedCents: number;
    totalGapCents: number;
    isComplete: boolean;
  } | null;

  // Step 3: Reconcile
  reconciliation: {
    status: 'BALANCED' | 'UNBALANCED' | 'NOT_RUN';
    totalVarianceCents: number;
    topVariances: Array<{
      taxType: string;
      varianceCents: number;
      status: string;
    }>;
  };

  // Step 4: BAS
  bas: {
    id: string;
    status: string;
    totalPayableCents: number;
    gstPayableCents: number;
    w4TotalPAYGWCents: number;
    label1AGSTOnSalesCents: number;
    label1BGSTPurchasesCents: number;
    t9InstalmentAmountCents: number;
    atoReferenceNumber: string | null;
  } | null;

  // Step 5: Obligations
  obligation: {
    id: string;
    obligationType: string;
    dueDate: string;
    status: string;
    daysUntilDue: number;
    isOverdue: boolean;
  } | null;

  // Derived step statuses
  steps: [
    WorkflowStepStatus,
    WorkflowStepStatus,
    WorkflowStepStatus,
    WorkflowStepStatus,
    WorkflowStepStatus,
  ];
}

export class BasWorkflowService {
  constructor(private prisma: PrismaClient) {}

  async getWorkflowStatus(
    organisationId: string,
    periodId?: string,
  ): Promise<WorkflowStatusResponse> {
    // Find the target period
    const period = periodId
      ? await this.prisma.period.findFirst({
          where: { id: periodId, organisationId },
        })
      : await this.prisma.period.findFirst({
          where: { organisationId, status: { in: ['OPEN', 'LOCKED'] } },
          orderBy: { startDate: 'desc' },
        });

    // Gather all data in parallel
    const [integrations, ledgerEntries, allocationResult, reconciliation, basReturn, obligation] =
      await Promise.all([
        // Integrations
        (this.prisma as any).connectorIntegration.findMany({
          where: { organisationId, status: 'CONNECTED' },
          select: { id: true },
        }),

        // Ledger entries for period
        period
          ? this.prisma.ledgerEntry.findMany({
              where: { organisationId, periodId: period.id },
              select: { id: true, amountCents: true },
            })
          : Promise.resolve([]),

        // Allocation
        period ? this.getLatestAllocation(organisationId, period.id) : Promise.resolve(null),

        // Reconciliation
        period ? this.getLatestReconciliation(organisationId, period.id) : Promise.resolve(null),

        // BAS return
        period
          ? this.prisma.basReturn.findFirst({
              where: { organisationId, periodId: period.id },
              orderBy: { createdAt: 'desc' },
            })
          : Promise.resolve(null),

        // Next BAS obligation
        this.prisma.obligation.findFirst({
          where: {
            organisationId,
            obligationType: 'BAS_LODGMENT' as any,
            status: { in: ['PENDING', 'OVERDUE'] },
            ...(period ? { periodId: period.id } : {}),
          },
          orderBy: { dueDate: 'asc' },
        }),
      ]);

    const entryCount = ledgerEntries.length;
    const totalDebitsCents = ledgerEntries
      .filter((e: any) => e.amountCents > 0)
      .reduce((sum: number, e: any) => sum + e.amountCents, 0);
    const totalCreditsCents = ledgerEntries
      .filter((e: any) => e.amountCents < 0)
      .reduce((sum: number, e: any) => sum + Math.abs(e.amountCents), 0);

    const hasIntegrations = integrations.length > 0;
    const hasSynced = hasIntegrations && entryCount > 0;
    const hasBasPrepared = !!basReturn;
    const hasBasLodged = basReturn?.status === 'LODGED' || basReturn?.status === 'PAID';
    const hasReconciled = reconciliation?.status === 'BALANCED';
    const isAllocationComplete =
      hasBasPrepared || (allocationResult !== null && allocationResult.totalGapCents === 0);

    // Derive step statuses
    const steps = this.deriveSteps({
      hasIntegrations,
      hasSynced,
      hasCurrentPeriod: !!period,
      hasReviewAllocateComplete: isAllocationComplete,
      hasReconciled,
      hasBasPrepared,
      hasBasAccepted: hasBasLodged,
      hasBasLodged,
    });

    // Derive readiness
    const completedCount = steps.filter((s) => s.status === 'complete').length;
    let readiness: WorkflowReadiness;
    if (completedCount === 5) readiness = 'COMPLETE';
    else if (completedCount >= 3) readiness = 'READY';
    else if (completedCount >= 1) readiness = 'IN_PROGRESS';
    else readiness = 'NOT_STARTED';

    // Obligation with days calculation
    const obligationData = obligation
      ? {
          id: obligation.id,
          obligationType: obligation.obligationType,
          dueDate: obligation.dueDate.toISOString(),
          status: obligation.status,
          daysUntilDue: Math.ceil(
            (obligation.dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
          ),
          isOverdue: obligation.status === 'OVERDUE' || obligation.dueDate.getTime() < Date.now(),
        }
      : null;

    return {
      readiness,
      periodId: period?.id ?? null,
      period: period
        ? {
            id: period.id,
            periodType: period.periodType,
            startDate: period.startDate.toISOString(),
            endDate: period.endDate.toISOString(),
            status: period.status,
          }
        : null,
      integrations: {
        connectedCount: integrations.length,
        hasSynced,
        entryCount,
      },
      ledger: {
        entryCount,
        totalDebitsCents,
        totalCreditsCents,
      },
      allocation: allocationResult
        ? {
            totalExpectedCents: allocationResult.totalExpectedCents,
            totalAllocatedCents: allocationResult.totalAllocatedCents,
            totalGapCents: allocationResult.totalGapCents,
            isComplete: allocationResult.totalGapCents === 0,
          }
        : null,
      reconciliation: reconciliation
        ? {
            status: reconciliation.status as 'BALANCED' | 'UNBALANCED',
            totalVarianceCents: reconciliation.totalVarianceCents,
            topVariances: reconciliation.topVariances,
          }
        : { status: 'NOT_RUN', totalVarianceCents: 0, topVariances: [] },
      bas: basReturn
        ? {
            id: basReturn.id,
            status: basReturn.status,
            totalPayableCents: basReturn.totalPayableCents,
            gstPayableCents: basReturn.gstPayableCents,
            w4TotalPAYGWCents: basReturn.w4TotalPAYGWCents,
            label1AGSTOnSalesCents: basReturn.label1AGSTOnSalesCents,
            label1BGSTPurchasesCents: basReturn.label1BGSTPurchasesCents,
            t9InstalmentAmountCents: basReturn.t9InstalmentAmountCents,
            atoReferenceNumber: basReturn.atoReferenceNumber,
          }
        : null,
      obligation: obligationData,
      steps,
    };
  }

  private async getLatestAllocation(
    _organisationId: string,
    periodId: string,
  ): Promise<{
    totalExpectedCents: number;
    totalAllocatedCents: number;
    totalGapCents: number;
  } | null> {
    const snapshot = await (this.prisma as any).periodSnapshot.findFirst({
      where: { periodId, type: 'ALLOCATION' },
      orderBy: { capturedAt: 'desc' },
    });
    if (!snapshot?.data) return null;
    const data = snapshot.data as Record<string, unknown>;
    return {
      totalExpectedCents: (data.totalExpectedCents as number) ?? 0,
      totalAllocatedCents: (data.totalAllocatedCents as number) ?? 0,
      totalGapCents: (data.totalGapCents as number) ?? 0,
    };
  }

  private async getLatestReconciliation(
    _organisationId: string,
    periodId: string,
  ): Promise<{
    status: string;
    totalVarianceCents: number;
    topVariances: Array<{ taxType: string; varianceCents: number; status: string }>;
  } | null> {
    const snapshot = await (this.prisma as any).periodSnapshot.findFirst({
      where: { periodId, type: 'RECONCILIATION' },
      orderBy: { capturedAt: 'desc' },
    });
    if (!snapshot?.data) return null;
    const data = snapshot.data as Record<string, unknown>;
    const variances = (data.variances as Array<Record<string, unknown>>) ?? [];
    return {
      status: (data.status as string) ?? 'UNBALANCED',
      totalVarianceCents: (data.totalVarianceCents as number) ?? 0,
      topVariances: variances.slice(0, 3).map((v) => ({
        taxType: (v.taxType as string) ?? '',
        varianceCents: (v.varianceCents as number) ?? 0,
        status: (v.status as string) ?? 'UNKNOWN',
      })),
    };
  }

  private deriveSteps(inputs: {
    hasIntegrations: boolean;
    hasSynced: boolean;
    hasCurrentPeriod: boolean;
    hasReviewAllocateComplete: boolean;
    hasReconciled: boolean;
    hasBasPrepared: boolean;
    hasBasAccepted: boolean;
    hasBasLodged: boolean;
  }): [
    WorkflowStepStatus,
    WorkflowStepStatus,
    WorkflowStepStatus,
    WorkflowStepStatus,
    WorkflowStepStatus,
  ] {
    const {
      hasIntegrations,
      hasSynced,
      hasCurrentPeriod,
      hasReviewAllocateComplete,
      hasReconciled,
      hasBasPrepared,
      hasBasAccepted,
      hasBasLodged,
    } = inputs;

    const s1Status =
      hasIntegrations && hasSynced ? 'complete' : hasIntegrations ? 'current' : 'pending';
    const s1: WorkflowStepStatus = {
      status: s1Status,
      detail:
        s1Status === 'complete'
          ? 'Integrations connected and synced'
          : hasIntegrations
            ? 'Connected — awaiting data sync'
            : 'No integrations connected',
    };

    const s2Status: 'complete' | 'current' | 'pending' =
      s1.status !== 'complete'
        ? 'pending'
        : hasCurrentPeriod && hasReviewAllocateComplete
          ? 'complete'
          : hasCurrentPeriod
            ? 'current'
            : 'pending';
    const s2: WorkflowStepStatus = {
      status: s2Status,
      detail:
        s2Status === 'complete'
          ? 'Transactions reviewed and allocated'
          : s2Status === 'current'
            ? 'Review transactions and allocate taxes'
            : 'Waiting for data import',
    };

    const s3Status: 'complete' | 'current' | 'pending' =
      s2.status !== 'complete'
        ? 'pending'
        : hasReconciled || hasBasPrepared
          ? 'complete'
          : 'current';
    const s3: WorkflowStepStatus = {
      status: s3Status,
      detail:
        s3Status === 'complete'
          ? hasReconciled
            ? 'Reconciliation balanced'
            : 'Reconciliation complete'
          : s3Status === 'current'
            ? 'Reconciliation pending'
            : 'Waiting for review completion',
    };

    const s4Status: 'complete' | 'current' | 'pending' =
      s3.status !== 'complete'
        ? 'pending'
        : hasBasAccepted || hasBasLodged
          ? 'complete'
          : hasBasPrepared
            ? 'current'
            : 'pending';
    const s4: WorkflowStepStatus = {
      status: s4Status,
      detail:
        s4Status === 'complete'
          ? 'BAS accepted'
          : s4Status === 'current'
            ? 'BAS prepared — review and accept'
            : hasBasPrepared
              ? 'BAS prepared'
              : 'Waiting for reconciliation',
    };

    const s5Status: 'complete' | 'current' | 'pending' =
      s4.status !== 'complete' ? 'pending' : hasBasLodged ? 'complete' : 'current';
    const s5: WorkflowStepStatus = {
      status: s5Status,
      detail:
        s5Status === 'complete'
          ? 'BAS lodged'
          : s5Status === 'current'
            ? 'Ready to lodge'
            : 'Waiting for BAS acceptance',
    };

    return [s1, s2, s3, s4, s5];
  }
}
