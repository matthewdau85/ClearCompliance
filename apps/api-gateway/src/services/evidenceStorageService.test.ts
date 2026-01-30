import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { EvidenceStorageService } from './evidenceStorageService.js';
import type { GeneratedEvidencePack } from './evidenceService.js';
import type { EvidenceManifest } from '@clearcompliance/shared';
import { mkdir, rm } from 'fs/promises';
import { join } from 'path';
import { tmpdir } from 'os';

describe('EvidenceStorageService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: EvidenceStorageService;
  let testDir: string;
  const originalEnv = process.env.EVIDENCE_STORAGE_PATH;

  beforeEach(async () => {
    prisma = mockDeep<PrismaClient>();

    // Set up test directory
    testDir = join(tmpdir(), `evidence-test-${Date.now()}`);
    await mkdir(testDir, { recursive: true });
    process.env.EVIDENCE_STORAGE_PATH = testDir;

    service = new EvidenceStorageService(prisma as any);

    // Mock audit log emission
    prisma.auditLog.findFirst.mockResolvedValue(null);
    prisma.auditLog.create.mockResolvedValue({
      id: 'audit-1',
      organisationId: 'org-1',
      entityType: 'EvidencePack',
      entityId: 'pack-1',
      action: 'CREATE',
      actorUserId: 'user-1',
      requestId: null,
      previousHash: null,
      currentHash: 'hash',
      changes: null,
      metadata: null,
      createdAt: new Date(),
    });
  });

  afterEach(async () => {
    process.env.EVIDENCE_STORAGE_PATH = originalEnv;
    try {
      await rm(testDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  function createMockPack(): GeneratedEvidencePack {
    const manifest: EvidenceManifest = {
      version: '1.0',
      generatedAt: new Date().toISOString(),
      organisationId: 'org-1',
      periodId: 'period-1',
      files: [
        { path: 'period.json', sha256: 'abc123', sizeBytes: 100 },
      ],
      signature: {
        algorithm: 'NONE',
        publicKey: null,
        signature: '',
      },
    };

    const files = new Map<string, string>();
    files.set('manifest.json', JSON.stringify(manifest));
    files.set('period.json', '{"id":"period-1"}');

    return { manifest, files };
  }

  describe('storeEvidencePack', () => {
    it('should store evidence pack and return metadata', async () => {
      const pack = createMockPack();

      const result = await service.storeEvidencePack(
        pack,
        'org-1',
        'period-1',
        'user-1',
        'req-1'
      );

      expect(result.organisationId).toBe('org-1');
      expect(result.periodId).toBe('period-1');
      expect(result.packId).toMatch(/^pack_/);
      expect(result.sizeBytes).toBeGreaterThan(0);
    });
  });

  describe('listEvidencePacks', () => {
    it('should return empty array when no packs exist', async () => {
      const packs = await service.listEvidencePacks('org-1');
      expect(packs).toEqual([]);
    });

    it('should list packs after storing', async () => {
      const pack = createMockPack();
      await service.storeEvidencePack(pack, 'org-1', 'period-1', 'user-1');

      const packs = await service.listEvidencePacks('org-1', 'period-1');
      expect(packs.length).toBe(1);
      expect(packs[0]?.organisationId).toBe('org-1');
    });
  });

  describe('getEvidencePack', () => {
    it('should return null for non-existent pack', async () => {
      const result = await service.getEvidencePack('org-1', 'period-1', 'pack-999');
      expect(result).toBeNull();
    });

    it('should return pack metadata after storing', async () => {
      const pack = createMockPack();
      const stored = await service.storeEvidencePack(pack, 'org-1', 'period-1', 'user-1');

      const result = await service.getEvidencePack('org-1', 'period-1', stored.packId);
      expect(result).not.toBeNull();
      expect(result?.metadata.packId).toBe(stored.packId);
    });
  });

  describe('deleteEvidencePack', () => {
    it('should return false for non-existent pack', async () => {
      const result = await service.deleteEvidencePack(
        'org-1',
        'period-1',
        'pack-999',
        'user-1'
      );
      expect(result).toBe(false);
    });

    it('should delete pack and return true', async () => {
      const pack = createMockPack();
      const stored = await service.storeEvidencePack(pack, 'org-1', 'period-1', 'user-1');

      const result = await service.deleteEvidencePack(
        'org-1',
        'period-1',
        stored.packId,
        'user-1'
      );

      expect(result).toBe(true);

      // Verify pack is gone
      const retrieved = await service.getEvidencePack('org-1', 'period-1', stored.packId);
      expect(retrieved).toBeNull();
    });
  });
});
