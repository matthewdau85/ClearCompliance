// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Period Bootstrap Service
 *
 * Auto-creates initial periods based on BAS reporting frequency
 * and financial year configuration. Creates current period + 3 future
 * quarters (or 12 months if monthly reporting).
 *
 * ATO Lodgment Program due dates:
 *   Monthly BAS   → 21st of following month
 *   Q1 (Jul-Sep)  → 28 October  (agent: 25 November)
 *   Q2 (Oct-Dec)  → 28 February (no agent extension)
 *   Q3 (Jan-Mar)  → 28 April    (agent: 26 May)
 *   Q4 (Apr-Jun)  → 28 July     (agent: 25 August)
 */

import type { PrismaClient } from '@prisma/client';

export interface PeriodBootstrapOptions {
  basFrequency: 'MONTHLY' | 'QUARTERLY';
  financialYearEnd?: string; // MM-DD format, default '06-30'
  lodgmentMethod?: 'SELF' | 'TAX_AGENT' | 'BAS_AGENT';
}

interface CreatedPeriod {
  startDate: Date;
  endDate: Date;
  periodType: string;
  lodgmentDueDate: Date;
}

export class PeriodBootstrapService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Calculate the financial year start date given a reference date.
   * Australian FY: 1 July to 30 June (default).
   */
  getFYStart(referenceDate: Date, fyEndMMDD = '06-30'): Date {
    const [mm, dd] = fyEndMMDD.split('-').map(Number);
    const fyEndMonth = mm! - 1; // 0-indexed
    const year = referenceDate.getUTCFullYear();

    // FY start is the day after FY end of the previous year
    const fyEndThisYear = new Date(Date.UTC(year, fyEndMonth, dd!));
    if (referenceDate <= fyEndThisYear) {
      // We're in the FY that started last year
      return new Date(Date.UTC(year - 1, fyEndMonth, dd! + 1));
    }
    return new Date(Date.UTC(year, fyEndMonth, dd! + 1));
  }

  /**
   * Generate quarterly periods for a financial year.
   * Returns 4 quarters starting from FY start.
   */
  generateQuarterlyPeriods(fyStart: Date): { start: Date; end: Date }[] {
    const quarters: { start: Date; end: Date }[] = [];
    let current = new Date(fyStart);

    for (let q = 0; q < 4; q++) {
      const start = new Date(current);
      // End = start + 3 months - 1 day
      const end = new Date(
        Date.UTC(
          start.getUTCFullYear(),
          start.getUTCMonth() + 3,
          0, // Last day of previous month (i.e., end of quarter)
          23,
          59,
          59,
          999,
        ),
      );
      quarters.push({ start, end });
      // Next quarter starts on the 1st of the month after end
      current = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 1));
    }

    return quarters;
  }

  /**
   * Generate monthly periods for a financial year.
   * Returns 12 months starting from FY start.
   */
  generateMonthlyPeriods(fyStart: Date): { start: Date; end: Date }[] {
    const months: { start: Date; end: Date }[] = [];

    for (let m = 0; m < 12; m++) {
      const start = new Date(Date.UTC(fyStart.getUTCFullYear(), fyStart.getUTCMonth() + m, 1));
      const end = new Date(
        Date.UTC(
          start.getUTCFullYear(),
          start.getUTCMonth() + 1,
          0, // Last day of month
          23,
          59,
          59,
          999,
        ),
      );
      months.push({ start, end });
    }

    return months;
  }

  /**
   * Calculate BAS lodgment due date for a period.
   */
  calculateDueDate(
    periodEnd: Date,
    frequency: 'MONTHLY' | 'QUARTERLY',
    lodgmentMethod: 'SELF' | 'TAX_AGENT' | 'BAS_AGENT' = 'SELF',
  ): Date {
    if (frequency === 'MONTHLY') {
      // Monthly BAS: due on 21st of the following month
      const dueMonth = periodEnd.getUTCMonth() + 1;
      const dueYear = periodEnd.getUTCFullYear() + (dueMonth > 11 ? 1 : 0);
      return new Date(Date.UTC(dueYear, dueMonth % 12, 21));
    }

    // Quarterly — determine which quarter
    const endMonth = periodEnd.getUTCMonth(); // 0-indexed
    const isAgent = lodgmentMethod === 'TAX_AGENT' || lodgmentMethod === 'BAS_AGENT';

    // Standard Australian FY quarters:
    // Q1: Jul-Sep (endMonth=8)  → due 28 Oct (agent: 25 Nov)
    // Q2: Oct-Dec (endMonth=11) → due 28 Feb (no extension)
    // Q3: Jan-Mar (endMonth=2)  → due 28 Apr (agent: 26 May)
    // Q4: Apr-Jun (endMonth=5)  → due 28 Jul (agent: 25 Aug)
    const year = periodEnd.getUTCFullYear();

    if (endMonth === 8) {
      // Q1 ends Sep
      return isAgent
        ? new Date(Date.UTC(year, 10, 25)) // 25 Nov
        : new Date(Date.UTC(year, 9, 28)); // 28 Oct
    }
    if (endMonth === 11) {
      // Q2 ends Dec — no agent extension
      return new Date(Date.UTC(year + 1, 1, 28)); // 28 Feb next year
    }
    if (endMonth === 2) {
      // Q3 ends Mar
      return isAgent
        ? new Date(Date.UTC(year, 4, 26)) // 26 May
        : new Date(Date.UTC(year, 3, 28)); // 28 Apr
    }
    if (endMonth === 5) {
      // Q4 ends Jun
      return isAgent
        ? new Date(Date.UTC(year, 7, 25)) // 25 Aug
        : new Date(Date.UTC(year, 6, 28)); // 28 Jul
    }

    // Fallback for non-standard quarter ends: 28th of month after end + 1
    return new Date(Date.UTC(year, endMonth + 2, 28));
  }

  /**
   * Bootstrap initial periods for an organisation.
   * Creates current FY periods based on frequency.
   * Skips periods that overlap with existing ones (idempotent).
   * Returns count of periods created.
   */
  async bootstrapPeriods(
    organisationId: string,
    options: PeriodBootstrapOptions,
  ): Promise<CreatedPeriod[]> {
    const now = new Date();
    const fyEnd = options.financialYearEnd ?? '06-30';
    const fyStart = this.getFYStart(now, fyEnd);
    const periodType = options.basFrequency === 'MONTHLY' ? 'MONTHLY' : 'QUARTERLY';

    const periods =
      options.basFrequency === 'MONTHLY'
        ? this.generateMonthlyPeriods(fyStart)
        : this.generateQuarterlyPeriods(fyStart);

    // Get existing periods to avoid duplicates
    const existing = await this.prisma.period.findMany({
      where: { organisationId },
      select: { startDate: true, endDate: true },
    });

    const created: CreatedPeriod[] = [];

    for (const p of periods) {
      // Check for overlap with existing periods
      const overlaps = existing.some((e) => p.start < e.endDate && p.end > e.startDate);
      if (overlaps) continue;

      const lodgmentDueDate = this.calculateDueDate(
        p.end,
        options.basFrequency,
        options.lodgmentMethod,
      );

      await this.prisma.period.create({
        data: {
          organisationId,
          periodType,
          startDate: p.start,
          endDate: p.end,
          status: 'OPEN',
          version: 1,
        },
      });

      created.push({
        startDate: p.start,
        endDate: p.end,
        periodType,
        lodgmentDueDate,
      });
    }

    return created;
  }
}
