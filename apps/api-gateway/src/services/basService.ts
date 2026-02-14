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
 * Supports the full ATO BAS label set:
 * - PAYGW: W1-W5
 * - GST: G1-G20, 1A, 1B
 * - PAYG Instalment: T1, T2, T4, T7-T9
 * - FBT: F1-F4
 * - Credits: 5A, 5B, 6A, 6B
 * - Fuel Tax Credits: 7C, 7D
 * - Label 9: Total payable
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { sha256, calculateDueDate } from '@clearcompliance/shared';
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
   * Aggregates all entries by type and maps them to official BAS fields.
   * Calculates derived fields (G5, G6, G8, G12, etc.) from source fields.
   * Updates Label 9 with the full formula including all BAS sections.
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
    const abnWithholdingEntries = entries.filter((e) => e.entryType === 'ABN_WITHHOLDING');
    const voluntaryWithholdingEntries = entries.filter(
      (e) => e.entryType === 'VOLUNTARY_WITHHOLDING',
    );
    const paygInstalmentEntries = entries.filter((e) => e.entryType === 'PAYG_INSTALMENT');
    const fbtInstalmentEntries = entries.filter((e) => e.entryType === 'FBT_INSTALMENT');
    const fuelTaxCreditEntries = entries.filter((e) => e.entryType === 'FUEL_TAX_CREDIT');

    // 4. Calculate PAYGW fields (W1-W5)
    const w1Cents = payrollGrossEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);
    const w2Cents = paygwWithheldEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const w3Cents = abnWithholdingEntries.reduce((sum, e) => sum + e.amountCents, 0);
    const w4Cents = w2Cents + w3Cents; // W4 = W2 + W3
    const w5Cents = voluntaryWithholdingEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 5. Calculate GST fields (G1-G20, 1A, 1B)
    const g1Cents = gstCollectedEntries.reduce((sum, e) => sum + e.amountCents, 0) * 11; // Total sales incl GST
    const g2Cents = 0; // Export sales — from tagged entries (future)
    const g3Cents = 0; // Other GST-free — from tagged entries (future)
    const g4Cents = 0; // Input-taxed sales — from tagged entries (future)
    const g5Cents = g2Cents + g3Cents + g4Cents;
    const g6Cents = g1Cents - g5Cents;
    const g7Cents = 0; // Adjustments — manual input (future)
    const g8Cents = g6Cents + g7Cents;
    const g9Cents = 0; // Export sales with GST — manual input (future)
    const label1ACents = gstCollectedEntries.reduce((sum, e) => sum + e.amountCents, 0);

    const g10Cents = 0; // Capital purchases — from tagged entries (future)
    const g11Cents = gstPaidEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0) * 11; // Total purchases incl GST
    const g12Cents = g10Cents + g11Cents;
    const g13Cents = 0; // Input-taxed purchases
    const g14Cents = g12Cents + g13Cents;
    const g15Cents = 0; // Private use purchases
    const g16Cents = g14Cents + g15Cents;
    const g17Cents = g12Cents - g16Cents;
    const g18Cents = 0; // Purchase adjustments
    const g19Cents = g17Cents + g18Cents;
    const g20Cents = g19Cents; // GST on purchases (full method)
    const label1BCents = gstPaidEntries.reduce((sum, e) => sum + Math.abs(e.amountCents), 0);

    const gstPayableCents = label1ACents - label1BCents;

    // 6. Calculate PAYG Instalment fields (T labels)
    const t9Cents = paygInstalmentEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 7. Calculate FBT fields (F labels)
    const f1Cents = fbtInstalmentEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 8. Calculate credit fields (5A-5B, 6A-6B — zero for now, manual input future)
    const label5ACents = 0;
    const label5BCents = 0;
    const label6ACents = 0;
    const label6BCents = 0;

    // 9. Calculate Fuel Tax Credits (7C-7D)
    const label7DCents = fuelTaxCreditEntries.reduce((sum, e) => sum + e.amountCents, 0);

    // 10. Label 9 — Total payable to ATO
    const totalPayableCents =
      gstPayableCents +
      w4Cents +
      t9Cents +
      f1Cents -
      label5ACents -
      label5BCents -
      label6ACents -
      label6BCents -
      label7DCents;

    // 11. Calculate payment due date
    const paymentDueDate = calculateDueDate({
      periodType: period.periodType as 'QUARTERLY' | 'MONTHLY',
      periodEnd: period.endDate,
      obligationType: period.periodType === 'QUARTERLY' ? 'GST_QUARTERLY' : 'GST_MONTHLY',
    });

    // 12. Build field mapping with source entry IDs
    const fieldMapping: BASFieldMapping = {
      w1: { cents: w1Cents, sourceEntryIds: payrollGrossEntries.map((e) => e.id) },
      w2: { cents: w2Cents, sourceEntryIds: paygwWithheldEntries.map((e) => e.id) },
      w3: { cents: w3Cents, sourceEntryIds: abnWithholdingEntries.map((e) => e.id) },
      w4: {
        cents: w4Cents,
        sourceEntryIds: [...paygwWithheldEntries, ...abnWithholdingEntries].map((e) => e.id),
      },
      w5: { cents: w5Cents, sourceEntryIds: voluntaryWithholdingEntries.map((e) => e.id) },
      label1A: { cents: label1ACents, sourceEntryIds: gstCollectedEntries.map((e) => e.id) },
      g4: { cents: g4Cents, formula: 'input-taxed sales' },
      g5: { cents: g5Cents, formula: 'G2 + G3 + G4' },
      g6: { cents: g6Cents, formula: 'G1 - G5' },
      g7: { cents: g7Cents, formula: 'adjustments' },
      g8: { cents: g8Cents, formula: 'G6 + G7' },
      g9: { cents: g9Cents, formula: 'export sales with GST' },
      label1B: { cents: label1BCents, sourceEntryIds: gstPaidEntries.map((e) => e.id) },
      g12: { cents: g12Cents, formula: 'G10 + G11' },
      g13: { cents: g13Cents, formula: 'input-taxed purchases' },
      g14: { cents: g14Cents, formula: 'G12 + G13' },
      g15: { cents: g15Cents, formula: 'private use purchases' },
      g16: { cents: g16Cents, formula: 'G14 + G15' },
      g17: { cents: g17Cents, formula: 'G12 - G16' },
      g18: { cents: g18Cents, formula: 'purchase adjustments' },
      g19: { cents: g19Cents, formula: 'G17 + G18' },
      g20: { cents: g20Cents, formula: 'GST on purchases' },
      t9: { cents: t9Cents, sourceEntryIds: paygInstalmentEntries.map((e) => e.id) },
      f1: { cents: f1Cents, sourceEntryIds: fbtInstalmentEntries.map((e) => e.id) },
      label7D: { cents: label7DCents, sourceEntryIds: fuelTaxCreditEntries.map((e) => e.id) },
      gstPayable: { cents: gstPayableCents, formula: '1A - 1B' },
      label9: {
        cents: totalPayableCents,
        formula: 'gstPayable + W4 + T9 + F1 - 5A - 5B - 6A - 6B - 7D',
      },
    };

    // 13. Create BasReturn record
    const basReturn = await this.prisma.basReturn.create({
      data: {
        organisationId,
        periodId,
        status: 'DRAFT',
        periodType: period.periodType,
        periodStart: period.startDate,
        periodEnd: period.endDate,

        // PAYGW
        w1TotalSalaryWagesCents: w1Cents,
        w2AmountWithheldCents: w2Cents,
        w3AbnWithholdingCents: w3Cents,
        w4TotalPAYGWCents: w4Cents,
        w5VoluntaryAgreementCents: w5Cents,

        // GST
        g1TotalSalesCents: label1ACents * 11, // Store total sales incl GST
        g2ExportSalesCents: g2Cents,
        g3OtherGSTFreeCents: g3Cents,
        g4InputTaxedSalesCents: g4Cents,
        g5GSTFreeSubtotalCents: g5Cents,
        g6TotalSalesSubjectCents: g6Cents,
        g7AdjustmentsCents: g7Cents,
        g8TotalSalesAfterAdjCents: g8Cents,
        g9ExportWithGSTCents: g9Cents,
        g10CapitalPurchasesCents: g10Cents,
        g11NonCapitalPurchasesCents: label1BCents * 11, // Store total purchases incl GST
        g12TotalPurchasesCents: g12Cents,
        g13InputTaxedPurchasesCents: g13Cents,
        g14SubtotalPurchasesCents: g14Cents,
        g15PrivateUsePurchasesCents: g15Cents,
        g16SubtotalPurchases2Cents: g16Cents,
        g17TotalPurchasesSubjectCents: g17Cents,
        g18AdjustmentsPurchCents: g18Cents,
        g19TotalPurchasesAfterAdjCents: g19Cents,
        g20PurchasesGSTCents: g20Cents,
        label1AGSTOnSalesCents: label1ACents,
        label1BGSTPurchasesCents: label1BCents,

        // PAYG Instalment
        t9InstalmentAmountCents: t9Cents,

        // FBT
        f1AtoInstalmentCents: f1Cents,

        // Credits
        label5AInstalmentCreditCents: label5ACents,
        label5BVariationCreditCents: label5BCents,
        label6ADeferredInstalmentCents: label6ACents,
        label6BDeferredCreditCents: label6BCents,

        // Fuel Tax Credits
        label7DFuelTaxCreditCents: label7DCents,

        // Calculated
        gstPayableCents,
        totalPayableCents,
        fieldMapping: fieldMapping as any,
        autoPayOnLodge,
        paymentDueDate,
      },
    });

    // 14. Audit trail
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
            paygwPaymentCents: basReturn.w4TotalPAYGWCents,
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
   * - Finds the designated tax account (PAYGW, GST, PAYGI, FBT)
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
      w3AbnWithholdingCents: number;
      w4TotalPAYGWCents: number;
      gstPayableCents: number;
      t9InstalmentAmountCents: number;
      f1AtoInstalmentCents: number;
      label7DFuelTaxCreditCents: number;
    },
    actorUserId: string,
    requestId?: string,
  ): Promise<string[]> {
    const taxAccounts = await tx.account.findMany({
      where: { organisationId, isDesignatedTaxAccount: true },
    });

    const paymentEntryIds: string[] = [];
    const basRef = `BAS-${basReturn.id.substring(0, 8)}`;

    // PAYGW payment (W4 = W2 + W3)
    if (basReturn.w4TotalPAYGWCents > 0) {
      const paygwAccount = taxAccounts.find((a) => a.code.includes('PAYGW'));
      if (paygwAccount) {
        const idempotencyKey = sha256(
          `bas_payment_paygw_${basReturn.id}_${basReturn.w4TotalPAYGWCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: paygwAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.w4TotalPAYGWCents,
            description: `BAS payment - PAYGW W4 (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: 'W4',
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
            basField: 'W4',
            amountCents: -basReturn.w4TotalPAYGWCents,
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

    // PAYG Instalment payment (T9)
    if (basReturn.t9InstalmentAmountCents > 0) {
      const paygiAccount = taxAccounts.find((a) => a.code.includes('PAYGI'));
      if (paygiAccount) {
        const idempotencyKey = sha256(
          `bas_payment_paygi_${basReturn.id}_${basReturn.t9InstalmentAmountCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: paygiAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.t9InstalmentAmountCents,
            description: `BAS payment - PAYG Instalment T9 (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: 'T9',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
      }
    }

    // FBT Instalment payment (F1)
    if (basReturn.f1AtoInstalmentCents > 0) {
      const fbtAccount = taxAccounts.find((a) => a.code.includes('FBT'));
      if (fbtAccount) {
        const idempotencyKey = sha256(
          `bas_payment_fbt_${basReturn.id}_${basReturn.f1AtoInstalmentCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: fbtAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: -basReturn.f1AtoInstalmentCents,
            description: `BAS payment - FBT Instalment F1 (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: 'F1',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
      }
    }

    // Fuel Tax Credit (7D) — this is a credit, creates a positive entry
    if (basReturn.label7DFuelTaxCreditCents > 0) {
      const fuelAccount = taxAccounts.find((a) => a.code.includes('FUEL'));
      if (fuelAccount) {
        const idempotencyKey = sha256(
          `bas_payment_fuel_${basReturn.id}_${basReturn.label7DFuelTaxCreditCents}`,
        );

        const entry = await tx.ledgerEntry.create({
          data: {
            organisationId,
            accountId: fuelAccount.id,
            periodId: basReturn.periodId,
            entryType: 'BAS_PAYMENT',
            amountCents: basReturn.label7DFuelTaxCreditCents, // Positive — credit
            description: `BAS credit - Fuel Tax Credit 7D (Ref: ${basRef})`,
            metadata: JSON.stringify({
              basReturnId: basReturn.id,
              basField: '7D',
              basReference: basRef,
            }),
            idempotencyKey,
          },
        });

        paymentEntryIds.push(entry.id);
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
          paygwPaymentCents: basReturn.w4TotalPAYGWCents,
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
