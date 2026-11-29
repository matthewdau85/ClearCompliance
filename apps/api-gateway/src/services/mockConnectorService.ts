// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Mock Connector Service (Phase O)
 *
 * Simulates external connectors (bank, payroll, POS) for demo.
 * Normalizes external events into ledger entries.
 *
 * All mock data is deterministic for reproducible demos.
 */

import type { PrismaClient, LedgerEntryType } from '@prisma/client';
import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import { AuditLogService } from './auditLogService.js';
import { AllocationService } from './allocationService.js';

/**
 * Connector event from fixture
 */
export interface ConnectorEvent {
  id: string;
  connectorType:
    | 'BANK_FEED'
    | 'ACCOUNTING_SOFTWARE'
    | 'PAYROLL_SYSTEM'
    | 'ATO_PORTAL'
    | 'PAYMENT_GATEWAY';
  eventType: string;
  effectiveDate: string;
  data: Record<string, unknown>;
}

/**
 * Scenario fixture
 */
export interface ScenarioFixture {
  id: string;
  name: string;
  description: string;
  periodId: string;
  events: ConnectorEvent[];
}

/**
 * Normalized ledger entry ready for posting
 */
export interface NormalizedEntry {
  accountId: string;
  entryType: LedgerEntryType;
  amountCents: number;
  description: string;
  idempotencyKey: string;
  effectiveDate: Date;
  metadata: Record<string, unknown>;
}

/**
 * Result of processing a scenario
 */
export interface ScenarioResult {
  scenarioId: string;
  scenarioName: string;
  periodId: string;
  eventsProcessed: number;
  entriesCreated: number;
  errors: string[];
}

