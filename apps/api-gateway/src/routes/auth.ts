// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Authentication Routes
 *
 * Public endpoints for signup, login, token refresh, and logout.
 * Protected endpoint for fetching current user info.
 *
 * POST /auth/signup   — Create organisation + first user
 * POST /auth/login    — Authenticate with email + password
 * POST /auth/refresh  — Refresh access token
 * POST /auth/logout   — Revoke refresh token
 * GET  /auth/me       — Get current user + org (requires JWT)
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { randomBytes, createHash, createPublicKey, createVerify } from 'node:crypto';
import { loadConfigOrExit } from '@clearcompliance/shared';
import {
  AuthService,
  ConflictError,
  UnauthorizedError,
  TooManyRequestsError,
} from '../services/authService.js';
import { requireAuth } from '../middleware/auth.js';
import { AuditLogService } from '../services/auditLogService.js';

// ============================================================================
// Xero JWKS cache for ID token verification
// ============================================================================

interface XeroJwk {
  kty: string;
  kid: string;
  use: string;
  n: string;
  e: string;
  alg?: string;
}

let xeroJwksCache: { keys: XeroJwk[]; fetchedAt: number } | null = null;
const JWKS_CACHE_TTL = 3600000; // 1 hour

async function getXeroJwks(): Promise<XeroJwk[]> {
  if (xeroJwksCache && Date.now() - xeroJwksCache.fetchedAt < JWKS_CACHE_TTL) {
    return xeroJwksCache.keys;
  }
  const discoveryRes = await fetch('https://identity.xero.com/.well-known/openid-configuration');
  if (!discoveryRes.ok) throw new Error('Failed to fetch Xero OIDC discovery');
  const discovery = (await discoveryRes.json()) as { jwks_uri: string };

  const jwksRes = await fetch(discovery.jwks_uri);
  if (!jwksRes.ok) throw new Error('Failed to fetch Xero JWKS');
  const jwks = (await jwksRes.json()) as { keys: XeroJwk[] };

  xeroJwksCache = { keys: jwks.keys, fetchedAt: Date.now() };
  return jwks.keys;
}

function verifyXeroIdToken(
  token: string,
  keys: XeroJwk[],
): { email?: string; given_name?: string; family_name?: string } {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid ID token format');

  // Decode header to find kid
  const header = JSON.parse(Buffer.from(parts[0]!, 'base64url').toString('utf-8')) as {
    kid?: string;
    alg?: string;
  };
  const kid = header.kid;
  const alg = header.alg || 'RS256';

  if (alg !== 'RS256') throw new Error(`Unsupported algorithm: ${alg}`);

  const jwk = kid ? keys.find((k) => k.kid === kid) : keys[0];
  if (!jwk) throw new Error('No matching key found in Xero JWKS');

  // Build public key from JWK
  const publicKey = createPublicKey({
    key: {
      kty: jwk.kty,
      n: jwk.n,
      e: jwk.e,
    },
    format: 'jwk',
  });

  // Verify RS256 signature
  const signingInput = `${parts[0]}.${parts[1]}`;
  const signature = Buffer.from(parts[2]!, 'base64url');
  const verifier = createVerify('RSA-SHA256');
  verifier.update(signingInput);
  if (!verifier.verify(publicKey, signature)) {
    throw new Error('Invalid ID token signature');
  }

  return JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf-8'));
}

// ============================================================================
// OAuth State Store — pluggable backend (in-memory default, Redis for multi-instance)
// ============================================================================

interface OAuthStateData {
  codeVerifier: string;
  mode: 'login' | 'signup';
  redirectUri: string;
  createdAt: number;
}

interface OAuthStateStore {
  set(state: string, data: OAuthStateData, ttlMs: number): Promise<void>;
  get(state: string): Promise<OAuthStateData | null>;
  delete(state: string): Promise<void>;
}

class InMemoryOAuthStateStore implements OAuthStateStore {
  private store = new Map<string, { data: OAuthStateData; expiresAt: number }>();
  private cleanupTimer: ReturnType<typeof setInterval>;

  constructor() {
    this.cleanupTimer = setInterval(() => this.cleanup(), 5 * 60 * 1000);
    this.cleanupTimer.unref();
  }

