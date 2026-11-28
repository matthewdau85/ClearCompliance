// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Working Paper Tests
 *
 * Verifies the server-side BAS working-paper PDF: it is a real PDF, it
 * contains the figures, the field-mapping audit trail and the approval
 * history, and it says plainly that it is not evidence of lodgement.
 * Sample figures are scenario 11 (single employee, weekly, Scale 2):
 * W1 $13,000, W2 $1,859, Label 9 $2,359.
 *
 * @module @clearcompliance/api-gateway
 */

import { describe, it, expect, vi } from 'vitest';

import { generateBasWorkingPaperPdf } from './evidencePdfService.js';
import { BasWorkingPaperService, buildPeriodLabel } from './basWorkingPaperService.js';
import type { PrismaClient } from '@prisma/client';

const ORG_ID = 'org_paper_test';
const BAS_ID = 'bas_return_paper';

// Scenario 11 figures (see bas-golden-scale2-weekly.json)
const LABELS = [
  { label: 'W1', description: 'Total salary, wages and other payments', cents: 1_300_000 },
  { label: 'W2', description: 'Amounts withheld from salary, wages and other payments', cents: 185_900 },
  { label: 'W3', description: 'Amounts withheld where no ABN was quoted', cents: 0 },
  { label: 'W4', description: 'Total PAYGW withheld', cents: 185_900 },
  { label: 'W5', description: 'Voluntary agreement withholding', cents: 0 },
  { label: 'G1', description: 'Total sales', cents: 1_100_000 },
  { label: '1A', description: 'GST on sales', cents: 100_000 },
  { label: '1B', description: 'GST on purchases', cents: 50_000 },
  { label: 'G11', description: 'Non-capital purchases', cents: 550_000 },
  { label: 'GST payable', description: 'GST payable (1A less 1B)', cents: 50_000 },
  { label: 'T2', description: 'PAYG instalment rate (basis points)', cents: 800, display: '800 bp' },
  { label: 'T9', description: 'PAYG instalment amount', cents: 0 },
  { label: 'Label 9', description: 'Total payable to the ATO', cents: 235_900 },
];

const FIELD_MAPPING = {
  w1: { cents: 1_300_000, sourceEntryIds: Array.from({ length: 13 }, (_, i) => `entry_pay_${i + 1}`) },
  w2: { cents: 185_900, sourceEntryIds: Array.from({ length: 13 }, (_, i) => `entry_paygw_${i + 1}`) },
  label1A: { cents: 100_000, sourceEntryIds: ['entry_gst_1', 'entry_gst_2', 'entry_gst_3'] },
  label9: { cents: 235_900, sourceEntryIds: [] },
};

const APPROVALS = [
  {
    status: 'APPROVED',
    requestedByUserId: 'user_preparer_001',
    requestedAt: '2026-01-20T10:00:00.000Z',
    decidedByUserId: 'user_approver_001',
    decidedAt: '2026-01-21T09:30:00.000Z',
    note: 'Checked against payroll — matches.',
    reason: null,
    selfApproved: false,
  },
];

/**
 * Extract readable text from a pdfkit PDF buffer.
 *
 * pdfkit compresses content streams (FlateDecode) and writes text as
 * hex strings inside TJ arrays (e.g. [<57> 60 <6f726b696e672050>]), so a
 * plain buffer search finds nothing. This inflates every stream, decodes
 * the hex strings as WinAnsi, and concatenates them in order — enough to
 * assert the PDF genuinely contains a string.
 */
import zlib from 'node:zlib';

const WIN_ANSI_EXTRA: Record<number, string> = {
  0x85: '…',
  0x91: '‘',
  0x92: '’',
  0x93: '“',
  0x94: '”',
  0x96: '–',
  0x97: '—',
};

function winAnsiDecode(bytes: Buffer): string {
  let out = '';
  for (const b of bytes) {
    out += WIN_ANSI_EXTRA[b] ?? String.fromCharCode(b);
  }
  return out;
}

function pdfText(buffer: Buffer): string {
  const raw = buffer.toString('latin1');
  const parts: string[] = [];
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let m: RegExpExecArray | null;
  while ((m = streamRe.exec(raw)) !== null) {
    const chunk = Buffer.from(m[1], 'latin1');
    let text: string;
    try {
      text = zlib.inflateSync(chunk).toString('latin1');
    } catch {
      text = m[1];
    }
    // Decode every <hex> string in the stream, in order.
    for (const hex of text.matchAll(/<([0-9A-Fa-f]+)>/g)) {
      parts.push(winAnsiDecode(Buffer.from(hex[1], 'hex')));
    }
  }
  return parts.join('');
}

