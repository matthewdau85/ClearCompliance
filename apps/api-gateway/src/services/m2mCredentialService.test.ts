// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as crypto from 'crypto';
import { M2MCredentialService } from './m2mCredentialService.js';

// Generate RSA keypair for JWT signing tests
const { publicKey: testPublicKey, privateKey: testPrivateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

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
        encryptedSecret: JSON.stringify({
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
        encryptedSecret: JSON.stringify({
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
        encryptedSecret: JSON.stringify({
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
        encryptedSecret: JSON.stringify({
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

  // ─── JWT Assertion Building (RS256) ──────────────────────────────────

  describe('buildJwtAssertion', () => {
    const testCredential = {
      dspSoftwareId: 'CC-DSP-001',
      privateKeyPem: testPrivateKey,
      publicKeyFingerprint: 'fp-test-001',
      tokenEndpoint: 'https://test.auth.ato.gov.au/token',
    };

    it('should build a valid 3-part JWT', () => {
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const parts = jwt.split('.');
      expect(parts).toHaveLength(3);
    });

    it('should include RS256 algorithm in header', () => {
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const decoded = service.decodeJwt(jwt);
      expect(decoded?.header.alg).toBe('RS256');
      expect(decoded?.header.typ).toBe('JWT');
    });

    it('should include kid (public key fingerprint) in header', () => {
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const decoded = service.decodeJwt(jwt);
      expect(decoded?.header.kid).toBe('fp-test-001');
    });

    it('should set iss and sub to DSP software ID', () => {
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const decoded = service.decodeJwt(jwt);
      expect(decoded?.payload.iss).toBe('CC-DSP-001');
      expect(decoded?.payload.sub).toBe('CC-DSP-001');
    });

    it('should set audience to token endpoint', () => {
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const decoded = service.decodeJwt(jwt);
      expect(decoded?.payload.aud).toBe('https://ato.gov.au/token');
    });

    it('should include unique jti per call', () => {
      const jwt1 = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const jwt2 = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const d1 = service.decodeJwt(jwt1);
      const d2 = service.decodeJwt(jwt2);
      expect(d1?.payload.jti).toBeTruthy();
      expect(d1?.payload.jti).not.toBe(d2?.payload.jti);
    });

    it('should set exp 5 minutes after iat', () => {
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const decoded = service.decodeJwt(jwt);
      expect((decoded?.payload.exp as number) - (decoded?.payload.iat as number)).toBe(300);
    });

    it('should produce a verifiable RS256 signature', () => {
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      expect(service.verifyJwtAssertion(jwt, testPublicKey)).toBe(true);
    });

    it('should fail verification with wrong public key', () => {
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const { publicKey: otherPub } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      });
      expect(service.verifyJwtAssertion(jwt, otherPub)).toBe(false);
    });
  });

  describe('verifyJwtAssertion', () => {
    it('should reject malformed JWT (wrong part count)', () => {
      expect(service.verifyJwtAssertion('not.a.valid.jwt', testPublicKey)).toBe(false);
    });

    it('should reject JWT with only 1 part', () => {
      expect(service.verifyJwtAssertion('nope', testPublicKey)).toBe(false);
    });
  });

  describe('decodeJwt', () => {
    it('should decode valid JWT parts', () => {
      const testCredential = {
        dspSoftwareId: 'CC-DSP-001',
        privateKeyPem: testPrivateKey,
        publicKeyFingerprint: 'fp-test-001',
        tokenEndpoint: 'https://test.auth.ato.gov.au/token',
      };
      const jwt = service.buildJwtAssertion(testCredential, 'https://ato.gov.au/token');
      const decoded = service.decodeJwt(jwt);
      expect(decoded).not.toBeNull();
      expect(decoded?.header).toHaveProperty('alg');
      expect(decoded?.payload).toHaveProperty('iss');
    });

    it('should return null for single-part string', () => {
      expect(service.decodeJwt('bad')).toBeNull();
    });

    it('should return null for two-part string', () => {
      expect(service.decodeJwt('a.b')).toBeNull();
    });
  });

  describe('getAccessToken (production mode)', () => {
    it('should return signed JWT for production environment', async () => {
      const testCredential = {
        dspSoftwareId: 'CC-DSP-001',
        privateKeyPem: testPrivateKey,
        publicKeyFingerprint: 'fp-test-001',
        tokenEndpoint: 'https://auth.ato.gov.au/token',
      };
      mockPrisma.connectorCredential.findUnique.mockResolvedValue({
        encryptedSecret: JSON.stringify(testCredential),
      });

      const token = await service.getAccessToken('org-1', 'production');
      expect(token.tokenType).toBe('Bearer');
      // Production token is a real RS256 JWT
      const parts = token.accessToken.split('.');
      expect(parts).toHaveLength(3);
      expect(service.verifyJwtAssertion(token.accessToken, testPublicKey)).toBe(true);
    });
  });
});
