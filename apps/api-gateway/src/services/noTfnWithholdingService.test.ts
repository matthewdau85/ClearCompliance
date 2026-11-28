// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for residency-aware no-TFN withholding (NAT 1004 Scale 4).
 *
 * Source: ATO "Tax file number (TFN) declarations" — "You must withhold
 * 47% from any payment you make to a resident payee and 45% from a
 * foreign resident payee". Working holiday makers without a TFN are
 * withheld at 45% (ATO Schedule 15).
 */
import { describe, expect, it } from 'vitest';
import {
  getNoTfnWithholdingRate,
  NO_TFN_WITHHOLDING_RATE_FOREIGN_RESIDENT,
  NO_TFN_WITHHOLDING_RATE_RESIDENT,
  NoTfnWithholdingService,
} from './noTfnWithholdingService.js';

const service = new NoTfnWithholdingService();

describe('NoTfnWithholdingService — rate by residency', () => {
  it('should withhold 47% for residents', () => {
    expect(NO_TFN_WITHHOLDING_RATE_RESIDENT).toBe(0.47);
    expect(service.calculateNoTfnWithholding(100000, 'RESIDENT')).toBe(47000);
    expect(service.calculateNoTfnWithholding(100000)).toBe(47000); // default
  });

  it('should withhold 45% for foreign residents', () => {
    expect(NO_TFN_WITHHOLDING_RATE_FOREIGN_RESIDENT).toBe(0.45);
    expect(service.calculateNoTfnWithholding(100000, 'FOREIGN_RESIDENT')).toBe(45000);
  });

  it('should withhold 45% for working holiday makers without a TFN', () => {
    expect(service.calculateNoTfnWithholding(100000, 'WORKING_HOLIDAY')).toBe(45000);
  });

  it('should resolve the rate from residency', () => {
    expect(getNoTfnWithholdingRate('RESIDENT')).toBe(0.47);
    expect(getNoTfnWithholdingRate('FOREIGN_RESIDENT')).toBe(0.45);
    expect(getNoTfnWithholdingRate('WORKING_HOLIDAY')).toBe(0.45);
  });

  it('should report the rate and residency in the breakdown', () => {
    const result = service.calculateWithBreakdown(100000, 'FOREIGN_RESIDENT');
    expect(result.rateApplied).toBe(0.45);
    expect(result.withholdingCents).toBe(45000);
    expect(result.netPaymentCents).toBe(55000);
    expect(result.residencyStatus).toBe('FOREIGN_RESIDENT');
  });

  it('should record residency and rate in entry metadata', () => {
    const metadata = JSON.parse(service.buildNoTfnMetadata({}, 'FOREIGN_RESIDENT'));
    expect(metadata.noTfnWithholding).toBe(true);
    expect(metadata.noTfnRate).toBe(0.45);
    expect(metadata.residencyStatus).toBe('FOREIGN_RESIDENT');
    const residentMetadata = JSON.parse(service.buildNoTfnMetadata({}));
    expect(residentMetadata.noTfnRate).toBe(0.47);
  });

  it('should verify foreign-resident entries at 45% from their metadata', async () => {
    const grossEntry = {
      id: 'gross_1',
      entryType: 'PAYROLL_GROSS',
      amountCents: -100000,
      description: 'foreign payee',
      metadata: service.buildNoTfnMetadata({}, 'FOREIGN_RESIDENT'),
      postedAt: new Date(),
    };
    const withheldEntry = {
      id: 'withheld_1',
      entryType: 'PAYGW_WITHHELD',
      amountCents: 45000,
      description: 'foreign payee',
      metadata: service.buildNoTfnMetadata({}, 'FOREIGN_RESIDENT'),
      postedAt: new Date(),
    };
    const prisma = {
      ledgerEntry: {
        findMany: async () => [grossEntry, withheldEntry],
      },
    } as never;
    const dbService = new NoTfnWithholdingService(prisma);
    const mismatches = await dbService.verifyNoTfnRates('org_1', 'period_1');
    expect(mismatches).toHaveLength(0); // 45% is correct for a foreign resident
  });
});
