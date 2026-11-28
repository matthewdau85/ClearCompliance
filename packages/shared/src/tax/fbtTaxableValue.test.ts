// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * FBT Taxable-Value Tests
 *
 * Hand-verified against the ATO's published methods (FBT year ending
 * 31 March 2026: statutory car rate 20%, benchmark interest rate 8.62%,
 * deemed depreciation 25%, car-parking threshold $11.03/day, motor
 * vehicle (other than a car) 69c / 80c / 20c per km).
 */

import { describe, it, expect } from 'vitest';
import {
  calculateFbtTaxableValue,
  deemedDepreciationCents,
  deemedInterestCents,
  FbtTaxableValueError,
  type FbtTaxableValueConfig,
} from './fbtTaxableValue.js';
import { FbtCalculator } from './fbtCalculator.js';

const CONFIG: FbtTaxableValueConfig = {
  carStatutoryRate: 0.2,
  benchmarkInterestRate: 0.0862,
  deemedDepreciationRate: 0.25,
  carParkingThresholdCents: 1103,
  nonCarCentsPerKm: { upTo2500Cc: 69, over2500Cc: 80, motorcycle: 20 },
};

describe('calculateFbtTaxableValue — car (statutory formula)', () => {
  it('base $50,000, full year → $10,000', () => {
    const r = calculateFbtTaxableValue(
      { benefitType: 'CAR_STATUTORY', baseValueCents: 5000000, daysAvailable: 365 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(1000000);
    expect(r.method).toContain('Statutory formula');
  });

  it('base $50,000, 183 days → $5,013.70', () => {
    // round(5,000,000 x 0.20 x 183/365) = 501,370c
    const r = calculateFbtTaxableValue(
      { benefitType: 'CAR_STATUTORY', baseValueCents: 5000000, daysAvailable: 183 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(501370);
  });

  it('employee contribution reduces the value', () => {
    const r = calculateFbtTaxableValue(
      {
        benefitType: 'CAR_STATUTORY',
        baseValueCents: 5000000,
        daysAvailable: 183,
        employeeContributionCents: 200000,
      },
      CONFIG,
    );
    expect(r.grossValueCents).toBe(501370);
    expect(r.taxableValueCents).toBe(301370);
  });

  it('rejects days available beyond the year', () => {
    expect(() =>
      calculateFbtTaxableValue(
        { benefitType: 'CAR_STATUTORY', baseValueCents: 5000000, daysAvailable: 366 },
        CONFIG,
      ),
    ).toThrow(FbtTaxableValueError);
  });
});

describe('calculateFbtTaxableValue — car (operating cost)', () => {
  it('total costs $15,000 x 40% private use → $6,000', () => {
    const r = calculateFbtTaxableValue(
      {
        benefitType: 'CAR_OPERATING_COST',
        totalOperatingCostsCents: 1500000,
        privateUsePercent: 40,
      },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(600000);
  });

  it('builds deemed costs from written-down value: $10,000 + $10,000 dep + $3,448 interest, 40% → $9,379.20', () => {
    // WDV $40,000: deemed dep 25% = $10,000; deemed interest 8.62% = $3,448
    // total $23,448 x 40% = $9,379.20
    const r = calculateFbtTaxableValue(
      {
        benefitType: 'CAR_OPERATING_COST',
        otherOperatingCostsCents: 1000000,
        writtenDownValueCents: 4000000,
        privateUsePercent: 40,
      },
      CONFIG,
    );
    expect(r.breakdown.totalOperatingCostsCents).toBe(2344800);
    expect(r.breakdown.deemedDepreciationCents).toBe(1000000);
    expect(r.breakdown.deemedInterestCents).toBe(344800);
    expect(r.taxableValueCents).toBe(937920);
  });

  it('needs either a total or the WDV components', () => {
    expect(() =>
      calculateFbtTaxableValue(
        { benefitType: 'CAR_OPERATING_COST', privateUsePercent: 40 },
        CONFIG,
      ),
    ).toThrow(FbtTaxableValueError);
  });
});

describe('deemed cost helpers', () => {
  it('depreciation 25% and interest 8.62% of WDV', () => {
    expect(deemedDepreciationCents(4000000, CONFIG)).toBe(1000000);
    expect(deemedInterestCents(4000000, CONFIG)).toBe(344800);
  });
});

describe('calculateFbtTaxableValue — other benefit types', () => {
  it('expense payment $5,000 less $500 contribution → $4,500', () => {
    const r = calculateFbtTaxableValue(
      { benefitType: 'EXPENSE_PAYMENT', amountPaidCents: 500000, employeeContributionCents: 50000 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(450000);
  });

  it('loan $20,000 at 8.62% less $500 interest paid → $1,224', () => {
    // Notional round(2,000,000 x 0.0862) = $1,724; less $500 = $1,224
    const r = calculateFbtTaxableValue(
      { benefitType: 'LOAN', loanBalanceCents: 2000000, actualInterestCents: 50000 },
      CONFIG,
    );
    expect(r.breakdown.notionalInterestCents).toBe(172400);
    expect(r.taxableValueCents).toBe(122400);
  });

  it('loan where actual interest exceeds notional → $0 (never negative)', () => {
    const r = calculateFbtTaxableValue(
      { benefitType: 'LOAN', loanBalanceCents: 2000000, actualInterestCents: 200000 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(0);
  });

  it('car parking $15/day x 200 days → $3,000', () => {
    const r = calculateFbtTaxableValue(
      { benefitType: 'CAR_PARKING', lowestDailyFeeCents: 1500, daysParked: 200 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(300000);
  });

  it('car parking $10/day → $0 (below the $11.03 threshold)', () => {
    const r = calculateFbtTaxableValue(
      { benefitType: 'CAR_PARKING', lowestDailyFeeCents: 1000, daysParked: 200 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(0);
  });

  it('housing market $30,000 less $12,000 paid → $18,000', () => {
    const r = calculateFbtTaxableValue(
      { benefitType: 'HOUSING', marketRentCents: 3000000, rentPaidByEmployeeCents: 1200000 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(1800000);
  });

  it('motor vehicle (other than a car): 10,000km over 2500cc at 80c → $8,000', () => {
    const r = calculateFbtTaxableValue(
      { benefitType: 'MOTOR_VEHICLE_NON_CAR', engineBand: 'OVER_2500CC', privateKm: 10000 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(800000);
  });

  it('motorcycle 5,000km at 20c → $1,000', () => {
    const r = calculateFbtTaxableValue(
      { benefitType: 'MOTOR_VEHICLE_NON_CAR', engineBand: 'MOTORCYCLE', privateKm: 5000 },
      CONFIG,
    );
    expect(r.taxableValueCents).toBe(100000);
  });

  it('unsupported benefit type fails loudly with the supported list', () => {
    expect(() =>
      calculateFbtTaxableValue(
        // @ts-expect-error deliberately unsupported type
        { benefitType: 'LIVING_AWAY_FROM_HOME' },
        CONFIG,
      ),
    ).toThrow(/No ATO-published taxable-value method/);
  });
});

describe('taxable value chained into FBT payable', () => {
  it('car statutory $10,000 taxable value, Type 1 → FBT $9,776.94', () => {
    const tv = calculateFbtTaxableValue(
      { benefitType: 'CAR_STATUTORY', baseValueCents: 5000000, daysAvailable: 365 },
      CONFIG,
    );
    const fbt = new FbtCalculator({
      rate: 0.47,
      type1GrossUpRate: 2.0802,
      type2GrossUpRate: 1.8868,
    }).calculate({ taxableValueCents: tv.taxableValueCents, grossUpType: 1 });
    // Grossed-up $20,802.00 x 47% = $9,776.94
    expect(fbt.grossedUpValueCents).toBe(2080200);
    expect(fbt.fbtAmountCents).toBe(977694);
  });
});
