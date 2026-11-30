// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * FTC Calculator Tests — date-banded ATO rates (QC105117, 2025-26).
 *
 * All period figures are transcribed verbatim from the ATO rates page:
 *   P1 2025-07-01–2025-08-03: liquid 18.4 / 50.8; E85 0 / 21.73;
 *     LPG 0 / 16.6; LNG/CNG 0 / 34.8 per kg; B100 0 / 16.9
 *   P2 2025-08-04–2026-02-01: liquid 19.2 / 51.6; E85 0 / 22.105;
 *     LPG 0 / 16.9; LNG/CNG 0 / 35.4 per kg; B100 0 / 17.2
 *   P3 2026-02-02–2026-03-31: liquid 20.2 / 52.6; E85 0 / 22.51;
 *     LPG 0 / 17.2; LNG/CNG 0 / 36.0 per kg; B100 0 / 17.5
 *   P4 2026-04-01–2026-06-30: liquid 20.6 / 20.6; E85 8.87 / 8.87;
 *     LPG 6.8 / 6.8; LNG/CNG 14.1 / 14.1 per kg; B100 6.9 / 6.9
 */

import { describe, it, expect } from 'vitest';
import {
  FtcCalculator,
  FtcCalculationError,
  checkFtcRatesCurrency,
  normaliseFtcFuelType,
  type FtcConfig,
} from './ftcCalculator.js';
import { ftcConfig as ftc2025 } from '../../../plugins/src/au-2025/index.js';

const calc = new FtcCalculator(ftc2025);

describe('FtcCalculator — date-banded rates (au-2025)', () => {
  it('P1 diesel on-road 1000L (2025-07-15) → 18,400c', () => {
    const r = calc.calculate({
      litres: 1000,
      fuelType: 'DIESEL',
      useType: 'on-road',
      acquisitionDate: '2025-07-15',
    });
    expect(r.creditCents).toBe(18400);
    expect(r.ratePerLitreCents).toBe(18.4);
    expect(r.ratePeriod).toEqual({ from: '2025-07-01', to: '2025-08-03' });
  });

  it('P1 diesel off-road 1000L → 50,800c', () => {
    const r = calc.calculate({
      litres: 1000,
      fuelType: 'DIESEL',
      useType: 'off-road',
      acquisitionDate: '2025-07-15',
    });
    expect(r.creditCents).toBe(50800);
  });

  it('petrol on-road uses the liquid-fuels row (same as diesel)', () => {
    const r = calc.calculate({
      litres: 100,
      fuelType: 'PETROL',
      useType: 'on-road',
      acquisitionDate: '2025-08-10',
    });
    expect(r.ratePerLitreCents).toBe(19.2);
    expect(r.creditCents).toBe(1920);
  });

  it('period boundary: 2025-08-03 is P1 (18.4c), 2025-08-04 is P2 (19.2c)', () => {
    const p1 = calc.calculate({
      litres: 100,
      fuelType: 'DIESEL',
      useType: 'on-road',
      acquisitionDate: '2025-08-03',
    });
    const p2 = calc.calculate({
      litres: 100,
      fuelType: 'DIESEL',
      useType: 'on-road',
      acquisitionDate: '2025-08-04',
    });
    expect(p1.ratePerLitreCents).toBe(18.4);
    expect(p2.ratePerLitreCents).toBe(19.2);
  });

  it('P3 LPG off-road 100L → 1,720c; P3 LPG on-road → 0c (rate is 0, not an error)', () => {
    const off = calc.calculate({
      litres: 100,
      fuelType: 'LPG',
      useType: 'off-road',
      acquisitionDate: '2026-02-10',
    });
    const on = calc.calculate({
      litres: 100,
      fuelType: 'LPG',
      useType: 'on-road',
      acquisitionDate: '2026-02-10',
    });
    expect(off.creditCents).toBe(1720);
    expect(on.creditCents).toBe(0);
    expect(on.ratePerLitreCents).toBe(0);
  });

  it('P2 LNG/CNG off-road is priced per kilogram: 100kg → 3,540c', () => {
    const r = calc.calculate({
      kilograms: 100,
      fuelType: 'LNG_CNG',
      useType: 'off-road',
      acquisitionDate: '2025-09-01',
    });
    expect(r.unit).toBe('KILOGRAM');
    expect(r.ratePerLitreCents).toBe(35.4);
    expect(r.creditCents).toBe(3540);
  });

  it('LNG/CNG supplied in litres → error (per-kilogram pricing)', () => {
    expect(() =>
      calc.calculate({
        litres: 100,
        fuelType: 'CNG',
        useType: 'off-road',
        acquisitionDate: '2025-09-01',
      }),
    ).toThrow(FtcCalculationError);
  });

  it('P4 E85 on-road 100L → 887c (excise-cut period, both uses 8.87c)', () => {
    const r = calc.calculate({
      litres: 100,
      fuelType: 'E85',
      useType: 'on-road',
      acquisitionDate: '2026-05-01',
    });
    expect(r.creditCents).toBe(887);
  });

  it('P4 liquid fuels on-road and off-road are both 20.6c', () => {
    const on = calc.calculate({
      litres: 100,
      fuelType: 'DIESEL',
      useType: 'on-road',
      acquisitionDate: '2026-04-15',
    });
    const off = calc.calculate({
      litres: 100,
      fuelType: 'DIESEL',
      useType: 'off-road',
      acquisitionDate: '2026-04-15',
    });
    expect(on.ratePerLitreCents).toBe(20.6);
    expect(off.ratePerLitreCents).toBe(20.6);
  });

  it('P1 B100 off-road 100L → 1,690c; blended E10 follows the blended row', () => {
    const b100 = calc.calculate({
      litres: 100,
      fuelType: 'B100',
      useType: 'off-road',
      acquisitionDate: '2025-07-15',
    });
    const e10 = calc.calculate({
      litres: 100,
      fuelType: 'E10',
      useType: 'off-road',
      acquisitionDate: '2025-07-15',
    });
    expect(b100.creditCents).toBe(1690);
    expect(e10.ratePerLitreCents).toBe(50.8);
  });

  it('avgas and avtur are ineligible ($0 with a s 41-30 reason, not an error)', () => {
    const avgas = calc.calculate({ litres: 100, fuelType: 'AVGAS', useType: 'off-road' });
    const avtur = calc.calculate({ litres: 100, fuelType: 'AVTUR', useType: 'off-road' });
    expect(avgas.creditCents).toBe(0);
    expect(avgas.ineligibleReason).toContain('41-30');
    expect(avtur.creditCents).toBe(0);
    expect(avtur.ineligibleReason).toContain('41-30');
  });

  it('missing acquisition date with date-banded rates → error (refuse, do not guess)', () => {
    expect(() =>
      calc.calculate({ litres: 100, fuelType: 'DIESEL', useType: 'on-road' }),
    ).toThrow(/Acquisition date is required/);
  });

  it('acquisition date past coverage (2026-07-15) → error naming coverage end', () => {
    expect(() =>
      calc.calculate({
        litres: 100,
        fuelType: 'DIESEL',
        useType: 'on-road',
        acquisitionDate: '2026-07-15',
      }),
    ).toThrow(/coverage ends 2026-06-30/);
  });

  it('getRate returns the latest period rate', () => {
    expect(calc.getRate('DIESEL', 'on-road')).toBe(20.6);
    expect(calc.getRate('LPG', 'off-road')).toBe(6.8);
  });
});

