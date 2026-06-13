// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Connector Integration Service
 *
 * Manages connector integrations lifecycle:
 * - Creating integrations
 * - OAuth token storage
 * - Sync operations
 * - Account mappings
 */

import type { PrismaClient, IntegrationStatus } from '@prisma/client';
import { encryptSecret, decryptSecret, validateEncryptionKey } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';

export interface CreateIntegrationInput {
  connectorType: string;
  displayName: string;
  credentialId?: string;
  externalUserId?: string;
  externalTenantId?: string;
  settings?: Record<string, unknown>;
}

export interface UpdateTokensInput {
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt?: Date;
}

export interface SyncResultInput {
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  syncType?: 'MANUAL' | 'SCHEDULED' | 'WEBHOOK';
  fetchedCount: number;
  importedCount: number;
  skippedCount: number;
  failedCount: number;
  errors?: string[];
  startedAt: Date;
  durationMs: number;
}

export interface AccountMappingInput {
  internalAccountId: string;
  externalAccountId: string;
  externalAccountName?: string;
}

export class ConnectorIntegrationService {
  private readonly encryptionKey: string;

  constructor(private readonly prisma: PrismaClient) {
    const key = process.env.CONNECTOR_SECRET_KEY;
    if (!validateEncryptionKey(key)) {
      throw new Error('CONNECTOR_SECRET_KEY must be 64-character hex string (32 bytes)');
    }
    this.encryptionKey = key!;
  }

