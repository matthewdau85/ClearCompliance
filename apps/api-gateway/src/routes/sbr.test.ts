import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { sbrRoutes } from './sbr.js';

const mockBuildBasPayload = vi.fn();
const mockBuildStpPayload = vi.fn();
const mockQueueSubmission = vi.fn();
const mockProcessSubmission = vi.fn();
const mockListSubmissions = vi.fn();
const mockGetSubmission = vi.fn();
const mockGetDeadLetterQueue = vi.fn();
const mockRequeueDeadLetter = vi.fn();
const mockProcessRetryQueue = vi.fn();
const mockProcessDelayedCatchUp = vi.fn();

const mockStoreCredential = vi.fn();
const mockValidateCredential = vi.fn();
const mockDeleteCredential = vi.fn();
const mockGetAccessToken = vi.fn();
const mockGetEndpoints = vi.fn().mockReturnValue({ token: 'https://ato.example.com/token' });

const mockProcessCallback = vi.fn();
const mockIsWebhookConfigured = vi.fn();
const mockPollPendingSubmissions = vi.fn();

const mockBuildBasXml = vi.fn();
const mockBuildStpXml = vi.fn();

vi.mock('../services/sbrSubmissionService.js', () => ({
  SbrSubmissionService: vi.fn().mockImplementation(() => ({
    buildBasPayload: mockBuildBasPayload,
    buildStpPayload: mockBuildStpPayload,
    queueSubmission: mockQueueSubmission,
    processSubmission: mockProcessSubmission,
    listSubmissions: mockListSubmissions,
    getSubmission: mockGetSubmission,
    getDeadLetterQueue: mockGetDeadLetterQueue,
    requeueDeadLetter: mockRequeueDeadLetter,
    processRetryQueue: mockProcessRetryQueue,
    processDelayedCatchUp: mockProcessDelayedCatchUp,
  })),
}));

vi.mock('../services/m2mCredentialService.js', () => ({
  M2MCredentialService: vi.fn().mockImplementation(() => ({
    storeCredential: mockStoreCredential,
    validateCredential: mockValidateCredential,
    deleteCredential: mockDeleteCredential,
    getAccessToken: mockGetAccessToken,
    getEndpoints: mockGetEndpoints,
  })),
}));

vi.mock('../services/atoCallbackService.js', () => ({
  AtoCallbackService: vi.fn().mockImplementation(() => ({
    processCallback: mockProcessCallback,
    isWebhookConfigured: mockIsWebhookConfigured,
    pollPendingSubmissions: mockPollPendingSubmissions,
  })),
}));

vi.mock('../services/sbrXmlService.js', () => ({
  SbrXmlService: vi.fn().mockImplementation(() => ({
    buildBasXml: mockBuildBasXml,
    buildStpXml: mockBuildStpXml,
  })),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
    organisationId?: string;
    userId?: string;
    requestId?: string;
  }
}

const ORG_ID = 'org-1';
const USER_ID = 'user-1';

function createApp(): FastifyInstance {
  const app = Fastify();

  const prismaMock = {
    organisation: {
      findUnique: vi.fn().mockResolvedValue({
        id: ORG_ID,
        dspSoftwareId: 'DSP-001',
        abn: '12345678901',
      }),
    },
  };

  app.decorate('prisma', prismaMock);
  app.addHook('preHandler', async (request) => {
    (request as any).organisationId = ORG_ID;
    (request as any).userId = USER_ID;
    (request as any).requestId = request.id;
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role: 'ADMIN' };
  });
  app.register(sbrRoutes);
  return app;
}

