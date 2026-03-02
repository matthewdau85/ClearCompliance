// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Due Date Calculator
 *
 * Calculates lodgment and payment due dates based on the ATO lodgment
 * program. Rules sourced from:
 * https://www.ato.gov.au/tax-and-super-professionals/for-tax-professionals/prepare-and-lodge/bas-agent-lodgment-program
 *
 * @module @clearcompliance/shared
 */

export interface DueDateInput {
  periodType: 'QUARTERLY' | 'MONTHLY';
  periodEnd: Date;
  obligationType: string;
  isAgentLodged?: boolean;
}

/**
 * Calculate ATO lodgment due date for a given period and obligation type.
 *
 * ATO lodgment program rules:
 * - Quarterly BAS: 28th of the month after the quarter ends
 *   - Q1 Jul-Sep → Oct 28, Q2 Oct-Dec → Feb 28, Q3 Jan-Mar → Apr 28, Q4 Apr-Jun → Jul 28
 * - Monthly BAS: 21st of the following month
 * - Super quarterly: 28th of the month after the quarter ends
 * - FBT annual: 21 May (25 June for agent-lodged)
 * - PAYG instalment: same as quarterly BAS
 */
export function calculateDueDate(input: DueDateInput): Date {
  const { periodType, periodEnd, obligationType, isAgentLodged } = input;

  // FBT annual: fixed calendar dates
  if (obligationType === 'FBT_ANNUAL') {
    const year = periodEnd.getFullYear();
    return isAgentLodged
      ? new Date(Date.UTC(year, 5, 25)) // June 25
      : new Date(Date.UTC(year, 4, 21)); // May 21
  }

  // Monthly obligations: 21st of the following month
  if (periodType === 'MONTHLY') {
    const year = periodEnd.getUTCFullYear();
    const month = periodEnd.getUTCMonth();
    const dueMonth = month + 1;
    const dueYear = year + (dueMonth > 11 ? 1 : 0);
    return new Date(Date.UTC(dueYear, dueMonth % 12, 21));
  }

  // Quarterly obligations (BAS, PAYGW, GST, Super, PAYGI): 28th of month after quarter end
  // Special case: Q2 (Oct-Dec) is due Feb 28 (not Jan 28)
  const year = periodEnd.getUTCFullYear();
  const endMonth = periodEnd.getUTCMonth(); // 0-indexed

  // Determine the due month based on which quarter end month we're in
  let dueMonth: number;
  let dueYear = year;

  switch (endMonth) {
    case 8: // September (Q1 Jul-Sep) → October 28
      dueMonth = 9;
      break;
    case 11: // December (Q2 Oct-Dec) → February 28
      dueMonth = 1;
      dueYear = year + 1;
      break;
    case 2: // March (Q3 Jan-Mar) → April 28
      dueMonth = 3;
      break;
    case 5: // June (Q4 Apr-Jun) → July 28
      dueMonth = 6;
      break;
    default:
      // Fallback: 28th of next month
      dueMonth = endMonth + 1;
      if (dueMonth > 11) {
        dueMonth = 0;
        dueYear = year + 1;
      }
      break;
  }

  return new Date(Date.UTC(dueYear, dueMonth, 28));
}
