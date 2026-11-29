// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
  type GstApportionmentInput,
  type GstApportionmentResult,
  type GstThresholdCheckResult,
} from './gstCalculator.js';

export {
  SuperCalculator,
  SuperCalculationError,
  type SuperInput,
  type SuperResult,
  type SuperConfig,
  type SgChargeInput,
  type SgChargeResult,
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
  GicCalculator,
  GicCalculationError,
  type GicInput,
  type GicResult,
  type GicConfig,
} from './gicCalculator.js';

export {
  SgcCalculator,
  SgcCalculationError,
  type SgcInput,
  type SgcResult,
  type SgcConfig,
  type SgcEmployeeShortfall,
  type SgcEmployeeResult,
} from './sgcCalculator.js';

export {
  calculatePaydaySg,
  sgDueDate,
  addBusinessDays,
  wholeDaysBetween,
  calculateNewSgc,
  vdsEarnsReduction,
  newSgcAdminUpliftRate,
  newSgcLatePaymentPenalty,
  dpnLockdownDueDay,
  isNewSgcRegime,
  PaydaySuperCalculationError,
  PAYDAY_SUPER_SG_RATE,
  PAYDAY_SUPER_MCB_ANNUAL_CENTS_2026_27,
  PAYDAY_SUPER_DUE_BUSINESS_DAYS,
  PAYDAY_SUPER_FIRST_CONTRIBUTION_BUSINESS_DAYS,
  NEW_SGC_ADMIN_UPLIFT_BASE,
  NEW_SGC_VDS_REDUCTION,
  NEW_SGC_VDS_UPLIFT_FLOOR,
  NEW_SGC_CLEAN_HISTORY_REDUCTION,
  NEW_SGC_LATE_PAYMENT_PENALTY_RATE,
  NEW_SGC_LATE_PAYMENT_PENALTY_RATE_REPEAT,
  NEW_SGC_LATE_PAYMENT_GRACE_DAYS,
  type PaydaySgInput,
  type PaydaySgResult,
  type NewSgcInput,
  type NewSgcResult,
} from './paydaySuper.js';

// Tax Facade (M10)
export { TaxFacade, type TaxCalculationSuite, type TaxFacadeConfig } from './TaxFacade.js';
