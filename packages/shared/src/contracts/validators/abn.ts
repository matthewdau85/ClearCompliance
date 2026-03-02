// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ABN/ACN Validators
 *
 * Australian Business Number (ABN) and Australian Company Number (ACN)
 * check-digit validation per ATO published algorithms.
 */

/**
 * Validate an Australian Business Number (ABN).
 * ABN is 11 digits with a modulus 89 check.
 *
 * Algorithm:
 * 1. Subtract 1 from the first digit
 * 2. Multiply each digit by its weighting: [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]
 * 3. Sum the products
 * 4. If sum mod 89 = 0, the ABN is valid
 */
export function isValidABN(abn: string): boolean {
  const digits = abn.replace(/\s/g, '');
  if (!/^\d{11}$/.test(digits)) return false;

  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19] as const;
  const nums = digits.split('').map(Number);
  // Length validated above; first element is guaranteed to exist
  nums[0] = (nums[0] as number) - 1;

  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum += (nums[i] as number) * (weights[i] as number);
  }
  return sum % 89 === 0;
}

/**
 * Validate an Australian Company Number (ACN).
 * ACN is 9 digits with a modulus 10 check.
 *
 * Algorithm:
 * 1. Multiply first 8 digits by weights: [8, 7, 6, 5, 4, 3, 2, 1]
 * 2. Sum products, mod 10, subtract from 10, mod 10
 * 3. Result should equal the 9th (check) digit
 */
export function isValidACN(acn: string): boolean {
  const digits = acn.replace(/\s/g, '');
  if (!/^\d{9}$/.test(digits)) return false;

  const weights = [8, 7, 6, 5, 4, 3, 2, 1] as const;
  const nums = digits.split('').map(Number);

  let sum = 0;
  for (let i = 0; i < 8; i++) {
    sum += (nums[i] as number) * (weights[i] as number);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return checkDigit === nums[8];
}

/**
 * Format an ABN with standard spacing: XX XXX XXX XXX
 */
export function formatABN(abn: string): string {
  const digits = abn.replace(/\s/g, '');
  if (digits.length !== 11) return abn;
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 11)}`;
}
