// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ABN (Australian Business Number) validation using the ATO algorithm.
 *
 * Algorithm (ATO published, NAT 1004):
 * 1. Subtract 1 from the first digit
 * 2. Multiply each digit by its weight: [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]
 * 3. Sum the products
 * 4. Divide by 89 — if remainder is 0, the ABN is valid
 */

const ABN_WEIGHTS = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];

export function validateAbn(abn: string): { valid: boolean; error?: string } {
  const stripped = abn.replace(/\s/g, '');

  if (!/^\d{11}$/.test(stripped)) {
    return { valid: false, error: 'ABN must be exactly 11 digits' };
  }

  const digits = stripped.split('').map(Number);
  digits[0] -= 1;

  const sum = digits.reduce((acc, digit, i) => acc + digit * ABN_WEIGHTS[i], 0);

  if (sum % 89 !== 0) {
    return { valid: false, error: 'Invalid ABN (checksum failed)' };
  }

  return { valid: true };
}

export function formatAbn(abn: string): string {
  const stripped = abn.replace(/\s/g, '');
  if (stripped.length !== 11) return abn;
  return `${stripped.slice(0, 2)} ${stripped.slice(2, 5)} ${stripped.slice(5, 8)} ${stripped.slice(8, 11)}`;
}

export function validateAcn(acn: string): { valid: boolean; error?: string } {
  const stripped = acn.replace(/\s/g, '');

  if (stripped.length === 0) {
    return { valid: true }; // ACN is optional
  }

  if (!/^\d{9}$/.test(stripped)) {
    return { valid: false, error: 'ACN must be exactly 9 digits' };
  }

  return { valid: true };
}
