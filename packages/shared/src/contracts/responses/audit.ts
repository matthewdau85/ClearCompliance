// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { z } from 'zod';
import { CuidZod, IsoUtcZod } from '../validators/common.js';

/**
 * Single audit log entry
 */
export const AuditLogSchema = z.object({
  id: CuidZod,
  organisationId: CuidZod,
  entityType: z.string(),
  entityId: z.string(),
  action: z.enum(['CREATE', 'UPDATE', 'DELETE', 'ACCESS']),
  actorUserId: z.string().nullable(),
  requestId: z.string().nullable(),
  previousHash: z.string().nullable(),
  currentHash: z.string(),
  changes: z.string().nullable(), // JSON string
  metadata: z.union([z.string(), z.record(z.string(), z.unknown())]).nullable(), // JSONB (object) or legacy string
  createdAt: IsoUtcZod,
});

export type AuditLog = z.infer<typeof AuditLogSchema>;

/**
 * List audit logs response
 */
export const AuditLogListResponseSchema = z.object({
  auditLogs: z.array(AuditLogSchema),
});

export type AuditLogListResponse = z.infer<typeof AuditLogListResponseSchema>;

/**
 * Single audit log response
 */
export const AuditLogResponseSchema = z.object({
  auditLog: AuditLogSchema,
});

export type AuditLogResponse = z.infer<typeof AuditLogResponseSchema>;

/**
 * Chain verification result
 */
export const ChainVerificationResponseSchema = z.object({
  valid: z.boolean(),
  totalEvents: z.number().int(),
  verifiedEvents: z.number().int(),
  brokenAt: z
    .object({
      eventId: z.string(),
      expectedHash: z.string(),
      actualHash: z.string(),
    })
    .optional(),
});

export type ChainVerificationResponse = z.infer<typeof ChainVerificationResponseSchema>;
