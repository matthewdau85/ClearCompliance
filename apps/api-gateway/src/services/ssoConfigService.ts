// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * SSO Configuration Service
 *
 * Manages SSO/SAML/OIDC configuration per organisation.
 * Stores config in Organisation JSON fields (no schema migration needed).
 *
 * Supported providers: XERO (existing), SAML, OIDC (Azure AD, Google, Okta).
 */

import type { PrismaClient } from '@prisma/client';
import { createLogger } from '../utils/logger.js';

export type SsoProvider = 'XERO' | 'SAML' | 'OIDC';

export interface SsoConfiguration {
  provider: SsoProvider;
  enabled: boolean;

  // SAML settings
  samlMetadataUrl?: string;
  samlEntityId?: string;
  idpEntityId?: string;
  samlSignRequest?: boolean;

  // Generic OIDC settings (Azure AD, Google Workspace, Okta, etc.)
  oidcClientId?: string;
  oidcTokenUrl?: string;
  oidcAuthUrl?: string;
  oidcJwksUrl?: string;
  oidcScopes?: string[];

  // Common settings
  ssoOnlyMode: boolean;
  jitProvisioning: boolean;
  jitDefaultRole: string;
  attributeMapping?: Record<string, string>;
  groupRoleMapping?: Record<string, string>;

  updatedAt?: string;
}

const DEFAULT_CONFIG: SsoConfiguration = {
  provider: 'OIDC',
  enabled: false,
  ssoOnlyMode: false,
  jitProvisioning: false,
  jitDefaultRole: 'MEMBER',
};

export class SsoConfigService {
  private logger = createLogger('sso-config');

  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Get SSO configuration for an organisation.
   * Returns null if no SSO is configured.
   */
  async getConfig(organisationId: string): Promise<SsoConfiguration | null> {
    const org = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: { ssoConfig: true },
    });

    if (!org?.ssoConfig) return null;

    try {
      const config = typeof org.ssoConfig === 'string' ? JSON.parse(org.ssoConfig) : org.ssoConfig;
      return { ...DEFAULT_CONFIG, ...config } as SsoConfiguration;
    } catch {
      return null;
    }
  }

  /**
   * Update SSO configuration for an organisation.
   * Only OWNER role should call this (enforced at route level).
   */
  async updateConfig(
    organisationId: string,
    config: Partial<SsoConfiguration>,
  ): Promise<SsoConfiguration> {
    const existing = (await this.getConfig(organisationId)) ?? { ...DEFAULT_CONFIG };
    const merged: SsoConfiguration = {
      ...existing,
      ...config,
      updatedAt: new Date().toISOString(),
    };

    // Validate required fields for enabled config
    if (merged.enabled) {
      if (merged.provider === 'SAML' && !merged.samlMetadataUrl) {
        throw new Error('SAML metadata URL is required when SSO is enabled');
      }
      if (merged.provider === 'OIDC' && (!merged.oidcClientId || !merged.oidcAuthUrl)) {
        throw new Error('OIDC client ID and authorization URL are required when SSO is enabled');
      }
    }

    await this.prisma.organisation.update({
      where: { id: organisationId },
      data: { ssoConfig: merged as unknown as import('@prisma/client').Prisma.InputJsonValue },
    });

    this.logger.info(
      { organisationId, provider: merged.provider, enabled: merged.enabled },
      'SSO configuration updated',
    );

    return merged;
  }

  /**
   * Delete SSO configuration for an organisation.
   */
  async deleteConfig(organisationId: string): Promise<void> {
    await this.prisma.organisation.update({
      where: { id: organisationId },
      data: { ssoConfig: null as unknown as import('@prisma/client').Prisma.InputJsonValue },
    });

    this.logger.info({ organisationId }, 'SSO configuration removed');
  }

  /**
   * Generate SP metadata for SAML (XML format).
   * Returns the metadata XML that should be provided to the IdP.
   */
  generateSpMetadata(baseUrl: string, organisationId: string): string {
    const entityId = `${baseUrl}/v1/auth/sso/metadata/${organisationId}`;
    const acsUrl = `${baseUrl}/v1/auth/sso/callback`;

    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata"',
      `  entityID="${entityId}">`,
      '  <md:SPSSODescriptor',
      '    AuthnRequestsSigned="true"',
      '    WantAssertionsSigned="true"',
      '    protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">',
      '    <md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>',
      `    <md:AssertionConsumerService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"`,
      `      Location="${acsUrl}" index="0" isDefault="true"/>`,
      '  </md:SPSSODescriptor>',
      '</md:EntityDescriptor>',
    ].join('\n');
  }

  /**
   * Test SSO configuration by attempting to reach the IdP metadata endpoint.
   */
  async testConnection(organisationId: string): Promise<{
    success: boolean;
    message: string;
    latencyMs?: number;
  }> {
    const config = await this.getConfig(organisationId);
    if (!config?.enabled) {
      return { success: false, message: 'SSO is not enabled' };
    }

    const start = Date.now();

    try {
      if (config.provider === 'SAML' && config.samlMetadataUrl) {
        const response = await fetch(config.samlMetadataUrl, {
          signal: AbortSignal.timeout(10000),
        });
        const latencyMs = Date.now() - start;
        if (response.ok) {
          const text = await response.text();
          if (text.includes('EntityDescriptor')) {
            return { success: true, message: 'SAML IdP metadata is accessible', latencyMs };
          }
          return { success: false, message: 'Response is not valid SAML metadata', latencyMs };
        }
        return { success: false, message: `IdP returned HTTP ${response.status}`, latencyMs };
      }

      if (config.provider === 'OIDC' && config.oidcJwksUrl) {
        const response = await fetch(config.oidcJwksUrl, {
          signal: AbortSignal.timeout(10000),
        });
        const latencyMs = Date.now() - start;
        if (response.ok) {
          return { success: true, message: 'OIDC JWKS endpoint is accessible', latencyMs };
        }
        return {
          success: false,
          message: `JWKS endpoint returned HTTP ${response.status}`,
          latencyMs,
        };
      }

      return { success: false, message: 'No testable endpoint configured' };
    } catch (err) {
      const latencyMs = Date.now() - start;
      return { success: false, message: (err as Error).message, latencyMs };
    }
  }
}
