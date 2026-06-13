// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * STP (Single Touch Payroll) Phase 2 Service
 *
 * Manages employee master data, pay events, YTD accumulation,
 * and STP submission lifecycle per ATO PAYEVNT.0004 specification.
 *
 * Event types:
 *   PAYROLL     — Regular pay run reporting
 *   UPDATE      — Correction to a prior event
 *   FINALISATION — End-of-financial-year finalisation (EOFY)
 */

import type { PrismaClient } from '@prisma/client';
import { TfnService } from './tfnService.js';

export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CASUAL' | 'LABOUR_HIRE';
export type EmploymentBasis = 'ONGOING' | 'FIXED_TERM' | 'SEASONAL';
export type ResidencyStatus = 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WORKING_HOLIDAY';
export type StpEventType = 'PAYROLL' | 'UPDATE' | 'FINALISATION';
export type StpEventStatus = 'PENDING' | 'SUBMITTED' | 'ACCEPTED' | 'REJECTED' | 'ERROR';

const VALID_EMPLOYMENT_TYPES: EmploymentType[] = [
  'FULL_TIME',
  'PART_TIME',
  'CASUAL',
  'LABOUR_HIRE',
];
const VALID_EMPLOYMENT_BASIS: EmploymentBasis[] = ['ONGOING', 'FIXED_TERM', 'SEASONAL'];
const VALID_RESIDENCY: ResidencyStatus[] = ['RESIDENT', 'FOREIGN_RESIDENT', 'WORKING_HOLIDAY'];
const VALID_EVENT_TYPES: StpEventType[] = ['PAYROLL', 'UPDATE', 'FINALISATION'];

export interface CreateEmployeeInput {
  employeeNumber: string;
  givenName: string;
  familyName: string;
  dateOfBirth?: string;
  tfn?: string;
  email?: string;
  phone?: string;
  employmentType?: EmploymentType;
  employmentBasis?: EmploymentBasis;
  startDate: string;
  residencyStatus?: ResidencyStatus;
  taxFreeThreshold?: boolean;
  helpDebt?: boolean;
  sfssDebt?: boolean;
  superFundName?: string;
  superFundAbn?: string;
  superFundUsi?: string;
  memberNumber?: string;
}

export interface CreatePayEventInput {
  employeeId: string;
  eventType?: StpEventType;
  periodStart: string;
  periodEnd: string;
  paymentDate: string;
  grossPayCents: number;
  taxWithheldCents: number;
  superGuaranteeCents?: number;
  superSacrifice?: number;
  allowancesCents?: number;
  deductionsCents?: number;
  lumpSumACents?: number;
  lumpSumBCents?: number;
  lumpSumDCents?: number;
  lumpSumECents?: number;
  fbtReportableCents?: number;
  otherIncomeCents?: number;
}

export interface YtdSummary {
  employeeId: string;
  employeeNumber: string;
  givenName: string;
  familyName: string;
  ytdGrossPayCents: number;
  ytdTaxWithheldCents: number;
  ytdSuperGuaranteeCents: number;
  ytdSuperSacrifice: number;
  ytdAllowancesCents: number;
  ytdDeductionsCents: number;
  ytdFbtReportableCents: number;
}

