// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Payment Routing Service
 *
 * Determines the correct payment method and constructs ATO-specific
 * payment details (BPAY biller code + CRN, NPP reference, EFT details).
 *
 * Priority:
 * 1. PayTo (if org has active agreement)
 * 2. BPAY (if org has biller code + CRN configured)
 * 3. NPP Direct Credit (if org has NPP payee ID)
 * 4. EFT (fallback — ATO BSB/account with ABN reference)
 */

import type { PrismaClient } from '@prisma/client';
import { createLogger } from '../utils/logger.js';

const logger = createLogger('ato-payment-routing');

/** ATO standard BPAY biller code for integrated clients */
const ATO_DEFAULT_BPAY_BILLER_CODE = '75556';

/** ATO standard BSB for EFT payments */
const ATO_EFT_BSB = '092-009';
const ATO_EFT_ACCOUNT_NUMBER = '316645';
const ATO_EFT_ACCOUNT_NAME = 'Australian Taxation Office';

export type PaymentMethodType = 'BPAY' | 'NPP_DIRECT_CREDIT' | 'EFT' | 'PAYTO';

export interface ATOPaymentRoute {
  paymentMethod: PaymentMethodType;
  bpay?: { billerCode: string; crn: string };
  npp?: { payeeId: string; bsb: string; accountNumber: string; reference: string };
  eft?: { bsb: string; accountNumber: string; accountName: string; reference: string };
}

export class ATOPaymentRoutingService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Resolve the ATO payment route for a given org and BAS return.
   */
  async resolveRoute(
    organisationId: string,
    basReturn: {
      id: string;
      totalPayableCents: number;
      periodType: string;
      periodStart?: Date;
      periodEnd?: Date;
    },
  ): Promise<ATOPaymentRoute> {
    const org = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: {
        payToEnabled: true,
        atoBpayBillerCode: true,
        atoBpayCRN: true,
        atoNppPayeeId: true,
        abn: true,
      },
    });

    if (!org) {
      throw new Error('Organisation not found');
    }

    // Priority 1: PayTo (if org has active agreement)
    if (org.payToEnabled) {
      const activeAgreement = await this.prisma.payToAgreement.findFirst({
        where: { organisationId, status: 'ACTIVE' },
        select: { id: true },
      });

      if (activeAgreement) {
        logger.info({ organisationId, method: 'PAYTO' }, 'Resolved ATO payment route');
        return { paymentMethod: 'PAYTO' };
      }
    }

    // Priority 2: BPAY (if org has CRN configured)
    if (org.atoBpayCRN) {
      const billerCode = org.atoBpayBillerCode ?? ATO_DEFAULT_BPAY_BILLER_CODE;

      logger.info({ organisationId, method: 'BPAY', billerCode }, 'Resolved ATO payment route');
      return {
        paymentMethod: 'BPAY',
        bpay: { billerCode, crn: org.atoBpayCRN },
      };
    }

    // Priority 3: NPP Direct Credit
    if (org.atoNppPayeeId) {
      const reference = this.buildNppReference(org.abn, basReturn.periodType, basReturn.periodEnd);

      logger.info({ organisationId, method: 'NPP_DIRECT_CREDIT' }, 'Resolved ATO payment route');
      return {
        paymentMethod: 'NPP_DIRECT_CREDIT',
        npp: {
          payeeId: org.atoNppPayeeId,
          bsb: ATO_EFT_BSB,
          accountNumber: ATO_EFT_ACCOUNT_NUMBER,
          reference,
        },
      };
    }

    // Priority 4: EFT (fallback)
    const reference = this.buildEftReference(org.abn, basReturn.periodType, basReturn.periodEnd);

    logger.info({ organisationId, method: 'EFT' }, 'Resolved ATO payment route');
    return {
      paymentMethod: 'EFT',
      eft: {
        bsb: ATO_EFT_BSB,
        accountNumber: ATO_EFT_ACCOUNT_NUMBER,
        accountName: ATO_EFT_ACCOUNT_NAME,
        reference,
      },
    };
  }

  /**
   * Build NPP payment reference: ABN + period identifier.
   * Format: "ABN12345678901 BAS Q1 2026"
   */
  private buildNppReference(abn: string | null, periodType: string, periodEnd?: Date): string {
    const abnPart = abn ? `ABN${abn.replace(/\s/g, '')}` : 'NOAPBN';
    const periodPart = this.buildPeriodLabel(periodType, periodEnd);
    return `${abnPart} BAS ${periodPart}`.slice(0, 35);
  }

  /**
   * Build EFT payment reference.
   * Format: "BAS Q1 2026 ABN12345678901"
   */
  private buildEftReference(abn: string | null, periodType: string, periodEnd?: Date): string {
    const abnPart = abn ? `ABN${abn.replace(/\s/g, '')}` : '';
    const periodPart = this.buildPeriodLabel(periodType, periodEnd);
    return `BAS ${periodPart} ${abnPart}`.trim().slice(0, 18);
  }

  /**
   * Build period label from type and end date.
   * e.g. "Q1 2026" for quarterly, "Jan 2026" for monthly
   */
  private buildPeriodLabel(periodType: string, periodEnd?: Date): string {
    if (!periodEnd) return '';

    const year = periodEnd.getFullYear();

    if (periodType === 'QUARTERLY') {
      const month = periodEnd.getMonth(); // 0-indexed
      // Q1=Jul-Sep, Q2=Oct-Dec, Q3=Jan-Mar, Q4=Apr-Jun (Australian FY)
      const quarterMap: Record<number, string> = {
        8: 'Q1', // Sep
        11: 'Q4', // Dec (calendar Q4 = ATO Q2)
        2: 'Q3', // Mar
        5: 'Q4', // Jun
      };
      const quarter = quarterMap[month] ?? `M${month + 1}`;
      return `${quarter} ${year}`;
    }

    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return `${months[periodEnd.getMonth()]} ${year}`;
  }
}
