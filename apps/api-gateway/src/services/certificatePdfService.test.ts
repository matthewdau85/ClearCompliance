// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Certificate PDF Service Tests
 */

import { describe, it, expect } from 'vitest';
import { buildCertificatePdf } from './certificatePdfService.js';

describe('buildCertificatePdf', () => {
  it('produces a non-empty PDF for a scored certificate', async () => {
    const pdf = await buildCertificatePdf({
      certificateNumber: 'CC-CERT-2026-00001',
      courseTitle: 'PAYGW Fundamentals',
      issuedAt: new Date('2026-11-29T00:00:00.000Z'),
      expiresAt: new Date('2027-11-29T00:00:00.000Z'),
      averageQuizScore: 90,
      totalTimeMinutes: 45,
    });
    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(pdf.length).toBeGreaterThan(500);
    expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF');
  });

  it('produces a PDF for a certificate with no quiz score (null, not 100)', async () => {
    const pdf = await buildCertificatePdf({
      certificateNumber: 'CC-CERT-2026-00002',
      courseTitle: 'Record Keeping for Tax',
      issuedAt: new Date('2026-11-29T00:00:00.000Z'),
      expiresAt: null,
      averageQuizScore: null,
      totalTimeMinutes: 20,
    });
    expect(pdf.length).toBeGreaterThan(500);
    expect(pdf.subarray(0, 4).toString('ascii')).toBe('%PDF');
  });
});
