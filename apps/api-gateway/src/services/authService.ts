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
 * Login lockout state.
 *
 * SECURITY (Nov 2026): lockout state used to live in a module-level
 * in-memory Map — lost on every restart and invisible to every other
 * instance, so restarting the API (or running two ECS tasks) reset the
 * lockout and let a brute-force attack continue. Lockout is now behind
 * a store interface:
 *  - Redis (when REDIS_URL is set): shared across instances and
 *    survives restarts. This is the deployed configuration.
 *  - In-memory (otherwise): single-instance dev/test behaviour, kept as
 *    an explicit fallback — not a silent default for production.
 * If Redis fails mid-request, the store logs the error and falls back to
 * its in-memory store for that operation (lockout must not take the
 * login path down); the auth rate limiter is the fail-closed control
 * that still bounds brute force in that window (see
 * middleware/rateLimit.ts — Redis failure there is a 503).
 */
export interface FailedLoginEntry {
  count: number;
  lockedUntil: number | null; // epoch ms
}

export interface LoginLockoutStore {
  get(email: string): Promise<FailedLoginEntry | undefined>;
  /** Record a failure; returns the updated entry (locked when threshold hit). */
  recordFailure(email: string): Promise<FailedLoginEntry>;
  reset(email: string): Promise<void>;
  clear(): Promise<void>;
}

export class InMemoryLoginLockoutStore implements LoginLockoutStore {
  private readonly attempts = new Map<string, FailedLoginEntry>();
  private readonly cleanupTimer: ReturnType<typeof setInterval>;

  constructor() {
    // Periodically clean up expired lockout entries (every 5 minutes).
    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      for (const [email, entry] of this.attempts.entries()) {
        if (entry.lockedUntil && entry.lockedUntil < now) {
          this.attempts.delete(email);
        }
      }
    }, 5 * 60 * 1000);
    this.cleanupTimer.unref();
  }

  async get(email: string): Promise<FailedLoginEntry | undefined> {
    return this.attempts.get(email);
  }

  async recordFailure(email: string): Promise<FailedLoginEntry> {
    const entry = this.attempts.get(email) ?? { count: 0, lockedUntil: null };
    entry.count += 1;
    if (entry.count >= MAX_FAILED_ATTEMPTS) {
      entry.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    }
    this.attempts.set(email, entry);
    return entry;
  }

  async reset(email: string): Promise<void> {
    this.attempts.delete(email);
  }

  async clear(): Promise<void> {
    this.attempts.clear();
  }

  /** Stop the cleanup timer (test teardown / graceful shutdown). */
  shutdown(): void {
    clearInterval(this.cleanupTimer);
  }
}

export class RedisLoginLockoutStore implements LoginLockoutStore {
  private client: import('ioredis').default | null = null;
  private readonly initPromise: Promise<void>;
  private readonly fallback = new InMemoryLoginLockoutStore();

  constructor(redisUrl: string) {
    this.initPromise = this.initClient(redisUrl);
  }

