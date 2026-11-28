// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Working Paper Service
 *
 * Builds a real BAS working-paper PDF from a BAS return: every label in
 * ATO order, the field mapping back to source ledger entries, and the
 * client approval history. This is the document a client, agent or
 * reviewer reads — the evidence-pack PDF covers the period, this one
 * covers the BAS itself.
 *
 * The webapp already has a print-based export (BasPrintExport.ts,
 * window.print()); this is the server-side PDF so the working paper can
 * be downloaded, filed and retained without a browser.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import {
  generateBasWorkingPaperPdf,
  type BasWorkingPaperLabel,
} from './evidencePdfService.js';

/**
 * Label definitions in ATO order: [record field, ATO label, description].
 *
 * Descriptions follow the CURRENT column meanings in basService.ts
 * (pre-PR-#121). PR #121 corrects the W4/W5/T11/5A/6A/1E/1F meanings;
 * when it merges, re-check the W4, W5, T4, 5A, 6A, 7A and 7B rows here.
 */
const LABEL_DEFS: Array<[string, string, string]> = [
  ['w1TotalSalaryWagesCents', 'W1', 'Total salary, wages and other payments'],
  ['w2AmountWithheldCents', 'W2', 'Amounts withheld from salary, wages and other payments'],
  ['w3AbnWithholdingCents', 'W3', 'Amounts withheld where no ABN was quoted'],
  ['w4TotalPAYGWCents', 'W4', 'Total PAYGW withheld'],
  ['w5VoluntaryAgreementCents', 'W5', 'Voluntary agreement withholding'],
  ['g1TotalSalesCents', 'G1', 'Total sales'],
  ['g2ExportSalesCents', 'G2', 'Export sales'],
  ['g3OtherGSTFreeCents', 'G3', 'Other GST-free sales'],
  ['g4InputTaxedSalesCents', 'G4', 'Input-taxed sales'],
  ['g5GSTFreeSubtotalCents', 'G5', 'GST-free subtotal'],
  ['g6TotalSalesSubjectCents', 'G6', 'Total sales subject to GST'],
  ['g7AdjustmentsCents', 'G7', 'Adjustments (sales)'],
  ['g8TotalSalesAfterAdjCents', 'G8', 'Total sales after adjustments'],
  ['g9ExportWithGSTCents', 'G9', 'Exports with GST'],
  ['g10CapitalPurchasesCents', 'G10', 'Capital purchases'],
  ['g11NonCapitalPurchasesCents', 'G11', 'Non-capital purchases'],
  ['g12TotalPurchasesCents', 'G12', 'Total purchases'],
  ['g13InputTaxedPurchasesCents', 'G13', 'Input-taxed purchases'],
  ['g14SubtotalPurchasesCents', 'G14', 'Purchases subtotal'],
  ['g15PrivateUsePurchasesCents', 'G15', 'Private use purchases'],
  ['g16SubtotalPurchases2Cents', 'G16', 'Purchases subtotal 2'],
  ['g17TotalPurchasesSubjectCents', 'G17', 'Total purchases subject to GST'],
  ['g18AdjustmentsPurchCents', 'G18', 'Adjustments (purchases)'],
  ['g19TotalPurchasesAfterAdjCents', 'G19', 'Total purchases after adjustments'],
  ['g20PurchasesGSTCents', 'G20', 'Purchases GST'],
  ['label1AGSTOnSalesCents', '1A', 'GST on sales'],
  ['label1BGSTPurchasesCents', '1B', 'GST on purchases'],
  ['label1CNetWETPayableCents', '1C', 'Net wine equalisation tax payable'],
  ['gstPayableCents', 'GST payable', 'GST payable (1A less 1B)'],
  ['t1InstalmentIncomeCents', 'T1', 'PAYG instalment income'],
  ['t2InstalmentRateBasisPts', 'T2', 'PAYG instalment rate (basis points)'],
  ['t3VariedRateBasisPts', 'T3', 'PAYG instalment new varied rate (basis points)'],
  ['t4ReasonCode', 'T4', 'PAYG instalment variation reason code'],
  ['t7AtoAmountCents', 'T7', 'PAYG instalment ATO amount (Option 1)'],
  ['t8EstimatedTaxCents', 'T8', 'PAYG instalment estimated tax for the year'],
  ['t9VariedAmountCents', 'T9', 'PAYG instalment varied amount'],
  ['t11CalculatedCents', 'T11', 'PAYG instalment payable under the rate method'],
  ['label5APayableCents', '5A', 'PAYG income tax instalment payable'],
  ['f1AtoInstalmentCents', 'F1', 'FBT instalment (ATO notified)'],
  ['f2EstimatedTotalFBTCents', 'F2', 'FBT estimated total'],
  ['f3VariedAmountCents', 'F3', 'FBT varied amount'],
  ['label4PaygCreditCents', 'Label 4', 'PAYG credits'],
  ['label5AInstalmentCreditCents', '5A', 'PAYG instalment credit'],
  ['label5BVariationCreditCents', '5B', 'PAYG variation credit'],
  ['label6ADeferredInstalmentCents', '6A', 'Deferred FBT instalment'],
  ['label6BDeferredCreditCents', '6B', 'Deferred FBT credit'],
  ['label7ALCTPayableCents', '7A', 'Luxury car tax payable'],
  ['label7BLCTRefundableCents', '7B', 'Luxury car tax refundable'],
  ['label7CEligibleLitres', '7C', 'Fuel tax credit eligible litres'],
  ['label7DFuelTaxCreditCents', '7D', 'Fuel tax credit'],
  ['totalPayableCents', 'Label 9', 'Total payable to the ATO'],
];

