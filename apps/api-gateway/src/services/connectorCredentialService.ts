// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { PrismaClient } from '@prisma/client';
import { encryptSecret, decryptSecret, validateEncryptionKey } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';

export class ConnectorCredentialService {
  private readonly encryptionKey: string;

  constructor(private readonly prisma: PrismaClient) {
    const key = process.env.CONNECTOR_SECRET_KEY;
    if (!validateEncryptionKey(key)) {
      throw new Error(
        'CONNECTOR_SECRET_KEY must be 64-character hex string (32 bytes). ' +
          "Generate via: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"",
      );
    }
    this.encryptionKey = key!;
  }

  /**
   * Create encrypted connector credential
   */
  async createCredential(
    organisationId: string,
    actorUserId: string,
    name: string,
    connectorType: string,
    plaintextSecret: string,
    metadata?: Record<string, unknown> | null,
  ) {
    // Encrypt secret
    const encryptedSecret = encryptSecret(plaintextSecret, this.encryptionKey);

    return this.prisma.$transaction(async (tx) => {
      // Create credential
      const credential = await tx.connectorCredential.create({
        data: {
          organisationId,
          name,
          connectorType,
          encryptedSecret,
          keyVersion: 1,
          metadata: metadata ? JSON.stringify(metadata) : null,
          isActive: true,
        },
      });

      // Emit audit event
      const auditService = new AuditLogService(tx as any);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'ConnectorCredential',
        entityId: credential.id,
        action: 'CREATE',
        actorUserId,
        metadata: { name, connectorType },
      });

      return credential;
    });
  }

  /**
   * List all credentials for organisation (metadata only, no secrets)
   */
  async listCredentials(organisationId: string) {
    return this.prisma.connectorCredential.findMany({
      where: { organisationId, isActive: true },
      select: {
        id: true,
        organisationId: true,
        name: true,
        connectorType: true,
        keyVersion: true,
        lastRotatedAt: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        // encryptedSecret NOT selected (internal only)
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Delete (soft delete) credential
   */
  async deleteCredential(organisationId: string, credentialId: string, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const credential = await tx.connectorCredential.findFirst({
        where: { id: credentialId, organisationId },
      });

      if (!credential) {
        throw new Error('Connector credential not found');
      }

      // Soft delete (set isActive = false)
      const updated = await tx.connectorCredential.updateMany({
        where: { id: credentialId, organisationId },
        data: { isActive: false },
      });

      if (updated.count !== 1) {
        throw new Error('Connector credential not found');
      }

      // Emit audit event
      const auditService = new AuditLogService(tx as any);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'ConnectorCredential',
        entityId: credentialId,
        action: 'DELETE',
        actorUserId,
        metadata: { name: credential.name },
      });

      return tx.connectorCredential.findFirst({
        where: { id: credentialId, organisationId },
        select: {
          id: true,
          organisationId: true,
          name: true,
          connectorType: true,
          keyVersion: true,
          lastRotatedAt: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    });
  }

  /**
   * Decrypt credential secret (internal use only, not exposed via API)
   */
  async getDecryptedSecret(organisationId: string, credentialId: string): Promise<string> {
    const credential = await this.prisma.connectorCredential.findFirst({
      where: { id: credentialId, organisationId },
    });

    if (!credential) {
      throw new Error('Connector credential not found');
    }

    if (!credential.isActive) {
      throw new Error('Connector credential is inactive');
    }

    return decryptSecret(credential.encryptedSecret, this.encryptionKey);
  }
}
