/**
 * Tax Module
 *
 * Tax calculation types and calculators for ClearCompliance.
 *
 * @module @clearcompliance/shared
 */

// Types
export type {
  TaxType,
  PayPeriod,
  TaxCalculationInput,
  TaxCalculationOptions,
  TaxCalculationResult,
  GstCalculationResult,
  SuperCalculationResult,
  PaygwCalculationInput,
  PaygwCalculationResult,
  GstCalculationInput,
  GstCalculationBreakdown,
  SuperCalculationInput,
  SuperCalculationBreakdown,
} from './types.js';

// Calculators
export {
  PaygwCalculator,
  PaygwCalculationError,
  type PaygwInput,
  type PaygwResult,
  type PaygwPlugin,
  type CoefficientTable,
  type TaxCoefficient,
  type StslComponentRate,
  type DebtRepaymentBracket,
} from './paygwCalculator.js';

export {
  GstCalculator,
  GstCalculationError,
  type GstInput,
  type GstResult,
  type GstConfig,
} from './gstCalculator.js';

export {
  SuperCalculator,
  SuperCalculationError,
  type SuperInput,
  type SuperResult,
  type SuperConfig,
} from './superCalculator.js';

export {
  FbtCalculator,
  FbtCalculationError,
  type FbtInput,
  type FbtResult,
  type FbtConfig,
} from './fbtCalculator.js';

export {
  MedicareLevyCalculator,
  MedicareLevyCalculationError,
  type MedicareLevyInput,
  type MedicareLevyResult,
  type MedicareLevyConfig,
} from './medicareLevyCalculator.js';

export {
  PaygiCalculator,
  PaygiCalculationError,
  type PaygiInput,
  type PaygiResult,
  type PaygiConfig,
} from './paygiCalculator.js';

export {
  FtcCalculator,
  FtcCalculationError,
  type FtcInput,
  type FtcResult,
  type FtcConfig,
} from './ftcCalculator.js';

export {
  WetCalculator,
  WetCalculationError,
  type WetInput,
  type WetResult,
  type WetConfig,
} from './wetCalculator.js';

export {
  LctCalculator,
  LctCalculationError,
  type LctInput,
  type LctResult,
  type LctConfig,
} from './lctCalculator.js';

export {
  PayrollTaxCalculator,
  PayrollTaxCalculationError,
  type PayrollTaxInput,
  type PayrollTaxResult,
  type PayrollTaxConfig,
  type PayrollTaxJurisdiction,
  type PayrollTaxJurisdictionConfig,
} from './payrollTaxCalculator.js';

// Tax Facade (M10)
export { TaxFacade, type TaxCalculationSuite, type TaxFacadeConfig } from './TaxFacade.js';
