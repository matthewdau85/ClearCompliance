import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { stpRoutes } from './stp.js';
import { errorHandler } from '../middleware/errorHandler.js';

const mockCreateEmployee = vi.fn();
const mockListEmployees = vi.fn();
const mockGetEmployee = vi.fn();
const mockTerminateEmployee = vi.fn();
const mockCreatePayEvent = vi.fn();
const mockGetPayEvents = vi.fn();
const mockGetPendingEvents = vi.fn();
const mockGetYtdSummary = vi.fn();
const mockCreateFinalisationEvents = vi.fn();
const mockResetYtdTotals = vi.fn();

const mockIsEncryptionAvailable = vi.fn();
const mockStoreEmployeeTFN = vi.fn();
const mockRetrieveEmployeeTFN = vi.fn();
const mockMigrateOrgTFNs = vi.fn();

vi.mock('../services/stpService.js', () => ({
  StpService: vi.fn().mockImplementation(() => ({
    createEmployee: mockCreateEmployee,
    listEmployees: mockListEmployees,
    getEmployee: mockGetEmployee,
    terminateEmployee: mockTerminateEmployee,
    createPayEvent: mockCreatePayEvent,
    getPayEvents: mockGetPayEvents,
    getPendingEvents: mockGetPendingEvents,
    getYtdSummary: mockGetYtdSummary,
    createFinalisationEvents: mockCreateFinalisationEvents,
    resetYtdTotals: mockResetYtdTotals,
  })),
}));

