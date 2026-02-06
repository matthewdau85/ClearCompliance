/**
 * BAS Response Schemas
 *
 * Response validation for BAS preparation and lodgement endpoints
 */

import { z } from 'zod';
import { CuidZod, IsoUtcZod } from '../validators/common.js';

/**
 * BAS field mapping — links each BAS field to its source ledger entry IDs
 */
export const BASFieldMappingSchema = z.object({
  w1: z.object({ cents: z.number().int(), sourceEntryIds: z.array(z.string()) }),
  w2: z.object({ cents: z.number().int(), sourceEntryIds: z.array(z.string()) }),
  w4: z.object({ cents: z.number().int(), sourceEntryIds: z.array(z.string()) }),
  label1A: z.object({ cents: z.number().int(), sourceEntryIds: z.array(z.string()) }),
  label1B: z.object({ cents: z.number().int(), sourceEntryIds: z.array(z.string()) }),
  gstPayable: z.object({ cents: z.number().int(), formula: z.string() }),
  label9: z.object({ cents: z.number().int(), formula: z.string() }),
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
  g10CapitalPurchasesCents: z.number().int(),
  g11NonCapitalPurchasesCents: z.number().int(),
  label1AGSTOnSalesCents: z.number().int(),
  label1BGSTPurchasesCents: z.number().int(),

  // PAYGW fields
  w1TotalSalaryWagesCents: z.number().int(),
  w2AmountWithheldCents: z.number().int(),
  w4TotalPAYGWCents: z.number().int(),

  // Calculated
  gstPayableCents: z.number().int(),
  totalPayableCents: z.number().int(),

  // Source mapping
  fieldMapping: BASFieldMappingSchema.nullable().optional(),

  // Auto-pay
  autoPayOnLodge: z.boolean(),

  // Lodgement tracking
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
