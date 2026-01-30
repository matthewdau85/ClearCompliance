import type { PrismaClient } from '@prisma/client';
import { canonicalJson, sha256 } from '@clearcompliance/shared';

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'ACCESS';

export interface AuditEventPayload {
  organisationId: string;
  entityType: string;
  entityId: string;
  action: AuditAction;
  actorUserId?: string | null;
  changes?: Record<string, { old: unknown; new: unknown }> | null;
  metadata?: Record<string, unknown> | null;
}

export class AuditLogService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Emit audit event with hash chaining
   *
   * Computes currentHash = sha256(canonical(event + previousHash))
   */
  async emitAuditEvent(payload: AuditEventPayload): Promise<void> {
    // Get previous event hash for chaining
    const previousEvent = await this.prisma.auditLog.findFirst({
      where: { organisationId: payload.organisationId },
      orderBy: { createdAt: 'desc' },
      select: { currentHash: true },
    });

    const previousHash = previousEvent?.currentHash ?? null;

    // Compute current event hash
    const eventFields = {
      organisationId: payload.organisationId,
      entityType: payload.entityType,
      entityId: payload.entityId,
      action: payload.action,
      actorUserId: payload.actorUserId ?? null,
      changes: payload.changes ?? null,
      metadata: payload.metadata ?? null,
      previousHash,
    };

    const currentHash = sha256(canonicalJson(eventFields));

    // Store audit log
    await this.prisma.auditLog.create({
      data: {
        organisationId: payload.organisationId,
        entityType: payload.entityType,
        entityId: payload.entityId,
        action: payload.action,
        actorUserId: payload.actorUserId ?? null,
        previousHash,
        currentHash,
        changes: payload.changes ? JSON.stringify(payload.changes) : null,
        metadata: payload.metadata ? JSON.stringify(payload.metadata) : null,
      },
    });
  }
}
