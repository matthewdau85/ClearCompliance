// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Typed Domain Event System
 *
 * Lightweight in-process event bus for domain events. Each event type has a
 * strongly-typed payload. Async handler errors are caught and logged, never
 * crashing the emitter.
 *
 * Designed for future extraction to a real message broker (SQS, Kafka) by
 * keeping the interface minimal: emit(event, payload) and on(event, handler).
 */

import { EventEmitter } from 'node:events';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('events');

/** Domain event types and their payloads */
export interface DomainEventMap {
  BAS_LODGED: {
    basReturnId: string;
    organisationId: string;
    totalPayableCents: number;
    paymentDueDate: Date | null;
    periodId: string;
    periodType: string;
    autoPayOnLodge: boolean;
    actorUserId: string;
    requestId?: string;
  };
  OUTBOUND_PAYMENT_INITIATED: {
    outboundPaymentId: string;
    organisationId: string;
    basReturnId: string;
    amountCents: number;
    paymentMethod: string;
    correlationId: string;
  };
  OUTBOUND_PAYMENT_SETTLED: {
    outboundPaymentId: string;
    organisationId: string;
    basReturnId: string;
    amountCents: number;
    settledAt: Date;
    correlationId: string;
  };
  OUTBOUND_PAYMENT_FAILED: {
    outboundPaymentId: string;
    organisationId: string;
    basReturnId: string;
    amountCents: number;
    failureReason: string;
    retryable: boolean;
    correlationId: string;
  };
}

export type DomainEventType = keyof DomainEventMap;

class TypedEventEmitterImpl {
  private emitter = new EventEmitter();
  private wrapperMap = new WeakMap<(...args: never[]) => unknown, (...args: never[]) => unknown>();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  emit<E extends DomainEventType>(event: E, payload: DomainEventMap[E]): void {
    logger.info({ event, payloadKeys: Object.keys(payload) }, 'Domain event emitted');
    this.emitter.emit(event, payload);
  }

  on<E extends DomainEventType>(
    event: E,
    handler: (payload: DomainEventMap[E]) => void | Promise<void>,
  ): void {
    const wrapper = async (payload: DomainEventMap[E]) => {
      try {
        await handler(payload);
      } catch (err) {
        logger.error({ event, err }, 'Domain event handler failed');
      }
    };
    const key = handler as (...args: never[]) => unknown;
    this.wrapperMap.set(key, wrapper as (...args: never[]) => unknown);
    this.emitter.on(event, wrapper);
  }

  off<E extends DomainEventType>(
    event: E,
    handler: (payload: DomainEventMap[E]) => void | Promise<void>,
  ): void {
    const key = handler as (...args: never[]) => unknown;
    const wrapper = this.wrapperMap.get(key);
    if (wrapper) {
      this.emitter.off(event, wrapper as (...args: unknown[]) => void);
      this.wrapperMap.delete(key);
    }
  }

  removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }

  listenerCount<E extends DomainEventType>(event: E): number {
    return this.emitter.listenerCount(event);
  }
}

/** Singleton event bus */
export const domainEvents = new TypedEventEmitterImpl();
