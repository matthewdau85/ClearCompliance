// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { PrismaClient, Prisma } from '@prisma/client';
import { canonicalJson, sha256 } from '@clearcompliance/shared';

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'ACCESS';

export interface AuditEventPayload {
  organisationId: string;
  entityType: string;
  entityId: string;
  action: AuditAction;
  actorUserId?: string | null;
  requestId?: string | null;
  changes?: Record<string, { old: unknown; new: unknown }> | null;
  metadata?: Record<string, unknown> | null;
}

export interface AuditLogEntry {
  id: string;
  organisationId: string;
  entityType: string;
  entityId: string;
  action: string;
  actorUserId: string | null;
  requestId: string | null;
  previousHash: string | null;
  currentHash: string;
  changes: string | null;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
}

export interface ChainVerificationResult {
  valid: boolean;
  totalEvents: number;
  verifiedEvents: number;
  brokenAt?: {
    eventId: string;
    expectedHash: string;
    actualHash: string;
  };
}

export class AuditLogService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Emit audit event with hash chaining
   *
   * Computes currentHash = sha256(canonical(event + previousHash))
   */
  async emitAuditEvent(payload: AuditEventPayload): Promise<void> {
    // If already inside a transaction (tx client lacks $transaction), run directly
    const isInsideTransaction = typeof this.prisma.$transaction !== 'function';
    if (isInsideTransaction) {
      await this.emitAuditEventInTx(this.prisma as any, payload);
    } else {
      await this.prisma.$transaction(async (tx) => {
        await this.emitAuditEventInTx(tx, payload);
      });
    }
  }

  private async emitAuditEventInTx(tx: any, payload: AuditEventPayload): Promise<void> {
    // Acquire per-org advisory lock to serialize concurrent audit writes
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${payload.organisationId}))`;

    // Get previous event hash for chaining
    const previousEvent = await tx.auditLog.findFirst({
      where: { organisationId: payload.organisationId },
      orderBy: { createdAt: 'desc' },
      select: { currentHash: true },
    });

    const previousHash = previousEvent?.currentHash ?? null;

    // Compute current event hash (includes requestId for correlation)
    const eventFields = {
      organisationId: payload.organisationId,
      entityType: payload.entityType,
      entityId: payload.entityId,
      action: payload.action,
      actorUserId: payload.actorUserId ?? null,
      requestId: payload.requestId ?? null,
      changes: payload.changes ?? null,
      metadata: payload.metadata ?? null,
      previousHash,
    };

    const currentHash = sha256(canonicalJson(eventFields));

    // Store audit log
    await tx.auditLog.create({
      data: {
        organisationId: payload.organisationId,
        entityType: payload.entityType,
        entityId: payload.entityId,
        action: payload.action,
        actorUserId: payload.actorUserId ?? null,
        requestId: payload.requestId ?? null,
        previousHash,
        currentHash,
        changes: payload.changes ? JSON.stringify(payload.changes) : null,
        metadata: payload.metadata ?? null,
      },
    });
  }

  /**
   * List audit events for an organisation
   */
  async listAuditLogs(
    organisationId: string,
    options?: {
      entityType?: string;
      entityId?: string;
      limit?: number;
      offset?: number;
    },
  ): Promise<AuditLogEntry[]> {
    const where: Record<string, unknown> = { organisationId };

    if (options?.entityType) {
      where.entityType = options.entityType;
    }
    if (options?.entityId) {
      where.entityId = options.entityId;
    }

    return this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 100,
      skip: options?.offset ?? 0,
    });
  }

  /**
   * Verify the hash chain integrity for an organisation
   *
   * Walks through all audit events in chronological order and
   * recomputes hashes to detect tampering.
   */
  async verifyChain(organisationId: string): Promise<ChainVerificationResult> {
    // Fetch all events in chronological order
    const events = await this.prisma.auditLog.findMany({
      where: { organisationId },
      orderBy: { createdAt: 'asc' },
    });

    if (events.length === 0) {
      return { valid: true, totalEvents: 0, verifiedEvents: 0 };
    }

    let verifiedEvents = 0;
    let expectedPreviousHash: string | null = null;

    for (const event of events) {
      // Verify previousHash chain link
      if (event.previousHash !== expectedPreviousHash) {
        return {
          valid: false,
          totalEvents: events.length,
          verifiedEvents,
          brokenAt: {
            eventId: event.id,
            expectedHash: expectedPreviousHash ?? '(null - first event)',
            actualHash: event.previousHash ?? '(null)',
          },
        };
      }

      // Recompute hash to verify integrity
      const eventFields = {
        organisationId: event.organisationId,
        entityType: event.entityType,
        entityId: event.entityId,
        action: event.action,
        actorUserId: event.actorUserId,
        requestId: event.requestId,
        changes: event.changes ? JSON.parse(event.changes) : null,
        metadata: event.metadata ?? null,
        previousHash: event.previousHash,
      };

      const computedHash = sha256(canonicalJson(eventFields));

      if (computedHash !== event.currentHash) {
        return {
          valid: false,
          totalEvents: events.length,
          verifiedEvents,
          brokenAt: {
            eventId: event.id,
            expectedHash: computedHash,
            actualHash: event.currentHash,
          },
        };
      }

      verifiedEvents++;
      expectedPreviousHash = event.currentHash;
    }

    return {
      valid: true,
      totalEvents: events.length,
      verifiedEvents,
    };
  }

  /**
   * Get a single audit log by ID (for detailed inspection)
   */
  async getAuditLog(organisationId: string, auditLogId: string): Promise<AuditLogEntry | null> {
    return this.prisma.auditLog.findFirst({
      where: { id: auditLogId, organisationId },
    });
  }
}
