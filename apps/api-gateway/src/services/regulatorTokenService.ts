// Proprietary and confidential. Unauthorized copying is prohibited.

import type { PrismaClient } from '@prisma/client';
import { randomBytes } from 'crypto';
import { sha256 } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';
import { runWithTenantContext } from '../middleware/tenantIsolation.js';

const DEFAULT_EXPIRY_DAYS = 7;
const MAX_EXPIRY_DAYS = 30;
const TOKEN_PREFIX = 'rgtr_'; // Regulator token prefix
const TOKEN_BYTES = 32; // 256 bits of entropy

export interface IssuedToken {
  id: string;
  organisationId: string;
  name: string;
  plaintext: string; // Only returned once at issuance!
  expiresAt: Date;
  issuedAt: Date;
}

export interface RegulatorTokenInfo {
  id: string;
  organisationId: string;
  name: string;
  issuedByUserId: string;
  issuedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
  useCount: number;
  isValid: boolean;
}

export interface TokenValidationResult {
  valid: boolean;
  reason?: string;
  token?: {
    id: string;
    organisationId: string;
    name: string;
  };
}

export class RegulatorTokenService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Issue a new regulator token
   *
   * Returns the plaintext token ONCE - it cannot be retrieved again.
   * The token is stored as a SHA-256 hash.
   */
  async issueToken(
    organisationId: string,
    issuedByUserId: string,
    name: string,
    expiryDays: number = DEFAULT_EXPIRY_DAYS,
    requestId?: string,
  ): Promise<IssuedToken> {
    // Validate expiry
    if (expiryDays < 1 || expiryDays > MAX_EXPIRY_DAYS) {
      throw new Error(`Expiry must be between 1 and ${MAX_EXPIRY_DAYS} days`);
    }

    // Generate secure random token
    const randomPart = randomBytes(TOKEN_BYTES).toString('base64url');
    const plaintext = `${TOKEN_PREFIX}${randomPart}`;

    // Hash for storage
    const tokenHash = sha256(plaintext);

    // Calculate expiry
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiryDays * 24 * 60 * 60 * 1000);

    // Create token in transaction with audit
    const token = await this.prisma.$transaction(async (tx) => {
      const created = await tx.regulatorToken.create({
        data: {
          organisationId,
          tokenHash,
          name,
          issuedByUserId,
          expiresAt,
        },
      });

      // Audit the issuance
      const auditService = new AuditLogService(tx as any);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'RegulatorToken',
        entityId: created.id,
        action: 'CREATE',
        actorUserId: issuedByUserId,
        requestId,
        metadata: {
          name,
          expiresAt: expiresAt.toISOString(),
          expiryDays,
        },
      });

      return created;
    });

    return {
      id: token.id,
      organisationId: token.organisationId,
      name: token.name,
      plaintext, // Only time this is returned!
      expiresAt: token.expiresAt,
      issuedAt: token.issuedAt,
    };
  }

  /**
   * Validate a regulator token
   *
   * Returns validation result with token info if valid.
   */
  async validateToken(plaintextToken: string): Promise<TokenValidationResult> {
    // Check prefix
    if (!plaintextToken.startsWith(TOKEN_PREFIX)) {
      return { valid: false, reason: 'Invalid token format' };
    }

    // Hash the token to look it up
    const tokenHash = sha256(plaintextToken);

    const token = await this.prisma.regulatorToken.findUnique({
      where: { tokenHash },
      select: { id: true, organisationId: true, name: true, expiresAt: true, revokedAt: true },
    });

    if (!token) {
      return { valid: false, reason: 'Token not found' };
    }

    // Check if revoked
    if (token.revokedAt) {
      return { valid: false, reason: 'Token has been revoked' };
    }

    // Check if expired
    if (token.expiresAt < new Date()) {
      return { valid: false, reason: 'Token has expired' };
    }

    // Token is valid - update usage stats
    await runWithTenantContext(token.organisationId, async () =>
      this.prisma.regulatorToken.update({
        where: { id: token.id, organisationId: token.organisationId },
        data: {
          lastUsedAt: new Date(),
          useCount: { increment: 1 },
        },
      }),
    );

    return {
      valid: true,
      token: {
        id: token.id,
        organisationId: token.organisationId,
        name: token.name,
      },
    };
  }

  /**
   * Revoke a regulator token
   */
  async revokeToken(
    organisationId: string,
    tokenId: string,
    revokedByUserId: string,
    requestId?: string,
  ): Promise<void> {
    const token = await this.prisma.regulatorToken.findFirst({
      where: { id: tokenId, organisationId },
    });

    if (!token) {
      throw new Error('Token not found');
    }

    if (token.revokedAt) {
      throw new Error('Token is already revoked');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.regulatorToken.update({
        where: { id: tokenId },
        data: {
          revokedAt: new Date(),
          revokedByUserId,
        },
      });

      // Audit the revocation
      const auditService = new AuditLogService(tx as any);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'RegulatorToken',
        entityId: tokenId,
        action: 'DELETE',
        actorUserId: revokedByUserId,
        requestId,
        metadata: { name: token.name },
      });
    });
  }

  /**
   * List all regulator tokens for an organisation
   */
  async listTokens(organisationId: string): Promise<RegulatorTokenInfo[]> {
    const tokens = await this.prisma.regulatorToken.findMany({
      where: { organisationId },
      orderBy: { issuedAt: 'desc' },
    });

    const now = new Date();

    return tokens.map((t) => ({
      id: t.id,
      organisationId: t.organisationId,
      name: t.name,
      issuedByUserId: t.issuedByUserId,
      issuedAt: t.issuedAt,
      expiresAt: t.expiresAt,
      revokedAt: t.revokedAt,
      lastUsedAt: t.lastUsedAt,
      useCount: t.useCount,
      isValid: !t.revokedAt && t.expiresAt > now,
    }));
  }

  /**
   * Record an access event for a regulator token
   */
  async recordAccess(
    tokenId: string,
    organisationId: string,
    accessedResource: string,
    requestId?: string,
  ): Promise<void> {
    const auditService = new AuditLogService(this.prisma);
    await auditService.emitAuditEvent({
      organisationId,
      entityType: 'RegulatorAccess',
      entityId: accessedResource,
      action: 'ACCESS',
      actorUserId: null, // Regulator, not a user
      requestId,
      metadata: {
        actorType: 'REGULATOR',
        tokenId,
      },
    });
  }
}
