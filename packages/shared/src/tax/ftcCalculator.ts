// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * FTC (Fuel Tax Credits) Calculator
 *
 * Australian Fuel Tax Credits provide credits for fuel used in business
 * activities. Rates vary by fuel type and whether the vehicle is used
 * on-road or off-road.
 *
 * Formula:
 *   creditCents = round(quantity × ratePerUnitCents)
 *
 * Off-road use attracts higher credits (full excise) while on-road
 * diesel/petrol receives a reduced road-user charge rate.
 *
 * WHY RATES ARE DATE-BANDED: the ATO revises FTC rates at least twice a
 * year (February and August CPI indexation, plus ad-hoc excise changes —
 * 2026 alone had changes on 2 Feb, 1 Apr, 1 Jul and 3 Aug), and the rate
 * that applies is the one in force ON THE DATE THE FUEL WAS ACQUIRED, not
 * the lodgment date. A single static rate table "effective 2025-07-01"
 * cannot be right: the four ATO tables inside 2025-26 alone run 18.4c to
 * 20.6c on-road for liquid fuels, and the old static values (20.8c /
 * 49.6c / 14.2c) match NO published 2025-26 table. Rates therefore live
 * in dated periods; a calculation without an acquisition date, or for a
 * date past the last covered period, is refused rather than silently
 * priced with a stale rate. `checkFtcRatesCurrency` lets a scheduled task
 * flag when the plugin's coverage is about to expire.
 *
 * FUEL TYPES follow the ATO business rates page (QC105117): liquid fuels
 * (diesel or petrol — one row), blended fuels (B5, B20, E10), E85, LPG,
 * LNG/CNG (per kilogram), B100. Aliases DIESEL/PETROL resolve to the
 * liquid-fuels row; B5/B20/E10 resolve to the blended row.
 *
 * AVGAS / AVTUR: NOT eligible for any fuel tax credit. Fuel Tax Act 2006
 * s 41-30 excludes fuel for use in aircraft (aviation gasoline and
 * aviation turbine fuel / Jet A1) — the duty on them is cost recovery for
 * aviation services, not general revenue. They return a $0 credit with an
 * explicit ineligibility reason, never a made-up rate.
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * One FTC rate row: a fuel type + use, in cents per unit.
 * `unit` is per litre except LNG/CNG, which the ATO prices per kilogram.
 */
export interface FtcRateRow {
  fuelType: string;
  useType: 'on-road' | 'off-road';
  ratePerLitreCents: number;
  /** Pricing unit; defaults to per-litre. LNG/CNG use per-kilogram. */
  unit?: 'LITRE' | 'KILOGRAM';
}

/**
 * One dated FTC rate period, transcribed verbatim from an ATO rates page.
 * `from`/`to` are inclusive ISO dates (the ATO's acquisition-date bands).
 */
export interface FtcRatePeriod {
  /** First acquisition date covered (inclusive, ISO date) */
  from: string;
  /** Last acquisition date covered (inclusive, ISO date) */
  to: string;
  rates: FtcRateRow[];
  /** Source note, e.g. 'ATO QC105117 Table 3' */
  note?: string;
}

/**
 * FTC configuration interface
 */
export interface FtcConfig {
  /**
   * Legacy static rates (pre-Nov-2026 shape).
   * @deprecated Use `ratePeriods`. Kept so older year plugins (au-2021..
   * au-2024) keep working; the calculator flags any result computed from
   * these as `usedLegacyStaticRates: true`.
   */
  rates?: Array<{
    fuelType: string;
    useType: 'on-road' | 'off-road';
    ratePerLitreCents: number;
  }>;
  /** ISO date when these rates became effective (legacy field) */
  effectiveFrom: string;
  /** Dated rate periods (preferred). When present, acquisition date is required. */
  ratePeriods?: FtcRatePeriod[];
  /** ISO date the rates were last verified against the ATO rates page */
  ratesCurrentAsOf?: string;
  /** ISO date of the next scheduled ATO revision (Feb/Aug indexation) */
  nextReviewDate?: string;
  /** ATO rates page these periods were transcribed from */
  sourceUrl?: string;
}

