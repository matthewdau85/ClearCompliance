// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Authentication Service
 *
 * Handles user signup, login, JWT generation, and refresh token lifecycle.
 */

import { type PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import type { Role } from '@clearcompliance/shared';

const BCRYPT_SALT_ROUNDS = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

/**
 * In-memory failed login tracker.
 * Maps email -> { count, lockedUntil }.
 * Fine for single-instance; production would use Redis.
 */
interface FailedLoginEntry {
  count: number;
  lockedUntil: number | null; // epoch ms
}

const failedLoginAttempts = new Map<string, FailedLoginEntry>();

/** Periodically clean up expired lockout entries (every 5 minutes) */
const lockoutCleanupTimer = setInterval(
  () => {
    const now = Date.now();
    for (const [email, entry] of failedLoginAttempts.entries()) {
      if (entry.lockedUntil && entry.lockedUntil < now) {
        failedLoginAttempts.delete(email);
      }
    }
  },
  5 * 60 * 1000,
);
lockoutCleanupTimer.unref();

export interface JwtPayload {
  sub: string; // userId
  org: string; // organisationId
  role: Role;
  homeOrg?: string; // agent's home org when switched to client org
  accessLevel?: string; // agent's access level on client org
  mfaVerifiedAt?: number; // epoch seconds when MFA was last verified (step-up auth)
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult {
  user: { id: string; email: string; role: Role; organisationId: string };
  organisation: {
    id: string;
    name: string;
    learnModuleEnabled: boolean;
    wizardCompletedAt: Date | null;
  };
  tokens: TokenPair;
}

export class AuthService {
  constructor(
    private prisma: PrismaClient,
    private jwtSecret: string,
    private jwtExpiresIn: string = '15m',
    private refreshExpiresInDays: number = 7,
    private jwtSecretPrevious?: string,
  ) {}

  async signup(
    orgName: string,
    email: string,
    password: string,
    options?: { name?: string; acceptTerms?: boolean },
  ): Promise<AuthResult> {
    // Check if email already exists (use raw query to bypass tenant isolation)
    const existing = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) as count FROM users WHERE email = ${email}
    `;
    if (existing[0]?.count && existing[0].count > 0n) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    // Create org, user, and trust accounts in a transaction
    const { user, organisation } = await this.prisma.$transaction(async (tx) => {
      const orgData: Record<string, unknown> = { name: orgName };
      if (options?.acceptTerms) {
        orgData.termsAcceptedAt = new Date();
        orgData.termsVersion = '1.0.0';
      }

      const org = await tx.organisation.create({
        data: orgData as any,
        select: {
          id: true,
          name: true,
          learnModuleEnabled: true,
          wizardCompletedAt: true,
        },
      });

      const newUser = await tx.user.create({
        data: {
          email,
          passwordHash,
          name: options?.name || null,
          role: 'OWNER',
          organisationId: org.id,
        },
      });

      // Auto-seed trust accounts for tax obligations
      const trustAccounts = [
        { code: '2310', name: 'PAYGW Trust Account' },
        { code: '2320', name: 'GST Trust Account' },
        { code: '2330', name: 'Super Trust Account' },
      ];
      for (const acct of trustAccounts) {
        await tx.account.create({
          data: {
            code: acct.code,
            name: acct.name,
            accountType: 'TAX_OBLIGATION',
            isDesignatedTaxAccount: true,
            organisationId: org.id,
          },
        });
      }

      return { user: newUser, organisation: org };
    });

    const tokens = await this.generateTokenPair(user.id, organisation.id, user.role as Role);

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role as Role,
        organisationId: user.organisationId,
      },
      organisation: {
        id: organisation.id,
        name: organisation.name,
        learnModuleEnabled: organisation.learnModuleEnabled,
        wizardCompletedAt: organisation.wizardCompletedAt,
      },
      tokens,
    };
  }

  async signupWithXero(email: string, orgName: string): Promise<AuthResult> {
    // Check if email already exists (use raw query to bypass tenant isolation)
    const existing = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) as count FROM users WHERE email = ${email}
    `;
    if (existing[0]?.count && existing[0].count > 0n) {
      throw new ConflictError('An account with this email already exists');
    }

    // Create org and user in a transaction (no password for SSO accounts)
    const { user, organisation } = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organisation.create({
        data: { name: orgName },
        select: {
          id: true,
          name: true,
          learnModuleEnabled: true,
          wizardCompletedAt: true,
        },
      });

      const newUser = await tx.user.create({
        data: {
          email,
          passwordHash: '',
          role: 'OWNER',
          organisationId: org.id,
        },
      });

      return { user: newUser, organisation: org };
    });

    const tokens = await this.generateTokenPair(user.id, organisation.id, user.role as Role);

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role as Role,
        organisationId: user.organisationId,
      },
      organisation: {
        id: organisation.id,
        name: organisation.name,
        learnModuleEnabled: organisation.learnModuleEnabled,
        wizardCompletedAt: organisation.wizardCompletedAt,
      },
      tokens,
    };
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.validateCredentials(email, password);
    return this.generateAuthResult(user.id, user.email, user.role, user.organisationId);
  }

  /**
   * Validate email + password without generating tokens.
   * Used by the login route to check MFA status before issuing tokens.
   * Enforces account lockout after MAX_FAILED_ATTEMPTS consecutive failures.
   */
  async validateCredentials(email: string, password: string) {
    // Check for active lockout
    const lockoutEntry = failedLoginAttempts.get(email);
    if (lockoutEntry?.lockedUntil) {
      const now = Date.now();
      if (lockoutEntry.lockedUntil > now) {
        const remainingMinutes = Math.ceil((lockoutEntry.lockedUntil - now) / 60_000);
        throw new TooManyRequestsError(
          `Account temporarily locked. Try again in ${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'}.`,
        );
      }
      // Lockout expired, clear it
      failedLoginAttempts.delete(email);
    }

    const users = await this.prisma.$queryRaw<
      Array<{
        id: string;
        email: string;
        passwordHash: string | null;
        role: string;
        organisationId: string;
        mfaEnabled: boolean;
        mfaMethod: string | null;
      }>
    >`
      SELECT id, email, "passwordHash", role, "organisationId", "mfaEnabled", "mfaMethod"
      FROM users WHERE email = ${email} LIMIT 1
    `;
    const user = users[0];
    if (!user || !user.passwordHash) {
      this.recordFailedAttempt(email);
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      this.recordFailedAttempt(email);
      throw new UnauthorizedError('Invalid email or password');
    }

    // Reset failed attempts on successful login
    failedLoginAttempts.delete(email);
    return user;
  }

  /**
   * Record a failed login attempt and lock the account if threshold is reached.
   */
  private recordFailedAttempt(email: string): void {
    const entry = failedLoginAttempts.get(email) || { count: 0, lockedUntil: null };
    entry.count += 1;
    if (entry.count >= MAX_FAILED_ATTEMPTS) {
      entry.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    }
    failedLoginAttempts.set(email, entry);
  }

  /**
   * Revoke all refresh tokens for a user.
   * Used on password change to force re-login on all devices.
   */
  async revokeAllUserTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /**
   * Generate full auth result (tokens + user/org info) for a validated user.
   */
  async generateAuthResult(
    userId: string,
    email: string,
    role: string,
    organisationId: string,
    options?: { mfaVerifiedAt?: number },
  ): Promise<AuthResult> {
    const organisation = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: {
        id: true,
        name: true,
        learnModuleEnabled: true,
        wizardCompletedAt: true,
      },
    });
    if (!organisation) {
      throw new UnauthorizedError('Organisation not found');
    }

    // Fire-and-forget: track last login time
    (this.prisma as any).user
      .update({ where: { id: userId }, data: { lastLoginAt: new Date() } })
      .catch(() => {});

    const tokens = await this.generateTokenPair(userId, organisationId, role as Role, {
      mfaVerifiedAt: options?.mfaVerifiedAt,
    });

    return {
      user: { id: userId, email, role: role as Role, organisationId },
      organisation: {
        id: organisation.id,
        name: organisation.name,
        learnModuleEnabled: organisation.learnModuleEnabled,
        wizardCompletedAt: organisation.wizardCompletedAt,
      },
      tokens,
    };
  }

  /**
   * Generate a short-lived MFA session token (5 min).
   * Contains userId, orgId, role, and purpose="mfa".
   */
  generateMfaSessionToken(userId: string, organisationId: string, role: string): string {
    return jwt.sign(
      { sub: userId, org: organisationId, role, purpose: 'mfa' },
      this.jwtSecret,
      { expiresIn: 300 }, // 5 minutes
    );
  }

  async refreshAccessToken(
    refreshToken: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const tokenHash = this.hashToken(refreshToken);

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    // Look up user for current role
    const user = await this.prisma.user.findUnique({
      where: { id: stored.userId },
      select: { id: true, role: true, organisationId: true },
    });
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    // Rotate: revoke old refresh token + issue new pair atomically
    const newRefreshToken = crypto.randomBytes(32).toString('hex');
    const newTokenHash = this.hashToken(newRefreshToken);
    const expiresAt = new Date(Date.now() + this.refreshExpiresInDays * 24 * 60 * 60 * 1000);

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: {
          tokenHash: newTokenHash,
          userId: user.id,
          organisationId: user.organisationId,
          expiresAt,
        },
      }),
    ]);

    const accessToken = this.generateAccessToken(user.id, user.organisationId, user.role as Role);
    return { accessToken, refreshToken: newRefreshToken };
  }

  async revokeRefreshToken(refreshToken: string): Promise<void> {
    const tokenHash = this.hashToken(refreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async getMe(userId: string, organisationId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, organisationId: true },
    });
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    const organisation = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: {
        id: true,
        name: true,
        learnModuleEnabled: true,
        wizardCompletedAt: true,
        prototypeMode: true,
      },
    });
    if (!organisation) {
      throw new UnauthorizedError('Organisation not found');
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role as Role,
        organisationId: user.organisationId,
      },
      organisation: {
        id: organisation.id,
        name: organisation.name,
        learnModuleEnabled: organisation.learnModuleEnabled,
        wizardCompletedAt: organisation.wizardCompletedAt,
        prototypeMode: organisation.prototypeMode,
      },
    };
  }

  verifyAccessToken(token: string): JwtPayload {
    // Try current secret first
    try {
      return jwt.verify(token, this.jwtSecret) as JwtPayload;
    } catch {
      // Fall back to previous secret during rotation window
      if (this.jwtSecretPrevious) {
        try {
          return jwt.verify(token, this.jwtSecretPrevious) as JwtPayload;
        } catch {
          // Both secrets failed
        }
      }
      throw new UnauthorizedError('Invalid or expired token');
    }
  }

  generateAccessToken(
    userId: string,
    organisationId: string,
    role: Role,
    options?: { homeOrg?: string; accessLevel?: string; mfaVerifiedAt?: number },
  ): string {
    const payload: JwtPayload = { sub: userId, org: organisationId, role };
    if (options?.homeOrg) payload.homeOrg = options.homeOrg;
    if (options?.accessLevel) payload.accessLevel = options.accessLevel;
    if (options?.mfaVerifiedAt) payload.mfaVerifiedAt = options.mfaVerifiedAt;
    const expiresInSeconds = parseExpiry(this.jwtExpiresIn);
    return jwt.sign(payload, this.jwtSecret, { expiresIn: expiresInSeconds });
  }

  async generateTokenPair(
    userId: string,
    organisationId: string,
    role: Role,
    options?: { mfaVerifiedAt?: number },
  ): Promise<TokenPair> {
    const accessToken = this.generateAccessToken(userId, organisationId, role, {
      mfaVerifiedAt: options?.mfaVerifiedAt,
    });

    // Generate opaque refresh token
    const refreshToken = crypto.randomBytes(48).toString('base64url');
    const tokenHash = this.hashToken(refreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + this.refreshExpiresInDays);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        organisationId,
        tokenHash,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}

