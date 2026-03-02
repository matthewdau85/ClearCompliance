// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Idempotency Service (Phase C)
 *
 * Provides dedup logic for all mutating operations.
 * Used by LedgerService, PeriodService, etc.
 */

import type { PrismaClient } from '@prisma/client';
import { computeRequestFingerprint, redactResponse } from '../utils/idempotency.js';

export interface CachedResponse {
  statusCode: number;
  body: unknown;
}

// Type that works for both PrismaClient and transaction client
type IdempotencyPrismaClient = Pick<PrismaClient, 'idempotencyRecord'>;

export class IdempotencyService {
  constructor(private prisma: IdempotencyPrismaClient) {}

  /**
   * Check if request is duplicate and return cached response if found.
   *
   * Returns:
   * - null if not duplicate (first time seeing this request)
   * - CachedResponse if duplicate found
   *
   * NOTE: This should be called INSIDE a transaction to ensure atomicity.
   *
   * @param organisationId - Organization ID
   * @param method - HTTP method (e.g., "POST")
   * @param path - Request path (e.g., "/ledger/entries")
   * @param body - Request body
   * @returns Cached response if duplicate, null otherwise
   */
  async checkDuplicate(
    organisationId: string,
    method: string,
    path: string,
    body: unknown,
  ): Promise<CachedResponse | null> {
    const { fingerprint } = computeRequestFingerprint(organisationId, method, path, body);

    const existing = await this.prisma.idempotencyRecord.findUnique({
      where: {
        idempotency_unique_fingerprint: {
          organisationId,
          requestFingerprint: fingerprint,
        },
      },
    });

    if (!existing) {
      return null; // Not a duplicate
    }

    // Parse cached response
    const cachedBody = JSON.parse(existing.responseBodyJson);
    return {
      statusCode: existing.responseStatusCode,
      body: cachedBody,
    };
  }

  /**
   * Store response for future dedup checks.
   *
   * Should be called AFTER successful operation, inside same transaction.
   *
   * @param organisationId - Organization ID
   * @param method - HTTP method (e.g., "POST")
   * @param path - Request path (e.g., "/ledger/entries")
   * @param requestBody - Original request body
   * @param responseStatusCode - Response HTTP status code
   * @param responseBody - Response body to cache
   */
  async storeResponse(
    organisationId: string,
    method: string,
    path: string,
    requestBody: unknown,
    responseStatusCode: number,
    responseBody: unknown,
  ): Promise<void> {
    const { fingerprint, endpoint } = computeRequestFingerprint(
      organisationId,
      method,
      path,
      requestBody,
    );

    const redacted = redactResponse(responseBody);
    const responseJson = JSON.stringify(redacted);

    // TTL: 24 hours from now (configurable via env)
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    await this.prisma.idempotencyRecord.create({
      data: {
        organisationId,
        requestFingerprint: fingerprint,
        endpoint,
        responseStatusCode,
        responseBodyJson: responseJson,
        expiresAt,
      },
    });
  }
}