/**
 * Input for FTC calculation
 */
export interface FtcInput {
  /** Number of litres of fuel (liquids) */
  litres?: number;
  /** Number of kilograms of fuel (gaseous fuels: LNG/CNG) */
  kilograms?: number;
  /** Fuel type (e.g., 'DIESEL', 'PETROL', 'LPG', 'LNG_CNG', 'B100', 'AVGAS') */
  fuelType: string;
  /** Whether fuel is used on-road or off-road */
  useType: 'on-road' | 'off-road';
  /**
   * Date the fuel was acquired (ISO date). REQUIRED when the config uses
   * date-banded rate periods — the ATO rate follows the acquisition date.
   */
  acquisitionDate?: string | Date;
}

/**
 * Result of FTC calculation
 */
export interface FtcResult {
  /** Quantity priced (litres, or kilograms for gaseous fuels) */
  quantity: number;
  /** Pricing unit */
  unit: 'LITRE' | 'KILOGRAM';
  /** Number of litres (legacy field; 0 for kilogram-priced fuels) */
  litres: number;
  /** Fuel type used (as supplied) */
  fuelType: string;
  /** Use type */
  useType: 'on-road' | 'off-road';
  /** Credit amount in cents */
  creditCents: number;
  /** Rate applied in cents per unit */
  ratePerLitreCents: number;
  /** Dated rate period applied, if the config is date-banded */
  ratePeriod?: { from: string; to: string };
  /** True when the result came from the legacy static rates (stale-risk) */
  usedLegacyStaticRates?: boolean;
  /**
   * Set when the fuel is ineligible for any credit (avgas/avtur for use in
   * aircraft, Fuel Tax Act 2006 s 41-30). Credit is $0 by law, not by
   * missing data.
   */
  ineligibleReason?: string;
}

/**
 * Result of checking whether an FTC config's rate coverage is current.
 */
export interface FtcRatesCurrency {
  status: 'CURRENT' | 'EXPIRING_SOON' | 'EXPIRED' | 'LEGACY_STATIC';
  /** Last acquisition date covered by the config (ISO date), if date-banded */
  coveredThrough?: string;
  /** Whole days from asOf until coverage ends (negative when expired) */
  daysRemaining?: number;
  /** Next scheduled ATO review date, if configured */
  nextReviewDate?: string;
  message: string;
}

/**
 * Error thrown when FTC calculation fails
 */
export class FtcCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FtcCalculationError';
  }
}

/** Fuel types that are never eligible for FTC (Fuel Tax Act 2006 s 41-30). */
const INELIGIBLE_AIRCRAFT_FUELS = new Set(['AVGAS', 'AVTUR', 'JET_A1', 'AVIATION_GASOLINE']);

/**
 * Normalise a caller-supplied fuel type to the ATO's published rows.
 * DIESEL and PETROL are one ATO row ("liquid fuels"); B5/B20/E10 are one
 * blended-fuels row.
 */
export function normaliseFtcFuelType(fuelType: string): string {
  const upper = fuelType.toUpperCase().trim();
  if (upper === 'DIESEL' || upper === 'PETROL') return 'LIQUID_FUELS';
  if (upper === 'B5' || upper === 'B20' || upper === 'E10' || upper === 'BLENDED') {
    return 'BLENDED';
  }
  if (upper === 'LNG' || upper === 'CNG' || upper === 'LNG_CNG') return 'LNG_CNG';
  return upper;
}

/**
 * Check whether an FTC config's rate coverage is current as of a date.
 * Pure function for scheduled monitoring: EXPIRING_SOON within 30 days of
 * coverage end (or of the next review date), EXPIRED past coverage end,
 * LEGACY_STATIC when the config has no dated periods at all.
 */
