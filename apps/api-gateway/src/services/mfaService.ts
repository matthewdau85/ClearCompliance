// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Multi-Factor Authentication Service
 *
 * Handles TOTP setup/verification, WebAuthn registration/authentication,
 * and recovery code management.
 */

import { type PrismaClient } from '@prisma/client';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import * as otplib from 'otplib';
import QRCode from 'qrcode';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type RegistrationResponseJSON,
  type AuthenticationResponseJSON,
  type AuthenticatorTransportFuture,
} from '@simplewebauthn/server';

const BCRYPT_ROUNDS = 10;
const RECOVERY_CODE_COUNT = 8;
const RECOVERY_CODE_LENGTH = 10;
const APP_NAME = 'ClearCompliance';

export interface TotpSetupResult {
  secret: string; // Only shown once during setup
  qrCodeDataUrl: string;
  otpauthUrl: string;
}

export interface MfaChallengeResult {
  mfaMethod: string;
  challengeData?: unknown; // WebAuthn challenge options
}

export class MfaService {
  constructor(
    private prisma: PrismaClient,
    private mfaEncryptionKey: string, // 32-byte hex key
    private rpId: string = 'localhost',
    private rpName: string = APP_NAME,
    private rpOrigin: string = 'http://localhost:5173',
  ) {}

  // ─── TOTP Setup ──────────────────────────────────────────────────

  async setupTotp(userId: string, organisationId: string, email: string): Promise<TotpSetupResult> {
    // Delete any existing unverified secret
    await this.prisma.mfaSecret.deleteMany({
      where: { userId, verified: false },
    });

    const secret = otplib.generateSecret();
    const otpauthUrl = otplib.generateURI({
      issuer: APP_NAME,
      label: email,
      secret,
    });
    const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

    // Encrypt and store
    const encrypted = this.encrypt(secret);
    await this.prisma.mfaSecret.create({
      data: {
        userId,
        organisationId,
        encryptedSecret: encrypted.ciphertext,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        verified: false,
      },
    });

    return { secret, qrCodeDataUrl, otpauthUrl };
  }

  async verifyTotpSetup(userId: string, code: string): Promise<string[]> {
    const mfaSecret = await this.prisma.mfaSecret.findUnique({
      where: { userId },
    });
    if (!mfaSecret) {
      throw new MfaError('No TOTP secret found. Start setup first.');
    }
    if (mfaSecret.verified) {
      throw new MfaError('TOTP is already verified and active.');
    }

    const secret = this.decrypt(mfaSecret.encryptedSecret, mfaSecret.iv, mfaSecret.authTag);
    const result = otplib.verifySync({ token: code, secret });
    if (!result.valid) {
      throw new MfaError('Invalid TOTP code. Please try again.');
    }

    // Generate recovery codes
    const recoveryCodes = this.generateRecoveryCodes();
    const codeHashes = await Promise.all(recoveryCodes.map((c) => bcrypt.hash(c, BCRYPT_ROUNDS)));

    await this.prisma.$transaction([
      // Mark secret as verified
      this.prisma.mfaSecret.update({
        where: { userId },
        data: { verified: true },
      }),
      // Enable MFA on user
      this.prisma.user.updateMany({
        where: { id: userId },
        data: { mfaEnabled: true, mfaMethod: 'TOTP' },
      }),
      // Store recovery codes
      ...codeHashes.map((hash) =>
        this.prisma.mfaRecoveryCode.create({
          data: {
            userId,
            organisationId: mfaSecret.organisationId,
            codeHash: hash,
          },
        }),
      ),
    ]);

    return recoveryCodes;
  }

  async verifyTotpCode(userId: string, code: string): Promise<boolean> {
    const mfaSecret = await this.prisma.mfaSecret.findUnique({
      where: { userId },
    });
    if (!mfaSecret || !mfaSecret.verified) {
      throw new MfaError('TOTP is not configured for this user.');
    }

    const secret = this.decrypt(mfaSecret.encryptedSecret, mfaSecret.iv, mfaSecret.authTag);
    const result = otplib.verifySync({ token: code, secret });
    return result.valid;
  }

  // ─── WebAuthn Registration ───────────────────────────────────────

