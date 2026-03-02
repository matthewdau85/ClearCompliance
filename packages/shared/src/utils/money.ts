// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Money Utilities (Phase B)
 *
 * Integer cents only - no floats, no decimal math
 * MVP enforcement of deterministic money handling
 */

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyError';
  }
}

/**
 * Validate amount is integer cents
 * Throws MoneyError if invalid
 */
export function validateAmountCents(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new MoneyError('Amount must be finite number');
  }
  if (!Number.isInteger(amount)) {
    throw new MoneyError('Amount must be integer cents');
  }
  return amount;
}

/**
 * Parse dollars to cents (for future API conversion)
 * NOT USED IN PHASE B - API already uses cents
 */
export function dollarsToCents(dollars: number): number {
  if (!Number.isFinite(dollars)) {
    throw new MoneyError('Dollars must be finite number');
  }
  const cents = Math.round(dollars * 100);
  return cents;
}

/**
 * Format cents to dollar string for display
 */
export function centsToDollars(cents: number): string {
  validateAmountCents(cents);
  const dollars = cents / 100;
  return dollars.toFixed(2);
}
