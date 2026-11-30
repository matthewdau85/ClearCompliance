// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * FBT Taxable-Value Calculator
 *
 * Computes the TAXABLE VALUE of a fringe benefit — the input the FBT
 * calculator (`FbtCalculator.calculate`) needs. Until Nov 2026 the FBT
 * code took a taxable value as given, so ClearCompliance could gross up
 * and tax a benefit but could not work out what the benefit was worth.
 *
 * WHY PER-BENEFIT METHODS: the ATO prescribes a different valuation
 * method per benefit type (Fringe Benefits Tax Assessment Act 1986 and
 * "Fringe benefits tax – a guide for employers"). A single generic
 * formula does not exist, so each supported type is implemented from its
 * published method and anything else fails loudly instead of guessing.
 *
 * Supported (FBT year ending 31 March 2026 values in the au-2025 plugin):
 * - CAR_STATUTORY: base value x 20% x (days available / 365)
 * - CAR_OPERATING_COST: total operating costs x private-use %, where the
 *   total includes deemed depreciation (25% of written-down value) and
 *   deemed interest (benchmark rate x written-down value)
 * - EXPENSE_PAYMENT: amount the employer paid/reimbursed
 * - LOAN: notional interest at the benchmark rate less interest actually
 *   paid by the employee
 * - CAR_PARKING: lowest representative all-day fee x days, but only when
 *   the fee exceeds the $11.03/day car-parking threshold
 * - HOUSING: market rental value less rent paid by the employee
 * - MOTOR_VEHICLE_NON_CAR: cents-per-km (69c <=2500cc, 80c >2500cc,
 *   20c motorcycles) x private kilometres
 * Each result is reduced by any employee contribution (recipient's payment).
 *
 * NOT supported (explicit error, not a silent zero): living-away-from-home
 * allowance, board, property, residual benefits, airline transport and
 * other benefits whose taxable value needs a valuation, election or
 * exempt-component split. Those need adviser input, not a formula.
 *
 * SCOPE: taxable values feed BAS FBT instalments (F1–F4) and FBT
 * provisioning. The annual FBT RETURN is OUT OF SCOPE — no return is
 * generated here, and no reportable fringe benefits amount (RFBA) for
 * payment summaries is computed (note: RFBA always uses the Type 2
 * gross-up rate, regardless of the rate used for FBT payable).
 *
 * MUST be deterministic: same inputs → same outputs
 *
 * @module @clearcompliance/shared
 */

/**
 * Benefit types with an ATO-published taxable-value method.
 */
export type FbtBenefitType =
  | 'CAR_STATUTORY'
  | 'CAR_OPERATING_COST'
  | 'EXPENSE_PAYMENT'
  | 'LOAN'
  | 'CAR_PARKING'
  | 'HOUSING'
  | 'MOTOR_VEHICLE_NON_CAR';

/** Benefit types this calculator explicitly does NOT support. */
export const UNSUPPORTED_FBT_BENEFIT_TYPES = [
  'LIVING_AWAY_FROM_HOME',
  'BOARD',
  'PROPERTY',
  'RESIDUAL',
  'AIRLINE_TRANSPORT',
  'ENTERTAINMENT',
  'TAX_EXEMPT_BODY_ENTERTAINMENT',
] as const;

/**
 * Configuration for taxable-value methods (FBT year ending 31 March 2026).
 * (Mirrors plugin FbtTaxableValueConfig to avoid circular dependency.)
 */
export interface FbtTaxableValueConfig {
  /** Car statutory formula percentage (0.20 = 20% flat since 1 Apr 2014) */
  carStatutoryRate: number;
  /** Benchmark (statutory) interest rate for loans / deemed interest (0.0862) */
  benchmarkInterestRate: number;
  /** Deemed depreciation rate for the operating-cost method (0.25 = 25%) */
  deemedDepreciationRate: number;
  /** Car-parking threshold: lowest daily fee must exceed this (cents, $11.03) */
  carParkingThresholdCents: number;
  /** Cents-per-km rates for motor vehicles other than cars (TD 2025/1) */
  nonCarCentsPerKm: {
    upTo2500Cc: number;
    over2500Cc: number;
    motorcycle: number;
  };
}

/** Base fields shared by every benefit input. */
interface FbtBenefitBase {
  benefitType: FbtBenefitType;
  /** Amount the employee (recipient) paid towards the benefit, in cents */
  employeeContributionCents?: number;
}

export interface CarStatutoryBenefitInput extends FbtBenefitBase {
  benefitType: 'CAR_STATUTORY';
  /** Base value of the car (cost price) in cents */
  baseValueCents: number;
  /** Days the car was available for private use in the FBT year */
  daysAvailable: number;
  /** Days in the FBT year (365, or 366 in a leap year) */
  daysInYear?: number;
}

export interface CarOperatingCostBenefitInput extends FbtBenefitBase {
  benefitType: 'CAR_OPERATING_COST';
  /** Total operating costs for the FBT year in cents (incl. deemed costs) */
  totalOperatingCostsCents?: number;
  /** Other operating costs in cents (used with writtenDownValueCents instead of the total) */
  otherOperatingCostsCents?: number;
  /** Written-down value of the car at 1 April in cents (drives deemed costs) */
  writtenDownValueCents?: number;
  /** Private-use percentage from the logbook (0–100) */
  privateUsePercent: number;
}

export interface ExpensePaymentBenefitInput extends FbtBenefitBase {
  benefitType: 'EXPENSE_PAYMENT';
  /** Amount the employer paid or reimbursed, in cents */
  amountPaidCents: number;
}

export interface LoanBenefitInput extends FbtBenefitBase {
  benefitType: 'LOAN';
  /** Loan balance the notional interest is charged on, in cents */
  loanBalanceCents: number;
  /** Interest actually accrued/paid by the employee in the year, in cents */
  actualInterestCents?: number;
}

export interface CarParkingBenefitInput extends FbtBenefitBase {
  benefitType: 'CAR_PARKING';
  /** Lowest representative all-day parking fee, in cents per day */
  lowestDailyFeeCents: number;
  /** Days the car was parked */
  daysParked: number;
}

export interface HousingBenefitInput extends FbtBenefitBase {
  benefitType: 'HOUSING';
  /** Market rental value of the housing for the year, in cents */
  marketRentCents: number;
  /** Rent actually paid by the employee, in cents */
  rentPaidByEmployeeCents: number;
}

export interface MotorVehicleNonCarBenefitInput extends FbtBenefitBase {
  benefitType: 'MOTOR_VEHICLE_NON_CAR';
  /** Engine size band (motorcycles have their own rate) */
  engineBand: 'UP_TO_2500CC' | 'OVER_2500CC' | 'MOTORCYCLE';
  /** Private-use kilometres */
  privateKm: number;
}

export type FbtBenefitInput =
  | CarStatutoryBenefitInput
  | CarOperatingCostBenefitInput
  | ExpensePaymentBenefitInput
  | LoanBenefitInput
  | CarParkingBenefitInput
  | HousingBenefitInput
  | MotorVehicleNonCarBenefitInput;

/**
 * Result of a taxable-value calculation.
 */
export interface FbtTaxableValueResult {
  benefitType: FbtBenefitType;
  /** Taxable value in cents (after employee contribution) */
  taxableValueCents: number;
  /** Value before the employee contribution was deducted, in cents */
  grossValueCents: number;
  /** Employee contribution deducted, in cents */
  employeeContributionCents: number;
  /** Method applied, for the working papers */
  method: string;
  /** Breakdown values used (method-specific) */
  breakdown: Record<string, number>;
}

/**
 * Error thrown when a taxable value cannot be computed.
 */
export class FbtTaxableValueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FbtTaxableValueError';
  }
}

