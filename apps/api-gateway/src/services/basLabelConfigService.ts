// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Label Configuration Service
 *
 * Determines which BAS labels are applicable based on an organisation's
 * tax registration profile and BAS reporting mode (Full vs Simpler BAS).
 *
 * ATO Simpler BAS (from 1 July 2017):
 *   - Only requires: G1 (total sales), 1A (GST on sales), 1B (GST on purchases)
 *   - Eligible: businesses with aggregated turnover < $10M
 *   - All other GST fields (G2-G20) are not required
 *
 * Full BAS:
 *   - All G labels (G1-G20), plus PAYGW, PAYGI, FBT, FTC, WET, LCT as applicable
 *
 * Dynamic form generation: labels are filtered based on the org's tax registrations.
 * e.g. if fbtLiable=false, F1-F4 labels are excluded from the form.
 */

export type BasLabelCategory =
  | 'GST'
  | 'PAYGW'
  | 'PAYGI'
  | 'FBT'
  | 'FTC'
  | 'WET'
  | 'LCT'
  | 'CREDITS'
  | 'SUMMARY';

export interface BasLabelDefinition {
  id: string;
  label: string;
  description: string;
  category: BasLabelCategory;
  fieldName: string;
  isManualOverride: boolean;
  isComputed: boolean;
  simplerBas: boolean; // true if included in Simpler BAS mode
}

export interface TaxRegistrationFlags {
  gstRegistered: boolean;
  paygwRegistered: boolean;
  isEmployer: boolean;
  fbtLiable: boolean;
  paygiLiable: boolean;
  fuelTaxCredits: boolean;
  wetLiable: boolean;
  lctLiable: boolean;
  simplerBas: boolean;
}

/**
 * Complete BAS label definitions (43 labels)
 */