  /**
   * Create a new connector integration
   */
  async createIntegration(
    organisationId: string,
    actorUserId: string,
    input: CreateIntegrationInput,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const integration = await tx.connectorIntegration.create({
        data: {
          organisationId,
          connectorType: input.connectorType,
          displayName: input.displayName,
          credentialId: input.credentialId,
          externalUserId: input.externalUserId,
          externalTenantId: input.externalTenantId,
          settings: input.settings ? JSON.stringify(input.settings) : null,
          status: 'PENDING_AUTHORIZATION',
          isActive: true,
        },
      });

      // Emit audit event
      const auditService = new AuditLogService(tx as unknown as PrismaClient);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'ConnectorIntegration',
        entityId: integration.id,
        action: 'CREATE',
        actorUserId,
        metadata: {
          connectorType: input.connectorType,
          displayName: input.displayName,
        },
      });

      return integration;
    });
  }

  /**
   * Get integration by ID
   */
  async getIntegration(organisationId: string, integrationId: string) {
    return this.prisma.connectorIntegration.findFirst({
      where: {
        id: integrationId,
        organisationId,
      },
      include: {
        accountMappings: true,
      },
    });
  }

  /**
   * List integrations for organisation
   */
  async listIntegrations(
    organisationId: string,
    options?: {
      connectorType?: string;
      status?: IntegrationStatus;
      isActive?: boolean;
    },
  ) {
    return this.prisma.connectorIntegration.findMany({
      where: {
        organisationId,
        ...(options?.connectorType && { connectorType: options.connectorType }),
        ...(options?.status && { status: options.status }),
        ...(options?.isActive !== undefined && { isActive: options.isActive }),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        organisationId: true,
        connectorType: true,
        displayName: true,
        status: true,
        externalUserId: true,
        externalTenantId: true,
        lastSyncAt: true,
        lastSyncStatus: true,
        syncCount: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        // Exclude encryptedTokens
      },
    });
  }

  /**
   * Update integration status
   */
  async updateStatus(
    organisationId: string,
    integrationId: string,
    status: IntegrationStatus,
    actorUserId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const integration = await tx.connectorIntegration.update({
        where: { id: integrationId },
        data: { status },
      });

      // Emit audit event
      const auditService = new AuditLogService(tx as unknown as PrismaClient);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'ConnectorIntegration',
        entityId: integrationId,
        action: 'UPDATE',
        actorUserId,
        metadata: { status },
      });

      return integration;
    });
  }

  /**
   * Store OAuth tokens (encrypted)
   */
  async updateTokens(_organisationId: string, integrationId: string, tokens: UpdateTokensInput) {
    // organisationId available for future tenant isolation validation
    const tokensJson = JSON.stringify({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });

    const encryptedTokens = encryptSecret(tokensJson, this.encryptionKey);

    return this.prisma.connectorIntegration.update({
      where: { id: integrationId },
      data: {
        encryptedTokens,
        tokenExpiresAt: tokens.tokenExpiresAt,
        status: 'CONNECTED',
      },
    });
  }

  /**
   * Get decrypted tokens (internal use only)
   */
  async getDecryptedTokens(
    _organisationId: string,
    integrationId: string,
  ): Promise<{ accessToken: string; refreshToken?: string; tokenExpiresAt?: Date } | null> {
    const integration = await this.prisma.connectorIntegration.findFirst({
      where: { id: integrationId, organisationId: _organisationId },
    });

    if (!integration?.encryptedTokens) {
      return null;
    }

    const decrypted = decryptSecret(integration.encryptedTokens, this.encryptionKey);
    // tokenExpiresAt lives in its own column, not the encrypted blob — include it
    // so the rebuilt connector knows the real expiry (otherwise every sync treats
    // the token as expired and force-refreshes).
    return { ...JSON.parse(decrypted), tokenExpiresAt: integration.tokenExpiresAt ?? undefined };
  }

  /**
   * Update external IDs (e.g., after OAuth completion)
   */
  async updateExternalIds(
    _organisationId: string,
    integrationId: string,
    externalUserId?: string,
    externalTenantId?: string,
  ) {
    // organisationId available for future tenant isolation validation
    return this.prisma.connectorIntegration.update({
      where: { id: integrationId },
      data: {
        ...(externalUserId && { externalUserId }),
        ...(externalTenantId && { externalTenantId }),
      },
    });
  }

  /**
   * Record sync result
   */
  async recordSyncResult(organisationId: string, integrationId: string, result: SyncResultInput) {
    return this.prisma.$transaction(async (tx) => {
      // Create sync log
      const syncLog = await tx.connectorSyncLog.create({
        data: {
          integrationId,
          organisationId,
          syncType: result.syncType ?? 'MANUAL',
          status: result.status,
          fetchedCount: result.fetchedCount,
          importedCount: result.importedCount,
          skippedCount: result.skippedCount,
          failedCount: result.failedCount,
          errors: result.errors ? JSON.stringify(result.errors) : null,
          startedAt: result.startedAt,
          completedAt: new Date(),
          durationMs: result.durationMs,
        },
      });

      // Update integration stats
      await tx.connectorIntegration.update({
        where: { id: integrationId },
        data: {
          lastSyncAt: new Date(),
          lastSyncStatus: result.status,
          lastSyncError: result.errors?.length ? result.errors[0] : null,
          syncCount: { increment: 1 },
        },
      });

      return syncLog;
    });
  }

  /**
   * Get sync history for integration
   */
  async getSyncHistory(organisationId: string, integrationId: string, limit = 20) {
    return this.prisma.connectorSyncLog.findMany({
      where: { integrationId, organisationId },
      orderBy: { startedAt: 'desc' },
      take: limit,
    });
  }

  /**
   * Add account mapping
   */
  async addAccountMapping(
    organisationId: string,
    integrationId: string,
    mapping: AccountMappingInput,
  ) {
    return this.prisma.connectorAccountMapping.create({
      data: {
        integrationId,
        organisationId,
        internalAccountId: mapping.internalAccountId,
        externalAccountId: mapping.externalAccountId,
        externalAccountName: mapping.externalAccountName,
        isActive: true,
      },
    });
  }

  /**
   * Get account mappings for integration
   */
  async getAccountMappings(organisationId: string, integrationId: string) {
    return this.prisma.connectorAccountMapping.findMany({
      where: { integrationId, organisationId, isActive: true },
      include: {
        account: {
          select: { id: true, code: true, name: true, accountType: true },
        },
      },
    });
  }

  /**
   * Update account mapping
   */
  async updateAccountMapping(
    _organisationId: string,
    mappingId: string,
    internalAccountId: string,
  ) {
    // organisationId available for future tenant isolation validation
    return this.prisma.connectorAccountMapping.update({
      where: { id: mappingId },
      data: { internalAccountId },
    });
  }

  /**
   * Delete account mapping
   */
  async deleteAccountMapping(organisationId: string, mappingId: string, integrationId?: string) {
    const mapping = await this.prisma.connectorAccountMapping.findFirst({
      where: { id: mappingId, organisationId, ...(integrationId ? { integrationId } : {}) },
    });
    if (!mapping) {
      throw new Error('Account mapping not found');
    }
    return this.prisma.connectorAccountMapping.update({
      where: { id: mappingId },
      data: { isActive: false },
    });
  }

  /**
   * Update integration display name and/or active status
   */
  async updateIntegration(
    organisationId: string,
    integrationId: string,
    actorUserId: string,
    data: { displayName?: string; isActive?: boolean },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.connectorIntegration.findFirst({
        where: { id: integrationId, organisationId },
      });

      if (!existing) {
        return null;
      }

      const integration = await tx.connectorIntegration.update({
        where: { id: integrationId },
        data: {
          ...(data.displayName !== undefined && { displayName: data.displayName }),
          ...(data.isActive !== undefined && { isActive: data.isActive }),
        },
      });

      // Emit audit event
      const auditService = new AuditLogService(tx as unknown as PrismaClient);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'ConnectorIntegration',
        entityId: integrationId,
        action: 'UPDATE',
        actorUserId,
        metadata: data,
      });

      return integration;
    });
  }

  /**
   * Disconnect integration (soft delete)
   */
  async disconnectIntegration(organisationId: string, integrationId: string, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const integration = await tx.connectorIntegration.update({
        where: { id: integrationId },
        data: {
          status: 'DISCONNECTED',
          isActive: false,
          encryptedTokens: null, // Clear tokens
        },
      });

      // Emit audit event
      const auditService = new AuditLogService(tx as unknown as PrismaClient);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'ConnectorIntegration',
        entityId: integrationId,
        action: 'DELETE',
        actorUserId,
        metadata: { connectorType: integration.connectorType },
      });

      return integration;
    });
  }
}
