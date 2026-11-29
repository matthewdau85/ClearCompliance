// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Certificate PDF Service
 *
 * Renders a ClearLearn completion certificate as a PDF (pdfkit — the
 * same library the evidence-pack PDF builder already uses, so no new
 * dependency). The PDF states the course title, never the raw course
 * id, and states plainly when the course had no quiz instead of
 * printing a score.
 *
 * @module @clearcompliance/api-gateway
 */

import PDFDocument from 'pdfkit';

export interface CertificatePdfInput {
  certificateNumber: string;
  courseTitle: string | null;
  issuedAt: Date | string;
  expiresAt: Date | string | null;
  averageQuizScore: number | null;
  totalTimeMinutes: number;
}

function formatDate(value: Date | string): string {
  return new Date(value).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Build the certificate PDF and resolve with the complete Buffer.
 */
export function buildCertificatePdf(input: CertificatePdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 72 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer | string) =>
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)),
    );
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc
      .fontSize(11)
      .font('Helvetica')
      .fillColor('#555555')
      .text('ClearCompliance  ·  ClearLearn', { align: 'center' });
    doc.moveDown(1.5);
    doc.fontSize(28).font('Helvetica-Bold').fillColor('#1a1a1a').text('Certificate of Completion', {
      align: 'center',
    });
    doc.moveDown(0.5);
    doc
      .fontSize(12)
      .font('Helvetica')
      .fillColor('#333333')
      .text('This certifies completion of', { align: 'center' });
    doc.moveDown(0.5);
    doc
      .fontSize(18)
      .font('Helvetica-Bold')
      .fillColor('#1a1a1a')
      .text(input.courseTitle ?? 'ClearLearn course', { align: 'center' });
    doc.moveDown(1.5);

    const scoreLine =
      input.averageQuizScore === null
        ? 'Assessment: read-only course — no quiz, so no score is shown.'
        : `Average quiz score: ${input.averageQuizScore}%`;
    doc.fontSize(12).font('Helvetica').fillColor('#333333');
    doc.text(`Certificate: ${input.certificateNumber}`, { align: 'center' });
    doc.text(`Issued: ${formatDate(input.issuedAt)}`, { align: 'center' });
    doc.text(
      input.expiresAt ? `Expires: ${formatDate(input.expiresAt)}` : 'No expiry recorded',
      { align: 'center' },
    );
    doc.text(scoreLine, { align: 'center' });
    doc.text(`Time spent: ${input.totalTimeMinutes} minutes`, { align: 'center' });
    doc.moveDown(2);
    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#777777')
      .text(
        'ClearLearn is general education about Australian tax obligations, not tax advice. ' +
          'Rates, thresholds and ATO rules change — check the current figures on ato.gov.au.',
        { align: 'center' },
      );

    doc.end();
  });
}
