// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { ConnectorIntegrationService } from './connectorIntegrationService.js';

const { mockEmitAuditEvent } = vi.hoisted(() => ({ mockEmitAuditEvent: vi.fn() }));
vi.mock('./auditLogService.js', () => ({
  AuditLogService: class {
    emitAuditEvent = mockEmitAuditEvent;
  },
}));

describe('ConnectorIntegrationService tenant-scoped writes', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: ConnectorIntegrationService;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma = mockDeep<PrismaClient>();
    process.env.CONNECTOR_SECRET_KEY = randomBytes(32).toString('hex');
    service = new ConnectorIntegrationService(prisma as unknown as PrismaClient);
  });

  it('scopes OAuth token writes by integration and organisation', async () => {
    const integration = {
      id: 'integration-1',
      organisationId: 'org-A',
      encryptedTokens: 'encrypted',
    };
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 1 } as never);
    prisma.connectorIntegration.findFirst.mockResolvedValue(integration as never);

    await service.updateTokens('org-A', 'integration-1', {
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });

    expect(prisma.connectorIntegration.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'integration-1', organisationId: 'org-A' },
        data: expect.objectContaining({ status: 'CONNECTED' }),
      }),
    );
    expect(prisma.connectorIntegration.findFirst).toHaveBeenCalledWith({
      where: { id: 'integration-1', organisationId: 'org-A' },
    });
  });

  it('does not update or return an integration owned by another organisation', async () => {
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 0 } as never);

    await expect(
      service.updateTokens('org-A', 'integration-owned-by-org-B', {
        accessToken: 'attacker-controlled-token',
      }),
    ).rejects.toThrow('Connector integration not found for organisation');

    expect(prisma.connectorIntegration.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'integration-owned-by-org-B', organisationId: 'org-A' },
      }),
    );
    expect(prisma.connectorIntegration.findFirst).not.toHaveBeenCalled();
  });

  it('scopes external OAuth identifiers by integration and organisation', async () => {
    const integration = { id: 'integration-1', organisationId: 'org-A' };
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 1 } as never);
    prisma.connectorIntegration.findFirst.mockResolvedValue(integration as never);

    await service.updateExternalIds('org-A', 'integration-1', 'provider-user', 'provider-tenant');

    expect(prisma.connectorIntegration.updateMany).toHaveBeenCalledWith({
      where: { id: 'integration-1', organisationId: 'org-A' },
      data: { externalUserId: 'provider-user', externalTenantId: 'provider-tenant' },
    });
  });

  it('rejects external ID updates for a different tenant', async () => {
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 0 } as never);

    await expect(
      service.updateExternalIds('org-A', 'integration-owned-by-org-B', undefined, 'oauth-state'),
    ).rejects.toThrow('Connector integration not found for organisation');

    expect(prisma.connectorIntegration.findFirst).not.toHaveBeenCalled();
  });
  it('scopes account mapping updates by organisation', async () => {
    const mapping = { id: 'mapping-1', organisationId: 'org-A' };
    prisma.connectorAccountMapping.updateMany.mockResolvedValue({ count: 1 } as never);
    prisma.connectorAccountMapping.findFirst.mockResolvedValue(mapping as never);

    await service.updateAccountMapping('org-A', 'mapping-1', 'account-2');

    expect(prisma.connectorAccountMapping.updateMany).toHaveBeenCalledWith({
      where: { id: 'mapping-1', organisationId: 'org-A' },
      data: { internalAccountId: 'account-2' },
    });
  });

  it('rejects account mapping updates for another organisation', async () => {
    prisma.connectorAccountMapping.updateMany.mockResolvedValue({ count: 0 } as never);

    await expect(
      service.updateAccountMapping('org-A', 'mapping-owned-by-org-B', 'account-2'),
    ).rejects.toThrow('Account mapping not found for organisation');

    expect(prisma.connectorAccountMapping.findFirst).not.toHaveBeenCalled();
  });

  it('scopes account mapping deactivation by organisation', async () => {
    prisma.connectorAccountMapping.findFirst.mockResolvedValue({
      id: 'mapping-1',
      organisationId: 'org-A',
    } as never);
    prisma.connectorAccountMapping.updateMany.mockResolvedValue({ count: 1 } as never);

    await service.deleteAccountMapping('org-A', 'mapping-1', 'integration-1');

    expect(prisma.connectorAccountMapping.updateMany).toHaveBeenCalledWith({
      where: { id: 'mapping-1', organisationId: 'org-A', integrationId: 'integration-1' },
      data: { isActive: false },
    });
  });

  it('scopes integration status changes by organisation', async () => {
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma) as never);
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 0 } as never);

    await expect(
      service.updateStatus('org-A', 'integration-owned-by-org-B', 'CONNECTED', 'user-A'),
    ).rejects.toThrow('Connector integration not found for organisation');

    expect(prisma.connectorIntegration.updateMany).toHaveBeenCalledWith({
      where: { id: 'integration-owned-by-org-B', organisationId: 'org-A' },
      data: { status: 'CONNECTED' },
    });
    expect(mockEmitAuditEvent).not.toHaveBeenCalled();
  });

  it('rejects foreign metadata updates before any write', async () => {
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma) as never);
    prisma.connectorIntegration.findFirst.mockResolvedValue(null as never);

    await expect(
      service.updateIntegration('org-A', 'integration-owned-by-org-B', 'user-A', {
        isActive: false,
      }),
    ).resolves.toBeNull();

    expect(prisma.connectorIntegration.findFirst).toHaveBeenCalledWith({
      where: { id: 'integration-owned-by-org-B', organisationId: 'org-A' },
    });
    expect(prisma.connectorIntegration.updateMany).not.toHaveBeenCalled();
    expect(mockEmitAuditEvent).not.toHaveBeenCalled();
  });

  it('scopes integration metadata updates by organisation even after lookup', async () => {
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma) as never);
    prisma.connectorIntegration.findFirst.mockResolvedValue({
      id: 'integration-1',
      organisationId: 'org-A',
    } as never);
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 0 } as never);

    await expect(
      service.updateIntegration('org-A', 'integration-1', 'user-A', {
        isActive: false,
      }),
    ).resolves.toBeNull();

    expect(prisma.connectorIntegration.updateMany).toHaveBeenCalledWith({
      where: { id: 'integration-1', organisationId: 'org-A' },
      data: { isActive: false },
    });
    expect(mockEmitAuditEvent).not.toHaveBeenCalled();
  });

  it('scopes disconnect and token clearing by organisation', async () => {
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma) as never);
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 0 } as never);

    await expect(
      service.disconnectIntegration('org-A', 'integration-owned-by-org-B', 'user-A'),
    ).rejects.toThrow('Connector integration not found for organisation');

    expect(prisma.connectorIntegration.updateMany).toHaveBeenCalledWith({
      where: { id: 'integration-owned-by-org-B', organisationId: 'org-A' },
      data: {
        status: 'DISCONNECTED',
        isActive: false,
        encryptedTokens: null,
      },
    });
    expect(mockEmitAuditEvent).not.toHaveBeenCalled();
  });

  it('scopes sync status updates and sync logs by organisation', async () => {
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma) as never);
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 1 } as never);
    prisma.connectorSyncLog.create.mockResolvedValue({
      id: 'sync-1',
      organisationId: 'org-A',
      integrationId: 'integration-1',
    } as never);

    await service.recordSyncResult('org-A', 'integration-1', {
      status: 'SUCCESS',
      fetchedCount: 10,
      importedCount: 10,
      skippedCount: 0,
      failedCount: 0,
      startedAt: new Date('2026-11-30T00:00:00Z'),
      durationMs: 100,
    });

    expect(prisma.connectorIntegration.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'integration-1', organisationId: 'org-A' },
      }),
    );
    expect(prisma.connectorSyncLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        integrationId: 'integration-1',
        organisationId: 'org-A',
        status: 'SUCCESS',
      }),
    });
  });

  it('does not write a sync log for an integration owned by another organisation', async () => {
    prisma.$transaction.mockImplementation(async (callback: any) => callback(prisma) as never);
    prisma.connectorIntegration.updateMany.mockResolvedValue({ count: 0 } as never);

    await expect(
      service.recordSyncResult('org-A', 'integration-owned-by-org-B', {
        status: 'SUCCESS',
        fetchedCount: 1,
        importedCount: 1,
        skippedCount: 0,
        failedCount: 0,
        startedAt: new Date('2026-11-30T00:00:00Z'),
        durationMs: 10,
      }),
    ).rejects.toThrow('Connector integration not found for organisation');

    expect(prisma.connectorSyncLog.create).not.toHaveBeenCalled();
  });
});
