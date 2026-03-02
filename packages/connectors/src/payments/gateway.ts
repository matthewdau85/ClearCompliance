// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PaymentGateway Interface — Banking Partner Abstraction
 *
 * Defines the port/interface for outbound payment operations. Implementations
 * are swappable (MockPaymentGateway for dev/test, real provider for production).
 *
 * All amounts are in integer cents (AUD). No multi-currency support.
 */

export type PaymentMethod = 'BPAY' | 'NPP_DIRECT_CREDIT' | 'EFT' | 'PAYTO';

export type PaymentRailStatus =
  | 'SUBMITTED'
  | 'PROCESSING'
  | 'SETTLED'
  | 'FAILED'
  | 'REJECTED'
  | 'REVERSED';

export interface InitiatePaymentRequest {
  /** Unique idempotency key (SHA-256 based) */
  idempotencyKey: string;
  /** Amount in integer cents */
  amountCents: number;
  /** Payment method/rail */
  paymentMethod: PaymentMethod;
  /** Debtor (trust account) details */
  debtorBSB: string;
  debtorAccountNumber: string;
  debtorAccountName: string;
  /** BPAY-specific details */
  bpay?: { billerCode: string; crn: string };
  /** NPP direct credit details */
  npp?: { payeeId: string; bsb: string; accountNumber: string; reference: string };
  /** EFT/BECS direct credit details */
  eft?: { bsb: string; accountNumber: string; accountName: string; reference: string };
  /** Human-readable description */
  description: string;
  /** Correlation ID for end-to-end tracing */
  correlationId: string;
}

export interface InitiatePaymentResponse {
  /** External payment reference from banking partner */
  externalRef: string;
  /** Initial status */
  status: PaymentRailStatus;
  /** Estimated settlement timestamp */
  estimatedSettlement?: Date;
  /** Banking partner metadata */
  metadata?: Record<string, unknown>;
}

export interface QueryPaymentRequest {
  externalRef: string;
}

export interface QueryPaymentResponse {
  externalRef: string;
  status: PaymentRailStatus;
  settledAt?: Date;
  failedReason?: string;
  metadata?: Record<string, unknown>;
}

export interface VelocityCheckRequest {
  organisationId: string;
  amountCents: number;
  windowHours: number;
}

export interface VelocityCheckResult {
  allowed: boolean;
  reason?: string;
  currentWindowTotal: number;
  maxAllowed: number;
}

export interface PaymentGateway {
  readonly provider: string;

  /** Initiate an outbound payment */
  initiatePayment(req: InitiatePaymentRequest): Promise<InitiatePaymentResponse>;

  /** Query payment status (polling fallback when webhooks are slow) */
  queryPayment(req: QueryPaymentRequest): Promise<QueryPaymentResponse>;

  /** Velocity check — returns whether the payment is within limits */
  checkVelocity(req: VelocityCheckRequest): Promise<VelocityCheckResult>;
}
