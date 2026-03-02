// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Integration Framework
 *
 * Provides connectors for Australian Taxation Office integrations:
 * - STP (Single Touch Payroll) - Payroll event reporting
 * - BAS (Business Activity Statement) - GST/PAYG reporting
 *
 * IMPORTANT: Full ATO integration requires:
 * 1. Digital Service Provider (DSP) registration with ATO
 * 2. Software ID from ATO
 * 3. Machine credential (M2M) authentication setup
 * 4. SBR (Standard Business Reporting) compliance
 *
 * This module provides the framework and types for ATO integration.
 * Actual submission requires DSP credentials and ATO approval.
 *
 * @module @clearcompliance/connectors
 */

import { BaseConnector } from '../base.js';
import type {
  ConnectorCapabilities,
  ConnectorConfig,
  ConnectorInfo,
  ConnectionResult,
  FetchOptions,
  TransactionPage,
  HealthStatus,
} from '../types.js';

// ============================================================================
// Types
// ============================================================================

/**
 * STP Event Types
 */
export type STPEventType = 'PAYROLL' | 'UPDATE' | 'FINALISATION';

/**
 * STP Event Status
 */
export type STPEventStatus = 'PENDING' | 'SUBMITTED' | 'ACCEPTED' | 'REJECTED' | 'ERROR';

/**
 * BAS Period Type
 */
export type BASPeriodType = 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';

/**
 * BAS Lodgment Status
 */
export type BASStatus = 'DRAFT' | 'READY' | 'SUBMITTED' | 'ACCEPTED' | 'REJECTED' | 'AMENDED';

/**
 * Employee payroll data for STP
 */
export interface STPEmployee {
  /** Tax File Number (TFN) */
  tfn: string;
  /** Employee's ABN (if applicable) */
  abn?: string;
  /** First name */
  firstName: string;
  /** Surname */
  surname: string;
  /** Date of birth (YYYY-MM-DD) */
  dateOfBirth: string;
  /** Email address */
  email?: string;
  /** Postal address */
  address: {
    line1: string;
    line2?: string;
    suburb: string;
    state: string;
    postcode: string;
    country: string;
  };
  /** Employment basis (FULL_TIME, PART_TIME, CASUAL, LABOUR_HIRE) */
  employmentBasis: string;
  /** Tax scale */
  taxScale: number;
  /** Has STSL debt */
  hasSTSL: boolean;
  /** Has HELP debt */
  hasHELP: boolean;
}

/**
 * Payroll event for STP submission
 */
export interface STPPayrollEvent {
  /** Unique event ID */
  eventId: string;
  /** Event type */
  eventType: STPEventType;
  /** Pay period start date */
  payPeriodStart: string;
  /** Pay period end date */
  payPeriodEnd: string;
  /** Payment date */
  paymentDate: string;
  /** Employee payments */
  payments: Array<{
    /** Employee reference */
    employee: STPEmployee;
    /** Gross payment in cents */
    grossCents: number;
    /** PAYGW withheld in cents */
    paygwWithheldCents: number;
    /** Super contribution in cents */
    superCents: number;
    /** Allowances in cents */
    allowancesCents?: number;
    /** Deductions in cents */
    deductionsCents?: number;
    /** Overtime in cents */
    overtimeCents?: number;
    /** Bonuses in cents */
    bonusesCents?: number;
    /** Directors fees in cents */
    directorsFeesCents?: number;
    /** Year to date gross */
    ytdGrossCents: number;
    /** Year to date PAYGW */
    ytdPaygwCents: number;
    /** Year to date super */
    ytdSuperCents: number;
  }>;
}

/**
 * STP Submission result
 */
export interface STPSubmissionResult {
  /** Submission reference number */
  referenceNumber: string;
  /** Status */
  status: STPEventStatus;
  /** Submission timestamp */
  submittedAt: Date;
  /** ATO receipt ID (if accepted) */
  atoReceiptId?: string;
  /** Error messages (if rejected) */
  errors?: string[];
  /** Warning messages */
  warnings?: string[];
}

/**
 * BAS Data
 */
