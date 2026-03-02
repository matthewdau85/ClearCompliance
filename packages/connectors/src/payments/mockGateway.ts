// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Mock Payment Gateway
 *
 * Simulates a banking partner API for development and testing.
 * All payments auto-settle immediately. Velocity checks always pass.
 */

import type {
  PaymentGateway,
  InitiatePaymentRequest,
  InitiatePaymentResponse,
  QueryPaymentRequest,
  QueryPaymentResponse,
  VelocityCheckRequest,
  VelocityCheckResult,
} from './gateway.js';

export class MockPaymentGateway implements PaymentGateway {
  readonly provider = 'MOCK';

  private payments = new Map<
    string,
    { status: 'SUBMITTED' | 'SETTLED'; settledAt?: Date; amountCents: number }
  >();

  async initiatePayment(req: InitiatePaymentRequest): Promise<InitiatePaymentResponse> {
    const externalRef = `MOCK-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const settledAt = new Date();
    this.payments.set(externalRef, {
      status: 'SETTLED',
      settledAt,
      amountCents: req.amountCents,
    });

    return {
      externalRef,
      status: 'SETTLED',
      estimatedSettlement: settledAt,
      metadata: {
        provider: 'MOCK',
        paymentMethod: req.paymentMethod,
        idempotencyKey: req.idempotencyKey,
        correlationId: req.correlationId,
      },
    };
  }

  async queryPayment(req: QueryPaymentRequest): Promise<QueryPaymentResponse> {
    const payment = this.payments.get(req.externalRef);
    if (!payment) {
      return {
        externalRef: req.externalRef,
        status: 'FAILED',
        failedReason: 'Payment not found',
      };
    }

    return {
      externalRef: req.externalRef,
      status: payment.status,
      settledAt: payment.settledAt,
    };
  }

  async checkVelocity(_req: VelocityCheckRequest): Promise<VelocityCheckResult> {
    return {
      allowed: true,
      currentWindowTotal: 0,
      maxAllowed: 100_000_000, // $1M
    };
  }
}
