// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tax Calculation Service
 *
 * Unified service for all tax calculations.
 * Uses plugin system for tax tables and rates.
 *
 * @module @clearcompliance/api-gateway
 */

import {
  pluginLoader,
  au2021Plugin,
  au2022Plugin,
  au2023Plugin,
  au2024Plugin,
  au2025Plugin,
  type Plugin,
} from '@clearcompliance/plugins';
import {
  PaygwCalculator,
  GstCalculator,
  SuperCalculator,
  FbtCalculator,
  MedicareLevyCalculator,
  PaygiCalculator,
  FtcCalculator,
  WetCalculator,
  LctCalculator,
  SgcCalculator,
  type PayPeriod,
  type TaxType,
} from '@clearcompliance/shared';

// Register AU tax year plugins on module load
if (!pluginLoader.has('au-2021')) {
  pluginLoader.register(au2021Plugin);
}
if (!pluginLoader.has('au-2022')) {
  pluginLoader.register(au2022Plugin);
}
if (!pluginLoader.has('au-2023')) {
  pluginLoader.register(au2023Plugin);
}
if (!pluginLoader.has('au-2024')) {
  pluginLoader.register(au2024Plugin);
}
if (!pluginLoader.has('au-2025')) {
  pluginLoader.register(au2025Plugin);
}

/**
 * Input for tax calculation
 */
export interface CalculateTaxInput {
  /** Tax type to calculate */
  taxType: TaxType;
  /** Amount in cents */
  amountCents: number;
  /** Effective date for plugin selection */
  effectiveDate: Date;
  /** Additional options */
  options?: {
    /** Pay period (required for PAYGW) */
    payPeriod?: PayPeriod;
    /** Employee claims tax-free threshold */
    claimsTaxFreeThreshold?: boolean;
    /** Employee has HELP/HECS-HELP debt (triggers STSL component) */
    hasHelpDebt?: boolean;
    /** Employee has SFSS debt (triggers STSL component) */
    hasSfssDebt?: boolean;
    /** Extra withholding per period in cents (TFN declaration) */
    extraWithholdingCents?: number;
    /** Amount includes GST */
    isGstInclusive?: boolean;
    /** GST category for exemptions */
    gstCategory?: string;
    /** FBT gross-up type: 1 (GST credits) or 2 (no GST credits) */
    grossUpType?: 1 | 2;
    /** Medicare Levy category */
    medicareCategory?: 'full' | 'half' | 'exempt';
    /** Whether taxpayer has private health insurance */
    hasPrivateHealthInsurance?: boolean;
    /** PAYGI calculation method */
    paygiMethod?: 'rate' | 'amount';
    /** Instalment rate as decimal (for rate method) */
    instalmentRate?: number;
    /** Fixed instalment amount in cents (for amount method) */
    instalmentAmountCents?: number;
    /** Whether this is a varied rate (no GDP uplift) */
    isVariedRate?: boolean;
    /** FTC: Number of litres */
    litres?: number;
    /** FTC: Fuel type (e.g., 'DIESEL', 'PETROL') */
    fuelType?: string;
    /** FTC: Use type */
    ftcUseType?: 'on-road' | 'off-road';
    /** WET: Claim producer rebate */
    claimProducerRebate?: boolean;
    /** WET: Rebate already claimed in current FY */
    rebateAlreadyClaimedCents?: number;
    /** LCT: Whether car is fuel-efficient */
    isFuelEfficient?: boolean;
    /** Employee has not provided a TFN (47% withholding for residents) */
    noTfnProvided?: boolean;
    /** SGC: unpaid SG shortfall in cents (defaults to amountCents) */
    sgcShortfallCents?: number;
    /** SGC: days since the SG due date (for nominal interest) */
    sgcDaysOverdue?: number;
  };
}

/**
 * Result of tax calculation
 */
export interface CalculateTaxResult {
  /** Tax type that was calculated */
  taxType: TaxType;
  /** Original input amount in cents */
  inputAmountCents: number;
  /** Calculated tax amount in cents */
  taxAmountCents: number;
  /** Result amount (net for PAYGW, inclusive for GST) */
  resultAmountCents: number;
  /** Effective tax rate */
  effectiveRate: number;
  /** Plugin ID used */
  pluginId: string;
  /** Timestamp when calculation was performed */
  calculatedAt: string;
  /** Additional details */
  details: Record<string, unknown>;
}

/**
 * Tax Calculation Service
 *
 * Provides unified interface for all tax calculations.
 */
/**
 * PAYG withholding category priority per TAA 1953 Schedule 1 s 12-5.
 *
 * When multiple withholding provisions apply to the same payment,
 * the provision with the highest priority (lowest number) takes precedence.
 * This prevents double-withholding on the same amount.
 */