export interface BASData {
  /** Period type */
  periodType: BASPeriodType;
  /** Period start date */
  periodStart: string;
  /** Period end date */
  periodEnd: string;
  /** GST amounts */
  gst: {
    /** G1: Total sales */
    g1TotalSalesCents: number;
    /** G2: Export sales */
    g2ExportSalesCents: number;
    /** G3: Other GST-free sales */
    g3OtherGSTFreeCents: number;
    /** G10: Capital purchases */
    g10CapitalPurchasesCents: number;
    /** G11: Non-capital purchases */
    g11NonCapitalPurchasesCents: number;
    /** 1A: GST on sales */
    label1AGSTOnSalesCents: number;
    /** 1B: GST on purchases */
    label1BGSTPurchasesCents: number;
  };
  /** PAYG Withholding */
  paygw: {
    /** W1: Total salary/wages */
    w1TotalSalaryWagesCents: number;
    /** W2: Total PAYGW withheld */
    w2AmountWithheldCents: number;
    /** W3: Other amounts withheld */
    w3OtherAmountsCents?: number;
    /** W4: Total PAYGW */
    w4TotalPAYGWCents: number;
  };
  /** PAYG Instalment (if applicable) */
  paygi?: {
    /** T1: Instalment income */
    t1InstalmentIncomeCents?: number;
    /** T2: Instalment rate */
    t2InstalmentRate?: number;
    /** T7: New varied instalment rate */
    t7NewVariedRate?: number;
    /** T8: Reason for variation */
    t8ReasonCode?: string;
    /** T9: PAYGI amount */
    t9InstalmentAmountCents?: number;
  };
  /** Fuel tax credits (if applicable) */
  ftc?: {
    /** 7D: Fuel tax credit amount */
    label7DFuelTaxCreditCents?: number;
  };
  /** Calculated amounts */
  calculated: {
    /** 8A: PAYG instalment */
    label8APAYGInstalmentCents: number;
    /** 8B: PAYG instalment credit */
    label8BPAYGCreditCents: number;
    /** 9: Total amount payable or refundable */
    label9TotalPayableOrRefundCents: number;
  };
}

/**
 * BAS Lodgment result
 */
export interface BASLodgmentResult {
  /** Lodgment reference */
  referenceNumber: string;
  /** Status */
  status: BASStatus;
  /** Lodged timestamp */
  lodgedAt: Date;
  /** ATO receipt ID */
  atoReceiptId?: string;
  /** Due date for payment (if owing) */
  paymentDueDate?: string;
  /** Amount owing in cents */
  amountOwingCents?: number;
  /** Amount refundable in cents */
  amountRefundableCents?: number;
  /** Errors */
  errors?: string[];
}

// ============================================================================
// STP Connector
// ============================================================================

/**
 * ATO Single Touch Payroll Connector
 *
 * Framework for STP Phase 2 reporting.
 * Requires DSP registration for production use.
 */
export class STPConnector extends BaseConnector {
  readonly id = 'ato-stp';
  readonly name = 'ATO Single Touch Payroll';
  readonly type = 'ATO_PORTAL' as const;
  readonly version = '2.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: false,
    canPushEntries: true,
    canReceiveWebhooks: true,
    canFetchAccounts: false,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  private dspSoftwareId: string | null = null;
  private machineCredential: string | null = null;
  private abnRegistered: string | null = null;

  // ATO SBR endpoints (would be actual endpoints in production)

  private readonly _sbrEndpoint = 'https://softwaredevelopers.ato.gov.au/sbr';

