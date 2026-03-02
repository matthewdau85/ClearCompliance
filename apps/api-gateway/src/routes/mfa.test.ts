// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';

/* ── hoisted mock functions ──────────────────────────────────────────── */

const {
  mockSetupTotp,
  mockVerifyTotpSetup,
  mockVerifyTotpCode,
  mockGetMfaChallenge,
  mockVerifyRecoveryCode,
  mockDisableMfa,
  mockGenerateWebAuthnRegOptions,
  mockVerifyWebAuthnReg,
  mockVerifyWebAuthnAuth,
  mockGenerateAuthResult,
  mockRequireAuth,
  mockJwtVerify,
  mockBcryptCompare,
} = vi.hoisted(() => ({
  mockSetupTotp: vi.fn(),
  mockVerifyTotpSetup: vi.fn(),
  mockVerifyTotpCode: vi.fn(),
  mockGetMfaChallenge: vi.fn(),
  mockVerifyRecoveryCode: vi.fn(),
  mockDisableMfa: vi.fn(),
  mockGenerateWebAuthnRegOptions: vi.fn(),
  mockVerifyWebAuthnReg: vi.fn(),
  mockVerifyWebAuthnAuth: vi.fn(),
  mockGenerateAuthResult: vi.fn(),
  mockRequireAuth: vi.fn(),
  mockJwtVerify: vi.fn(),
  mockBcryptCompare: vi.fn(),
}));

/* ── module mocks ────────────────────────────────────────────────────── */

vi.mock('@clearcompliance/shared', async (importOriginal) => {
  const original = (await importOriginal()) as Record<string, unknown>;
  return {
    ...original,
    loadConfigOrExit: () => ({
      security: {
        jwtSecret: 'test-jwt-secret-at-least-32-chars-long',
        jwtExpiresIn: '15m',
        jwtSecretPrevious: '',
        mfaEncryptionKey: '0123456789abcdef'.repeat(4),
      },
    }),
  };
});

vi.mock('../services/mfaService.js', () => ({
  MfaService: vi.fn().mockImplementation(function () {
    return {
      setupTotp: mockSetupTotp,
      verifyTotpSetup: mockVerifyTotpSetup,
      verifyTotpCode: mockVerifyTotpCode,
      getMfaChallenge: mockGetMfaChallenge,
      verifyRecoveryCode: mockVerifyRecoveryCode,
      disableMfa: mockDisableMfa,
      generateWebAuthnRegistrationOptions: mockGenerateWebAuthnRegOptions,
      verifyWebAuthnRegistration: mockVerifyWebAuthnReg,
      verifyWebAuthnAuth: mockVerifyWebAuthnAuth,
    };
  }),
  MfaError: class MfaError extends Error {
    readonly statusCode = 400;
    constructor(msg: string) {
      super(msg);
      this.name = 'MfaError';
      Object.setPrototypeOf(this, MfaError.prototype);
    }
  },
}));

vi.mock('../services/authService.js', () => ({
  AuthService: vi.fn().mockImplementation(function () {
    return {
      generateAuthResult: mockGenerateAuthResult,
    };
  }),
}));

vi.mock('../middleware/auth.js', () => ({
  requireAuth: mockRequireAuth,
}));

vi.mock('jsonwebtoken', () => ({
  default: { verify: mockJwtVerify, sign: vi.fn() },
}));

vi.mock('bcryptjs', () => ({
  default: { compare: mockBcryptCompare },
}));

/* ── import routes after mocks ───────────────────────────────────────── */

import { mfaRoutes } from './mfa.js';
import { MfaError } from '../services/mfaService.js';

/* ── helpers ─────────────────────────────────────────────────────────── */

const mockPrismaUser = {
  findUnique: vi.fn(),
};

const mockPrisma = {
  user: mockPrismaUser,
  $queryRaw: vi.fn(),
};

function createApp(): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', mockPrisma as any);

  // Fastify error handler for statusCode-bearing errors (e.g. MfaError)
  app.setErrorHandler((error, _request, reply) => {
    const status = (error as any).statusCode ?? 500;
    reply.status(status).send({
      error: status === 400 ? 'Bad Request' : 'Internal Server Error',
      message: error.message,
    });
  });

  app.register(mfaRoutes);
  return app;
}

