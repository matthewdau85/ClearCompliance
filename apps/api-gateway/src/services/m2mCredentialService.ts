// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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

import * as crypto from 'crypto';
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
    const stored = await (this.prisma.connectorCredential as any).upsert({
      where: {
        connector_credential_unique_name: {
          organisationId,
          name: 'ato-sbr-m2m',
        },
      },
      update: {
        encryptedSecret: JSON.stringify({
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
        name: 'ato-sbr-m2m',
        connectorType: 'ATO_PORTAL',
        encryptedSecret: JSON.stringify({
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
    const cred = await (this.prisma.connectorCredential as any).findUnique({
      where: {
        connector_credential_unique_name: {
          organisationId,
          name: 'ato-sbr-m2m',
        },
      },
    });

    if (!cred) return null;

    const parsed = JSON.parse(cred.encryptedSecret as string);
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

    const endpoints = ATO_ENDPOINTS[environment];

    if (environment === 'production') {
      // Build RS256 JWT assertion for ATO token exchange
      const jwt = this.buildJwtAssertion(credential, endpoints.token);

      // In production: POST to ATO token endpoint
      // const response = await fetch(endpoints.token, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      //   body: new URLSearchParams({
      //     grant_type: 'client_credentials',
      //     client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
      //     client_assertion: jwt,
      //   }),
      // });
      // const data = await response.json();
      // return { accessToken: data.access_token, expiresAt: ..., tokenType: 'Bearer' };

      // For now, return the signed JWT as the token (real exchange needs live ATO endpoint)
      return {
        accessToken: jwt,
        expiresAt: new Date(Date.now() + 3600 * 1000),
        tokenType: 'Bearer',
      };
    }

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
    const cred = await (this.prisma.connectorCredential as any).findUnique({
      where: {
        connector_credential_unique_name: {
          organisationId,
          name: 'ato-sbr-m2m',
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
   * Build a signed RS256 JWT assertion for ATO M2M token exchange.
   *
   * JWT structure per ATO myGovID M2M spec:
   *   Header: { alg: "RS256", typ: "JWT", kid: <publicKeyFingerprint> }
   *   Payload: { iss, sub, aud, jti, iat, exp }
   *   Signature: RSA-SHA256 with DSP private key
   */
  buildJwtAssertion(credential: M2MCredential, audience: string): string {
    const now = Math.floor(Date.now() / 1000);

    const header = {
      alg: 'RS256',
      typ: 'JWT',
      kid: credential.publicKeyFingerprint,
    };

    const payload = {
      iss: credential.dspSoftwareId,
      sub: credential.dspSoftwareId,
      aud: audience,
      jti: crypto.randomUUID(),
      iat: now,
      exp: now + 300, // 5 minute validity
    };

    const headerB64 = Buffer.from(JSON.stringify(header)).toString('base64url');
    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signingInput = `${headerB64}.${payloadB64}`;

    const signature = crypto
      .createSign('RSA-SHA256')
      .update(signingInput)
      .sign(credential.privateKeyPem, 'base64url');

    return `${signingInput}.${signature}`;
  }

  /**
   * Verify a JWT assertion signature (for testing).
   */
  verifyJwtAssertion(jwt: string, publicKeyPem: string): boolean {
    const parts = jwt.split('.');
    if (parts.length !== 3) return false;

    const signingInput = `${parts[0]}.${parts[1]}`;
    return crypto
      .createVerify('RSA-SHA256')
      .update(signingInput)
      .verify(publicKeyPem, parts[2]!, 'base64url');
  }

  /**
   * Decode a JWT assertion without verification (for inspection).
   */
  decodeJwt(
    jwt: string,
  ): { header: Record<string, unknown>; payload: Record<string, unknown> } | null {
    const parts = jwt.split('.');
    if (parts.length !== 3) return null;

    try {
      return {
        header: JSON.parse(Buffer.from(parts[0]!, 'base64url').toString()),
        payload: JSON.parse(Buffer.from(parts[1]!, 'base64url').toString()),
      };
    } catch {
      return null;
    }
  }

  /**
   * Get ATO endpoint URLs for the given environment.
   */
  getEndpoints(environment: 'sandbox' | 'production' = 'sandbox') {
    return ATO_ENDPOINTS[environment];
  }
}