export const WITHHOLDING_PRIORITY: Record<string, number> = {
  // Employment income (Div 12)
  EMPLOYMENT_SALARY: 1,
  EMPLOYMENT_COMMISSION: 2,
  EMPLOYMENT_BONUS: 3,
  EMPLOYMENT_DIRECTOR_FEE: 4,
  // Non-cash benefits (Div 14)
  NON_CASH_BENEFIT: 5,
  // Voluntary agreements (Div 12-55)
  VOLUNTARY_AGREEMENT: 6,
  // Labour hire / PSI (Div 13)
  LABOUR_HIRE: 7,
  PERSONAL_SERVICES_INCOME: 8,
  // ABN withholding (s 12-190)
  NO_ABN_WITHHOLDING: 9,
  // Specified payments (s 12-47)
  SPECIFIED_PAYMENT: 10,
};

/**
 * Resolve the highest-priority withholding category from a list of applicable categories.
 * Returns the category that should be used for withholding calculation.
 */
export function resolveWithholdingPriority(categories: string[]): string | null {
  if (categories.length === 0) return null;
  if (categories.length === 1) return categories[0] ?? null;

  return categories.reduce((highest, cat) => {
    const currentPriority = WITHHOLDING_PRIORITY[cat] ?? 999;
    const highestPriority = WITHHOLDING_PRIORITY[highest] ?? 999;
    return currentPriority < highestPriority ? cat : highest;
  });
}

export class TaxCalculationService {
  /**
   * Calculate tax based on type
   *
   * @param input - Calculation input
   * @returns Calculation result
   * @throws Error if no plugin found or calculation fails
   */
  async calculate(input: CalculateTaxInput): Promise<CalculateTaxResult> {
    // Get effective plugin
    const plugin = pluginLoader.getEffective('AU', input.effectiveDate);
    if (!plugin) {
      throw new Error(`No plugin found for date ${input.effectiveDate.toISOString()}`);
    }

    const calculatedAt = new Date().toISOString();

    switch (input.taxType) {
      case 'PAYGW':
        return this.calculatePaygw(plugin, input, calculatedAt);

      case 'GST':
        return this.calculateGst(plugin, input, calculatedAt);

      case 'SUPER':
        return this.calculateSuper(plugin, input, calculatedAt);

      case 'FBT':
        return this.calculateFbt(plugin, input, calculatedAt);

      case 'MEDICARE':
        return this.calculateMedicareLevy(plugin, input, calculatedAt);

      case 'PAYGI':
        return this.calculatePaygi(plugin, input, calculatedAt);

      case 'FTC':
        return this.calculateFtc(plugin, input, calculatedAt);

      case 'WET':
        return this.calculateWet(plugin, input, calculatedAt);

      case 'LCT':
        return this.calculateLct(plugin, input, calculatedAt);

      case 'SGC':
        return this.calculateSgc(plugin, input, calculatedAt);

      default:
        throw new Error(`Unsupported tax type: ${input.taxType}`);
    }
  }

