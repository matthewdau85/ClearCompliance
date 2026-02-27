/**
 * Multi-Factor Authentication Routes
 *
 * TOTP setup/verify, WebAuthn register/authenticate, recovery codes, MFA challenge/verify.
 */

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { requireAuth } from '../middleware/auth.js';
import { MfaService, MfaError } from '../services/mfaService.js';
import { AuthService, type JwtPayload } from '../services/authService.js';
import { loadConfigOrExit } from '@clearcompliance/shared';

const VerifyTotpSetupBody = z.object({ code: z.string().length(6) });
const VerifyMfaBody = z.object({
  mfaSessionToken: z.string(),
  code: z.string().optional(),
  webauthnResponse: z.any().optional(),
});
const RecoveryBody = z.object({
  mfaSessionToken: z.string(),
  recoveryCode: z.string(),
});
const WebAuthnRegisterVerifyBody = z.object({
  response: z.any(),
  deviceName: z.string().optional(),
});
const DisableMfaBody = z.object({ password: z.string() });

export const mfaRoutes: FastifyPluginAsync = async (fastify) => {
  const config = loadConfigOrExit();
  const mfaEncryptionKey = config.security.mfaEncryptionKey ?? process.env.MFA_ENCRYPTION_KEY ?? '';
  const rpId = process.env.WEBAUTHN_RP_ID ?? 'localhost';
  const rpOrigin = process.env.WEBAUTHN_RP_ORIGIN ?? 'http://localhost:5173';

  function getMfaService() {
    return new MfaService(fastify.prisma, mfaEncryptionKey, rpId, 'ClearCompliance', rpOrigin);
  }

  // Create AuthService once at registration time (6.4j optimisation)
  const cachedAuthService = new AuthService(
    fastify.prisma,
    config.security.jwtSecret ?? '',
    config.security.jwtExpiresIn,
    7,
    config.security.jwtSecretPrevious,
  );
  function getAuthService() {
    return cachedAuthService;
  }

  function getJwtSecret(): string {
    return config.security.jwtSecret ?? '';
  }

  // ─── TOTP Setup ──────────────────────────────────────────────────

  /**
   * POST /auth/mfa/totp/setup
   * Generate TOTP secret and QR code for the authenticated user.
   */
  fastify.post(
    '/auth/mfa/totp/setup',
    { schema: { tags: ['mfa'], summary: 'Generate TOTP secret and QR code' } },
    async (request) => {
      const auth = requireAuth(request);

      const user = await fastify.prisma.user.findUnique({
        where: { id: auth.userId },
        select: { email: true, mfaEnabled: true, mfaMethod: true },
      });
      if (!user) throw new MfaError('User not found');
      if (user.mfaEnabled) throw new MfaError('MFA is already enabled. Disable it first.');

      const svc = getMfaService();
      const result = await svc.setupTotp(auth.userId, auth.organisationId, user.email);

      return {
        secret: result.secret,
        qrCodeDataUrl: result.qrCodeDataUrl,
        otpauthUrl: result.otpauthUrl,
      };
    },
  );

  /**
   * POST /auth/mfa/totp/verify-setup
   * Verify first TOTP code to complete setup. Returns recovery codes.
   */
  fastify.post(
    '/auth/mfa/totp/verify-setup',
    {
      schema: {
        tags: ['mfa'],
        summary: 'Verify TOTP code to complete setup',
        body: {
          type: 'object',
          properties: { code: { type: 'string', minLength: 6, maxLength: 6 } },
          required: ['code'],
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const { code } = VerifyTotpSetupBody.parse(request.body);

      const svc = getMfaService();
      const recoveryCodes = await svc.verifyTotpSetup(auth.userId, code);

      return { recoveryCodes, message: 'TOTP MFA enabled successfully. Save your recovery codes.' };
    },
  );

  // ─── WebAuthn Registration ───────────────────────────────────────

  /**
   * POST /auth/mfa/webauthn/register-options
   * Generate WebAuthn registration challenge.
   */
  fastify.post(
    '/auth/mfa/webauthn/register-options',
    { schema: { tags: ['mfa'], summary: 'Generate WebAuthn registration challenge' } },
    async (request) => {
      const auth = requireAuth(request);

      const user = await fastify.prisma.user.findUnique({
        where: { id: auth.userId },
        select: { email: true },
      });
      if (!user) throw new MfaError('User not found');

      const svc = getMfaService();
      const options = await svc.generateWebAuthnRegistrationOptions(
        auth.userId,
        auth.organisationId,
        user.email,
      );

      return options;
    },
  );

  /**
   * POST /auth/mfa/webauthn/register-verify
   * Verify WebAuthn registration response and store credential.
   */
  fastify.post(
    '/auth/mfa/webauthn/register-verify',
    {
      schema: {
        tags: ['mfa'],
        summary: 'Verify WebAuthn registration response',
        body: {
          type: 'object',
          properties: { response: {}, deviceName: { type: 'string' } },
          required: ['response'],
        },
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const body = WebAuthnRegisterVerifyBody.parse(request.body);

      const svc = getMfaService();
      const recoveryCodes = await svc.verifyWebAuthnRegistration(
        auth.userId,
        auth.organisationId,
        body.response,
        body.deviceName,
      );

      return {
        verified: true,
        recoveryCodes: recoveryCodes.length > 0 ? recoveryCodes : undefined,
        message:
          recoveryCodes.length > 0
            ? 'WebAuthn MFA enabled. Save your recovery codes.'
            : 'Additional WebAuthn credential registered.',
      };
    },
  );

  // ─── MFA Challenge (post-login) ─────────────────────────────────

  /**
   * POST /auth/mfa/challenge
   * After password login returns requiresMfa, call this to get challenge data.
   * Requires mfaSessionToken from login response.
   */
  fastify.post(
    '/auth/mfa/challenge',
    {
      schema: {
        tags: ['mfa'],
        summary: 'Get MFA challenge data',
        body: {
          type: 'object',
          properties: { mfaSessionToken: { type: 'string' } },
          required: ['mfaSessionToken'],
        },
      },
    },
    async (request, reply) => {
      const body = z.object({ mfaSessionToken: z.string() }).parse(request.body);
      const jwtSecret = getJwtSecret();

      let payload: JwtPayload & { purpose?: string };
      try {
        payload = jwt.verify(body.mfaSessionToken, jwtSecret) as any;
      } catch {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid MFA session' });
      }

      if (payload.purpose !== 'mfa') {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid token purpose' });
      }

      const svc = getMfaService();
      const challenge = await svc.getMfaChallenge(payload.sub);

      return challenge;
    },
  );

  // ─── MFA Verify (post-login) ─────────────────────────────────────

  /**
   * POST /auth/mfa/verify
   * Complete MFA verification after login. Returns full auth tokens.
   */
  fastify.post(
    '/auth/mfa/verify',
    {
      schema: {
        tags: ['mfa'],
        summary: 'Complete MFA verification',
        body: {
          type: 'object',
          properties: {
            mfaSessionToken: { type: 'string' },
            code: { type: 'string' },
            webauthnResponse: {},
          },
          required: ['mfaSessionToken'],
        },
      },
    },
    async (request, reply) => {
      const body = VerifyMfaBody.parse(request.body);
      const jwtSecret = getJwtSecret();

      let payload: JwtPayload & { purpose?: string };
      try {
        payload = jwt.verify(body.mfaSessionToken, jwtSecret) as any;
      } catch {
        return reply
          .status(401)
          .send({ error: 'Unauthorized', message: 'Invalid or expired MFA session' });
      }

      if (payload.purpose !== 'mfa') {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid token purpose' });
      }

      const userId = payload.sub;
      const svc = getMfaService();
      const authService = getAuthService();

      // Determine method and verify
      const user = await fastify.prisma.user.findUnique({
        where: { id: userId },
        select: { mfaMethod: true, role: true, organisationId: true, email: true },
      });
      if (!user) {
        return reply.status(401).send({ error: 'Unauthorized', message: 'User not found' });
      }

      let verified = false;

      if (user.mfaMethod === 'TOTP' && body.code) {
        verified = await svc.verifyTotpCode(userId, body.code);
      } else if (user.mfaMethod === 'WEBAUTHN' && body.webauthnResponse) {
        verified = await svc.verifyWebAuthnAuth(userId, body.webauthnResponse);
      }

      if (!verified) {
        return reply
          .status(401)
          .send({ error: 'Unauthorized', message: 'MFA verification failed' });
      }

      // MFA passed — issue full tokens via AuthService
      return authService.generateAuthResult(userId, user.email, user.role, user.organisationId);
    },
  );

  // ─── Recovery Code ───────────────────────────────────────────────

  /**
   * POST /auth/mfa/recovery
   * Use a recovery code to bypass MFA. Returns full auth tokens.
   */
  fastify.post(
    '/auth/mfa/recovery',
    {
      schema: {
        tags: ['mfa'],
        summary: 'Use recovery code to bypass MFA',
        body: {
          type: 'object',
          properties: { mfaSessionToken: { type: 'string' }, recoveryCode: { type: 'string' } },
          required: ['mfaSessionToken', 'recoveryCode'],
        },
      },
    },
    async (request, reply) => {
      const body = RecoveryBody.parse(request.body);
      const jwtSecret = getJwtSecret();

      let payload: JwtPayload & { purpose?: string };
      try {
        payload = jwt.verify(body.mfaSessionToken, jwtSecret) as any;
      } catch {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid MFA session' });
      }

      if (payload.purpose !== 'mfa') {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid token purpose' });
      }

      const userId = payload.sub;
      const svc = getMfaService();
      const authService = getAuthService();

      const valid = await svc.verifyRecoveryCode(userId, body.recoveryCode);
      if (!valid) {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid recovery code' });
      }

      const user = await fastify.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, role: true, organisationId: true },
      });
      if (!user) {
        return reply.status(401).send({ error: 'Unauthorized', message: 'User not found' });
      }

      // Recovery code valid — issue full tokens via AuthService
      return authService.generateAuthResult(userId, user.email, user.role, user.organisationId);
    },
  );

  // ─── Disable MFA ─────────────────────────────────────────────────

  /**
   * DELETE /auth/mfa
   * Disable MFA for the authenticated user. Requires current password.
   */
  fastify.delete(
    '/auth/mfa',
    {
      schema: {
        tags: ['mfa'],
        summary: 'Disable MFA for current user',
        body: {
          type: 'object',
          properties: { password: { type: 'string' } },
          required: ['password'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const body = DisableMfaBody.parse(request.body);

      // Verify password
      const users = await fastify.prisma.$queryRaw<
        Array<{ passwordHash: string | null }>
      >`SELECT "passwordHash" FROM users WHERE id = ${auth.userId} LIMIT 1`;

      const user = users[0];
      if (!user?.passwordHash) {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Cannot verify identity' });
      }

      const valid = await bcrypt.compare(body.password, user.passwordHash);
      if (!valid) {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Invalid password' });
      }

      const svc = getMfaService();
      await svc.disableMfa(auth.userId);

      return { ok: true, message: 'MFA has been disabled.' };
    },
  );
};
