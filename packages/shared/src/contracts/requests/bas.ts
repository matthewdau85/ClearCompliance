/**
 * BAS Request Schemas
 *
 * Request validation for BAS preparation and lodgment endpoints
 */

import { z } from 'zod';
import { CuidZod } from '../validators/common.js';

/**
 * Prepare BAS Request
 *
 * POST /bas/prepare
 *
 * Prepares a BAS return from a LOCKED period's ledger entries
 */
export const PrepareBASRequestSchema = z.object({
  periodId: CuidZod,
  autoPayOnLodge: z.boolean().optional().default(true),
});
export type PrepareBASRequest = z.infer<typeof PrepareBASRequestSchema>;

/**
 * Lodge BAS Request
 *
 * POST /bas/:id/lodge
 *
 * Lodges a prepared BAS return and optionally triggers auto-payment
 */
export const LodgeBASRequestSchema = z.object({
  // Empty body — the BAS return ID is in the URL path
  // autoPayOnLodge override can be specified here
  autoPayOnLodge: z.boolean().optional(),
});
export type LodgeBASRequest = z.infer<typeof LodgeBASRequestSchema>;

/**
 * Confirm ATO Lodgment Request
 *
 * POST /bas/:id/confirm-ato
 *
 * Records the ATO reference number after manually lodging the BAS
 * via the ATO Business Portal or tax agent.
 */
export const ConfirmAtoLodgmentRequestSchema = z.object({
  atoReferenceNumber: z.string().min(1).max(50),
});
export type ConfirmAtoLodgmentRequest = z.infer<typeof ConfirmAtoLodgmentRequestSchema>;

/**
 * BAS Overrides Schema
 *
 * Manual override fields for BAS labels that require user input.
 * Used at prepare time and for adjustments on DRAFT returns.
 */
export const BasOverridesSchema = z.object({
  g2ExportSalesCents: z.number().int().min(0).optional(),
  g3OtherGSTFreeCents: z.number().int().min(0).optional(),
  g4InputTaxedSalesCents: z.number().int().min(0).optional(),
  g7AdjustmentsCents: z.number().int().optional(),
  g9ExportWithGSTCents: z.number().int().min(0).optional(),
  g10CapitalPurchasesCents: z.number().int().min(0).optional(),
  g13InputTaxedPurchasesCents: z.number().int().min(0).optional(),
  g15PrivateUsePurchasesCents: z.number().int().min(0).optional(),
  g18AdjustmentsPurchCents: z.number().int().optional(),
  label5AInstalmentCreditCents: z.number().int().min(0).optional(),
  label5BVariationCreditCents: z.number().int().min(0).optional(),
  label6ADeferredInstalmentCents: z.number().int().min(0).optional(),
  label6BDeferredCreditCents: z.number().int().min(0).optional(),
  label7CEligibleLitres: z.number().int().min(0).optional(),
  // PAYG Instalment (T labels)
  t1InstalmentIncomeCents: z.number().int().min(0).optional(),
  t2InstalmentRateBasisPts: z.number().int().min(0).max(10000).optional(),
  t7VariedAmountCents: z.number().int().min(0).optional(),
  t8ReasonCode: z.string().max(50).optional(),
  // FBT Instalment (F labels)
  f2EstimatedTotalFBTCents: z.number().int().min(0).optional(),
  f3VariedAmountCents: z.number().int().min(0).optional(),
  f4ReasonCode: z.string().max(50).optional(),
});
export type BasOverrides = z.infer<typeof BasOverridesSchema>;

/**
 * Update BAS Adjustments Request
 *
 * PATCH /bas/:id/adjustments
 *
 * Updates manual override fields on a DRAFT BAS return and
 * recalculates all derived GST fields and Label 9.
 */
export const UpdateBasAdjustmentsRequestSchema = BasOverridesSchema;
export type UpdateBasAdjustmentsRequest = z.infer<typeof UpdateBasAdjustmentsRequestSchema>;
