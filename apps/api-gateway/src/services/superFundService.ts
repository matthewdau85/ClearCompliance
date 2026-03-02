// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Superannuation Fund Service
 *
 * Validates super fund details (ABN, USI format) and manages
 * default fund configuration for an organisation.
 *
 * USI (Unique Superannuation Identifier) format:
 *   - Typically 12 characters: ABN (11 digits) + 3 alpha suffix
 *   - Or fund-specific identifiers (varies by fund)
 *
 * SuperStream requirements (SG Act 1992 s 34C):
 *   - Employers must offer employees a choice of fund
 *   - Default fund must be a MySuper product
 *   - Contributions must be sent via SuperStream-compliant channel
 */

import { isValidABN } from '@clearcompliance/shared';

export interface SuperFundConfig {
  fundName: string;
  fundAbn: string;
  fundUsi: string;
}

export interface SuperFundValidationResult {
  valid: boolean;
  errors: string[];
}

export class SuperFundService {
  /**
   * Validate a super fund configuration.
   */
  validateFund(fund: Partial<SuperFundConfig>): SuperFundValidationResult {
    const errors: string[] = [];

    if (!fund.fundName?.trim()) {
      errors.push('Fund name is required');
    }

    if (!fund.fundAbn?.trim()) {
      errors.push('Fund ABN is required');
    } else if (!isValidABN(fund.fundAbn)) {
      errors.push('Fund ABN is not a valid Australian Business Number');
    }

    if (!fund.fundUsi?.trim()) {
      errors.push('Fund USI is required');
    } else if (!this.isValidUSI(fund.fundUsi)) {
      errors.push('Fund USI format is invalid (expected alphanumeric, 7-15 characters)');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Validate USI format. USIs are alphanumeric, typically 7-15 characters.
   * Examples: STA0100AU, AMP0100AU, CFS0160AU
   */
  isValidUSI(usi: string): boolean {
    const clean = usi.trim();
    return /^[A-Za-z0-9]{7,15}$/.test(clean);
  }

  /**
   * Calculate the minimum super guarantee contribution for an employee.
   * SG rate for FY2025-26 is 12% (increased from 11.5% on 1 July 2025).
   *
   * @param oteCents - Ordinary Time Earnings in cents
   * @param sgRate - SG rate as decimal (default 0.12 for 12%)
   */
  calculateMinimumContribution(oteCents: number, sgRate = 0.12): number {
    if (oteCents < 0) throw new Error('OTE must be non-negative');
    return Math.round(oteCents * sgRate);
  }

  /**
   * Check if an employee's super contributions meet the minimum SG requirement.
   *
   * @param actualCents - Actual super contribution in cents
   * @param oteCents - Ordinary Time Earnings in cents
   * @param sgRate - SG rate as decimal
   */
  isContributionCompliant(actualCents: number, oteCents: number, sgRate = 0.12): boolean {
    const minimum = this.calculateMinimumContribution(oteCents, sgRate);
    return actualCents >= minimum;
  }

  /**
   * Calculate the SG shortfall amount.
   */
  calculateShortfall(actualCents: number, oteCents: number, sgRate = 0.12): number {
    const minimum = this.calculateMinimumContribution(oteCents, sgRate);
    return Math.max(0, minimum - actualCents);
  }
}
