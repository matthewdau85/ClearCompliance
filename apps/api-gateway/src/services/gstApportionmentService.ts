// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * GST Apportionment Service
 *
 * Calculates GST input tax credits for mixed-purpose (partly creditable)
 * acquisitions under the A New Tax System (Goods and Services Tax) Act 1999.
 *
 * When a business makes acquisitions that are used for both taxable
 * (creditable) and non-taxable (non-creditable) purposes, the GST
 * input tax credit must be apportioned.
 *
 * The ATO accepts two primary apportionment methods:
 *
 * 1. **Direct Attribution** (ATO preferred) — GST credits are allocated
 *    based on the actual use of each acquisition. Requires tracking the
 *    specific taxable-use percentage for each acquisition.
 *
 * 2. **Turnover-Based Method** — Uses the ratio of taxable supplies to
 *    total supplies as a proxy for the creditable portion. Simpler but
 *    less accurate than direct attribution.
 *
 * The service also supports the decreasing adjustment mechanism
 * (Div 129 annual review) where the creditable proportion changes
 * between financial years.
 *
 * Reference: GSTR 2006/3 — GST and Acquisitions Made Partly for a Creditable Purpose
 *
 * @module @clearcompliance/api-gateway
 */

/** Apportionment method */
export type ApportionmentMethod = 'DIRECT_ATTRIBUTION' | 'TURNOVER_BASED';

/** Parameters for direct attribution apportionment */
export interface DirectAttributionParams {
  /** Total GST amount on the acquisition (cents) */
  totalGstCents: number;
  /** Percentage of use for a taxable (creditable) purpose (0-100) */
  taxableUsePercent: number;
}

/** Parameters for turnover-based apportionment */
export interface TurnoverBasedParams {
  /** Total GST amount on the acquisition (cents) */
  totalGstCents: number;
  /** Total taxable supplies (revenue from taxable activities) for the period (cents) */
  taxableSuppliesCents: number;
  /** Total supplies (all revenue including GST-free and input-taxed) for the period (cents) */
  totalSuppliesCents: number;
}

/** Apportionment calculation result */
export interface ApportionmentResult {
  /** Creditable portion of GST (input tax credit claimable, cents) */
  creditableCents: number;
  /** Non-creditable portion of GST (not claimable, cents) */
  nonCreditableCents: number;
  /** The percentage used for apportionment (0-100) */
  apportionmentPercent: number;
  /** Method used for the calculation */
  method: ApportionmentMethod;
}

/** Parameters for Div 129 annual adjustment */
export interface AnnualAdjustmentParams {
  /** Original GST amount on the acquisition (cents) */
  originalGstCents: number;
  /** Original creditable percentage when acquired (0-100) */
  originalCreditablePercent: number;
  /** Current actual creditable percentage after review (0-100) */
  currentCreditablePercent: number;
  /** Adjustment period number (1-based, up to 10 for real property, 5 for others) */
  adjustmentPeriodNumber: number;
  /** Total number of adjustment periods (5 for most, 10 for real property) */
  totalAdjustmentPeriods: number;
}

/** Result of Div 129 annual adjustment */
export interface AnnualAdjustmentResult {
  /** The adjustment amount (positive = increasing, negative = decreasing, cents) */
  adjustmentCents: number;
  /** Original creditable percentage */
  originalPercent: number;
  /** Current creditable percentage */
  currentPercent: number;
  /** Change in percentage */
  percentageChange: number;
  /** Whether this is an increasing (more creditable) or decreasing adjustment */
  adjustmentDirection: 'INCREASING' | 'DECREASING' | 'NONE';
}

/** Batch apportionment item for processing multiple acquisitions */
export interface BatchApportionmentItem {
  /** Identifier for the acquisition */
  acquisitionId: string;
  /** Total GST on the acquisition (cents) */
  totalGstCents: number;
  /** Taxable use percentage (0-100) */
  taxableUsePercent: number;
}

/** Batch apportionment result */
export interface BatchApportionmentResult {
  /** Individual results keyed by acquisition ID */
  items: Array<{
    acquisitionId: string;
    creditableCents: number;
    nonCreditableCents: number;
    apportionmentPercent: number;
  }>;
  /** Total creditable across all acquisitions (cents) */
  totalCreditableCents: number;
  /** Total non-creditable across all acquisitions (cents) */
  totalNonCreditableCents: number;
  /** Total GST processed (cents) */
  totalGstCents: number;
}