vi.mock('../services/tfnService.js', () => ({
  TfnService: vi.fn().mockImplementation(() => ({
    isEncryptionAvailable: mockIsEncryptionAvailable,
    storeEmployeeTFN: mockStoreEmployeeTFN,
    retrieveEmployeeTFN: mockRetrieveEmployeeTFN,
    migrateOrgTFNs: mockMigrateOrgTFNs,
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
  app.register(stpRoutes);
  return app;
}

const EMP_ID = '00000000-0000-0000-0000-000000000001';

const mockEmployee = {
  id: EMP_ID,
  employeeNumber: 'E001',
  givenName: 'John',
  familyName: 'Doe',
  startDate: '2025-01-01',
  isActive: true,
};

const mockPayEventResult = {
  id: 'event-1',
  employeeId: EMP_ID,
  eventType: 'PAYROLL',
  periodStart: '2026-01-01',
  periodEnd: '2026-01-15',
  paymentDate: '2026-01-15',
  grossPayCents: 500000,
  taxWithheldCents: 100000,
  status: 'PENDING',
};

describe('STP Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockIsEncryptionAvailable.mockReturnValue(true);
    app = createApp();
    await app.ready();
  });

  // ---- Employee CRUD ----

  describe('POST /stp/employees', () => {
    it('creates a new employee and returns 201', async () => {
      mockCreateEmployee.mockResolvedValue(mockEmployee);

      const res = await app.inject({
        method: 'POST',
        url: '/stp/employees',
        payload: {
          employeeNumber: 'E001',
          givenName: 'John',
          familyName: 'Doe',
          startDate: '2025-01-01',
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.employee.id).toBe(EMP_ID);
      expect(body.employee.givenName).toBe('John');
    });

    it('returns 400 when service throws error', async () => {
      mockCreateEmployee.mockRejectedValue(new Error('Duplicate employee number'));

      const res = await app.inject({
        method: 'POST',
        url: '/stp/employees',
        payload: {
          employeeNumber: 'E001',
          givenName: 'John',
          familyName: 'Doe',
          startDate: '2025-01-01',
        },
      });

      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).error).toBe('Duplicate employee number');
    });

    it('rejects MEMBER role (no BAS_PREPARE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: '/stp/employees',
        payload: {
          employeeNumber: 'E001',
          givenName: 'John',
          familyName: 'Doe',
          startDate: '2025-01-01',
        },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('GET /stp/employees', () => {
    it('returns list of employees', async () => {
      mockListEmployees.mockResolvedValue([mockEmployee]);

      const res = await app.inject({ method: 'GET', url: '/stp/employees' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.employees).toHaveLength(1);
      expect(body.employees[0].givenName).toBe('John');
    });

    it('returns empty list when no employees', async () => {
      mockListEmployees.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/stp/employees' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).employees).toEqual([]);
    });
  });

  describe('GET /stp/employees/:id', () => {
    it('returns a single employee', async () => {
      mockGetEmployee.mockResolvedValue(mockEmployee);

      const res = await app.inject({ method: 'GET', url: '/stp/employees/emp-1' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).employee.id).toBe(EMP_ID);
    });

    it('returns 404 when employee not found', async () => {
      mockGetEmployee.mockResolvedValue(null);

      const res = await app.inject({ method: 'GET', url: '/stp/employees/nonexistent' });
      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).error).toBe('Employee not found');
    });
  });

  describe('POST /stp/employees/:id/terminate', () => {
    it('terminates an employee', async () => {
      const terminated = { ...mockEmployee, isActive: false };
      mockTerminateEmployee.mockResolvedValue(terminated);

      const res = await app.inject({
        method: 'POST',
        url: '/stp/employees/emp-1/terminate',
        payload: { cessationReason: 'VOLUNTARY', endDate: '2026-01-31' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.employee.isActive).toBe(false);
    });

    it('returns 400 when termination fails', async () => {
      mockTerminateEmployee.mockRejectedValue(new Error('Employee already terminated'));

      const res = await app.inject({
        method: 'POST',
        url: '/stp/employees/emp-1/terminate',
        payload: { cessationReason: 'VOLUNTARY', endDate: '2026-01-31' },
      });

      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).error).toBe('Employee already terminated');
    });

    it('rejects MEMBER role (no BAS_PREPARE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: '/stp/employees/emp-1/terminate',
        payload: { cessationReason: 'VOLUNTARY', endDate: '2026-01-31' },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  // ---- Pay Events ----

  describe('POST /stp/pay-events', () => {
    it('creates a pay event and returns 201', async () => {
      mockCreatePayEvent.mockResolvedValue(mockPayEventResult);

      const res = await app.inject({
        method: 'POST',
        url: '/stp/pay-events',
        payload: {
          employeeId: EMP_ID,
          periodStart: '2026-01-01',
          periodEnd: '2026-01-15',
          paymentDate: '2026-01-15',
          grossPayCents: 500000,
          taxWithheldCents: 100000,
        },
      });

      expect(res.statusCode).toBe(201);
      const body = JSON.parse(res.body);
      expect(body.event.id).toBe('event-1');
      expect(body.event.grossPayCents).toBe(500000);
    });

    it('returns 400 when pay event creation fails', async () => {
      mockCreatePayEvent.mockRejectedValue(new Error('Employee not active'));

      const res = await app.inject({
        method: 'POST',
        url: '/stp/pay-events',
        payload: {
          employeeId: EMP_ID,
          periodStart: '2026-01-01',
          periodEnd: '2026-01-15',
          paymentDate: '2026-01-15',
          grossPayCents: 500000,
          taxWithheldCents: 100000,
        },
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /stp/pay-events/:employeeId', () => {
    it('returns pay events for an employee', async () => {
      mockGetPayEvents.mockResolvedValue([mockPayEventResult]);

      const res = await app.inject({
        method: 'GET',
        url: '/stp/pay-events/emp-1',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.events).toHaveLength(1);
    });

    it('returns empty list when no pay events', async () => {
      mockGetPayEvents.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/stp/pay-events/emp-1' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).events).toEqual([]);
    });
  });

  describe('GET /stp/pending-events', () => {
    it('returns pending STP events', async () => {
      mockGetPendingEvents.mockResolvedValue([mockPayEventResult]);

      const res = await app.inject({ method: 'GET', url: '/stp/pending-events' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).events).toHaveLength(1);
    });
  });

  // ---- YTD & Finalisation ----

  describe('GET /stp/ytd-summary', () => {
    it('returns YTD summary', async () => {
      const summary = [{ employeeId: 'emp-1', ytdGrossCents: 500000, ytdPaygwCents: 100000 }];
      mockGetYtdSummary.mockResolvedValue(summary);

      const res = await app.inject({ method: 'GET', url: '/stp/ytd-summary' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.summary).toHaveLength(1);
    });
  });

  describe('POST /stp/finalise', () => {
    it('creates finalisation events', async () => {
      mockCreateFinalisationEvents.mockResolvedValue(5);

      const res = await app.inject({
        method: 'POST',
        url: '/stp/finalise',
        payload: { financialYearEnd: '2026-06-30' },
      });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).finalisedCount).toBe(5);
    });

    it('rejects MEMBER role (no BAS_LODGE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({
        method: 'POST',
        url: '/stp/finalise',
        payload: { financialYearEnd: '2026-06-30' },
      });

      expect(res.statusCode).toBe(403);
    });
  });

  describe('POST /stp/ytd-reset', () => {
    it('resets YTD totals', async () => {
      mockResetYtdTotals.mockResolvedValue(10);

      const res = await app.inject({ method: 'POST', url: '/stp/ytd-reset' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).resetCount).toBe(10);
    });

    it('rejects MEMBER role (no BAS_LODGE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'POST', url: '/stp/ytd-reset' });
      expect(res.statusCode).toBe(403);
    });
  });

  // ---- TFN Security ----

  describe('POST /stp/employees/:id/tfn', () => {
    it('stores encrypted TFN', async () => {
      mockStoreEmployeeTFN.mockResolvedValue({ masked: '***456789' });

      const res = await app.inject({
        method: 'POST',
        url: '/stp/employees/emp-1/tfn',
        payload: { tfn: '123456789' },
      });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).masked).toBe('***456789');
    });

    it('returns 503 when encryption is not available', async () => {
      mockIsEncryptionAvailable.mockReturnValue(false);

      // Need a fresh app because TfnService is constructed at registration time
      const freshApp = createApp();
      await freshApp.ready();

      const res = await freshApp.inject({
        method: 'POST',
        url: '/stp/employees/emp-1/tfn',
        payload: { tfn: '123456789' },
      });

      expect(res.statusCode).toBe(503);
      expect(JSON.parse(res.body).error).toBe('TFN encryption not configured');
    });

    it('returns 400 when store fails', async () => {
      mockStoreEmployeeTFN.mockRejectedValue(new Error('Invalid TFN format'));

      const res = await app.inject({
        method: 'POST',
        url: '/stp/employees/emp-1/tfn',
        payload: { tfn: 'bad' },
      });

      expect(res.statusCode).toBe(400);
      expect(JSON.parse(res.body).error).toBe('Invalid TFN format');
    });
  });

  describe('GET /stp/employees/:id/tfn', () => {
    it('retrieves decrypted TFN', async () => {
      mockRetrieveEmployeeTFN.mockResolvedValue('123456789');

      const res = await app.inject({
        method: 'GET',
        url: '/stp/employees/emp-1/tfn?reason=payroll+processing',
      });

      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).tfn).toBe('123456789');
    });

    it('returns 503 when encryption is not available', async () => {
      mockIsEncryptionAvailable.mockReturnValue(false);

      const freshApp = createApp();
      await freshApp.ready();

      const res = await freshApp.inject({
        method: 'GET',
        url: '/stp/employees/emp-1/tfn?reason=audit',
      });

      expect(res.statusCode).toBe(503);
    });

    it('returns 404 when TFN not found', async () => {
      mockRetrieveEmployeeTFN.mockRejectedValue(new Error('TFN not found'));

      const res = await app.inject({
        method: 'GET',
        url: '/stp/employees/emp-1/tfn?reason=audit',
      });

      expect(res.statusCode).toBe(404);
      expect(JSON.parse(res.body).error).toBe('TFN not found');
    });
  });

  describe('POST /stp/tfn-migrate', () => {
    it('migrates TFNs to encrypted storage', async () => {
      mockMigrateOrgTFNs.mockResolvedValue(3);

      const ownerApp = createApp('OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({ method: 'POST', url: '/stp/tfn-migrate' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).migratedCount).toBe(3);
    });

    it('returns 503 when encryption is not available', async () => {
      mockIsEncryptionAvailable.mockReturnValue(false);

      const ownerApp = createApp('OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({ method: 'POST', url: '/stp/tfn-migrate' });
      expect(res.statusCode).toBe(503);
    });

    it('rejects MEMBER role (no ORG_SETTINGS_MANAGE permission)', async () => {
      const memberApp = createApp('MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'POST', url: '/stp/tfn-migrate' });
      expect(res.statusCode).toBe(403);
    });
  });
});
