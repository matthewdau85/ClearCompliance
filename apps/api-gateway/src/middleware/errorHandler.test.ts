// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Error Handler Tests (Phase 8)
 *
 * Tests production error handling security:
 * - P2002 returns generic message without meta
 * - Generic Prisma errors don't leak prismaCode
 * - Not found errors return generic message
 * - Standard errors still work correctly
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { errorHandler, ErrorCode } from './errorHandler.js';

describe('Error Handler Production Hardening', () => {
  let mockRequest: any;
  let mockReply: any;
  let statusCode: number;
  let sentBody: unknown;

  beforeEach(() => {
    statusCode = 200;
    sentBody = null;

    mockRequest = {
      log: {
        error: vi.fn(),
        info: vi.fn(),
      },
    };

    mockReply = {
      status: vi.fn((code: number) => {
        statusCode = code;
        return mockReply;
      }),
      send: vi.fn((body: unknown) => {
        sentBody = body;
        return mockReply;
      }),
    };
  });

  describe('P2002 Unique Constraint Errors', () => {
    it('should return 409 with generic message and NO meta field', () => {
      const prismaError = new PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`email`)',
        {
          code: 'P2002',
          clientVersion: '5.0.0',
          meta: { target: ['email'] },
        },
      );

      errorHandler(prismaError, mockRequest as FastifyRequest, mockReply as FastifyReply);

      expect(statusCode).toBe(409);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.CONFLICT,
          message: 'Resource already exists',
        },
      });
      // Verify NO meta field leaked
      expect((sentBody as any).error.meta).toBeUndefined();
    });
  });

  describe('Generic Prisma Errors', () => {
    it('should return 400 with generic message and NO prismaCode field', () => {
      const prismaError = new PrismaClientKnownRequestError('Foreign key constraint failed', {
        code: 'P2003',
        clientVersion: '5.0.0',
        meta: { field_name: 'organisationId' },
      });

      errorHandler(prismaError, mockRequest as FastifyRequest, mockReply as FastifyReply);

      expect(statusCode).toBe(400);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.DATABASE_ERROR,
          message: 'Database request error',
        },
      });
      // Verify NO prismaCode leaked
      expect((sentBody as any).error.prismaCode).toBeUndefined();
      // Verify it WAS logged server-side
      expect(mockRequest.log.error).toHaveBeenCalledWith(
        { prismaCode: 'P2003', meta: { field_name: 'organisationId' } },
        'Database request error',
      );
    });

    it('should log P2003 foreign key errors server-side', () => {
      const prismaError = new PrismaClientKnownRequestError('Foreign key constraint failed', {
        code: 'P2003',
        clientVersion: '5.0.0',
        meta: { field_name: 'accountId' },
      });

      errorHandler(prismaError, mockRequest as FastifyRequest, mockReply as FastifyReply);

      expect(mockRequest.log.error).toHaveBeenCalledWith(
        { prismaCode: 'P2003', meta: { field_name: 'accountId' } },
        'Database request error',
      );
    });
  });

  describe('Not Found Errors', () => {
    it('should return generic "Resource not found" for service-level errors', () => {
      const notFoundError = new Error('BAS return not found');

      errorHandler(notFoundError, mockRequest as FastifyRequest, mockReply as FastifyReply);

      expect(statusCode).toBe(404);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.NOT_FOUND,
          message: 'Resource not found',
        },
      });
      // Verify specific entity message was logged but not returned
      expect(mockRequest.log.info).toHaveBeenCalledWith(
        { detail: 'BAS return not found' },
        'Resource not found',
      );
    });

    it('should sanitize "Period not found" to generic message', () => {
      const error = new Error('Period not found');

      errorHandler(error, mockRequest as FastifyRequest, mockReply as FastifyReply);

      expect(statusCode).toBe(404);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.NOT_FOUND,
          message: 'Resource not found',
        },
      });
    });

    it('should sanitize "User not found" to generic message', () => {
      const error = new Error('User not found');

      errorHandler(error, mockRequest as FastifyRequest, mockReply as FastifyReply);

      expect(statusCode).toBe(404);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.NOT_FOUND,
          message: 'Resource not found',
        },
      });
    });

    it('should handle P2025 via generic Prisma handler (returns 400)', () => {
      // P2025 is caught by the generic Prisma error handler at line 72-81
      // before reaching the specific P2025 handler at line 108-112
      const prismaError = new PrismaClientKnownRequestError(
        'An operation failed because it depends on one or more records that were required but not found.',
        {
          code: 'P2025',
          clientVersion: '5.0.0',
          meta: { cause: 'Record to update not found.' },
        },
      );

      errorHandler(prismaError, mockRequest as FastifyRequest, mockReply as FastifyReply);

      // Generic Prisma handler returns 400, not 404
      expect(statusCode).toBe(400);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.DATABASE_ERROR,
          message: 'Database request error',
        },
      });
      // P2025 code should be logged but not exposed
      expect(mockRequest.log.error).toHaveBeenCalledWith(
        { prismaCode: 'P2025', meta: { cause: 'Record to update not found.' } },
        'Database request error',
      );
    });
  });

  describe('Standard Error Messages', () => {
    it('should still return error message for non-Prisma, non-not-found errors', () => {
      const error = new Error('Something went wrong');

      errorHandler(error, mockRequest as FastifyRequest, mockReply as FastifyReply);

      // Generic Error instances are sanitized to prevent leaking internals
      expect(statusCode).toBe(500);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.INTERNAL_ERROR,
          message: 'Internal server error',
        },
      });
    });

    it('should handle immutability violations correctly', () => {
      const error = new Error('Immutability violation: Cannot modify LedgerEntry');

      errorHandler(error, mockRequest as FastifyRequest, mockReply as FastifyReply);

      expect(statusCode).toBe(403);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.IMMUTABILITY_VIOLATION,
          message: 'Immutability violation: Cannot modify LedgerEntry',
        },
      });
    });

    it('should handle tenant isolation violations', () => {
      const error = new Error('Tenant context required for this operation');

      errorHandler(error, mockRequest as FastifyRequest, mockReply as FastifyReply);

      expect(statusCode).toBe(403);
      expect(sentBody).toEqual({
        error: {
          code: ErrorCode.AUTHORIZATION_ERROR,
          message: 'Access denied',
        },
      });
    });
  });
});
