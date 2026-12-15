// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, beforeEach } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { ConnectorCredentialService } from './connectorCredentialService.js';
import { randomBytes } from 'crypto';

describe('ConnectorCredentialService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: ConnectorCredentialService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();

    // Set valid encryption key
    process.env.CONNECTOR_SECRET_KEY = randomBytes(32).toString('hex');

    service = new ConnectorCredentialService(prisma as any);
  });

  it('should fail if CONNECTOR_SECRET_KEY is missing', () => {
    delete process.env.CONNECTOR_SECRET_KEY;
    expect(() => new ConnectorCredentialService(prisma as any)).toThrow(
      'CONNECTOR_SECRET_KEY must be 64-character hex string',
    );
  });

  it('should encrypt secret before storing', async () => {
    const plaintext = 'my-bank-api-key-xyz123';
    let capturedSecret: string | undefined;

    prisma.$transaction.mockImplementation(async (callback: any) => {
      const txPrisma = mockDeep<PrismaClient>();
      txPrisma.connectorCredential.create.mockImplementation((args: any) => {
        // Capture the encrypted secret that was passed to create
        capturedSecret = args.data.encryptedSecret;
        return Promise.resolve({
          id: 'cred_123',
          organisationId: 'org_1',
          name: 'Test Bank',
          connectorType: 'BANK_FEED',
          encryptedSecret: capturedSecret,
          keyVersion: 1,
          lastRotatedAt: null,
          metadata: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      });
      return callback(txPrisma);
    });

    const result = await service.createCredential(
      'org_1',
      'user_1',
      'Test Bank',
      'BANK',
      plaintext,
      null,
    );

    // Verify the secret was encrypted (not plaintext)
    expect(result.encryptedSecret).not.toEqual(plaintext);
    expect(capturedSecret).toBeDefined();
    expect(capturedSecret).not.toEqual(plaintext);
    // Verify it's base64 format
    expect(capturedSecret).toMatch(/^[A-Za-z0-9+/]+=*$/);
  });

  it('should list credentials without exposing secrets', async () => {
    prisma.connectorCredential.findMany.mockResolvedValue([
      {
        id: 'cred_1',
        organisationId: 'org_1',
        name: 'Bank A',
        connectorType: 'BANK_FEED',
        keyVersion: 1,
        lastRotatedAt: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ] as any);

    const credentials = await service.listCredentials('org_1');

    expect(credentials).toHaveLength(1);
    expect(credentials[0]).not.toHaveProperty('encryptedSecret');
  });
  it('scopes credential deletion by organisation and does not return encrypted secrets', async () => {
    const tx = mockDeep<PrismaClient>();
    (tx as any).$transaction = undefined;
    const credential = {
      id: 'cred-1',
      organisationId: 'org-A',
      name: 'Bank feed',
      connectorType: 'BANK',
      encryptedSecret: 'encrypted-value',
      keyVersion: 1,
      lastRotatedAt: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    tx.connectorCredential.updateMany.mockResolvedValue({ count: 1 } as any);
    tx.$executeRaw.mockResolvedValue(0 as any);
    tx.auditLog.findFirst.mockResolvedValue(null as any);
    tx.auditLog.create.mockResolvedValue({} as any);
    tx.connectorCredential.findFirst
      .mockResolvedValueOnce(credential as any)
      .mockResolvedValueOnce({
        id: 'cred-1',
        organisationId: 'org-A',
        name: 'Bank feed',
        connectorType: 'BANK',
        keyVersion: 1,
        lastRotatedAt: null,
        isActive: false,
        createdAt: credential.createdAt,
        updatedAt: credential.updatedAt,
      } as any);
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx) as never);

    const result = await service.deleteCredential('org-A', 'cred-1', 'user-A');

    expect(tx.connectorCredential.updateMany).toHaveBeenCalledWith({
      where: { id: 'cred-1', organisationId: 'org-A' },
      data: { isActive: false },
    });
    expect(result).not.toHaveProperty('encryptedSecret');
  });

  it('rejects deletion of a credential owned by another organisation', async () => {
    const tx = mockDeep<PrismaClient>();
    (tx as any).$transaction = undefined;
    tx.connectorCredential.findFirst.mockResolvedValue(null as any);
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx) as never);

    await expect(
      service.deleteCredential('org-A', 'credential-owned-by-org-B', 'user-A'),
    ).rejects.toThrow('Connector credential not found');

    expect(tx.connectorCredential.updateMany).not.toHaveBeenCalled();
  });

  it('scopes decrypted credential reads by organisation', async () => {
    prisma.connectorCredential.findFirst.mockResolvedValue(null as any);

    await expect(
      service.getDecryptedSecret('org-A', 'credential-owned-by-org-B'),
    ).rejects.toThrow('Connector credential not found');

    expect(prisma.connectorCredential.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'credential-owned-by-org-B',
        organisationId: 'org-A',
      },
    });
  });
});