  static readonly info: ConnectorInfo = {
    type: 'ato-stp',
    name: 'ATO Single Touch Payroll',
    description:
      'Submit STP Phase 2 payroll events to the ATO for PAYGW reporting. Requires registered Digital Service Provider (DSP) credentials.',
    version: '2.0.0',
    category: 'ATO_PORTAL',
    authMethod: 'MACHINE_CREDENTIAL',
    capabilities: {
      canFetchTransactions: false,
      canPushEntries: true,
      canReceiveWebhooks: true,
      canFetchAccounts: false,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/ato.svg',
    documentationUrl: 'https://softwaredevelopers.ato.gov.au/stpphase2',
  };

  static factory(_config: ConnectorConfig): STPConnector {
    return new STPConnector();
  }

  protected override async onInitialize(): Promise<void> {
    await super.onInitialize();

    // Validate DSP credentials
    if (!this.config?.credentials.apiKey) {
      throw this.createError(
        'DSP Software ID is required for ATO STP integration',
        'INVALID_CONFIG',
      );
    }

    this.dspSoftwareId = this.config.credentials.apiKey as string;
    this.machineCredential = this.config.credentials.clientSecret as string | null;
    this.abnRegistered = this.config.settings?.abn as string | null;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();

    // In production, would validate DSP credentials with ATO
    // For now, mark as connected if credentials present
    if (!this.dspSoftwareId || !this.machineCredential) {
      return {
        status: 'ERROR',
        error: 'DSP Software ID and machine credential required for ATO connection',
      };
    }

    this.isConnected = true;

    return {
      status: 'CONNECTED',
      details: {
        dspSoftwareId: this.dspSoftwareId,
        abn: this.abnRegistered,
      },
    };
  }

  async fetchTransactions(_options: FetchOptions): Promise<TransactionPage> {
    // STP doesn't support fetching - it's submission only
    return {
      transactions: [],
      nextCursor: null,
    };
  }

  /**
   * Submit payroll event to ATO
   *
   * NOTE: This is a framework implementation.
   * Production use requires valid DSP credentials and ATO SBR compliance.
   */
  async submitPayrollEvent(event: STPPayrollEvent): Promise<STPSubmissionResult> {
    this.ensureConnected();

    // Validate event
    this.validatePayrollEvent(event);

    // In production, would:
    // 1. Format as SBR message (XML with specific schema)
    // 2. Sign with machine credential
    // 3. Submit to ATO SBR endpoint
    // 4. Parse response

    this.log('info', 'Submitting STP event', {
      eventId: event.eventId,
      eventType: event.eventType,
      paymentCount: event.payments.length,
    });

    // Framework response - actual implementation would call ATO
    return {
      referenceNumber: `STP-${event.eventId}-${Date.now()}`,
      status: 'PENDING',
      submittedAt: new Date(),
      warnings: [
        'This is a framework implementation. Production use requires DSP registration with ATO.',
      ],
    };
  }

  /**
   * Get submission status from ATO
   */
  async getSubmissionStatus(referenceNumber: string): Promise<STPSubmissionResult> {
    this.ensureConnected();

    // In production, would query ATO for status
    return {
      referenceNumber,
      status: 'PENDING',
      submittedAt: new Date(),
    };
  }

  override async healthCheck(): Promise<HealthStatus> {
    return {
      status: this.isConnected ? 'healthy' : 'unhealthy',
      lastCheck: new Date(),
      details: {
        dspConfigured: !!this.dspSoftwareId,
        machineCredentialConfigured: !!this.machineCredential,
        sbrEndpoint: this._sbrEndpoint,
        note: 'Production health check requires ATO connectivity',
      },
    };
  }

  private validatePayrollEvent(event: STPPayrollEvent): void {
    if (!event.eventId) {
      throw this.createError('Event ID is required', 'INVALID_CONFIG');
    }
    if (!event.payments || event.payments.length === 0) {
      throw this.createError('At least one payment is required', 'INVALID_CONFIG');
    }

    for (const payment of event.payments) {
      if (!payment.employee.tfn && !payment.employee.abn) {
        throw this.createError('Employee must have TFN or ABN', 'INVALID_CONFIG');
      }
    }
  }
}

// ============================================================================
// BAS Connector
// ============================================================================

/**
 * ATO Business Activity Statement Connector
 *
 * Framework for BAS preparation and lodgment.
 * Requires DSP registration for electronic lodgment.
 */
export class BASConnector extends BaseConnector {
  readonly id = 'ato-bas';
  readonly name = 'ATO BAS Lodgment';
  readonly type = 'ATO_PORTAL' as const;
  readonly version = '1.0.0';

  protected capabilities: ConnectorCapabilities = {
    canFetchTransactions: false,
    canPushEntries: true,
    canReceiveWebhooks: false,
    canFetchAccounts: false,
    canFetchContacts: false,
    supportsRealTimeSync: false,
  };

  private dspSoftwareId: string | null = null;
  // Reserved for future production implementation
  private machineCredential: string | null = null;
  private abnRegistered: string | null = null;

  static readonly info: ConnectorInfo = {
    type: 'ato-bas',
    name: 'ATO BAS Lodgment',
    description:
      'Prepare and electronically lodge Business Activity Statements with the ATO. Requires registered DSP credentials for SBR lodgment.',
    version: '1.0.0',
    category: 'ATO_PORTAL',
    authMethod: 'MACHINE_CREDENTIAL',
    capabilities: {
      canFetchTransactions: false,
      canPushEntries: true,
      canReceiveWebhooks: false,
      canFetchAccounts: false,
      canFetchContacts: false,
      supportsRealTimeSync: false,
    },
    logoUrl: '/connectors/ato.svg',
    documentationUrl: 'https://softwaredevelopers.ato.gov.au/sbr',
  };

  static factory(_config: ConnectorConfig): BASConnector {
    return new BASConnector();
  }

  protected override async onInitialize(): Promise<void> {
    await super.onInitialize();

    this.dspSoftwareId = this.config?.credentials.apiKey as string | null;
    this.machineCredential = this.config?.credentials.clientSecret as string | null;
    this.abnRegistered = this.config?.settings?.abn as string | null;
  }

