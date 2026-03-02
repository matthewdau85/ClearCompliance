// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Evidence Storage Service (Phase N)
 *
 * Stores evidence packs to filesystem with audit trail.
 *
 * Storage path: ./var/evidence/<orgId>/<periodId>/<packId>.zip
 * (Configurable via EVIDENCE_STORAGE_PATH env var)
 */

import { mkdir, writeFile, readFile, unlink, readdir, stat } from 'fs/promises';
import { join } from 'path';
import { createWriteStream } from 'fs';
import archiver from 'archiver';
import type { PrismaClient } from '@prisma/client';
import { sha256 } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';
import type { GeneratedEvidencePack } from './evidenceService.js';

export interface StoredEvidencePack {
  packId: string;
  organisationId: string;
  periodId: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
}

export interface EvidencePackMetadata {
  packId: string;
  organisationId: string;
  periodId: string;
  generatedAt: string;
  generatedBy: string | null;
  rootHash: string;
  fileCount: number;
  sizeBytes: number;
}

const DEFAULT_STORAGE_PATH = './var/evidence';

export class EvidenceStorageService {
  private readonly storagePath: string;

  constructor(private readonly prisma: PrismaClient) {
    this.storagePath = process.env.EVIDENCE_STORAGE_PATH || DEFAULT_STORAGE_PATH;
  }

  /**
   * Store an evidence pack to filesystem
   */
  async storeEvidencePack(
    pack: GeneratedEvidencePack,
    organisationId: string,
    periodId: string,
    generatedBy: string | null,
    requestId?: string,
  ): Promise<StoredEvidencePack> {
    const packId = `pack_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const packDir = join(this.storagePath, organisationId, periodId);
    const zipPath = join(packDir, `${packId}.zip`);

    // Create directory structure
    await mkdir(packDir, { recursive: true });

    // Create ZIP archive
    const sizeBytes = await this.createZipArchive(zipPath, pack.files);

    // Create metadata file
    const metadata: EvidencePackMetadata = {
      packId,
      organisationId,
      periodId,
      generatedAt: pack.manifest.generatedAt,
      generatedBy,
      rootHash: this.computeRootHash(pack),
      fileCount: pack.files.size,
      sizeBytes,
    };

    const metadataPath = join(packDir, `${packId}.meta.json`);
    await writeFile(metadataPath, JSON.stringify(metadata, null, 2));

    // Emit audit event
    const auditService = new AuditLogService(this.prisma);
    await auditService.emitAuditEvent({
      organisationId,
      entityType: 'EvidencePack',
      entityId: packId,
      action: 'CREATE',
      actorUserId: generatedBy,
      requestId,
      metadata: {
        periodId,
        filePath: zipPath,
        sizeBytes,
      },
    });

    return {
      packId,
      organisationId,
      periodId,
      filePath: zipPath,
      sizeBytes,
      createdAt: pack.manifest.generatedAt,
    };
  }

  /**
   * List evidence packs for an organisation/period
   */
  async listEvidencePacks(
    organisationId: string,
    periodId?: string,
  ): Promise<EvidencePackMetadata[]> {
    const basePath = periodId
      ? join(this.storagePath, organisationId, periodId)
      : join(this.storagePath, organisationId);

    try {
      const packs: EvidencePackMetadata[] = [];

      if (periodId) {
        // List packs for specific period
        const files = await readdir(basePath);
        for (const file of files) {
          if (file.endsWith('.meta.json')) {
            const content = await readFile(join(basePath, file), 'utf-8');
            packs.push(JSON.parse(content) as EvidencePackMetadata);
          }
        }
      } else {
        // List packs for all periods in org
        const periods = await readdir(basePath);
        for (const period of periods) {
          const periodPath = join(basePath, period);
          const periodStat = await stat(periodPath);
          if (periodStat.isDirectory()) {
            const files = await readdir(periodPath);
            for (const file of files) {
              if (file.endsWith('.meta.json')) {
                const content = await readFile(join(periodPath, file), 'utf-8');
                packs.push(JSON.parse(content) as EvidencePackMetadata);
              }
            }
          }
        }
      }

      return packs.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
    } catch (error) {
      // Directory doesn't exist = no packs
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  /**
   * Get a specific evidence pack
   */
  async getEvidencePack(
    organisationId: string,
    periodId: string,
    packId: string,
  ): Promise<{ metadata: EvidencePackMetadata; zipPath: string } | null> {
    const packDir = join(this.storagePath, organisationId, periodId);
    const metadataPath = join(packDir, `${packId}.meta.json`);
    const zipPath = join(packDir, `${packId}.zip`);

    try {
      const content = await readFile(metadataPath, 'utf-8');
      const metadata = JSON.parse(content) as EvidencePackMetadata;
      return { metadata, zipPath };
    } catch {
      return null;
    }
  }

  /**
   * Delete an evidence pack with audit trail
   */
  async deleteEvidencePack(
    organisationId: string,
    periodId: string,
    packId: string,
    deletedBy: string,
    requestId?: string,
  ): Promise<boolean> {
    const pack = await this.getEvidencePack(organisationId, periodId, packId);
    if (!pack) {
      return false;
    }

    const packDir = join(this.storagePath, organisationId, periodId);
    const metadataPath = join(packDir, `${packId}.meta.json`);
    const zipPath = join(packDir, `${packId}.zip`);

    // Delete files
    await unlink(zipPath);
    await unlink(metadataPath);

    // Emit audit event
    const auditService = new AuditLogService(this.prisma);
    await auditService.emitAuditEvent({
      organisationId,
      entityType: 'EvidencePack',
      entityId: packId,
      action: 'DELETE',
      actorUserId: deletedBy,
      requestId,
      metadata: {
        periodId,
        sizeBytes: pack.metadata.sizeBytes,
        generatedAt: pack.metadata.generatedAt,
      },
    });

    return true;
  }

  /**
   * Create ZIP archive from file map
   */
  private async createZipArchive(zipPath: string, files: Map<string, string>): Promise<number> {
    return new Promise((resolve, reject) => {
      const output = createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      let totalSize = 0;

      output.on('close', () => {
        totalSize = archive.pointer();
        resolve(totalSize);
      });

      archive.on('error', reject);

      archive.pipe(output);

      for (const [path, content] of files.entries()) {
        archive.append(content, { name: path });
      }

      archive.finalize();
    });
  }

  /**
   * Compute root hash from manifest
   */
  private computeRootHash(pack: GeneratedEvidencePack): string {
    // The manifest contains file hashes, so hash the manifest content
    const manifestContent = pack.files.get('manifest.json');
    if (!manifestContent) return '';
    return sha256(manifestContent);
  }
}
