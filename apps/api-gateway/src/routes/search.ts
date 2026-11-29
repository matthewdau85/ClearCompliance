// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Search API Routes (UX-C7)
 *
 * Global search endpoint that indexes:
 * - Periods
 * - Ledger Entries
 * - Evidence Packs (via locked periods)
 * - Audit Logs
 * - Accounts, Obligations, Alerts, Incidents
 * - Help articles (static index in services/searchIndex.ts)
 * - Learn courses and lessons (by title / description / content)
 *
 * The last two are why Ctrl+K can answer "when is my BAS due?" and
 * "what is GIC?" — before this, search only knew about database
 * records, so a question about a deadline or a concept returned
 * nothing. Help results are static (they mirror HELP_CONTENT);
 * Learn results are live Prisma queries over the seeded catalogue.
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth } from '../middleware/auth.js';
import { searchHelpIndex, learnWordConditions, tokenizeQuery } from '../services/searchIndex.js';

interface SearchQuery {
  q: string;
  types?: string;
  limit?: number;
}

interface SearchResult {
  type:
    | 'Period'
    | 'LedgerEntry'
    | 'EvidencePack'
    | 'AuditLog'
    | 'Account'
    | 'Obligation'
    | 'Alert'
    | 'Incident'
    | 'HelpArticle'
    | 'LearnCourse'
    | 'LearnLesson';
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
    {
      schema: {
        tags: ['search'],
        summary: 'Global search',
        description:
          'Search across all indexed compliance objects (periods, ledger entries, evidence packs, audit logs, accounts, obligations, alerts, incidents) plus Help articles and Learn courses/lessons.',
        querystring: {
          type: 'object',
          required: ['q'],
          properties: {
            q: { type: 'string', minLength: 2, description: 'Search query (min 2 characters)' },
            types: {
              type: 'string',
              description: 'Comma-separated type filter (e.g. Period,LedgerEntry)',
            },
            limit: {
              type: 'integer',
              default: 20,
              maximum: 100,
              minimum: 1,
              description: 'Max results to return (max 100)',
            },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Querystring: SearchQuery }>, reply: FastifyReply) => {
      const auth = requireAuth(request);
      const { q, types, limit: rawLimit = 20 } = request.query;
      const limit = Math.min(Math.max(1, Number(rawLimit) || 20), 100);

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
        const matchingPeriodTypes = (['QUARTERLY', 'MONTHLY'] as const).filter((t) =>
          t.toLowerCase().includes(searchTerm),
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
        const matchingEntryTypes = (
          [
            'FUNDING_ALLOCATED',
            'PAYROLL_GROSS',
            'PAYGW_WITHHELD',
            'GST_COLLECTED',
            'GST_PAID',
            'BAS_PAYMENT',
            'ADJUSTMENT',
            'REVERSAL',
          ] as const
        ).filter((t) => t.toLowerCase().includes(searchTerm));

        const entries = await app.prisma.ledgerEntry.findMany({
          where: {
            organisationId: auth.organisationId,
            OR: [
              { id: { contains: searchTerm, mode: 'insensitive' } },
              { description: { contains: searchTerm, mode: 'insensitive' } },
              ...(matchingEntryTypes.length > 0 ? [{ entryType: { in: matchingEntryTypes } }] : []),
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
        const matchingEvidenceTypes = (['QUARTERLY', 'MONTHLY'] as const).filter((t) =>
          t.toLowerCase().includes(searchTerm),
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

      // Search Obligations
      if (!typeFilter || typeFilter.includes('Obligation')) {
        const matchingObligationTypes = (
          [
            'PAYGW_MONTHLY',
            'PAYGW_QUARTERLY',
            'GST_MONTHLY',
            'GST_QUARTERLY',
            'BAS_ANNUAL',
          ] as const
        ).filter((t) => t.toLowerCase().includes(searchTerm));

        const matchingStatuses = (['PENDING', 'SATISFIED', 'OVERDUE', 'WAIVED'] as const).filter(
          (s) => s.toLowerCase().includes(searchTerm),
        );

        const obligations = await app.prisma.obligation.findMany({
          where: {
            organisationId: auth.organisationId,
            OR: [
              { id: { contains: searchTerm, mode: 'insensitive' } },
              ...(matchingObligationTypes.length > 0
                ? [{ obligationType: { in: matchingObligationTypes } }]
                : []),
              ...(matchingStatuses.length > 0 ? [{ status: { in: matchingStatuses } }] : []),
            ],
          },
          include: { period: true },
          take: maxPerType,
          orderBy: { dueDate: 'asc' },
        });

        for (const obligation of obligations) {
          const dueDate = new Date(obligation.dueDate).toLocaleDateString('en-AU');
          results.push({
            type: 'Obligation',
            id: obligation.id,
            title: `${obligation.obligationType}: ${formatCents(obligation.amountCents)}`,
            subtitle: `Due ${dueDate} - ${obligation.status}`,
            metadata: {
              obligationType: obligation.obligationType,
              status: obligation.status,
              amountCents: obligation.amountCents,
              dueDate: obligation.dueDate,
              periodId: obligation.periodId,
            },
          });
        }
      }

      // Search Alerts
      if (!typeFilter || typeFilter.includes('Alert')) {
        const matchingAlertTypes = (
          [
            'RECONCILIATION_VARIANCE',
            'OVERDUE_OBLIGATION',
            'MISSING_EVIDENCE',
            'PERIOD_UNLOCK_ATTEMPT',
            'UNAUTHORIZED_ACCESS_ATTEMPT',
          ] as const
        ).filter((t) => t.toLowerCase().includes(searchTerm));

        const matchingSeverities = (['INFO', 'WARNING', 'ERROR', 'CRITICAL'] as const).filter((s) =>
          s.toLowerCase().includes(searchTerm),
        );

        const alerts = await app.prisma.alert.findMany({
          where: {
            organisationId: auth.organisationId,
            OR: [
              { id: { contains: searchTerm, mode: 'insensitive' } },
              { title: { contains: searchTerm, mode: 'insensitive' } },
              ...(matchingAlertTypes.length > 0 ? [{ alertType: { in: matchingAlertTypes } }] : []),
              ...(matchingSeverities.length > 0 ? [{ severity: { in: matchingSeverities } }] : []),
            ],
          },
          take: maxPerType,
          orderBy: { createdAt: 'desc' },
        });

        for (const alert of alerts) {
          results.push({
            type: 'Alert',
            id: alert.id,
            title: `[${alert.severity}] ${alert.title}`,
            subtitle: `${alert.alertType} - ${alert.acknowledged ? 'Acknowledged' : 'Unacknowledged'}`,
            metadata: {
              alertType: alert.alertType,
              severity: alert.severity,
              acknowledged: alert.acknowledged,
              periodId: alert.periodId,
            },
          });
        }
      }

      // Search Incidents
      if (!typeFilter || typeFilter.includes('Incident')) {
        const matchingIncidentTypes = (
          [
            'SECURITY_EVENT',
            'DATA_INTEGRITY_ISSUE',
            'UNAUTHORIZED_ACCESS',
            'SYSTEM_ERROR',
            'COMPLIANCE_BREACH',
          ] as const
        ).filter((t) => t.toLowerCase().includes(searchTerm));

        const matchingIncidentSeverities = (['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).filter(
          (s) => s.toLowerCase().includes(searchTerm),
        );

        const incidents = await app.prisma.incident.findMany({
          where: {
            organisationId: auth.organisationId,
            OR: [
              { id: { contains: searchTerm, mode: 'insensitive' } },
              { title: { contains: searchTerm, mode: 'insensitive' } },
              ...(matchingIncidentTypes.length > 0
                ? [{ incidentType: { in: matchingIncidentTypes } }]
                : []),
              ...(matchingIncidentSeverities.length > 0
                ? [{ severity: { in: matchingIncidentSeverities } }]
                : []),
            ],
          },
          take: maxPerType,
          orderBy: { createdAt: 'desc' },
        });

        for (const incident of incidents) {
          results.push({
            type: 'Incident',
            id: incident.id,
            title: `[${incident.severity}] ${incident.title}`,
            subtitle: `${incident.incidentType} - ${incident.resolvedAt ? 'Resolved' : 'Open'}`,
            metadata: {
              incidentType: incident.incidentType,
              severity: incident.severity,
              resolved: !!incident.resolvedAt,
            },
          });
        }
      }

      // Search Help articles (static index mirroring HELP_CONTENT)
      if (!typeFilter || typeFilter.includes('HelpArticle')) {
        const hits = searchHelpIndex(q, 5);
        for (const hit of hits) {
          results.push({
            type: 'HelpArticle',
            id: `help:${hit.entry.id}`,
            title: hit.entry.title,
            subtitle: hit.entry.purpose,
            metadata: {
              sectionId: hit.entry.id,
              route: '/help',
              score: hit.score,
            },
          });
        }
      }

      // Search Learn courses and lessons (live catalogue, all words must match)
      const learnWords = tokenizeQuery(q);
      const courseWhere = learnWordConditions(learnWords, ['title', 'description']);
      const lessonWhere = learnWordConditions(learnWords, ['title', 'content']);
      if ((!typeFilter || typeFilter.includes('LearnCourse')) && courseWhere) {
        const courses = await app.prisma.learnCourse.findMany({
          where: { isPublished: true, ...courseWhere },
          take: 5,
          orderBy: { sortOrder: 'asc' },
        });
        for (const course of courses) {
          results.push({
            type: 'LearnCourse',
            id: course.id,
            title: course.title,
            subtitle: course.description,
            metadata: {
              slug: course.slug,
              category: course.category,
              route: '/learn',
            },
          });
        }
      }
      if ((!typeFilter || typeFilter.includes('LearnLesson')) && lessonWhere) {
        const lessons = await app.prisma.learnLesson.findMany({
          where: lessonWhere,
          include: { course: { select: { slug: true, title: true } } },
          take: 5,
          orderBy: { sortOrder: 'asc' },
        });
        for (const lesson of lessons) {
          results.push({
            type: 'LearnLesson',
            id: lesson.id,
            title: `${lesson.course.title} — ${lesson.title}`,
            subtitle: 'ClearLearn lesson',
            metadata: {
              courseSlug: lesson.course.slug,
              lessonSlug: lesson.slug,
              route: '/learn',
            },
          });
        }
      }

      return {
        query: q,
        results: results.slice(0, limit),
        totalResults: results.length,
      };
    },
  );
}

function formatCents(cents: number): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
  }).format(cents / 100);
}
