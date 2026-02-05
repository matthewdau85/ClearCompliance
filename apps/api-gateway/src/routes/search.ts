/**
 * Search API Routes (UX-C7)
 *
 * Global search endpoint that indexes:
 * - Periods
 * - Ledger Entries
 * - Evidence Packs (via locked periods)
 * - Audit Logs
 *
 * @module @clearcompliance/api-gateway
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth } from '../middleware/auth.js';

interface SearchQuery {
  q: string;
  types?: string;
  limit?: number;
}

interface SearchResult {
  type: 'Period' | 'LedgerEntry' | 'EvidencePack' | 'AuditLog' | 'Account';
  id: string;
  title: string;
  subtitle?: string;
  metadata?: Record<string, unknown>;
}

export async function searchRoutes(app: FastifyInstance) {
  /**
   * GET /search
   *
   * Search across all indexed compliance objects
   */
  app.get(
    '/search',
    async (
      request: FastifyRequest<{ Querystring: SearchQuery }>,
      reply: FastifyReply
    ) => {
      const auth = requireAuth(request);
      const { q, types, limit = 20 } = request.query;

      if (!q || q.length < 2) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'Search query must be at least 2 characters',
        });
      }

      const searchTerm = q.toLowerCase();
      const typeFilter = types ? types.split(',') : null;
      const results: SearchResult[] = [];
      const maxPerType = Math.ceil(limit / 4);

      // Search Periods
      if (!typeFilter || typeFilter.includes('Period')) {
        // periodType is an enum - match exact values that contain the search term
        const matchingPeriodTypes = (['QUARTERLY', 'MONTHLY'] as const).filter(
          (t) => t.toLowerCase().includes(searchTerm)
        );

        const periods = await app.prisma.period.findMany({
          where: {
            organisationId: auth.organisationId,
            OR: [
              { id: { contains: searchTerm, mode: 'insensitive' } },
              ...(matchingPeriodTypes.length > 0
                ? [{ periodType: { in: matchingPeriodTypes } }]
                : []),
            ],
          },
          take: maxPerType,
          orderBy: { startDate: 'desc' },
        });

        for (const period of periods) {
          const startDate = new Date(period.startDate).toLocaleDateString('en-AU');
          const endDate = new Date(period.endDate).toLocaleDateString('en-AU');
          results.push({
            type: 'Period',
            id: period.id,
            title: `${period.periodType} Period`,
            subtitle: `${startDate} - ${endDate} (${period.status})`,
            metadata: {
              status: period.status,
              version: period.version,
              startDate: period.startDate,
              endDate: period.endDate,
            },
          });
        }
      }

      // Search Ledger Entries
      if (!typeFilter || typeFilter.includes('LedgerEntry')) {
        // entryType is an enum - match exact values that contain the search term
        const matchingEntryTypes = ([
          'FUNDING_ALLOCATED', 'PAYROLL_GROSS', 'PAYGW_WITHHELD',
          'GST_COLLECTED', 'GST_PAID', 'BAS_PAYMENT', 'ADJUSTMENT', 'REVERSAL',
        ] as const).filter((t) => t.toLowerCase().includes(searchTerm));

        const entries = await app.prisma.ledgerEntry.findMany({
          where: {
            organisationId: auth.organisationId,
            OR: [
              { id: { contains: searchTerm, mode: 'insensitive' } },
              { description: { contains: searchTerm, mode: 'insensitive' } },
              ...(matchingEntryTypes.length > 0
                ? [{ entryType: { in: matchingEntryTypes } }]
                : []),
            ],
          },
          include: { account: true, period: true },
          take: maxPerType,
          orderBy: { createdAt: 'desc' },
        });

        for (const entry of entries) {
          results.push({
            type: 'LedgerEntry',
            id: entry.id,
            title: `${entry.entryType}: ${formatCents(entry.amountCents)}`,
            subtitle: `${entry.account.name} - ${entry.description || 'No description'}`,
            metadata: {
              accountId: entry.accountId,
              periodId: entry.periodId,
              entryType: entry.entryType,
              amountCents: entry.amountCents,
            },
          });
        }
      }

      // Search Evidence Packs (locked periods with snapshots)
      if (!typeFilter || typeFilter.includes('EvidencePack')) {
        const matchingEvidenceTypes = (['QUARTERLY', 'MONTHLY'] as const).filter(
          (t) => t.toLowerCase().includes(searchTerm)
        );

        const lockedPeriods = await app.prisma.period.findMany({
          where: {
            organisationId: auth.organisationId,
            status: 'LOCKED',
            OR: [
              { id: { contains: searchTerm, mode: 'insensitive' } },
              ...(matchingEvidenceTypes.length > 0
                ? [{ periodType: { in: matchingEvidenceTypes } }]
                : []),
            ],
          },
          include: { snapshots: { take: 1, orderBy: { createdAt: 'desc' } } },
          take: maxPerType,
          orderBy: { lockedAt: 'desc' },
        });

        for (const period of lockedPeriods) {
          const snapshot = period.snapshots[0];
          if (snapshot) {
            results.push({
              type: 'EvidencePack',
              id: period.id,
              title: `Evidence Pack: ${period.periodType}`,
              subtitle: `Locked ${period.lockedAt ? new Date(period.lockedAt).toLocaleDateString('en-AU') : 'N/A'}`,
              metadata: {
                periodId: period.id,
                snapshotId: snapshot.id,
                rootHash: snapshot.rootHash,
                lockedAt: period.lockedAt,
              },
            });
          }
        }
      }

      // Search Audit Logs
      if (!typeFilter || typeFilter.includes('AuditLog')) {
        const auditLogs = await app.prisma.auditLog.findMany({
          where: {
            organisationId: auth.organisationId,
            OR: [
              { entityType: { contains: searchTerm, mode: 'insensitive' } },
              { entityId: { contains: searchTerm, mode: 'insensitive' } },
              { action: { contains: searchTerm, mode: 'insensitive' } },
            ],
          },
          take: maxPerType,
          orderBy: { createdAt: 'desc' },
        });

        for (const log of auditLogs) {
          results.push({
            type: 'AuditLog',
            id: log.id,
            title: `${log.action}: ${log.entityType}`,
            subtitle: `${log.entityId} - ${new Date(log.createdAt).toLocaleString()}`,
            metadata: {
              entityType: log.entityType,
              entityId: log.entityId,
              action: log.action,
              actorUserId: log.actorUserId,
            },
          });
        }
      }

      // Search Accounts
      if (!typeFilter || typeFilter.includes('Account')) {
        const accounts = await app.prisma.account.findMany({
          where: {
            organisationId: auth.organisationId,
            OR: [
              { code: { contains: searchTerm, mode: 'insensitive' } },
              { name: { contains: searchTerm, mode: 'insensitive' } },
            ],
          },
          take: maxPerType,
          orderBy: { code: 'asc' },
        });

        for (const account of accounts) {
          results.push({
            type: 'Account',
            id: account.id,
            title: `${account.code}: ${account.name}`,
            subtitle: `${account.accountType}${account.isDesignatedTaxAccount ? ' (Tax Account)' : ''}`,
            metadata: {
              accountType: account.accountType,
              isDesignatedTaxAccount: account.isDesignatedTaxAccount,
            },
          });
        }
      }

      return {
        query: q,
        results: results.slice(0, limit),
        totalResults: results.length,
      };
    }
  );
}

function formatCents(cents: number): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
  }).format(cents / 100);
}
