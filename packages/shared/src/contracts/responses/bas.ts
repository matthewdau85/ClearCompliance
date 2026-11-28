// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Response Schemas
 *
 * Response validation for BAS preparation and lodgment endpoints
 */

import { z } from 'zod';
import { CuidZod, IsoUtcZod } from '../validators/common.js';

const BasFieldEntrySchema = z.object({
  cents: z.number().int(),
  sourceEntryIds: z.array(z.string()),
});

const BasFieldFormulaSchema = z.object({
  cents: z.number().int(),
  formula: z.string(),
  /** Optional code value for code-only labels (e.g. T4 reason code) */
  code: z.string().optional(),
});

// Hybrid schema for fields that can have both formula + sourceEntryIds (e.g. T9)
const BasFieldHybridSchema = z.object({
  cents: z.number().int(),
  formula: z.string().optional(),
  sourceEntryIds: z.array(z.string()).optional(),
});

/**
 * BAS field mapping — links each BAS field to its source ledger entry IDs
 */
export const BASFieldMappingSchema = z.object({
  // PAYGW
  w1: BasFieldEntrySchema,
  w2: BasFieldEntrySchema,
  w3: BasFieldEntrySchema.optional(),
  w4: BasFieldEntrySchema,
  w5: BasFieldEntrySchema.optional(),

  // GST on sales
  label1A: BasFieldEntrySchema,
  g4: BasFieldFormulaSchema.optional(),
  g5: BasFieldFormulaSchema.optional(),
  g6: BasFieldFormulaSchema.optional(),
  g7: BasFieldFormulaSchema.optional(),
  g8: BasFieldFormulaSchema.optional(),
  g9: BasFieldFormulaSchema.optional(),

  // GST on purchases
  label1B: BasFieldEntrySchema,
  g12: BasFieldFormulaSchema.optional(),
  g13: BasFieldFormulaSchema.optional(),
  g14: BasFieldFormulaSchema.optional(),
  g15: BasFieldFormulaSchema.optional(),
  g16: BasFieldFormulaSchema.optional(),
  g17: BasFieldFormulaSchema.optional(),
  g18: BasFieldFormulaSchema.optional(),
  g19: BasFieldFormulaSchema.optional(),
  g20: BasFieldFormulaSchema.optional(),

  // PAYG Instalment (correct ATO mapping: T3 varied rate, T4 reason
  // code, T7 ATO amount, T8 estimated tax, T9 varied amount, T11
  // rate-method payable, 5A payable)
  t1: BasFieldFormulaSchema.optional(),
  t2: BasFieldFormulaSchema.optional(),
  t3: BasFieldFormulaSchema.optional(),
  t4: BasFieldFormulaSchema.optional(),
  t7: BasFieldFormulaSchema.optional(),
  t8: BasFieldFormulaSchema.optional(),
  t9: BasFieldHybridSchema.optional(),
  t11: BasFieldHybridSchema.optional(),
  label5A: BasFieldHybridSchema.optional(),

  // FBT
  f1: BasFieldEntrySchema.optional(),
  f2: BasFieldFormulaSchema.optional(),
  f3: BasFieldFormulaSchema.optional(),
  fbtGrossUp: z
    .object({
      type: z.number().int(),
      rate: z.number(),
      formula: z.string(),
    })
    .optional(),

  // PAYG Credits — Label 4 (Division 18)
  label4: BasFieldEntrySchema.optional(),

  // Wine Equalisation Tax
  label1C: BasFieldEntrySchema.optional(),

  // Fuel Tax Credit
  label7D: BasFieldEntrySchema.optional(),

  // Luxury Car Tax
  label7A: BasFieldEntrySchema.optional(),
  label7B: BasFieldEntrySchema.optional(),

  // Calculated
  gstPayable: BasFieldFormulaSchema,
  label9: BasFieldFormulaSchema,
});
export type BASFieldMapping = z.infer<typeof BASFieldMappingSchema>;

/**
 * BAS Return entity schema
 */
