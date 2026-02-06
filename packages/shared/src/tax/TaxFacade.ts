/**
 * Tax Calculation Facade (M10)
 *
 * Provides a single entry point for all tax calculations,
 * eliminating circular dependency risks between calculator modules.
 */

import { PaygwCalculator } from './paygwCalculator.js';
import type { PaygwInput, PaygwResult, PaygwPlugin } from './paygwCalculator.js';
import { GstCalculator } from './gstCalculator.js';
import type { GstConfig, GstInput, GstResult } from './gstCalculator.js';
import { SuperCalculator } from './superCalculator.js';
import type { SuperConfig, SuperInput, SuperResult } from './superCalculator.js';

export interface TaxCalculationSuite {
  paygw: PaygwCalculator;
  gst: GstCalculator;
  super: SuperCalculator;
}

export interface TaxFacadeConfig {
  paygwPlugin: PaygwPlugin;
  gstConfig: GstConfig;
  superConfig: SuperConfig;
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

  constructor(config: TaxFacadeConfig) {
    this.calculators = {
      paygw: new PaygwCalculator(config.paygwPlugin),
      gst: new GstCalculator(config.gstConfig),
      super: new SuperCalculator(config.superConfig),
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

  /** Get individual calculator instances for advanced usage */
  getCalculators(): TaxCalculationSuite {
    return this.calculators;
  }
}