export class MockConnectorService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Load and process a scenario from fixtures
   */
  async processScenario(
    organisationId: string,
    scenarioPath: string,
    actorUserId: string,
    requestId?: string,
  ): Promise<ScenarioResult> {
    // Load scenario
    const content = await readFile(scenarioPath, 'utf-8');
    const scenario = JSON.parse(content) as ScenarioFixture;

    const result: ScenarioResult = {
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      periodId: scenario.periodId,
      eventsProcessed: 0,
      entriesCreated: 0,
      errors: [],
    };

    // Verify period exists and is open
    const period = await this.prisma.period.findFirst({
      where: { id: scenario.periodId, organisationId },
    });

    if (!period) {
      result.errors.push(`Period ${scenario.periodId} not found`);
      return result;
    }

    if (period.status !== 'OPEN') {
      result.errors.push(`Period ${scenario.periodId} is not open`);
      return result;
    }

    // Load accounts for mapping
    const accounts = await this.prisma.account.findMany({
      where: { organisationId },
    });
    const accountMap = new Map(accounts.map((a) => [a.code, a]));

    // Process each event
    for (const event of scenario.events) {
      try {
        const entries = this.normalizeEvent(event, accountMap);

        for (const entry of entries) {
          // Check idempotency
          const existing = await this.prisma.ledgerEntry.findFirst({
            where: { idempotencyKey: entry.idempotencyKey, organisationId },
          });

          if (existing) {
            // Skip duplicate
            continue;
          }

          // Held-money guard (PR5): imports are a ledger-entry creation
          // path that previously bypassed the one-way tax-account rule
          // entirely. A connector event that maps a withdrawal onto a
          // designated tax account (e.g. a mislabelled bank feed) is
          // refused and recorded as an import error — the entry is
          // skipped, the rest of the scenario still processes.
          const allocationService = new AllocationService(this.prisma);
          const withdrawalCheck = await allocationService.validateTaxAccountWithdrawal(
            organisationId,
            entry.accountId,
            entry.amountCents,
            entry.entryType,
          );
          if (!withdrawalCheck.allowed) {
            result.errors.push(
              `Event ${event.id}: entry ${entry.entryType} ${entry.amountCents}c refused — ${withdrawalCheck.reason}`,
            );
            continue;
          }

          // Create ledger entry
          await this.prisma.ledgerEntry.create({
            data: {
              organisationId,
              accountId: entry.accountId,
              periodId: scenario.periodId,
              entryType: entry.entryType,
              amountCents: entry.amountCents,
              description: entry.description,
              idempotencyKey: entry.idempotencyKey,
              postedAt: entry.effectiveDate,
              metadata: JSON.stringify(entry.metadata),
            },
          });

          result.entriesCreated++;
        }

        result.eventsProcessed++;
      } catch (error) {
        result.errors.push(`Event ${event.id}: ${(error as Error).message}`);
      }
    }

    // Emit audit event for scenario processing
    const auditService = new AuditLogService(this.prisma);
    await auditService.emitAuditEvent({
      organisationId,
      entityType: 'Scenario',
      entityId: scenario.id,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        scenarioName: scenario.name,
        periodId: scenario.periodId,
        eventsProcessed: result.eventsProcessed,
        entriesCreated: result.entriesCreated,
        errorCount: result.errors.length,
      },
    });

    return result;
  }

  /**
   * List available scenarios
   */
  async listScenarios(fixturesPath: string): Promise<string[]> {
    const scenariosDir = join(fixturesPath, 'scenarios');
    try {
      const files = await readdir(scenariosDir);
      return files.filter((f) => f.endsWith('.json')).map((f) => join(scenariosDir, f));
    } catch {
      return [];
    }
  }

  /**
   * Normalize a connector event into ledger entries
   */
  private normalizeEvent(
    event: ConnectorEvent,
    accountMap: Map<string, { id: string; code: string }>,
  ): NormalizedEntry[] {
    switch (event.connectorType) {
      case 'PAYROLL_SYSTEM':
        return this.normalizePayrollEvent(event, accountMap);
      case 'ACCOUNTING_SOFTWARE':
        return this.normalizeSalesEvent(event, accountMap);
      case 'BANK_FEED':
        return this.normalizeBankEvent(event, accountMap);
      default:
        return [];
    }
  }

  /**
   * Normalize payroll event to ledger entries
   */
  private normalizePayrollEvent(
    event: ConnectorEvent,
    accountMap: Map<string, { id: string; code: string }>,
  ): NormalizedEntry[] {
    const data = event.data as {
      payRunId: string;
      grossPayCents: number;
      paygwWithheldCents: number;
      netPayCents: number;
    };

    const entries: NormalizedEntry[] = [];
    const effectiveDate = new Date(event.effectiveDate);

    // Gross pay expense
    const operatingAccount = accountMap.get('OPERATING-001');
    if (operatingAccount) {
      entries.push({
        accountId: operatingAccount.id,
        entryType: 'PAYROLL_GROSS',
        amountCents: -data.grossPayCents, // Debit (expense)
        description: `Payroll gross - ${data.payRunId}`,
        idempotencyKey: `${event.id}_gross`,
        effectiveDate,
        metadata: { payRunId: data.payRunId, connectorEventId: event.id },
      });
    }

    // PAYGW withheld (liability)
    const paygwAccount = accountMap.get('TAX-PAYGW-001');
    if (paygwAccount) {
      entries.push({
        accountId: paygwAccount.id,
        entryType: 'PAYGW_WITHHELD',
        amountCents: data.paygwWithheldCents, // Credit (liability)
        description: `PAYGW withheld - ${data.payRunId}`,
        idempotencyKey: `${event.id}_paygw`,
        effectiveDate,
        metadata: { payRunId: data.payRunId, connectorEventId: event.id },
      });
    }

    return entries;
  }

  /**
   * Normalize sales/POS event to ledger entries
   */
  private normalizeSalesEvent(
    event: ConnectorEvent,
    accountMap: Map<string, { id: string; code: string }>,
  ): NormalizedEntry[] {
    const data = event.data as {
      salesId: string;
      grossSalesCents: number;
      gstCollectedCents: number;
      netSalesCents: number;
    };

    const entries: NormalizedEntry[] = [];
    const effectiveDate = new Date(event.effectiveDate);

    // Revenue
    const revenueAccount = accountMap.get('REVENUE-001');
    if (revenueAccount) {
      entries.push({
        accountId: revenueAccount.id,
        entryType: 'FUNDING_ALLOCATED',
        amountCents: data.netSalesCents, // Credit (revenue)
        description: `Sales revenue - ${data.salesId}`,
        idempotencyKey: `${event.id}_revenue`,
        effectiveDate,
        metadata: { salesId: data.salesId, connectorEventId: event.id },
      });
    }

    // GST collected (liability)
    const gstAccount = accountMap.get('TAX-GST-001');
    if (gstAccount) {
      entries.push({
        accountId: gstAccount.id,
        entryType: 'GST_COLLECTED',
        amountCents: data.gstCollectedCents, // Credit (liability)
        description: `GST collected - ${data.salesId}`,
        idempotencyKey: `${event.id}_gst`,
        effectiveDate,
        metadata: { salesId: data.salesId, connectorEventId: event.id },
      });
    }

    return entries;
  }

  /**
   * Normalize bank event to ledger entries
   */
  private normalizeBankEvent(
    event: ConnectorEvent,
    accountMap: Map<string, { id: string; code: string }>,
  ): NormalizedEntry[] {
    const data = event.data as {
      transactionId: string;
      amountCents: number;
      type: 'CREDIT' | 'DEBIT';
      description: string;
    };

    const entries: NormalizedEntry[] = [];
    const effectiveDate = new Date(event.effectiveDate);

    const operatingAccount = accountMap.get('OPERATING-001');
    if (operatingAccount) {
      entries.push({
        accountId: operatingAccount.id,
        entryType: 'FUNDING_ALLOCATED',
        amountCents: data.type === 'CREDIT' ? data.amountCents : -data.amountCents,
        description: data.description,
        idempotencyKey: `${event.id}_bank`,
        effectiveDate,
        metadata: { transactionId: data.transactionId, connectorEventId: event.id },
      });
    }

    return entries;
  }
}
