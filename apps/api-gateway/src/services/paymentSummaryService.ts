// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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

/**
 * Individual Non-Business Payment Summary
 *
 * Simplified payment summary for individual non-business payees
 * (employees). Per ATO PAYG Payment Summary - Individual Non-Business
 * (NAT 0046).
 */
export interface PaymentSummary {
  payeeName: string;
  tfn: string;
  grossPaymentCents: number;
  totalTaxWithheldCents: number;
  reportableEmployerSuperCents: number;
  periodFrom: Date;
  periodTo: Date;
}

/**
 * Annual Payment Summary Report
 *
 * Aggregate report across all employees for ATO annual reporting.
 * Per ATO PAYG withholding — annual report (NAT 0053).
 */
export interface AnnualPaymentSummaryReport {
  organisationId: string;
  financialYear: string;
  totalEmployeesPaid: number;
  totalGrossPaymentsCents: number;
  totalTaxWithheldCents: number;
  totalSuperCents: number;
  summaries: PaymentSummary[];
  generatedAt: Date;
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

  /**
   * Generate Individual Non-Business payment summaries for a financial year.
   *
   * Produces ATO NAT 0046 (PAYG Payment Summary - Individual Non-Business)
   * data for each payee identified in the ledger entries.
   *
   * Aggregates PAYROLL_GROSS, PAYGW_WITHHELD, and SUPER_CONTRIBUTED entries
   * grouped by payee (extracted from entry descriptions). When payee-level
   * tracking is not available, produces an org-level total.
   *
   * @param organisationId - Organisation ID
   * @param financialYear - Financial year string (e.g. "2025-26")
   * @returns Array of individual payment summaries
   */
  async generateIndividualNonBusiness(
    organisationId: string,
    financialYear: string,
  ): Promise<PaymentSummary[]> {
    const { periodStart, periodEnd } = parseFyDates(financialYear);

    // Fetch all relevant periods for this FY
    const periods = await this.prisma.period.findMany({
      where: {
        organisationId,
        startDate: { gte: periodStart },
        endDate: { lte: periodEnd },
      },
      select: { id: true },
    });

    if (periods.length === 0) {
      return [];
    }

    const periodIds = periods.map((p) => p.id);

    // Fetch PAYROLL_GROSS, PAYGW_WITHHELD, and SUPER_CONTRIBUTED entries
    const entries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        periodId: { in: periodIds },
        entryType: { in: ['PAYROLL_GROSS', 'PAYGW_WITHHELD', 'SUPER_CONTRIBUTED'] as any },
      },
      orderBy: { postedAt: 'asc' },
    });

    // Aggregate by payee
    const payeeMap = new Map<
      string,
      { grossCents: number; taxWithheldCents: number; superCents: number }
    >();

    for (const entry of entries) {
      const payeeName = extractEmployeeId(entry.description ?? 'Unknown');
      const existing = payeeMap.get(payeeName) ?? {
        grossCents: 0,
        taxWithheldCents: 0,
        superCents: 0,
      };

      const entryType = entry.entryType as string;
      if (entryType === 'PAYROLL_GROSS') {
        existing.grossCents += Math.abs(entry.amountCents);
      } else if (entryType === 'PAYGW_WITHHELD') {
        existing.taxWithheldCents += entry.amountCents;
      } else if (entryType === 'SUPER_CONTRIBUTED') {
        existing.superCents += entry.amountCents;
      }

      payeeMap.set(payeeName, existing);
    }

    // Build payment summaries
    const summaries: PaymentSummary[] = [];
    for (const [payeeName, data] of payeeMap) {
      summaries.push({
        payeeName,
        tfn: '', // TFN not stored in ledger — populated from employee records
        grossPaymentCents: data.grossCents,
        totalTaxWithheldCents: data.taxWithheldCents,
        reportableEmployerSuperCents: data.superCents,
        periodFrom: periodStart,
        periodTo: periodEnd,
      });
    }

    return summaries;
  }

  /**
   * Generate an Annual Payment Summary Report for a financial year.
   *
   * Produces the aggregate annual report data required for ATO PAYG
   * withholding annual reporting (NAT 0053). Includes total employees
   * paid, total gross, total withheld, and total super.
   *
   * @param organisationId - Organisation ID
   * @param financialYear - Financial year string (e.g. "2025-26")
   * @returns Annual report with aggregate totals and individual summaries
   */
  async generateAnnualReport(
    organisationId: string,
    financialYear: string,
  ): Promise<AnnualPaymentSummaryReport> {
    const summaries = await this.generateIndividualNonBusiness(organisationId, financialYear);

    return {
      organisationId,
      financialYear,
      totalEmployeesPaid: summaries.length,
      totalGrossPaymentsCents: summaries.reduce((sum, s) => sum + s.grossPaymentCents, 0),
      totalTaxWithheldCents: summaries.reduce((sum, s) => sum + s.totalTaxWithheldCents, 0),
      totalSuperCents: summaries.reduce((sum, s) => sum + s.reportableEmployerSuperCents, 0),
      summaries,
      generatedAt: new Date(),
    };
  }
}

/**
 * Parse a financial year string into start and end dates.
 *
 * @param financialYear - e.g. "2025-26"
 * @returns Period start (1 July) and end (30 June) dates
 */
function parseFyDates(financialYear: string): { periodStart: Date; periodEnd: Date } {
  const parts = financialYear.split('-');
  const startYear = parts[0]?.length === 4 ? parts[0] : `20${parts[0] ?? '25'}`;
  const endYear = parts[1]?.length === 4 ? parts[1] : `20${parts[1] ?? '26'}`;
  return {
    periodStart: new Date(`${startYear}-07-01T00:00:00.000Z`),
    periodEnd: new Date(`${endYear}-06-30T23:59:59.999Z`),
  };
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
