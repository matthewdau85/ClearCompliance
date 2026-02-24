import { describe, it, expect, vi, beforeEach } from 'vitest';
import { M2MCredentialService } from './m2mCredentialService.js';

const mockPrisma = {
  connectorCredential: {
    findUnique: vi.fn(),
    upsert: vi.fn(),
    delete: vi.fn(),
  },
  organisation: {
    update: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
    findFirst: vi.fn().mockResolvedValue(null),
  },
  $executeRaw: vi.fn().mockResolvedValue(0),
} as any;
mockPrisma.$transaction = vi.fn().mockImplementation(async (cb: any) => cb(mockPrisma));

describe('M2MCredentialService', () => {
  let service: M2MCredentialService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new M2MCredentialService(mockPrisma);
  });

  describe('storeCredential', () => {
    it('should store M2M credential and update org', async () => {
      mockPrisma.connectorCredential.upsert.mockResolvedValue({ id: 'cred-1' });
      mockPrisma.organisation.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      const result = await service.storeCredential(
        'org-1',
        {
          dspSoftwareId: 'DSP-12345',
          privateKeyPem: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----',
          publicKeyFingerprint: 'fp-abc123',
          tokenEndpoint: 'https://test.auth.ato.gov.au/token',
        },
        'user-1',
      );

      expect(result.dspSoftwareId).toBe('DSP-12345');
      expect(result.id).toBe('cred-1');
      expect(mockPrisma.connectorCredential.upsert).toHaveBeenCalled();
      expect(mockPrisma.organisation.update).toHaveBeenCalledWith({
        where: { id: 'org-1' },
        data: { dspSoftwareId: 'DSP-12345', m2mCredentialId: 'cred-1' },
      });
    });
  });

  describe('getCredential', () => {
    it('should retrieve and parse stored credential', async () => {
      mockPrisma.connectorCredential.findUnique.mockResolvedValue({
        id: 'cred-1',
        encryptedCredentials: JSON.stringify({
          dspSoftwareId: 'DSP-12345',
          privateKeyPem: 'test-key',
          publicKeyFingerprint: 'fp-abc',
          tokenEndpoint: 'https://test.auth.ato.gov.au/token',
        }),
      });

      const cred = await service.getCredential('org-1');
      expect(cred).not.toBeNull();
      expect(cred!.dspSoftwareId).toBe('DSP-12345');
      expect(cred!.privateKeyPem).toBe('test-key');
    });

    it('should return null when no credential exists', async () => {
      mockPrisma.connectorCredential.findUnique.mockResolvedValue(null);
      const cred = await service.getCredential('org-1');
      expect(cred).toBeNull();
    });
  });

  describe('validateCredential', () => {
    it('should return valid for complete credential', async () => {
      mockPrisma.connectorCredential.findUnique.mockResolvedValue({
        encryptedCredentials: JSON.stringify({
          dspSoftwareId: 'DSP-12345',
          privateKeyPem: 'test-key',
          publicKeyFingerprint: 'fp-abc',
          tokenEndpoint: 'https://test.auth.ato.gov.au/token',
        }),
      });

      const result = await service.validateCredential('org-1');
      expect(result.valid).toBe(true);
      expect(result.dspSoftwareId).toBe('DSP-12345');
    });

    it('should return invalid when no credential', async () => {
      mockPrisma.connectorCredential.findUnique.mockResolvedValue(null);
      const result = await service.validateCredential('org-1');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('No M2M credential configured');
    });

    it('should return invalid for expired credential', async () => {
      mockPrisma.connectorCredential.findUnique.mockResolvedValue({
        encryptedCredentials: JSON.stringify({
          dspSoftwareId: 'DSP-12345',
          privateKeyPem: 'test-key',
          publicKeyFingerprint: 'fp-abc',
          tokenEndpoint: 'https://test.auth.ato.gov.au/token',
          expiresAt: new Date('2020-01-01').toISOString(),
        }),
      });

      const result = await service.validateCredential('org-1');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Credential expired');
    });
  });

  describe('getAccessToken', () => {
    it('should return sandbox token', async () => {
      mockPrisma.connectorCredential.findUnique.mockResolvedValue({
        encryptedCredentials: JSON.stringify({
          dspSoftwareId: 'DSP-12345',
          privateKeyPem: 'test-key',
          publicKeyFingerprint: 'fp-abc',
          tokenEndpoint: 'https://test.auth.ato.gov.au/token',
        }),
      });

      const token = await service.getAccessToken('org-1', 'sandbox');
      expect(token.accessToken).toBeDefined();
      expect(token.tokenType).toBe('Bearer');
      expect(token.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('should throw when no credential exists', async () => {
      mockPrisma.connectorCredential.findUnique.mockResolvedValue(null);
      await expect(service.getAccessToken('org-1')).rejects.toThrow('M2M credential not found');
    });
  });

  describe('deleteCredential', () => {
    it('should delete credential and clear org fields', async () => {
      mockPrisma.connectorCredential.findUnique.mockResolvedValue({ id: 'cred-1' });
      mockPrisma.connectorCredential.delete.mockResolvedValue({});
      mockPrisma.organisation.update.mockResolvedValue({});
      mockPrisma.auditLog.create.mockResolvedValue({});

      await service.deleteCredential('org-1', 'user-1');

      expect(mockPrisma.connectorCredential.delete).toHaveBeenCalledWith({
        where: { id: 'cred-1' },
      });
      expect(mockPrisma.organisation.update).toHaveBeenCalledWith({
        where: { id: 'org-1' },
        data: { dspSoftwareId: null, m2mCredentialId: null },
      });
    });
  });

  describe('getEndpoints', () => {
    it('should return sandbox endpoints', () => {
      const endpoints = service.getEndpoints('sandbox');
      expect(endpoints.token).toContain('test.');
      expect(endpoints.sbr).toContain('test.');
    });

    it('should return production endpoints', () => {
      const endpoints = service.getEndpoints('production');
      expect(endpoints.token).not.toContain('test.');
      expect(endpoints.sbr).not.toContain('test.');
    });
  });
});
