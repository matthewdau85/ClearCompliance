// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo Reset Service
 *
 * Provides full cleanup and seeding of demo data across all models.
 * Supports multiple demo datasets that exercise all features.
 *
 * Safety: Only touches entities with demo_ prefix.
 */

import type { PrismaClient } from '@prisma/client';
import { calculateDueDate } from '@clearcompliance/shared';
import { DemoSeedService } from './demoSeedService.js';
import { MockConnectorService } from './mockConnectorService.js';
import { AuditLogService } from './auditLogService.js';

const DEMO_PREFIX = 'demo_';
const ORG_ID = 'demo_org_clearcompliance_v1';
const OWNER_ID = 'demo_user_owner';
const ADMIN_ID = 'demo_user_admin';
const MEMBER_ID = 'demo_user_member';
const MEMBER2_ID = 'demo_user_member2';
const REGULATOR_ID = 'demo_user_regulator';

export type DatasetId = 'starter' | 'active-business' | 'full-compliance';

export interface DatasetInfo {
  id: DatasetId;
  name: string;
  description: string;
  features: string[];
}

export const DATASETS: DatasetInfo[] = [
  {
    id: 'starter',
    name: 'Fresh Start',
    description: 'Minimal setup — 1 open period, accounts ready. Ideal for walkthroughs.',
    features: ['Accounts', 'Open period', 'Empty ledger'],
  },
  {
    id: 'active-business',
    name: 'Active Business',
    description: 'Running business with payroll, GST, obligations, and alerts.',
    features: [
      'Multiple periods',
      'Payroll & sales entries',
      'Obligations',
      'Alerts',
      'Integrations',
      'BAS draft',
    ],
  },
  {
    id: 'full-compliance',
    name: 'Full Compliance',
    description: 'Complete demo — all features populated with realistic data.',
    features: [
      'All period states',
      'All entry types',
      'BAS lodged & paid',
      'Obligations (all statuses)',
      'Alerts & incidents',
      'AI anomalies',
      'AI chatbot history',
      'ClearLearn progress (multi-user)',
      'Audit trail (multi-role)',
      'Connector integrations',
      '5 demo users (Owner, Admin, Bookkeeper, Accountant, Regulator)',
    ],
  },
];

export interface ResetResult {
  dataset: DatasetId;
  cleaned: boolean;
  seeded: {
    organisation: boolean;
    users: number;
    accounts: number;
    periods: number;
    ledgerEntries: number;
    obligations: number;
    alerts: number;
    incidents: number;
    basReturns: number;
    connectorIntegrations: number;
    aiAnomalies: number;
    courses: number;
  };
}

