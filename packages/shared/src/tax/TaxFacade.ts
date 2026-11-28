// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tax Calculation Facade (M10)
 *
 * Provides a single entry point for all tax calculations,
 * eliminating circular dependency risks between calculator modules.
 *
 * ATO Tax Interaction Rules:
 * - PAYGW: Withheld from gross pay. Already includes Medicare Levy in coefficients.
 * - GST: Calculated on goods/services, separate from income tax.
 * - Super (SG): Calculated on OTE (Ordinary Time Earnings) BEFORE PAYGW deduction.
 * - FBT: Calculated on grossed-up value of fringe benefits, separate from income tax.
 * - Medicare Levy: Standalone calculator for annual returns. NOT added to PAYGW (already included).
 * - PAYG Instalments: Quarterly tax prepayment on business/investment income, separate from PAYGW.
 */

import { PaygwCalculator } from './paygwCalculator.js';
import type { PaygwInput, PaygwResult, PaygwPlugin } from './paygwCalculator.js';
import { GstCalculator } from './gstCalculator.js';
import type { GstConfig, GstInput, GstResult } from './gstCalculator.js';
import { SuperCalculator } from './superCalculator.js';
import type { SuperConfig, SuperInput, SuperResult } from './superCalculator.js';
import { FbtCalculator } from './fbtCalculator.js';
import type { FbtConfig, FbtInput, FbtResult } from './fbtCalculator.js';
import {
  calculateFbtTaxableValue,
  type FbtBenefitInput,
  type FbtTaxableValueConfig,
  type FbtTaxableValueResult,
} from './fbtTaxableValue.js';
import { MedicareLevyCalculator } from './medicareLevyCalculator.js';
import type {
  MedicareLevyConfig,
  MedicareLevyInput,
  MedicareLevyResult,
} from './medicareLevyCalculator.js';
import { PaygiCalculator } from './paygiCalculator.js';
import type { PaygiConfig, PaygiInput, PaygiResult } from './paygiCalculator.js';
import { FtcCalculator } from './ftcCalculator.js';
import type { FtcConfig, FtcInput, FtcResult } from './ftcCalculator.js';
import { WetCalculator } from './wetCalculator.js';
import type { WetConfig, WetInput, WetResult } from './wetCalculator.js';
import { LctCalculator } from './lctCalculator.js';
import type { LctConfig, LctInput, LctResult } from './lctCalculator.js';
import { GicCalculator } from './gicCalculator.js';
import type { GicConfig, GicInput, GicResult } from './gicCalculator.js';
import { SgcCalculator } from './sgcCalculator.js';
import type { SgcConfig, SgcInput, SgcResult } from './sgcCalculator.js';

export interface TaxCalculationSuite {
  paygw: PaygwCalculator;
  gst: GstCalculator;
  super: SuperCalculator;
  fbt?: FbtCalculator;
  medicareLevy?: MedicareLevyCalculator;
  paygi?: PaygiCalculator;
  ftc?: FtcCalculator;
  wet?: WetCalculator;
  lct?: LctCalculator;
  gic?: GicCalculator;
  sgc?: SgcCalculator;
}

export interface TaxFacadeConfig {
  paygwPlugin: PaygwPlugin;
  gstConfig: GstConfig;
  superConfig: SuperConfig;
  fbtConfig?: FbtConfig;
  medicareLevyConfig?: MedicareLevyConfig;
  paygiConfig?: PaygiConfig;
  ftcConfig?: FtcConfig;
  wetConfig?: WetConfig;
  lctConfig?: LctConfig;
  gicConfig?: GicConfig;
  sgcConfig?: SgcConfig;
}

/**
 * Unified facade for all Australian tax calculations.
 *
 * Usage:
 *   const facade = new TaxFacade({ paygwPlugin, gstConfig, superConfig });
 *   const paygwResult = facade.calculatePaygw(input);
 *   const gstResult = facade.calculateGst(input);
 *   const superResult = facade.calculateSuper(input);
 */
export class TaxFacade {
  private readonly calculators: TaxCalculationSuite;
  private readonly fbtTaxableValueConfig?: FbtTaxableValueConfig;

