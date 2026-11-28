// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Leakage alerts — a finding becomes an alert an operator must answer.
 *
 * WHY THIS EXISTS
 * ---------------
 * A leakage finding sitting in a report nobody reads is not a
 * control. Every finding from leakageDetection.ts must raise an
 * alert, exactly once, at CRITICAL severity for anything that means
 * money cannot be proved, and HIGH for an unrecorded bank movement.
 * Deduplication is by finding identity (code + ledger entry +
 * transaction): re-running the detector over the same data must not
 * raise the same alert twice, and must not silently drop a new one.
 */
import type { LeakageFinding } from './leakageDetection.js';

export interface LeakageAlert {
  id: string;
  severity: 'CRITICAL' | 'HIGH';
  title: string;
  message: string;
  findingCode: LeakageFinding['code'];
  ledgerEntryId: string | null;
  transactionId: string | null;
  linkedBankAccountId: string | null;
  organisationId: string | null;
  createdAt: string;
}

/** Stable identity for a finding, used for deduplication. */
export function leakageFindingKey(finding: LeakageFinding): string {
  return [finding.code, finding.ledgerEntryId ?? '-', finding.transactionId ?? '-'].join('|');
}

/**
 * Raise alerts for findings, skipping any whose key is already in
 * `alreadyAlertedKeys`. Returns only the NEW alerts to raise.
 */
export function evaluateLeakageAlerts(
  findings: LeakageFinding[],
  alreadyAlertedKeys: Set<string>,
  now: Date = new Date(),
): LeakageAlert[] {
  const alerts: LeakageAlert[] = [];
  for (const finding of findings) {
    const key = leakageFindingKey(finding);
    if (alreadyAlertedKeys.has(key)) continue;
    alreadyAlertedKeys.add(key);
    alerts.push({
      id: `leak-${key}`,
      severity: finding.severity,
      title: `Trust leakage: ${finding.code}`,
      message: finding.message,
      findingCode: finding.code,
      ledgerEntryId: finding.ledgerEntryId,
      transactionId: finding.transactionId,
      linkedBankAccountId: finding.linkedBankAccountId,
      organisationId: finding.organisationId,
      createdAt: now.toISOString(),
    });
  }
  return alerts;
}
