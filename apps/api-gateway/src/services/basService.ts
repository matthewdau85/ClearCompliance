/**
 * BAS Service
 *
 * Prepares, lodges, and auto-pays BAS returns.
 *
 * The BAS engine:
 * 1. Aggregates ledger entries from a LOCKED period into BAS fields
 * 2. Builds a field mapping linking each BAS field to source entry IDs
 * 3. On lodgment, optionally creates BAS_PAYMENT entries on designated tax accounts
 * 4. Maintains full audit trail throughout
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { sha256 } from '@clearcompliance/shared';
import { AuditLogService } from './auditLogService.js';
import type { BASFieldMapping } from '@clearcompliance/shared';

export class BasService {
  private auditService: AuditLogService;

  constructor(private prisma: PrismaClient) {
    this.auditService = new AuditLogService(prisma);
  }

  /**
   * Prepare a BAS return from a LOCKED period's ledger entries.
   *
   * Aggregates all entries by type and maps them to official BAS fields:
   * - W1: Total salary & wages (from PAYROLL_GROSS)
   * - W2: Amount withheld (from PAYGW_WITHHELD)
   * - W4: Total PAYGW (= W2)
   * - 1A: GST on sales (from GST_COLLECTED)
   * - 1B: GST on purchases (from GST_PAID)
   * - GST payable = 1A - 1B
   * - Label 9 = GST payable + W4 (total payable to ATO)
   */
  async prepareBas(
    organisationId: string,
    periodId: string,
    actorUserId: string,
    autoPayOnLodge: boolean = true,
    requestId?: string,
  ) {
    // 1. Verify period exists and is LOCKED
    const period = await this.prisma.period.findFirst({
      where: { id: periodId, organisationId },
    });

    if (!period) {
      throw new Error('Period not found');
    }

    if (period.status !== 'LOCKED') {
      throw new Error('BAS can only be prepared from a LOCKED period');
    }

    // 2. Fetch all ledger entries for this period
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { organisationId, periodId },
      orderBy: [{ postedAt: 'asc' }, { id: 'asc' }],
    });

    // 3. Aggregate by entry type
    const payrollGrossEntries = entries.filter((e) => e.entryType === 'PAYROLL_GROSS');
    const paygwWithheldEntries = entries.filter((e) => e.entryType === 'PAYGW_WITHHELD');
    const gstCollectedEntries = entries.filter((e) => e.entryType === 'GST_COLLECTED');
    const gstPaidEntries = entries.filter((e) => e.entryType === 'GST_PAID');

    // 4. Calculate BAS field values
    const w1Cents = payrollGrossEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);
    const w2Cents = paygwWithheldEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const w4Cents = w2Cents; // W4 = total PAYGW = W2
    const label1ACents = gstCollectedEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const label1BCents = gstPaidEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);
    const gstPayableCents = label1ACents - label1BCents;
    const totalPayableCents = gstPayableCents + w4Cents;

    // 5. Build field mapping with source entry IDs
    const fieldMapping: BASFieldMapping = {
      w1: {
        cents: w1Cents,
        sourceEntryIds: payrollGrossEntries.map((e) => e.id),
      },
      w2: {
        cents: w2Cents,
        sourceEntryIds: paygwWithheldEntries.map((e) => e.id),
      },
      w4: {
        cents: w4Cents,
        sourceEntryIds: paygwWithheldEntries.map((e) => e.id),
      },
      label1A: {
        cents: label1ACents,
        sourceEntryIds: gstCollectedEntries.map((e) => e.id),
      },
      label1B: {
        cents: label1BCents,
        sourceEntryIds: gstPaidEntries.map((e) => e.id),
      },
      gstPayable: {
        cents: gstPayableCents,
        formula: 'label1A - label1B',
      },
      label9: {
        cents: totalPayableCents,
        formula: 'gstPayable + w4',
      },
    };

    // 6. Create BasReturn record
    const basReturn = await this.prisma.basReturn.create({
      data: {
        organisationId,
        periodId,
        status: 'DRAFT',
        periodType: period.periodType,
        periodStart: period.startDate,
        periodEnd: period.endDate,
        w1TotalSalaryWagesCents: w1Cents,
        w2AmountWithheldCents: w2Cents,
        w4TotalPAYGWCents: w4Cents,
        label1AGSTOnSalesCents: label1ACents,
        label1BGSTPurchasesCents: label1BCents,
        gstPayableCents,
        totalPayableCents,
        fieldMapping: fieldMapping as any,
        autoPayOnLodge,
      },
    });

    // 7. Audit trail
    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'BasReturn',
      entityId: basReturn.id,
      action: 'CREATE',
      actorUserId,
      requestId,
      metadata: {
        periodId,
        status: 'DRAFT',
        totalPayableCents,
        autoPayOnLodge,
      },
    });

    return basReturn;
  }

  /**
   * Lodge a BAS return and optionally auto-pay.
   *
   * When autoPayOnLodge is true (or was set at prepare time):
   * 1. Creates BAS_PAYMENT entries on designated PAYGW and GST tax accounts
   * 2. Each payment entry has a negative amount (withdrawal from tax account)
   * 3. Links payment entry IDs to the BasReturn for traceability
   * 4. Updates status to PAID
   *
   * When autoPayOnLodge is false:
   * 1. Updates status to LODGED only
   * 2. Payment can be triggered later
   */
  async lodgeAndPay(
    organisationId: string,
    basReturnId: string,
    actorUserId: string,
    autoPayOverride?: boolean,
    requestId?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Fetch the BAS return
      const basReturn = await tx.basReturn.findFirst({
        where: { id: basReturnId, organisationId },
      });

      if (!basReturn) {
        throw new Error('BAS return not found');
      }

      if (basReturn.status !== 'DRAFT') {
        throw new Error('Only DRAFT BAS returns can be lodged');
      }

      const shouldAutoPay = autoPayOverride ?? basReturn.autoPayOnLodge;

      // 2. Update to LODGED
      const lodgedAt = new Date();
      await tx.basReturn.update({
        where: { id: basReturnId },
        data: {
          status: 'LODGED',
          lodgedAt,
          lodgedByUserId: actorUserId,
        },
      });

      // 3. Audit the lodgment
      const auditService = new AuditLogService(tx as unknown as PrismaClient);
      await auditService.emitAuditEvent({
        organisationId,
        entityType: 'BasReturn',
        entityId: basReturnId,
        action: 'UPDATE',
        actorUserId,
        requestId,
        changes: { status: { old: 'DRAFT', new: 'LODGED' } },
        metadata: {
          totalPayableCents: basReturn.totalPayableCents,
          autoPayOnLodge: shouldAutoPay,
        },
      });

      // 4. Auto-pay if selected
      if (shouldAutoPay) {
        const paymentEntryIds = await this.createPaymentEntries(
          tx as unknown as PrismaClient,
          organisationId,
          basReturn,
          actorUserId,
          requestId,
        );

        // 5. Update to PAID with payment entry IDs
        const updated = await tx.basReturn.update({
          where: { id: basReturnId },
          data: {
            status: 'PAID',
            paidAt: new Date(),
            paymentEntryIds: paymentEntryIds,
          },
        });

        // 6. Audit the payment
        await auditService.emitAuditEvent({
          organisationId,
          entityType: 'BasReturn',
          entityId: basReturnId,
          action: 'UPDATE',
          actorUserId,
          requestId,
          changes: { status: { old: 'LODGED', new: 'PAID' } },
          metadata: {
            paymentEntryIds,
            paygwPaymentCents: basReturn.w2AmountWithheldCents,
            gstPaymentCents: basReturn.gstPayableCents,
          },
        });

        return updated;
      }

      // Return lodged-only result
      return tx.basReturn.findFirst({
        where: { id: basReturnId, organisationId },
      });
    });
  }

  /**
   * Create BAS_PAYMENT ledger entries on designated tax accounts.
   *
   * For each tax type with a non-zero amount:
   * - Finds the designated tax account (PAYGW or GST)
   * - Creates a negative BAS_PAYMENT entry (withdrawal)
   * - Returns the IDs of created entries
   */
  private async createPaymentEntries(
    tx: PrismaClient,
    organisationId: string,
    basReturn: {
      id: string;
      periodId: string;
      w2AmountWithheldCents: number;
      gstPayableCents: number;
    },
    actorUserId: string,
    requestId?: string,
  ): Promise<string[]> {
    const taxAccounts = await tx.account.findMany({
      where: { organisationId, isDesignatedTaxAccount: true },
    });

    const paymentEntryIds: string[] = [];
    const basRef = `BAS-${basReturn.id.substring(0, 8)}`;

    // PAYGW payment
    if (basReturn.w2AmountWithheldCents > 0) {
      const paygwAccount = taxAccounts.find((a) => a.code.includes('PAYGW'));
      if (paygwAccount) {
        const idempotencyKey = sha256(
          `bas_payment_paygw_${basReturn.id}_${basReturn.w2AmountWithheldCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: paygwAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.w2AmountWithheldCents,
            description: `BAS payment - PAYGW W2 (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: 'W2',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);

        const auditService = new AuditLogService(tx);
        await auditService.emitAuditEvent({
          organisationId,
          entityType: 'LedgerEntry',
          entityId: entry.id,
          action: 'CREATE',
          actorUserId,
          requestId,
          metadata: {
            entryType: 'BAS_PAYMENT',
            basReturnId: basReturn.id,
            basField: 'W2',
            amountCents: -basReturn.w2AmountWithheldCents,
            accountCode: paygwAccount.code,
          },
        });
      }
    }

    // GST payment
    if (basReturn.gstPayableCents > 0) {
      const gstAccount = taxAccounts.find((a) => a.code.includes('GST'));
      if (gstAccount) {
        const idempotencyKey = sha256(
          `bas_payment_gst_${basReturn.id}_${basReturn.gstPayableCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: gstAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.gstPayableCents,
            description: `BAS payment - GST 1A-1B (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '1A-1B',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);

        const auditService = new AuditLogService(tx);
        await auditService.emitAuditEvent({
          organisationId,
          entityType: 'LedgerEntry',
          entityId: entry.id,
          action: 'CREATE',
          actorUserId,
          requestId,
          metadata: {
            entryType: 'BAS_PAYMENT',
            basReturnId: basReturn.id,
            basField: '1A-1B',
            amountCents: -basReturn.gstPayableCents,
            accountCode: gstAccount.code,
          },
        });
      }
    }

    return paymentEntryIds;
  }

  /**
   * Get a single BAS return by ID
   */
  async getBasReturn(organisationId: string, basReturnId: string) {
    const basReturn = await this.prisma.basReturn.findFirst({
      where: { id: basReturnId, organisationId },
    });

    if (!basReturn) {
      throw new Error('BAS return not found');
    }

    return basReturn;
  }

  /**
   * Confirm ATO lodgment by recording the ATO reference number.
   * Called after the user has manually lodged the BAS via the ATO
   * Business Portal and received a reference number.
   */
  async confirmAtoLodgment(
    organisationId: string,
    basReturnId: string,
    atoReferenceNumber: string,
    actorUserId: string,
    requestId?: string,
  ) {
    const basReturn = await this.prisma.basReturn.findFirst({
      where: { id: basReturnId, organisationId },
    });

    if (!basReturn) {
      throw new Error('BAS return not found');
    }

    if (basReturn.status !== 'LODGED' && basReturn.status !== 'PAID') {
      throw new Error('Only LODGED or PAID BAS returns can have ATO lodgment confirmed');
    }

    if (basReturn.atoReferenceNumber) {
      throw new Error('ATO reference number has already been recorded');
    }

    // If status is LODGED (not yet paid), create payment entries and update to PAID
    if (basReturn.status === 'LODGED') {
      const paymentEntryIds = await this.createPaymentEntries(
        this.prisma,
        organisationId,
        basReturn,
        actorUserId,
        requestId,
      );

      const updated = await this.prisma.basReturn.update({
        where: { id: basReturnId },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          paymentEntryIds,
          atoReferenceNumber,
        },
      });

      // Audit payment creation
      await this.auditService.emitAuditEvent({
        organisationId,
        entityType: 'BasReturn',
        entityId: basReturnId,
        action: 'UPDATE',
        actorUserId,
        requestId,
        changes: {
          status: { old: 'LODGED', new: 'PAID' },
          atoReferenceNumber: { old: null, new: atoReferenceNumber },
        },
        metadata: {
          action: 'CONFIRM_ATO_LODGMENT_WITH_PAYMENT',
          paymentEntryIds,
          paygwPaymentCents: basReturn.w2AmountWithheldCents,
          gstPaymentCents: basReturn.gstPayableCents,
        },
      });

      return updated;
    }

    // If already PAID, just record the ATO reference number
    const updated = await this.prisma.basReturn.update({
      where: { id: basReturnId },
      data: { atoReferenceNumber },
    });

    await this.auditService.emitAuditEvent({
      organisationId,
      entityType: 'BasReturn',
      entityId: basReturnId,
      action: 'UPDATE',
      actorUserId,
      requestId,
      changes: { atoReferenceNumber: { old: null, new: atoReferenceNumber } },
      metadata: { action: 'CONFIRM_ATO_LODGMENT' },
    });

    return updated;
  }

  /**
   * List BAS returns, optionally filtered by period
   */
  async listBasReturns(organisationId: string, periodId?: string) {
    const where: { organisationId: string; periodId?: string } = { organisationId };
    if (periodId) {
      where.periodId = periodId;
    }

    return this.prisma.basReturn.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }
}