/**
 * Parse an expiry string like '15m', '1h', '7d' into seconds.
 */
function parseExpiry(expiry: string): number {
  const match = expiry.match(/^(\d+)([smhd])$/);
  if (!match) return 900; // default 15 minutes
  const value = parseInt(match[1]!, 10);
  const unit = match[2] as 's' | 'm' | 'h' | 'd';
  switch (unit) {
    case 's':
      return value;
    case 'm':
      return value * 60;
    case 'h':
      return value * 3600;
    case 'd':
      return value * 86400;
  }
}

/**
 * Standalone JWT verification — avoids instantiating a full AuthService
 * just to verify a token (e.g. in auth middleware).
 */
export function verifyAccessTokenStandalone(
  token: string,
  jwtSecret: string,
  jwtSecretPrevious?: string,
): JwtPayload {
  try {
    return jwt.verify(token, jwtSecret) as JwtPayload;
  } catch {
    if (jwtSecretPrevious) {
      try {
        return jwt.verify(token, jwtSecretPrevious) as JwtPayload;
      } catch {
        // Both secrets failed
      }
    }
    throw new UnauthorizedError('Invalid or expired token');
  }
}

export class ConflictError extends Error {
  readonly statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export class UnauthorizedError extends Error {
  readonly statusCode = 401;
  constructor(message: string) {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class TooManyRequestsError extends Error {
  readonly statusCode = 429;
  constructor(message: string) {
    super(message);
    this.name = 'TooManyRequestsError';
  }
}

/**
 * Reset the failed login attempts map. For testing only.
 */
export function resetFailedLoginAttempts(): void {
  failedLoginAttempts.clear();
}