const defaultAuth = { userId: 'user-1', organisationId: 'org-1', role: 'OWNER' };

const mockAuthTokens = {
  user: { id: 'user-1', email: 'test@example.com', role: 'OWNER', organisationId: 'org-1' },
  organisation: {
    id: 'org-1',
    name: 'Test Org',
    learnModuleEnabled: true,
    wizardCompletedAt: null,
  },
  tokens: { accessToken: 'jwt-access', refreshToken: 'refresh-token' },
};

const validMfaPayload = { sub: 'user-1', purpose: 'mfa', org: 'org-1' };

/* ── tests ───────────────────────────────────────────────────────────── */

describe('MFA Routes', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    mockRequireAuth.mockReturnValue(defaultAuth);
    app = createApp();
    await app.ready();
  });

  // ─── TOTP Setup ─────────────────────────────────────────────────────

  describe('POST /auth/mfa/totp/setup', () => {
    it('returns QR code and secret when MFA not yet enabled', async () => {
      mockPrismaUser.findUnique.mockResolvedValue({
        email: 'test@example.com',
        mfaEnabled: false,
        mfaMethod: null,
      });
      mockSetupTotp.mockResolvedValue({
        secret: 'JBSWY3DPEHPK3PXP',
        qrCodeDataUrl: 'data:image/png;base64,iVBOR...',
        otpauthUrl: 'otpauth://totp/ClearCompliance:test@example.com?secret=JBSWY3DPEHPK3PXP',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/totp/setup',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.secret).toBe('JBSWY3DPEHPK3PXP');
      expect(body.qrCodeDataUrl).toMatch(/^data:image\/png/);
      expect(body.otpauthUrl).toContain('otpauth://totp/');
      expect(mockSetupTotp).toHaveBeenCalledWith('user-1', 'org-1', 'test@example.com');
    });

    it('rejects when MFA is already enabled', async () => {
      mockPrismaUser.findUnique.mockResolvedValue({
        email: 'test@example.com',
        mfaEnabled: true,
        mfaMethod: 'TOTP',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/totp/setup',
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('already enabled');
    });

    it('rejects when user not found', async () => {
      mockPrismaUser.findUnique.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/totp/setup',
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('User not found');
    });
  });

  // ─── TOTP Verify Setup ──────────────────────────────────────────────

  describe('POST /auth/mfa/totp/verify-setup', () => {
    it('returns recovery codes on valid 6-digit code', async () => {
      const recoveryCodes = ['aaaa-bbbb', 'cccc-dddd', 'eeee-ffff', 'gggg-hhhh'];
      mockVerifyTotpSetup.mockResolvedValue(recoveryCodes);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/totp/verify-setup',
        payload: { code: '123456' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.recoveryCodes).toEqual(recoveryCodes);
      expect(body.message).toContain('TOTP MFA enabled');
      expect(mockVerifyTotpSetup).toHaveBeenCalledWith('user-1', '123456');
    });

    it('rejects code shorter than 6 digits (Zod validation)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/totp/verify-setup',
        payload: { code: '123' },
      });

      // Zod parse failure throws, Fastify returns 500 (or 400 depending on error handler)
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });

    it('rejects code longer than 6 digits (Zod validation)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/totp/verify-setup',
        payload: { code: '12345678' },
      });

      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });

    it('rejects missing code field', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/totp/verify-setup',
        payload: {},
      });

      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });

    it('propagates MfaError from service', async () => {
      mockVerifyTotpSetup.mockRejectedValue(new MfaError('Invalid TOTP code'));

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/totp/verify-setup',
        payload: { code: '000000' },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid TOTP code');
    });
  });

  // ─── WebAuthn Register Options ──────────────────────────────────────

  describe('POST /auth/mfa/webauthn/register-options', () => {
    it('returns registration options', async () => {
      mockPrismaUser.findUnique.mockResolvedValue({ email: 'test@example.com' });
      const regOptions = {
        challenge: 'random-challenge-base64',
        rp: { name: 'ClearCompliance', id: 'localhost' },
        user: { id: 'user-1', name: 'test@example.com', displayName: 'test@example.com' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
        timeout: 60000,
        attestation: 'none',
      };
      mockGenerateWebAuthnRegOptions.mockResolvedValue(regOptions);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/webauthn/register-options',
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.challenge).toBe('random-challenge-base64');
      expect(body.rp.name).toBe('ClearCompliance');
      expect(mockGenerateWebAuthnRegOptions).toHaveBeenCalledWith(
        'user-1',
        'org-1',
        'test@example.com',
      );
    });

    it('rejects when user not found', async () => {
      mockPrismaUser.findUnique.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/webauthn/register-options',
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('User not found');
    });
  });

  // ─── WebAuthn Register Verify ───────────────────────────────────────

  describe('POST /auth/mfa/webauthn/register-verify', () => {
    it('returns verified true and recovery codes for first credential', async () => {
      const recoveryCodes = ['aaaa-1111', 'bbbb-2222', 'cccc-3333'];
      mockVerifyWebAuthnReg.mockResolvedValue(recoveryCodes);

      const mockResponse = {
        id: 'credential-id',
        rawId: 'raw-id',
        response: { attestationObject: 'atto', clientDataJSON: 'cdata' },
        type: 'public-key',
      };

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/webauthn/register-verify',
        payload: { response: mockResponse, deviceName: 'My YubiKey' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.verified).toBe(true);
      expect(body.recoveryCodes).toEqual(recoveryCodes);
      expect(body.message).toContain('WebAuthn MFA enabled');
      expect(mockVerifyWebAuthnReg).toHaveBeenCalledWith(
        'user-1',
        'org-1',
        mockResponse,
        'My YubiKey',
      );
    });

    it('returns verified true without recovery codes for additional credential', async () => {
      mockVerifyWebAuthnReg.mockResolvedValue([]);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/webauthn/register-verify',
        payload: { response: { id: 'cred-2' } },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.verified).toBe(true);
      expect(body.recoveryCodes).toBeUndefined();
      expect(body.message).toContain('Additional WebAuthn credential');
    });

    it('accepts request without optional deviceName', async () => {
      mockVerifyWebAuthnReg.mockResolvedValue(['rc-1']);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/webauthn/register-verify',
        payload: { response: { id: 'cred' } },
      });

      expect(res.statusCode).toBe(200);
      expect(mockVerifyWebAuthnReg).toHaveBeenCalledWith(
        'user-1',
        'org-1',
        { id: 'cred' },
        undefined,
      );
    });

    it('passes undefined response to service when field is missing (z.any() accepts undefined)', async () => {
      // z.any() in the schema accepts undefined, so the route passes it through to the service.
      // The MfaService is responsible for rejecting invalid responses.
      mockVerifyWebAuthnReg.mockRejectedValue(new MfaError('Invalid WebAuthn response'));

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/webauthn/register-verify',
        payload: { deviceName: 'Key' },
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid WebAuthn response');
    });
  });

  // ─── MFA Challenge ──────────────────────────────────────────────────

  describe('POST /auth/mfa/challenge', () => {
    it('returns TOTP challenge data for TOTP user', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockGetMfaChallenge.mockResolvedValue({
        method: 'TOTP',
        message: 'Enter your 6-digit code from your authenticator app',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/challenge',
        payload: { mfaSessionToken: 'valid-mfa-jwt' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.method).toBe('TOTP');
      expect(mockGetMfaChallenge).toHaveBeenCalledWith('user-1');
    });

    it('returns WEBAUTHN challenge with options', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockGetMfaChallenge.mockResolvedValue({
        method: 'WEBAUTHN',
        options: {
          challenge: 'auth-challenge',
          allowCredentials: [{ id: 'cred-1', type: 'public-key' }],
        },
      });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/challenge',
        payload: { mfaSessionToken: 'valid-mfa-jwt' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.method).toBe('WEBAUTHN');
      expect(body.options.challenge).toBe('auth-challenge');
    });

    it('rejects invalid MFA session token (jwt.verify throws)', async () => {
      mockJwtVerify.mockImplementation(() => {
        throw new Error('jwt malformed');
      });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/challenge',
        payload: { mfaSessionToken: 'bad-token' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.error).toBe('Unauthorized');
      expect(body.message).toContain('Invalid MFA session');
    });

    it('rejects token with wrong purpose', async () => {
      mockJwtVerify.mockReturnValue({ sub: 'user-1', purpose: 'access' });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/challenge',
        payload: { mfaSessionToken: 'wrong-purpose-jwt' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid token purpose');
    });

    it('rejects missing mfaSessionToken field', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/challenge',
        payload: {},
      });

      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });
  });

  // ─── MFA Verify ─────────────────────────────────────────────────────

  describe('POST /auth/mfa/verify', () => {
    it('returns full auth tokens on valid TOTP code', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockPrismaUser.findUnique.mockResolvedValue({
        mfaMethod: 'TOTP',
        role: 'OWNER',
        organisationId: 'org-1',
        email: 'test@example.com',
      });
      mockVerifyTotpCode.mockResolvedValue(true);
      mockGenerateAuthResult.mockResolvedValue(mockAuthTokens);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/verify',
        payload: { mfaSessionToken: 'valid-mfa-jwt', code: '123456' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.tokens.accessToken).toBe('jwt-access');
      expect(body.tokens.refreshToken).toBe('refresh-token');
      expect(body.user.email).toBe('test@example.com');
      expect(mockVerifyTotpCode).toHaveBeenCalledWith('user-1', '123456');
      expect(mockGenerateAuthResult).toHaveBeenCalledWith(
        'user-1',
        'test@example.com',
        'OWNER',
        'org-1',
      );
    });

    it('returns full auth tokens on valid WebAuthn response', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockPrismaUser.findUnique.mockResolvedValue({
        mfaMethod: 'WEBAUTHN',
        role: 'ADMIN',
        organisationId: 'org-1',
        email: 'admin@example.com',
      });
      const webauthnResponse = {
        id: 'cred-1',
        response: { authenticatorData: 'aa', signature: 'ss' },
      };
      mockVerifyWebAuthnAuth.mockResolvedValue(true);
      mockGenerateAuthResult.mockResolvedValue(mockAuthTokens);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/verify',
        payload: { mfaSessionToken: 'valid-mfa-jwt', webauthnResponse },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.tokens.accessToken).toBe('jwt-access');
      expect(mockVerifyWebAuthnAuth).toHaveBeenCalledWith('user-1', webauthnResponse);
    });

    it('rejects when TOTP verification fails', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockPrismaUser.findUnique.mockResolvedValue({
        mfaMethod: 'TOTP',
        role: 'OWNER',
        organisationId: 'org-1',
        email: 'test@example.com',
      });
      mockVerifyTotpCode.mockResolvedValue(false);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/verify',
        payload: { mfaSessionToken: 'valid-mfa-jwt', code: '000000' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('MFA verification failed');
    });

    it('rejects when WebAuthn verification fails', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockPrismaUser.findUnique.mockResolvedValue({
        mfaMethod: 'WEBAUTHN',
        role: 'OWNER',
        organisationId: 'org-1',
        email: 'test@example.com',
      });
      mockVerifyWebAuthnAuth.mockResolvedValue(false);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/verify',
        payload: { mfaSessionToken: 'valid-mfa-jwt', webauthnResponse: { id: 'x' } },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('MFA verification failed');
    });

    it('rejects expired session token', async () => {
      mockJwtVerify.mockImplementation(() => {
        throw new Error('jwt expired');
      });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/verify',
        payload: { mfaSessionToken: 'expired-jwt', code: '123456' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid or expired MFA session');
    });

    it('rejects token with wrong purpose', async () => {
      mockJwtVerify.mockReturnValue({ sub: 'user-1', purpose: 'access' });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/verify',
        payload: { mfaSessionToken: 'wrong-purpose', code: '123456' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid token purpose');
    });

    it('rejects when user not found after token verification', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockPrismaUser.findUnique.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/verify',
        payload: { mfaSessionToken: 'valid-mfa-jwt', code: '123456' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('User not found');
    });

    it('rejects when no code or webauthnResponse provided for TOTP user', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockPrismaUser.findUnique.mockResolvedValue({
        mfaMethod: 'TOTP',
        role: 'OWNER',
        organisationId: 'org-1',
        email: 'test@example.com',
      });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/verify',
        payload: { mfaSessionToken: 'valid-mfa-jwt' },
      });

      // Neither verification branch runs, verified stays false
      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('MFA verification failed');
    });
  });

  // ─── Recovery Code ──────────────────────────────────────────────────

  describe('POST /auth/mfa/recovery', () => {
    it('returns auth tokens on valid recovery code', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockVerifyRecoveryCode.mockResolvedValue(true);
      mockPrismaUser.findUnique.mockResolvedValue({
        email: 'test@example.com',
        role: 'OWNER',
        organisationId: 'org-1',
      });
      mockGenerateAuthResult.mockResolvedValue(mockAuthTokens);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/recovery',
        payload: { mfaSessionToken: 'valid-mfa-jwt', recoveryCode: 'aaaa-bbbb' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.tokens.accessToken).toBe('jwt-access');
      expect(mockVerifyRecoveryCode).toHaveBeenCalledWith('user-1', 'aaaa-bbbb');
      expect(mockGenerateAuthResult).toHaveBeenCalledWith(
        'user-1',
        'test@example.com',
        'OWNER',
        'org-1',
      );
    });

    it('rejects invalid recovery code', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockVerifyRecoveryCode.mockResolvedValue(false);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/recovery',
        payload: { mfaSessionToken: 'valid-mfa-jwt', recoveryCode: 'wrong-code' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid recovery code');
    });

    it('rejects when user not found after valid recovery code', async () => {
      mockJwtVerify.mockReturnValue(validMfaPayload);
      mockVerifyRecoveryCode.mockResolvedValue(true);
      mockPrismaUser.findUnique.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/recovery',
        payload: { mfaSessionToken: 'valid-mfa-jwt', recoveryCode: 'aaaa-bbbb' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('User not found');
    });

    it('rejects invalid MFA session token', async () => {
      mockJwtVerify.mockImplementation(() => {
        throw new Error('jwt malformed');
      });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/recovery',
        payload: { mfaSessionToken: 'bad-token', recoveryCode: 'aaaa-bbbb' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid MFA session');
    });

    it('rejects token with wrong purpose', async () => {
      mockJwtVerify.mockReturnValue({ sub: 'user-1', purpose: 'refresh' });

      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/recovery',
        payload: { mfaSessionToken: 'wrong-purpose', recoveryCode: 'aaaa-bbbb' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid token purpose');
    });

    it('rejects missing recoveryCode field', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/auth/mfa/recovery',
        payload: { mfaSessionToken: 'valid-mfa-jwt' },
      });

      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });
  });

  // ─── Disable MFA ────────────────────────────────────────────────────

  describe('DELETE /auth/mfa', () => {
    it('disables MFA on valid password', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ passwordHash: '$2a$10$hashedpassword' }]);
      mockBcryptCompare.mockResolvedValue(true);
      mockDisableMfa.mockResolvedValue(undefined);

      const res = await app.inject({
        method: 'DELETE',
        url: '/auth/mfa',
        payload: { password: 'my-current-password' },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.ok).toBe(true);
      expect(body.message).toContain('MFA has been disabled');
      expect(mockDisableMfa).toHaveBeenCalledWith('user-1');
    });

    it('rejects wrong password', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ passwordHash: '$2a$10$hashedpassword' }]);
      mockBcryptCompare.mockResolvedValue(false);

      const res = await app.inject({
        method: 'DELETE',
        url: '/auth/mfa',
        payload: { password: 'wrong-password' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Invalid password');
    });

    it('rejects when user has no password hash', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([{ passwordHash: null }]);

      const res = await app.inject({
        method: 'DELETE',
        url: '/auth/mfa',
        payload: { password: 'any-password' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Cannot verify identity');
    });

    it('rejects when user not found in raw query', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const res = await app.inject({
        method: 'DELETE',
        url: '/auth/mfa',
        payload: { password: 'any-password' },
      });

      expect(res.statusCode).toBe(401);
      const body = JSON.parse(res.body);
      expect(body.message).toContain('Cannot verify identity');
    });

    it('rejects missing password field', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: '/auth/mfa',
        payload: {},
      });

      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });
  });
});
