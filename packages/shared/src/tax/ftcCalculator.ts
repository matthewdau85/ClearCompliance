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
 *   creditCents = round(litres × ratePerLitreCents)
 *
 * Off-road use attracts higher credits (full excise) while on-road
 * diesel/petrol receives a reduced road-user charge rate.
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * FTC configuration interface
 */
export interface FtcConfig {
  /** Rates per fuel type and use */
  rates: Array<{
    fuelType: string;
    useType: 'on-road' | 'off-road';
    ratePerLitreCents: number;
  }>;
  /** ISO date when these rates became effective */
  effectiveFrom: string;
}

/**
 * Input for FTC calculation
 */
export interface FtcInput {
  /** Number of litres of fuel */
  litres: number;
  /** Fuel type (e.g., 'DIESEL', 'PETROL', 'LPG') */
  fuelType: string;
  /** Whether fuel is used on-road or off-road */
  useType: 'on-road' | 'off-road';
}

/**
 * Result of FTC calculation
 */
export interface FtcResult {
  /** Number of litres */
  litres: number;
  /** Fuel type used */
  fuelType: string;
  /** Use type */
  useType: 'on-road' | 'off-road';
  /** Credit amount in cents */
  creditCents: number;
  /** Rate applied in cents per litre */
  ratePerLitreCents: number;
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

/**
 * Fuel Tax Credits Calculator
 */
export class FtcCalculator {
  constructor(private config: FtcConfig) {}

  calculate(input: FtcInput): FtcResult {
    if (input.litres < 0) {
      throw new FtcCalculationError('Litres cannot be negative');
    }

    if (input.litres === 0) {
      return {
        litres: 0,
        fuelType: input.fuelType,
        useType: input.useType,
        creditCents: 0,
        ratePerLitreCents: 0,
      };
    }

    const rateEntry = this.config.rates.find(
      (r) => r.fuelType === input.fuelType && r.useType === input.useType,
    );

    if (!rateEntry) {
      throw new FtcCalculationError(
        `No rate found for fuel type ${input.fuelType} with use type ${input.useType}`,
      );
    }

    const creditCents = Math.round(input.litres * rateEntry.ratePerLitreCents);

    return {
      litres: input.litres,
      fuelType: input.fuelType,
      useType: input.useType,
      creditCents,
      ratePerLitreCents: rateEntry.ratePerLitreCents,
    };
  }

  getRate(fuelType: string, useType: 'on-road' | 'off-road'): number | undefined {
    return this.config.rates.find((r) => r.fuelType === fuelType && r.useType === useType)
      ?.ratePerLitreCents;
  }
}
