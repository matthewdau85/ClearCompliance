// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { TaxFacade } from './TaxFacade.js';
import { PaygwCalculator } from './paygwCalculator.js';
import { GstCalculator } from './gstCalculator.js';
import { SuperCalculator } from './superCalculator.js';
import { FbtCalculator } from './fbtCalculator.js';
import type { TaxFacadeConfig } from './TaxFacade.js';
import type { PaygwPlugin } from './paygwCalculator.js';

const testPlugin: PaygwPlugin = {
  coefficientTables: [
    {
      tableId: 'SCALE2_2024',
      coefficients: [
        { maxWeeklyDollars: 361, a: 0, b: 0 },
        { maxWeeklyDollars: 500, a: 0.16, b: 57.8462 },
        { maxWeeklyDollars: null, a: 0.3227, b: 180.0385 },
      ],
    },
  ],
  stslRatesTft: [{ maxWeeklyDollars: null, rate: 0 }],
  stslRatesNoTft: [{ maxWeeklyDollars: null, rate: 0 }],
};

const testConfig: TaxFacadeConfig = {
  paygwPlugin: testPlugin,
  gstConfig: {
    standardRate: 0.1,
    exemptions: ['health', 'education'],
  },
  superConfig: {
    guaranteeRate: 0.115,
    maxContributionBaseCents: 6209000,
  },
  fbtConfig: {
    rate: 0.47,
    type1GrossUpRate: 2.0802,
    type2GrossUpRate: 1.8868,
  },
};

describe('TaxFacade', () => {
  it('should create facade without plugin', () => {
    // "without plugin" here means with default/minimal config
    const facade = new TaxFacade(testConfig);
    expect(facade).toBeDefined();
    expect(facade.getCalculators()).toBeDefined();
  });

  it('should expose all calculator types', () => {
    const facade = new TaxFacade(testConfig);
    const calcs = facade.getCalculators();
    expect(calcs.paygw).toBeInstanceOf(PaygwCalculator);
    expect(calcs.gst).toBeInstanceOf(GstCalculator);
    expect(calcs.super).toBeInstanceOf(SuperCalculator);
    expect(calcs.fbt).toBeInstanceOf(FbtCalculator);
  });

  it('should calculate PAYGW via facade', () => {
    const facade = new TaxFacade(testConfig);
    const result = facade.calculatePaygw({
      grossCents: 50000,
      payPeriod: 'WEEKLY',
      claimsTaxFreeThreshold: true,
      effectiveDate: new Date('2024-07-01'),
    });
    expect(result.grossCents).toBe(50000);
    expect(result.taxCents).toBeGreaterThanOrEqual(0);
    expect(result.netCents).toBe(result.grossCents - result.taxCents);
    expect(result.tableId).toBe('SCALE2_2024');
  });

  it('should calculate GST via facade', () => {
    const facade = new TaxFacade(testConfig);
    const result = facade.calculateGst({
      amountCents: 10000,
      isGstInclusive: false,
    });
    expect(result.gstAmountCents).toBe(1000);
    expect(result.gstInclusiveAmountCents).toBe(11000);
  });

  it('should calculate Super via facade', () => {
    const facade = new TaxFacade(testConfig);
    const result = facade.calculateSuper({
      oteCents: 500000,
      payPeriod: 'QUARTERLY',
    });
    expect(result.superAmountCents).toBe(Math.round(500000 * 0.115));
    expect(result.rate).toBe(0.115);
  });

  it('should calculate FBT via facade', () => {
    const facade = new TaxFacade(testConfig);
    const result = facade.calculateFbt({
      taxableValueCents: 1000000,
      grossUpType: 1,
    });
    // 1000000 * 2.0802 = 2080200
    expect(result.grossedUpValueCents).toBe(2080200);
    // 2080200 * 0.47 = 977694
    expect(result.fbtAmountCents).toBe(977694);
    expect(result.fbtRate).toBe(0.47);
    expect(result.grossUpRate).toBe(2.0802);
  });

  it('should throw when FBT not configured', () => {
    const configWithoutFbt: TaxFacadeConfig = {
      paygwPlugin: testPlugin,
      gstConfig: { standardRate: 0.1, exemptions: [] },
      superConfig: { guaranteeRate: 0.115, maxContributionBaseCents: 6209000 },
    };
    const facade = new TaxFacade(configWithoutFbt);
    expect(() => facade.calculateFbt({ taxableValueCents: 1000000, grossUpType: 1 })).toThrow(
      'FBT calculator not configured',
    );
  });
});
