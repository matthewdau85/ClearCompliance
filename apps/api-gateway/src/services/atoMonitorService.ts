// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Page Change Monitoring Service
 *
 * Periodically checks ATO web pages for content changes by comparing
 * SHA-256 hashes of normalised HTML. Creates alerts when changes are detected.
 * Supports custom URLs, event history, health tracking, and on-demand checks.
 *
 * @module @clearcompliance/api-gateway
 */

import { createHash } from 'crypto';
import type { PrismaClient } from '@prisma/client';
import { createLogger } from '../utils/logger.js';

/** Built-in ATO URLs seeded on first run */
export const ATO_DEFAULT_URLS = [
  {
    url: 'https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld',
    name: 'NAT 1004 PAYGW Schedules',
  },
  {
    url: 'https://www.ato.gov.au/tax-rates-and-codes/super-guarantee-percentage',
    name: 'Super Guarantee Rate',
  },
  {
    url: 'https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst',
    name: 'GST Registration Thresholds',
  },
  {
    url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/bas-lodgment-and-payment-dates',
    name: 'BAS Lodgment Dates',
  },
  {
    url: 'https://softwaredevelopers.ato.gov.au/',
    name: 'Software Developer News',
  },
  {
    // GIC rate source: the rate resets every quarter, and a hardcoded
    // rate goes stale within one quarter (11.22% was charged for
    // Oct–Dec 2026, when the ATO rate was 11.51%). Watching this page
    // raises an alert when a new quarterly rate is published.
    url: 'https://www.ato.gov.au/tax-rates-and-codes/general-interest-charge-rates',
    name: 'GIC Rates',
  },
  {
    // Schedule 8 (STSL) coefficients feed the PAYGW calculator and
    // change annually with the tax year (and mid-year, as in Sep 2025).
    url: 'https://www.ato.gov.au/tax-rates-and-codes/schedule-8-statement-of-formulas-for-calculating-study-and-training-support-loans-components',
    name: 'Schedule 8 STSL Components',
  },
];

/**
 * Normalise HTML by stripping volatile content (scripts, styles, session tokens,
 * whitespace) so that only meaningful content changes trigger alerts.
 */
export function normaliseHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/data-[a-z-]+="[^"]*"/gi, '')
    .replace(/nonce="[^"]*"/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface MonitorStatus {
  id: string;
  url: string;
  name: string;
  enabled: boolean;
  isCustom: boolean;
  checkFrequency: string;
  lastHash: string;
  lastChecked: Date;
  lastResponseMs: number | null;
  lastStatusCode: number | null;
  uptimeCount: number;
  downtimeCount: number;
  uptimePercent: number;
  createdAt: Date;
}

export interface MonitorEvent {
  id: string;
  monitorId: string;
  eventType: string;
  statusCode: number | null;
  responseMs: number | null;
  previousHash: string | null;
  newHash: string | null;
  errorMessage: string | null;
  createdAt: Date;
}

export class AtoMonitorService {
  private logger = createLogger('ato-monitor');

  constructor(private prisma: PrismaClient) {}

  /**
   * Seed built-in ATO URLs into the database if they don't exist yet.
   */
  async seedDefaults(): Promise<number> {
    // Batch-fetch all existing monitors in one query (N+1 fix, 6.4i)
    const existingMonitors = await this.prisma.atoMonitorHash.findMany({
      where: { url: { in: ATO_DEFAULT_URLS.map((u) => u.url) } },
    });
    const existingMap = new Map(existingMonitors.map((m) => [m.url, m]));

    let seeded = 0;
    for (const target of ATO_DEFAULT_URLS) {
      const existing = existingMap.get(target.url);
      if (!existing) {
        await this.prisma.atoMonitorHash.create({
          data: {
            url: target.url,
            name: target.name,
            lastHash: '',
            lastChecked: new Date(0),
            isCustom: false,
            enabled: true,
            checkFrequency: 'daily',
          },
        });
        seeded++;
      } else if (!existing.name && target.name) {
        // Backfill name for existing records from before the name field
        await this.prisma.atoMonitorHash.update({
          where: { url: target.url },
          data: { name: target.name },
        });
      }
    }
    return seeded;
  }

