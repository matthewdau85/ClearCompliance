/**
 * BAS Request Schemas
 *
 * Request validation for BAS preparation and lodgement endpoints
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