  /**
   * Calculate PAYGW withholding
   */
  private calculatePaygw(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    // No-TFN rate: 47% for residents (45% tax + 2% Medicare)
    if (input.options?.noTfnProvided) {
      const noTfnRate = 0.47;
      const noTfnTax = Math.round(input.amountCents * noTfnRate);
      return {
        taxType: 'PAYGW',
        inputAmountCents: input.amountCents,
        taxAmountCents: noTfnTax,
        resultAmountCents: input.amountCents - noTfnTax,
        effectiveRate: noTfnRate,
        pluginId: plugin.manifest.id,
        calculatedAt,
        details: { tableId: 'NO_TFN', noTfnProvided: true },
      };
    }

    const calculator = new PaygwCalculator(plugin);
    const result = calculator.calculate({
      grossCents: input.amountCents,
      payPeriod: input.options?.payPeriod ?? 'WEEKLY',
      claimsTaxFreeThreshold: input.options?.claimsTaxFreeThreshold ?? false,
      hasHelpDebt: input.options?.hasHelpDebt,
      hasSfssDebt: input.options?.hasSfssDebt,
      effectiveDate: input.effectiveDate,
    });

    // Apply extra withholding if specified
    const extraCents = input.options?.extraWithholdingCents ?? 0;
    const totalTaxCents = Math.min(result.taxCents + extraCents, input.amountCents);

    return {
      taxType: 'PAYGW',
      inputAmountCents: input.amountCents,
      taxAmountCents: totalTaxCents,
      resultAmountCents: input.amountCents - totalTaxCents,
      effectiveRate: input.amountCents > 0 ? totalTaxCents / input.amountCents : 0,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        tableId: result.tableId,
        coefficientIndex: result.coefficientIndex,
        weeklyEquivalentDollars: result.weeklyEquivalentDollars,
        grossCents: result.grossCents,
        netCents: input.amountCents - totalTaxCents,
        hasHelpDebt: input.options?.hasHelpDebt ?? false,
        hasSfssDebt: input.options?.hasSfssDebt ?? false,
        studyLoanRepaymentCents: result.studyLoanRepaymentCents ?? 0,
        extraWithholdingCents: extraCents,
      },
    };
  }

  /**
   * Calculate GST
   */
  private calculateGst(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    const calculator = new GstCalculator(plugin.gstConfig);
    const result = calculator.calculate({
      amountCents: input.amountCents,
      isGstInclusive: input.options?.isGstInclusive ?? false,
      category: input.options?.gstCategory,
    });

    return {
      taxType: 'GST',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.gstAmountCents,
      resultAmountCents: result.gstInclusiveAmountCents,
      effectiveRate: result.rate,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        gstExclusiveAmountCents: result.gstExclusiveAmountCents,
        gstInclusiveAmountCents: result.gstInclusiveAmountCents,
        isExempt: result.isExempt,
      },
    };
  }

  /**
   * Calculate Super Guarantee
   */
  private calculateSuper(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    const calculator = new SuperCalculator(plugin.superConfig);
    const result = calculator.calculate({
      oteCents: input.amountCents,
      payPeriod: input.options?.payPeriod ?? 'QUARTERLY',
    });

    return {
      taxType: 'SUPER',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.superAmountCents,
      resultAmountCents: result.superAmountCents,
      effectiveRate: result.rate,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        wasCapped: result.wasCapped,
        cappedOteCents: result.cappedOteCents,
      },
    };
  }

  /**
   * Calculate Fringe Benefits Tax
   */
  private calculateFbt(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    if (!plugin.fbtConfig) {
      throw new Error(`Plugin ${plugin.manifest.id} does not support FBT`);
    }
    const calculator = new FbtCalculator(plugin.fbtConfig);
    // Default Type 1 (GST credits available) — more conservative as it produces higher gross-up.
    const result = calculator.calculate({
      taxableValueCents: input.amountCents,
      grossUpType: input.options?.grossUpType ?? 1,
    });

    return {
      taxType: 'FBT',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.fbtAmountCents,
      resultAmountCents: result.grossedUpValueCents,
      effectiveRate: result.effectiveRate,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        grossUpType: input.options?.grossUpType ?? 1,
        grossUpRate: result.grossUpRate,
        grossedUpValueCents: result.grossedUpValueCents,
        fbtRate: result.fbtRate,
      },
    };
  }

  /**
   * Calculate Medicare Levy
   *
   * NOTE: Medicare levy is already included in PAYGW NAT 1004 coefficients.
   * This is a standalone calculator for annual/return purposes only.
   */
  private calculateMedicareLevy(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    if (!plugin.medicareLevyConfig) {
      throw new Error(`Plugin ${plugin.manifest.id} does not support Medicare Levy`);
    }
    const calculator = new MedicareLevyCalculator(plugin.medicareLevyConfig);
    const result = calculator.calculate({
      annualIncomeCents: input.amountCents,
      category: input.options?.medicareCategory ?? 'full',
      hasPrivateHealthInsurance: input.options?.hasPrivateHealthInsurance,
    });

    return {
      taxType: 'MEDICARE',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.totalCents,
      resultAmountCents: result.totalCents,
      effectiveRate: input.amountCents > 0 ? result.totalCents / input.amountCents : 0,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        levyCents: result.levyCents,
        surchargeCents: result.surchargeCents,
        levyRate: result.levyRate,
        surchargeRate: result.surchargeRate,
        shadeInApplied: result.shadeInApplied,
        category: result.category,
      },
    };
  }

  /**
   * Calculate PAYG Instalment
   */
  private calculatePaygi(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    if (!plugin.paygiConfig) {
      throw new Error(`Plugin ${plugin.manifest.id} does not support PAYG Instalments`);
    }
    const calculator = new PaygiCalculator(plugin.paygiConfig);
    const result = calculator.calculate({
      instalmentIncomeCents: input.amountCents,
      method: input.options?.paygiMethod ?? 'rate',
      instalmentRate: input.options?.instalmentRate,
      instalmentAmountCents: input.options?.instalmentAmountCents,
      isVariedRate: input.options?.isVariedRate,
    });

    return {
      taxType: 'PAYGI',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.instalmentAmountCents,
      resultAmountCents: result.instalmentAmountCents,
      effectiveRate: input.amountCents > 0 ? result.instalmentAmountCents / input.amountCents : 0,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        method: result.method,
        rateApplied: result.rateApplied,
        gdpUpliftFactor: result.gdpUpliftFactor,
        isVariedRate: result.isVariedRate,
      },
    };
  }

  private calculateFtc(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    if (!plugin.ftcConfig) {
      throw new Error(`Plugin ${plugin.manifest.id} does not support Fuel Tax Credits`);
    }
    const calculator = new FtcCalculator(plugin.ftcConfig);
    const result = calculator.calculate({
      litres: input.options?.litres ?? input.amountCents / 100,
      fuelType: input.options?.fuelType ?? 'DIESEL',
      useType: input.options?.ftcUseType ?? 'on-road',
    });

    return {
      taxType: 'FTC',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.creditCents,
      resultAmountCents: result.creditCents,
      effectiveRate: result.litres > 0 ? result.creditCents / (result.litres * 100) : 0,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        litres: result.litres,
        fuelType: result.fuelType,
        useType: result.useType,
        ratePerLitreCents: result.ratePerLitreCents,
      },
    };
  }

  private calculateWet(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    if (!plugin.wetConfig) {
      throw new Error(`Plugin ${plugin.manifest.id} does not support Wine Equalisation Tax`);
    }
    const calculator = new WetCalculator(plugin.wetConfig);
    const result = calculator.calculate({
      assessableValueCents: input.amountCents,
      claimProducerRebate: input.options?.claimProducerRebate ?? false,
      rebateAlreadyClaimedCents: input.options?.rebateAlreadyClaimedCents,
    });

    return {
      taxType: 'WET',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.netWetCents,
      resultAmountCents: result.netWetCents,
      effectiveRate: result.rate,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        grossWetCents: result.grossWetCents,
        rebateCents: result.rebateCents,
        netWetCents: result.netWetCents,
      },
    };
  }

  private calculateLct(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    if (!plugin.lctConfig) {
      throw new Error(`Plugin ${plugin.manifest.id} does not support Luxury Car Tax`);
    }
    const calculator = new LctCalculator(plugin.lctConfig);
    const result = calculator.calculate({
      carValueCents: input.amountCents,
      isFuelEfficient: input.options?.isFuelEfficient ?? false,
    });

    return {
      taxType: 'LCT',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.lctAmountCents,
      resultAmountCents: result.lctAmountCents,
      effectiveRate: result.carValueCents > 0 ? result.lctAmountCents / result.carValueCents : 0,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        thresholdCents: result.thresholdCents,
        taxableAmountCents: result.taxableAmountCents,
        isFuelEfficient: result.isFuelEfficient,
      },
    };
  }

  /**
   * Calculate Super Guarantee Charge.
   *
   * Single-shortfall path through the canonical `SgcCalculator` (rates from
   * the plugin's `penaltyConfig`; statutory fallbacks 10% / $20 per
   * employee when a plugin has no penalty config). For per-employee
   * shortfalls (salary & wages known), use `TaxFacade.calculateSgc`
   * instead — this service only carries the aggregate shortfall.
   */
  private calculateSgc(
    plugin: Plugin,
    input: CalculateTaxInput,
    calculatedAt: string,
  ): CalculateTaxResult {
    const shortfallCents = input.options?.sgcShortfallCents ?? input.amountCents;
    const daysOverdue = input.options?.sgcDaysOverdue ?? 0;
    const calculator = new SgcCalculator({
      nominalInterestRate: plugin.penaltyConfig?.sgcNominalInterestRate ?? 0.1,
      adminFeePerEmployeeCents: plugin.penaltyConfig?.sgcAdminFeePerEmployeeCents ?? 2000,
    });
    const result = calculator.calculateFromShortfall({ shortfallCents, daysOverdue });

    return {
      taxType: 'SGC',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.totalChargeCents,
      resultAmountCents: result.totalChargeCents,
      effectiveRate: shortfallCents > 0 ? result.totalChargeCents / shortfallCents : 0,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        shortfallCents: result.shortfallCents,
        nominalInterestCents: result.nominalInterestCents,
        adminFeeCents: result.adminFeeCents,
        totalChargeCents: result.totalChargeCents,
        daysOverdue,
        nominalInterestRate: plugin.penaltyConfig?.sgcNominalInterestRate ?? 0.1,
      },
    };
  }

  /**
   * Get list of available plugins
   */
  listPlugins() {
    return pluginLoader.list();
  }

  /**
   * Get effective plugin for a date
   */
  getEffectivePlugin(jurisdiction: string, date: Date) {
    return pluginLoader.getEffective(jurisdiction, date);
  }

  /**
   * Get plugin by ID
   */
  getPluginById(id: string): Plugin | undefined {
    return pluginLoader.get(id);
  }
}