  /**
   * Get status of all monitored URLs.
   */
  async getStatus(): Promise<MonitorStatus[]> {
    const monitors = await this.prisma.atoMonitorHash.findMany({
      orderBy: { createdAt: 'asc' },
    });
    return monitors.map((m) => ({
      id: m.id,
      url: m.url,
      name: m.name,
      enabled: m.enabled,
      isCustom: m.isCustom,
      checkFrequency: m.checkFrequency,
      lastHash: m.lastHash,
      lastChecked: m.lastChecked,
      lastResponseMs: m.lastResponseMs,
      lastStatusCode: m.lastStatusCode,
      uptimeCount: m.uptimeCount,
      downtimeCount: m.downtimeCount,
      uptimePercent:
        m.uptimeCount + m.downtimeCount > 0
          ? Math.round((m.uptimeCount / (m.uptimeCount + m.downtimeCount)) * 100)
          : 100,
      createdAt: m.createdAt,
    }));
  }

  /**
   * Get event history for a monitor or all monitors.
   */
  async getEvents(monitorId?: string, limit = 50): Promise<MonitorEvent[]> {
    const where = monitorId ? { monitorId } : {};
    const events = await this.prisma.atoMonitorEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return events;
  }

  /**
   * Add a custom monitored URL.
   */
  async addUrl(url: string, name: string, checkFrequency = 'daily'): Promise<MonitorStatus> {
    const monitor = await this.prisma.atoMonitorHash.create({
      data: {
        url,
        name,
        lastHash: '',
        lastChecked: new Date(0),
        isCustom: true,
        enabled: true,
        checkFrequency,
      },
    });

    await this.prisma.atoMonitorEvent.create({
      data: {
        monitorId: monitor.id,
        eventType: 'CREATED',
      },
    });

    return {
      ...monitor,
      uptimePercent: 100,
    };
  }

  /**
   * Update a monitored URL's settings.
   */
  async updateUrl(
    id: string,
    data: { name?: string; checkFrequency?: string; enabled?: boolean },
  ): Promise<MonitorStatus> {
    const monitor = await this.prisma.atoMonitorHash.update({
      where: { id },
      data,
    });
    return {
      ...monitor,
      uptimePercent:
        monitor.uptimeCount + monitor.downtimeCount > 0
          ? Math.round((monitor.uptimeCount / (monitor.uptimeCount + monitor.downtimeCount)) * 100)
          : 100,
    };
  }

  /**
   * Remove a custom URL. Built-in URLs cannot be deleted.
   */
  async removeUrl(id: string): Promise<void> {
    const monitor = await this.prisma.atoMonitorHash.findUnique({ where: { id } });
    if (!monitor) throw new Error('Monitor not found');
    if (!monitor.isCustom) throw new Error('Cannot delete built-in monitor URLs');

    await this.prisma.atoMonitorEvent.create({
      data: { monitorId: id, eventType: 'DELETED' },
    });

    // Delete events first (cascade should handle this, but be explicit)
    await this.prisma.atoMonitorEvent.deleteMany({ where: { monitorId: id } });
    await this.prisma.atoMonitorHash.delete({ where: { id } });
  }

  /**
   * Check a single URL by ID.
   */
  async checkSingle(id: string): Promise<{ changed: boolean }> {
    const monitor = await this.prisma.atoMonitorHash.findUnique({ where: { id } });
    if (!monitor) throw new Error('Monitor not found');
    return this.checkUrl(monitor);
  }

  /**
   * Check all enabled monitored URLs for content changes.
   */
  async checkForChanges(): Promise<{ checked: number; changed: number }> {
    const monitors = await this.prisma.atoMonitorHash.findMany({
      where: { enabled: true },
    });

    let checked = 0;
    let changed = 0;

    for (const monitor of monitors) {
      try {
        const result = await this.checkUrl(monitor);
        checked++;
        if (result.changed) changed++;
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        this.logger.error({ target: monitor.name, err: msg }, 'Monitor check failed');
      }
    }

    return { checked, changed };
  }

