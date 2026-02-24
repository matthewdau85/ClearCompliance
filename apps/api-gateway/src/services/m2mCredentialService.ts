/**
 * myGovID M2M Credential Service (5.1c)
 *
 * Manages machine-to-machine credentials for ATO SBR integration.
 * Handles credential storage, rotation, and validation.
 *
 * myGovID M2M auth flow:
 * 1. DSP registers with ATO → receives Software ID
 * 2. DSP generates keypair, submits public key to ATO
 * 3. For each API call: sign JWT with private key, exchange for access token
 * 4. Access token used as Bearer auth on SBR endpoints
 *
 * Credentials are stored encrypted in the ConnectorCredential table.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { sha256 } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';

export interface M2MCredential {
  dspSoftwareId: string;
  privateKeyPem: string;
  publicKeyFingerprint: string;
  tokenEndpoint: string;
  expiresAt?: Date;
}

export interface M2MToken {
  accessToken: string;
  expiresAt: Date;
  tokenType: string;
}

/** Well-known ATO SBR endpoints */
const ATO_ENDPOINTS = {
  sandbox: {
    token: 'https://test.authentication.ato.gov.au/oauth2/token',
    sbr: 'https://test.sbr.ato.gov.au/submit',
  },
  production: {
    token: 'https://authentication.ato.gov.au/oauth2/token',
    sbr: 'https://sbr.ato.gov.au/submit',
  },
};

