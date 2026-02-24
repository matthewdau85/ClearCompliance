/**
 * Payment Summary Service
 *
 * Generates PAYG Payment Summaries (income statements) for employees
 * at end of financial year. Supports STP Phase 2 FINALISATION events.
 *
 * Per ATO requirements, employers must provide employees with a payment
 * summary (or STP income statement) by 14 July each year.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { AuditLogService } from './auditLogService.js';

/** Employee payment summary data for a financial year */
export interface EmployeePaymentSummary {
  employeeId: string;
  employeeName: string;
  tfn?: string;
  abn?: string;
  financialYear: string; // e.g. "2025-26"
  periodStart: Date;
  periodEnd: Date;

  // Income
  grossPaymentsCents: number;
  allowancesCents: number;
  lumpSumPaymentsCents: number;
  employmentTerminationCents: number;

  // Deductions
  taxWithheldCents: number;
  totalReportableEmployerSuperCents: number;
  workplaceGivingCents: number;
  unionFeesCents: number;

  // FBT
  reportableFbtCents: number;
  reportableFbtExemptCents: number;

  // Summary
  totalGrossIncomeCents: number;
  totalDeductionsCents: number;
  netPaymentCents: number;

  // Metadata
  isFinalised: boolean;
  finalisedAt?: Date;
}

/** Payment summary generation request */
export interface PaymentSummaryRequest {
  organisationId: string;
  financialYear: string;
  periodIds: string[];
  actorUserId: string;
  requestId?: string;
}

/** Payment summary generation result */
export interface PaymentSummaryResult {
  financialYear: string;
  summaries: EmployeePaymentSummary[];
  totalEmployees: number;
  totalGrossPaymentsCents: number;
  totalTaxWithheldCents: number;
  generatedAt: Date;
  isFinalised: boolean;
}

export class PaymentSummaryService {
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Generate payment summaries for a financial year.
   *
   * Aggregates ledger entries across the specified periods to produce
   * per-employee income statements.
   *
   * Note: This is a framework implementation. Full STP Phase 2 integration
   * requires DSP registration with ATO (Phase 5 item 5.1h).
   */
  async generate(request: PaymentSummaryRequest): Promise<PaymentSummaryResult> {
    const { organisationId, financialYear, periodIds, actorUserId, requestId } = request;

    // Fetch PAYROLL_GROSS and PAYGW_WITHHELD entries for the specified periods
    const entries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        periodId: { in: periodIds },
        entryType: { in: ['PAYROLL_GROSS', 'PAYGW_WITHHELD', 'SUPER_CONTRIBUTED'] as any },
      },
      orderBy: { postedAt: 'asc' },
    });

    // Aggregate by employee (using description as employee identifier for now)
    // In a full implementation, this would use a proper Employee model
    const employeeMap = new Map<
      string,
      {
        grossCents: number;
        taxWithheldCents: number;
        superCents: number;
        entryCount: number;
      }
    >();

    for (const entry of entries) {
      // Extract employee identifier from description (e.g., "PAYGW for Employee: John Smith")
      const employeeId = extractEmployeeId(entry.description ?? 'Unknown');
      const existing = employeeMap.get(employeeId) ?? {
        grossCents: 0,
        taxWithheldCents: 0,
        superCents: 0,
        entryCount: 0,
      };

      const entryType = entry.entryType as string;
      if (entryType === 'PAYROLL_GROSS') {
        existing.grossCents += Math.abs(entry.amountCents);
      } else if (entryType === 'PAYGW_WITHHELD') {
        existing.taxWithheldCents += entry.amountCents;
      } else if (entryType === 'SUPER_CONTRIBUTED') {
        existing.superCents += entry.amountCents;
      }
      existing.entryCount++;
      employeeMap.set(employeeId, existing);
    }

    // Build summaries
    const fyParts = financialYear.split('-');
    const periodStart = new Date(`20${fyParts[0]?.slice(-2) ?? '25'}-07-01`);
    const periodEnd = new Date(`20${fyParts[1] ?? '26'}-06-30`);

    const summaries: EmployeePaymentSummary[] = [];
    for (const [employeeId, data] of employeeMap) {
      summaries.push({
        employeeId,
        employeeName: employeeId,
        financialYear,
        periodStart,
        periodEnd,
        grossPaymentsCents: data.grossCents,
        allowancesCents: 0,
        lumpSumPaymentsCents: 0,
        employmentTerminationCents: 0,
        taxWithheldCents: data.taxWithheldCents,
        totalReportableEmployerSuperCents: data.superCents,
        workplaceGivingCents: 0,
        unionFeesCents: 0,
        reportableFbtCents: 0,
        reportableFbtExemptCents: 0,
        totalGrossIncomeCents: data.grossCents,
        totalDeductionsCents: data.taxWithheldCents + data.superCents,
        netPaymentCents: data.grossCents - data.taxWithheldCents,
        isFinalised: false,
      });
    }

    const result: PaymentSummaryResult = {
      financialYear,
      summaries,
      totalEmployees: summaries.length,
      totalGrossPaymentsCents: summaries.reduce((s, e) => s + e.grossPaymentsCents, 0),
      totalTaxWithheldCents: summaries.reduce((s, e) => s + e.taxWithheldCents, 0),
      generatedAt: new Date(),
      isFinalised: false,
    };

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'PaymentSummary',
      entityId: financialYear,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        financialYear,
        totalEmployees: result.totalEmployees,
        totalGrossPaymentsCents: result.totalGrossPaymentsCents,
        totalTaxWithheldCents: result.totalTaxWithheldCents,
        periodIds,
      },
    });

    return result;
  }

  /**
   * Generate an STP Phase 2 FINALISATION event payload.
   *
   * This creates the data structure needed for reporting to the ATO
   * via STP Phase 2. Actual submission requires the SBR connector
   * (Phase 5 item 5.1h).
   *
   * @returns STP FINALISATION event payload (ready for SBR submission)
   */
  async prepareFinalisation(
    organisationId: string,
    financialYear: string,
    summaries: EmployeePaymentSummary[],
    actorUserId: string,
    requestId?: string,
  ) {
    const payload = {
      eventType: 'FINALISATION' as const,
      financialYear,
      organisationId,
      employeeCount: summaries.length,
      employees: summaries.map((s) => ({
        employeeId: s.employeeId,
        employeeName: s.employeeName,
        tfn: s.tfn ?? null,
        grossPaymentsCents: s.grossPaymentsCents,
        taxWithheldCents: s.taxWithheldCents,
        reportableEmployerSuperCents: s.totalReportableEmployerSuperCents,
        reportableFbtCents: s.reportableFbtCents,
        isFinalised: true,
      })),
      submissionStatus: 'PREPARED' as const, // Not yet submitted to ATO
      preparedAt: new Date(),
    };

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'PaymentSummary',
      entityId: financialYear,
      action: 'UPDATE',
      actorUserId,
      requestId,
      metadata: {
        subAction: 'PREPARE_FINALISATION',
        employeeCount: summaries.length,
        financialYear,
      },
    });

    return payload;
  }
}

/** Extract employee identifier from ledger entry description */
function extractEmployeeId(description: string): string {
  // Common patterns: "PAYGW for Employee: John Smith", "Payroll: John Smith"
  const patterns = [/Employee:\s*(.+)/i, /Payroll:\s*(.+)/i, /for\s+(.+)/i];

  for (const pattern of patterns) {
    const match = description.match(pattern);
    if (match?.[1]) return match[1].trim();
  }

  return description.trim() || 'Unknown Employee';
}