  async set(state: string, data: OAuthStateData, ttlMs: number): Promise<void> {
    this.store.set(state, { data, expiresAt: Date.now() + ttlMs });
  }

  async get(state: string): Promise<OAuthStateData | null> {
    const entry = this.store.get(state);
    if (!entry || entry.expiresAt < Date.now()) {
      this.store.delete(state);
      return null;
    }
    return entry.data;
  }

  async delete(state: string): Promise<void> {
    this.store.delete(state);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt < now) this.store.delete(key);
    }
  }
}

class RedisOAuthStateStore implements OAuthStateStore {
  private client: import('ioredis').default | null = null;
  private fallback = new InMemoryOAuthStateStore();
  private prefix: string;

  constructor(redisUrl: string, prefix = 'oauth_state:') {
    this.prefix = prefix;
    this.initClient(redisUrl);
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
    } catch {
      this.client = null;
    }
  }

  async set(state: string, data: OAuthStateData, ttlMs: number): Promise<void> {
    if (!this.client) return this.fallback.set(state, data, ttlMs);
    await this.client.set(this.prefix + state, JSON.stringify(data), 'PX', ttlMs);
  }

  async get(state: string): Promise<OAuthStateData | null> {
    if (!this.client) return this.fallback.get(state);
    const raw = await this.client.get(this.prefix + state);
    return raw ? (JSON.parse(raw) as OAuthStateData) : null;
  }

  async delete(state: string): Promise<void> {
    if (!this.client) return this.fallback.delete(state);
    await this.client.del(this.prefix + state);
  }
}

// Auto-select store based on REDIS_URL
const oauthStateStore: OAuthStateStore = process.env.REDIS_URL
  ? new RedisOAuthStateStore(process.env.REDIS_URL)
  : new InMemoryOAuthStateStore();

const config = loadConfigOrExit();

