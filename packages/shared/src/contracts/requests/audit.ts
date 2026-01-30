import { z } from 'zod';

/**
 * Query parameters for listing audit logs
 */
export const ListAuditLogsQuerySchema = z.object({
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional().default(100),
  offset: z.coerce.number().int().min(0).optional().default(0),
});

export type ListAuditLogsQuery = z.infer<typeof ListAuditLogsQuerySchema>;
