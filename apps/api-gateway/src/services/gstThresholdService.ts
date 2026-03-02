// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * GST Registration Threshold Service
 *
 * Checks whether an organisation's turnover approaches or exceeds
 * the GST registration threshold ($75,000 for standard businesses).
 *
 * The ATO requires businesses to register for GST if their GST turnover
 * (gross revenue) meets or exceeds the threshold in any rolling 12-month
 * period. This service:
 *
 * 1. Sums revenue ledger entries over a rolling 12-month window
 * 2. Compares against the registration threshold from plugin config
 * 3. Creates an Alert if the threshold is exceeded or approaching (>=80%)
 *
 * Threshold sourced from au-2025 plugin gstConfig.registrationThresholdCents ($75,000).
 *
 * @see https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { pluginLoader, au2025Plugin } from '@clearcompliance/plugins';

// Ensure the plugin is registered
if (!pluginLoader.has('au-2025')) {
  pluginLoader.register(au2025Plugin);
}

/**
 * Result of a GST threshold check
 */
export interface GstThresholdResult {
  /** Current rolling 12-month turnover in cents */
  currentTurnoverCents: number;
  /** GST registration threshold in cents */
  thresholdCents: number;
  /** Turnover as a percentage of the threshold (0-100+) */
  percentOfThreshold: number;
  /** Whether registration is required (turnover >= threshold) */
  requiresRegistration: boolean;
  /** Whether turnover is approaching the threshold (>=80%) */
  isApproaching: boolean;
  /** Rolling window start date (ISO string) */
  windowStart: string;
  /** Rolling window end date (ISO string) */
  windowEnd: string;
  /** Alert ID if one was created */
  alertId?: string;
}

/**
 * Get the GST registration threshold from the current plugin config.
 */
function getThresholdCents(): number {
  const plugin = pluginLoader.getEffective('AU', new Date());
  if (plugin?.gstConfig) {
    return plugin.gstConfig.registrationThresholdCents;
  }
  return au2025Plugin.gstConfig.registrationThresholdCents;
}

/** Approaching threshold percentage (80%) */
const APPROACHING_PERCENT = 80;

/**
 * GST Registration Threshold Service
 *
 * Checks organisation turnover against the GST registration threshold
 * and creates alerts when approaching or exceeding.
 */
export class GstThresholdService {
  /**
   * Check whether an organisation's turnover approaches or exceeds
   * the GST registration threshold.
   *
   * Aggregates revenue-type ledger entries over a rolling 12-month window
   * ending at today. Revenue is identified by entries on accounts with
   * accountType = REVENUE, using the absolute value of amounts (revenue
   * entries may be stored as positive or negative depending on convention).
   *
   * Creates an Alert of type OVERDUE_OBLIGATION and severity WARNING
   * (approaching) or ERROR (exceeds) if the threshold condition is met,
   * unless a matching unacknowledged alert already exists.
   *
   * @param organisationId - The organisation to check
   * @param prisma - Prisma client instance
   * @returns Threshold check result
   */
  async checkThreshold(organisationId: string, prisma: PrismaClient): Promise<GstThresholdResult> {
    const thresholdCents = getThresholdCents();

    // Rolling 12-month window ending today
    const windowEnd = new Date();
    const windowStart = new Date();
    windowStart.setFullYear(windowStart.getFullYear() - 1);

    // Find all REVENUE accounts for this organisation
    const revenueAccounts = await prisma.account.findMany({
      where: {
        organisationId,
        accountType: 'REVENUE',
        deletedAt: null,
      },
      select: { id: true },
    });

    const revenueAccountIds = revenueAccounts.map((a) => a.id);

    // Sum ledger entries on revenue accounts within the 12-month window
    let currentTurnoverCents = 0;

    if (revenueAccountIds.length > 0) {
      const aggregate = await prisma.ledgerEntry.aggregate({
        where: {
          organisationId,
          accountId: { in: revenueAccountIds },
          postedAt: {
            gte: windowStart,
            lte: windowEnd,
          },
        },
        _sum: { amountCents: true },
      });

      // Revenue entries use absolute value for turnover calculation
      currentTurnoverCents = Math.abs(aggregate._sum.amountCents ?? 0);
    }

    // Calculate percentage of threshold
    const percentOfThreshold =
      thresholdCents > 0 ? (currentTurnoverCents / thresholdCents) * 100 : 0;

    const requiresRegistration = currentTurnoverCents >= thresholdCents;
    const isApproaching = percentOfThreshold >= APPROACHING_PERCENT && !requiresRegistration;

    const result: GstThresholdResult = {
      currentTurnoverCents,
      thresholdCents,
      percentOfThreshold: Math.round(percentOfThreshold * 100) / 100, // 2 decimal places
      requiresRegistration,
      isApproaching,
      windowStart: windowStart.toISOString().slice(0, 10),
      windowEnd: windowEnd.toISOString().slice(0, 10),
    };

    // Create alert if threshold is exceeded or approaching
    if (requiresRegistration || isApproaching) {
      const alertId = await this.createAlertIfNeeded(organisationId, prisma, result);
      if (alertId) {
        result.alertId = alertId;
      }
    }

    return result;
  }

  /**
   * Create an alert if no matching unacknowledged alert already exists.
   * Uses OVERDUE_OBLIGATION alert type since GST registration is an obligation.
   */
  private async createAlertIfNeeded(
    organisationId: string,
    prisma: PrismaClient,
    result: GstThresholdResult,
  ): Promise<string | undefined> {
    const ruleId = 'GST_REGISTRATION_THRESHOLD';

    // Check for existing unacknowledged alert with this rule
    const existing = await prisma.alert.findFirst({
      where: {
        organisationId,
        ruleId,
        acknowledged: false,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (existing) {
      return undefined; // Alert already exists
    }

    const severity = result.requiresRegistration ? 'ERROR' : 'WARNING';
    const turnoverDollars = (result.currentTurnoverCents / 100).toLocaleString('en-AU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const thresholdDollars = (result.thresholdCents / 100).toLocaleString('en-AU', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });

    const title = result.requiresRegistration
      ? 'GST registration required — turnover exceeds threshold'
      : 'GST registration threshold approaching';

    const description = result.requiresRegistration
      ? `Your rolling 12-month turnover of $${turnoverDollars} exceeds the GST registration threshold of $${thresholdDollars}. You are required to register for GST within 21 days of exceeding the threshold.`
      : `Your rolling 12-month turnover of $${turnoverDollars} has reached ${result.percentOfThreshold.toFixed(1)}% of the $${thresholdDollars} GST registration threshold. Consider preparing for GST registration.`;

    const alert = await prisma.alert.create({
      data: {
        organisationId,
        alertType: 'OVERDUE_OBLIGATION',
        severity: severity as 'WARNING' | 'ERROR',
        title,
        description,
        ruleId,
        evidence: {
          currentTurnoverCents: result.currentTurnoverCents,
          thresholdCents: result.thresholdCents,
          percentOfThreshold: result.percentOfThreshold,
          windowStart: result.windowStart,
          windowEnd: result.windowEnd,
        },
      },
    });

    return alert.id;
  }
}
