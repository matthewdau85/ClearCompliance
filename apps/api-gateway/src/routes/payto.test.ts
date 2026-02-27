import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { paytoRoutes } from './payto.js';
import { errorHandler } from '../middleware/errorHandler.js';

const mockCreateAgreement = vi.fn();
const mockListAgreements = vi.fn();
const mockGetAgreement = vi.fn();
const mockUpdateAgreementStatus = vi.fn();
const mockSubmitPayment = vi.fn();
const mockListPayments = vi.fn();

vi.mock('../services/paytoService.js', () => ({
  PayToService: vi.fn().mockImplementation(() => ({
    createAgreement: mockCreateAgreement,
    listAgreements: mockListAgreements,
    getAgreement: mockGetAgreement,
    updateAgreementStatus: mockUpdateAgreementStatus,
    submitPayment: mockSubmitPayment,
    listPayments: mockListPayments,
  })),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: { organisationId: string; userId: string; role: string };
  }
}

const ORG_ID = 'org-1';
const USER_ID = 'user-1';

function createApp(role = 'ADMIN'): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', {});
  app.setErrorHandler(errorHandler);
  app.addHook('preHandler', async (request) => {
    request.auth = { organisationId: ORG_ID, userId: USER_ID, role };
  });
  app.register(paytoRoutes);
  return app;
}

const mockAgreement = {
  id: 'agreement-1',
  organisationId: ORG_ID,
  provider: 'MOCK',
  debtorName: 'Test Debtor',
  debtorBSB: '123456',
  debtorAccountNumber: '12345678',
  maxAmountCents: 100000,
  frequency: 'QUARTERLY',
  status: 'ACTIVE',
  createdAt: new Date().toISOString(),
};

const mockPayment = {
  id: 'payment-1',
  agreementId: 'agreement-1',
  basReturnId: 'bas-1',
  amountCents: 50000,
  status: 'SETTLED',
  createdAt: new Date().toISOString(),
};

describe('PayTo Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = createApp();
    await app.ready();
  });

  describe('POST /payto/agreements', () => {
    it('creates a new agreement and returns 201', async () => {
      mockCreateAgreement.mockResolvedValue(mockAgreement);

      const res = await app.inject({
        method: 'POST',
        url: '/payto/agreements',
        payload: {
          provider: 'MOCK',
          debtorName: 'Test Debtor',
          debtorBSB: '123456',
          debtorAccountNumber: '12345678',
          maxAmountCents: 100000,
          frequency: 'QUARTERLY',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.agreement.id).toBe('agreement-1');
      expect(body.agreement.provider).toBe('MOCK');
    });

    it('rejects MEMBER role (no PAYTO_MANAGE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: '/payto/agreements',
        payload: {
          provider: 'MOCK',
          debtorName: 'Test Debtor',
          debtorBSB: '123456',
          debtorAccountNumber: '12345678',
          maxAmountCents: 100000,
        },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('GET /payto/agreements', () => {
    it('returns list of agreements', async () => {
      mockListAgreements.mockResolvedValue([mockAgreement]);

      const res = await app.inject({ method: 'GET', url: '/payto/agreements' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.agreements).toHaveLength(1);
      expect(body.agreements[0].id).toBe('agreement-1');
    });

    it('returns empty list when no agreements exist', async () => {
      mockListAgreements.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/payto/agreements' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).agreements).toEqual([]);
    });

    it('allows MEMBER role access (PAYTO_READ permission)', async () => {
      mockListAgreements.mockResolvedValue([]);

      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/payto/agreements' });
      expect(res.statusCode).toBe(200);
    });
  });

  describe('GET /payto/agreements/:id', () => {
    it('returns a single agreement', async () => {
      mockGetAgreement.mockResolvedValue(mockAgreement);

      const res = await app.inject({ method: 'GET', url: '/payto/agreements/agreement-1' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.agreement.id).toBe('agreement-1');
    });

    it('returns null when agreement not found', async () => {
      mockGetAgreement.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/payto/agreements/nonexistent' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).agreement).toBeNull();
    });
  });

  describe('PATCH /payto/agreements/:id', () => {
    it('updates agreement status', async () => {
      const suspended = { ...mockAgreement, status: 'SUSPENDED' };
      mockUpdateAgreementStatus.mockResolvedValue(suspended);

      const res = await app.inject({
        method: 'PATCH',
        url: '/payto/agreements/agreement-1',
        payload: { status: 'SUSPENDED' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.agreement.status).toBe('SUSPENDED');
    });

    it('rejects MEMBER role (no PAYTO_MANAGE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'PATCH',
        url: '/payto/agreements/agreement-1',
        payload: { status: 'SUSPENDED' },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('POST /payto/agreements/:id/pay', () => {
    it('submits a payment and returns 201', async () => {
      mockSubmitPayment.mockResolvedValue(mockPayment);

      const res = await app.inject({
        method: 'POST',
        url: '/payto/agreements/agreement-1/pay',
        payload: {
          basReturnId: 'bas-1',
          amountCents: 50000,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.payment.id).toBe('payment-1');
      expect(body.payment.amountCents).toBe(50000);
    });

    it('rejects MEMBER role (no PAYTO_MANAGE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: '/payto/agreements/agreement-1/pay',
        payload: { basReturnId: 'bas-1', amountCents: 50000 },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('GET /payto/payments', () => {
    it('returns list of payments', async () => {
      mockListPayments.mockResolvedValue([mockPayment]);

      const res = await app.inject({ method: 'GET', url: '/payto/payments' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.payments).toHaveLength(1);
      expect(body.payments[0].id).toBe('payment-1');
    });

    it('returns empty list when no payments exist', async () => {
      mockListPayments.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/payto/payments' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).payments).toEqual([]);
    });
  });
});