  constructor(config: TaxFacadeConfig) {
    this.fbtTaxableValueConfig = config.fbtConfig?.taxableValueConfig;
    this.calculators = {
      paygw: new PaygwCalculator(config.paygwPlugin),
      gst: new GstCalculator(config.gstConfig),
      super: new SuperCalculator(config.superConfig),
      ...(config.fbtConfig && { fbt: new FbtCalculator(config.fbtConfig) }),
      ...(config.medicareLevyConfig && {
        medicareLevy: new MedicareLevyCalculator(config.medicareLevyConfig),
      }),
      ...(config.paygiConfig && { paygi: new PaygiCalculator(config.paygiConfig) }),
      ...(config.ftcConfig && { ftc: new FtcCalculator(config.ftcConfig) }),
      ...(config.wetConfig && { wet: new WetCalculator(config.wetConfig) }),
      ...(config.lctConfig && { lct: new LctCalculator(config.lctConfig) }),
      ...(config.gicConfig && { gic: new GicCalculator(config.gicConfig) }),
      ...(config.sgcConfig && { sgc: new SgcCalculator(config.sgcConfig) }),
    };
  }

  /** Calculate PAYGW withholding */
  calculatePaygw(input: PaygwInput): PaygwResult {
    return this.calculators.paygw.calculate(input);
  }

  /** Calculate GST */
  calculateGst(input: GstInput): GstResult {
    return this.calculators.gst.calculate(input);
  }

  /** Calculate Superannuation Guarantee */
  calculateSuper(input: SuperInput): SuperResult {
    return this.calculators.super.calculate(input);
  }

  /** Calculate Fringe Benefits Tax */
  calculateFbt(input: FbtInput): FbtResult {
    if (!this.calculators.fbt) {
      throw new Error('FBT calculator not configured');
    }
    return this.calculators.fbt.calculate(input);
  }

  /**
   * Calculate the taxable value of a fringe benefit (per-benefit ATO
   * method), then the FBT payable on it. The annual FBT return is out of
   * scope — this feeds BAS F1–F4 instalments and provisioning only.
   */
  calculateFbtBenefit(
    input: FbtBenefitInput,
    grossUpType: 1 | 2 = 1,
  ): { taxableValue: FbtTaxableValueResult; fbt: FbtResult } {
    if (!this.calculators.fbt) {
      throw new Error('FBT calculator not configured');
    }
    if (!this.fbtTaxableValueConfig) {
      throw new Error('FBT taxable-value config not configured');
    }
    const taxableValue = calculateFbtTaxableValue(input, this.fbtTaxableValueConfig);
    const fbt = this.calculators.fbt.calculate({
      taxableValueCents: taxableValue.taxableValueCents,
      grossUpType,
    });
    return { taxableValue, fbt };
  }

  /** Calculate Medicare Levy (standalone — NOT added to PAYGW) */
  calculateMedicareLevy(input: MedicareLevyInput): MedicareLevyResult {
    if (!this.calculators.medicareLevy) {
      throw new Error('Medicare Levy calculator not configured');
    }
    return this.calculators.medicareLevy.calculate(input);
  }

  /** Calculate PAYG Instalment */
  calculatePaygi(input: PaygiInput): PaygiResult {
    if (!this.calculators.paygi) {
      throw new Error('PAYG Instalments calculator not configured');
    }
    return this.calculators.paygi.calculate(input);
  }

  /** Calculate Fuel Tax Credits */
  calculateFtc(input: FtcInput): FtcResult {
    if (!this.calculators.ftc) {
      throw new Error('Fuel Tax Credits calculator not configured');
    }
    return this.calculators.ftc.calculate(input);
  }

  /** Calculate Wine Equalisation Tax */
  calculateWet(input: WetInput): WetResult {
    if (!this.calculators.wet) {
      throw new Error('Wine Equalisation Tax calculator not configured');
    }
    return this.calculators.wet.calculate(input);
  }

  /** Calculate Luxury Car Tax */
  calculateLct(input: LctInput): LctResult {
    if (!this.calculators.lct) {
      throw new Error('Luxury Car Tax calculator not configured');
    }
    return this.calculators.lct.calculate(input);
  }

  /** Calculate General Interest Charge */
  calculateGic(input: GicInput): GicResult {
    if (!this.calculators.gic) {
      throw new Error('GIC calculator not configured');
    }
    return this.calculators.gic.calculate(input);
  }

  /** Calculate Super Guarantee Charge */
  calculateSgc(input: SgcInput): SgcResult {
    if (!this.calculators.sgc) {
      throw new Error('SGC calculator not configured');
    }
    return this.calculators.sgc.calculate(input);
  }

  /** Get individual calculator instances for advanced usage */
  getCalculators(): TaxCalculationSuite {
    return this.calculators;
  }
}
