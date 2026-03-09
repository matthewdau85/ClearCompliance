// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Structured Error Handler (Phase D + M3)
 *
 * Returns consistent error responses in the format:
 * { error: { code, message, details? } }
 */

import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { ZodError } from 'zod';
import * as Sentry from '@sentry/node';
import { AuthorizationError } from '@clearcompliance/shared';
import { MfaRequiredError } from './errors.js';
import { VersionConflictError } from '../services/periodService.js';

/**
 * Structured error codes for API responses.
 */
export const ErrorCode = {
  // Client errors
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  AUTHORIZATION_ERROR: 'AUTHORIZATION_ERROR',
  AUTHENTICATION_ERROR: 'AUTHENTICATION_ERROR',
  MFA_REQUIRED: 'MFA_REQUIRED',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  BAD_REQUEST: 'BAD_REQUEST',
  IMMUTABILITY_VIOLATION: 'IMMUTABILITY_VIOLATION',

  // Server errors
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
} as const;

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode];

/** Build a structured error response body. */
function errorResponse(code: ErrorCodeType, message: string, details?: unknown) {
  return {
    error: {
      code,
      message,
      ...(details !== undefined && { details }),
    },
  };
}

export function errorHandler(error: unknown, _request: FastifyRequest, reply: FastifyReply): void {
  // Version conflict (optimistic locking)
  if (error instanceof VersionConflictError) {
    reply.status(error.statusCode).send(errorResponse(ErrorCode.CONFLICT, error.message));
    return;
  }

  // Authorization errors (RBAC)
  if (error instanceof AuthorizationError) {
    reply
      .status(error.statusCode)
      .send(errorResponse(ErrorCode.AUTHORIZATION_ERROR, error.message));
    return;
  }

  // MFA step-up required (privilege-sensitive actions)
  if (error instanceof MfaRequiredError) {
    reply.status(403).send(errorResponse(ErrorCode.MFA_REQUIRED, error.message));
    return;
  }

  // Zod validation errors
  if (error instanceof ZodError) {
    reply
      .status(400)
      .send(errorResponse(ErrorCode.VALIDATION_ERROR, 'Request validation failed', error.issues));
    return;
  }

  // Prisma known errors
  if (error instanceof PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      reply.status(409).send(errorResponse(ErrorCode.CONFLICT, 'Resource already exists'));
      return;
    }

    _request.log.error({ prismaCode: error.code, meta: error.meta }, 'Database request error');
    reply.status(400).send(errorResponse(ErrorCode.DATABASE_ERROR, 'Database request error'));
    return;
  }

  // Immutability violation (from Prisma middleware)
  if (error instanceof Error && error.message.includes('Immutability violation')) {
    reply.status(403).send(errorResponse(ErrorCode.IMMUTABILITY_VIOLATION, error.message));
    return;
  }

  // Tenant isolation violation (from Prisma middleware)
  if (
    error instanceof Error &&
    (error.message.includes('Tenant context required') ||
      error.message.includes('Tenant isolation violation'))
  ) {
    reply.status(403).send(errorResponse(ErrorCode.AUTHORIZATION_ERROR, 'Access denied'));
    return;
  }

  // Access level violations (READ_ONLY / LIMITED agent access)
  if (
    error instanceof Error &&
    (error.message.startsWith('Read-only access:') || error.message.startsWith('Limited access:'))
  ) {
    reply.status(403).send(errorResponse(ErrorCode.AUTHORIZATION_ERROR, error.message));
    return;
  }

  // Prisma P2025: Record not found on update/delete
  if (error instanceof PrismaClientKnownRequestError && error.code === 'P2025') {
    reply.status(404).send(errorResponse(ErrorCode.NOT_FOUND, 'Record not found'));
    return;
  }

  // Service-level "not found" errors → 404 (sanitized to prevent entity enumeration)
  if (error instanceof Error && /not found$/i.test(error.message)) {
    _request.log.info({ detail: error.message }, 'Resource not found');
    reply.status(404).send(errorResponse(ErrorCode.NOT_FOUND, 'Resource not found'));
    return;
  }

  // Fastify-shaped errors (rate limit, not found, etc.)
  const isFastifyError =
    typeof error === 'object' && error !== null && 'statusCode' in error && 'message' in error;

  if (isFastifyError) {
    const fe = error as FastifyError;
    const statusCode = fe.statusCode || 500;
    const code =
      statusCode === 429
        ? ErrorCode.RATE_LIMITED
        : statusCode === 404
          ? ErrorCode.NOT_FOUND
          : statusCode < 500
            ? ErrorCode.BAD_REQUEST
            : ErrorCode.INTERNAL_ERROR;
    // Include validation details for 400 errors (Fastify schema validation)
    const details =
      statusCode === 400 && (fe as any).validation ? (fe as any).validation : undefined;
    reply.status(statusCode).send(errorResponse(code, fe.message || 'Request failed', details));
    return;
  }

  // Generic Error instances — sanitize to avoid leaking internals
  if (error instanceof Error) {
    Sentry.captureException(error);
    reply.status(500).send(errorResponse(ErrorCode.INTERNAL_ERROR, 'Internal server error'));
    return;
  }

  Sentry.captureException(error);
  reply.status(500).send(errorResponse(ErrorCode.INTERNAL_ERROR, 'Unexpected error'));
}

// Re-export for backward compatibility
export { MfaRequiredError } from './errors.js';