export class GstApportionmentService {
  /**
   * Calculate GST apportionment using the direct attribution method.
   *
   * The ATO-preferred method allocates input tax credits based on
   * the actual taxable-use percentage of each acquisition.
   *
   * Per GSTR 2006/3 para 10: "The extent of creditable purpose is
   * determined by working out the extent to which the thing acquired
   * is used or will be used for a creditable purpose."
   *
   * @param params - Direct attribution parameters
   * @returns Apportionment result with creditable and non-creditable portions
   */
  calculateApportionment(params: DirectAttributionParams): ApportionmentResult {
    return this.calculateDirectAttribution(params);
  }

  /**
   * Calculate GST apportionment using direct attribution.
   *
   * @param params - Direct attribution parameters
   * @returns Apportionment result
   */
  calculateDirectAttribution(params: DirectAttributionParams): ApportionmentResult {
    const { totalGstCents, taxableUsePercent } = params;

    if (totalGstCents < 0) {
      throw new Error('Total GST amount cannot be negative');
    }
    if (taxableUsePercent < 0 || taxableUsePercent > 100) {
      throw new Error('Taxable use percentage must be between 0 and 100');
    }

    const creditableCents = Math.round((totalGstCents * taxableUsePercent) / 100);
    const nonCreditableCents = totalGstCents - creditableCents;

    return {
      creditableCents,
      nonCreditableCents,
      apportionmentPercent: taxableUsePercent,
      method: 'DIRECT_ATTRIBUTION',
    };
  }

  /**
   * Calculate GST apportionment using the turnover-based method.
   *
   * Uses the ratio of taxable supplies to total supplies as a proxy
   * for the creditable use percentage. Simpler than direct attribution
   * but less precise.
   *
   * Per GST Act s 11-30, the extent of creditable purpose can be
   * estimated using a fair and reasonable approach. The ATO accepts
   * turnover-based apportionment as fair and reasonable in many cases.
   *
   * @param params - Turnover-based parameters
   * @returns Apportionment result
   */
  calculateTurnoverBased(params: TurnoverBasedParams): ApportionmentResult {
    const { totalGstCents, taxableSuppliesCents, totalSuppliesCents } = params;

    if (totalGstCents < 0) {
      throw new Error('Total GST amount cannot be negative');
    }
    if (taxableSuppliesCents < 0) {
      throw new Error('Taxable supplies cannot be negative');
    }
    if (totalSuppliesCents <= 0) {
      throw new Error('Total supplies must be greater than zero');
    }
    if (taxableSuppliesCents > totalSuppliesCents) {
      throw new Error('Taxable supplies cannot exceed total supplies');
    }

    const taxableUsePercent = (taxableSuppliesCents / totalSuppliesCents) * 100;
    const creditableCents = Math.round((totalGstCents * taxableUsePercent) / 100);
    const nonCreditableCents = totalGstCents - creditableCents;

    return {
      creditableCents,
      nonCreditableCents,
      apportionmentPercent: Math.round(taxableUsePercent * 100) / 100,
      method: 'TURNOVER_BASED',
    };
  }

