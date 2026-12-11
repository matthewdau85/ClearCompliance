// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { RegulatorTokenService } from './regulatorTokenService.js';
import { sha256 } from '@clearcompliance/shared';
import { getTenantContext } from '../middleware/tenantIsolation.js';

describe('RegulatorTokenService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: RegulatorTokenService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    service = new RegulatorTokenService(prisma as any);
  });

  describe('issueToken', () => {
    it('should issue a token with correct format', async () => {
      const mockToken = {
        id: 'token_1',
        organisationId: 'org_1',
        tokenHash: 'somehash',
        name: 'ATO Audit Q1',
        issuedByUserId: 'user_1',
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        revokedAt: null,
        revokedByUserId: null,
        lastUsedAt: null,
        useCount: 0,
      };

      prisma.$transaction.mockImplementation(async (callback: any) => {
        const txPrisma = mockDeep<PrismaClient>();
        txPrisma.regulatorToken.create.mockResolvedValue(mockToken);
        return callback(txPrisma);
      });

      const result = await service.issueToken('org_1', 'user_1', 'ATO Audit Q1');

      expect(result.plaintext).toMatch(/^rgtr_/);
      expect(result.name).toBe('ATO Audit Q1');
      expect(result.organisationId).toBe('org_1');
    });

    it('should reject invalid expiry days', async () => {
      await expect(service.issueToken('org_1', 'user_1', 'Test', 0)).rejects.toThrow(
        'Expiry must be between 1 and 30 days',
      );

      await expect(service.issueToken('org_1', 'user_1', 'Test', 31)).rejects.toThrow(
        'Expiry must be between 1 and 30 days',
      );
    });

    it('should hash the token before storage', async () => {
      let capturedHash: string | undefined;

      prisma.$transaction.mockImplementation(async (callback: any) => {
        const txPrisma = mockDeep<PrismaClient>();
        txPrisma.regulatorToken.create.mockImplementation((args: any) => {
          capturedHash = args.data.tokenHash;
          return Promise.resolve({
            id: 'token_1',
            ...args.data,
            issuedAt: new Date(),
          });
        });
        return callback(txPrisma);
      });

      const result = await service.issueToken('org_1', 'user_1', 'Test');

      // Verify the hash matches
      const expectedHash = sha256(result.plaintext);
      expect(capturedHash).toBe(expectedHash);
    });
  });

  describe('validateToken', () => {
    it('should reject tokens without rgtr_ prefix', async () => {
      const result = await service.validateToken('invalid_token');
      expect(result.valid).toBe(false);
      expect(result.reason).toBe('Invalid token format');
    });

    it('should reject tokens not found in database', async () => {
      prisma.regulatorToken.findUnique.mockResolvedValue(null);

      const result = await service.validateToken('rgtr_notfound');
      expect(result.valid).toBe(false);
      expect(result.reason).toBe('Token not found');
    });

    it('should reject revoked tokens', async () => {
      prisma.regulatorToken.findUnique.mockResolvedValue({
        id: 'token_1',
        organisationId: 'org_1',
        tokenHash: sha256('rgtr_test'),
        name: 'Test',
        issuedByUserId: 'user_1',
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: new Date(), // Revoked!
        revokedByUserId: 'user_2',
        lastUsedAt: null,
        useCount: 0,
      });

      const result = await service.validateToken('rgtr_test');
      expect(result.valid).toBe(false);
      expect(result.reason).toBe('Token has been revoked');
    });

    it('should reject expired tokens', async () => {
      prisma.regulatorToken.findUnique.mockResolvedValue({
        id: 'token_1',
        organisationId: 'org_1',
        tokenHash: sha256('rgtr_test'),
        name: 'Test',
        issuedByUserId: 'user_1',
        issuedAt: new Date(Date.now() - 86400000 * 10),
        expiresAt: new Date(Date.now() - 86400000), // Expired!
        revokedAt: null,
        revokedByUserId: null,
        lastUsedAt: null,
        useCount: 0,
      });

      const result = await service.validateToken('rgtr_test');
      expect(result.valid).toBe(false);
      expect(result.reason).toBe('Token has expired');
    });

    it('executes a lazy usage update inside the validated tenant context', async () => {
      prisma.regulatorToken.findUnique.mockResolvedValue({
        id: 'token_lazy',
        organisationId: 'org_lazy',
        name: 'Lazy token',
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: null,
      } as any);
      let observedTenant: string | null = null;
      prisma.regulatorToken.update.mockImplementation(
        () =>
          ({
            then(resolve: (value: unknown) => unknown) {
              observedTenant = getTenantContext();
              return Promise.resolve({}).then(resolve);
            },
          }) as any,
      );
      const result = await service.validateToken('rgtr_lazy');
      expect(result.valid).toBe(true);
      expect(observedTenant).toBe('org_lazy');
    });

    it('should validate and update usage for valid tokens', async () => {
      const tokenHash = sha256('rgtr_validtoken');

      prisma.regulatorToken.findUnique.mockResolvedValue({
        id: 'token_1',
        organisationId: 'org_1',
        tokenHash,
        name: 'Valid Token',
        issuedByUserId: 'user_1',
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 86400000 * 7),
        revokedAt: null,
        revokedByUserId: null,
        lastUsedAt: null,
        useCount: 0,
      });

      prisma.regulatorToken.update.mockResolvedValue({} as any);

      const result = await service.validateToken('rgtr_validtoken');

      expect(result.valid).toBe(true);
      expect(result.token?.id).toBe('token_1');
      expect(result.token?.organisationId).toBe('org_1');

      // Verify usage was updated
      expect(prisma.regulatorToken.update).toHaveBeenCalledWith({
        where: { id: 'token_1', organisationId: 'org_1' },
        data: {
          lastUsedAt: expect.any(Date),
          useCount: { increment: 1 },
        },
      });
    });
  });

  describe('revokeToken', () => {
    it('should throw if token not found', async () => {
      prisma.regulatorToken.findFirst.mockResolvedValue(null);

      await expect(service.revokeToken('org_1', 'token_1', 'user_1')).rejects.toThrow(
        'Token not found',
      );
    });

    it('should throw if token already revoked', async () => {
      prisma.regulatorToken.findFirst.mockResolvedValue({
        id: 'token_1',
        organisationId: 'org_1',
        tokenHash: 'hash',
        name: 'Test',
        issuedByUserId: 'user_1',
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: new Date(), // Already revoked
        revokedByUserId: 'user_2',
        lastUsedAt: null,
        useCount: 0,
      });

      await expect(service.revokeToken('org_1', 'token_1', 'user_1')).rejects.toThrow(
        'Token is already revoked',
      );
    });

    it('should revoke a valid token', async () => {
      prisma.regulatorToken.findFirst.mockResolvedValue({
        id: 'token_1',
        organisationId: 'org_1',
        tokenHash: 'hash',
        name: 'Test',
        issuedByUserId: 'user_1',
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: null,
        revokedByUserId: null,
        lastUsedAt: null,
        useCount: 0,
      });

      prisma.$transaction.mockImplementation(async (callback: any) => {
        const txPrisma = mockDeep<PrismaClient>();
        txPrisma.regulatorToken.update.mockResolvedValue({} as any);
        return callback(txPrisma);
      });

      await service.revokeToken('org_1', 'token_1', 'user_2');

      // No error means success
    });
  });

  describe('listTokens', () => {
    it('should list tokens with validity status', async () => {
      const now = new Date();
      const future = new Date(now.getTime() + 86400000 * 7);
      const past = new Date(now.getTime() - 86400000);

      prisma.regulatorToken.findMany.mockResolvedValue([
        {
          id: 'token_1',
          organisationId: 'org_1',
          tokenHash: 'hash1',
          name: 'Valid Token',
          issuedByUserId: 'user_1',
          issuedAt: now,
          expiresAt: future,
          revokedAt: null,
          revokedByUserId: null,
          lastUsedAt: null,
          useCount: 5,
        },
        {
          id: 'token_2',
          organisationId: 'org_1',
          tokenHash: 'hash2',
          name: 'Expired Token',
          issuedByUserId: 'user_1',
          issuedAt: past,
          expiresAt: past, // Expired
          revokedAt: null,
          revokedByUserId: null,
          lastUsedAt: null,
          useCount: 0,
        },
        {
          id: 'token_3',
          organisationId: 'org_1',
          tokenHash: 'hash3',
          name: 'Revoked Token',
          issuedByUserId: 'user_1',
          issuedAt: now,
          expiresAt: future,
          revokedAt: now, // Revoked
          revokedByUserId: 'user_2',
          lastUsedAt: null,
          useCount: 0,
        },
      ]);

      const tokens = await service.listTokens('org_1');

      expect(tokens).toHaveLength(3);
      expect(tokens[0].isValid).toBe(true);
      expect(tokens[1].isValid).toBe(false); // Expired
      expect(tokens[2].isValid).toBe(false); // Revoked
    });
  });
});
