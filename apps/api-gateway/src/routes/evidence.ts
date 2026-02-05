import type { FastifyInstance } from 'fastify';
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
import { z } from 'zod';

const GenerateEvidencePackQuerySchema = z.object({
  format: z.enum(['json', 'zip']).optional().default('json'),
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
  fastify.get('/periods/:periodId/evidence', async (request, reply) => {
    const auth = requireRole(request, Action.EVIDENCE_GENERATE);
    const { periodId } = request.params as { periodId: string };
    const query = GenerateEvidencePackQuerySchema.parse(request.query);

    const service = new EvidenceService(fastify.prisma);

    const pack = await service.generateEvidencePack(
      auth.organisationId,
      periodId,
      auth.userId
    );

    if (query.format === 'zip') {
      // For ZIP format, we'd need to use a ZIP library
      // For MVP, return JSON with instructions
      return reply.status(501).send({
        error: 'Not Implemented',
        message: 'ZIP format not yet implemented. Use format=json',
      });
    }

    // JSON format: return manifest and file contents
    const filesObject: Record<string, unknown> = {};
    for (const [path, content] of pack.files) {
      filesObject[path] = JSON.parse(content);
    }

    return {
      manifest: pack.manifest,
      files: filesObject,
    };
  });

  /**
   * GET /periods/:periodId/evidence/download
   * Download evidence pack as ZIP (future implementation)
   */
  fastify.get('/periods/:periodId/evidence/download', async (_request, reply) => {
    return reply.status(501).send({
      error: 'Not Implemented',
      message: 'ZIP download not yet implemented. Use GET /periods/:periodId/evidence for JSON format.',
    });
  });

  /**
   * POST /evidence/verify
   * Verify the integrity of an evidence pack
   *
   * Accepts the same JSON structure returned by GET /periods/:periodId/evidence
   * and runs all verification checks (checksums, rootHash, audit chain, etc.)
   */
  fastify.post('/evidence/verify', async (request, reply) => {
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
    const requiredFiles = ['period.json', 'ledger_snapshot.json', 'audit_chain.json', 'run_metadata.json'];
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
      rawFiles.set(path, Buffer.from(canonicalJson(content), 'utf-8'));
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
  });
}
