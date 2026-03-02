// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { PrismaClient } from '@prisma/client';

// ─── Hoisted mocks ──────────────────────────────────────────────────────────

const mockOtplib = vi.hoisted(() => ({
  generateSecret: vi.fn(() => 'MOCK_SECRET'),
  generateURI: vi.fn(
    () => 'otpauth://totp/ClearCompliance:user@test.com?secret=MOCK_SECRET&issuer=ClearCompliance',
  ),
  verifySync: vi.fn(() => ({ valid: true })),
}));

const mockQRCode = vi.hoisted(() => ({
  toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,mock')),
}));

const mockWebAuthn = vi.hoisted(() => ({
  generateRegistrationOptions: vi.fn(() =>
    Promise.resolve({
      challenge: 'mock-reg-challenge',
      rp: { name: 'ClearCompliance', id: 'localhost' },
      user: { id: 'user-1', name: 'user@test.com', displayName: 'user@test.com' },
      pubKeyCredParams: [],
      excludeCredentials: [],
    }),
  ),
  verifyRegistrationResponse: vi.fn(() =>
    Promise.resolve({
      verified: true,
      registrationInfo: {
        credential: {
          id: 'cred-id-1',
          publicKey: new Uint8Array([1, 2, 3, 4]),
          counter: 0,
        },
      },
    }),
  ),
  generateAuthenticationOptions: vi.fn(() =>
    Promise.resolve({
      challenge: 'mock-auth-challenge',
      allowCredentials: [{ id: 'cred-id-1', transports: ['usb'] }],
    }),
  ),
  verifyAuthenticationResponse: vi.fn(() =>
    Promise.resolve({
      verified: true,
      authenticationInfo: { newCounter: 1 },
    }),
  ),
}));

const mockBcrypt = vi.hoisted(() => ({
  hash: vi.fn(() => Promise.resolve('$2a$mock_hash')),
  compare: vi.fn(() => Promise.resolve(true)),
}));

vi.mock('otplib', () => mockOtplib);
vi.mock('qrcode', () => ({ default: mockQRCode, ...mockQRCode }));
vi.mock('@simplewebauthn/server', () => mockWebAuthn);
vi.mock('bcryptjs', () => ({ default: mockBcrypt, ...mockBcrypt }));

// ─── Import after mocks ─────────────────────────────────────────────────────

import { MfaService, MfaError } from './mfaService.js';

// ─── Constants ───────────────────────────────────────────────────────────────

const ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const RP_ID = 'localhost';
const RP_NAME = 'ClearCompliance';
const RP_ORIGIN = 'http://localhost:5173';

const USER_ID = 'user-1';
const ORG_ID = 'org-1';
const EMAIL = 'user@test.com';

// ─── Mock Prisma factory ────────────────────────────────────────────────────