  /**
   * Calculate a Div 129 annual adjustment.
   *
   * Per GST Act Division 129, taxpayers must review the creditable
   * proportion of certain acquisitions annually. If the actual use
   * differs from the original estimate, an adjustment is required.
   *
   * The adjustment for each period is:
   *   adjustment = (currentPercent - originalPercent) / 100
   *                * originalGstCents / totalAdjustmentPeriods
   *
   * @param params - Annual adjustment parameters
   * @returns Adjustment result
   */
  calculateAnnualAdjustment(params: AnnualAdjustmentParams): AnnualAdjustmentResult {
    const {
      originalGstCents,
      originalCreditablePercent,
      currentCreditablePercent,
      adjustmentPeriodNumber,
      totalAdjustmentPeriods,
    } = params;

    if (originalGstCents < 0) {
      throw new Error('Original GST amount cannot be negative');
    }
    if (
      originalCreditablePercent < 0 ||
      originalCreditablePercent > 100 ||
      currentCreditablePercent < 0 ||
      currentCreditablePercent > 100
    ) {
      throw new Error('Creditable percentages must be between 0 and 100');
    }
    if (adjustmentPeriodNumber < 1 || adjustmentPeriodNumber > totalAdjustmentPeriods) {
      throw new Error(`Adjustment period number must be between 1 and ${totalAdjustmentPeriods}`);
    }
    if (totalAdjustmentPeriods !== 5 && totalAdjustmentPeriods !== 10) {
      throw new Error('Total adjustment periods must be 5 (general) or 10 (real property)');
    }

    const percentageChange = currentCreditablePercent - originalCreditablePercent;

    // No adjustment if the change is within the 10% de minimis threshold
    if (Math.abs(percentageChange) < 10) {
      return {
        adjustmentCents: 0,
        originalPercent: originalCreditablePercent,
        currentPercent: currentCreditablePercent,
        percentageChange,
        adjustmentDirection: 'NONE',
      };
    }

    const adjustmentCents = Math.round(
      ((percentageChange / 100) * originalGstCents) / totalAdjustmentPeriods,
    );

    return {
      adjustmentCents,
      originalPercent: originalCreditablePercent,
      currentPercent: currentCreditablePercent,
      percentageChange,
      adjustmentDirection:
        adjustmentCents > 0 ? 'INCREASING' : adjustmentCents < 0 ? 'DECREASING' : 'NONE',
    };
  }

  /**
   * Process a batch of acquisitions with direct attribution.
   *
   * Useful for BAS preparation where multiple mixed-use acquisitions
   * need to be apportioned and the total creditable amount fed into
   * G11 (non-capital acquisitions) adjustments.
   *
   * @param items - Array of acquisitions to apportion
   * @returns Batch result with individual and aggregate totals
   */
  calculateBatch(items: BatchApportionmentItem[]): BatchApportionmentResult {
    const results = items.map((item) => {
      const result = this.calculateDirectAttribution({
        totalGstCents: item.totalGstCents,
        taxableUsePercent: item.taxableUsePercent,
      });
      return {
        acquisitionId: item.acquisitionId,
        creditableCents: result.creditableCents,
        nonCreditableCents: result.nonCreditableCents,
        apportionmentPercent: result.apportionmentPercent,
      };
    });

    return {
      items: results,
      totalCreditableCents: results.reduce((sum, r) => sum + r.creditableCents, 0),
      totalNonCreditableCents: results.reduce((sum, r) => sum + r.nonCreditableCents, 0),
      totalGstCents: items.reduce((sum, i) => sum + i.totalGstCents, 0),
    };
  }

  /**
   * Calculate the G11 adjustment for mixed-supply acquisitions.
   *
   * When a BAS is being prepared and some non-capital acquisitions are
   * only partly for a creditable purpose, the G11 amount needs to be
   * adjusted to reflect only the creditable portion of GST.
   *
   * @param g11NonCapitalPurchasesCents - The raw G11 amount (full GST-inclusive purchases)
   * @param apportionmentPercent - The creditable use percentage (0-100)
   * @returns Adjusted G11 amount and the non-creditable portion
   */
  calculateG11Adjustment(
    g11NonCapitalPurchasesCents: number,
    apportionmentPercent: number,
  ): {
    adjustedG11Cents: number;
    nonCreditablePortionCents: number;
    gstCreditReductionCents: number;
  } {
    if (apportionmentPercent < 0 || apportionmentPercent > 100) {
      throw new Error('Apportionment percentage must be between 0 and 100');
    }

    // G11 contains the GST-inclusive amount of non-capital purchases
    // The GST component is G11 / 11
    const gstComponent = Math.round(g11NonCapitalPurchasesCents / 11);

    // Only the creditable portion of GST can be claimed
    const creditableGst = Math.round((gstComponent * apportionmentPercent) / 100);
    const nonCreditableGst = gstComponent - creditableGst;

    // Adjusted G11 reduces the purchases to reflect only the creditable portion
    const adjustedG11 = Math.round((g11NonCapitalPurchasesCents * apportionmentPercent) / 100);

    return {
      adjustedG11Cents: adjustedG11,
      nonCreditablePortionCents: g11NonCapitalPurchasesCents - adjustedG11,
      gstCreditReductionCents: nonCreditableGst,
    };
  }
}