const ALL_LABELS: BasLabelDefinition[] = [
  // ─── GST Labels ──────────────────────────────────────────────────
  {
    id: 'G1',
    label: 'G1',
    description: 'Total sales',
    category: 'GST',
    fieldName: 'labelG1TotalSalesCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: true,
  },
  {
    id: 'G2',
    label: 'G2',
    description: 'Export sales',
    category: 'GST',
    fieldName: 'labelG2ExportSalesCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G3',
    label: 'G3',
    description: 'Other GST-free sales',
    category: 'GST',
    fieldName: 'labelG3OtherGstFreeSalesCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G4',
    label: 'G4',
    description: 'Input taxed sales',
    category: 'GST',
    fieldName: 'labelG4InputTaxedSalesCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G5',
    label: 'G5',
    description: 'G2 + G3 + G4',
    category: 'GST',
    fieldName: 'labelG5SubtotalCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'G6',
    label: 'G6',
    description: 'Total sales subject to GST',
    category: 'GST',
    fieldName: 'labelG6TotalSalesSubjectCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'G7',
    label: 'G7',
    description: 'Adjustments',
    category: 'GST',
    fieldName: 'labelG7AdjustmentsCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G8',
    label: 'G8',
    description: 'Total sales after adjustments',
    category: 'GST',
    fieldName: 'labelG8TotalAfterAdjCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'G9',
    label: 'G9',
    description: 'Exports with GST',
    category: 'GST',
    fieldName: 'labelG9ExportsWithGstCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G10',
    label: 'G10',
    description: 'Capital purchases',
    category: 'GST',
    fieldName: 'labelG10CapitalPurchasesCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G11',
    label: 'G11',
    description: 'Non-capital purchases',
    category: 'GST',
    fieldName: 'labelG11NonCapPurchasesCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G12',
    label: 'G12',
    description: 'Total purchases (G10 + G11)',
    category: 'GST',
    fieldName: 'labelG12TotalPurchasesCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'G13',
    label: 'G13',
    description: 'Purchases for input taxed sales',
    category: 'GST',
    fieldName: 'labelG13InputTaxedPurchasesCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G14',
    label: 'G14',
    description: 'Purchases with no GST in price',
    category: 'GST',
    fieldName: 'labelG14NoGstPurchasesCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'G15',
    label: 'G15',
    description: 'Estimated purchases private use',
    category: 'GST',
    fieldName: 'labelG15PrivateUseCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G16',
    label: 'G16',
    description: 'G13 + G14 + G15',
    category: 'GST',
    fieldName: 'labelG16SubtotalCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'G17',
    label: 'G17',
    description: 'Total purchases subject to GST',
    category: 'GST',
    fieldName: 'labelG17TotalPurchSubjectCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'G18',
    label: 'G18',
    description: 'Adjustments on purchases',
    category: 'GST',
    fieldName: 'labelG18PurchAdjustmentsCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'G19',
    label: 'G19',
    description: 'Total purchases after adjustments',
    category: 'GST',
    fieldName: 'labelG19TotalAfterAdjCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'G20',
    label: 'G20',
    description: 'GST on purchases',
    category: 'GST',
    fieldName: 'labelG20GstOnPurchasesCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: '1A',
    label: '1A',
    description: 'GST on sales',
    category: 'GST',
    fieldName: 'label1aGstOnSalesCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: true,
  },
  {
    id: '1B',
    label: '1B',
    description: 'GST on purchases',
    category: 'GST',
    fieldName: 'label1bGstOnPurchasesCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: true,
  },

  // ─── PAYGW Labels ────────────────────────────────────────────────
  {
    id: 'W1',
    label: 'W1',
    description: 'Total salary, wages and other payments',
    category: 'PAYGW',
    fieldName: 'labelW1GrossPaymentsCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'W2',
    label: 'W2',
    description: 'Amount withheld from payments',
    category: 'PAYGW',
    fieldName: 'labelW2WithheldCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'W3',
    label: 'W3',
    description: 'Amounts withheld where no ABN quoted',
    category: 'PAYGW',
    fieldName: 'labelW3AbnWithholdingCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'W4',
    label: 'W4',
    description: 'Total amounts withheld (W2 + W3)',
    category: 'PAYGW',
    fieldName: 'labelW4TotalWithheldCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'W5',
    label: 'W5',
    description: 'Amounts withheld under voluntary agreement',
    category: 'PAYGW',
    fieldName: 'labelW5VoluntaryCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },

  // ─── PAYG Instalment Labels ──────────────────────────────────────
  {
    id: 'T1',
    label: 'T1',
    description: 'Instalment income',
    category: 'PAYGI',
    fieldName: 'labelT1InstalmentIncomeCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'T2',
    label: 'T2',
    description: 'Instalment rate (basis points)',
    category: 'PAYGI',
    fieldName: 'labelT2InstalmentRateBps',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'T3',
    label: 'T3',
    description: 'New varied rate (basis points)',
    category: 'PAYGI',
    fieldName: 'labelT3VariedRateBps',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'T4',
    label: 'T4',
    description: 'Estimated tax (T1 x T2)',
    category: 'PAYGI',
    fieldName: 'labelT4EstimatedTaxCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },
  {
    id: 'T7',
    label: 'T7',
    description: 'Varied instalment amount',
    category: 'PAYGI',
    fieldName: 'labelT7VariedAmountCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'T8',
    label: 'T8',
    description: 'Reason for variation',
    category: 'PAYGI',
    fieldName: 'labelT8ReasonCode',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'T9',
    label: 'T9',
    description: 'Instalment amount payable',
    category: 'PAYGI',
    fieldName: 'labelT9PayableCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: false,
  },

  // ─── FBT Instalment Labels ──────────────────────────────────────
  {
    id: 'F1',
    label: 'F1',
    description: 'ATO instalment amount',
    category: 'FBT',
    fieldName: 'labelF1InstalmentCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'F2',
    label: 'F2',
    description: 'Estimated total FBT',
    category: 'FBT',
    fieldName: 'labelF2EstimatedFbtCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'F3',
    label: 'F3',
    description: 'Varied FBT instalment amount',
    category: 'FBT',
    fieldName: 'labelF3VariedAmountCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: 'F4',
    label: 'F4',
    description: 'Reason for variation',
    category: 'FBT',
    fieldName: 'labelF4ReasonCode',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },

  // ─── Credit Labels ──────────────────────────────────────────────
  {
    id: '4',
    label: '4',
    description: 'PAYG credits from Division 18',
    category: 'CREDITS',
    fieldName: 'label4PaygCreditsCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: '5A',
    label: '5A',
    description: 'Credit from PAYG instalment',
    category: 'CREDITS',
    fieldName: 'label5aInstalmentCreditCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: '5B',
    label: '5B',
    description: 'Credit from PAYG variation',
    category: 'CREDITS',
    fieldName: 'label5bVariationCreditCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: '6A',
    label: '6A',
    description: 'Deferred company instalment',
    category: 'CREDITS',
    fieldName: 'label6aDeferredCreditCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: '6B',
    label: '6B',
    description: 'Deferred instalment variation',
    category: 'CREDITS',
    fieldName: 'label6bDeferredVariationCents',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },

  // ─── Fuel Tax Credits ───────────────────────────────────────────
  {
    id: '7C',
    label: '7C',
    description: 'Eligible fuel litres',
    category: 'FTC',
    fieldName: 'label7cFuelLitres',
    isManualOverride: true,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: '7D',
    label: '7D',
    description: 'Fuel tax credit amount',
    category: 'FTC',
    fieldName: 'label7dFuelTaxCreditCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },

  // ─── WET / LCT ─────────────────────────────────────────────────
  {
    id: '1C',
    label: '1C',
    description: 'Wine equalisation tax payable',
    category: 'WET',
    fieldName: 'label1cWetPayableCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: '7A',
    label: '7A',
    description: 'Luxury car tax payable',
    category: 'LCT',
    fieldName: 'label7aLctPayableCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },
  {
    id: '7B',
    label: '7B',
    description: 'Luxury car tax refundable',
    category: 'LCT',
    fieldName: 'label7bLctRefundableCents',
    isManualOverride: false,
    isComputed: false,
    simplerBas: false,
  },

  // ─── Summary ────────────────────────────────────────────────────
  {
    id: '8A',
    label: '8A',
    description: 'GST payable (1A - 1B)',
    category: 'SUMMARY',
    fieldName: 'gstPayableCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: true,
  },
  {
    id: '9',
    label: '9',
    description: 'Total amount payable/refundable',
    category: 'SUMMARY',
    fieldName: 'label9PayableCents',
    isManualOverride: false,
    isComputed: true,
    simplerBas: true,
  },
];

export class BasLabelConfigService {
  /**
   * Get all applicable BAS labels for an organisation based on its
   * tax registration profile and reporting mode.
   */
  getApplicableLabels(flags: TaxRegistrationFlags): BasLabelDefinition[] {
    return ALL_LABELS.filter((label) => {
      // Simpler BAS mode: only show labels marked simplerBas=true for GST
      if (flags.simplerBas && label.category === 'GST' && !label.simplerBas) {
        return false;
      }

      // Summary labels always shown (8A, 9)
      if (label.category === 'SUMMARY') {
        return true;
      }

      // Filter by tax registration
      switch (label.category) {
        case 'GST':
          return flags.gstRegistered;
        case 'PAYGW':
          return flags.paygwRegistered || flags.isEmployer;
        case 'PAYGI':
          return flags.paygiLiable;
        case 'FBT':
          return flags.fbtLiable;
        case 'FTC':
          return flags.fuelTaxCredits;
        case 'WET':
          return flags.wetLiable;
        case 'LCT':
          return flags.lctLiable;
        case 'CREDITS':
          // Credits shown if PAYGI is applicable
          return flags.paygiLiable;
        default:
          return true;
      }
    });
  }

  /**
   * Get all labels (unfiltered). Useful for admin/audit views.
   */
  getAllLabels(): BasLabelDefinition[] {
    return [...ALL_LABELS];
  }

  /**
   * Get labels for a specific category
   */
  getLabelsByCategory(category: BasLabelCategory): BasLabelDefinition[] {
    return ALL_LABELS.filter((l) => l.category === category);
  }

  /**
   * Get only manual override fields (for the adjustments form)
   */
  getOverrideLabels(flags: TaxRegistrationFlags): BasLabelDefinition[] {
    return this.getApplicableLabels(flags).filter((l) => l.isManualOverride);
  }

  /**
   * Determine the BAS reporting mode label for display.
   */
  getReportingMode(simplerBas: boolean): 'SIMPLER' | 'FULL' {
    return simplerBas ? 'SIMPLER' : 'FULL';
  }

  /**
   * Get a summary of which tax categories apply for an org.
   */
  getApplicableCategories(flags: TaxRegistrationFlags): BasLabelCategory[] {
    const categories: BasLabelCategory[] = ['SUMMARY'];
    if (flags.gstRegistered) categories.push('GST');
    if (flags.paygwRegistered || flags.isEmployer) categories.push('PAYGW');
    if (flags.paygiLiable) categories.push('PAYGI');
    if (flags.fbtLiable) categories.push('FBT');
    if (flags.fuelTaxCredits) categories.push('FTC');
    if (flags.wetLiable) categories.push('WET');
    if (flags.lctLiable) categories.push('LCT');
    if (flags.paygiLiable) categories.push('CREDITS');
    return categories;
  }

  /**
   * Validate that a set of override field names are valid for the org's profile.
   * Returns invalid field names (if any).
   */
  validateOverrideFields(fieldNames: string[], flags: TaxRegistrationFlags): string[] {
    const applicable = new Set(this.getOverrideLabels(flags).map((l) => l.fieldName));
    return fieldNames.filter((f) => !applicable.has(f));
  }
}