describe('generateBasWorkingPaperPdf', () => {
  it('produces a real PDF containing the figures and the audit trail', async () => {
    const pdf = await generateBasWorkingPaperPdf({
      organisationName: 'Test Sole Trader',
      periodLabel: 'Q4 2025',
      periodStart: '2025-10-01',
      periodEnd: '2025-12-31',
      basStatus: 'APPROVED',
      totalPayableCents: 235_900,
      labels: LABELS,
      fieldMapping: FIELD_MAPPING,
      approvals: APPROVALS,
    });

    const text = pdfText(pdf);
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    expect(text).toContain('BAS Working Paper');
    expect(text).toContain('Q4 2025');
    expect(text).toContain('Test Sole Trader');
    expect(text).toContain('Label 9');
    expect(text).toContain('$2,359.00');
    expect(text).toContain('$13,000.00');
    expect(text).toContain('$1,859.00');
    // T2 is a rate, not dollars
    expect(text).toContain('800 bp');
    // Field mapping: 13 weekly pays, truncated to 3 shown + count
    expect(text).toContain('13 source entries');
    expect(text).toContain('entry_pay_1');
    expect(text).toContain('and 10 more');
    // Approval history
    expect(text).toContain('user_preparer_001');
    expect(text).toContain('user_approver_001');
    expect(text).toContain('Checked against payroll');
  });

  it('says plainly that it is not evidence of lodgement', async () => {
    const pdf = await generateBasWorkingPaperPdf({
      organisationName: 'Test Sole Trader',
      periodLabel: 'Q4 2025',
      periodStart: '2025-10-01',
      periodEnd: '2025-12-31',
      basStatus: 'DRAFT',
      totalPayableCents: 235_900,
      labels: LABELS,
      fieldMapping: FIELD_MAPPING,
      approvals: [],
    });

    const text = pdfText(pdf);
    expect(text).toContain('Working paper only');
    expect(text).toContain('not evidence that the BAS has been lodged');
    expect(text).toContain('No approval requested yet');
    expect(text).toContain('No — not lodged');
  });
});

