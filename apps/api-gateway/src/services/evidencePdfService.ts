// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import PDFDocument from 'pdfkit';

export interface EvidencePdfOptions {
  packFiles: Map<string, string>;
  periodLabel: string;
  organisationName: string;
}

/**
 * Format cents as AUD dollars (e.g. 150000 -> "$1,500.00")
 */
function formatCents(cents: number): string {
  const dollars = Math.abs(cents) / 100;
  const formatted = dollars.toLocaleString('en-AU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return cents < 0 ? `-$${formatted}` : `$${formatted}`;
}

/**
 * Safely parse a JSON file from the pack, returning null if missing or invalid.
 */
function parseFile<T>(files: Map<string, string>, filename: string): T | null {
  const content = files.get(filename);
  if (!content) return null;
  try {
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

/**
 * Add a horizontal rule to the document.
 */
function addRule(doc: PDFKit.PDFDocument): void {
  doc.moveDown(0.5);
  const y = doc.y;
  doc
    .moveTo(doc.page.margins.left, y)
    .lineTo(doc.page.width - doc.page.margins.right, y)
    .strokeColor('#cccccc')
    .lineWidth(0.5)
    .stroke();
  doc.moveDown(0.5);
}

/**
 * Add a section heading (H2 level).
 */
function addHeading(doc: PDFKit.PDFDocument, text: string): void {
  checkPageBreak(doc, 60);
  doc.moveDown(0.5);
  doc.fontSize(14).font('Helvetica-Bold').fillColor('#1a1a1a').text(text);
  doc.moveDown(0.3);
}

/**
 * Add a key-value line.
 */
function addField(doc: PDFKit.PDFDocument, label: string, value: string): void {
  checkPageBreak(doc, 20);
  doc
    .fontSize(10)
    .font('Helvetica-Bold')
    .fillColor('#333333')
    .text(`${label}: `, { continued: true });
  doc.font('Helvetica').fillColor('#1a1a1a').text(value);
}

/**
 * Check if we need a page break and add one if so.
 */
function checkPageBreak(doc: PDFKit.PDFDocument, requiredSpace: number): void {
  const bottomMargin = doc.page.margins.bottom;
  const availableSpace = doc.page.height - bottomMargin - doc.y;
  if (availableSpace < requiredSpace) {
    doc.addPage();
  }
}

/**
 * Generate a formatted PDF document from evidence pack data.
 *
 * Sections:
 * - Title page with organisation and period info
 * - Period Summary (from period.json)
 * - BAS Return Summary (from bas_return.json, if present)
 * - Ledger Snapshot Summary (from ledger_snapshot.json)
 * - Compliance Summary (from compliance_summary.json, if present)
 * - Audit Chain (from audit_chain.json)
 * - Manifest (from manifest.json)
 */
export async function generateEvidencePdf(options: EvidencePdfOptions): Promise<Buffer> {
  const { packFiles, periodLabel, organisationName } = options;
  const generatedAt = new Date().toISOString();

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 60, bottom: 60, left: 60, right: 60 },
      info: {
        Title: `Evidence Pack — ${periodLabel}`,
        Author: 'ClearCompliance',
        Subject: `Evidence pack for ${organisationName}, ${periodLabel}`,
        Creator: 'ClearCompliance APGMS',
        Producer: 'ClearCompliance (pdfkit)',
      },
      lang: 'en-AU',
      tagged: true,
    });

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // ── Title ──────────────────────────────────────────────
    doc
      .fontSize(22)
      .font('Helvetica-Bold')
      .fillColor('#1a1a1a')
      .text(`Evidence Pack — ${periodLabel}`, { align: 'center' });
    doc.moveDown(0.5);
    doc
      .fontSize(12)
      .font('Helvetica')
      .fillColor('#555555')
      .text(organisationName, { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#777777').text(`Generated: ${generatedAt}`, { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#777777').text('ClearCompliance APGMS', { align: 'center' });

    addRule(doc);

    // ── Period Summary ────────────────────────────────────
    const period = parseFile<{
      id: string;
      organisationId: string;
      periodType: string;
      startDate: string;
      endDate: string;
      status: string;
      version: number;
      lockedAt: string | null;
      lockedByUserId: string | null;
    }>(packFiles, 'period.json');

    addHeading(doc, 'Period Summary');
    if (period) {
      addField(doc, 'Period ID', period.id);
      addField(doc, 'Type', period.periodType);
      addField(
        doc,
        'Date Range',
        `${period.startDate.split('T')[0]} to ${period.endDate.split('T')[0]}`,
      );
      addField(doc, 'Status', period.status);
      addField(doc, 'Version', String(period.version));
      if (period.lockedAt) {
        addField(doc, 'Locked At', period.lockedAt);
      }
      if (period.lockedByUserId) {
        addField(doc, 'Locked By', period.lockedByUserId);
      }
    } else {
      doc.fontSize(10).font('Helvetica').fillColor('#999999').text('No period data available.');
    }

    addRule(doc);

    // ── BAS Return Summary ────────────────────────────────
    const basReturn = parseFile<{
      basReturnId: string;
      periodId: string;
      status: string;
      label1aGstOnSalesCents: number;
      label1bGstOnPurchasesCents: number;
      labelW1GrossPaymentsCents: number;
      labelW2WithheldCents: number;
      exportedAt: string;
    }>(packFiles, 'bas_return.json');

    if (basReturn) {
      addHeading(doc, 'BAS Return Summary');
      addField(doc, 'BAS Return ID', basReturn.basReturnId);
      addField(doc, 'Status', basReturn.status);
      addField(doc, '1A — GST on Sales', formatCents(basReturn.label1aGstOnSalesCents));
      addField(doc, '1B — GST on Purchases', formatCents(basReturn.label1bGstOnPurchasesCents));
      addField(doc, 'W1 — Gross Payments', formatCents(basReturn.labelW1GrossPaymentsCents));
      addField(doc, 'W2 — Amounts Withheld', formatCents(basReturn.labelW2WithheldCents));
      addRule(doc);
    }

    // ── Ledger Snapshot Summary ───────────────────────────
    const ledger = parseFile<{
      periodId: string;
      snapshotAt: string;
      rootHash: string;
      entries: Array<{
        id: string;
        accountId: string;
        entryType: string;
        amountCents: number;
        description: string | null;
        postedAt: string;
      }>;
      balances: Array<{
        accountId: string;
        accountCode: string;
        accountName: string;
        balanceCents: number;
      }>;
    }>(packFiles, 'ledger_snapshot.json');

    addHeading(doc, 'Ledger Snapshot Summary');
    if (ledger) {
      const totalDebits = ledger.entries
        .filter((e) => e.amountCents > 0)
        .reduce((sum, e) => sum + e.amountCents, 0);
      const totalCredits = ledger.entries
        .filter((e) => e.amountCents < 0)
        .reduce((sum, e) => sum + e.amountCents, 0);

      addField(doc, 'Snapshot At', ledger.snapshotAt);
      addField(doc, 'Entry Count', String(ledger.entries.length));
      addField(doc, 'Total Debits', formatCents(totalDebits));
      addField(doc, 'Total Credits', formatCents(totalCredits));
      addField(doc, 'Root Hash', ledger.rootHash);
      doc.moveDown(0.3);

      // Account balances table
      if (ledger.balances.length > 0) {
        checkPageBreak(doc, 40 + ledger.balances.length * 16);
        doc.fontSize(11).font('Helvetica-Bold').fillColor('#1a1a1a').text('Account Balances');
        doc.moveDown(0.3);

        // Table header
        const tableLeft = doc.page.margins.left;
        const colCode = tableLeft;
        const colName = tableLeft + 100;
        const colBalance = tableLeft + 340;

        doc.fontSize(9).font('Helvetica-Bold').fillColor('#555555');
        doc.text('Code', colCode, doc.y, { width: 95 });
        const headerY = doc.y - doc.currentLineHeight();
        doc.text('Account Name', colName, headerY, { width: 235 });
        doc.text('Balance', colBalance, headerY, { width: 100, align: 'right' });
        doc.moveDown(0.2);

        // Table rows
        doc.font('Helvetica').fontSize(9).fillColor('#1a1a1a');
        for (const balance of ledger.balances) {
          checkPageBreak(doc, 16);
          const rowY = doc.y;
          doc.text(balance.accountCode, colCode, rowY, { width: 95 });
          doc.text(balance.accountName, colName, rowY, { width: 235 });
          doc.text(formatCents(balance.balanceCents), colBalance, rowY, {
            width: 100,
            align: 'right',
          });
          doc.moveDown(0.1);
        }
      }
    } else {
      doc.fontSize(10).font('Helvetica').fillColor('#999999').text('No ledger data available.');
    }

    addRule(doc);

    // ── Compliance Summary ────────────────────────────────
    const compliance = parseFile<{
      periodId: string;
      alertCount: number;
      unacknowledgedAlerts: number;
      alerts: Array<{
        id: string;
        alertType: string;
        severity: string;
        title: string;
        acknowledged: boolean;
        createdAt: string;
      }>;
      obligationCount: number;
      obligations: Array<{
        id: string;
        obligationType: string;
        status: string;
        amountCents: number;
        dueDate: string | null;
      }>;
      exportedAt: string;
    }>(packFiles, 'compliance_summary.json');

    if (compliance) {
      addHeading(doc, 'Compliance Summary');
      addField(doc, 'Total Alerts', String(compliance.alertCount));
      addField(doc, 'Unacknowledged Alerts', String(compliance.unacknowledgedAlerts));
      addField(doc, 'Total Obligations', String(compliance.obligationCount));

      // Alerts table
      if (compliance.alerts.length > 0) {
        doc.moveDown(0.3);
        checkPageBreak(doc, 40 + compliance.alerts.length * 16);
        doc.fontSize(11).font('Helvetica-Bold').fillColor('#1a1a1a').text('Alerts');
        doc.moveDown(0.3);

        const tableLeft = doc.page.margins.left;
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#555555');
        const alertHeaderY = doc.y;
        doc.text('Severity', tableLeft, alertHeaderY, { width: 60 });
        doc.text('Type', tableLeft + 65, alertHeaderY, { width: 100 });
        doc.text('Title', tableLeft + 170, alertHeaderY, { width: 200 });
        doc.text('Ack', tableLeft + 375, alertHeaderY, { width: 40, align: 'center' });
        doc.y = alertHeaderY + doc.currentLineHeight();
        doc.moveDown(0.2);

        doc.font('Helvetica').fontSize(9).fillColor('#1a1a1a');
        for (const alert of compliance.alerts) {
          checkPageBreak(doc, 16);
          const rowY = doc.y;
          doc.text(alert.severity, tableLeft, rowY, { width: 60 });
          doc.text(alert.alertType, tableLeft + 65, rowY, { width: 100 });
          doc.text(alert.title, tableLeft + 170, rowY, { width: 200 });
          doc.text(alert.acknowledged ? 'Yes' : 'No', tableLeft + 375, rowY, {
            width: 40,
            align: 'center',
          });
          doc.y = rowY + doc.currentLineHeight();
          doc.moveDown(0.1);
        }
      }

      // Obligations table
      if (compliance.obligations.length > 0) {
        doc.moveDown(0.3);
        checkPageBreak(doc, 40 + compliance.obligations.length * 16);
        doc.fontSize(11).font('Helvetica-Bold').fillColor('#1a1a1a').text('Obligations');
        doc.moveDown(0.3);

        const tableLeft = doc.page.margins.left;
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#555555');
        const oblHeaderY = doc.y;
        doc.text('Type', tableLeft, oblHeaderY, { width: 120 });
        doc.text('Status', tableLeft + 125, oblHeaderY, { width: 80 });
        doc.text('Amount', tableLeft + 210, oblHeaderY, { width: 100, align: 'right' });
        doc.text('Due Date', tableLeft + 320, oblHeaderY, { width: 100 });
        doc.y = oblHeaderY + doc.currentLineHeight();
        doc.moveDown(0.2);

        doc.font('Helvetica').fontSize(9).fillColor('#1a1a1a');
        for (const obligation of compliance.obligations) {
          checkPageBreak(doc, 16);
          const rowY = doc.y;
          doc.text(obligation.obligationType, tableLeft, rowY, { width: 120 });
          doc.text(obligation.status, tableLeft + 125, rowY, { width: 80 });
          doc.text(formatCents(obligation.amountCents), tableLeft + 210, rowY, {
            width: 100,
            align: 'right',
          });
          const dueDateStr = obligation.dueDate ? String(obligation.dueDate).split('T')[0]! : 'N/A';
          doc.text(dueDateStr, tableLeft + 320, rowY, { width: 100 });
          doc.y = rowY + doc.currentLineHeight();
          doc.moveDown(0.1);
        }
      }

      addRule(doc);
    }

    // ── Audit Chain ───────────────────────────────────────
    const auditChain = parseFile<{
      organisationId: string;
      exportedAt: string;
      totalEvents: number;
      firstHash: string | null;
      lastHash: string | null;
      events: Array<{
        id: string;
        entityType: string;
        entityId: string;
        action: string;
        actorUserId: string | null;
        previousHash: string | null;
        currentHash: string;
        createdAt: string;
      }>;
    }>(packFiles, 'audit_chain.json');

    addHeading(doc, 'Audit Chain');
    if (auditChain) {
      addField(doc, 'Total Events', String(auditChain.totalEvents));
      addField(doc, 'First Hash', auditChain.firstHash ?? 'N/A');
      addField(doc, 'Last Hash', auditChain.lastHash ?? 'N/A');
      addField(doc, 'Exported At', auditChain.exportedAt);

      if (auditChain.totalEvents > 0) {
        doc.moveDown(0.3);
        doc
          .fontSize(9)
          .font('Helvetica')
          .fillColor('#777777')
          .text(
            `${auditChain.totalEvents} audit event(s) recorded. Full event data is included in the JSON evidence pack files.`,
          );
      }
    } else {
      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#999999')
        .text('No audit chain data available.');
    }

    addRule(doc);

    // ── Manifest ──────────────────────────────────────────
    const manifest = parseFile<{
      version: string;
      generatedAt: string;
      organisationId: string;
      periodId: string;
      files: Array<{
        path: string;
        sha256: string;
        sizeBytes: number;
      }>;
      signature: {
        algorithm: string;
        publicKey: string | null;
        signature: string;
      };
    }>(packFiles, 'manifest.json');

    addHeading(doc, 'Manifest');
    if (manifest) {
      addField(doc, 'Pack Version', manifest.version);
      addField(doc, 'Generated At', manifest.generatedAt);
      addField(doc, 'Signature Algorithm', manifest.signature.algorithm);
      doc.moveDown(0.3);

      // File checksums table
      if (manifest.files.length > 0) {
        checkPageBreak(doc, 40 + manifest.files.length * 16);
        doc.fontSize(11).font('Helvetica-Bold').fillColor('#1a1a1a').text('File Checksums');
        doc.moveDown(0.3);

        const tableLeft = doc.page.margins.left;
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#555555');
        const manHeaderY = doc.y;
        doc.text('File', tableLeft, manHeaderY, { width: 160 });
        doc.text('SHA-256', tableLeft + 165, manHeaderY, { width: 240 });
        doc.text('Size', tableLeft + 410, manHeaderY, { width: 60, align: 'right' });
        doc.y = manHeaderY + doc.currentLineHeight();
        doc.moveDown(0.2);

        doc.font('Helvetica').fontSize(8).fillColor('#1a1a1a');
        for (const file of manifest.files) {
          checkPageBreak(doc, 16);
          const rowY = doc.y;
          doc.text(file.path, tableLeft, rowY, { width: 160 });
          // Truncate hash for readability — first 32 chars + ellipsis
          const hashDisplay =
            file.sha256.length > 32 ? `${file.sha256.substring(0, 32)}...` : file.sha256;
          doc.text(hashDisplay, tableLeft + 165, rowY, { width: 240 });
          const sizeKb = (file.sizeBytes / 1024).toFixed(1);
          doc.text(`${sizeKb} KB`, tableLeft + 410, rowY, { width: 60, align: 'right' });
          doc.y = rowY + doc.currentLineHeight();
          doc.moveDown(0.1);
        }
      }
    } else {
      doc.fontSize(10).font('Helvetica').fillColor('#999999').text('No manifest data available.');
    }

    addRule(doc);

    // ── Footer / compliance notice ────────────────────────
    doc.moveDown(0.5);
    checkPageBreak(doc, 60);
    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor('#999999')
      .text(
        'This evidence pack is generated for Australian tax compliance purposes. ' +
          'Records must be retained for 5 years per the Tax Administration Act 1953.',
        { align: 'center' },
      );
    doc.moveDown(0.3);
    doc
      .fontSize(8)
      .fillColor('#999999')
      .text('ClearCompliance APGMS — Tax obligations. Clearly handled.', { align: 'center' });

    doc.end();
  });
}

