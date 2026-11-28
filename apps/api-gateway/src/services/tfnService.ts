// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * TFN (Tax File Number) Security Service
 *
 * Handles encryption, decryption, and masking of Tax File Numbers
 * per Taxation Administration Act 1953, Schedule 1 (TFN Rule).
 *
 * Requirements:
 *   - TFNs encrypted at rest using AES-256-GCM
 *   - TFN access logged in audit trail
 *   - Masked display: "***XXX XXX" (show last 6 digits)
 *   - Full TFN only available to authorised users with audit logging
 *
 * PLAINTEXT TFN — REMOVED (gap 4, 29 Nov 2026):
 * The `employees.tfn` plaintext column was dropped by migration
 * 20261129000001_drop_plaintext_tfn (promoted from
 * _migrations_hold/20260607000000_deprecate_plaintext_tfn). There is no
 * plaintext read-fallback in this service any more: if an employee has
 * no `tfnEncrypted` value, `retrieveEmployeeTFN` returns null. The
 * one-time encrypt-then-drop tool `migrateOrgTFNs` was removed with the
 * column — it had no input left. Any residual plaintext TFN had to be
 * encrypted on the previous release (POST /stp/tfn-migrate) BEFORE this
 * release was deployed; the migration guard aborts if any un-encrypted
 * plaintext TFN remains, so the drop cannot silently destroy data.
 *
 * RLS (gap 4): TFN reads and writes run inside `withTenantTransaction`,
 * which sets Postgres `app.current_org` (SET LOCAL) for the transaction,
 * so the database itself — not just the Prisma middleware — blocks a
 * cross-tenant TFN read or write on the `employees` table.
 */

import type { PrismaClient } from '@prisma/client';
import { encryptSecret, decryptSecret, validateEncryptionKey } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';
import { withTenantTransaction } from '../utils/rlsTransaction.js';

export class TfnService {
  private readonly encryptionKey: string | null;

  constructor(private readonly prisma: PrismaClient) {
    const key = process.env.TFN_ENCRYPTION_KEY ?? process.env.CONNECTOR_SECRET_KEY;
    this.encryptionKey = key && validateEncryptionKey(key) ? key : null;
  }

  /**
   * Check if TFN encryption is available (key configured).
   */
  isEncryptionAvailable(): boolean {
    return this.encryptionKey !== null;
  }

  /**
   * Validate TFN format. Australian TFNs are 8 or 9 digits with a check digit algorithm.
   */
  isValidTFN(tfn: string): boolean {
    const digits = tfn.replace(/\s/g, '');
    if (!/^\d{8,9}$/.test(digits)) return false;

    // TFN check digit algorithm (weights: 1, 4, 3, 7, 5, 8, 6, 9, 10)
    const weights = [1, 4, 3, 7, 5, 8, 6, 9, 10];
    const nums = digits.split('').map(Number);

    // 8-digit TFNs are legacy; allow but don't validate check digit
    if (nums.length === 8) return true;

    const sum = nums.reduce((acc, d, i) => acc + d * weights[i]!, 0);
    return sum % 11 === 0;
  }

  /**
   * Mask a TFN for display. Shows last 6 digits: "***XXX XXX"
   */
  maskTFN(tfn: string): string {
    const digits = tfn.replace(/\s/g, '');
    if (digits.length < 6) return '***' + digits;
    const last6 = digits.slice(-6);
    return `***${last6.slice(0, 3)} ${last6.slice(3)}`;
  }

  /**
   * Encrypt a TFN for storage. Returns base64-encoded ciphertext.
   */
  encryptTFN(tfn: string): string {
    if (!this.encryptionKey) {
      throw new Error('TFN encryption key not configured');
    }
    const clean = tfn.replace(/\s/g, '');
    return encryptSecret(clean, this.encryptionKey);
  }

  /**
   * Decrypt a TFN from storage. Returns plain digits.
   */
  decryptTFN(encryptedTfn: string): string {
    if (!this.encryptionKey) {
      throw new Error('TFN encryption key not configured');
    }
    return decryptSecret(encryptedTfn, this.encryptionKey);
  }

  /**
   * Store an employee's TFN with encryption.
   * Stores encrypted value + masked display. No plaintext is written:
   * the `employees.tfn` column no longer exists.
   * The write runs inside an RLS-scoped transaction (app.current_org set)
   * so the database blocks a cross-tenant write even if the Prisma
   * tenant middleware were bypassed.
   */
  async storeEmployeeTFN(
    employeeId: string,
    tfn: string,
    actorUserId: string,
    organisationId: string,
  ): Promise<{ masked: string }> {
    if (!this.isValidTFN(tfn)) {
      throw new Error('Invalid TFN format');
    }

    const encrypted = this.encryptTFN(tfn);
    const masked = this.maskTFN(tfn);

    await withTenantTransaction(this.prisma, organisationId, async (tx) => {
      await tx.employee.update({
        where: { id: employeeId },
        data: {
          tfnEncrypted: encrypted,
          tfnMasked: masked,
        },
      });
    });

    // Audit TFN storage
    const auditService = new AuditLogService(this.prisma);
    await auditService.emitAuditEvent({
      organisationId,
      entityType: 'Employee',
      entityId: employeeId,
      action: 'UPDATE',
      actorUserId,
      metadata: { field: 'tfn', operation: 'ENCRYPT_STORE' },
    });

    return { masked };
  }

  /**
   * Retrieve an employee's decrypted TFN (audit-logged access).
   * Returns null when the employee has no encrypted TFN stored. There is
   * deliberately no plaintext fallback: the plaintext column is dropped.
   * The read runs inside an RLS-scoped transaction (app.current_org set)
   * so the database blocks a cross-tenant read even if the Prisma tenant
   * middleware were bypassed.
   */
  async retrieveEmployeeTFN(
    employeeId: string,
    actorUserId: string,
    organisationId: string,
    reason: string,
  ): Promise<string | null> {
    const employee = await withTenantTransaction(this.prisma, organisationId, async (tx) => {
      return tx.employee.findFirst({
        where: { id: employeeId, organisationId },
        select: { tfnEncrypted: true },
      });
    });

    if (!employee) throw new Error('Employee not found');

    // Audit TFN access
    const auditService = new AuditLogService(this.prisma);
    await auditService.emitAuditEvent({
      organisationId,
      entityType: 'Employee',
      entityId: employeeId,
      action: 'ACCESS',
      actorUserId,
      metadata: { field: 'tfn', operation: 'DECRYPT_READ', reason },
    });

    if (employee.tfnEncrypted) {
      return this.decryptTFN(employee.tfnEncrypted);
    }

    return null;
  }
}