export function checkFtcRatesCurrency(config: FtcConfig, asOf: Date): FtcRatesCurrency {
  if (!config.ratePeriods || config.ratePeriods.length === 0) {
    return {
      status: 'LEGACY_STATIC',
      nextReviewDate: config.nextReviewDate,
      message:
        'FTC rates are a single static table with no acquisition-date periods. ' +
        'Verify against the ATO rates page and migrate to date-banded ratePeriods.',
    };
  }
  const coveredThrough = config.ratePeriods
    .map((p) => p.to)
    .sort()
    .at(-1)!;
  const endMs = new Date(`${coveredThrough}T00:00:00Z`).getTime();
  const asOfMs = new Date(asOf.toISOString().slice(0, 10) + 'T00:00:00Z').getTime();
  const daysRemaining = Math.floor((endMs - asOfMs) / (1000 * 60 * 60 * 24));
  if (daysRemaining < 0) {
    return {
      status: 'EXPIRED',
      coveredThrough,
      daysRemaining,
      nextReviewDate: config.nextReviewDate,
      message:
        `FTC rate coverage ended ${coveredThrough} (${-daysRemaining} days ago). ` +
        'Do not price fuel acquired after that date until the ATO rates page has been checked and a new period added.',
    };
  }
  if (daysRemaining <= 30) {
    return {
      status: 'EXPIRING_SOON',
      coveredThrough,
      daysRemaining,
      nextReviewDate: config.nextReviewDate,
      message: `FTC rate coverage ends ${coveredThrough} (in ${daysRemaining} days). Check the ATO rates page for the next period.`,
    };
  }
  return {
    status: 'CURRENT',
    coveredThrough,
    daysRemaining,
    nextReviewDate: config.nextReviewDate,
    message: `FTC rate coverage is current through ${coveredThrough}.`,
  };
}

/**
 * Fuel Tax Credits Calculator
 */
export class FtcCalculator {
  constructor(private config: FtcConfig) {}