describe('SBR Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  // ---- Submission Endpoints ----

  describe('POST /sbr/queue/bas', () => {
    it('queues a BAS submission and returns 201', async () => {
      const mockPayload = { gstPayable: 31000 };
      const mockSubmission = { id: 'sub-1', type: 'BAS_LODGMENT', status: 'QUEUED' };
      mockBuildBasPayload.mockResolvedValue(mockPayload);
      mockQueueSubmission.mockResolvedValue(mockSubmission);

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/queue/bas',
        payload: { basReturnId: 'bas-return-1' },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.id).toBe('sub-1');
      expect(body.status).toBe('QUEUED');
      expect(mockBuildBasPayload).toHaveBeenCalledWith(ORG_ID, 'bas-return-1');
    });
  });

  describe('POST /sbr/queue/stp', () => {
    it('queues an STP submission and returns 201', async () => {
      const mockPayload = { eventType: 'STP_PAYROLL' };
      const mockSubmission = { id: 'sub-2', type: 'STP_PAYROLL', status: 'QUEUED' };
      mockBuildStpPayload.mockReturnValue(mockPayload);
      mockQueueSubmission.mockResolvedValue(mockSubmission);

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/queue/stp',
        payload: {
          eventType: 'STP_PAYROLL',
          sourceEntityId: 'pay-run-1',
          payPeriodStart: '2026-01-01',
          payPeriodEnd: '2026-01-15',
          paymentDate: '2026-01-15',
          employees: [
            {
              tfn: '123456789',
              firstName: 'John',
              surname: 'Doe',
              grossCents: 500000,
              paygwWithheldCents: 100000,
              superCents: 55000,
              ytdGrossCents: 500000,
              ytdPaygwCents: 100000,
              ytdSuperCents: 55000,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.id).toBe('sub-2');
    });
  });

  describe('POST /sbr/submissions/:id/process', () => {
    it('processes a queued submission', async () => {
      const result = { id: 'sub-1', status: 'SUBMITTED' };
      mockProcessSubmission.mockResolvedValue(result);

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/submissions/sub-1/process',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.status).toBe('SUBMITTED');
      expect(mockProcessSubmission).toHaveBeenCalledWith('sub-1', USER_ID);
    });
  });

  describe('GET /sbr/submissions', () => {
    it('lists submissions', async () => {
      const submissions = [
        { id: 'sub-1', type: 'BAS_LODGMENT', status: 'QUEUED' },
        { id: 'sub-2', type: 'STP_PAYROLL', status: 'SUBMITTED' },
      ];
      mockListSubmissions.mockResolvedValue(submissions);

      const res = await app.inject({ method: 'GET', url: '/sbr/submissions' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body).toHaveLength(2);
    });

    it('filters submissions by status', async () => {
      mockListSubmissions.mockResolvedValue([]);

      const res = await app.inject({
        method: 'GET',
        url: '/sbr/submissions?status=QUEUED',
      });

      expect(res.statusCode).toBe(200);
      expect(mockListSubmissions).toHaveBeenCalledWith(
        ORG_ID,
        expect.objectContaining({ status: 'QUEUED' }),
      );
    });
  });

  describe('GET /sbr/submissions/:id', () => {
    it('returns a single submission', async () => {
      const submission = { id: 'sub-1', type: 'BAS_LODGMENT', status: 'SUBMITTED' };
      mockGetSubmission.mockResolvedValue(submission);

      const res = await app.inject({ method: 'GET', url: '/sbr/submissions/sub-1' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).id).toBe('sub-1');
    });

    it('returns 404 when submission not found', async () => {
      mockGetSubmission.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/sbr/submissions/nonexistent' });
      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).error).toBe('Submission not found');
    });
  });

  // ---- Dead Letter Queue ----

  describe('GET /sbr/dead-letter', () => {
    it('returns dead-letter queue items', async () => {
      const items = [{ id: 'sub-3', status: 'DEAD_LETTER' }];
      mockGetDeadLetterQueue.mockResolvedValue(items);

      const res = await app.inject({ method: 'GET', url: '/sbr/dead-letter' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body).toHaveLength(1);
      expect(body[0].status).toBe('DEAD_LETTER');
    });
  });

  describe('POST /sbr/dead-letter/:id/requeue', () => {
    it('requeues a dead-lettered submission', async () => {
      const result = { id: 'sub-3', status: 'QUEUED' };
      mockRequeueDeadLetter.mockResolvedValue(result);

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/dead-letter/sub-3/requeue',
      });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).status).toBe('QUEUED');
    });
  });

  // ---- Retry & Delayed Processing ----

  describe('POST /sbr/process-retry-queue', () => {
    it('processes retryable submissions', async () => {
      mockProcessRetryQueue.mockResolvedValue([{ id: 'sub-4', status: 'SUBMITTED' }]);

      const res = await app.inject({ method: 'POST', url: '/sbr/process-retry-queue' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.processed).toBe(1);
      expect(body.results).toHaveLength(1);
    });
  });

  describe('POST /sbr/process-delayed', () => {
    it('processes delayed submissions', async () => {
      mockProcessDelayedCatchUp.mockResolvedValue([]);

      const res = await app.inject({ method: 'POST', url: '/sbr/process-delayed' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.processed).toBe(0);
    });
  });

  // ---- M2M Credential Endpoints ----

  describe('POST /sbr/credentials', () => {
    it('stores a credential and returns 201', async () => {
      const cred = { id: 'cred-1', dspSoftwareId: 'DSP-001' };
      mockStoreCredential.mockResolvedValue(cred);

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/credentials',
        payload: {
          dspSoftwareId: 'DSP-001',
          privateKeyPem: '-----BEGIN PRIVATE KEY-----\ntest\n-----END PRIVATE KEY-----',
          publicKeyFingerprint: 'sha256:abc123',
        },
      });

      expect(res.statusCode).toBe(201);
      expect(JSON.parse(res.body).id).toBe('cred-1');
    });
  });

  describe('GET /sbr/credentials', () => {
    it('returns credential validation status', async () => {
      const validation = { valid: true, dspSoftwareId: 'DSP-001' };
      mockValidateCredential.mockResolvedValue(validation);

      const res = await app.inject({ method: 'GET', url: '/sbr/credentials' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).valid).toBe(true);
    });
  });

  describe('DELETE /sbr/credentials', () => {
    it('deletes credentials and returns 204', async () => {
      mockDeleteCredential.mockResolvedValue(undefined);

      const res = await app.inject({ method: 'DELETE', url: '/sbr/credentials' });
      expect(res.statusCode).toBe(204);
    });
  });

  describe('POST /sbr/credentials/token', () => {
    it('returns an access token', async () => {
      const token = { accessToken: 'token-123', expiresIn: 3600 };
      mockGetAccessToken.mockResolvedValue(token);

      const res = await app.inject({ method: 'POST', url: '/sbr/credentials/token' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).accessToken).toBe('token-123');
    });
  });

  // ---- ATO Callback & Polling ----

  describe('POST /sbr/callback', () => {
    it('processes a valid callback', async () => {
      mockProcessCallback.mockResolvedValue({
        verified: true,
        payload: { submissionId: 'sub-1', status: 'ACCEPTED' },
      });

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/callback',
        headers: { 'x-ato-signature': 'valid-sig' },
        payload: { submissionId: 'sub-1', status: 'ACCEPTED' },
      });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).status).toBe('processed');
    });

    it('returns 401 for invalid signature', async () => {
      mockProcessCallback.mockResolvedValue({
        verified: false,
        error: 'Invalid signature',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/callback',
        headers: { 'x-ato-signature': 'bad-sig' },
        payload: { submissionId: 'sub-1' },
      });

      expect(res.statusCode).toBe(401);
      expect(JSON.parse(res.body).error).toBe('Invalid signature');
    });

    it('returns 404 when submission not found in callback', async () => {
      mockProcessCallback.mockResolvedValue({
        verified: true,
        error: 'Submission not found',
        payload: { submissionId: 'nonexistent' },
      });

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/callback',
        payload: { submissionId: 'nonexistent' },
      });

      expect(res.statusCode).toBe(404);
    });
  });

  describe('GET /sbr/webhook-status', () => {
    it('returns webhook configuration status', async () => {
      mockIsWebhookConfigured.mockReturnValue(true);

      const res = await app.inject({ method: 'GET', url: '/sbr/webhook-status' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).configured).toBe(true);
    });
  });

  describe('POST /sbr/poll', () => {
    it('polls pending submissions', async () => {
      mockPollPendingSubmissions.mockResolvedValue([{ submissionId: 'sub-1', status: 'ACCEPTED' }]);

      const res = await app.inject({ method: 'POST', url: '/sbr/poll' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.polled).toBe(1);
      expect(body.results).toHaveLength(1);
    });
  });

  // ---- XML Preview ----

  describe('POST /sbr/preview/bas-xml', () => {
    it('returns BAS XML preview', async () => {
      mockBuildBasPayload.mockResolvedValue({ gstPayable: 31000 });
      mockBuildBasXml.mockReturnValue('<BAS>...</BAS>');

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/preview/bas-xml',
        payload: { basReturnId: 'bas-1' },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('application/xml');
      expect(res.body).toBe('<BAS>...</BAS>');
    });
  });

  describe('POST /sbr/preview/stp-xml', () => {
    it('returns STP XML preview', async () => {
      mockBuildStpPayload.mockReturnValue({ eventType: 'STP_PAYROLL' });
      mockBuildStpXml.mockReturnValue('<STP>...</STP>');

      const res = await app.inject({
        method: 'POST',
        url: '/sbr/preview/stp-xml',
        payload: {
          eventType: 'STP_PAYROLL',
          sourceEntityId: 'pay-run-1',
          payPeriodStart: '2026-01-01',
          payPeriodEnd: '2026-01-15',
          paymentDate: '2026-01-15',
          employees: [
            {
              tfn: '123456789',
              firstName: 'John',
              surname: 'Doe',
              grossCents: 500000,
              paygwWithheldCents: 100000,
              superCents: 55000,
              ytdGrossCents: 500000,
              ytdPaygwCents: 100000,
              ytdSuperCents: 55000,
            },
          ],
        },
      });

      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('application/xml');
      expect(res.body).toBe('<STP>...</STP>');
    });
  });
});