// ===========================================================================
// BAS Working Paper
// ===========================================================================

/**
 * One BAS label row in the working paper.
 *
 * Label meanings follow the CURRENT column meanings in basService.ts
 * (pre-PR-#121). PR #121 corrects the W4/W5/T11/5A/6A/1E/1F meanings;
 * when it merges, the descriptions here must be re-checked against it —
 * the cents themselves come from the stored BasReturn record either way.
 */
export interface BasWorkingPaperLabel {
  /** ATO label, e.g. 'W1', '1A', 'G1', 'Label 9' */
  label: string;
  /** Short ATO-style description */
  description: string;
  /** Amount in cents */
  cents: number;
  /** Pre-formatted display value; defaults to formatCents(cents). Used for
   * rows that are not dollar amounts (e.g. T2, which is basis points). */
  display?: string;
}

export interface BasWorkingPaperApproval {
  status: string;
  requestedByUserId: string;
  requestedAt: string;
  decidedByUserId: string | null;
  decidedAt: string | null;
  note: string | null;
  reason: string | null;
  selfApproved: boolean;
}

export interface BasWorkingPaperOptions {
  organisationName: string;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  basStatus: string;
  totalPayableCents: number;
  /** Full label set in ATO order */
  labels: BasWorkingPaperLabel[];
  /** Field mapping: label -> cents + source ledger entry IDs */
  fieldMapping: Record<string, { cents: number; sourceEntryIds: string[] }>;
  /** Approval history, newest first (may be empty for pre-approval BAS) */
  approvals: BasWorkingPaperApproval[];
  lodgedAt?: string | null;
  atoReferenceNumber?: string | null;
}

