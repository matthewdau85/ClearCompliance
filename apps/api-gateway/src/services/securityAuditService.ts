// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Security Audit Service
 *
 * Provides functions for logging security-relevant events.
 * Events are stored in the security_audit_log table for monitoring and compliance.
 */

import type { PrismaClient, Prisma, SecurityEventSeverity } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('security-audit');

// Event types for type safety
export type SecurityEventType =
  | 'AUTH_SUCCESS'
  | 'AUTH_FAILURE'
  | 'AUTH_LOCKOUT'
  | 'AUTHZ_DENIED'
  | 'RATE_LIMITED'
  | 'SUSPICIOUS_REQUEST'
  | 'TOKEN_ISSUED'
  | 'TOKEN_REVOKED'
  | 'TOKEN_EXPIRED_USE'
  | 'CREDENTIAL_CHANGE'
  | 'ROLE_CHANGE'
  | 'DATA_EXPORT'
  | 'CONFIG_CHANGE';

export interface SecurityAuditEvent {
  eventType: SecurityEventType;
  severity?: SecurityEventSeverity;
  userId?: string;
  organisationId?: string;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  endpoint?: string;
  method?: string;
  message?: string;
  details?: Record<string, unknown>;
  riskScore?: number;
  blocked?: boolean;
}

/**
 * Log a security audit event
 */
export async function logSecurityEvent(
  prisma: PrismaClient,
  event: SecurityAuditEvent,
): Promise<void> {
  try {
    await prisma.securityAuditLog.create({
      data: {
        eventType: event.eventType,
        severity: event.severity ?? 'INFO',
        userId: event.userId,
        organisationId: event.organisationId,
        ipAddress: event.ipAddress,
        userAgent: event.userAgent,
        requestId: event.requestId,
        endpoint: event.endpoint,
        method: event.method,
        message: event.message,
        details: (event.details ?? undefined) as Prisma.InputJsonValue | undefined,
        riskScore: event.riskScore ?? 0,
        blocked: event.blocked ?? false,
      },
    });
  } catch (error) {
    // Log but don't fail the request
    // Security logging should never block business operations
    logger.error({ err: error }, 'Failed to log security event');
  }
}

/**
 * Extract security-relevant info from a Fastify request
 */
export function extractRequestContext(request: FastifyRequest): {
  ipAddress: string;
  userAgent: string;
  requestId: string;
  endpoint: string;
  method: string;
  userId?: string;
  organisationId?: string;
} {
  // Get IP address (handle proxied requests)
  const forwardedFor = request.headers['x-forwarded-for'];
  const ipAddress =
    (Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0]?.trim()
        : request.ip) || 'unknown';

  return {
    ipAddress,
    userAgent: (request.headers['user-agent'] as string) || 'unknown',
    requestId: (request.headers['x-request-id'] as string) || 'unknown',
    endpoint: request.url,
    method: request.method,
    userId: request.auth?.userId,
    organisationId: request.auth?.organisationId,
  };
}

/**
 * Log authentication success
 */
export async function logAuthSuccess(prisma: PrismaClient, request: FastifyRequest): Promise<void> {
  const context = extractRequestContext(request);
  await logSecurityEvent(prisma, {
    eventType: 'AUTH_SUCCESS',
    severity: 'INFO',
    ...context,
    message: 'User authenticated successfully',
  });
}

/**
 * Log authentication failure
 */
export async function logAuthFailure(
  prisma: PrismaClient,
  request: FastifyRequest,
  reason: string,
): Promise<void> {
  const context = extractRequestContext(request);
  await logSecurityEvent(prisma, {
    eventType: 'AUTH_FAILURE',
    severity: 'WARNING',
    ...context,
    message: `Authentication failed: ${reason}`,
    riskScore: 30,
    details: { reason },
  });
}

/**
 * Log authorization denial
 */
export async function logAuthzDenied(
  prisma: PrismaClient,
  request: FastifyRequest,
  requiredPermission: string,
): Promise<void> {
  const context = extractRequestContext(request);
  await logSecurityEvent(prisma, {
    eventType: 'AUTHZ_DENIED',
    severity: 'WARNING',
    ...context,
    message: `Authorization denied: missing ${requiredPermission}`,
    riskScore: 40,
    details: { requiredPermission },
  });
}

/**
 * Log rate limiting event
 */
export async function logRateLimited(prisma: PrismaClient, request: FastifyRequest): Promise<void> {
  const context = extractRequestContext(request);
  await logSecurityEvent(prisma, {
    eventType: 'RATE_LIMITED',
    severity: 'WARNING',
    ...context,
    message: 'Request rate limited',
    riskScore: 50,
    blocked: true,
  });
}

/**
 * Log suspicious request
 */
export async function logSuspiciousRequest(
  prisma: PrismaClient,
  request: FastifyRequest,
  reason: string,
  riskScore: number = 70,
): Promise<void> {
  const context = extractRequestContext(request);
  await logSecurityEvent(prisma, {
    eventType: 'SUSPICIOUS_REQUEST',
    severity: 'ERROR',
    ...context,
    message: `Suspicious request detected: ${reason}`,
    riskScore,
    details: { reason },
  });
}

/**
 * Log token issuance
 */
export async function logTokenIssued(
  prisma: PrismaClient,
  request: FastifyRequest,
  tokenType: string,
  tokenName: string,
): Promise<void> {
  const context = extractRequestContext(request);
  await logSecurityEvent(prisma, {
    eventType: 'TOKEN_ISSUED',
    severity: 'INFO',
    ...context,
    message: `${tokenType} token issued: ${tokenName}`,
    details: { tokenType, tokenName },
  });
}

/**
 * Log token revocation
 */
export async function logTokenRevoked(
  prisma: PrismaClient,
  request: FastifyRequest,
  tokenType: string,
  tokenId: string,
): Promise<void> {
  const context = extractRequestContext(request);
  await logSecurityEvent(prisma, {
    eventType: 'TOKEN_REVOKED',
    severity: 'INFO',
    ...context,
    message: `${tokenType} token revoked`,
    details: { tokenType, tokenId },
  });
}

/**
 * Log data export
 */
export async function logDataExport(
  prisma: PrismaClient,
  request: FastifyRequest,
  exportType: string,
  recordCount: number,
): Promise<void> {
  const context = extractRequestContext(request);
  await logSecurityEvent(prisma, {
    eventType: 'DATA_EXPORT',
    severity: 'INFO',
    ...context,
    message: `Data exported: ${exportType} (${recordCount} records)`,
    details: { exportType, recordCount },
  });
}