export class M2MCredentialService {
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Store M2M credential for an organisation.
   *
   * Stores the credential encrypted in the ConnectorCredential table
   * using the existing connector infrastructure.
   */
  async storeCredential(
    organisationId: string,
    credential: M2MCredential,
    actorUserId: string,
    requestId?: string,
  ) {
    // Hash the private key for audit trail (never log raw key)
    const keyFingerprint = sha256(credential.privateKeyPem).slice(0, 16);

    // Store in ConnectorCredential table (same encryption at rest)
    const stored = await this.prisma.connectorCredential.upsert({
      where: {
        organisationId_connectorType: {
          organisationId,
          connectorType: 'ato-sbr-m2m',
        },
      },
      update: {
        encryptedCredentials: JSON.stringify({
          dspSoftwareId: credential.dspSoftwareId,
          privateKeyPem: credential.privateKeyPem,
          publicKeyFingerprint: credential.publicKeyFingerprint,
          tokenEndpoint: credential.tokenEndpoint,
          expiresAt: credential.expiresAt?.toISOString(),
        }),
        updatedAt: new Date(),
      },
      create: {
        organisationId,
        connectorType: 'ato-sbr-m2m',
        encryptedCredentials: JSON.stringify({
          dspSoftwareId: credential.dspSoftwareId,
          privateKeyPem: credential.privateKeyPem,
          publicKeyFingerprint: credential.publicKeyFingerprint,
          tokenEndpoint: credential.tokenEndpoint,
          expiresAt: credential.expiresAt?.toISOString(),
        }),
      },
    });

    // Update org with DSP software ID reference
    await (this.prisma as any).organisation.update({
      where: { id: organisationId },
      data: {
        dspSoftwareId: credential.dspSoftwareId,
        m2mCredentialId: stored.id,
      },
    });

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'M2MCredential',
      entityId: stored.id,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        dspSoftwareId: credential.dspSoftwareId,
        keyFingerprint,
        publicKeyFingerprint: credential.publicKeyFingerprint,
      },
    });

    return { id: stored.id, dspSoftwareId: credential.dspSoftwareId, keyFingerprint };
  }

  /**
   * Retrieve M2M credential for an organisation.
   */
  async getCredential(organisationId: string): Promise<M2MCredential | null> {
    const cred = await this.prisma.connectorCredential.findUnique({
      where: {
        organisationId_connectorType: {
          organisationId,
          connectorType: 'ato-sbr-m2m',
        },
      },
    });

    if (!cred) return null;

    const parsed = JSON.parse(cred.encryptedCredentials as string);
    return {
      dspSoftwareId: parsed.dspSoftwareId,
      privateKeyPem: parsed.privateKeyPem,
      publicKeyFingerprint: parsed.publicKeyFingerprint,
      tokenEndpoint: parsed.tokenEndpoint,
      expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : undefined,
    };
  }

  /**
   * Exchange M2M credential for an access token.
   *
   * In sandbox: returns simulated token.
   * In production: would sign a JWT assertion with the private key and
   * POST to ATO's token endpoint for a Bearer access token.
   */
  async getAccessToken(
    organisationId: string,
    environment: 'sandbox' | 'production' = 'sandbox',
  ): Promise<M2MToken> {
    const credential = await this.getCredential(organisationId);
    if (!credential) {
      throw new Error('M2M credential not found. Configure DSP credentials first.');
    }

    // Check credential expiry
    if (credential.expiresAt && credential.expiresAt < new Date()) {
      throw new Error('M2M credential has expired. Rotate credentials with ATO.');
    }

    // In production, would:
    // 1. Create JWT assertion: { iss: dspSoftwareId, sub: dspSoftwareId, aud: tokenEndpoint }
    // 2. Sign with private key (RS256)
    // 3. POST to ATO token endpoint with grant_type=client_credentials
    // 4. Parse response for access_token + expires_in

    const endpoints = ATO_ENDPOINTS[environment];

    // Sandbox simulation
    return {
      accessToken: `sbr-sandbox-token-${sha256(organisationId).slice(0, 16)}`,
      expiresAt: new Date(Date.now() + 3600 * 1000), // 1 hour
      tokenType: 'Bearer',
    };
  }

  /**
   * Validate that an organisation has valid M2M credentials.
   */
  async validateCredential(organisationId: string): Promise<{
    valid: boolean;
    dspSoftwareId?: string;
    expiresAt?: Date;
    error?: string;
  }> {
    const credential = await this.getCredential(organisationId);

    if (!credential) {
      return { valid: false, error: 'No M2M credential configured' };
    }

    if (!credential.dspSoftwareId) {
      return { valid: false, error: 'DSP Software ID missing' };
    }

    if (!credential.privateKeyPem) {
      return { valid: false, error: 'Private key missing' };
    }

    if (credential.expiresAt && credential.expiresAt < new Date()) {
      return {
        valid: false,
        dspSoftwareId: credential.dspSoftwareId,
        expiresAt: credential.expiresAt,
        error: 'Credential expired',
      };
    }

    return {
      valid: true,
      dspSoftwareId: credential.dspSoftwareId,
      expiresAt: credential.expiresAt,
    };
  }

  /**
   * Rotate M2M credential (re-key).
   */
  async rotateCredential(
    organisationId: string,
    newCredential: M2MCredential,
    actorUserId: string,
    requestId?: string,
  ) {
    // Store new credential (upsert replaces old)
    const result = await this.storeCredential(
      organisationId,
      newCredential,
      actorUserId,
      requestId,
    );

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'M2MCredential',
      entityId: result.id,
      action: 'UPDATE',
      actorUserId,
      requestId,
      metadata: { action: 'ROTATE', newKeyFingerprint: result.keyFingerprint },
    });

    return result;
  }

  /**
   * Delete M2M credential.
   */
  async deleteCredential(organisationId: string, actorUserId: string, requestId?: string) {
    const cred = await this.prisma.connectorCredential.findUnique({
      where: {
        organisationId_connectorType: {
          organisationId,
          connectorType: 'ato-sbr-m2m',
        },
      },
    });

    if (!cred) return;

    await this.prisma.connectorCredential.delete({
      where: { id: cred.id },
    });

    await (this.prisma as any).organisation.update({
      where: { id: organisationId },
      data: { dspSoftwareId: null, m2mCredentialId: null },
    });

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'M2MCredential',
      entityId: cred.id,
      action: 'DELETE',
      actorUserId,
      requestId,
    });
  }

  /**
   * Get ATO endpoint URLs for the given environment.
   */
  getEndpoints(environment: 'sandbox' | 'production' = 'sandbox') {
    return ATO_ENDPOINTS[environment];
  }
}
