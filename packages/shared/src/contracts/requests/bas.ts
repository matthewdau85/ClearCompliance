// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Request Schemas
 *
 * Request validation for BAS preparation and lodgment endpoints
 */

import { z } from 'zod';
import { CuidZod } from '../validators/common.js';

/**
 * ATO-defined T8 reason codes for PAYG instalment variations.
 * See ATO NAT 2517 — Business activity statement instructions.
 */
export const T8_REASON_CODES = [
  '1', // Income changed
  '2', // Deductions changed
  '3', // Both income and deductions changed
  '4', // Using a different calculation method
  '5', // Other reason
] as const;
export type T8ReasonCode = (typeof T8_REASON_CODES)[number];

/**
 * ATO-defined F4 reason codes for FBT instalment variations.
 */
export const F4_REASON_CODES = [
  '1', // FBT liability changed
  '2', // Exempt from FBT
  '3', // Other reason
] as const;
export type F4ReasonCode = (typeof F4_REASON_CODES)[number];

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
 * Request BAS Approval
 *
 * POST /bas/:id/request-approval
 *
 * Submits a DRAFT BAS return to the client for approval.
 * Transitions DRAFT -> PENDING_APPROVAL and records a BasApproval row.
 */
export const RequestBasApprovalRequestSchema = z.object({
  note: z.string().max(500).optional(),
});
export type RequestBasApprovalRequest = z.infer<typeof RequestBasApprovalRequestSchema>;

/**
 * Approve BAS Request
 *
 * POST /bas/:id/approve
 *
 * Approves a BAS return that is PENDING_APPROVAL.
 * Transitions PENDING_APPROVAL -> APPROVED. Only then can it be lodged.
 * Self-approval (approver == requester) requires explicit acknowledgement
 * and is flagged on the approval record.
 */
export const ApproveBasRequestSchema = z.object({
  note: z.string().max(500).optional(),
  acknowledgeSelfApproval: z.boolean().optional().default(false),
});
export type ApproveBasRequest = z.infer<typeof ApproveBasRequestSchema>;

/**
 * Reject BAS Request
 *
 * POST /bas/:id/reject
 *
 * Rejects a BAS return that is PENDING_APPROVAL, sending it back to DRAFT
 * for correction. A reason is required so the preparer knows what to fix.
 */
export const RejectBasRequestSchema = z.object({
  reason: z.string().min(1).max(1000),
});
export type RejectBasRequest = z.infer<typeof RejectBasRequestSchema>;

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
  t8ReasonCode: z.enum(T8_REASON_CODES).or(z.literal('')).optional(),
  // FBT Instalment (F labels)
  f2EstimatedTotalFBTCents: z.number().int().min(0).optional(),
  f3VariedAmountCents: z.number().int().min(0).optional(),
  f4ReasonCode: z.enum(F4_REASON_CODES).or(z.literal('')).optional(),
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
