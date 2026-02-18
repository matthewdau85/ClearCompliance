/**
 * ATO Page Change Monitoring Service
 *
 * Periodically checks key ATO web pages for content changes by comparing
 * SHA-256 hashes of normalised HTML. Creates alerts when changes are detected.
 *
 * @module @clearcompliance/api-gateway
 */

import { createHash } from 'crypto';
import type { PrismaClient } from '@prisma/client';
import { createLogger } from '../utils/logger.js';

const ATO_MONITORED_URLS = [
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
];

/**
 * Normalise HTML by stripping volatile content (scripts, styles, session tokens,
 * whitespace) so that only meaningful content changes trigger alerts.
 */
function normaliseHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/data-[a-z-]+="[^"]*"/gi, '')
    .replace(/nonce="[^"]*"/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export class AtoMonitorService {
  private logger = createLogger('ato-monitor');

  constructor(private prisma: PrismaClient) {}

  /**
   * Check all monitored ATO pages for content changes.
   * On first run, stores baseline hashes. On subsequent runs, compares
   * against stored hashes and creates ATO_CHANGE_DETECTED alerts.
   */
  async checkForChanges(): Promise<{ checked: number; changed: number }> {
    let checked = 0;
    let changed = 0;

    for (const target of ATO_MONITORED_URLS) {
      try {
        const response = await fetch(target.url, {
          headers: { 'User-Agent': 'ClearCompliance-Monitor/1.0' },
          signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
          this.logger.warn({ status: response.status, target: target.name }, 'Non-OK HTTP status');
          continue;
        }

        const body = await response.text();
        const normalised = normaliseHtml(body);
        const hash = createHash('sha256').update(normalised).digest('hex');
        checked++;

        const existing = await this.prisma.atoMonitorHash.findUnique({
          where: { url: target.url },
        });

        if (!existing) {
          // First run — store baseline
          await this.prisma.atoMonitorHash.create({
            data: { url: target.url, lastHash: hash, lastChecked: new Date() },
          });
          this.logger.info({ target: target.name }, 'Baseline stored');
          continue;
        }

        if (existing.lastHash !== hash) {
          // Change detected
          changed++;
          this.logger.info({ target: target.name }, 'Change detected');

          const orgs = await this.prisma.organisation.findMany({ select: { id: true } });
          for (const org of orgs) {
            await this.prisma.alert.create({
              data: {
                organisationId: org.id,
                alertType: 'ATO_CHANGE_DETECTED',
                severity: 'WARNING',
                title: `ATO Page Updated: ${target.name}`,
                description:
                  `The ATO page "${target.name}" has been updated. ` +
                  `Review the changes at ${target.url} to ensure your compliance settings are current.`,
                evidence: {
                  url: target.url,
                  previousHash: existing.lastHash,
                  newHash: hash,
                  detectedAt: new Date().toISOString(),
                },
              },
            });
          }

          await this.prisma.atoMonitorHash.update({
            where: { url: target.url },
            data: { lastHash: hash, lastChecked: new Date() },
          });
        } else {
          // No change — update lastChecked timestamp
          await this.prisma.atoMonitorHash.update({
            where: { url: target.url },
            data: { lastChecked: new Date() },
          });
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        this.logger.error({ target: target.name, err: msg }, 'Monitor check failed');
      }
    }

    return { checked, changed };
  }
}