describe('FtcCalculator — legacy static fallback', () => {
  const legacyConfig: FtcConfig = {
    rates: [
      { fuelType: 'DIESEL', useType: 'on-road', ratePerLitreCents: 20.8 },
      { fuelType: 'DIESEL', useType: 'off-road', ratePerLitreCents: 49.6 },
    ],
    effectiveFrom: '2024-07-01',
  };

  it('old static configs still calculate, flagged as legacy', () => {
    const legacy = new FtcCalculator(legacyConfig);
    const r = legacy.calculate({ litres: 100, fuelType: 'DIESEL', useType: 'on-road' });
    expect(r.creditCents).toBe(2080);
    expect(r.usedLegacyStaticRates).toBe(true);
  });
});

describe('normaliseFtcFuelType', () => {
  it('maps DIESEL/PETROL to LIQUID_FUELS, B5/B20/E10 to BLENDED', () => {
    expect(normaliseFtcFuelType('DIESEL')).toBe('LIQUID_FUELS');
    expect(normaliseFtcFuelType('petrol')).toBe('LIQUID_FUELS');
    expect(normaliseFtcFuelType('B20')).toBe('BLENDED');
    expect(normaliseFtcFuelType('E10')).toBe('BLENDED');
    expect(normaliseFtcFuelType('CNG')).toBe('LNG_CNG');
    expect(normaliseFtcFuelType('LPG')).toBe('LPG');
  });
});

describe('checkFtcRatesCurrency', () => {
  it('CURRENT well before coverage end', () => {
    const s = checkFtcRatesCurrency(ftc2025, new Date('2026-05-15'));
    expect(s.status).toBe('CURRENT');
    expect(s.coveredThrough).toBe('2026-06-30');
    expect(s.daysRemaining).toBe(46);
  });

  it('EXPIRING_SOON within 30 days of coverage end', () => {
    const s = checkFtcRatesCurrency(ftc2025, new Date('2026-06-15'));
    expect(s.status).toBe('EXPIRING_SOON');
    expect(s.daysRemaining).toBe(15);
  });

  it('EXPIRED past coverage end', () => {
    const s = checkFtcRatesCurrency(ftc2025, new Date('2026-07-01'));
    expect(s.status).toBe('EXPIRED');
    expect(s.daysRemaining).toBe(-1);
  });

  it('LEGACY_STATIC for configs without rate periods', () => {
    const s = checkFtcRatesCurrency(
      { rates: [], effectiveFrom: '2024-07-01' },
      new Date('2026-01-01'),
    );
    expect(s.status).toBe('LEGACY_STATIC');
  });
});
