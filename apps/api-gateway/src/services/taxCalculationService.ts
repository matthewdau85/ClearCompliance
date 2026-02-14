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
    const calculator = new PaygwCalculator(plugin);
    const result = calculator.calculate({
      grossCents: input.amountCents,
      payPeriod: input.options?.payPeriod ?? 'WEEKLY',
      claimsTaxFreeThreshold: input.options?.claimsTaxFreeThreshold ?? true,
      effectiveDate: input.effectiveDate,
    });

    return {
      taxType: 'PAYGW',
      inputAmountCents: input.amountCents,
      taxAmountCents: result.taxCents,
      resultAmountCents: result.netCents,
      effectiveRate: result.effectiveRate,
      pluginId: plugin.manifest.id,
      calculatedAt,
      details: {
        tableId: result.tableId,
        coefficientIndex: result.coefficientIndex,
        weeklyEquivalentDollars: result.weeklyEquivalentDollars,
        grossCents: result.grossCents,
        netCents: result.netCents,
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
      payPeriod: 'QUARTERLY',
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
    const result = calculator.calculate({
      taxableValueCents: input.amountCents,
      grossUpType: input.options?.grossUpType ?? 2,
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
        grossUpType: input.options?.grossUpType ?? 2,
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
