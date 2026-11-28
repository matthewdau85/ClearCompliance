// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import {
  NoTfnWithholdingService,
  NO_TFN_WITHHOLDING_RATE,
  NO_TFN_WITHHOLDING_RATE_FOREIGN_RESIDENT,
} from './noTfnWithholdingService.js';

describe('NoTfnWithholdingService', () => {
  const service = new NoTfnWithholdingService();

  it('should expose the correct Scale 4 rates (47% resident, 45% foreign)', () => {
    expect(NO_TFN_WITHHOLDING_RATE).toBe(0.47);
    expect(NO_TFN_WITHHOLDING_RATE_FOREIGN_RESIDENT).toBe(0.45);
  });

  it('should withhold 47% for a resident by default', () => {
    expect(service.calculateNoTfnWithholding(100000)).toBe(47000);
  });

  it('should withhold 45% for a foreign resident', () => {
    expect(service.calculateNoTfnWithholding(100000, true)).toBe(45000);
  });

  it('should report the foreign-resident rate in the breakdown', () => {
    const result = service.calculateWithBreakdown(100000, true);
    expect(result.rateApplied).toBe(0.45);
    expect(result.withholdingCents).toBe(45000);
    expect(result.netPaymentCents).toBe(55000);
    expect(result.isNoTfnWithholding).toBe(true);
  });

  it('should report the resident rate in the breakdown by default', () => {
    const result = service.calculateWithBreakdown(100000);
    expect(result.rateApplied).toBe(0.47);
    expect(result.withholdingCents).toBe(47000);
    expect(result.netPaymentCents).toBe(53000);
  });

  it('should throw for a negative gross payment', () => {
    expect(() => service.calculateNoTfnWithholding(-100)).toThrow(
      'Gross payment cannot be negative',
    );
  });

  it('should record the foreign-resident rate in ledger metadata', () => {
    const metadata = service.buildNoTfnMetadata(undefined, true);
    expect(JSON.parse(metadata).noTfnRate).toBe(0.45);
    expect(JSON.parse(metadata).noTfnWithholding).toBe(true);
  });

  it('should record the resident rate in ledger metadata by default', () => {
    const metadata = service.buildNoTfnMetadata();
    expect(JSON.parse(metadata).noTfnRate).toBe(0.47);
  });
});
