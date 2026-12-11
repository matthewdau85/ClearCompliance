// Proprietary and confidential. Unauthorized copying is prohibited.

import type { FastifyInstance } from 'fastify';
import { createHash, randomUUID } from 'crypto';
import archiver from 'archiver';
import { requireRole } from '../middleware/auth.js';
import {
  Action,
  canonicalJson,
  verifyEvidencePack,
  type EvidencePackContents,
  type EvidenceManifest,
  type EvidencePeriod,
  type EvidenceLedgerSnapshot,
  type EvidenceAuditChain,
  type EvidenceRunMetadata,
} from '@clearcompliance/shared';
import { EvidenceService } from '../services/evidenceService.js';
import { generateEvidencePdf } from '../services/evidencePdfService.js';
import { z } from 'zod';

const GenerateEvidencePackQuerySchema = z.object({
  format: z.enum(['json', 'zip', 'pdf']).optional().default('json'),
});

export async function evidenceRoutes(fastify: FastifyInstance) {
  /**
   * GET /periods/:periodId/evidence
   * Generate evidence pack for a locked period
   *
   * Query params:
   * - format: 'json' (default) or 'zip'
   *
   * Returns JSON object with manifest and files, or ZIP download
   */
  fastify.get(
    '/periods/:periodId/evidence',
    {
      schema: {
        tags: ['evidence'],
        summary: 'Generate evidence pack',
        description:
          'Generate evidence pack for a locked period. Supports JSON (default), ZIP, or PDF format via ?format query param.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
        querystring: {
          type: 'object',
          properties: { format: { type: 'string', enum: ['json', 'zip', 'pdf'], default: 'json' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.EVIDENCE_GENERATE);
      const { periodId } = request.params as { periodId: string };
      const query = GenerateEvidencePackQuerySchema.parse(request.query);

      const service = new EvidenceService(fastify.prisma);

      let pack;
      try {
        pack = await service.generateEvidencePack(auth.organisationId, periodId, auth.userId);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === 'Period must be locked to generate evidence pack'
        ) {
          return reply.status(400).send({ error: 'Bad Request', message: 'Period is not locked' });
        }
        throw error;
      }

      // Calculate manifest hash for persistence
      const manifestJson = canonicalJson(pack.manifest);
      const manifestHash = createHash('sha256').update(manifestJson).digest('hex');

      // Build files object for JSON response
      const filesObject: Record<string, unknown> = {};
      let totalSizeBytes = manifestJson.length;
      for (const [path, content] of pack.files) {
        filesObject[path] = path.endsWith('.json') ? JSON.parse(content) : content;
        totalSizeBytes += content.length;
      }

      // Persist EvidencePack record
      const packId = randomUUID();
      await fastify.prisma.evidencePack.create({
        data: {
          organisationId: auth.organisationId,
          periodId,
          packId,
          format: query.format.toUpperCase(),
          manifestHash,
          fileCount: pack.manifest.files.length,
          sizeBytes: totalSizeBytes,
          generatedAt: new Date(),
          generatedByUserId: auth.userId,
        },
      });

      if (query.format === 'zip') {
        const archive = archiver('zip', { zlib: { level: 9 } });

        reply.header('Content-Type', 'application/zip');
        reply.header('Content-Disposition', `attachment; filename="evidence-${periodId}.zip"`);

        // Add manifest.json
        archive.append(manifestJson, { name: 'manifest.json' });

        // Add each file to archive
        for (const [path, content] of pack.files) {
          archive.append(content, { name: path });
        }

        archive.finalize();
        return reply.send(archive);
      }

      if (query.format === 'pdf') {
        // Fetch organisation name for PDF title
        const org = await fastify.prisma.organisation.findUnique({
          where: { id: auth.organisationId },
          select: { name: true },
        });

        // Build period label from period data
        const periodData = filesObject['period.json'] as
          | { periodType?: string; startDate?: string }
          | undefined;
        let pLabel = periodId;
        if (periodData?.startDate) {
          const startDate = new Date(periodData.startDate);
          const quarter = Math.ceil((startDate.getMonth() + 1) / 3);
          const year = startDate.getFullYear();
          pLabel =
            periodData.periodType === 'QUARTERLY'
              ? `Q${quarter} ${year}`
              : `${startDate.toLocaleString('en-AU', { month: 'short' })} ${year}`;
        }

        const pdfBuffer = await generateEvidencePdf({
          packFiles: pack.files,
          periodLabel: pLabel,
          organisationName: org?.name ?? 'Unknown Organisation',
        });

        reply.header('Content-Type', 'application/pdf');
        reply.header('Content-Disposition', `attachment; filename="evidence-${periodId}.pdf"`);
        return reply.send(pdfBuffer);
      }

      // JSON format: return manifest and file contents
      return {
        manifest: pack.manifest,
        files: filesObject,
        packId,
      };
    },
  );

  /**
   * GET /periods/:periodId/evidence/download
   * Download evidence pack as ZIP
   */
  fastify.get(
    '/periods/:periodId/evidence/download',
    {
      schema: {
        tags: ['evidence'],
        summary: 'Download evidence pack as ZIP',
        description: 'Download evidence pack as a ZIP archive.',
        params: {
          type: 'object',
          required: ['periodId'],
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.EVIDENCE_GENERATE);
      const { periodId } = request.params as { periodId: string };

      const service = new EvidenceService(fastify.prisma);

      const pack = await service.generateEvidencePack(auth.organisationId, periodId, auth.userId);

      const manifestJson = canonicalJson(pack.manifest);
      const archive = archiver('zip', { zlib: { level: 9 } });

      reply.header('Content-Type', 'application/zip');
      reply.header('Content-Disposition', `attachment; filename="evidence-${periodId}.zip"`);

      archive.append(manifestJson, { name: 'manifest.json' });
      for (const [path, content] of pack.files) {
        archive.append(content, { name: path });
      }

      archive.finalize();
      return reply.send(archive);
    },
  );

  /**
   * GET /evidence/packs
   * List previously generated evidence packs for the organisation.
   *
   * Query params:
   * - periodId (optional): Filter by period
   */
  fastify.get(
    '/evidence/packs',
    {
      schema: {
        tags: ['evidence'],
        summary: 'List evidence packs',
        description: 'List previously generated evidence packs for the organisation.',
        querystring: {
          type: 'object',
          properties: { periodId: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.EVIDENCE_GENERATE);
      const { periodId } = (request.query || {}) as { periodId?: string };

      const where: Record<string, unknown> = { organisationId: auth.organisationId };
      if (periodId) {
        where.periodId = periodId;
      }

      const packs = await fastify.prisma.evidencePack.findMany({
        where,
        include: {
          period: {
            select: {
              periodType: true,
              startDate: true,
              endDate: true,
            },
          },
        },
        orderBy: { generatedAt: 'desc' },
        take: 100,
      });

      return {
        packs: packs.map((p) => {
          // Build a human-readable period label
          const startDate = new Date(p.period.startDate);
          const quarter = Math.ceil((startDate.getMonth() + 1) / 3);
          const year = startDate.getFullYear();
          const periodLabel =
            p.period.periodType === 'QUARTERLY'
              ? `Q${quarter} ${year}`
              : `${startDate.toLocaleString('en-AU', { month: 'short' })} ${year}`;

          return {
            id: p.id,
            packId: p.packId,
            periodId: p.periodId,
            periodLabel,
            generatedAt: p.generatedAt.toISOString(),
            format: p.format,
            manifestHash: p.manifestHash,
            fileCount: p.fileCount,
            sizeBytes: p.sizeBytes,
            verified: true, // Packs are verified at generation time
            downloadUrl: `/v1/periods/${p.periodId}/evidence/download`,
          };
        }),
      };
    },
  );

  /**
   * POST /evidence/verify
   * Verify the integrity of an evidence pack
   *
   * Accepts the same JSON structure returned by GET /periods/:periodId/evidence
   * and runs all verification checks (checksums, rootHash, audit chain, etc.)
   */
  fastify.post(
    '/evidence/verify',
    {
      schema: {
        tags: ['evidence'],
        summary: 'Verify evidence pack',
        description: 'Verify the integrity of an evidence pack (checksums, rootHash, audit chain).',
        body: {
          type: 'object',
          required: ['manifest', 'files'],
          properties: {
            manifest: { type: 'object' },
            files: { type: 'object' },
          },
        },
      },
    },
    async (request, reply) => {
      requireRole(request, Action.EVIDENCE_VERIFY);

      const body = request.body as {
        manifest?: unknown;
        files?: Record<string, unknown>;
      };

      if (!body?.manifest || !body?.files) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'Request body must contain "manifest" and "files" objects',
        });
      }

      const manifest = body.manifest as EvidenceManifest;
      const files = body.files;

      // Check required files are present
      const requiredFiles = [
        'period.json',
        'ledger_snapshot.json',
        'audit_chain.json',
        'run_metadata.json',
      ];
      const missingFiles = requiredFiles.filter((f) => !(f in files));
      if (missingFiles.length > 0) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: `Missing required files: ${missingFiles.join(', ')}`,
          requiredFiles,
        });
      }

      // Build rawFiles map using canonicalJson to match how packs are generated
      const rawFiles = new Map<string, Buffer>();
      rawFiles.set('manifest.json', Buffer.from(canonicalJson(manifest), 'utf-8'));
      for (const [path, content] of Object.entries(files)) {
        rawFiles.set(
          path,
          Buffer.from(path.endsWith('.json') ? canonicalJson(content) : String(content), 'utf-8'),
        );
      }

      const contents: EvidencePackContents = {
        manifest,
        period: files['period.json'] as EvidencePeriod,
        ledgerSnapshot: files['ledger_snapshot.json'] as EvidenceLedgerSnapshot,
        auditChain: files['audit_chain.json'] as EvidenceAuditChain,
        runMetadata: files['run_metadata.json'] as EvidenceRunMetadata,
        rawFiles,
      };

      const result = verifyEvidencePack(contents, 'api-verify');
      return result;
    },
  );
}
