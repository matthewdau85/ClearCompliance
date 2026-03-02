// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi } from 'vitest';
import { SsoConfigService } from './ssoConfigService.js';
import type { PrismaClient } from '@prisma/client';

function createMockPrisma(ssoConfig: any = null) {
  return {
    organisation: {
      findUnique: vi.fn().mockResolvedValue({ ssoConfig }),
      update: vi.fn().mockResolvedValue({}),
    },
  } as unknown as PrismaClient;
}

describe('SsoConfigService', () => {
  describe('getConfig', () => {
    it('should return null when no SSO configured', async () => {
      const prisma = createMockPrisma(null);
      const service = new SsoConfigService(prisma);

      const config = await service.getConfig('org_001');
      expect(config).toBeNull();
    });

    it('should return parsed config with defaults merged', async () => {
      const prisma = createMockPrisma({
        provider: 'SAML',
        enabled: true,
        samlMetadataUrl: 'https://idp.example.com/metadata',
      });
      const service = new SsoConfigService(prisma);

      const config = await service.getConfig('org_001');
      expect(config).not.toBeNull();
      expect(config!.provider).toBe('SAML');
      expect(config!.enabled).toBe(true);
      expect(config!.ssoOnlyMode).toBe(false); // Default
      expect(config!.jitProvisioning).toBe(false); // Default
      expect(config!.jitDefaultRole).toBe('MEMBER'); // Default
    });

    it('should handle string-encoded JSON', async () => {
      const prisma = createMockPrisma(JSON.stringify({ provider: 'OIDC', enabled: false }));
      const service = new SsoConfigService(prisma);

      const config = await service.getConfig('org_001');
      expect(config!.provider).toBe('OIDC');
    });

    it('should return null for invalid JSON', async () => {
      const prisma = createMockPrisma('not valid json{{{');
      const service = new SsoConfigService(prisma);

      const config = await service.getConfig('org_001');
      expect(config).toBeNull();
    });
  });

  describe('updateConfig', () => {
    it('should merge config with existing and save', async () => {
      const prisma = createMockPrisma({
        provider: 'OIDC',
        enabled: false,
        ssoOnlyMode: false,
        jitProvisioning: false,
        jitDefaultRole: 'MEMBER',
      });
      const service = new SsoConfigService(prisma);

      const result = await service.updateConfig('org_001', {
        enabled: true,
        oidcClientId: 'client-123',
        oidcAuthUrl: 'https://auth.example.com',
      });

      expect(result.enabled).toBe(true);
      expect(result.oidcClientId).toBe('client-123');
      expect(result.updatedAt).toBeDefined();
      expect((prisma as any).organisation.update).toHaveBeenCalled();
    });

    it('should throw when enabling SAML without metadata URL', async () => {
      const prisma = createMockPrisma(null);
      const service = new SsoConfigService(prisma);

      await expect(
        service.updateConfig('org_001', { provider: 'SAML', enabled: true }),
      ).rejects.toThrow('SAML metadata URL is required');
    });

    it('should throw when enabling OIDC without client ID', async () => {
      const prisma = createMockPrisma(null);
      const service = new SsoConfigService(prisma);

      await expect(
        service.updateConfig('org_001', { provider: 'OIDC', enabled: true }),
      ).rejects.toThrow('OIDC client ID and authorization URL are required');
    });

    it('should allow disabling SSO without required fields', async () => {
      const prisma = createMockPrisma({
        provider: 'OIDC',
        enabled: true,
        oidcClientId: 'client-123',
        oidcAuthUrl: 'https://auth.example.com',
        ssoOnlyMode: false,
        jitProvisioning: false,
        jitDefaultRole: 'MEMBER',
      });
      const service = new SsoConfigService(prisma);

      const result = await service.updateConfig('org_001', { enabled: false });
      expect(result.enabled).toBe(false);
    });
  });

  describe('deleteConfig', () => {
    it('should set ssoConfig to null', async () => {
      const prisma = createMockPrisma({});
      const service = new SsoConfigService(prisma);

      await service.deleteConfig('org_001');

      expect((prisma as any).organisation.update).toHaveBeenCalledWith({
        where: { id: 'org_001' },
        data: { ssoConfig: null },
      });
    });
  });

  describe('generateSpMetadata', () => {
    it('should generate valid SAML SP metadata XML', () => {
      const prisma = createMockPrisma();
      const service = new SsoConfigService(prisma);

      const xml = service.generateSpMetadata('https://api.clearcompliance.com.au', 'org_001');

      expect(xml).toContain('<?xml version="1.0"');
      expect(xml).toContain('EntityDescriptor');
      expect(xml).toContain('SPSSODescriptor');
      expect(xml).toContain(
        'entityID="https://api.clearcompliance.com.au/v1/auth/sso/metadata/org_001"',
      );
      expect(xml).toContain('Location="https://api.clearcompliance.com.au/v1/auth/sso/callback"');
    });
  });

  describe('testConnection', () => {
    it('should return failure when SSO is not enabled', async () => {
      const prisma = createMockPrisma(null);
      const service = new SsoConfigService(prisma);

      const result = await service.testConnection('org_001');
      expect(result.success).toBe(false);
      expect(result.message).toBe('SSO is not enabled');
    });

    it('should return failure for disabled SSO', async () => {
      const prisma = createMockPrisma({
        provider: 'OIDC',
        enabled: false,
        ssoOnlyMode: false,
        jitProvisioning: false,
        jitDefaultRole: 'MEMBER',
      });
      const service = new SsoConfigService(prisma);

      const result = await service.testConnection('org_001');
      expect(result.success).toBe(false);
    });
  });
});
