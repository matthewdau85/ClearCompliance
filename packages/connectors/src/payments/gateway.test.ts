// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { MockPaymentGateway } from './mockGateway.js';
import type { InitiatePaymentRequest } from './gateway.js';

describe('MockPaymentGateway', () => {
  const gateway = new MockPaymentGateway();

  const baseRequest: InitiatePaymentRequest = {
    idempotencyKey: 'test-key-123',
    amountCents: 250000,
    paymentMethod: 'BPAY',
    debtorBSB: '062-000',
    debtorAccountNumber: '12345678',
    debtorAccountName: 'APGMS Trust Account',
    bpay: { billerCode: '75556', crn: '123456789012' },
    description: 'BAS Q1 2025-26 ATO Payment',
    correlationId: 'OBP-test-001',
  };

  it('provider is MOCK', () => {
    expect(gateway.provider).toBe('MOCK');
  });

  describe('initiatePayment', () => {
    it('returns SETTLED with external reference', async () => {
      const result = await gateway.initiatePayment(baseRequest);

      expect(result.externalRef).toMatch(/^MOCK-/);
      expect(result.status).toBe('SETTLED');
      expect(result.estimatedSettlement).toBeInstanceOf(Date);
      expect(result.metadata?.provider).toBe('MOCK');
      expect(result.metadata?.paymentMethod).toBe('BPAY');
      expect(result.metadata?.idempotencyKey).toBe('test-key-123');
      expect(result.metadata?.correlationId).toBe('OBP-test-001');
    });

    it('generates unique external references', async () => {
      const r1 = await gateway.initiatePayment(baseRequest);
      const r2 = await gateway.initiatePayment({
        ...baseRequest,
        idempotencyKey: 'test-key-456',
      });

      expect(r1.externalRef).not.toBe(r2.externalRef);
    });

    it('handles NPP payment method', async () => {
      const result = await gateway.initiatePayment({
        ...baseRequest,
        paymentMethod: 'NPP_DIRECT_CREDIT',
        bpay: undefined,
        npp: {
          payeeId: 'ATO-NPP',
          bsb: '092-009',
          accountNumber: '111222333',
          reference: 'ABN12345678901-Q1-2026',
        },
      });

      expect(result.status).toBe('SETTLED');
      expect(result.metadata?.paymentMethod).toBe('NPP_DIRECT_CREDIT');
    });

    it('handles EFT payment method', async () => {
      const result = await gateway.initiatePayment({
        ...baseRequest,
        paymentMethod: 'EFT',
        bpay: undefined,
        eft: {
          bsb: '092-009',
          accountNumber: '111222333',
          accountName: 'Australian Taxation Office',
          reference: 'BAS-Q1-2026',
        },
      });

      expect(result.status).toBe('SETTLED');
    });
  });

  describe('queryPayment', () => {
    it('returns SETTLED for a known payment', async () => {
      const initiated = await gateway.initiatePayment(baseRequest);
      const queried = await gateway.queryPayment({ externalRef: initiated.externalRef });

      expect(queried.status).toBe('SETTLED');
      expect(queried.settledAt).toBeInstanceOf(Date);
      expect(queried.externalRef).toBe(initiated.externalRef);
    });

    it('returns FAILED for unknown payment reference', async () => {
      const result = await gateway.queryPayment({ externalRef: 'nonexistent-ref' });

      expect(result.status).toBe('FAILED');
      expect(result.failedReason).toBe('Payment not found');
    });
  });

  describe('checkVelocity', () => {
    it('always allows in mock mode', async () => {
      const result = await gateway.checkVelocity({
        organisationId: 'org-1',
        amountCents: 99_999_999,
        windowHours: 24,
      });

      expect(result.allowed).toBe(true);
      expect(result.maxAllowed).toBe(100_000_000);
    });
  });
});