export class DemoResetService {
  constructor(private readonly prisma: PrismaClient) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'DemoResetService must not be instantiated in production. ' +
          'This service disables database triggers and deletes data. ' +
          'See SECURITY_REMEDIATION_PLAN.md #10.',
      );
    }
  }

  /**
   * List available demo datasets
   */
  listDatasets(): DatasetInfo[] {
    return DATASETS;
  }

  /**
   * Full cleanup + reseed with specified dataset
   */
  async reset(dataset: DatasetId, fixturesPath: string): Promise<ResetResult> {
    // 1. Clean everything
    await this.cleanAll();

    // 2. Seed base fixtures (org, users, accounts, periods)
    const seedService = new DemoSeedService(this.prisma);
    await seedService.seed(fixturesPath);

    // 3. Seed dataset-specific data
    const result: ResetResult = {
      dataset,
      cleaned: true,
      seeded: {
        organisation: true,
        users: 5,
        accounts: 5,
        periods: 2,
        ledgerEntries: 0,
        obligations: 0,
        alerts: 0,
        incidents: 0,
        basReturns: 0,
        connectorIntegrations: 0,
        aiAnomalies: 0,
        courses: 0,
      },
    };

    switch (dataset) {
      case 'starter':
        // Starter: just base entities, remove locked period
        await this.prisma.period.update({
          where: { id: 'demo_period_2025_q4' },
          data: { status: 'OPEN', lockedAt: null, lockedByUserId: null },
        });
        break;

      case 'active-business':
        await this.seedActiveBusiness(result, fixturesPath);
        break;

      case 'full-compliance':
        await this.seedFullCompliance(result, fixturesPath);
        break;
    }

    return result;
  }

  /**
   * Clean all demo data across every model
   */
  private async cleanAll(): Promise<void> {
    const orgFilter = { organisationId: { startsWith: DEMO_PREFIX } };

    // Delete in dependency order (leaf → root)
    await this.prisma.aiChatMessage.deleteMany({ where: orgFilter });
    await this.prisma.aiAnomalyAlert.deleteMany({ where: orgFilter });
    await this.prisma.learnCertificate.deleteMany({ where: orgFilter });
    await this.prisma.learnProgress.deleteMany({ where: orgFilter });
    // Delete demo-seeded courses (by ID prefix)
    const demoCourses = await this.prisma.learnCourse.findMany({
      where: { id: { startsWith: DEMO_PREFIX } },
      select: { id: true },
    });
    if (demoCourses.length > 0) {
      const courseIds = demoCourses.map((c) => c.id);
      await this.prisma.learnLesson.deleteMany({
        where: { courseId: { in: courseIds } },
      });
      await this.prisma.learnCourse.deleteMany({
        where: { id: { in: courseIds } },
      });
    }
    await this.prisma.payToPayment.deleteMany({ where: orgFilter });
    await this.prisma.payToAgreement.deleteMany({ where: orgFilter });
    await this.prisma.basReturn.deleteMany({ where: orgFilter });
    // Use raw SQL to bypass Prisma soft-delete middleware for these 4 models
    await this.prisma
      .$executeRaw`DELETE FROM "incidents" WHERE "organisationId" LIKE ${DEMO_PREFIX + '%'}`;
    await this.prisma
      .$executeRaw`DELETE FROM "alerts" WHERE "organisationId" LIKE ${DEMO_PREFIX + '%'}`;
    await this.prisma
      .$executeRaw`DELETE FROM "obligations" WHERE "organisationId" LIKE ${DEMO_PREFIX + '%'}`;
    await this.prisma.evidencePack.deleteMany({ where: orgFilter });
    // Use raw SQL to bypass Prisma immutability middleware + DB triggers
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('ALTER TABLE "ledger_entries" DISABLE TRIGGER USER');
      await tx.$executeRaw`DELETE FROM "ledger_entries" WHERE "organisationId" LIKE ${DEMO_PREFIX + '%'}`;
      await tx.$executeRawUnsafe('ALTER TABLE "ledger_entries" ENABLE TRIGGER USER');
    });
    await this.prisma.connectorAccountMapping.deleteMany({ where: orgFilter });
    await this.prisma.connectorSyncLog.deleteMany({
      where: { integration: { organisationId: { startsWith: DEMO_PREFIX } } },
    });
    await this.prisma.connectorIntegration.deleteMany({ where: orgFilter });
    await this.prisma.connectorCredential.deleteMany({ where: orgFilter });
    await this.prisma.periodSnapshot.deleteMany({
      where: { period: { organisationId: { startsWith: DEMO_PREFIX } } },
    });
    await this.prisma.period.deleteMany({ where: orgFilter });
    // Use raw SQL to bypass Prisma soft-delete middleware for Account
    await this.prisma
      .$executeRaw`DELETE FROM "accounts" WHERE "organisationId" LIKE ${DEMO_PREFIX + '%'}`;
    await this.prisma.securityAuditLog.deleteMany({ where: orgFilter });
    // Use raw SQL to bypass Prisma immutability middleware for AuditLog
    await this.prisma
      .$executeRaw`DELETE FROM "audit_logs" WHERE "organisationId" LIKE ${DEMO_PREFIX + '%'}`;
    await this.prisma.regulatorToken.deleteMany({ where: orgFilter });
    await this.prisma.idempotencyRecord.deleteMany({ where: orgFilter });
    await this.prisma.user.deleteMany({ where: { organisationId: { startsWith: DEMO_PREFIX } } });
    await this.prisma.organisation.deleteMany({ where: { id: { startsWith: DEMO_PREFIX } } });
  }

  /**
   * Seed "Active Business" dataset
   */
  private async seedActiveBusiness(result: ResetResult, fixturesPath: string): Promise<void> {
    // Process payroll and sales scenarios for Q1 2026 (open period)
    const mockService = new MockConnectorService(this.prisma);
    const scenarios = await mockService.listScenarios(fixturesPath);
    for (const scenarioPath of scenarios) {
      const scenResult = await mockService.processScenario(ORG_ID, scenarioPath, ADMIN_ID);
      result.seeded.ledgerEntries += scenResult.entriesCreated;
    }

    // Add Q4 2025 ledger entries for the locked period
    await this.seedLockedPeriodEntries();
    result.seeded.ledgerEntries += 8;

    // Add obligations
    await this.seedObligations('active-business');
    result.seeded.obligations = 4;

    // Add alerts
    await this.seedAlerts('active-business');
    result.seeded.alerts = 3;

    // Add connector integrations
    await this.seedConnectorIntegrations('active-business');
    result.seeded.connectorIntegrations = 2;

    // Prepare a BAS draft (don't lodge)
    await this.seedBasDraft();
    result.seeded.basReturns = 1;
  }

  /**
   * Seed "Full Compliance" dataset
   */
  private async seedFullCompliance(result: ResetResult, fixturesPath: string): Promise<void> {
    // Add archived period
    await this.prisma.period.create({
      data: {
        id: 'demo_period_2025_q3',
        organisationId: ORG_ID,
        periodType: 'QUARTERLY',
        startDate: new Date('2025-07-01'),
        endDate: new Date('2025-09-30T23:59:59.999Z'),
        status: 'ARCHIVED',
        version: 2,
        lockedAt: new Date('2025-10-05'),
        lockedByUserId: ADMIN_ID,
      },
    });
    result.seeded.periods = 3;

    // Add monthly period too
    await this.prisma.period.create({
      data: {
        id: 'demo_period_2026_jan',
        organisationId: ORG_ID,
        periodType: 'MONTHLY',
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-01-31T23:59:59.999Z'),
        status: 'LOCKED',
        version: 1,
        lockedAt: new Date('2026-02-02'),
        lockedByUserId: ADMIN_ID,
      },
    });
    result.seeded.periods = 4;

    // Process payroll and sales scenarios for Q1 2026
    const mockService = new MockConnectorService(this.prisma);
    const scenarios = await mockService.listScenarios(fixturesPath);
    for (const scenarioPath of scenarios) {
      const scenResult = await mockService.processScenario(ORG_ID, scenarioPath, ADMIN_ID);
      result.seeded.ledgerEntries += scenResult.entriesCreated;
    }

    // Add locked period entries + archived period entries
    await this.seedLockedPeriodEntries();
    await this.seedArchivedPeriodEntries();
    await this.seedMonthlyPeriodEntries();
    result.seeded.ledgerEntries += 18;

    // Add all entry types including ADJUSTMENT and REVERSAL
    await this.seedSpecialEntries();
    result.seeded.ledgerEntries += 2;

    // Obligations — all statuses
    await this.seedObligations('full-compliance');
    result.seeded.obligations = 6;

    // Alerts — with various states
    await this.seedAlerts('full-compliance');
    result.seeded.alerts = 5;

    // Incidents
    await this.seedIncidents();
    result.seeded.incidents = 3;

    // BAS — draft + lodged + paid
    await this.seedBasDraft();
    await this.seedBasLodged();
    result.seeded.basReturns = 2;

    // Connector integrations
    await this.seedConnectorIntegrations('full-compliance');
    result.seeded.connectorIntegrations = 4;

    // AI anomalies
    await this.seedAiAnomalies();
    result.seeded.aiAnomalies = 3;

    // ClearLearn courses
    await this.seedLearnCourses();
    result.seeded.courses = 3;

    // AI chat messages — admin using compliance chatbot
    await this.seedAiChatMessages();

    // Audit logs — varied user actions across roles
    await this.seedAuditLogs();
  }

  // ── Entry Seeding ──────────────────────────────────────────────

  private async seedLockedPeriodEntries(): Promise<void> {
    const entries = [
      {
        type: 'PAYROLL_GROSS' as const,
        accountCode: 'OPERATING-001',
        cents: -1800000,
        desc: 'Q4 payroll — October',
      },
      {
        type: 'PAYGW_WITHHELD' as const,
        accountCode: 'TAX-PAYGW-001',
        cents: 450000,
        desc: 'Q4 PAYGW — October',
      },
      {
        type: 'PAYROLL_GROSS' as const,
        accountCode: 'OPERATING-001',
        cents: -1800000,
        desc: 'Q4 payroll — November',
      },
      {
        type: 'PAYGW_WITHHELD' as const,
        accountCode: 'TAX-PAYGW-001',
        cents: 450000,
        desc: 'Q4 PAYGW — November',
      },
      {
        type: 'PAYROLL_GROSS' as const,
        accountCode: 'OPERATING-001',
        cents: -2000000,
        desc: 'Q4 payroll — December',
      },
      {
        type: 'PAYGW_WITHHELD' as const,
        accountCode: 'TAX-PAYGW-001',
        cents: 500000,
        desc: 'Q4 PAYGW — December',
      },
      {
        type: 'GST_COLLECTED' as const,
        accountCode: 'TAX-GST-001',
        cents: 180000,
        desc: 'Q4 GST collected on sales',
      },
      {
        type: 'FUNDING_ALLOCATED' as const,
        accountCode: 'REVENUE-001',
        cents: 1980000,
        desc: 'Q4 revenue',
      },
    ];

    const accounts = await this.prisma.account.findMany({ where: { organisationId: ORG_ID } });
    const accountMap = new Map(accounts.map((a) => [a.code, a.id]));

    for (const [i, e] of entries.entries()) {
      const accountId = accountMap.get(e.accountCode);
      if (!accountId) continue;
      await this.prisma.ledgerEntry.create({
        data: {
          organisationId: ORG_ID,
          accountId,
          periodId: 'demo_period_2025_q4',
          entryType: e.type,
          amountCents: e.cents,
          description: e.desc,
          idempotencyKey: `demo_locked_q4_entry_${i}`,
          postedAt: new Date(`2025-${10 + Math.floor(i / 3)}-15`),
        },
      });
    }
  }

  private async seedArchivedPeriodEntries(): Promise<void> {
    const accounts = await this.prisma.account.findMany({ where: { organisationId: ORG_ID } });
    const accountMap = new Map(accounts.map((a) => [a.code, a.id]));

    const entries = [
      {
        type: 'PAYROLL_GROSS' as const,
        accountCode: 'OPERATING-001',
        cents: -1500000,
        desc: 'Q3 payroll — July',
      },
      {
        type: 'PAYGW_WITHHELD' as const,
        accountCode: 'TAX-PAYGW-001',
        cents: 375000,
        desc: 'Q3 PAYGW — July',
      },
      {
        type: 'PAYROLL_GROSS' as const,
        accountCode: 'OPERATING-001',
        cents: -1600000,
        desc: 'Q3 payroll — August',
      },
      {
        type: 'PAYGW_WITHHELD' as const,
        accountCode: 'TAX-PAYGW-001',
        cents: 400000,
        desc: 'Q3 PAYGW — August',
      },
      {
        type: 'GST_COLLECTED' as const,
        accountCode: 'TAX-GST-001',
        cents: 150000,
        desc: 'Q3 GST collected',
      },
      {
        type: 'FUNDING_ALLOCATED' as const,
        accountCode: 'REVENUE-001',
        cents: 1650000,
        desc: 'Q3 revenue',
      },
    ];

    for (const [i, e] of entries.entries()) {
      const accountId = accountMap.get(e.accountCode);
      if (!accountId) continue;
      await this.prisma.ledgerEntry.create({
        data: {
          organisationId: ORG_ID,
          accountId,
          periodId: 'demo_period_2025_q3',
          entryType: e.type,
          amountCents: e.cents,
          description: e.desc,
          idempotencyKey: `demo_archived_q3_entry_${i}`,
          postedAt: new Date(`2025-0${7 + Math.floor(i / 3)}-15`),
        },
      });
    }
  }

  private async seedMonthlyPeriodEntries(): Promise<void> {
    const accounts = await this.prisma.account.findMany({ where: { organisationId: ORG_ID } });
    const accountMap = new Map(accounts.map((a) => [a.code, a.id]));

    const entries = [
      {
        type: 'PAYROLL_GROSS' as const,
        accountCode: 'OPERATING-001',
        cents: -2500000,
        desc: 'Jan 2026 payroll — fortnightly #1',
      },
      {
        type: 'PAYGW_WITHHELD' as const,
        accountCode: 'TAX-PAYGW-001',
        cents: 625000,
        desc: 'Jan 2026 PAYGW — fortnightly #1',
      },
      {
        type: 'PAYROLL_GROSS' as const,
        accountCode: 'OPERATING-001',
        cents: -2500000,
        desc: 'Jan 2026 payroll — fortnightly #2',
      },
      {
        type: 'PAYGW_WITHHELD' as const,
        accountCode: 'TAX-PAYGW-001',
        cents: 625000,
        desc: 'Jan 2026 PAYGW — fortnightly #2',
      },
      {
        type: 'GST_COLLECTED' as const,
        accountCode: 'TAX-GST-001',
        cents: 220000,
        desc: 'Jan 2026 GST collected',
      },
      {
        type: 'FUNDING_ALLOCATED' as const,
        accountCode: 'REVENUE-001',
        cents: 2420000,
        desc: 'Jan 2026 sales revenue',
      },
    ];

    for (const [i, e] of entries.entries()) {
      const accountId = accountMap.get(e.accountCode);
      if (!accountId) continue;
      await this.prisma.ledgerEntry.create({
        data: {
          organisationId: ORG_ID,
          accountId,
          periodId: 'demo_period_2026_jan',
          entryType: e.type,
          amountCents: e.cents,
          description: e.desc,
          idempotencyKey: `demo_monthly_jan_entry_${i}`,
          postedAt: new Date(`2026-01-${15 + Math.floor(i / 3)}`),
        },
      });
    }
  }

  private async seedSpecialEntries(): Promise<void> {
    const accounts = await this.prisma.account.findMany({ where: { organisationId: ORG_ID } });
    const accountMap = new Map(accounts.map((a) => [a.code, a.id]));

    // ADJUSTMENT entry
    await this.prisma.ledgerEntry.create({
      data: {
        organisationId: ORG_ID,
        accountId: accountMap.get('TAX-GST-001')!,
        periodId: 'demo_period_2026_q1',
        entryType: 'ADJUSTMENT',
        amountCents: -5000,
        description: 'GST adjustment — credit note #CN-2026-001',
        idempotencyKey: 'demo_special_adjustment_001',
        postedAt: new Date('2026-02-20'),
      },
    });

    // REVERSAL entry
    await this.prisma.ledgerEntry.create({
      data: {
        organisationId: ORG_ID,
        accountId: accountMap.get('OPERATING-001')!,
        periodId: 'demo_period_2026_q1',
        entryType: 'REVERSAL',
        amountCents: 50000,
        description: 'Reversal — duplicate payroll entry PR-2026-ERR',
        idempotencyKey: 'demo_special_reversal_001',
        postedAt: new Date('2026-03-01'),
      },
    });
  }

  // ── Obligations ────────────────────────────────────────────────

  private async seedObligations(dataset: DatasetId): Promise<void> {
    const obligations: Array<{
      id: string;
      obligationType:
        | 'PAYGW_MONTHLY'
        | 'PAYGW_QUARTERLY'
        | 'GST_MONTHLY'
        | 'GST_QUARTERLY'
        | 'BAS_ANNUAL';
      notes: string;
      dueDate: Date;
      amountCents: number;
      status: 'PENDING' | 'SATISFIED' | 'OVERDUE' | 'WAIVED';
      periodId: string;
      satisfiedAt?: Date;
    }> = [
      {
        id: 'demo_obligation_paygw_q1',
        obligationType: 'PAYGW_QUARTERLY',
        notes: 'PAYGW quarterly remittance — Q1 2026',
        dueDate: calculateDueDate({
          periodType: 'QUARTERLY',
          periodEnd: new Date('2026-03-31'),
          obligationType: 'PAYGW_QUARTERLY',
        }),
        amountCents: 405000,
        status: 'PENDING',
        periodId: 'demo_period_2026_q1',
      },
      {
        id: 'demo_obligation_gst_q1',
        obligationType: 'GST_QUARTERLY',
        notes: 'GST quarterly BAS — Q1 2026',
        dueDate: calculateDueDate({
          periodType: 'QUARTERLY',
          periodEnd: new Date('2026-03-31'),
          obligationType: 'GST_QUARTERLY',
        }),
        amountCents: 390000,
        status: 'PENDING',
        periodId: 'demo_period_2026_q1',
      },
      {
        id: 'demo_obligation_paygw_q4',
        obligationType: 'PAYGW_QUARTERLY',
        notes: 'PAYGW quarterly remittance — Q4 2025',
        dueDate: calculateDueDate({
          periodType: 'QUARTERLY',
          periodEnd: new Date('2025-12-31'),
          obligationType: 'PAYGW_QUARTERLY',
        }),
        amountCents: 140000,
        status: 'SATISFIED',
        periodId: 'demo_period_2025_q4',
        satisfiedAt: new Date('2026-01-25'),
      },
      {
        id: 'demo_obligation_gst_q4',
        obligationType: 'GST_QUARTERLY',
        notes: 'GST quarterly BAS — Q4 2025',
        dueDate: calculateDueDate({
          periodType: 'QUARTERLY',
          periodEnd: new Date('2025-12-31'),
          obligationType: 'GST_QUARTERLY',
        }),
        amountCents: 180000,
        status: 'SATISFIED',
        periodId: 'demo_period_2025_q4',
        satisfiedAt: new Date('2026-01-25'),
      },
    ];

    if (dataset === 'full-compliance') {
      obligations.push(
        {
          id: 'demo_obligation_bas_annual',
          obligationType: 'BAS_ANNUAL',
          notes: 'Annual BAS reconciliation — FY 2025',
          dueDate: new Date('2025-10-31'),
          amountCents: 0,
          status: 'OVERDUE',
          periodId: 'demo_period_2025_q3',
        },
        {
          id: 'demo_obligation_paygw_jan',
          obligationType: 'PAYGW_MONTHLY',
          notes: 'PAYGW monthly remittance — January 2026',
          dueDate: calculateDueDate({
            periodType: 'MONTHLY',
            periodEnd: new Date('2026-01-31'),
            obligationType: 'PAYGW_MONTHLY',
          }),
          amountCents: 125000,
          status: 'PENDING',
          periodId: 'demo_period_2026_jan',
        },
      );
    }

    for (const ob of obligations) {
      await this.prisma.obligation.create({
        data: {
          id: ob.id,
          organisationId: ORG_ID,
          obligationType: ob.obligationType,
          notes: ob.notes,
          dueDate: ob.dueDate,
          amountCents: ob.amountCents,
          status: ob.status,
          periodId: ob.periodId,
          satisfiedAt: ob.satisfiedAt,
        },
      });
    }
  }

  // ── Alerts ─────────────────────────────────────────────────────

  private async seedAlerts(dataset: DatasetId): Promise<void> {
    type AlertData = {
      id: string;
      alertType:
        | 'RECONCILIATION_VARIANCE'
        | 'OVERDUE_OBLIGATION'
        | 'MISSING_EVIDENCE'
        | 'PERIOD_UNLOCK_ATTEMPT'
        | 'UNAUTHORIZED_ACCESS_ATTEMPT';
      severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
      title: string;
      description: string;
      acknowledged: boolean;
      acknowledgedAt?: Date;
      acknowledgedByUserId?: string;
      periodId?: string;
    };

    const alerts: AlertData[] = [
      {
        id: 'demo_alert_paygw_variance',
        alertType: 'RECONCILIATION_VARIANCE',
        severity: 'ERROR',
        title: 'PAYGW withholding rate variance detected',
        description:
          'The effective PAYGW rate for PR-2026-005 (25.0%) deviates from the expected bracket rate (24.2%). Review the payroll configuration.',
        acknowledged: false,
        periodId: 'demo_period_2026_q1',
      },
      {
        id: 'demo_alert_missing_evidence',
        alertType: 'MISSING_EVIDENCE',
        severity: 'WARNING',
        title: 'No evidence pack for Q1 2026',
        description:
          'The Q1 2026 period has not yet generated an evidence pack. Generate one before lodging BAS.',
        acknowledged: false,
        periodId: 'demo_period_2026_q1',
      },
      {
        id: 'demo_alert_obligation_due',
        alertType: 'OVERDUE_OBLIGATION',
        severity: 'INFO',
        title: 'PAYGW Q1 obligation due in 80 days',
        description:
          'Your PAYGW quarterly remittance for Q1 2026 is due on 28 April 2026. Ensure the BAS is lodged in time.',
        acknowledged: true,
        acknowledgedAt: new Date('2026-02-05'),
        acknowledgedByUserId: ADMIN_ID,
      },
    ];

    if (dataset === 'full-compliance') {
      alerts.push(
        {
          id: 'demo_alert_unauthorized',
          alertType: 'UNAUTHORIZED_ACCESS_ATTEMPT',
          severity: 'CRITICAL',
          title: 'Unauthorized BAS lodge attempt blocked',
          description:
            'User demo_user_member (MEMBER role) attempted to lodge BAS without BAS_LODGE capability. Request was blocked by RBAC.',
          acknowledged: true,
          acknowledgedAt: new Date('2026-01-15'),
          acknowledgedByUserId: OWNER_ID,
        },
        {
          id: 'demo_alert_recon_mismatch',
          alertType: 'RECONCILIATION_VARIANCE',
          severity: 'CRITICAL',
          title: 'Reconciliation mismatch in Q4 2025',
          description:
            'Expected PAYGW of $14,000 does not match actual withholding of $14,250. Allocated amount differs by $250.',
          acknowledged: false,
          periodId: 'demo_period_2025_q4',
        },
      );
    }

    for (const alert of alerts) {
      await this.prisma.alert.create({
        data: {
          id: alert.id,
          organisationId: ORG_ID,
          alertType: alert.alertType,
          severity: alert.severity,
          title: alert.title,
          description: alert.description,
          acknowledged: alert.acknowledged,
          acknowledgedAt: alert.acknowledgedAt,
          acknowledgedByUserId: alert.acknowledgedByUserId,
          periodId: alert.periodId,
        },
      });
    }
  }

  // ── Incidents ──────────────────────────────────────────────────

  private async seedIncidents(): Promise<void> {
    type IncidentData = {
      id: string;
      incidentType:
        | 'SECURITY_EVENT'
        | 'DATA_INTEGRITY_ISSUE'
        | 'UNAUTHORIZED_ACCESS'
        | 'SYSTEM_ERROR'
        | 'COMPLIANCE_BREACH';
      severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      title: string;
      description: string;
      rootCause?: string;
      resolution?: string;
      resolvedAt?: Date;
      resolvedByUserId?: string;
    };

    const incidents: IncidentData[] = [
      {
        id: 'demo_incident_hash_mismatch',
        incidentType: 'DATA_INTEGRITY_ISSUE',
        severity: 'CRITICAL',
        title: 'Audit log hash chain verification failure',
        description:
          'During routine chain verification, a hash mismatch was detected at audit event #247.',
        rootCause:
          'Database migration altered column ordering, causing hash recalculation mismatch.',
        resolution:
          'Chain repaired after investigation confirmed DB migration issue, not tampering.',
        resolvedAt: new Date('2026-01-20'),
        resolvedByUserId: OWNER_ID,
      },
      {
        id: 'demo_incident_rate_limit',
        incidentType: 'SYSTEM_ERROR',
        severity: 'LOW',
        title: 'API rate limit exceeded by integration',
        description:
          'The Xero connector integration exceeded its 100 req/min rate limit during bulk sync. Requests were throttled — no data loss.',
        resolution: 'Rate limit configuration updated to 200 req/min for bulk sync operations.',
        resolvedAt: new Date('2026-02-01'),
        resolvedByUserId: ADMIN_ID,
      },
      {
        id: 'demo_incident_unauthorized',
        incidentType: 'UNAUTHORIZED_ACCESS',
        severity: 'HIGH',
        title: 'Unauthorized BAS lodge attempt',
        description:
          'User demo_user_member (MEMBER role) attempted to lodge BAS without BAS_LODGE capability. Request was blocked by RBAC middleware.',
      },
    ];

    for (const inc of incidents) {
      await this.prisma.incident.create({
        data: {
          id: inc.id,
          organisationId: ORG_ID,
          incidentType: inc.incidentType,
          severity: inc.severity,
          title: inc.title,
          description: inc.description,
          rootCause: inc.rootCause,
          resolution: inc.resolution,
          resolvedAt: inc.resolvedAt,
          resolvedByUserId: inc.resolvedByUserId,
        },
      });
    }
  }

  // ── BAS Returns ────────────────────────────────────────────────

  private async seedBasDraft(): Promise<void> {
    const periodEnd = new Date('2025-12-31');
    await this.prisma.basReturn.create({
      data: {
        id: 'demo_bas_2025_q4_draft',
        organisationId: ORG_ID,
        periodId: 'demo_period_2025_q4',
        status: 'DRAFT',
        periodType: 'QUARTERLY',
        periodStart: new Date('2025-10-01'),
        periodEnd,
        // PAYGW
        w1TotalSalaryWagesCents: 5600000,
        w2AmountWithheldCents: 1400000,
        w3AbnWithholdingCents: 0,
        w4TotalPAYGWCents: 1400000,
        w5VoluntaryAgreementCents: 0,
        // GST on sales
        g1TotalSalesCents: 1980000,
        g2ExportSalesCents: 0,
        g3OtherGSTFreeCents: 0,
        g4InputTaxedSalesCents: 0,
        g5GSTFreeSubtotalCents: 0,
        g6TotalSalesSubjectCents: 1980000,
        g7AdjustmentsCents: 0,
        g8TotalSalesAfterAdjCents: 1980000,
        g9ExportWithGSTCents: 0,
        label1AGSTOnSalesCents: 180000,
        // GST on purchases
        g10CapitalPurchasesCents: 0,
        g11NonCapitalPurchasesCents: 0,
        g12TotalPurchasesCents: 0,
        label1BGSTPurchasesCents: 0,
        // Totals
        gstPayableCents: 180000,
        totalPayableCents: 1580000,
        paymentDueDate: calculateDueDate({
          periodType: 'QUARTERLY',
          periodEnd,
          obligationType: 'BAS',
        }),
        fieldMapping: JSON.stringify({
          w1: { cents: 5600000, sourceEntryIds: [] },
          w2: { cents: 1400000, sourceEntryIds: [] },
          w4: { cents: 1400000, sourceEntryIds: [] },
          label1A: { cents: 180000, sourceEntryIds: [] },
          label1B: { cents: 0, sourceEntryIds: [] },
          gstPayable: { cents: 180000, formula: '1A - 1B' },
          label9: { cents: 1580000, formula: 'gstPayable + W4' },
        }),
      },
    });
  }

  private async seedBasLodged(): Promise<void> {
    const periodEnd = new Date('2025-09-30');
    // Lodged & paid BAS for Q3 (archived period)
    await this.prisma.basReturn.create({
      data: {
        id: 'demo_bas_2025_q3_paid',
        organisationId: ORG_ID,
        periodId: 'demo_period_2025_q3',
        status: 'PAID',
        periodType: 'QUARTERLY',
        periodStart: new Date('2025-07-01'),
        periodEnd,
        // PAYGW
        w1TotalSalaryWagesCents: 3100000,
        w2AmountWithheldCents: 775000,
        w3AbnWithholdingCents: 0,
        w4TotalPAYGWCents: 775000,
        w5VoluntaryAgreementCents: 0,
        // GST on sales
        g1TotalSalesCents: 1650000,
        g2ExportSalesCents: 0,
        g3OtherGSTFreeCents: 0,
        g6TotalSalesSubjectCents: 1650000,
        g8TotalSalesAfterAdjCents: 1650000,
        label1AGSTOnSalesCents: 150000,
        // GST on purchases
        g10CapitalPurchasesCents: 110000,
        g11NonCapitalPurchasesCents: 220000,
        g12TotalPurchasesCents: 330000,
        label1BGSTPurchasesCents: 30000,
        // Totals
        gstPayableCents: 120000,
        totalPayableCents: 895000,
        lodgedAt: new Date('2025-10-20'),
        lodgedByUserId: ADMIN_ID,
        atoReferenceNumber: 'ATO-BAS-2025Q3-DEMO-001',
        paymentDueDate: calculateDueDate({
          periodType: 'QUARTERLY',
          periodEnd,
          obligationType: 'BAS',
        }),
        paidAt: new Date('2025-10-22'),
        paymentEntryIds: JSON.stringify(['demo_bas_payment_q3_paygw', 'demo_bas_payment_q3_gst']),
        fieldMapping: JSON.stringify({
          w1: { cents: 3100000, sourceEntryIds: [] },
          w2: { cents: 775000, sourceEntryIds: [] },
          w4: { cents: 775000, sourceEntryIds: [] },
          label1A: { cents: 150000, sourceEntryIds: [] },
          label1B: { cents: 30000, sourceEntryIds: [] },
          gstPayable: { cents: 120000, formula: '1A - 1B' },
          label9: { cents: 895000, formula: 'gstPayable + W4' },
        }),
      },
    });
  }

  // ── Connector Integrations ─────────────────────────────────────

  private async seedConnectorIntegrations(dataset: DatasetId): Promise<void> {
    type IntegrationData = {
      id: string;
      connectorType: string;
      status: 'PENDING_AUTHORIZATION' | 'CONNECTED' | 'ERROR' | 'EXPIRED' | 'DISCONNECTED';
      displayName: string;
      lastSyncAt?: Date;
      settings?: string;
    };

    const integrations: IntegrationData[] = [
      {
        id: 'demo_integration_xero',
        connectorType: 'XERO',
        status: 'CONNECTED',
        displayName: 'Xero Accounting',
        lastSyncAt: new Date('2026-02-05T08:30:00Z'),
        settings: JSON.stringify({ plan: 'business', syncFrequency: 'hourly' }),
      },
      {
        id: 'demo_integration_bank',
        connectorType: 'BASIQ',
        status: 'CONNECTED',
        displayName: 'ANZ Business Account',
        lastSyncAt: new Date('2026-02-06T06:00:00Z'),
        settings: JSON.stringify({ accountBSB: '013-***', accountSuffix: '***456' }),
      },
    ];

    if (dataset === 'full-compliance') {
      integrations.push(
        {
          id: 'demo_integration_ato',
          connectorType: 'ATO_BAS',
          status: 'CONNECTED',
          displayName: 'ATO Standard Business Reporting',
          lastSyncAt: new Date('2026-01-28T10:00:00Z'),
          settings: JSON.stringify({ abn: '12345678901', lodgmentGateway: 'SBR2' }),
        },
        {
          id: 'demo_integration_payroll',
          connectorType: 'MYOB',
          status: 'PENDING_AUTHORIZATION',
          displayName: 'MYOB Payroll (Pending)',
          settings: JSON.stringify({ note: 'Awaiting OAuth authorization' }),
        },
      );
    }

    for (const int of integrations) {
      await this.prisma.connectorIntegration.create({
        data: {
          id: int.id,
          organisationId: ORG_ID,
          connectorType: int.connectorType,
          status: int.status,
          displayName: int.displayName,
          lastSyncAt: int.lastSyncAt,
          settings: int.settings,
        },
      });
    }
  }

  // ── AI Anomalies ───────────────────────────────────────────────

  private async seedAiAnomalies(): Promise<void> {
    const anomalies = [
      {
        id: 'demo_anomaly_paygw_rate',
        anomalyType: 'PAYGW_SPIKE',
        severity: 'WARNING',
        title: 'PAYGW withholding rate deviation',
        description:
          'PAYGW effective rate for Q1 2026 is 25.0%, which is 1.3 standard deviations above the historical mean of 24.2%.',
        evidence: { metric: 'paygwRate', expected: 0.242, actual: 0.25, zScore: 1.3 },
        periodId: 'demo_period_2026_q1',
        acknowledged: false,
      },
      {
        id: 'demo_anomaly_gst_spike',
        anomalyType: 'GST_VARIANCE',
        severity: 'ERROR',
        title: 'GST collected amount spike',
        description:
          'GST collected in the current period is 2.4 standard deviations higher than historical average. Verify sales data.',
        evidence: { metric: 'gstCollected', expected: 180000, actual: 390000, zScore: 2.4 },
        periodId: 'demo_period_2026_q1',
        acknowledged: false,
      },
      {
        id: 'demo_anomaly_payroll_jump',
        anomalyType: 'PAYGW_SPIKE',
        severity: 'INFO',
        title: 'Payroll gross increase',
        description:
          'Total payroll gross increased 15% from last period. Consistent with headcount increase from 5 to 6 employees.',
        evidence: { metric: 'payrollGross', expected: 5600000, actual: 6400000, zScore: 0.8 },
        periodId: 'demo_period_2026_q1',
        acknowledged: true,
        acknowledgedAt: new Date('2026-02-04'),
      },
    ];

    for (const a of anomalies) {
      await this.prisma.aiAnomalyAlert.create({
        data: {
          id: a.id,
          organisationId: ORG_ID,
          anomalyType: a.anomalyType,
          severity: a.severity,
          title: a.title,
          description: a.description,
          evidence: a.evidence,
          periodId: a.periodId,
          acknowledged: a.acknowledged,
          acknowledgedAt: a.acknowledgedAt,
        },
      });
    }
  }

  // ── ClearLearn Courses ─────────────────────────────────────────

  private async seedLearnCourses(): Promise<void> {
    const courses = [
      {
        id: 'demo_course_paygw',
        slug: 'paygw-fundamentals',
        title: 'PAYGW Fundamentals',
        description:
          'Learn the basics of Pay As You Go Withholding including coefficient tables and reconciliation.',
        category: 'TAX',
        difficulty: 'BEGINNER',
        estimatedMinutes: 45,
        lessonCount: 3,
        lessons: [
          {
            id: 'demo_lesson_paygw_1',
            slug: 'what-is-paygw',
            title: 'What is PAYGW?',
            orderIndex: 0,
            estimatedMinutes: 15,
            content:
              'PAYGW is a system where employers withhold tax from employee payments and remit it to the ATO.',
          },
          {
            id: 'demo_lesson_paygw_2',
            slug: 'coefficient-tables',
            title: 'Coefficient Tables',
            orderIndex: 1,
            estimatedMinutes: 15,
            content:
              'The ATO publishes NAT 1004 Schedule 1 coefficient tables used to calculate withholding amounts.',
          },
          {
            id: 'demo_lesson_paygw_3',
            slug: 'reconciliation',
            title: 'PAYGW Reconciliation',
            orderIndex: 2,
            estimatedMinutes: 15,
            content:
              'Reconcile PAYGW by comparing total withheld amounts against expected calculations per bracket.',
          },
        ],
      },
      {
        id: 'demo_course_gst',
        slug: 'gst-compliance',
        title: 'GST Compliance Essentials',
        description: 'Understand GST registration, collection, and BAS reporting requirements.',
        category: 'TAX',
        difficulty: 'BEGINNER',
        estimatedMinutes: 40,
        lessonCount: 3,
        lessons: [
          {
            id: 'demo_lesson_gst_1',
            slug: 'gst-basics',
            title: 'GST Basics',
            orderIndex: 0,
            estimatedMinutes: 12,
            content:
              'GST is a 10% broad-based consumption tax on most goods and services sold in Australia.',
          },
          {
            id: 'demo_lesson_gst_2',
            slug: 'gst-free',
            title: 'GST-Free Supplies',
            orderIndex: 1,
            estimatedMinutes: 14,
            content:
              'Some supplies are GST-free including basic food, health services, and education.',
          },
          {
            id: 'demo_lesson_gst_3',
            slug: 'bas-lodgment',
            title: 'BAS Lodgment',
            orderIndex: 2,
            estimatedMinutes: 14,
            content:
              'Business Activity Statements are lodged quarterly or monthly depending on your turnover.',
          },
        ],
      },
      {
        id: 'demo_course_evidence',
        slug: 'evidence-packs',
        title: 'Evidence Packs & Audit Trail',
        description: 'How ClearCompliance generates tamper-proof evidence using hash chains.',
        category: 'COMPLIANCE',
        difficulty: 'INTERMEDIATE',
        estimatedMinutes: 35,
        lessonCount: 2,
        lessons: [
          {
            id: 'demo_lesson_ev_1',
            slug: 'hash-chains',
            title: 'Hash Chain Integrity',
            orderIndex: 0,
            estimatedMinutes: 18,
            content:
              'Each audit log entry is cryptographically linked to the previous entry via SHA-256, creating an immutable chain.',
          },
          {
            id: 'demo_lesson_ev_2',
            slug: 'evidence-gen',
            title: 'Generating Evidence Packs',
            orderIndex: 1,
            estimatedMinutes: 17,
            content:
              'Evidence packs bundle ledger entries, reconciliation results, and audit logs into a verifiable package.',
          },
        ],
      },
    ];

    for (const course of courses) {
      await this.prisma.learnCourse.create({
        data: {
          id: course.id,
          slug: course.slug,
          title: course.title,
          description: course.description,
          category: course.category,
          difficultyLevel: course.difficulty,
          estimatedMinutes: course.estimatedMinutes,
          isPublished: true,
          lessons: {
            create: course.lessons.map((l) => ({
              id: l.id,
              slug: l.slug,
              title: l.title,
              sortOrder: l.orderIndex,
              estimatedMinutes: l.estimatedMinutes,
              content: l.content,
            })),
          },
        },
      });
    }

    // Add progress for PAYGW course (2 of 3 lessons completed by admin)
    await this.prisma.learnProgress.create({
      data: {
        id: 'demo_progress_paygw_1',
        organisationId: ORG_ID,
        userId: ADMIN_ID,
        courseId: 'demo_course_paygw',
        lessonId: 'demo_lesson_paygw_1',
        status: 'COMPLETED',
        quizScore: 90,
        completedAt: new Date('2026-01-20'),
      },
    });
    await this.prisma.learnProgress.create({
      data: {
        id: 'demo_progress_paygw_2',
        organisationId: ORG_ID,
        userId: ADMIN_ID,
        courseId: 'demo_course_paygw',
        lessonId: 'demo_lesson_paygw_2',
        status: 'COMPLETED',
        quizScore: 85,
        completedAt: new Date('2026-01-22'),
      },
    });

    // Add progress for GST course (all 3 lessons completed by member2 — accountant)
    await this.prisma.learnProgress.create({
      data: {
        id: 'demo_progress_gst_m2_1',
        organisationId: ORG_ID,
        userId: MEMBER2_ID,
        courseId: 'demo_course_gst',
        lessonId: 'demo_lesson_gst_1',
        status: 'COMPLETED',
        quizScore: 95,
        completedAt: new Date('2026-01-25'),
      },
    });
    await this.prisma.learnProgress.create({
      data: {
        id: 'demo_progress_gst_m2_2',
        organisationId: ORG_ID,
        userId: MEMBER2_ID,
        courseId: 'demo_course_gst',
        lessonId: 'demo_lesson_gst_2',
        status: 'COMPLETED',
        quizScore: 88,
        completedAt: new Date('2026-01-27'),
      },
    });
    await this.prisma.learnProgress.create({
      data: {
        id: 'demo_progress_gst_m2_3',
        organisationId: ORG_ID,
        userId: MEMBER2_ID,
        courseId: 'demo_course_gst',
        lessonId: 'demo_lesson_gst_3',
        status: 'COMPLETED',
        quizScore: 92,
        completedAt: new Date('2026-01-29'),
      },
    });

    // Add progress for Evidence course (1 of 2 lessons started by member2)
    await this.prisma.learnProgress.create({
      data: {
        id: 'demo_progress_ev_m2_1',
        organisationId: ORG_ID,
        userId: MEMBER2_ID,
        courseId: 'demo_course_evidence',
        lessonId: 'demo_lesson_ev_1',
        status: 'COMPLETED',
        quizScore: 80,
        completedAt: new Date('2026-02-01'),
      },
    });
  }

  // ── AI Chat Messages ──────────────────────────────────────────

  private async seedAiChatMessages(): Promise<void> {
    const sessionId = 'demo_chat_session_001';
    const messages = [
      {
        id: 'demo_chat_msg_1',
        userId: ADMIN_ID,
        sessionId,
        role: 'user',
        content:
          'What is the current PAYGW withholding rate for an employee earning $85,000 per year?',
        createdAt: new Date('2026-02-03T09:15:00Z'),
      },
      {
        id: 'demo_chat_msg_2',
        userId: ADMIN_ID,
        sessionId,
        role: 'assistant',
        content:
          'Based on the ATO NAT 1004 Schedule 1 (2025-26), an employee earning $85,000 annually ($3,269.23 fortnightly) falls into Scale 2 with tax-free threshold claimed. The applicable coefficients give an effective withholding rate of approximately 24.2%, resulting in $790.77 withheld per fortnight ($20,566 annually).',
        contextSummary: JSON.stringify({
          orgId: ORG_ID,
          periodCount: 4,
          openPeriod: 'Q1 2026',
          totalPayrollGross: 6400000,
        }),
        createdAt: new Date('2026-02-03T09:15:05Z'),
      },
      {
        id: 'demo_chat_msg_3',
        userId: ADMIN_ID,
        sessionId,
        role: 'user',
        content: 'Are there any anomalies detected in our current quarter?',
        createdAt: new Date('2026-02-03T09:16:00Z'),
      },
      {
        id: 'demo_chat_msg_4',
        userId: ADMIN_ID,
        sessionId,
        role: 'assistant',
        content:
          'Yes, there are 3 anomaly alerts for Q1 2026:\n\n1. **PAYGW Rate Deviation** (WARNING): The effective PAYGW rate of 25.0% is 1.3 standard deviations above the historical mean of 24.2%.\n2. **GST Collected Spike** (ERROR): GST collected ($3,900) is 2.4 standard deviations higher than the historical average ($1,800). This should be investigated.\n3. **Payroll Gross Increase** (INFO): Total payroll is up 15%, consistent with a headcount increase from 5 to 6 employees. This has been acknowledged.',
        contextSummary: JSON.stringify({
          orgId: ORG_ID,
          anomalyCount: 3,
          unresolvedCount: 2,
        }),
        createdAt: new Date('2026-02-03T09:16:05Z'),
      },
      {
        id: 'demo_chat_msg_5',
        userId: MEMBER2_ID,
        sessionId: 'demo_chat_session_002',
        role: 'user',
        content: 'When is our next BAS lodgment due?',
        createdAt: new Date('2026-02-04T14:30:00Z'),
      },
      {
        id: 'demo_chat_msg_6',
        userId: MEMBER2_ID,
        sessionId: 'demo_chat_session_002',
        role: 'assistant',
        content:
          'Your next BAS lodgment for Q1 2026 (January-March) is due on **28 April 2026**. The current BAS for Q4 2025 is in DRAFT status and should be reviewed and lodged. There is also an outstanding PAYGW monthly remittance for January 2026 due on 21 February 2026.',
        contextSummary: JSON.stringify({
          orgId: ORG_ID,
          basStatus: 'DRAFT',
          nextDue: '2026-04-28',
        }),
        createdAt: new Date('2026-02-04T14:30:05Z'),
      },
    ];

    for (const msg of messages) {
      await this.prisma.aiChatMessage.create({
        data: {
          id: msg.id,
          organisationId: ORG_ID,
          userId: msg.userId,
          sessionId: msg.sessionId,
          role: msg.role,
          content: msg.content,
          contextSummary: msg.contextSummary ? JSON.parse(msg.contextSummary) : undefined,
          createdAt: msg.createdAt,
        },
      });
    }
  }

  // ── Audit Logs ────────────────────────────────────────────────

  private async seedAuditLogs(): Promise<void> {
    const auditService = new AuditLogService(this.prisma);

    // Owner: created organisation
    await auditService.emitAuditEvent({
      organisationId: ORG_ID,
      entityType: 'Organisation',
      entityId: ORG_ID,
      action: 'CREATE',
      actorUserId: OWNER_ID,
      metadata: { source: 'demo-seed', description: 'Organisation created during onboarding' },
    });

    // Admin: locked Q4 2025 period
    await auditService.emitAuditEvent({
      organisationId: ORG_ID,
      entityType: 'Period',
      entityId: 'demo_period_2025_q4',
      action: 'UPDATE',
      actorUserId: ADMIN_ID,
      changes: { status: { old: 'OPEN', new: 'LOCKED' } },
      metadata: { source: 'demo-seed', description: 'Period locked by admin after reconciliation' },
    });

    // Member (bookkeeper): created ledger entry
    await auditService.emitAuditEvent({
      organisationId: ORG_ID,
      entityType: 'LedgerEntry',
      entityId: 'demo_locked_q4_entry_0',
      action: 'CREATE',
      actorUserId: MEMBER_ID,
      metadata: { source: 'demo-seed', description: 'Payroll entry posted by bookkeeper' },
    });

    // Member2 (accountant): accessed evidence pack
    await auditService.emitAuditEvent({
      organisationId: ORG_ID,
      entityType: 'EvidencePack',
      entityId: 'demo_evidence_q4',
      action: 'ACCESS',
      actorUserId: MEMBER2_ID,
      metadata: { source: 'demo-seed', description: 'Accountant reviewed evidence pack for Q4' },
    });

    // Admin: lodged BAS for Q3
    await auditService.emitAuditEvent({
      organisationId: ORG_ID,
      entityType: 'BasReturn',
      entityId: 'demo_bas_2025_q3_paid',
      action: 'UPDATE',
      actorUserId: ADMIN_ID,
      changes: { status: { old: 'DRAFT', new: 'LODGED' } },
      metadata: { source: 'demo-seed', description: 'BAS lodged via ATO SBR gateway' },
    });

    // Regulator: accessed audit trail (read-only)
    await auditService.emitAuditEvent({
      organisationId: ORG_ID,
      entityType: 'AuditLog',
      entityId: ORG_ID,
      action: 'ACCESS',
      actorUserId: REGULATOR_ID,
      metadata: { source: 'demo-seed', description: 'ATO regulator reviewed audit trail' },
    });

    // Owner: acknowledged critical alert
    await auditService.emitAuditEvent({
      organisationId: ORG_ID,
      entityType: 'Alert',
      entityId: 'demo_alert_unauthorized',
      action: 'UPDATE',
      actorUserId: OWNER_ID,
      changes: { acknowledged: { old: false, new: true } },
      metadata: {
        source: 'demo-seed',
        description: 'Owner acknowledged unauthorized access alert',
      },
    });

    // Admin: connected Xero integration
    await auditService.emitAuditEvent({
      organisationId: ORG_ID,
      entityType: 'ConnectorIntegration',
      entityId: 'demo_integration_xero',
      action: 'CREATE',
      actorUserId: ADMIN_ID,
      metadata: { source: 'demo-seed', description: 'Xero accounting integration connected' },
    });
  }
}
