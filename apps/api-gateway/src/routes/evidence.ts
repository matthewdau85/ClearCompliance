import type { FastifyInstance } from 'fastify';
import { requireAuth } from '../middleware/auth.js';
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
    const auth = requireAuth(request);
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
}