  calculate(input: FtcInput): FtcResult {
    const fuelUpper = input.fuelType.toUpperCase().trim();

    // Aircraft fuels: ineligible by law (s 41-30), $0 — not a missing rate.
    if (INELIGIBLE_AIRCRAFT_FUELS.has(fuelUpper)) {
      return {
        quantity: input.kilograms ?? input.litres ?? 0,
        unit: 'LITRE',
        litres: input.litres ?? 0,
        fuelType: input.fuelType,
        useType: input.useType,
        creditCents: 0,
        ratePerLitreCents: 0,
        ineligibleReason:
          'Fuel for use in aircraft (avgas / avtur) is not eligible for fuel tax credits — Fuel Tax Act 2006 s 41-30.',
      };
    }

    const canonicalFuel = normaliseFtcFuelType(input.fuelType);
    const isGaseous = canonicalFuel === 'LNG_CNG';
    const unit: 'LITRE' | 'KILOGRAM' = isGaseous ? 'KILOGRAM' : 'LITRE';
    const quantity = isGaseous ? input.kilograms : input.litres;
    if (quantity === undefined || quantity === null) {
      throw new FtcCalculationError(
        isGaseous
          ? 'Kilograms are required for LNG/CNG (ATO prices gaseous fuels per kilogram)'
          : 'Litres are required for liquid fuels',
      );
    }
    if (quantity < 0) {
      throw new FtcCalculationError('Quantity cannot be negative');
    }
    if (isGaseous && input.litres !== undefined) {
      throw new FtcCalculationError(
        'LNG/CNG is priced per kilogram — supply kilograms, not litres',
      );
    }
    if (!isGaseous && input.kilograms !== undefined) {
      throw new FtcCalculationError('Liquid fuels are priced per litre — supply litres, not kilograms');
    }

    if (quantity === 0) {
      return {
        quantity: 0,
        unit,
        litres: 0,
        fuelType: input.fuelType,
        useType: input.useType,
        creditCents: 0,
        ratePerLitreCents: 0,
      };
    }

    // Date-banded path (preferred): rate follows the acquisition date.
    if (this.config.ratePeriods && this.config.ratePeriods.length > 0) {
      if (!input.acquisitionDate) {
        throw new FtcCalculationError(
          'Acquisition date is required: FTC rates are date-banded and the ATO rate follows the date the fuel was acquired, not the lodgment date',
        );
      }
      const acquired = toIsoDate(input.acquisitionDate);
      const period = this.config.ratePeriods.find((p) => acquired >= p.from && acquired <= p.to);
      if (!period) {
        const lastTo = this.config.ratePeriods.map((p) => p.to).sort().at(-1);
        throw new FtcCalculationError(
          `No FTC rate period covers acquisition date ${acquired} (coverage ends ${lastTo}). ` +
            'Check the ATO fuel tax credit rates page and add the new period — do not price with a stale rate.',
        );
      }
      const rateEntry = period.rates.find(
        (r) => normaliseFtcFuelType(r.fuelType) === canonicalFuel && r.useType === input.useType,
      );
      if (!rateEntry) {
        throw new FtcCalculationError(
          `No rate found for fuel type ${input.fuelType} with use type ${input.useType} in the period ${period.from} to ${period.to}`,
        );
      }
      if ((rateEntry.unit ?? 'LITRE') !== unit) {
        throw new FtcCalculationError(
          `Rate unit mismatch for ${input.fuelType}: configured as ${rateEntry.unit ?? 'LITRE'}, input is ${unit}`,
        );
      }
      return {
        quantity,
        unit,
        litres: isGaseous ? 0 : quantity,
        fuelType: input.fuelType,
        useType: input.useType,
        creditCents: Math.round(quantity * rateEntry.ratePerLitreCents),
        ratePerLitreCents: rateEntry.ratePerLitreCents,
        ratePeriod: { from: period.from, to: period.to },
      };
    }

    // Legacy static path (older year plugins): same as before, but flagged.
    const legacyRates = this.config.rates ?? [];
    const rateEntry = legacyRates.find(
      (r) => normaliseFtcFuelType(r.fuelType) === canonicalFuel && r.useType === input.useType,
    );
    if (!rateEntry) {
      throw new FtcCalculationError(
        `No rate found for fuel type ${input.fuelType} with use type ${input.useType}`,
      );
    }
    return {
      quantity,
      unit,
      litres: isGaseous ? 0 : quantity,
      fuelType: input.fuelType,
      useType: input.useType,
      creditCents: Math.round(quantity * rateEntry.ratePerLitreCents),
      ratePerLitreCents: rateEntry.ratePerLitreCents,
      usedLegacyStaticRates: true,
    };
  }

  getRate(fuelType: string, useType: 'on-road' | 'off-road'): number | undefined {
    const canonicalFuel = normaliseFtcFuelType(fuelType);
    if (this.config.ratePeriods && this.config.ratePeriods.length > 0) {
      // Latest period's rate (acquisition-date lookup needs calculate()).
      const latest = [...this.config.ratePeriods].sort((a, b) => (a.to < b.to ? 1 : -1))[0]!;
      return latest.rates.find(
        (r) => normaliseFtcFuelType(r.fuelType) === canonicalFuel && r.useType === useType,
      )?.ratePerLitreCents;
    }
    return this.config.rates?.find(
      (r) => normaliseFtcFuelType(r.fuelType) === canonicalFuel && r.useType === useType,
    )?.ratePerLitreCents;
  }

  /** Currency status of this calculator's config as of a date. */
  checkCurrency(asOf: Date): FtcRatesCurrency {
    return checkFtcRatesCurrency(this.config, asOf);
  }
}

function toIsoDate(d: string | Date): string {
  if (typeof d === 'string') return d.slice(0, 10);
  return d.toISOString().slice(0, 10);
}
