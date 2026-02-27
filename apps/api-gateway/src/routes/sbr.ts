/**
 * SBR (Standard Business Reporting) Routes
 *
 * Endpoints for managing SBR submissions to the ATO:
 * - Queue BAS/STP submissions
 * - Process submission queue
 * - View submission status
 * - Manage dead-letter queue
 * - M2M credential management
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyInstance } from 'fastify';
import { SbrSubmissionService } from '../services/sbrSubmissionService.js';
import { M2MCredentialService } from '../services/m2mCredentialService.js';
import { AtoCallbackService } from '../services/atoCallbackService.js';
import { SbrXmlService } from '../services/sbrXmlService.js';
import { z } from 'zod';

const QueueBasSubmissionSchema = z.object({
  basReturnId: z.string().min(1),
});

const QueueStpSubmissionSchema = z.object({
  eventType: z.enum(['STP_PAYROLL', 'STP_FINALISATION', 'STP_UPDATE']),
  sourceEntityId: z.string().min(1),
  payPeriodStart: z.string().min(1),
  payPeriodEnd: z.string().min(1),
  paymentDate: z.string().min(1),
  employees: z
    .array(
      z.object({
        tfn: z.string().min(1),
        firstName: z.string().min(1),
        surname: z.string().min(1),
        grossCents: z.number().int(),
        paygwWithheldCents: z.number().int(),
        superCents: z.number().int(),
        ytdGrossCents: z.number().int(),
        ytdPaygwCents: z.number().int(),
        ytdSuperCents: z.number().int(),
        isFinalised: z.boolean().optional(),
      }),
    )
    .min(1),
});

const ListSubmissionsSchema = z.object({
  status: z
    .enum(['QUEUED', 'SUBMITTING', 'SUBMITTED', 'ACCEPTED', 'REJECTED', 'DEAD_LETTER'])
    .optional(),
  type: z.enum(['BAS_LODGMENT', 'STP_PAYROLL', 'STP_FINALISATION', 'STP_UPDATE']).optional(),
  sourceEntityId: z.string().optional(),
});

const StoreCredentialSchema = z.object({
  dspSoftwareId: z.string().min(1),
  privateKeyPem: z.string().min(1),
  publicKeyFingerprint: z.string().min(1),
  tokenEndpoint: z.string().url().optional(),
  expiresAt: z.string().datetime().optional(),
});

export async function sbrRoutes(fastify: FastifyInstance) {
  const sbrService = new SbrSubmissionService(fastify.prisma);
  const m2mService = new M2MCredentialService(fastify.prisma);
  const callbackService = new AtoCallbackService(fastify.prisma);
  const xmlService = new SbrXmlService();

  // -----------------------------------------------------------------------
  // SBR Submission Endpoints
  // -----------------------------------------------------------------------

  /**
   * POST /sbr/queue/bas — Queue a BAS lodgment for SBR submission
   */
  fastify.post(
    '/sbr/queue/bas',
    {
      schema: {
        tags: ['sbr'],
        summary: 'Queue BAS lodgment for SBR submission',
        body: {
          type: 'object',
          properties: { basReturnId: { type: 'string', minLength: 1 } },
          required: ['basReturnId'],
        },
      },
    },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const userId = (request as any).userId;
      const body = QueueBasSubmissionSchema.parse(request.body);

      const payload = await sbrService.buildBasPayload(orgId, body.basReturnId);

      const submission = await sbrService.queueSubmission({
        organisationId: orgId,
        type: 'BAS_LODGMENT',
        sourceEntityId: body.basReturnId,
        sourceEntityType: 'BasReturn',
        payload,
        actorUserId: userId,
        requestId: (request as any).requestId,
      });

      return reply.status(201).send(submission);
    },
  );

  /**
   * POST /sbr/queue/stp — Queue an STP event for SBR submission
   */
  fastify.post(
    '/sbr/queue/stp',
    {
      schema: {
        tags: ['sbr'],
        summary: 'Queue STP event for SBR submission',
        body: {
          type: 'object',
          properties: {
            eventType: { type: 'string', enum: ['STP_PAYROLL', 'STP_FINALISATION', 'STP_UPDATE'] },
            sourceEntityId: { type: 'string' },
            payPeriodStart: { type: 'string' },
            payPeriodEnd: { type: 'string' },
            paymentDate: { type: 'string' },
            employees: { type: 'array', minItems: 1, items: { type: 'object' } },
          },
          required: [
            'eventType',
            'sourceEntityId',
            'payPeriodStart',
            'payPeriodEnd',
            'paymentDate',
            'employees',
          ],
        },
      },
    },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const userId = (request as any).userId;
      const body = QueueStpSubmissionSchema.parse(request.body);

      // Get org credentials for payload
      const org = await (fastify.prisma as any).organisation.findUnique({
        where: { id: orgId },
      });

      const payload = sbrService.buildStpPayload(
        org?.dspSoftwareId ?? 'PENDING_REGISTRATION',
        org?.abn ?? '',
        {
          eventType: body.eventType,
          payPeriodStart: body.payPeriodStart,
          payPeriodEnd: body.payPeriodEnd,
          paymentDate: body.paymentDate,
          employees: body.employees,
        },
      );

      const submission = await sbrService.queueSubmission({
        organisationId: orgId,
        type: body.eventType,
        sourceEntityId: body.sourceEntityId,
        sourceEntityType: 'STPEvent',
        payload,
        actorUserId: userId,
        requestId: (request as any).requestId,
      });

      return reply.status(201).send(submission);
    },
  );

  /**
   * POST /sbr/submissions/:id/process — Process a queued submission
   */
  fastify.post(
    '/sbr/submissions/:id/process',
    {
      schema: {
        tags: ['sbr'],
        summary: 'Process a queued submission',
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const userId = (request as any).userId;

      const result = await sbrService.processSubmission(id, userId);
      return reply.send(result);
    },
  );

  /**
   * GET /sbr/submissions — List submissions
   */
  fastify.get(
    '/sbr/submissions',
    {
      schema: {
        tags: ['sbr'],
        summary: 'List SBR submissions',
        querystring: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['QUEUED', 'SUBMITTING', 'SUBMITTED', 'ACCEPTED', 'REJECTED', 'DEAD_LETTER'],
            },
            type: {
              type: 'string',
              enum: ['BAS_LODGMENT', 'STP_PAYROLL', 'STP_FINALISATION', 'STP_UPDATE'],
            },
            sourceEntityId: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const query = ListSubmissionsSchema.parse(request.query);

      const submissions = await sbrService.listSubmissions(orgId, query as any);
      return reply.send(submissions);
    },
  );

  /**
   * GET /sbr/submissions/:id — Get submission details
   */
  fastify.get(
    '/sbr/submissions/:id',
    {
      schema: {
        tags: ['sbr'],
        summary: 'Get submission details',
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      },
    },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const { id } = request.params as { id: string };

      const submission = await sbrService.getSubmission(orgId, id);
      if (!submission) return reply.status(404).send({ error: 'Submission not found' });

      return reply.send(submission);
    },
  );

  /**
   * GET /sbr/dead-letter — Get dead-letter queue
   */
  fastify.get(
    '/sbr/dead-letter',
    { schema: { tags: ['sbr'], summary: 'Get dead-letter queue' } },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const items = await sbrService.getDeadLetterQueue(orgId);
      return reply.send(items);
    },
  );

  /**
   * POST /sbr/dead-letter/:id/requeue — Requeue a dead-lettered submission
   */
  fastify.post(
    '/sbr/dead-letter/:id/requeue',
    {
      schema: {
        tags: ['sbr'],
        summary: 'Requeue a dead-lettered submission',
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const userId = (request as any).userId;

      const result = await sbrService.requeueDeadLetter(id, userId);
      return reply.send(result);
    },
  );

  /**
   * POST /sbr/process-retry-queue — Process retryable submissions
   */
  fastify.post(
    '/sbr/process-retry-queue',
    { schema: { tags: ['sbr'], summary: 'Process retryable submissions' } },
    async (request, reply) => {
      const userId = (request as any).userId;
      const results = await sbrService.processRetryQueue(userId);
      return reply.send({ processed: results.length, results });
    },
  );

  /**
   * POST /sbr/process-delayed — Catch-up processing for delayed submissions
   */
  fastify.post(
    '/sbr/process-delayed',
    { schema: { tags: ['sbr'], summary: 'Process delayed submissions' } },
    async (request, reply) => {
      const userId = (request as any).userId;
      const results = await sbrService.processDelayedCatchUp(userId);
      return reply.send({ processed: results.length, results });
    },
  );

  // -----------------------------------------------------------------------
  // M2M Credential Endpoints
  // -----------------------------------------------------------------------

  /**
   * POST /sbr/credentials — Store M2M credential
   */
  fastify.post(
    '/sbr/credentials',
    {
      schema: {
        tags: ['sbr'],
        summary: 'Store M2M credential',
        body: {
          type: 'object',
          properties: {
            dspSoftwareId: { type: 'string' },
            privateKeyPem: { type: 'string' },
            publicKeyFingerprint: { type: 'string' },
            tokenEndpoint: { type: 'string', format: 'uri' },
            expiresAt: { type: 'string', format: 'date-time' },
          },
          required: ['dspSoftwareId', 'privateKeyPem', 'publicKeyFingerprint'],
        },
      },
    },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const userId = (request as any).userId;
      const body = StoreCredentialSchema.parse(request.body);

      const result = await m2mService.storeCredential(
        orgId,
        {
          dspSoftwareId: body.dspSoftwareId,
          privateKeyPem: body.privateKeyPem,
          publicKeyFingerprint: body.publicKeyFingerprint,
          tokenEndpoint: body.tokenEndpoint ?? m2mService.getEndpoints('sandbox').token,
          expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
        },
        userId,
        (request as any).requestId,
      );

      return reply.status(201).send(result);
    },
  );

  /**
   * GET /sbr/credentials — Get credential status (no secrets returned)
   */
  fastify.get(
    '/sbr/credentials',
    { schema: { tags: ['sbr'], summary: 'Get M2M credential status' } },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const validation = await m2mService.validateCredential(orgId);
      return reply.send(validation);
    },
  );

  /**
   * DELETE /sbr/credentials — Delete M2M credential
   */
  fastify.delete(
    '/sbr/credentials',
    { schema: { tags: ['sbr'], summary: 'Delete M2M credential' } },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const userId = (request as any).userId;
      await m2mService.deleteCredential(orgId, userId, (request as any).requestId);
      return reply.status(204).send();
    },
  );

  /**
   * POST /sbr/credentials/token — Get access token (for testing)
   */
  fastify.post(
    '/sbr/credentials/token',
    { schema: { tags: ['sbr'], summary: 'Get M2M access token' } },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const token = await m2mService.getAccessToken(orgId, 'sandbox');
      return reply.send(token);
    },
  );

  // -----------------------------------------------------------------------
  // ATO Callback & Polling Endpoints
  // -----------------------------------------------------------------------

  /**
   * POST /sbr/callback — ATO webhook callback endpoint
   *
   * Receives signed callbacks from ATO when submissions are processed.
   * Verifies HMAC-SHA256 signature before processing.
   */
  fastify.post(
    '/sbr/callback',
    { schema: { tags: ['sbr'], summary: 'ATO webhook callback endpoint' } },
    async (request, reply) => {
      const signature = (request.headers['x-ato-signature'] as string) ?? '';
      const rawBody =
        typeof request.body === 'string' ? request.body : JSON.stringify(request.body);
      const userId = (request as any).userId ?? 'system';

      const result = await callbackService.processCallback(rawBody, signature, userId);

      if (!result.verified) {
        return reply.status(401).send({ error: result.error });
      }

      if (result.error) {
        return reply.status(404).send({ error: result.error, payload: result.payload });
      }

      return reply.send({ status: 'processed', payload: result.payload });
    },
  );

  /**
   * GET /sbr/webhook-status — Check if webhook verification is configured
   */
  fastify.get(
    '/sbr/webhook-status',
    { schema: { tags: ['sbr'], summary: 'Check webhook configuration status' } },
    async (_request, reply) => {
      return reply.send({
        configured: callbackService.isWebhookConfigured(),
      });
    },
  );

  /**
   * POST /sbr/poll — Poll pending submissions for status updates
   */
  fastify.post(
    '/sbr/poll',
    { schema: { tags: ['sbr'], summary: 'Poll pending submissions for status' } },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const results = await callbackService.pollPendingSubmissions(orgId);
      return reply.send({ polled: results.length, results });
    },
  );

  // -----------------------------------------------------------------------
  // XML Preview Endpoints
  // -----------------------------------------------------------------------

  /**
   * POST /sbr/preview/bas-xml — Preview BAS XML that would be submitted
   */
  fastify.post(
    '/sbr/preview/bas-xml',
    {
      schema: {
        tags: ['sbr'],
        summary: 'Preview BAS XML',
        body: {
          type: 'object',
          properties: { basReturnId: { type: 'string', minLength: 1 } },
          required: ['basReturnId'],
        },
      },
    },
    async (request, reply) => {
      const orgId = (request as any).organisationId;
      const { basReturnId } = z.object({ basReturnId: z.string().min(1) }).parse(request.body);

      const payload = await sbrService.buildBasPayload(orgId, basReturnId);
      const xml = xmlService.buildBasXml(payload as any);

      return reply.type('application/xml').send(xml);
    },
  );

  /**
   * POST /sbr/preview/stp-xml — Preview STP XML that would be submitted
   */
  fastify.post(
    '/sbr/preview/stp-xml',
    {
      schema: {
        tags: ['sbr'],
        summary: 'Preview STP XML',
        body: {
          type: 'object',
          properties: {
            eventType: { type: 'string', enum: ['STP_PAYROLL', 'STP_FINALISATION', 'STP_UPDATE'] },
            sourceEntityId: { type: 'string' },
            payPeriodStart: { type: 'string' },
            payPeriodEnd: { type: 'string' },
            paymentDate: { type: 'string' },
            employees: { type: 'array', minItems: 1, items: { type: 'object' } },
          },
          required: [
            'eventType',
            'sourceEntityId',
            'payPeriodStart',
            'payPeriodEnd',
            'paymentDate',
            'employees',
          ],
        },
      },
    },
    async (request, reply) => {
      const body = QueueStpSubmissionSchema.parse(request.body);
      const orgId = (request as any).organisationId;

      const org = await (fastify.prisma as any).organisation.findUnique({
        where: { id: orgId },
      });

      const payload = sbrService.buildStpPayload(
        org?.dspSoftwareId ?? 'PENDING_REGISTRATION',
        org?.abn ?? '',
        {
          eventType: body.eventType,
          payPeriodStart: body.payPeriodStart,
          payPeriodEnd: body.payPeriodEnd,
          paymentDate: body.paymentDate,
          employees: body.employees,
        },
      );
      const xml = xmlService.buildStpXml(payload as any);

      return reply.type('application/xml').send(xml);
    },
  );
}