/**
 * Deemed depreciation for the operating-cost method: 25% of the
 * written-down value at the start of the FBT year.
 */
export function deemedDepreciationCents(
  writtenDownValueCents: number,
  config: Pick<FbtTaxableValueConfig, 'deemedDepreciationRate'>,
): number {
  return Math.round(writtenDownValueCents * config.deemedDepreciationRate);
}

/**
 * Deemed interest for the operating-cost method: benchmark rate applied to
 * the written-down value at the start of the FBT year.
 */
export function deemedInterestCents(
  writtenDownValueCents: number,
  config: Pick<FbtTaxableValueConfig, 'benchmarkInterestRate'>,
): number {
  return Math.round(writtenDownValueCents * config.benchmarkInterestRate);
}

/**
 * Calculate the taxable value of one fringe benefit.
 */
export function calculateFbtTaxableValue(
  input: FbtBenefitInput,
  config: FbtTaxableValueConfig,
): FbtTaxableValueResult {
  const contribution = input.employeeContributionCents ?? 0;
  if (contribution < 0) {
    throw new FbtTaxableValueError('Employee contribution cannot be negative');
  }

  switch (input.benefitType) {
    case 'CAR_STATUTORY': {
      if (input.baseValueCents < 0) {
        throw new FbtTaxableValueError('Car base value cannot be negative');
      }
      const daysInYear = input.daysInYear ?? 365;
      if (input.daysAvailable < 0 || input.daysAvailable > daysInYear) {
        throw new FbtTaxableValueError('Days available must be between 0 and days in year');
      }
      const gross = Math.round(
        (input.baseValueCents * config.carStatutoryRate * input.daysAvailable) / daysInYear,
      );
      return result(input.benefitType, gross, contribution, 'Statutory formula: base value x 20% x days/365', {
        baseValueCents: input.baseValueCents,
        statutoryRate: config.carStatutoryRate,
        daysAvailable: input.daysAvailable,
        daysInYear,
      });
    }

    case 'CAR_OPERATING_COST': {
      if (input.privateUsePercent < 0 || input.privateUsePercent > 100) {
        throw new FbtTaxableValueError('Private-use percentage must be between 0 and 100');
      }
      let totalCosts: number;
      let deemedDep = 0;
      let deemedInt = 0;
      if (input.totalOperatingCostsCents !== undefined) {
        if (input.totalOperatingCostsCents < 0) {
          throw new FbtTaxableValueError('Total operating costs cannot be negative');
        }
        totalCosts = input.totalOperatingCostsCents;
      } else if (
        input.otherOperatingCostsCents !== undefined &&
        input.writtenDownValueCents !== undefined
      ) {
        if (input.otherOperatingCostsCents < 0 || input.writtenDownValueCents < 0) {
          throw new FbtTaxableValueError('Operating costs and written-down value cannot be negative');
        }
        deemedDep = deemedDepreciationCents(input.writtenDownValueCents, config);
        deemedInt = deemedInterestCents(input.writtenDownValueCents, config);
        totalCosts = input.otherOperatingCostsCents + deemedDep + deemedInt;
      } else {
        throw new FbtTaxableValueError(
          'Operating-cost method needs totalOperatingCostsCents, or otherOperatingCostsCents + writtenDownValueCents',
        );
      }
      const gross = Math.round((totalCosts * input.privateUsePercent) / 100);
      return result(input.benefitType, gross, contribution, 'Operating cost: total operating costs x private-use %', {
        totalOperatingCostsCents: totalCosts,
        deemedDepreciationCents: deemedDep,
        deemedInterestCents: deemedInt,
        privateUsePercent: input.privateUsePercent,
      });
    }

    case 'EXPENSE_PAYMENT': {
      if (input.amountPaidCents < 0) {
        throw new FbtTaxableValueError('Amount paid cannot be negative');
      }
      return result(input.benefitType, input.amountPaidCents, contribution, 'Expense payment: amount paid by employer', {
        amountPaidCents: input.amountPaidCents,
      });
    }

    case 'LOAN': {
      if (input.loanBalanceCents < 0) {
        throw new FbtTaxableValueError('Loan balance cannot be negative');
      }
      const actual = input.actualInterestCents ?? 0;
      if (actual < 0) {
        throw new FbtTaxableValueError('Actual interest cannot be negative');
      }
      const notional = Math.round(input.loanBalanceCents * config.benchmarkInterestRate);
      const gross = Math.max(0, notional - actual);
      return result(input.benefitType, gross, contribution, 'Loan: notional interest at benchmark rate less interest actually paid', {
        loanBalanceCents: input.loanBalanceCents,
        benchmarkInterestRate: config.benchmarkInterestRate,
        notionalInterestCents: notional,
        actualInterestCents: actual,
      });
    }

    case 'CAR_PARKING': {
      if (input.lowestDailyFeeCents < 0 || input.daysParked < 0) {
        throw new FbtTaxableValueError('Parking fee and days parked cannot be negative');
      }
      // No benefit at all when the lowest fee does not exceed the threshold.
      if (input.lowestDailyFeeCents <= config.carParkingThresholdCents) {
        return result(
          input.benefitType,
          0,
          0,
          'Car parking: no benefit — lowest daily fee does not exceed the $11.03 threshold',
          {
            lowestDailyFeeCents: input.lowestDailyFeeCents,
            carParkingThresholdCents: config.carParkingThresholdCents,
            daysParked: input.daysParked,
          },
        );
      }
      const gross = Math.round(input.lowestDailyFeeCents * input.daysParked);
      return result(input.benefitType, gross, contribution, 'Car parking: lowest daily fee x days parked', {
        lowestDailyFeeCents: input.lowestDailyFeeCents,
        daysParked: input.daysParked,
      });
    }

    case 'HOUSING': {
      if (input.marketRentCents < 0 || input.rentPaidByEmployeeCents < 0) {
        throw new FbtTaxableValueError('Market rent and rent paid cannot be negative');
      }
      const gross = Math.max(0, input.marketRentCents - input.rentPaidByEmployeeCents);
      return result(input.benefitType, gross, contribution, 'Housing: market rent less rent paid by employee', {
        marketRentCents: input.marketRentCents,
        rentPaidByEmployeeCents: input.rentPaidByEmployeeCents,
      });
    }

    case 'MOTOR_VEHICLE_NON_CAR': {
      if (input.privateKm < 0) {
        throw new FbtTaxableValueError('Private kilometres cannot be negative');
      }
      const rateCents =
        input.engineBand === 'UP_TO_2500CC'
          ? config.nonCarCentsPerKm.upTo2500Cc
          : input.engineBand === 'OVER_2500CC'
            ? config.nonCarCentsPerKm.over2500Cc
            : config.nonCarCentsPerKm.motorcycle;
      const gross = Math.round(input.privateKm * rateCents);
      return result(input.benefitType, gross, contribution, 'Motor vehicle (other than a car): cents per km x private km', {
        engineBandRateCents: rateCents,
        privateKm: input.privateKm,
      });
    }

    default: {
      const unknown = (input as { benefitType: string }).benefitType;
      throw new FbtTaxableValueError(
        `No ATO-published taxable-value method implemented for benefit type '${unknown}'. ` +
          `Supported: CAR_STATUTORY, CAR_OPERATING_COST, EXPENSE_PAYMENT, LOAN, CAR_PARKING, HOUSING, MOTOR_VEHICLE_NON_CAR. ` +
          `Unsupported (needs valuation/election): ${UNSUPPORTED_FBT_BENEFIT_TYPES.join(', ')}.`,
      );
    }
  }
}

function result(
  benefitType: FbtBenefitType,
  grossValueCents: number,
  employeeContributionCents: number,
  method: string,
  breakdown: Record<string, number>,
): FbtTaxableValueResult {
  return {
    benefitType,
    taxableValueCents: Math.max(0, grossValueCents - employeeContributionCents),
    grossValueCents,
    employeeContributionCents,
    method,
    breakdown,
  };
}
