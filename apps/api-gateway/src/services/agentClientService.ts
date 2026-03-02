// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Agent Client Access Service
 *
 * Manages agent-to-client organisation relationships:
 * grant, revoke, update access levels, and list clients.
 *
 * AgentClientAccess is NOT tenant-scoped (has agentOrganisationId + clientOrganisationId,
 * not organisationId), so all methods filter by agentOrganisationId manually.
 */

import type { PrismaClient } from '@prisma/client';
import { AuditLogService } from './auditLogService.js';

export interface AgentClientRecord {
  id: string;
  agentOrganisationId: string;
  clientOrganisationId: string;
  accessLevel: string;
  grantedAt: Date;
  grantedByUserId: string | null;
  revokedAt: Date | null;
  revokedByUserId: string | null;
  expiresAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  clientOrganisation: {
    id: string;
    name: string;
    organisationType: string;
    abn: string | null;
    acn: string | null;
  };
  isExpired: boolean;
}

export class AgentClientService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * List all client organisations for an agent
   */
  async listClients(agentOrgId: string, includeRevoked = false): Promise<AgentClientRecord[]> {
    const where: Record<string, unknown> = { agentOrganisationId: agentOrgId };
    if (!includeRevoked) {
      where.revokedAt = null;
    }

    const records = await this.prisma.agentClientAccess.findMany({
      where,
      include: {
        clientOrganisation: {
          select: {
            id: true,
            name: true,
            organisationType: true,
            abn: true,
            acn: true,
          },
        },
      },
      orderBy: { grantedAt: 'desc' },
    });

    const now = new Date();
    return records.map((r) => ({
      ...r,
      isExpired: r.expiresAt ? r.expiresAt < now : false,
    }));
  }

  /**
   * Get a single client access record
   */
  async getClientAccess(
    agentOrgId: string,
    clientOrgId: string,
  ): Promise<AgentClientRecord | null> {
    const record = await this.prisma.agentClientAccess.findUnique({
      where: {
        agent_client_unique: {
          agentOrganisationId: agentOrgId,
          clientOrganisationId: clientOrgId,
        },
      },
      include: {
        clientOrganisation: {
          select: {
            id: true,
            name: true,
            organisationType: true,
            abn: true,
            acn: true,
          },
        },
      },
    });

    if (!record) return null;

    const now = new Date();
    return {
      ...record,
      isExpired: record.expiresAt ? record.expiresAt < now : false,
    };
  }

  /**
   * Grant agent access to a client organisation
   */
  async grantAccess(
    agentOrgId: string,
    data: {
      clientOrganisationId: string;
      accessLevel?: string;
      expiresAt?: string;
      notes?: string;
    },
    actorUserId: string,
    requestId?: string,
  ): Promise<AgentClientRecord> {
    // Verify agent org exists and is an agent type
    const agentOrg = await this.prisma.organisation.findUnique({
      where: { id: agentOrgId },
      select: { id: true, organisationType: true },
    });

    if (!agentOrg) {
      throw new AgentClientError(404, 'Agent organisation not found');
    }

    // Verify client org exists
    const clientOrg = await this.prisma.organisation.findUnique({
      where: { id: data.clientOrganisationId },
      select: { id: true, name: true, organisationType: true, abn: true, acn: true },
    });

    if (!clientOrg) {
      throw new AgentClientError(404, 'Client organisation not found');
    }

    if (agentOrgId === data.clientOrganisationId) {
      throw new AgentClientError(400, 'Cannot grant access to own organisation');
    }

    // Check for existing active access
    const existing = await this.prisma.agentClientAccess.findUnique({
      where: {
        agent_client_unique: {
          agentOrganisationId: agentOrgId,
          clientOrganisationId: data.clientOrganisationId,
        },
      },
    });

    if (existing && !existing.revokedAt) {
      throw new AgentClientError(409, 'Active access already exists for this client');
    }

    // If previously revoked, update the record to re-grant
    let record;
    if (existing) {
      record = await this.prisma.agentClientAccess.update({
        where: { id: existing.id },
        data: {
          accessLevel: data.accessLevel ?? 'FULL',
          grantedAt: new Date(),
          grantedByUserId: actorUserId,
          revokedAt: null,
          revokedByUserId: null,
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
          notes: data.notes ?? null,
        },
        include: {
          clientOrganisation: {
            select: {
              id: true,
              name: true,
              organisationType: true,
              abn: true,
              acn: true,
            },
          },
        },
      });
    } else {
      record = await this.prisma.agentClientAccess.create({
        data: {
          agentOrganisationId: agentOrgId,
          clientOrganisationId: data.clientOrganisationId,
          accessLevel: data.accessLevel ?? 'FULL',
          grantedByUserId: actorUserId,
          expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
          notes: data.notes ?? null,
        },
        include: {
          clientOrganisation: {
            select: {
              id: true,
              name: true,
              organisationType: true,
              abn: true,
              acn: true,
            },
          },
        },
      });
    }

    // Audit in agent org context
    try {
      const auditService = new AuditLogService(this.prisma);
      await auditService.emitAuditEvent({
        organisationId: agentOrgId,
        entityType: 'AgentClientAccess',
        entityId: record.id,
        action: 'CREATE',
        actorUserId,
        requestId: requestId ?? null,
        metadata: {
          clientOrganisationId: data.clientOrganisationId,
          accessLevel: record.accessLevel,
          expiresAt: record.expiresAt?.toISOString() ?? null,
        },
      });
    } catch {
      // Audit failure should not block the operation
    }

    return {
      ...record,
      isExpired: record.expiresAt ? record.expiresAt < new Date() : false,
    };
  }

  /**
   * Update access level, expiry, or notes for an existing agent-client relationship
   */
  async updateAccess(
    agentOrgId: string,
    clientOrgId: string,
    data: {
      accessLevel?: string;
      expiresAt?: string | null;
      notes?: string;
    },
    actorUserId: string,
    requestId?: string,
  ): Promise<AgentClientRecord> {
    const existing = await this.prisma.agentClientAccess.findUnique({
      where: {
        agent_client_unique: {
          agentOrganisationId: agentOrgId,
          clientOrganisationId: clientOrgId,
        },
      },
    });

    if (!existing) {
      throw new AgentClientError(404, 'Agent client access not found');
    }

    if (existing.revokedAt) {
      throw new AgentClientError(400, 'Cannot update revoked access — re-grant instead');
    }

    const updateData: Record<string, unknown> = {};
    const changes: Record<string, { old: unknown; new: unknown }> = {};

    if (data.accessLevel !== undefined && data.accessLevel !== existing.accessLevel) {
      changes.accessLevel = { old: existing.accessLevel, new: data.accessLevel };
      updateData.accessLevel = data.accessLevel;
    }

    if (data.expiresAt !== undefined) {
      const newExpiry = data.expiresAt === null ? null : new Date(data.expiresAt);
      changes.expiresAt = {
        old: existing.expiresAt?.toISOString() ?? null,
        new: newExpiry?.toISOString() ?? null,
      };
      updateData.expiresAt = newExpiry;
    }

    if (data.notes !== undefined && data.notes !== existing.notes) {
      changes.notes = { old: existing.notes, new: data.notes };
      updateData.notes = data.notes;
    }

    if (Object.keys(updateData).length === 0) {
      // Nothing to update — return existing
      const full = await this.getClientAccess(agentOrgId, clientOrgId);
      return full!;
    }

    const record = await this.prisma.agentClientAccess.update({
      where: { id: existing.id },
      data: updateData,
      include: {
        clientOrganisation: {
          select: {
            id: true,
            name: true,
            organisationType: true,
            abn: true,
            acn: true,
          },
        },
      },
    });

    // Audit the update
    try {
      const auditService = new AuditLogService(this.prisma);
      await auditService.emitAuditEvent({
        organisationId: agentOrgId,
        entityType: 'AgentClientAccess',
        entityId: record.id,
        action: 'UPDATE',
        actorUserId,
        requestId: requestId ?? null,
        changes,
      });
    } catch {
      // Audit failure should not block the operation
    }

    return {
      ...record,
      isExpired: record.expiresAt ? record.expiresAt < new Date() : false,
    };
  }

  /**
   * Revoke agent access to a client organisation
   */
  async revokeAccess(
    agentOrgId: string,
    clientOrgId: string,
    actorUserId: string,
    reason?: string,
    requestId?: string,
  ): Promise<void> {
    const existing = await this.prisma.agentClientAccess.findUnique({
      where: {
        agent_client_unique: {
          agentOrganisationId: agentOrgId,
          clientOrganisationId: clientOrgId,
        },
      },
    });

    if (!existing) {
      throw new AgentClientError(404, 'Agent client access not found');
    }

    if (existing.revokedAt) {
      throw new AgentClientError(400, 'Access already revoked');
    }

    await this.prisma.agentClientAccess.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date(),
        revokedByUserId: actorUserId,
        notes: reason
          ? `${existing.notes ? existing.notes + '\n' : ''}Revoked: ${reason}`
          : existing.notes,
      },
    });

    // Audit in both agent and client org contexts
    try {
      const auditService = new AuditLogService(this.prisma);
      await auditService.emitAuditEvent({
        organisationId: agentOrgId,
        entityType: 'AgentClientAccess',
        entityId: existing.id,
        action: 'DELETE',
        actorUserId,
        requestId: requestId ?? null,
        metadata: {
          clientOrganisationId: clientOrgId,
          reason: reason ?? null,
        },
      });

      // Also audit in client org's log
      await auditService.emitAuditEvent({
        organisationId: clientOrgId,
        entityType: 'AgentClientAccess',
        entityId: existing.id,
        action: 'DELETE',
        actorUserId,
        requestId: requestId ?? null,
        metadata: {
          agentOrganisationId: agentOrgId,
          reason: reason ?? null,
          revokedByAgent: true,
        },
      });
    } catch {
      // Audit failure should not block the operation
    }
  }
}

export class AgentClientError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'AgentClientError';
  }
}