const SignupSchema = z.object({
  orgName: z.string().min(2).max(100),
  name: z.string().min(1).max(100).optional(),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  // APP 5 (audit fix): terms acceptance must be enforced at the API, not just
  // the UI. Require an explicit `true` so a direct API call cannot bypass it.
  acceptTerms: z.boolean().refine((v) => v === true, {
    message: 'You must accept the terms and conditions to sign up',
  }),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const RefreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export async function authRoutes(fastify: FastifyInstance) {
  // Create AuthService once at registration time (6.4j optimisation)
  const jwtSecret = config.security.jwtSecret;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required for authentication');
  }
  const authService = new AuthService(
    fastify.prisma,
    jwtSecret,
    config.security.jwtExpiresIn,
    7,
    config.security.jwtSecretPrevious,
  );
  fastify.post(
    '/auth/signup',
    {
      schema: {
        tags: ['auth'],
        summary: 'Create a new organisation and admin user',
        body: {
          type: 'object',
          properties: {
            orgName: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            password: { type: 'string', minLength: 8 },
            acceptTerms: { type: 'boolean', const: true },
          },
          required: ['orgName', 'email', 'password', 'acceptTerms'],
        },
      },
    },
    async (request, reply) => {
      const body = SignupSchema.parse(request.body);
      const service = authService;

      try {
        const result = await service.signup(body.orgName, body.email, body.password, {
          name: body.name,
          acceptTerms: body.acceptTerms,
        });
        return reply.status(201).send(result);
      } catch (err) {
        if (err instanceof ConflictError) {
          return reply.status(409).send({ error: 'Conflict', message: err.message });
        }
        throw err;
      }
    },
  );

  fastify.post(
    '/auth/login',
    {
      schema: {
        tags: ['auth'],
        summary: 'Authenticate with email and password',
        body: {
          type: 'object',
          properties: {
            email: { type: 'string', format: 'email' },
            password: { type: 'string' },
          },
          required: ['email', 'password'],
        },
      },
    },
    async (request, reply) => {
      const body = LoginSchema.parse(request.body);
      const service = authService;

      try {
        const user = await service.validateCredentials(body.email, body.password);

        // If MFA is enabled, return a challenge instead of full tokens
        if (user.mfaEnabled && user.mfaMethod) {
          const mfaSessionToken = service.generateMfaSessionToken(
            user.id,
            user.organisationId,
            user.role,
          );
          return {
            requiresMfa: true,
            mfaSessionToken,
            mfaMethod: user.mfaMethod,
          };
        }

        const result = await service.generateAuthResult(
          user.id,
          user.email,
          user.role,
          user.organisationId,
        );
        return result;
      } catch (err) {
        if (err instanceof TooManyRequestsError) {
          return reply.status(429).send({ error: 'Too Many Requests', message: err.message });
        }
        if (err instanceof UnauthorizedError) {
          return reply.status(401).send({ error: 'Unauthorized', message: err.message });
        }
        throw err;
      }
    },
  );

  fastify.post(
    '/auth/refresh',
    {
      schema: {
        tags: ['auth'],
        summary: 'Refresh access token using refresh token',
        body: {
          type: 'object',
          properties: { refreshToken: { type: 'string' } },
          required: ['refreshToken'],
        },
      },
    },
    async (request, reply) => {
      const body = RefreshSchema.parse(request.body);
      const service = authService;

      try {
        const result = await service.refreshAccessToken(body.refreshToken);
        return result;
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          return reply.status(401).send({ error: 'Unauthorized', message: err.message });
        }
        throw err;
      }
    },
  );

  fastify.post(
    '/auth/logout',
    {
      schema: {
        tags: ['auth'],
        summary: 'Revoke refresh token',
        body: {
          type: 'object',
          properties: { refreshToken: { type: 'string' } },
          required: ['refreshToken'],
        },
      },
    },
    async (request) => {
      const body = RefreshSchema.parse(request.body);
      const service = authService;
      await service.revokeRefreshToken(body.refreshToken);
      return { ok: true };
    },
  );

  fastify.get(
    '/auth/me',
    {
      schema: {
        tags: ['auth'],
        summary: 'Get current authenticated user and organisation',
      },
    },
    async (request) => {
      const auth = requireAuth(request);
      const service = authService;
      return service.getMe(auth.userId, auth.organisationId);
    },
  );

  /**
   * POST /auth/change-password
   *
   * Change the current user's password. Requires JWT auth.
   */
  fastify.post(
    '/auth/change-password',
    {
      schema: {
        tags: ['auth'],
        summary: 'Change password for the authenticated user',
        body: {
          type: 'object',
          properties: {
            currentPassword: { type: 'string' },
            newPassword: { type: 'string', minLength: 8 },
          },
          required: ['currentPassword', 'newPassword'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireAuth(request);
      const body = ChangePasswordSchema.parse(request.body);

      const user = await fastify.prisma.user.findUnique({
        where: { id: auth.userId },
      });

      if (!user || !user.passwordHash) {
        return reply.status(404).send({ error: 'Not Found', message: 'User not found' });
      }

      const valid = await bcrypt.compare(body.currentPassword, user.passwordHash);
      if (!valid) {
        return reply
          .status(401)
          .send({ error: 'Unauthorized', message: 'Current password is incorrect' });
      }

      const passwordHash = await bcrypt.hash(body.newPassword, 12);
      await fastify.prisma.user.update({
        where: { id: auth.userId },
        data: { passwordHash },
      });

      // Revoke all refresh tokens to force re-login on all devices
      const service = authService;
      await service.revokeAllUserTokens(auth.userId);

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'User',
        entityId: auth.userId,
        action: 'UPDATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { subAction: 'PASSWORD_CHANGE' },
      });

      return { success: true };
    },
  );

  // =========================================================================
  // Xero SSO (OpenID Connect)
  // =========================================================================

  const XO_TTL = 10 * 60 * 1000; // 10-minute PKCE state TTL

  /**
   * POST /auth/xero/authorize — Start Xero SSO flow
   */
  fastify.post(
    '/auth/xero/authorize',
    {
      schema: {
        tags: ['auth'],
        summary: 'Start Xero SSO authorization',
        body: {
          type: 'object',
          properties: {
            mode: { type: 'string', enum: ['login', 'signup'] },
            redirectUri: { type: 'string' },
          },
          required: ['mode', 'redirectUri'],
        },
      },
    },
    async (request, reply) => {
      const { mode, redirectUri } = request.body as {
        mode: 'login' | 'signup';
        redirectUri: string;
      };

      const xeroClientId = config.security.xeroClientId;
      if (!xeroClientId) {
        return reply.status(503).send({ error: 'Xero SSO not configured' });
      }

      // Generate state + PKCE
      const state = randomBytes(32).toString('hex');
      const codeVerifier = randomBytes(64).toString('hex').substring(0, 128);
      const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

      await oauthStateStore.set(
        state,
        { codeVerifier, mode, redirectUri, createdAt: Date.now() },
        XO_TTL,
      );

      const authUrl = new URL('https://login.xero.com/identity/connect/authorize');
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('client_id', xeroClientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('scope', 'openid profile email offline_access');
      authUrl.searchParams.set('state', state);
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');

      return { authorizationUrl: authUrl.toString(), state };
    },
  );

  /**
   * POST /auth/xero/callback — Complete Xero SSO
   */
  fastify.post(
    '/auth/xero/callback',
    {
      schema: {
        tags: ['auth'],
        summary: 'Complete Xero SSO callback',
        body: {
          type: 'object',
          properties: {
            code: { type: 'string' },
            state: { type: 'string' },
            orgName: { type: 'string' },
          },
          required: ['code', 'state'],
        },
      },
    },
    async (request, reply) => {
      const { code, state, orgName } = request.body as {
        code: string;
        state: string;
        orgName?: string;
      };

      const stateData = await oauthStateStore.get(state);
      if (!stateData) {
        return reply.status(400).send({ error: 'Invalid or expired state parameter' });
      }
      await oauthStateStore.delete(state);

      const xeroClientId = config.security.xeroClientId!;
      const xeroClientSecret = config.security.xeroClientSecret;
      if (!xeroClientSecret) {
        return reply.status(503).send({ error: 'Xero SSO not configured' });
      }

      // Exchange code for tokens
      const tokenResponse = await fetch('https://identity.xero.com/connect/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(`${xeroClientId}:${xeroClientSecret}`).toString('base64')}`,
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: stateData.redirectUri,
          code_verifier: stateData.codeVerifier,
        }),
      });

      if (!tokenResponse.ok) {
        const errText = await tokenResponse.text();
        fastify.log.error({ error: errText }, 'Xero token exchange failed');
        return reply.status(400).send({ error: 'Token exchange failed' });
      }

      const tokens = (await tokenResponse.json()) as { id_token?: string; access_token: string };

      // Verify ID token signature against Xero's JWKS before trusting payload
      if (!tokens.id_token) {
        return reply.status(400).send({ error: 'No ID token in response' });
      }

      let idPayload: { email?: string; given_name?: string; family_name?: string };
      try {
        const jwks = await getXeroJwks();
        idPayload = verifyXeroIdToken(tokens.id_token, jwks);
      } catch (err) {
        fastify.log.error({ error: err }, 'Xero ID token verification failed');
        return reply.status(400).send({ error: 'ID token verification failed' });
      }

      const email = idPayload.email;
      if (!email) {
        return reply.status(400).send({ error: 'No email in Xero ID token' });
      }

      const service = authService;

      try {
        if (stateData.mode === 'login') {
          // Find user by email (raw SQL to bypass tenant isolation)
          const users = await fastify.prisma.$queryRaw<
            Array<{ id: string; email: string; role: string; organisationId: string }>
          >`SELECT id, email, role, "organisationId" FROM users WHERE email = ${email} LIMIT 1`;

          const user = users[0];
          if (!user) {
            return reply
              .status(404)
              .send({ error: 'No account found with this Xero email. Please sign up first.' });
          }

          return service.generateAuthResult(user.id, user.email, user.role, user.organisationId);
        } else {
          // Signup mode
          if (!orgName) {
            return reply.status(400).send({ error: 'Organisation name is required for signup' });
          }
          return service.signupWithXero(email, orgName);
        }
      } catch (err) {
        if (err instanceof ConflictError) {
          return reply.status(409).send({ error: 'Conflict', message: err.message });
        }
        fastify.log.error({ err }, 'Xero SSO callback error');
        return reply.status(500).send({ error: 'Authentication failed' });
      }
    },
  );
}
