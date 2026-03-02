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
 */

import type { PrismaClient } from '@prisma/client';
import { encryptSecret, decryptSecret, validateEncryptionKey } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';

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
   * Stores encrypted value + masked display + clears plain text.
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

    await this.prisma.employee.update({
      where: { id: employeeId },
      data: {
        tfn: null, // Clear plain text
        tfnEncrypted: encrypted,
        tfnMasked: masked,
      },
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
   */
  async retrieveEmployeeTFN(
    employeeId: string,
    actorUserId: string,
    organisationId: string,
    reason: string,
  ): Promise<string | null> {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, organisationId },
      select: { tfnEncrypted: true, tfn: true },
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

    // Fall back to plain text (pre-migration)
    return employee.tfn ?? null;
  }

  /**
   * Migrate all plain-text TFNs to encrypted storage for an organisation.
   * Returns count of TFNs migrated.
   */
  async migrateOrgTFNs(organisationId: string, actorUserId: string): Promise<number> {
    if (!this.encryptionKey) {
      throw new Error('TFN encryption key not configured');
    }

    const employees = await this.prisma.employee.findMany({
      where: {
        organisationId,
        tfn: { not: null },
        tfnEncrypted: null,
      },
      select: { id: true, tfn: true },
    });

    let count = 0;
    for (const emp of employees) {
      if (!emp.tfn) continue;
      const encrypted = this.encryptTFN(emp.tfn);
      const masked = this.maskTFN(emp.tfn);

      await this.prisma.employee.update({
        where: { id: emp.id },
        data: {
          tfn: null,
          tfnEncrypted: encrypted,
          tfnMasked: masked,
        },
      });
      count++;
    }

    // Audit migration
    const auditService = new AuditLogService(this.prisma);
    await auditService.emitAuditEvent({
      organisationId,
      entityType: 'Organisation',
      entityId: organisationId,
      action: 'UPDATE',
      actorUserId,
      metadata: { operation: 'TFN_MIGRATION', migratedCount: count },
    });

    return count;
  }
}