  async connect(): Promise<ConnectionResult> {
    this.ensureInitialized();

    if (!this.dspSoftwareId) {
      return {
        status: 'ERROR',
        error: 'DSP Software ID required for ATO BAS integration',
      };
    }

    this.isConnected = true;

    return {
      status: 'CONNECTED',
      details: {
        dspSoftwareId: this.dspSoftwareId,
        abn: this.abnRegistered,
      },
    };
  }

  async fetchTransactions(_options: FetchOptions): Promise<TransactionPage> {
    return {
      transactions: [],
      nextCursor: null,
    };
  }

  /**
   * Prepare BAS from period data
   *
   * Calculates BAS labels from ledger data.
   */
  async prepareBAS(
    periodStart: string,
    periodEnd: string,
    data: {
      totalSalesCents: number;
      exportSalesCents: number;
      gstFreeSalesCents: number;
      capitalPurchasesCents: number;
      nonCapitalPurchasesCents: number;
      gstCollectedCents: number;
      gstPaidCents: number;
      totalSalaryWagesCents: number;
      paygwWithheldCents: number;
    },
  ): Promise<BASData> {
    // Calculate GST payable/refundable
    const gstPayable = data.gstCollectedCents - data.gstPaidCents;

    // Calculate total PAYGW
    const totalPAYGW = data.paygwWithheldCents;

    // Calculate total payable
    const totalPayable = gstPayable + totalPAYGW;

    return {
      periodType: 'QUARTERLY',
      periodStart,
      periodEnd,
      gst: {
        g1TotalSalesCents: data.totalSalesCents,
        g2ExportSalesCents: data.exportSalesCents,
        g3OtherGSTFreeCents: data.gstFreeSalesCents,
        g10CapitalPurchasesCents: data.capitalPurchasesCents,
        g11NonCapitalPurchasesCents: data.nonCapitalPurchasesCents,
        label1AGSTOnSalesCents: data.gstCollectedCents,
        label1BGSTPurchasesCents: data.gstPaidCents,
      },
      paygw: {
        w1TotalSalaryWagesCents: data.totalSalaryWagesCents,
        w2AmountWithheldCents: data.paygwWithheldCents,
        w4TotalPAYGWCents: totalPAYGW,
      },
      calculated: {
        label8APAYGInstalmentCents: 0,
        label8BPAYGCreditCents: 0,
        label9TotalPayableOrRefundCents: totalPayable,
      },
    };
  }

  /**
   * Lodge BAS with ATO
   *
   * NOTE: This is a framework implementation.
   * Production use requires valid DSP credentials.
   */
  async lodgeBAS(basData: BASData): Promise<BASLodgmentResult> {
    this.ensureConnected();

    // Validate BAS data
    this.validateBASData(basData);

    this.log('info', 'Lodging BAS', {
      periodStart: basData.periodStart,
      periodEnd: basData.periodEnd,
      totalPayable: basData.calculated.label9TotalPayableOrRefundCents,
    });

    // Framework response
    const isRefund = basData.calculated.label9TotalPayableOrRefundCents < 0;

    return {
      referenceNumber: `BAS-${basData.periodEnd}-${Date.now()}`,
      status: 'DRAFT',
      lodgedAt: new Date(),
      amountOwingCents: isRefund ? 0 : basData.calculated.label9TotalPayableOrRefundCents,
      amountRefundableCents: isRefund
        ? Math.abs(basData.calculated.label9TotalPayableOrRefundCents)
        : 0,
      errors: [
        'This is a framework implementation. Production lodgment requires DSP registration with ATO.',
      ],
    };
  }

  /**
   * Get BAS lodgment status
   */
  async getLodgmentStatus(referenceNumber: string): Promise<BASLodgmentResult> {
    this.ensureConnected();

    return {
      referenceNumber,
      status: 'DRAFT',
      lodgedAt: new Date(),
    };
  }

  override async healthCheck(): Promise<HealthStatus> {
    return {
      status: this.isConnected ? 'healthy' : 'unhealthy',
      lastCheck: new Date(),
      details: {
        dspConfigured: !!this.dspSoftwareId,
        machineCredentialConfigured: !!this.machineCredential,
        note: 'Production health check requires ATO connectivity',
      },
    };
  }

  private validateBASData(data: BASData): void {
    if (!data.periodStart || !data.periodEnd) {
      throw this.createError('Period dates are required', 'INVALID_CONFIG');
    }

    // GST validation
    if (data.gst.label1AGSTOnSalesCents < 0) {
      throw this.createError('GST on sales cannot be negative', 'INVALID_CONFIG');
    }
  }
}