export class StpService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly organisationId: string,
  ) {}

  // ─── Employee Management ───────────────────────────────────────────────

  async createEmployee(input: CreateEmployeeInput) {
    if (!input.employeeNumber?.trim()) {
      throw new Error('employeeNumber is required');
    }
    if (!input.givenName?.trim()) {
      throw new Error('givenName is required');
    }
    if (!input.familyName?.trim()) {
      throw new Error('familyName is required');
    }
    if (!input.startDate) {
      throw new Error('startDate is required');
    }
    if (input.employmentType && !VALID_EMPLOYMENT_TYPES.includes(input.employmentType)) {
      throw new Error(`Invalid employmentType: ${input.employmentType}`);
    }
    if (input.employmentBasis && !VALID_EMPLOYMENT_BASIS.includes(input.employmentBasis)) {
      throw new Error(`Invalid employmentBasis: ${input.employmentBasis}`);
    }
    if (input.residencyStatus && !VALID_RESIDENCY.includes(input.residencyStatus)) {
      throw new Error(`Invalid residencyStatus: ${input.residencyStatus}`);
    }

    // C3 FIX — never persist a plaintext TFN. Route all TFN writes through the
    // encryption service to `tfnEncrypted` + `tfnMasked`; the plaintext `tfn`
    // column is left null (and is dropped/deprecated by migration). Fail CLOSED:
    // if no encryption key is configured we refuse to store the TFN rather than
    // silently writing it in the clear.
    let tfnEncrypted: string | undefined;
    let tfnMasked: string | undefined;
    const rawTfn = input.tfn?.replace(/\s/g, '');
    if (rawTfn) {
      const tfnService = new TfnService(this.prisma);
      if (!tfnService.isEncryptionAvailable()) {
        throw new Error(
          'Cannot store employee TFN: encryption key not configured. ' +
            'Set TFN_ENCRYPTION_KEY (or CONNECTOR_SECRET_KEY) before creating employees with a TFN.',
        );
      }
      if (!tfnService.isValidTFN(rawTfn)) {
        throw new Error('Invalid TFN format');
      }
      tfnEncrypted = tfnService.encryptTFN(rawTfn);
      tfnMasked = tfnService.maskTFN(rawTfn);
    }

    return this.prisma.employee.create({
      data: {
        organisationId: this.organisationId,
        employeeNumber: input.employeeNumber.trim(),
        givenName: input.givenName.trim(),
        familyName: input.familyName.trim(),
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
        tfn: null, // plaintext TFN never written (deprecated column)
        tfnEncrypted,
        tfnMasked,
        email: input.email,
        phone: input.phone,
        employmentType: input.employmentType ?? 'FULL_TIME',
        employmentBasis: input.employmentBasis ?? 'ONGOING',
        startDate: new Date(input.startDate),
        residencyStatus: input.residencyStatus ?? 'RESIDENT',
        taxFreeThreshold: input.taxFreeThreshold ?? true,
        helpDebt: input.helpDebt ?? false,
        sfssDebt: input.sfssDebt ?? false,
        superFundName: input.superFundName,
        superFundAbn: input.superFundAbn,
        superFundUsi: input.superFundUsi,
        memberNumber: input.memberNumber,
      },
    });
  }

  async getEmployee(employeeId: string) {
    return this.prisma.employee.findFirst({
      where: { id: employeeId, organisationId: this.organisationId },
    });
  }

  async listEmployees(activeOnly = true) {
    return this.prisma.employee.findMany({
      where: {
        organisationId: this.organisationId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      orderBy: [{ familyName: 'asc' }, { givenName: 'asc' }],
    });
  }

  async terminateEmployee(employeeId: string, cessationReason: string, endDate: string) {
    const employee = await this.getEmployee(employeeId);
    if (!employee) throw new Error('Employee not found');
    if (!employee.isActive) throw new Error('Employee is already terminated');

    return this.prisma.employee.update({
      where: { id: employeeId },
      data: {
        isActive: false,
        endDate: new Date(endDate),
        cessationReason,
      },
    });
  }

  // ─── Pay Events ────────────────────────────────────────────────────────

  async createPayEvent(input: CreatePayEventInput) {
    if (input.eventType && !VALID_EVENT_TYPES.includes(input.eventType)) {
      throw new Error(`Invalid eventType: ${input.eventType}`);
    }
    if (input.grossPayCents < 0) {
      throw new Error('grossPayCents must be non-negative');
    }
    if (input.taxWithheldCents < 0) {
      throw new Error('taxWithheldCents must be non-negative');
    }

    const employee = await this.getEmployee(input.employeeId);
    if (!employee) throw new Error('Employee not found');

    const eventType = input.eventType ?? 'PAYROLL';

    // Create the STP event
    const event = await this.prisma.stpEvent.create({
      data: {
        organisationId: this.organisationId,
        employeeId: input.employeeId,
        eventType,
        periodStart: new Date(input.periodStart),
        periodEnd: new Date(input.periodEnd),
        paymentDate: new Date(input.paymentDate),
        grossPayCents: input.grossPayCents,
        taxWithheldCents: input.taxWithheldCents,
        superGuaranteeCents: input.superGuaranteeCents ?? 0,
        superSacrifice: input.superSacrifice ?? 0,
        allowancesCents: input.allowancesCents ?? 0,
        deductionsCents: input.deductionsCents ?? 0,
        lumpSumACents: input.lumpSumACents ?? 0,
        lumpSumBCents: input.lumpSumBCents ?? 0,
        lumpSumDCents: input.lumpSumDCents ?? 0,
        lumpSumECents: input.lumpSumECents ?? 0,
        fbtReportableCents: input.fbtReportableCents ?? 0,
        otherIncomeCents: input.otherIncomeCents ?? 0,
      },
    });

    // Update employee YTD totals (only for PAYROLL and UPDATE events)
    if (eventType === 'PAYROLL' || eventType === 'UPDATE') {
      const multiplier = eventType === 'UPDATE' ? 1 : 1; // UPDATE adds difference
      await this.prisma.employee.update({
        where: { id: input.employeeId },
        data: {
          ytdGrossPayCents: { increment: input.grossPayCents * multiplier },
          ytdTaxWithheldCents: { increment: input.taxWithheldCents * multiplier },
          ytdSuperGuaranteeCents: { increment: (input.superGuaranteeCents ?? 0) * multiplier },
          ytdSuperSacrifice: { increment: (input.superSacrifice ?? 0) * multiplier },
          ytdAllowancesCents: { increment: (input.allowancesCents ?? 0) * multiplier },
          ytdDeductionsCents: { increment: (input.deductionsCents ?? 0) * multiplier },
          ytdFbtReportableCents: { increment: (input.fbtReportableCents ?? 0) * multiplier },
          ytdOtherIncomeCents: { increment: (input.otherIncomeCents ?? 0) * multiplier },
        },
      });
    }

    return event;
  }

  async getPayEvents(employeeId: string, status?: StpEventStatus) {
    return this.prisma.stpEvent.findMany({
      where: {
        organisationId: this.organisationId,
        employeeId,
        ...(status ? { status } : {}),
      },
      orderBy: { paymentDate: 'desc' },
    });
  }

  async getPendingEvents() {
    return this.prisma.stpEvent.findMany({
      where: {
        organisationId: this.organisationId,
        status: 'PENDING',
      },
      orderBy: { paymentDate: 'asc' },
    });
  }

  // ─── YTD Summary ───────────────────────────────────────────────────────

  async getYtdSummary(_financialYear?: string): Promise<YtdSummary[]> {
    // Default: current FY from employee YTD fields
    const employees = await this.prisma.employee.findMany({
      where: { organisationId: this.organisationId, isActive: true },
      select: {
        id: true,
        employeeNumber: true,
        givenName: true,
        familyName: true,
        ytdGrossPayCents: true,
        ytdTaxWithheldCents: true,
        ytdSuperGuaranteeCents: true,
        ytdSuperSacrifice: true,
        ytdAllowancesCents: true,
        ytdDeductionsCents: true,
        ytdFbtReportableCents: true,
      },
      orderBy: [{ familyName: 'asc' }, { givenName: 'asc' }],
    });

    return employees.map((e) => ({
      employeeId: e.id,
      employeeNumber: e.employeeNumber,
      givenName: e.givenName,
      familyName: e.familyName,
      ytdGrossPayCents: e.ytdGrossPayCents,
      ytdTaxWithheldCents: e.ytdTaxWithheldCents,
      ytdSuperGuaranteeCents: e.ytdSuperGuaranteeCents,
      ytdSuperSacrifice: e.ytdSuperSacrifice,
      ytdAllowancesCents: e.ytdAllowancesCents,
      ytdDeductionsCents: e.ytdDeductionsCents,
      ytdFbtReportableCents: e.ytdFbtReportableCents,
    }));
  }

  // ─── EOFY Finalisation ─────────────────────────────────────────────────

  async createFinalisationEvents(financialYearEnd: string): Promise<number> {
    const employees = await this.prisma.employee.findMany({
      where: { organisationId: this.organisationId, isActive: true },
    });

    let count = 0;
    for (const emp of employees) {
      // Only finalise employees with YTD activity
      if (emp.ytdGrossPayCents === 0 && emp.ytdTaxWithheldCents === 0) continue;

      await this.prisma.stpEvent.create({
        data: {
          organisationId: this.organisationId,
          employeeId: emp.id,
          eventType: 'FINALISATION',
          periodStart: new Date(`${parseInt(financialYearEnd) - 1}-07-01`),
          periodEnd: new Date(financialYearEnd),
          paymentDate: new Date(financialYearEnd),
          grossPayCents: emp.ytdGrossPayCents,
          taxWithheldCents: emp.ytdTaxWithheldCents,
          superGuaranteeCents: emp.ytdSuperGuaranteeCents,
          superSacrifice: emp.ytdSuperSacrifice,
          allowancesCents: emp.ytdAllowancesCents,
          deductionsCents: emp.ytdDeductionsCents,
          fbtReportableCents: emp.ytdFbtReportableCents,
          otherIncomeCents: emp.ytdOtherIncomeCents,
        },
      });
      count++;
    }

    return count;
  }

  // ─── YTD Reset (new financial year) ────────────────────────────────────

  async resetYtdTotals(): Promise<number> {
    const result = await this.prisma.employee.updateMany({
      where: { organisationId: this.organisationId, isActive: true },
      data: {
        ytdGrossPayCents: 0,
        ytdTaxWithheldCents: 0,
        ytdSuperGuaranteeCents: 0,
        ytdSuperSacrifice: 0,
        ytdAllowancesCents: 0,
        ytdDeductionsCents: 0,
        ytdLumpSumACents: 0,
        ytdLumpSumBCents: 0,
        ytdLumpSumDCents: 0,
        ytdLumpSumECents: 0,
        ytdFbtReportableCents: 0,
        ytdOtherIncomeCents: 0,
      },
    });
    return result.count;
  }
}