describe('BasWorkingPaperService', () => {
  function mockBasReturn() {
    const record: Record<string, unknown> = {
      id: BAS_ID,
      organisationId: ORG_ID,
      periodId: 'period_q4_2025',
      status: 'APPROVED',
      totalPayableCents: 235_900,
      lodgedAt: null,
      atoReferenceNumber: null,
      fieldMapping: FIELD_MAPPING,
    };
    for (const [field, value] of [
      ['w1TotalSalaryWagesCents', 1_300_000],
      ['w2AmountWithheldCents', 185_900],
      ['w3AbnWithholdingCents', 0],
      ['w4TotalPAYGWCents', 185_900],
      ['w5VoluntaryAgreementCents', 0],
      ['g1TotalSalesCents', 1_100_000],
      ['g2ExportSalesCents', 0],
      ['g3OtherGSTFreeCents', 0],
      ['g4InputTaxedSalesCents', 0],
      ['g5GSTFreeSubtotalCents', 0],
      ['g6TotalSalesSubjectCents', 1_100_000],
      ['g7AdjustmentsCents', 0],
      ['g8TotalSalesAfterAdjCents', 1_100_000],
      ['g9ExportWithGSTCents', 0],
      ['g10CapitalPurchasesCents', 0],
      ['g11NonCapitalPurchasesCents', 550_000],
      ['g12TotalPurchasesCents', 550_000],
      ['g13InputTaxedPurchasesCents', 0],
      ['g14SubtotalPurchasesCents', 0],
      ['g15PrivateUsePurchasesCents', 0],
      ['g16SubtotalPurchases2Cents', 0],
      ['g17TotalPurchasesSubjectCents', 550_000],
      ['g18AdjustmentsPurchCents', 0],
      ['g19TotalPurchasesAfterAdjCents', 550_000],
      ['g20PurchasesGSTCents', 50_000],
      ['label1AGSTOnSalesCents', 100_000],
      ['label1BGSTPurchasesCents', 50_000],
      ['label1CNetWETPayableCents', 0],
      ['gstPayableCents', 50_000],
      ['t1InstalmentIncomeCents', 0],
      ['t2InstalmentRateBasisPts', 800],
      ['t3VariedRateBasisPts', 0],
      ['t4ReasonCode', ''],
      ['t7AtoAmountCents', 0],
      ['t8EstimatedTaxCents', 0],
      ['t9VariedAmountCents', 0],
      ['t11CalculatedCents', 0],
      ['label5APayableCents', 0],
      ['f1AtoInstalmentCents', 0],
      ['f2EstimatedTotalFBTCents', 0],
      ['f3VariedAmountCents', 0],
      ['label4PaygCreditCents', 0],
      ['label5AInstalmentCreditCents', 0],
      ['label5BVariationCreditCents', 0],
      ['label6ADeferredInstalmentCents', 0],
      ['label6BDeferredCreditCents', 0],
      ['label7ALCTPayableCents', 0],
      ['label7BLCTRefundableCents', 0],
      ['label7CEligibleLitres', 0],
      ['label7DFuelTaxCreditCents', 0],
    ] as const) {
      record[field] = value;
    }
    return record;
  }

  function createMockPrisma(overrides: Record<string, any> = {}) {
    const prisma: Record<string, any> = {
      basReturn: {
        findFirst: overrides.basReturn?.findFirst ?? vi.fn().mockResolvedValue(mockBasReturn()),
      },
      period: {
        findFirst:
          overrides.period?.findFirst ??
          vi.fn().mockResolvedValue({
            id: 'period_q4_2025',
            organisationId: ORG_ID,
            periodType: 'QUARTERLY',
            startDate: new Date('2025-10-01T00:00:00.000Z'),
            endDate: new Date('2025-12-31T23:59:59.999Z'),
            status: 'LOCKED',
          }),
      },
      organisation: {
        findUnique:
          overrides.organisation?.findUnique ??
          vi.fn().mockResolvedValue({ name: 'Test Sole Trader' }),
      },
      basApproval: {
        findMany:
          overrides.basApproval?.findMany ??
          vi.fn().mockResolvedValue([
            {
              ...APPROVALS[0],
              id: 'approval_001',
              organisationId: ORG_ID,
              basReturnId: BAS_ID,
              requestedAt: new Date('2026-01-20T10:00:00.000Z'),
              decidedAt: new Date('2026-01-21T09:30:00.000Z'),
            },
          ]),
      },
    };
    return prisma as unknown as PrismaClient;
  }

  it('generates the paper from the stored BAS return', async () => {
    const prisma = createMockPrisma();
    const service = new BasWorkingPaperService(prisma);

    const result = await service.generateWorkingPaper(ORG_ID, BAS_ID);

    expect(result.periodLabel).toBe('Q4 2025');
    expect(result.filename).toBe('BAS-Working-Paper-Q4-2025.pdf');
    expect(result.pdf.subarray(0, 4).toString()).toBe('%PDF');
    const text = pdfText(result.pdf);
    expect(text).toContain('$2,359.00');
    expect(text).toContain('user_approver_001');
    expect(text).toContain('800 bp');
  });

  it('throws when the BAS return does not exist', async () => {
    const prisma = createMockPrisma({
      basReturn: { findFirst: vi.fn().mockResolvedValue(null) },
    });
    const service = new BasWorkingPaperService(prisma);

    await expect(service.generateWorkingPaper(ORG_ID, 'missing')).rejects.toThrow(
      'BAS return not found',
    );
  });

  it('still generates when the approval delegate is unavailable (older client)', async () => {
    const prisma = createMockPrisma();
    delete (prisma as Record<string, any>).basApproval;
    const service = new BasWorkingPaperService(prisma);

    const result = await service.generateWorkingPaper(ORG_ID, BAS_ID);

    expect(result.pdf.subarray(0, 4).toString()).toBe('%PDF');
    expect(pdfText(result.pdf)).toContain('No approval records found');
  });

  it('builds quarterly and monthly period labels', () => {
    expect(buildPeriodLabel('QUARTERLY', new Date('2025-10-01T00:00:00.000Z'))).toBe('Q4 2025');
    expect(buildPeriodLabel('MONTHLY', new Date('2025-10-01T00:00:00.000Z'))).toBe('Oct 2025');
  });
});
