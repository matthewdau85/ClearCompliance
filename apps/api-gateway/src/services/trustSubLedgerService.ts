// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trust Sub-Ledger Service
 *
 * Tracks withheld balances per customer across designated tax accounts.
 * Supports hold/release semantics for outbound payment coordination:
 * - Funds are placed on hold when a payment is initiated
 * - Holds are released on settlement confirmation or failure
 * - Expired holds are automatically released by the scheduler
 *
 * Prevents double-payment via idempotency checks on OutboundPayment.
 */

import type { PrismaClient } from '@prisma/client';
import { createLogger } from '../utils/logger.js';
// AuditLogService will be added when audit events are wired into hold/release operations

const logger = createLogger('trust-sub-ledger');

export interface TrustBalance {
  totalBalanceCents: number;
  heldCents: number;
  availableCents: number;
  breakdown: Array<{ accountId: string; code: string; name: string; balanceCents: number }>;
}

export interface SufficientFundsResult {
  sufficient: boolean;
  availableCents: number;
  shortfallCents: number;
}

export class TrustSubLedgerService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Get available balance across all designated tax accounts for an org.
   * Available = total balance - active holds.
   */
  async getAvailableBalance(organisationId: string): Promise<TrustBalance> {
    // Get all designated tax accounts
    const accounts = await this.prisma.account.findMany({
      where: { organisationId, isDesignatedTaxAccount: true },
      select: { id: true, code: true, name: true },
    });

    if (accounts.length === 0) {
      return { totalBalanceCents: 0, heldCents: 0, availableCents: 0, breakdown: [] };
    }

    // Sum ledger entries per account
    const balances = await this.prisma.ledgerEntry.groupBy({
      by: ['accountId'],
      where: {
        organisationId,
        accountId: { in: accounts.map((a) => a.id) },
      },
      _sum: { amountCents: true },
    });

    const balanceMap = new Map(balances.map((b) => [b.accountId, b._sum.amountCents ?? 0]));

    // Sum active holds
    const holdAgg = await this.prisma.trustHold.aggregate({
      where: { organisationId, status: 'ACTIVE' },
      _sum: { amountCents: true },
    });
    const heldCents = holdAgg._sum.amountCents ?? 0;

    const breakdown = accounts.map((a) => ({
      accountId: a.id,
      code: a.code,
      name: a.name,
      balanceCents: balanceMap.get(a.id) ?? 0,
    }));

    const totalBalanceCents = breakdown.reduce((sum, a) => sum + a.balanceCents, 0);
    const availableCents = totalBalanceCents - heldCents;

    return { totalBalanceCents, heldCents, availableCents, breakdown };
  }

  /**
   * Check if the trust account has sufficient funds for a payment.
   */
  async checkSufficientFunds(
    organisationId: string,
    requiredCents: number,
  ): Promise<SufficientFundsResult> {
    const balance = await this.getAvailableBalance(organisationId);
    const shortfall = Math.max(0, requiredCents - balance.availableCents);

    return {
      sufficient: balance.availableCents >= requiredCents,
      availableCents: balance.availableCents,
      shortfallCents: shortfall,
    };
  }

  /**
   * Place a hold on trust funds for a pending outbound payment.
   * Creates a TrustHold record with expiry (default 72 hours).
   */
  async placeHold(
    organisationId: string,
    outboundPaymentId: string,
    basReturnId: string,
    amountCents: number,
    expiresInHours: number = 72,
  ): Promise<{ id: string; expiresAt: Date }> {
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

    const hold = await this.prisma.trustHold.create({
      data: {
        organisationId,
        outboundPaymentId,
        basReturnId,
        amountCents,
        status: 'ACTIVE',
        expiresAt,
      },
    });

    logger.info({ holdId: hold.id, organisationId, amountCents, expiresAt }, 'Trust hold placed');

    return { id: hold.id, expiresAt };
  }

  /**
   * Release a hold (on settlement, failure, or expiry).
   */
  async releaseHold(
    holdId: string,
    reason: 'PAYMENT_SETTLED' | 'PAYMENT_FAILED' | 'EXPIRED' | 'MANUAL',
  ): Promise<void> {
    await this.prisma.trustHold.updateMany({
      where: { id: holdId, status: 'ACTIVE' },
      data: {
        status: 'RELEASED',
        releasedAt: new Date(),
        releaseReason: reason,
      },
    });

    logger.info({ holdId, reason }, 'Trust hold released');
  }

  /**
   * Release all holds for a specific outbound payment.
   */
  async releaseHoldsForPayment(
    outboundPaymentId: string,
    reason: 'PAYMENT_SETTLED' | 'PAYMENT_FAILED' | 'EXPIRED' | 'MANUAL',
  ): Promise<number> {
    const result = await this.prisma.trustHold.updateMany({
      where: { outboundPaymentId, status: 'ACTIVE' },
      data: {
        status: 'RELEASED',
        releasedAt: new Date(),
        releaseReason: reason,
      },
    });

    if (result.count > 0) {
      logger.info(
        { outboundPaymentId, reason, count: result.count },
        'Trust holds released for payment',
      );
    }

    return result.count;
  }

  /**
   * Release all expired holds (called by scheduler).
   */
  async releaseExpiredHolds(): Promise<number> {
    const result = await this.prisma.trustHold.updateMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lt: new Date() },
      },
      data: {
        status: 'RELEASED',
        releasedAt: new Date(),
        releaseReason: 'EXPIRED',
      },
    });

    if (result.count > 0) {
      logger.info({ count: result.count }, 'Released expired trust holds');
    }

    return result.count;
  }

  /**
   * Prevent double-payment: check if there is already an active
   * OutboundPayment for this basReturnId that is not FAILED/CANCELLED.
   */
  async hasActivePayment(organisationId: string, basReturnId: string): Promise<boolean> {
    const existing = await this.prisma.outboundPayment.findFirst({
      where: {
        organisationId,
        basReturnId,
        status: {
          notIn: ['FAILED', 'CANCELLED', 'REVERSED'],
        },
      },
      select: { id: true },
    });

    return existing !== null;
  }
}