export interface BasWorkingPaperResult {
  pdf: Buffer;
  filename: string;
  periodLabel: string;
}

export class BasWorkingPaperService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Generate the working-paper PDF for a BAS return.
   *
   * Reads the BAS return (figures + field mapping), its period, the
   * organisation name and the approval history, then renders the PDF.
   * Works for any status — DRAFT papers are labelled DRAFT and carry the
   * "not evidence of lodgement" notice.
   */
  async generateWorkingPaper(
    organisationId: string,
    basReturnId: string,
  ): Promise<BasWorkingPaperResult> {
    const basReturn = await this.prisma.basReturn.findFirst({
      where: { id: basReturnId, organisationId },
    });
    if (!basReturn) {
      throw new Error('BAS return not found');
    }

    const [period, organisation, approvals] = await Promise.all([
      this.prisma.period.findFirst({
        where: { id: basReturn.periodId, organisationId },
      }),
      this.prisma.organisation.findUnique({
        where: { id: organisationId },
        select: { name: true },
      }),
      this.listApprovals(organisationId, basReturnId),
    ]);

    const periodLabel = period
      ? buildPeriodLabel(period.periodType, period.startDate)
      : basReturnId;
    const periodStart = period ? period.startDate.toISOString().split('T')[0]! : '';
    const periodEnd = period ? period.endDate.toISOString().split('T')[0]! : '';

    const labels: BasWorkingPaperLabel[] = LABEL_DEFS.map(([field, label, description]) => {
      const raw = (basReturn as Record<string, unknown>)[field];
      const cents = typeof raw === 'number' ? raw : 0;
      // T2 is a rate in basis points, not a dollar amount — render as "800 bp".
      return label === 'T2'
        ? { label, description, cents, display: `${cents} bp` }
        : { label, description, cents };
    });

    const fieldMapping = parseFieldMapping(basReturn.fieldMapping);

    const pdf = await generateBasWorkingPaperPdf({
      organisationName: organisation?.name ?? 'Unknown Organisation',
      periodLabel,
      periodStart,
      periodEnd,
      basStatus: basReturn.status,
      totalPayableCents: basReturn.totalPayableCents,
      labels,
      fieldMapping,
      approvals: approvals.map((a: any) => ({
        status: a.status as string,
        requestedByUserId: a.requestedByUserId as string,
        requestedAt: toIso(a.requestedAt),
        decidedByUserId: (a.decidedByUserId as string | null) ?? null,
        decidedAt: a.decidedAt ? toIso(a.decidedAt) : null,
        note: (a.note as string | null) ?? null,
        reason: (a.reason as string | null) ?? null,
        selfApproved: Boolean(a.selfApproved),
      })),
      lodgedAt: basReturn.lodgedAt ? toIso(basReturn.lodgedAt) : null,
      atoReferenceNumber: basReturn.atoReferenceNumber ?? null,
    });

    const safeLabel = periodLabel.replace(/[^A-Za-z0-9]+/g, '-');
    return { pdf, filename: `BAS-Working-Paper-${safeLabel}.pdf`, periodLabel };
  }

  /**
   * Approval history, newest first. The basApproval delegate only exists
   * once the client-approval migration has been applied and the Prisma
   * client regenerated; on an older client the paper still generates,
   * with an empty approval section.
   */
  private async listApprovals(organisationId: string, basReturnId: string) {
    const delegate = (this.prisma as any).basApproval;
    if (!delegate) return [];
    return delegate.findMany({
      where: { basReturnId, organisationId },
      orderBy: { requestedAt: 'desc' },
    });
  }
}

/** Q4 2025 for quarterly periods, "Oct 2025" for monthly — same rule as the evidence PDF route. */
export function buildPeriodLabel(periodType: string, startDate: Date): string {
  const quarter = Math.ceil((startDate.getMonth() + 1) / 3);
  const year = startDate.getFullYear();
  return periodType === 'QUARTERLY'
    ? `Q${quarter} ${year}`
    : `${startDate.toLocaleString('en-AU', { month: 'short' })} ${year}`;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

/** fieldMapping is stored as Json; tolerate missing / malformed data. */
function parseFieldMapping(
  raw: unknown,
): Record<string, { cents: number; sourceEntryIds: string[] }> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, { cents: number; sourceEntryIds: string[] }> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const entry = value as Record<string, unknown>;
    out[key] = {
      cents: typeof entry.cents === 'number' ? entry.cents : 0,
      sourceEntryIds: Array.isArray(entry.sourceEntryIds)
        ? (entry.sourceEntryIds as unknown[]).map(String)
        : [],
    };
  }
  return out;
}