export const BasReturnSchema = z.object({
  id: CuidZod,
  organisationId: CuidZod,
  periodId: CuidZod,
  status: z.enum(['DRAFT', 'LODGED', 'PAID', 'REJECTED']),
  periodType: z.string(),
  periodStart: IsoUtcZod,
  periodEnd: IsoUtcZod,

  // GST fields
  g1TotalSalesCents: z.number().int(),
  g2ExportSalesCents: z.number().int(),
  g3OtherGSTFreeCents: z.number().int(),
  g4InputTaxedSalesCents: z.number().int().default(0),
  g5GSTFreeSubtotalCents: z.number().int().default(0),
  g6TotalSalesSubjectCents: z.number().int().default(0),
  g7AdjustmentsCents: z.number().int().default(0),
  g8TotalSalesAfterAdjCents: z.number().int().default(0),
  g9ExportWithGSTCents: z.number().int().default(0),
  g10CapitalPurchasesCents: z.number().int(),
  g11NonCapitalPurchasesCents: z.number().int(),
  g12TotalPurchasesCents: z.number().int().default(0),
  g13InputTaxedPurchasesCents: z.number().int().default(0),
  g14SubtotalPurchasesCents: z.number().int().default(0),
  g15PrivateUsePurchasesCents: z.number().int().default(0),
  g16SubtotalPurchases2Cents: z.number().int().default(0),
  g17TotalPurchasesSubjectCents: z.number().int().default(0),
  g18AdjustmentsPurchCents: z.number().int().default(0),
  g19TotalPurchasesAfterAdjCents: z.number().int().default(0),
  g20PurchasesGSTCents: z.number().int().default(0),
  label1AGSTOnSalesCents: z.number().int(),
  label1BGSTPurchasesCents: z.number().int(),

  // PAYGW fields
  w1TotalSalaryWagesCents: z.number().int(),
  w2AmountWithheldCents: z.number().int(),
  w3AbnWithholdingCents: z.number().int().default(0),
  w4TotalPAYGWCents: z.number().int(),
  w5VoluntaryAgreementCents: z.number().int().default(0),

  // PAYG Instalment (T labels) — correct ATO mapping
  t1InstalmentIncomeCents: z.number().int().default(0),
  t2InstalmentRateBasisPts: z.number().int().default(0),
  t3VariedRateBasisPts: z.number().int().default(0),
  t4ReasonCode: z.string().nullable().optional(),
  t7AtoAmountCents: z.number().int().default(0),
  t8EstimatedTaxCents: z.number().int().default(0),
  t9VariedAmountCents: z.number().int().default(0),
  t11CalculatedCents: z.number().int().default(0),
  label5APayableCents: z.number().int().default(0),

  // FBT Instalment (F labels)
  f1AtoInstalmentCents: z.number().int().default(0),
  f2EstimatedTotalFBTCents: z.number().int().default(0),
  f3VariedAmountCents: z.number().int().default(0),
  f4ReasonCode: z.string().nullable().optional(),

  // PAYG Credits — Label 4 (Division 18)
  label4PaygCreditCents: z.number().int().default(0),

  // Credits (5A-5B, 6A-6B)
  label5AInstalmentCreditCents: z.number().int().default(0),
  label5BVariationCreditCents: z.number().int().default(0),
  label6ADeferredInstalmentCents: z.number().int().default(0),
  label6BDeferredCreditCents: z.number().int().default(0),

  // Wine Equalisation Tax (1C)
  label1CNetWETPayableCents: z.number().int().default(0),

  // Fuel Tax Credits (7C-7D)
  label7CEligibleLitres: z.number().int().default(0),
  label7DFuelTaxCreditCents: z.number().int().default(0),

  // Luxury Car Tax (7A-7B)
  label7ALCTPayableCents: z.number().int().default(0),
  label7BLCTRefundableCents: z.number().int().default(0),

  // Calculated
  gstPayableCents: z.number().int(),
  totalPayableCents: z.number().int(),

  // Source mapping
  fieldMapping: BASFieldMappingSchema.nullable().optional(),

  // Auto-pay
  autoPayOnLodge: z.boolean(),

  // Lodgment tracking
  lodgedAt: IsoUtcZod.nullable().optional(),
  lodgedByUserId: z.string().nullable().optional(),
  atoReferenceNumber: z.string().nullable().optional(),
  paymentDueDate: IsoUtcZod.nullable().optional(),

  // Payment tracking
  paidAt: IsoUtcZod.nullable().optional(),
  paymentEntryIds: z.array(z.string()).nullable().optional(),

  createdAt: IsoUtcZod,
  updatedAt: IsoUtcZod,
});
export type BasReturn = z.infer<typeof BasReturnSchema>;

/**
 * Single BAS return response
 */
export const BasReturnResponseSchema = z.object({
  basReturn: BasReturnSchema,
});
export type BasReturnResponse = z.infer<typeof BasReturnResponseSchema>;

/**
 * BAS return list response
 */
export const BasReturnListResponseSchema = z.object({
  basReturns: z.array(BasReturnSchema),
});
export type BasReturnListResponse = z.infer<typeof BasReturnListResponseSchema>;