  /**
   * Check a single monitor entry and record the event.
   */
  private async checkUrl(monitor: {
    id: string;
    url: string;
    name: string;
    lastHash: string;
    uptimeCount: number;
    downtimeCount: number;
  }): Promise<{ changed: boolean }> {
    const start = Date.now();
    let statusCode: number | undefined;

    try {
      const response = await fetch(monitor.url, {
        headers: { 'User-Agent': 'ClearCompliance-Monitor/1.0' },
        signal: AbortSignal.timeout(15000),
      });

      statusCode = response.status;
      const responseMs = Date.now() - start;

      if (!response.ok) {
        // Record failed check
        await this.prisma.atoMonitorHash.update({
          where: { id: monitor.id },
          data: {
            lastChecked: new Date(),
            lastResponseMs: responseMs,
            lastStatusCode: statusCode,
            downtimeCount: monitor.downtimeCount + 1,
          },
        });

        await this.prisma.atoMonitorEvent.create({
          data: {
            monitorId: monitor.id,
            eventType: 'CHECK_FAILED',
            statusCode,
            responseMs,
            errorMessage: `HTTP ${statusCode}`,
          },
        });

        this.logger.warn({ status: statusCode, target: monitor.name }, 'Non-OK status');
        return { changed: false };
      }

      const body = await response.text();
      const normalised = normaliseHtml(body);
      const hash = createHash('sha256').update(normalised).digest('hex');
      const isFirstCheck = !monitor.lastHash;
      const changed = !isFirstCheck && monitor.lastHash !== hash;

      // Update monitor record
      await this.prisma.atoMonitorHash.update({
        where: { id: monitor.id },
        data: {
          lastHash: hash,
          lastChecked: new Date(),
          lastResponseMs: responseMs,
          lastStatusCode: statusCode,
          uptimeCount: monitor.uptimeCount + 1,
        },
      });

      if (changed) {
        this.logger.info({ target: monitor.name }, 'Change detected');

        // Record change event
        await this.prisma.atoMonitorEvent.create({
          data: {
            monitorId: monitor.id,
            eventType: 'CHANGE_DETECTED',
            statusCode,
            responseMs,
            previousHash: monitor.lastHash,
            newHash: hash,
          },
        });

        // Create alerts for all orgs using batch insert (N+1 fix, 6.4i)
        const orgs = await this.prisma.organisation.findMany({ select: { id: true } });
        if (orgs.length > 0) {
          await this.prisma.alert.createMany({
            data: orgs.map((org) => ({
              organisationId: org.id,
              alertType: 'ATO_CHANGE_DETECTED',
              severity: 'WARNING',
              title: `ATO Page Updated: ${monitor.name}`,
              description:
                `The ATO page "${monitor.name}" has been updated. ` +
                `Review the changes at ${monitor.url} to ensure your compliance settings are current.`,
              evidence: {
                url: monitor.url,
                previousHash: monitor.lastHash,
                newHash: hash,
                detectedAt: new Date().toISOString(),
              },
            })),
          });
        }
      } else {
        // Record OK check
        await this.prisma.atoMonitorEvent.create({
          data: {
            monitorId: monitor.id,
            eventType: isFirstCheck ? 'CREATED' : 'CHECK_OK',
            statusCode,
            responseMs,
            newHash: isFirstCheck ? hash : undefined,
          },
        });
      }

      return { changed };
    } catch (error) {
      const responseMs = Date.now() - start;
      const msg = error instanceof Error ? error.message : String(error);

      await this.prisma.atoMonitorHash.update({
        where: { id: monitor.id },
        data: {
          lastChecked: new Date(),
          lastResponseMs: responseMs,
          lastStatusCode: statusCode ?? null,
          downtimeCount: monitor.downtimeCount + 1,
        },
      });

      await this.prisma.atoMonitorEvent.create({
        data: {
          monitorId: monitor.id,
          eventType: 'CHECK_FAILED',
          statusCode: statusCode ?? null,
          responseMs,
          errorMessage: msg,
        },
      });

      throw error;
    }
  }
}