  async generateWebAuthnRegistrationOptions(
    userId: string,
    _organisationId: string,
    email: string,
  ) {
    const existingCredentials = await this.prisma.webAuthnCredential.findMany({
      where: { userId },
      select: { credentialId: true, transports: true },
    });

    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpId,
      userName: email,
      attestationType: 'none',
      excludeCredentials: existingCredentials.map(
        (c: { credentialId: string; transports: string[] }) => ({
          id: c.credentialId,
          transports: c.transports as AuthenticatorTransportFuture[],
        }),
      ),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });

    // Store challenge temporarily (5 min TTL)
    MfaService.webauthnChallenges.set(userId, {
      challenge: options.challenge,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return options;
  }

  async verifyWebAuthnRegistration(
    userId: string,
    organisationId: string,
    response: RegistrationResponseJSON,
    deviceName?: string,
  ): Promise<string[]> {
    const stored = MfaService.webauthnChallenges.get(userId);
    if (!stored || stored.expiresAt < Date.now()) {
      MfaService.webauthnChallenges.delete(userId);
      throw new MfaError('WebAuthn challenge expired. Start registration again.');
    }

    const verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: stored.challenge,
      expectedOrigin: this.rpOrigin,
      expectedRPID: this.rpId,
    });

    MfaService.webauthnChallenges.delete(userId);

    if (!verification.verified || !verification.registrationInfo) {
      throw new MfaError('WebAuthn registration verification failed.');
    }

    const { credential } = verification.registrationInfo;

    // Store credential
    await this.prisma.webAuthnCredential.create({
      data: {
        userId,
        organisationId,
        credentialId: credential.id,
        credentialPublicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter,
        deviceName: deviceName ?? 'Security Key',
        transports: response.response.transports ?? [],
      },
    });

    // Check if this is first WebAuthn credential — enable MFA
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { mfaEnabled: true },
    });

    let recoveryCodes: string[] = [];

    if (!user?.mfaEnabled) {
      recoveryCodes = this.generateRecoveryCodes();
      const codeHashes = await Promise.all(recoveryCodes.map((c) => bcrypt.hash(c, BCRYPT_ROUNDS)));

      await this.prisma.$transaction([
        this.prisma.user.updateMany({
          where: { id: userId },
          data: { mfaEnabled: true, mfaMethod: 'WEBAUTHN' },
        }),
        ...codeHashes.map((hash) =>
          this.prisma.mfaRecoveryCode.create({
            data: { userId, organisationId, codeHash: hash },
          }),
        ),
      ]);
    }

    return recoveryCodes;
  }

  // ─── WebAuthn Authentication ─────────────────────────────────────

  async generateWebAuthnAuthOptions(userId: string) {
    const credentials = await this.prisma.webAuthnCredential.findMany({
      where: { userId },
      select: { credentialId: true, transports: true },
    });

    if (credentials.length === 0) {
      throw new MfaError('No WebAuthn credentials registered.');
    }

    const options = await generateAuthenticationOptions({
      rpID: this.rpId,
      allowCredentials: credentials.map((c: { credentialId: string; transports: string[] }) => ({
        id: c.credentialId,
        transports: c.transports as AuthenticatorTransportFuture[],
      })),
      userVerification: 'preferred',
    });

    MfaService.webauthnChallenges.set(userId, {
      challenge: options.challenge,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return options;
  }

  async verifyWebAuthnAuth(userId: string, response: AuthenticationResponseJSON): Promise<boolean> {
    const stored = MfaService.webauthnChallenges.get(userId);
    if (!stored || stored.expiresAt < Date.now()) {
      MfaService.webauthnChallenges.delete(userId);
      throw new MfaError('WebAuthn challenge expired.');
    }

    const credential = await this.prisma.webAuthnCredential.findUnique({
      where: { credentialId: response.id },
    });
    if (!credential || credential.userId !== userId) {
      throw new MfaError('Unknown credential.');
    }

    const verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: stored.challenge,
      expectedOrigin: this.rpOrigin,
      expectedRPID: this.rpId,
      credential: {
        id: credential.credentialId,
        publicKey: Buffer.from(credential.credentialPublicKey, 'base64url'),
        counter: credential.counter,
        transports: credential.transports as AuthenticatorTransportFuture[],
      },
    });

    MfaService.webauthnChallenges.delete(userId);

    if (!verification.verified) {
      return false;
    }

    // Update counter
    await this.prisma.webAuthnCredential.update({
      where: { id: credential.id },
      data: { counter: verification.authenticationInfo.newCounter },
    });

    return true;
  }

  // ─── Recovery Codes ──────────────────────────────────────────────

  async verifyRecoveryCode(userId: string, code: string): Promise<boolean> {
    const codes = await this.prisma.mfaRecoveryCode.findMany({
      where: { userId, usedAt: null },
    });

    for (const stored of codes) {
      const match = await bcrypt.compare(code, stored.codeHash);
      if (match) {
        await this.prisma.mfaRecoveryCode.update({
          where: { id: stored.id },
          data: { usedAt: new Date() },
        });
        return true;
      }
    }

    return false;
  }

  // ─── Disable MFA ─────────────────────────────────────────────────

  async disableMfa(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.mfaSecret.deleteMany({ where: { userId } }),
      this.prisma.mfaRecoveryCode.deleteMany({ where: { userId } }),
      this.prisma.webAuthnCredential.deleteMany({ where: { userId } }),
      this.prisma.user.updateMany({
        where: { id: userId },
        data: { mfaEnabled: false, mfaMethod: null },
      }),
    ]);
  }

  // ─── MFA Challenge ───────────────────────────────────────────────

  async getMfaChallenge(userId: string): Promise<MfaChallengeResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { mfaMethod: true },
    });

    if (!user?.mfaMethod) {
      throw new MfaError('MFA is not enabled.');
    }

    if (user.mfaMethod === 'WEBAUTHN') {
      const options = await this.generateWebAuthnAuthOptions(userId);
      return { mfaMethod: 'WEBAUTHN', challengeData: options };
    }

    return { mfaMethod: 'TOTP' };
  }

  // ─── Encryption helpers ──────────────────────────────────────────

  private encrypt(plaintext: string): { ciphertext: string; iv: string; authTag: string } {
    const key = Buffer.from(this.mfaEncryptionKey, 'hex');
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return {
      ciphertext: encrypted,
      iv: iv.toString('hex'),
      authTag: cipher.getAuthTag().toString('hex'),
    };
  }

  private decrypt(ciphertext: string, ivHex: string, authTagHex: string): string {
    const key = Buffer.from(this.mfaEncryptionKey, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  private generateRecoveryCodes(): string[] {
    return Array.from({ length: RECOVERY_CODE_COUNT }, () =>
      crypto
        .randomBytes(RECOVERY_CODE_LENGTH)
        .toString('hex')
        .slice(0, RECOVERY_CODE_LENGTH)
        .toUpperCase(),
    );
  }

  // In-memory challenge store (replace with Redis in production)
  private static webauthnChallenges = new Map<string, { challenge: string; expiresAt: number }>();
}

export class MfaError extends Error {
  readonly statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'MfaError';
  }
}
