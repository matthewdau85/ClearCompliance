// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Domain Event Subscribers
 *
 * Registers all domain event handlers. Called once at server startup
 * after Prisma is ready.
 */

import type { PrismaClient } from '@prisma/client';
import { domainEvents } from './typedEventEmitter.js';
import { OutboundPaymentService } from '../services/outboundPaymentService.js';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('event-subscribers');

export function registerEventSubscribers(prisma: PrismaClient): void {
  const outboundPaymentService = new OutboundPaymentService(prisma);

  domainEvents.on('BAS_LODGED', async (event) => {
    if (!event.autoPayOnLodge || event.totalPayableCents <= 0) {
      logger.info(
        {
          basReturnId: event.basReturnId,
          autoPayOnLodge: event.autoPayOnLodge,
          amount: event.totalPayableCents,
        },
        'Skipping outbound payment: auto-pay disabled or zero/negative amount',
      );
      return;
    }

    logger.info(
      { basReturnId: event.basReturnId, amountCents: event.totalPayableCents },
      'Processing BAS_LODGED event for outbound payment',
    );

    try {
      const result = await outboundPaymentService.initiatePayment(event);
      logger.info(
        { basReturnId: event.basReturnId, paymentId: result.id, status: result.status },
        'Outbound payment initiated',
      );
    } catch (err) {
      logger.error(
        { err, basReturnId: event.basReturnId },
        'Failed to initiate outbound payment from BAS_LODGED event',
      );
    }
  });

  logger.info('Domain event subscribers registered');
}
