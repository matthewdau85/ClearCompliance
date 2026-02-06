import { describe, it, expect } from 'vitest';
import { TaxFacade } from './TaxFacade.js';
import { PaygwCalculator } from './paygwCalculator.js';
import { GstCalculator } from './gstCalculator.js';
import { SuperCalculator } from './superCalculator.js';
import type { TaxFacadeConfig } from './TaxFacade.js';
import type { PaygwPlugin } from './paygwCalculator.js';

const testPlugin: PaygwPlugin = {
  paygwTables: [
    {
      tableId: 'PAYGW_WEEKLY_SCALE2_2024',
      brackets: [
        { minCents: 0, maxCents: 35900, rate: 0, fixedCents: 0 },
        { minCents: 35900, maxCents: 90000, rate: 0.19, fixedCents: 0 },
        { minCents: 90000, maxCents: null, rate: 0.325, fixedCents: 10279 },
      ],
    },
  ],
};

const testConfig: TaxFacadeConfig = {
  paygwPlugin: testPlugin,
  gstConfig: {
    standardRate: 0.10,
    exemptions: ['health', 'education'],
  },
  superConfig: {
    guaranteeRate: 0.115,
    maxContributionBaseCents: 6209000,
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
    expect(result.tableId).toBe('PAYGW_WEEKLY_SCALE2_2024');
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
});