/**
 * Generate a BAS working-paper PDF from a locked period's BAS return.
 *
 * This is the human-readable record of what was prepared, from which
 * ledger entries, and who approved it — the document a client, agent or
 * reviewer actually reads. It is NOT a lodged BAS and says so on the
 * first page: lodgement status and any ATO reference are shown
 * separately, and a DRAFT working paper is labelled DRAFT.
 *
 * Sections:
 * - Title + status banner (incl. "not evidence of lodgement" notice)
 * - Summary (Label 9, GST payable, PAYGW total, lodgement details)
 * - Full label table (every BAS label in ATO order)
 * - Field mapping / source evidence (per label: entry count + entry IDs)
 * - Approval history (requester, approver, dates, notes/reasons)
 */
export async function generateBasWorkingPaperPdf(
  options: BasWorkingPaperOptions,
): Promise<Buffer> {
  const {
    organisationName,
    periodLabel,
    periodStart,
    periodEnd,
    basStatus,
    totalPayableCents,
    labels,
    fieldMapping,
    approvals,
    lodgedAt,
    atoReferenceNumber,
  } = options;
  const generatedAt = new Date().toISOString();

  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 60, bottom: 60, left: 60, right: 60 },
      info: {
        Title: `BAS Working Paper — ${periodLabel}`,
        Author: 'ClearCompliance',
        Subject: `BAS working paper for ${organisationName}, ${periodLabel}`,
        Creator: 'ClearCompliance APGMS',
        Producer: 'ClearCompliance (pdfkit)',
      },
      lang: 'en-AU',
      tagged: true,
    });

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // ── Title ──────────────────────────────────────────────
    doc
      .fontSize(22)
      .font('Helvetica-Bold')
      .fillColor('#1a1a1a')
      .text(`BAS Working Paper — ${periodLabel}`, { align: 'center' });
    doc.moveDown(0.5);
    doc
      .fontSize(12)
      .font('Helvetica')
      .fillColor('#555555')
      .text(organisationName, { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#777777').text(`Generated: ${generatedAt}`, { align: 'center' });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#777777').text(`Period: ${periodStart} to ${periodEnd}`, {
      align: 'center',
    });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#777777').text(`BAS status: ${basStatus}`, { align: 'center' });

    addRule(doc);

    // ── Status banner ──────────────────────────────────────
    doc
      .fontSize(10)
      .font('Helvetica-Bold')
      .fillColor('#7c2d12')
      .text(
        'Working paper only — this document is not evidence that the BAS has been lodged with the ATO. ' +
          'Lodgement status and any ATO reference number are shown in the Summary below.',
        { align: 'left' },
      );
    addRule(doc);

    // ── Summary ────────────────────────────────────────────
    addHeading(doc, 'Summary');
    addField(doc, 'Total payable (Label 9)', formatCents(totalPayableCents));
    addField(doc, 'BAS status', basStatus);
    if (lodgedAt) {
      addField(doc, 'Lodged at', lodgedAt);
    }
    if (atoReferenceNumber) {
      addField(doc, 'ATO reference number', atoReferenceNumber);
    }
    if (!lodgedAt) {
      addField(doc, 'Lodged with the ATO', 'No — not lodged');
    }

    addRule(doc);

    // ── Full label table ───────────────────────────────────
    addHeading(doc, 'BAS Labels');
    if (labels.length > 0) {
      const tableLeft = doc.page.margins.left;
      const colLabel = tableLeft;
      const colDesc = tableLeft + 70;
      const colAmount = tableLeft + 340;

      checkPageBreak(doc, 40 + labels.length * 16);
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#555555');
      const headerY = doc.y;
      doc.text('Label', colLabel, headerY, { width: 65 });
      doc.text('Description', colDesc, headerY, { width: 265 });
      doc.text('Amount', colAmount, headerY, { width: 100, align: 'right' });
      doc.y = headerY + doc.currentLineHeight();
      doc.moveDown(0.2);

      doc.font('Helvetica').fontSize(9).fillColor('#1a1a1a');
      for (const row of labels) {
        checkPageBreak(doc, 16);
        const rowY = doc.y;
        const bold = row.label === 'Label 9';
        if (bold) doc.font('Helvetica-Bold');
        doc.text(row.label, colLabel, rowY, { width: 65 });
        doc.text(row.description, colDesc, rowY, { width: 265 });
        doc.text(row.display ?? formatCents(row.cents), colAmount, rowY, {
          width: 100,
          align: 'right',
        });
        doc.y = rowY + doc.currentLineHeight();
        if (bold) doc.font('Helvetica');
        doc.moveDown(0.1);
      }
    } else {
      doc.fontSize(10).font('Helvetica').fillColor('#999999').text('No label data available.');
    }

    addRule(doc);

    // ── Field mapping / source evidence ────────────────────
    addHeading(doc, 'Field Mapping — Source Evidence');
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#555555')
      .text(
        'Each BAS field below is traced to the ledger entries it was calculated from. ' +
          'Entry IDs are the audit trail: re-running the period from these entries must reproduce the figures above.',
      );
    doc.moveDown(0.3);

    const mappingKeys = Object.keys(fieldMapping);
    if (mappingKeys.length > 0) {
      for (const key of mappingKeys) {
        const entry = fieldMapping[key]!;
        const ids = entry.sourceEntryIds ?? [];
        checkPageBreak(doc, 48);
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#1a1a1a').text(`${key}: ${formatCents(entry.cents)}`);
        doc
          .fontSize(9)
          .font('Helvetica')
          .fillColor('#555555')
          .text(
            ids.length === 0
              ? 'No source entries (derived or zero field).'
              : `${ids.length} source entr${ids.length === 1 ? 'y' : 'ies'}: ${ids.slice(0, 3).join(', ')}${ids.length > 3 ? ` … and ${ids.length - 3} more` : ''}`,
          );
        doc.moveDown(0.2);
      }
    } else {
      doc.fontSize(10).font('Helvetica').fillColor('#999999').text('No field mapping available.');
    }

    addRule(doc);

    // ── Approval history ───────────────────────────────────
    addHeading(doc, 'Client Approval History');
    if (approvals.length > 0) {
      for (const approval of approvals) {
        checkPageBreak(doc, 64);
        doc
          .fontSize(10)
          .font('Helvetica-Bold')
          .fillColor('#1a1a1a')
          .text(
            `${approval.status} — requested ${approval.requestedAt.split('T')[0]} by ${approval.requestedByUserId}`,
          );
        if (approval.decidedByUserId) {
          doc
            .fontSize(9)
            .font('Helvetica')
            .fillColor('#555555')
            .text(
              `Decided ${(approval.decidedAt ?? '').split('T')[0]} by ${approval.decidedByUserId}${approval.selfApproved ? ' (self-approval, explicitly acknowledged)' : ''}`,
            );
        }
        if (approval.note) {
          doc.fontSize(9).font('Helvetica').fillColor('#555555').text(`Note: ${approval.note}`);
        }
        if (approval.reason) {
          doc.fontSize(9).font('Helvetica').fillColor('#555555').text(`Reason: ${approval.reason}`);
        }
        doc.moveDown(0.3);
      }
    } else {
      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('#999999')
        .text(
          basStatus === 'DRAFT'
            ? 'No approval requested yet — this BAS has not been submitted for client approval.'
            : 'No approval records found for this BAS return.',
        );
    }

    addRule(doc);

    // ── Footer / compliance notice ─────────────────────────
    doc.moveDown(0.5);
    checkPageBreak(doc, 60);
    doc
      .fontSize(8)
      .font('Helvetica')
      .fillColor('#999999')
      .text(
        'This working paper is generated for Australian tax compliance purposes. ' +
          'Records must be retained for 5 years per the Tax Administration Act 1953.',
        { align: 'center' },
      );
    doc.moveDown(0.3);
    doc
      .fontSize(8)
      .fillColor('#999999')
      .text('ClearCompliance APGMS — Tax obligations. Clearly handled.', { align: 'center' });

    doc.end();
  });
}