function createMockPrisma(overrides?: {
  mfaSecret?: Record<string, ReturnType<typeof vi.fn>>;
  mfaRecoveryCode?: Record<string, ReturnType<typeof vi.fn>>;
  webAuthnCredential?: Record<string, ReturnType<typeof vi.fn>>;
  user?: Record<string, ReturnType<typeof vi.fn>>;
  $transaction?: ReturnType<typeof vi.fn>;
}): PrismaClient {
  return {
    mfaSecret: {
      deleteMany: overrides?.mfaSecret?.deleteMany ?? vi.fn().mockResolvedValue({ count: 0 }),
      create: overrides?.mfaSecret?.create ?? vi.fn().mockResolvedValue({}),
      findUnique: overrides?.mfaSecret?.findUnique ?? vi.fn().mockResolvedValue(null),
      update: overrides?.mfaSecret?.update ?? vi.fn().mockResolvedValue({}),
    },
    mfaRecoveryCode: {
      create: overrides?.mfaRecoveryCode?.create ?? vi.fn().mockResolvedValue({}),
      findMany: overrides?.mfaRecoveryCode?.findMany ?? vi.fn().mockResolvedValue([]),
      deleteMany: overrides?.mfaRecoveryCode?.deleteMany ?? vi.fn().mockResolvedValue({ count: 0 }),
      update: overrides?.mfaRecoveryCode?.update ?? vi.fn().mockResolvedValue({}),
    },
    webAuthnCredential: {
      findMany: overrides?.webAuthnCredential?.findMany ?? vi.fn().mockResolvedValue([]),
      create: overrides?.webAuthnCredential?.create ?? vi.fn().mockResolvedValue({}),
      findUnique: overrides?.webAuthnCredential?.findUnique ?? vi.fn().mockResolvedValue(null),
      update: overrides?.webAuthnCredential?.update ?? vi.fn().mockResolvedValue({}),
      deleteMany:
        overrides?.webAuthnCredential?.deleteMany ?? vi.fn().mockResolvedValue({ count: 0 }),
    },
    user: {
      findUnique: overrides?.user?.findUnique ?? vi.fn().mockResolvedValue(null),
      updateMany: overrides?.user?.updateMany ?? vi.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: overrides?.$transaction ?? vi.fn().mockResolvedValue(undefined),
  } as unknown as PrismaClient;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Create an encrypted mfaSecret record fixture using the real service encrypt method. */
function makeEncryptedSecret(service: MfaService, secret = 'MOCK_SECRET') {
  // Access the private encrypt method via prototype trick
  const encrypted = (service as any).encrypt(secret);
  return {
    userId: USER_ID,
    organisationId: ORG_ID,
    encryptedSecret: encrypted.ciphertext,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
    verified: true,
  };
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('MfaService', () => {
  let service: MfaService;
  let prisma: PrismaClient;

  beforeEach(() => {
    vi.clearAllMocks();
    // Clear static challenge map between tests
    (MfaService as any).webauthnChallenges.clear();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TOTP Setup
  // ═══════════════════════════════════════════════════════════════════════════

  describe('TOTP Setup', () => {
    it('setupTotp — deletes unverified secrets, creates encrypted secret, returns setup data', async () => {
      const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
      const create = vi.fn().mockResolvedValue({});
      prisma = createMockPrisma({
        mfaSecret: { deleteMany, create },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const result = await service.setupTotp(USER_ID, ORG_ID, EMAIL);

      // Deleted unverified secrets first
      expect(deleteMany).toHaveBeenCalledWith({
        where: { userId: USER_ID, verified: false },
      });

      // Created encrypted secret
      expect(create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: USER_ID,
          organisationId: ORG_ID,
          encryptedSecret: expect.any(String),
          iv: expect.any(String),
          authTag: expect.any(String),
          verified: false,
        }),
      });

      // Returns setup data
      expect(result.secret).toBe('MOCK_SECRET');
      expect(result.qrCodeDataUrl).toBe('data:image/png;base64,mock');
      expect(result.otpauthUrl).toContain('otpauth://');

      // otplib was called correctly
      expect(mockOtplib.generateSecret).toHaveBeenCalled();
      expect(mockOtplib.generateURI).toHaveBeenCalledWith({
        issuer: 'ClearCompliance',
        label: EMAIL,
        secret: 'MOCK_SECRET',
      });
      expect(mockQRCode.toDataURL).toHaveBeenCalled();
    });

    it('verifyTotpSetup with valid code — marks verified, enables MFA, returns 8 recovery codes', async () => {
      const encryptedFixture = (() => {
        // Create a temporary service to use its encrypt
        const tmpService = new MfaService(
          createMockPrisma(),
          ENCRYPTION_KEY,
          RP_ID,
          RP_NAME,
          RP_ORIGIN,
        );
        return makeEncryptedSecret(tmpService, 'MOCK_SECRET');
      })();
      // Mark as unverified for setup flow
      encryptedFixture.verified = false;

      const $transaction = vi.fn().mockResolvedValue(undefined);
      prisma = createMockPrisma({
        mfaSecret: {
          findUnique: vi.fn().mockResolvedValue(encryptedFixture),
        },
        $transaction,
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockOtplib.verifySync.mockReturnValue({ valid: true });

      const codes = await service.verifyTotpSetup(USER_ID, '123456');

      // Returns 8 recovery codes
      expect(codes).toHaveLength(8);
      codes.forEach((code: string) => {
        expect(code).toMatch(/^[0-9A-F]{10}$/);
      });

      // $transaction called with array of operations
      expect($transaction).toHaveBeenCalledTimes(1);
      const txArg = $transaction.mock.calls[0][0];
      // Should be an array: [mfaSecret.update, user.updateMany, 8x mfaRecoveryCode.create]
      expect(Array.isArray(txArg)).toBe(true);
      expect(txArg.length).toBe(10); // 1 + 1 + 8

      // bcrypt.hash was called 8 times for recovery codes
      expect(mockBcrypt.hash).toHaveBeenCalledTimes(8);
    });

    it('verifyTotpSetup with invalid code — throws MfaError', async () => {
      const tmpService = new MfaService(
        createMockPrisma(),
        ENCRYPTION_KEY,
        RP_ID,
        RP_NAME,
        RP_ORIGIN,
      );
      const encryptedFixture = makeEncryptedSecret(tmpService, 'MOCK_SECRET');
      encryptedFixture.verified = false;

      prisma = createMockPrisma({
        mfaSecret: {
          findUnique: vi.fn().mockResolvedValue(encryptedFixture),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockOtplib.verifySync.mockReturnValue({ valid: false });

      await expect(service.verifyTotpSetup(USER_ID, '000000')).rejects.toThrow(MfaError);
      await expect(service.verifyTotpSetup(USER_ID, '000000')).rejects.toThrow('Invalid TOTP code');
    });

    it('verifyTotpSetup when no secret exists — throws MfaError', async () => {
      prisma = createMockPrisma({
        mfaSecret: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      await expect(service.verifyTotpSetup(USER_ID, '123456')).rejects.toThrow(MfaError);
      await expect(service.verifyTotpSetup(USER_ID, '123456')).rejects.toThrow(
        'No TOTP secret found',
      );
    });

    it('verifyTotpSetup when already verified — throws MfaError', async () => {
      prisma = createMockPrisma({
        mfaSecret: {
          findUnique: vi.fn().mockResolvedValue({
            userId: USER_ID,
            organisationId: ORG_ID,
            encryptedSecret: 'whatever',
            iv: 'whatever',
            authTag: 'whatever',
            verified: true,
          }),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      await expect(service.verifyTotpSetup(USER_ID, '123456')).rejects.toThrow(MfaError);
      await expect(service.verifyTotpSetup(USER_ID, '123456')).rejects.toThrow(
        'TOTP is already verified',
      );
    });

    it('verifyTotpCode valid — returns true', async () => {
      const tmpService = new MfaService(
        createMockPrisma(),
        ENCRYPTION_KEY,
        RP_ID,
        RP_NAME,
        RP_ORIGIN,
      );
      const encryptedFixture = makeEncryptedSecret(tmpService, 'MOCK_SECRET');

      prisma = createMockPrisma({
        mfaSecret: {
          findUnique: vi.fn().mockResolvedValue(encryptedFixture),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockOtplib.verifySync.mockReturnValue({ valid: true });

      const result = await service.verifyTotpCode(USER_ID, '123456');
      expect(result).toBe(true);
    });

    it('verifyTotpCode invalid — returns false', async () => {
      const tmpService = new MfaService(
        createMockPrisma(),
        ENCRYPTION_KEY,
        RP_ID,
        RP_NAME,
        RP_ORIGIN,
      );
      const encryptedFixture = makeEncryptedSecret(tmpService, 'MOCK_SECRET');

      prisma = createMockPrisma({
        mfaSecret: {
          findUnique: vi.fn().mockResolvedValue(encryptedFixture),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockOtplib.verifySync.mockReturnValue({ valid: false });

      const result = await service.verifyTotpCode(USER_ID, '000000');
      expect(result).toBe(false);
    });

    it('verifyTotpCode not configured — throws MfaError', async () => {
      prisma = createMockPrisma({
        mfaSecret: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      await expect(service.verifyTotpCode(USER_ID, '123456')).rejects.toThrow(MfaError);
      await expect(service.verifyTotpCode(USER_ID, '123456')).rejects.toThrow(
        'TOTP is not configured',
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // WebAuthn Registration
  // ═══════════════════════════════════════════════════════════════════════════

  describe('WebAuthn Registration', () => {
    it('generateWebAuthnRegistrationOptions — returns options, excludes existing credentials', async () => {
      const existingCreds = [{ credentialId: 'existing-cred-1', transports: ['usb'] }];
      prisma = createMockPrisma({
        webAuthnCredential: {
          findMany: vi.fn().mockResolvedValue(existingCreds),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const options = await service.generateWebAuthnRegistrationOptions(USER_ID, ORG_ID, EMAIL);

      expect(options.challenge).toBe('mock-reg-challenge');
      expect(mockWebAuthn.generateRegistrationOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          rpName: RP_NAME,
          rpID: RP_ID,
          userName: EMAIL,
          excludeCredentials: [{ id: 'existing-cred-1', transports: ['usb'] }],
        }),
      );

      // Challenge stored in static map
      const stored = (MfaService as any).webauthnChallenges.get(USER_ID);
      expect(stored).toBeDefined();
      expect(stored.challenge).toBe('mock-reg-challenge');
      expect(stored.expiresAt).toBeGreaterThan(Date.now());
    });

    it('verifyWebAuthnRegistration first credential — stores credential, enables MFA, returns recovery codes', async () => {
      // Set up a valid challenge
      (MfaService as any).webauthnChallenges.set(USER_ID, {
        challenge: 'mock-reg-challenge',
        expiresAt: Date.now() + 300000,
      });

      const createCred = vi.fn().mockResolvedValue({});
      const $transaction = vi.fn().mockResolvedValue(undefined);
      prisma = createMockPrisma({
        webAuthnCredential: { create: createCred },
        user: {
          findUnique: vi.fn().mockResolvedValue({ mfaEnabled: false }),
        },
        $transaction,
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockWebAuthn.verifyRegistrationResponse.mockResolvedValue({
        verified: true,
        registrationInfo: {
          credential: {
            id: 'cred-id-1',
            publicKey: new Uint8Array([1, 2, 3, 4]),
            counter: 0,
          },
        },
      });

      const mockResponse = {
        id: 'cred-id-1',
        rawId: 'cred-id-1',
        type: 'public-key',
        response: {
          clientDataJSON: 'mock',
          attestationObject: 'mock',
          transports: ['usb'],
        },
      };

      const codes = await service.verifyWebAuthnRegistration(
        USER_ID,
        ORG_ID,
        mockResponse as any,
        'My YubiKey',
      );

      // Credential stored
      expect(createCred).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: USER_ID,
          organisationId: ORG_ID,
          credentialId: 'cred-id-1',
          credentialPublicKey: expect.any(String),
          counter: 0,
          deviceName: 'My YubiKey',
          transports: ['usb'],
        }),
      });

      // MFA enabled + recovery codes generated
      expect(codes).toHaveLength(8);
      codes.forEach((code: string) => {
        expect(code).toMatch(/^[0-9A-F]{10}$/);
      });

      // $transaction called (user.updateMany + 8 recovery code creates)
      expect($transaction).toHaveBeenCalledTimes(1);
      const txArg = $transaction.mock.calls[0][0];
      expect(Array.isArray(txArg)).toBe(true);
      expect(txArg.length).toBe(9); // 1 user.updateMany + 8 recovery codes

      // Challenge cleaned up
      expect((MfaService as any).webauthnChallenges.has(USER_ID)).toBe(false);
    });

    it('verifyWebAuthnRegistration additional credential — stores but does not re-enable, returns empty array', async () => {
      (MfaService as any).webauthnChallenges.set(USER_ID, {
        challenge: 'mock-reg-challenge',
        expiresAt: Date.now() + 300000,
      });

      const createCred = vi.fn().mockResolvedValue({});
      const $transaction = vi.fn().mockResolvedValue(undefined);
      prisma = createMockPrisma({
        webAuthnCredential: { create: createCred },
        user: {
          findUnique: vi.fn().mockResolvedValue({ mfaEnabled: true }),
        },
        $transaction,
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockWebAuthn.verifyRegistrationResponse.mockResolvedValue({
        verified: true,
        registrationInfo: {
          credential: {
            id: 'cred-id-2',
            publicKey: new Uint8Array([5, 6, 7, 8]),
            counter: 0,
          },
        },
      });

      const mockResponse = {
        id: 'cred-id-2',
        rawId: 'cred-id-2',
        type: 'public-key',
        response: {
          clientDataJSON: 'mock',
          attestationObject: 'mock',
          transports: ['internal'],
        },
      };

      const codes = await service.verifyWebAuthnRegistration(USER_ID, ORG_ID, mockResponse as any);

      // Credential still stored
      expect(createCred).toHaveBeenCalled();

      // No recovery codes — MFA already enabled
      expect(codes).toEqual([]);

      // $transaction NOT called (no MFA enable needed)
      expect($transaction).not.toHaveBeenCalled();
    });

    it('verifyWebAuthnRegistration expired challenge — throws MfaError', async () => {
      (MfaService as any).webauthnChallenges.set(USER_ID, {
        challenge: 'expired-challenge',
        expiresAt: Date.now() - 1000, // expired
      });

      prisma = createMockPrisma();
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const mockResponse = {
        id: 'cred-id-1',
        rawId: 'cred-id-1',
        type: 'public-key',
        response: { clientDataJSON: 'mock', attestationObject: 'mock' },
      };

      await expect(
        service.verifyWebAuthnRegistration(USER_ID, ORG_ID, mockResponse as any),
      ).rejects.toThrow(MfaError);
      await expect(
        service.verifyWebAuthnRegistration(USER_ID, ORG_ID, mockResponse as any),
      ).rejects.toThrow('challenge expired');
    });

    it('verifyWebAuthnRegistration failed verification — throws MfaError', async () => {
      (MfaService as any).webauthnChallenges.set(USER_ID, {
        challenge: 'mock-reg-challenge',
        expiresAt: Date.now() + 300000,
      });

      prisma = createMockPrisma();
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockWebAuthn.verifyRegistrationResponse.mockResolvedValue({
        verified: false,
        registrationInfo: null,
      });

      const mockResponse = {
        id: 'cred-id-1',
        rawId: 'cred-id-1',
        type: 'public-key',
        response: { clientDataJSON: 'mock', attestationObject: 'mock' },
      };

      await expect(
        service.verifyWebAuthnRegistration(USER_ID, ORG_ID, mockResponse as any),
      ).rejects.toThrow(MfaError);
      await expect(
        // Re-set challenge since previous call deleted it
        (() => {
          (MfaService as any).webauthnChallenges.set(USER_ID, {
            challenge: 'mock-reg-challenge',
            expiresAt: Date.now() + 300000,
          });
          return service.verifyWebAuthnRegistration(USER_ID, ORG_ID, mockResponse as any);
        })(),
      ).rejects.toThrow('verification failed');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // WebAuthn Authentication
  // ═══════════════════════════════════════════════════════════════════════════

  describe('WebAuthn Authentication', () => {
    it('generateWebAuthnAuthOptions — returns options for registered credentials', async () => {
      const credentials = [
        { credentialId: 'cred-1', transports: ['usb'] },
        { credentialId: 'cred-2', transports: ['internal'] },
      ];
      prisma = createMockPrisma({
        webAuthnCredential: {
          findMany: vi.fn().mockResolvedValue(credentials),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const options = await service.generateWebAuthnAuthOptions(USER_ID);

      expect(options.challenge).toBe('mock-auth-challenge');
      expect(mockWebAuthn.generateAuthenticationOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          rpID: RP_ID,
          allowCredentials: [
            { id: 'cred-1', transports: ['usb'] },
            { id: 'cred-2', transports: ['internal'] },
          ],
          userVerification: 'preferred',
        }),
      );

      // Challenge stored
      const stored = (MfaService as any).webauthnChallenges.get(USER_ID);
      expect(stored.challenge).toBe('mock-auth-challenge');
    });

    it('generateWebAuthnAuthOptions no credentials — throws MfaError', async () => {
      prisma = createMockPrisma({
        webAuthnCredential: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      await expect(service.generateWebAuthnAuthOptions(USER_ID)).rejects.toThrow(MfaError);
      await expect(service.generateWebAuthnAuthOptions(USER_ID)).rejects.toThrow(
        'No WebAuthn credentials registered',
      );
    });

    it('verifyWebAuthnAuth valid — returns true, updates counter', async () => {
      (MfaService as any).webauthnChallenges.set(USER_ID, {
        challenge: 'mock-auth-challenge',
        expiresAt: Date.now() + 300000,
      });

      const updateCred = vi.fn().mockResolvedValue({});
      prisma = createMockPrisma({
        webAuthnCredential: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'db-row-id',
            userId: USER_ID,
            credentialId: 'cred-id-1',
            credentialPublicKey: Buffer.from([1, 2, 3, 4]).toString('base64url'),
            counter: 0,
            transports: ['usb'],
          }),
          update: updateCred,
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockWebAuthn.verifyAuthenticationResponse.mockResolvedValue({
        verified: true,
        authenticationInfo: { newCounter: 1 },
      });

      const mockResponse = {
        id: 'cred-id-1',
        rawId: 'cred-id-1',
        type: 'public-key',
        response: {
          clientDataJSON: 'mock',
          authenticatorData: 'mock',
          signature: 'mock',
        },
      };

      const result = await service.verifyWebAuthnAuth(USER_ID, mockResponse as any);

      expect(result).toBe(true);

      // Counter updated
      expect(updateCred).toHaveBeenCalledWith({
        where: { id: 'db-row-id' },
        data: { counter: 1 },
      });

      // Challenge cleaned up
      expect((MfaService as any).webauthnChallenges.has(USER_ID)).toBe(false);
    });

    it('verifyWebAuthnAuth invalid — returns false', async () => {
      (MfaService as any).webauthnChallenges.set(USER_ID, {
        challenge: 'mock-auth-challenge',
        expiresAt: Date.now() + 300000,
      });

      prisma = createMockPrisma({
        webAuthnCredential: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'db-row-id',
            userId: USER_ID,
            credentialId: 'cred-id-1',
            credentialPublicKey: Buffer.from([1, 2, 3, 4]).toString('base64url'),
            counter: 0,
            transports: ['usb'],
          }),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockWebAuthn.verifyAuthenticationResponse.mockResolvedValue({
        verified: false,
        authenticationInfo: { newCounter: 0 },
      });

      const mockResponse = {
        id: 'cred-id-1',
        rawId: 'cred-id-1',
        type: 'public-key',
        response: {
          clientDataJSON: 'mock',
          authenticatorData: 'mock',
          signature: 'mock',
        },
      };

      const result = await service.verifyWebAuthnAuth(USER_ID, mockResponse as any);
      expect(result).toBe(false);
    });

    it('verifyWebAuthnAuth expired challenge — throws MfaError', async () => {
      (MfaService as any).webauthnChallenges.set(USER_ID, {
        challenge: 'expired-challenge',
        expiresAt: Date.now() - 1000,
      });

      prisma = createMockPrisma();
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const mockResponse = {
        id: 'cred-id-1',
        rawId: 'cred-id-1',
        type: 'public-key',
        response: {
          clientDataJSON: 'mock',
          authenticatorData: 'mock',
          signature: 'mock',
        },
      };

      await expect(service.verifyWebAuthnAuth(USER_ID, mockResponse as any)).rejects.toThrow(
        MfaError,
      );
      await expect(
        (() => {
          // Re-set expired challenge for second assertion
          (MfaService as any).webauthnChallenges.set(USER_ID, {
            challenge: 'expired-challenge',
            expiresAt: Date.now() - 1000,
          });
          return service.verifyWebAuthnAuth(USER_ID, mockResponse as any);
        })(),
      ).rejects.toThrow('challenge expired');
    });

    it('verifyWebAuthnAuth unknown credential — throws MfaError', async () => {
      (MfaService as any).webauthnChallenges.set(USER_ID, {
        challenge: 'mock-auth-challenge',
        expiresAt: Date.now() + 300000,
      });

      prisma = createMockPrisma({
        webAuthnCredential: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const mockResponse = {
        id: 'unknown-cred',
        rawId: 'unknown-cred',
        type: 'public-key',
        response: {
          clientDataJSON: 'mock',
          authenticatorData: 'mock',
          signature: 'mock',
        },
      };

      await expect(service.verifyWebAuthnAuth(USER_ID, mockResponse as any)).rejects.toThrow(
        MfaError,
      );
      await expect(
        (() => {
          (MfaService as any).webauthnChallenges.set(USER_ID, {
            challenge: 'mock-auth-challenge',
            expiresAt: Date.now() + 300000,
          });
          return service.verifyWebAuthnAuth(USER_ID, mockResponse as any);
        })(),
      ).rejects.toThrow('Unknown credential');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Recovery Codes
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Recovery Codes', () => {
    it('verifyRecoveryCode valid unused — marks used, returns true', async () => {
      const updateCode = vi.fn().mockResolvedValue({});
      prisma = createMockPrisma({
        mfaRecoveryCode: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'rc-1', codeHash: '$2a$mock_hash', usedAt: null },
            { id: 'rc-2', codeHash: '$2a$mock_hash_2', usedAt: null },
          ]),
          update: updateCode,
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockBcrypt.compare.mockResolvedValue(true);

      const result = await service.verifyRecoveryCode(USER_ID, 'ABCDEF1234');

      expect(result).toBe(true);
      // Marks the first matching code as used
      expect(updateCode).toHaveBeenCalledWith({
        where: { id: 'rc-1' },
        data: { usedAt: expect.any(Date) },
      });
    });

    it('verifyRecoveryCode invalid — returns false', async () => {
      prisma = createMockPrisma({
        mfaRecoveryCode: {
          findMany: vi
            .fn()
            .mockResolvedValue([{ id: 'rc-1', codeHash: '$2a$mock_hash', usedAt: null }]),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      mockBcrypt.compare.mockResolvedValue(false);

      const result = await service.verifyRecoveryCode(USER_ID, 'WRONGCODE1');
      expect(result).toBe(false);
    });

    it('verifyRecoveryCode already used (no codes with usedAt=null) — returns false', async () => {
      prisma = createMockPrisma({
        mfaRecoveryCode: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const result = await service.verifyRecoveryCode(USER_ID, 'ANYCODE123');
      expect(result).toBe(false);

      // bcrypt.compare should never be called if there are no unused codes
      expect(mockBcrypt.compare).not.toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Disable MFA
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Disable MFA', () => {
    it('disableMfa — calls $transaction with 4 deleteMany/updateMany operations', async () => {
      const $transaction = vi.fn().mockResolvedValue(undefined);
      const mfaSecretDeleteMany = vi.fn().mockResolvedValue({ count: 1 });
      const recoveryCodeDeleteMany = vi.fn().mockResolvedValue({ count: 8 });
      const webAuthnDeleteMany = vi.fn().mockResolvedValue({ count: 1 });
      const userUpdateMany = vi.fn().mockResolvedValue({ count: 1 });

      prisma = createMockPrisma({
        mfaSecret: { deleteMany: mfaSecretDeleteMany },
        mfaRecoveryCode: { deleteMany: recoveryCodeDeleteMany },
        webAuthnCredential: { deleteMany: webAuthnDeleteMany },
        user: { updateMany: userUpdateMany },
        $transaction,
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      await service.disableMfa(USER_ID);

      expect($transaction).toHaveBeenCalledTimes(1);
      const txArg = $transaction.mock.calls[0][0];
      expect(Array.isArray(txArg)).toBe(true);
      expect(txArg.length).toBe(4);

      // Verify individual calls were made with correct where clauses
      expect(mfaSecretDeleteMany).toHaveBeenCalledWith({ where: { userId: USER_ID } });
      expect(recoveryCodeDeleteMany).toHaveBeenCalledWith({ where: { userId: USER_ID } });
      expect(webAuthnDeleteMany).toHaveBeenCalledWith({ where: { userId: USER_ID } });
      expect(userUpdateMany).toHaveBeenCalledWith({
        where: { id: USER_ID },
        data: { mfaEnabled: false, mfaMethod: null },
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MFA Challenge
  // ═══════════════════════════════════════════════════════════════════════════

  describe('MFA Challenge', () => {
    it('TOTP user — returns { mfaMethod: "TOTP" }', async () => {
      prisma = createMockPrisma({
        user: {
          findUnique: vi.fn().mockResolvedValue({ mfaMethod: 'TOTP' }),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const result = await service.getMfaChallenge(USER_ID);

      expect(result).toEqual({ mfaMethod: 'TOTP' });
    });

    it('WEBAUTHN user — returns challenge data', async () => {
      const credentials = [{ credentialId: 'cred-1', transports: ['usb'] }];
      prisma = createMockPrisma({
        user: {
          findUnique: vi.fn().mockResolvedValue({ mfaMethod: 'WEBAUTHN' }),
        },
        webAuthnCredential: {
          findMany: vi.fn().mockResolvedValue(credentials),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const result = await service.getMfaChallenge(USER_ID);

      expect(result.mfaMethod).toBe('WEBAUTHN');
      expect(result.challengeData).toBeDefined();
      expect((result.challengeData as any).challenge).toBe('mock-auth-challenge');
    });

    it('Not enabled — throws MfaError', async () => {
      prisma = createMockPrisma({
        user: {
          findUnique: vi.fn().mockResolvedValue({ mfaMethod: null }),
        },
      });
      service = new MfaService(prisma, ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      await expect(service.getMfaChallenge(USER_ID)).rejects.toThrow(MfaError);
      await expect(service.getMfaChallenge(USER_ID)).rejects.toThrow('MFA is not enabled');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // Encryption
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Encryption', () => {
    it('Round-trip: encrypt a secret, then decrypt it — recovers original', () => {
      service = new MfaService(createMockPrisma(), ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const plaintext = 'MY_TOTP_SECRET_BASE32';
      const encrypted = (service as any).encrypt(plaintext);

      expect(encrypted.ciphertext).toBeTruthy();
      expect(encrypted.iv).toBeTruthy();
      expect(encrypted.authTag).toBeTruthy();
      // Ciphertext should differ from plaintext
      expect(encrypted.ciphertext).not.toBe(plaintext);

      const decrypted = (service as any).decrypt(
        encrypted.ciphertext,
        encrypted.iv,
        encrypted.authTag,
      );
      expect(decrypted).toBe(plaintext);
    });

    it('Wrong key during decrypt — throws error', () => {
      service = new MfaService(createMockPrisma(), ENCRYPTION_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      const plaintext = 'SENSITIVE_SECRET';
      const encrypted = (service as any).encrypt(plaintext);

      // Create a service with a different key
      const WRONG_KEY = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';
      const wrongService = new MfaService(createMockPrisma(), WRONG_KEY, RP_ID, RP_NAME, RP_ORIGIN);

      expect(() =>
        (wrongService as any).decrypt(encrypted.ciphertext, encrypted.iv, encrypted.authTag),
      ).toThrow();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MfaError
  // ═══════════════════════════════════════════════════════════════════════════

  describe('MfaError', () => {
    it('should have statusCode 400 and correct name', () => {
      const err = new MfaError('test error');
      expect(err.statusCode).toBe(400);
      expect(err.name).toBe('MfaError');
      expect(err.message).toBe('test error');
      expect(err instanceof Error).toBe(true);
    });
  });
});
