// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Agent Client Access Request Schemas
 *
 * Validation schemas for agent client management operations.
 */

import { z } from 'zod';
import { CuidZod } from '../validators/common.js';

export const GrantAgentAccessSchema = z.object({
  clientOrganisationId: CuidZod,
  accessLevel: z.enum(['FULL', 'READ_ONLY', 'LIMITED']).default('FULL'),
  expiresAt: z.string().datetime().optional(),
  notes: z.string().max(1000).optional(),
});
export type GrantAgentAccessRequest = z.infer<typeof GrantAgentAccessSchema>;

export const UpdateAgentAccessSchema = z.object({
  accessLevel: z.enum(['FULL', 'READ_ONLY', 'LIMITED']).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  notes: z.string().max(1000).optional(),
});
export type UpdateAgentAccessRequest = z.infer<typeof UpdateAgentAccessSchema>;

export const RevokeAgentAccessSchema = z.object({
  reason: z.string().max(500).optional(),
});
export type RevokeAgentAccessRequest = z.infer<typeof RevokeAgentAccessSchema>;