  private async initClient(redisUrl: string): Promise<void> {
    try {
      const Redis = (await import('ioredis')).default;
      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 1,
        enableReadyCheck: false,
        lazyConnect: true,
      });
      await this.client.connect();
    } catch (err) {
      this.client = null;
      console.error(
        '[auth-lockout] Redis unavailable; login lockout falls back to in-memory (single-instance only). Error:',
        err,
      );
    }
  }

  private key(email: string): string {
    return `lockout:${email.toLowerCase()}`;
  }

  private async readyClient(): Promise<import('ioredis').default | null> {
    await Promise.race([
      this.initPromise,
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
    if (this.client && (this.client as unknown as { status?: string }).status === 'ready') {
      return this.client;
    }
    return null;
  }

  async get(email: string): Promise<FailedLoginEntry | undefined> {
    const client = await this.readyClient();
    if (!client) return this.fallback.get(email);
    try {
      const raw = await client.get(this.key(email));
      return raw ? (JSON.parse(raw) as FailedLoginEntry) : undefined;
    } catch (err) {
      console.error('[auth-lockout] Redis get failed; using in-memory fallback:', err);
      return this.fallback.get(email);
    }
  }

  async recordFailure(email: string): Promise<FailedLoginEntry> {
    const client = await this.readyClient();
    if (!client) return this.fallback.recordFailure(email);
    try {
      // Read straight from Redis here (not via this.get()): get() falls
      // back to the in-memory store on error, and mixing the two stores
      // in one increment would double-count.
      const raw = await client.get(this.key(email));
      const existing = raw ? (JSON.parse(raw) as FailedLoginEntry) : undefined;
      const entry = existing ?? { count: 0, lockedUntil: null };
      entry.count += 1;
      if (entry.count >= MAX_FAILED_ATTEMPTS) {
        entry.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
      }
      // Failed-attempt counts expire 15 minutes after the last failure
      // (slight behaviour change vs the in-memory map, where sub-threshold
      // counts persisted until success — see PR body).
      await client.set(this.key(email), JSON.stringify(entry), 'PX', LOCKOUT_DURATION_MS);
      return entry;
    } catch (err) {
      console.error('[auth-lockout] Redis record failed; using in-memory fallback:', err);
      return this.fallback.recordFailure(email);
    }
  }

  async reset(email: string): Promise<void> {
    const client = await this.readyClient();
    await this.fallback.reset(email);
    if (!client) return;
    try {
      await client.del(this.key(email));
    } catch (err) {
      console.error('[auth-lockout] Redis reset failed (in-memory copy cleared):', err);
    }
  }

  async clear(): Promise<void> {
    const client = await this.readyClient();
    await this.fallback.clear();
    if (!client) return;
    try {
      const keys = await client.keys('lockout:*');
      if (keys.length > 0) await client.del(...keys);
    } catch (err) {
      console.error('[auth-lockout] Redis clear failed (in-memory copy cleared):', err);
    }
  }

  /** Disconnect from Redis (test teardown / graceful shutdown). */
  shutdown(): void {
    this.client?.disconnect();
    this.client = null;
    this.fallback.shutdown();
  }
}

/** Pick the lockout store: Redis when REDIS_URL is set, in-memory otherwise. */
export function createLoginLockoutStore(redisUrl?: string): LoginLockoutStore {
  const url = redisUrl ?? process.env.REDIS_URL;
  return url ? new RedisLoginLockoutStore(url) : new InMemoryLoginLockoutStore();
}

let defaultLockoutStore: LoginLockoutStore | null = null;

/** Module default store (created lazily so tests can reset it). */
export function getDefaultLockoutStore(): LoginLockoutStore {
  defaultLockoutStore ??= createLoginLockoutStore();
  return defaultLockoutStore;
}

export interface JwtPayload {
  sub: string; // userId
  org: string; // organisationId
  role: Role;
  homeOrg?: string; // agent's home org when switched to client org
  accessLevel?: string; // agent's access level on client org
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
    private lockoutStore: LoginLockoutStore = getDefaultLockoutStore(),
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
    const lockoutEntry = await this.lockoutStore.get(email);
    if (lockoutEntry?.lockedUntil) {
      const now = Date.now();
      if (lockoutEntry.lockedUntil > now) {
        const remainingMinutes = Math.ceil((lockoutEntry.lockedUntil - now) / 60_000);
        throw new TooManyRequestsError(
          `Account temporarily locked. Try again in ${remainingMinutes} minute${remainingMinutes === 1 ? '' : 's'}.`,
        );
      }
      // Lockout expired, clear it
      await this.lockoutStore.reset(email);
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
      await this.recordFailedAttempt(email);
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await this.recordFailedAttempt(email);
      throw new UnauthorizedError('Invalid email or password');
    }

    // Reset failed attempts on successful login
    await this.lockoutStore.reset(email);
    return user;
  }

  /**
   * Record a failed login attempt and lock the account if threshold is reached.
   */
  private async recordFailedAttempt(email: string): Promise<void> {
    await this.lockoutStore.recordFailure(email);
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

    const tokens = await this.generateTokenPair(userId, organisationId, role as Role);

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
    options?: { homeOrg?: string; accessLevel?: string },
  ): string {
    const payload: JwtPayload = { sub: userId, org: organisationId, role };
    if (options?.homeOrg) payload.homeOrg = options.homeOrg;
    if (options?.accessLevel) payload.accessLevel = options.accessLevel;
    const expiresInSeconds = parseExpiry(this.jwtExpiresIn);
    return jwt.sign(payload, this.jwtSecret, { expiresIn: expiresInSeconds });
  }

  async generateTokenPair(userId: string, organisationId: string, role: Role): Promise<TokenPair> {
    const accessToken = this.generateAccessToken(userId, organisationId, role);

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
 * Reset the failed login attempts store. For testing only.
 * Clears the module default store (the one AuthService uses when no
 * explicit store is injected).
 */
export function resetFailedLoginAttempts(): void {
  void getDefaultLockoutStore().clear();
}
