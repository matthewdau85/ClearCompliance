// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo API Client for ClearCompliance
 *
 * Extends ApiClient and overrides all methods to return demo data
 * without making any network requests. Used when VITE_DEMO_MODE=true.
 *
 * @module @clearcompliance/webapp
 */

import {
  ApiClient,
  ApiError,
  type AuthResponse,
  type LoginResponse,
  type MfaChallengeResponse,
  type MfaTotpSetupResponse,
  type MfaTotpVerifySetupResponse,
  type MfaWebAuthnRegisterVerifyResponse,
  type OrgSettings,
  type Period,
  type LedgerEntry,
  type Account,
  type AllocationResult,
  type ReconciliationResult,
  type TaxAccountBalance,
  type NextAction,
  type AlertItem,
  type ObligationItem,
  type IncidentItem,
  type ConnectorInfo,
  type Integration,
  type SyncLog,
  type ExternalAccount,
  type AccountMapping,
  type ImportStats,
  type SearchResult,
  type BasReturn,
  type AuditLogItem,
  type AuditChainVerification,
  type AiChatResponse,
  type AiChatMessage,
  type AiSearchResponse,
  type AiCategorizeResponse,
  type AiAnomaly,
  type AiAnomalyScanResult,
  type AiForecastResponse,
  type LearnCourse,
  type LearnLesson,
  type LearnProgress,
  type CourseProgressSummary,
  type LearnCertificate,
  type DemoDataset,
  type DemoResetResult,
  type RegulatorToken,
  type PayToAgreement,
  type PayToPayment,
  type TrustAccount,
  type TrustAccountSummary,
  type AgentClientAccess,
  type TeamMember,
  type EvidencePackSummary,
} from './client';

import {
  DEMO_PERIODS,
  DEMO_ACCOUNTS,
  DEMO_LEDGER_ENTRIES,
  DEMO_ALERTS,
  DEMO_OBLIGATIONS,
  DEMO_BAS_RETURNS,
  DEMO_CONNECTORS,
  DEMO_INTEGRATIONS,
  DEMO_RECONCILIATION_RESULT,
  DEMO_RECONCILIATION_RESULTS,
  DEMO_ALLOCATION_RESULTS,
  DEMO_TAX_ACCOUNT_BALANCES,
  DEMO_NEXT_ACTIONS,
  DEMO_INCIDENTS,
  DEMO_AUDIT_LOGS,
  DEMO_SEARCH_RESULTS,
  DEMO_AI_ANOMALIES,
  DEMO_AI_FORECAST,
  DEMO_AI_CHAT_HISTORY,
  DEMO_LEARN_COURSES,
  DEMO_LEARN_CERTIFICATES,
  DEMO_COURSE_PROGRESS_SUMMARIES,
  DEMO_DATASETS,
  DEMO_REGULATOR_TOKENS,
  DEMO_AUDIT_CHAIN_VERIFICATION,
  DEMO_PAYTO_AGREEMENTS,
  DEMO_PAYTO_PAYMENTS,
  DEMO_TRUST_ACCOUNTS,
  DEMO_TRUST_SUMMARY,
  DEMO_AGENT_CLIENTS,
  DEMO_ACCESSIBLE_ORGANISATIONS,
  DEMO_INGEST_SWEEP_LOGS,
  DEMO_SYNC_LOGS,
  DEMO_USERS,
} from './demoData';

// Pristine deep copies captured at module load (before any mutations)
const PRISTINE_ACCOUNTS = JSON.parse(JSON.stringify(DEMO_ACCOUNTS));
const PRISTINE_ALERTS = JSON.parse(JSON.stringify(DEMO_ALERTS));
const PRISTINE_OBLIGATIONS = JSON.parse(JSON.stringify(DEMO_OBLIGATIONS));
const PRISTINE_BAS_RETURNS = JSON.parse(JSON.stringify(DEMO_BAS_RETURNS));
const PRISTINE_INTEGRATIONS = JSON.parse(JSON.stringify(DEMO_INTEGRATIONS));
const PRISTINE_INCIDENTS = JSON.parse(JSON.stringify(DEMO_INCIDENTS));
const PRISTINE_AI_ANOMALIES = JSON.parse(JSON.stringify(DEMO_AI_ANOMALIES));
const PRISTINE_PAYTO_AGREEMENTS = JSON.parse(JSON.stringify(DEMO_PAYTO_AGREEMENTS));
const PRISTINE_PERIODS = JSON.parse(JSON.stringify(DEMO_PERIODS));
const PRISTINE_LEDGER_ENTRIES = JSON.parse(JSON.stringify(DEMO_LEDGER_ENTRIES));
const PRISTINE_ALLOCATION_RESULTS = JSON.parse(JSON.stringify(DEMO_ALLOCATION_RESULTS));
const PRISTINE_USERS = JSON.parse(JSON.stringify(DEMO_USERS));
const PRISTINE_REGULATOR_TOKENS = JSON.parse(JSON.stringify(DEMO_REGULATOR_TOKENS));
const PRISTINE_AGENT_CLIENTS = JSON.parse(JSON.stringify(DEMO_AGENT_CLIENTS));
const PRISTINE_COURSE_PROGRESS = JSON.parse(JSON.stringify(DEMO_COURSE_PROGRESS_SUMMARIES));

// Mutable store for account mappings (keyed by integrationId)
const DEMO_ACCOUNT_MAPPINGS: Map<string, AccountMapping[]> = new Map();

/**
 * Demo API Client
 *
 * Returns static demo data for all methods. Mutation methods return
 * reasonable mock responses without modifying the underlying data.
 */
export class DemoApiClient extends ApiClient {
  private static readonly SETTINGS_KEY = 'demo_org_settings';

  private static readonly DEFAULT_SETTINGS: OrgSettings = {
    id: 'demo_org_clearcompliance_v1',
    name: 'Greenfield Consulting Pty Ltd',
    abn: '51 824 753 556',
    acn: null,
    learnModuleEnabled: true,
    wizardCompletedAt: '2024-06-15T00:00:00.000Z',
    reconciliationThresholdPercent: 2.0,
    payToEnabled: true,
    trustAccountBSB: '062-000',
    trustAccountNumber: '10987654',
    trustAccountName: 'Greenfield Tax Trust Account',
    activeTaxSpecIds: [],
    autoSweepEnabled: true,
    sweepFrequency: 'MONTHLY',
    enabledTaxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'MEDICARE', 'PAYGI', 'FTC', 'WET', 'LCT'],
    autoIngestEnabled: true,
    lastIngestAt: '2026-02-01T09:15:03.400Z',
    termsAcceptedAt: '2024-06-15T00:00:00.000Z',
    termsVersion: '1.0.0',
    payToConsentAt: '2024-06-15T00:00:00.000Z',
    paymentTimingStrategy: 'IMMEDIATE',
    prototypeMode: true,
    aiDataConsentAt: '2024-06-15T00:00:00.000Z',
  };

  private orgSettings: OrgSettings;

  constructor() {
    super('demo_org_clearcompliance_v1', 'demo_user_admin');
    this.orgSettings = DemoApiClient.loadSettings();
  }

  private static loadSettings(): OrgSettings {
    try {
      const stored = localStorage.getItem(DemoApiClient.SETTINGS_KEY);
      if (stored) {
        return { ...DemoApiClient.DEFAULT_SETTINGS, ...JSON.parse(stored) };
      }
    } catch {
      // Ignore parse errors
    }
    return { ...DemoApiClient.DEFAULT_SETTINGS };
  }

  private persistSettings(): void {
    try {
      localStorage.setItem(DemoApiClient.SETTINGS_KEY, JSON.stringify(this.orgSettings));
    } catch {
      // Ignore storage errors
    }
  }

  // ============================================================================
  // Auth
  // ============================================================================

  async signup(
    _orgName: string,
    _email: string,
    _password: string,
    _name?: string,
    _acceptTerms?: boolean,
  ): Promise<AuthResponse> {
    return {
      user: {
        id: 'demo_user_admin',
        email: 'admin@demo.clearcompliance.au',
        role: 'OWNER',
        organisationId: 'demo_org_clearcompliance_v1',
      },
      organisation: {
        id: 'demo_org_clearcompliance_v1',
        name: 'Greenfield Consulting Pty Ltd',
        learnModuleEnabled: true,
        wizardCompletedAt: '2024-06-15T00:00:00.000Z',
      },
      tokens: {
        accessToken: 'demo_access_token',
        refreshToken: 'demo_refresh_token',
      },
    };
  }

  async login(_email: string, _password: string): Promise<LoginResponse> {
    return this.signup('', '', '');
  }

  async refreshToken(_refreshToken: string): Promise<{ accessToken: string }> {
    return { accessToken: 'demo_access_token_refreshed' };
  }

  async logout(_refreshToken: string): Promise<{ ok: boolean }> {
    return { ok: true };
  }

  async changePassword(_currentPassword: string, _newPassword: string) {
    return { success: true };
  }

  async startXeroAuth(
    _mode: 'login' | 'signup',
    _redirectUri: string,
  ): Promise<{ authorizationUrl: string; state: string }> {
    return { authorizationUrl: '#', state: 'demo' };
  }

  async completeXeroAuth(_code: string, _state: string, _orgName?: string): Promise<AuthResponse> {
    return {
      user: {
        id: 'demo_user_owner',
        email: 'owner@demo.cc',
        role: 'OWNER',
        organisationId: 'demo_org_clearcompliance_v1',
      },
      organisation: {
        id: 'demo_org_clearcompliance_v1',
        name: 'Greenfield Consulting Pty Ltd',
        learnModuleEnabled: true,
        wizardCompletedAt: '2024-06-15T00:00:00.000Z',
      },
      tokens: {
        accessToken: 'demo_access_token',
        refreshToken: 'demo_refresh_token',
      },
    };
  }

  async getMe(): Promise<{
    user: AuthResponse['user'] & { mfaEnabled?: boolean; mfaMethod?: string | null };
    organisation: AuthResponse['organisation'];
  }> {
    const demoUser = DEMO_USERS[0];
    return {
      user: {
        id: demoUser.id,
        email: demoUser.email,
        role: demoUser.role,
        organisationId: demoUser.organisationId,
        mfaEnabled: demoUser.mfaEnabled,
        mfaMethod: demoUser.mfaMethod,
      },
      organisation: {
        id: 'demo_org_clearcompliance_v1',
        name: 'Greenfield Consulting Pty Ltd',
        learnModuleEnabled: true,
        wizardCompletedAt: '2024-06-15T00:00:00.000Z',
      },
    };
  }

  // ============================================================================
  // MFA (disabled in demo mode)
  // ============================================================================

  async mfaChallenge(_mfaSessionToken: string): Promise<MfaChallengeResponse> {
    return { mfaMethod: 'TOTP' };
  }

  async mfaVerify(_data: {
    mfaSessionToken: string;
    code?: string;
    webauthnResponse?: unknown;
  }): Promise<AuthResponse> {
    return this.signup('', '', '');
  }

  async mfaRecovery(_data: {
    mfaSessionToken: string;
    recoveryCode: string;
  }): Promise<AuthResponse> {
    return this.signup('', '', '');
  }

  async mfaTotpSetup(): Promise<MfaTotpSetupResponse> {
    return {
      secret: 'JBSWY3DPEHPK3PXP',
      qrCodeDataUrl:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      otpauthUrl:
        'otpauth://totp/APGMS:admin@greenfield.com.au?secret=JBSWY3DPEHPK3PXP&issuer=APGMS',
    };
  }

  async mfaTotpVerifySetup(_code: string): Promise<MfaTotpVerifySetupResponse> {
    return {
      message: 'TOTP MFA enabled successfully (demo)',
      recoveryCodes: [
        'ABCD-1234-EFGH',
        'IJKL-5678-MNOP',
        'QRST-9012-UVWX',
        'YZAB-3456-CDEF',
        'GHIJ-7890-KLMN',
        'OPQR-1357-STUV',
        'WXYZ-2468-ABCD',
        'EFGH-8024-IJKL',
      ],
    };
  }

  async mfaWebauthnRegisterOptions(): Promise<unknown> {
    return {
      challenge: 'demo_challenge_base64url',
      rp: { name: 'APGMS', id: 'localhost' },
      user: {
        id: 'demo_user_admin',
        name: 'admin@greenfield.com.au',
        displayName: 'Sarah Chen',
      },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      timeout: 60000,
      attestation: 'none',
    };
  }

  async mfaWebauthnRegisterVerify(
    _response: unknown,
    _deviceName?: string,
  ): Promise<MfaWebAuthnRegisterVerifyResponse> {
    return {
      verified: true,
      message: `WebAuthn credential "${_deviceName || 'Demo Security Key'}" registered (demo)`,
      recoveryCodes: [
        'ABCD-1234-EFGH',
        'IJKL-5678-MNOP',
        'QRST-9012-UVWX',
        'YZAB-3456-CDEF',
        'GHIJ-7890-KLMN',
        'OPQR-1357-STUV',
        'WXYZ-2468-ABCD',
        'EFGH-8024-IJKL',
      ],
    };
  }

  async mfaDisable(_password: string): Promise<{ ok: boolean; message: string }> {
    return { ok: true, message: 'MFA disabled (demo mode)' };
  }

  // ============================================================================
  // Organisation Settings
  // ============================================================================

  async getOrgSettings(): Promise<{ settings: OrgSettings }> {
    return { settings: { ...this.orgSettings } };
  }

  async updateOrgSettings(
    data: Partial<
      Pick<
        OrgSettings,
        | 'name'
        | 'abn'
        | 'acn'
        | 'learnModuleEnabled'
        | 'wizardCompletedAt'
        | 'payToEnabled'
        | 'trustAccountBSB'
        | 'trustAccountNumber'
        | 'trustAccountName'
        | 'autoSweepEnabled'
        | 'sweepFrequency'
        | 'enabledTaxTypes'
        | 'autoIngestEnabled'
        | 'activeTaxSpecIds'
        | 'paymentTimingStrategy'
        | 'termsAcceptedAt'
        | 'termsVersion'
        | 'payToConsentAt'
        | 'prototypeMode'
      >
    >,
  ): Promise<{ settings: OrgSettings }> {
    Object.assign(this.orgSettings, data);
    this.persistSettings();
    return { settings: { ...this.orgSettings } };
  }

  // ============================================================================
  // Health
  // ============================================================================

  async health(): Promise<{ ok: boolean }> {
    return { ok: true };
  }

  // ============================================================================
  // Periods
  // ============================================================================

  async listPeriods(): Promise<{ periods: Period[] }> {
    return { periods: [...DEMO_PERIODS] };
  }

  async getPeriod(periodId: string): Promise<{ period: Period }> {
    const period = DEMO_PERIODS.find((p) => p.id === periodId);
    if (!period) {
      throw new ApiError('Period not found', 404);
    }
    return { period: { ...period } };
  }

  async createPeriod(data: {
    periodType: 'QUARTERLY' | 'MONTHLY';
    startDate: string;
    endDate: string;
  }): Promise<{ period: Period }> {
    const newPeriod: Period = {
      id: `demo_period_${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      periodType: data.periodType,
      startDate: data.startDate,
      endDate: data.endDate,
      status: 'OPEN',
      version: 1,
      lockedAt: null,
      lockedByUserId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    // Add to the mutable periods array so it appears in listPeriods()
    DEMO_PERIODS.push(newPeriod);
    return { period: newPeriod };
  }

  async lockPeriod(
    periodId: string,
    _force?: boolean,
  ): Promise<{
    period: Period;
    snapshot: unknown;
    autoSweep?: {
      swept: boolean;
      allocationsCreated: number;
      totalSweptCents: number;
      byTaxType: Record<string, number>;
    };
  }> {
    const { period } = await this.getPeriod(periodId);
    const updatedPeriod: Period = {
      ...period,
      status: 'LOCKED',
      lockedAt: new Date().toISOString(),
      lockedByUserId: 'demo_user_admin',
      version: period.version + 1,
    };
    // Update in the periods array
    const index = DEMO_PERIODS.findIndex((p) => p.id === periodId);
    if (index !== -1) {
      DEMO_PERIODS[index] = updatedPeriod;
    }
    return {
      period: updatedPeriod,
      snapshot: { snapshotId: `demo_snapshot_${Date.now()}` },
      autoSweep: this.orgSettings.autoSweepEnabled
        ? {
            swept: true,
            allocationsCreated: 3,
            totalSweptCents: 2_845_00,
            byTaxType: { PAYGW: 1_550_00, GST: 820_00, SUPER: 475_00 },
          }
        : undefined,
    };
  }

  async reopenPeriod(
    periodId: string,
    reason: string,
  ): Promise<{ period: Period; reopenReason: string }> {
    const { period } = await this.getPeriod(periodId);
    const updatedPeriod: Period = {
      ...period,
      status: 'OPEN',
      lockedAt: null,
      lockedByUserId: null,
      version: period.version + 1,
    };
    // Update in the periods array
    const index = DEMO_PERIODS.findIndex((p) => p.id === periodId);
    if (index !== -1) {
      DEMO_PERIODS[index] = updatedPeriod;
    }
    return {
      period: updatedPeriod,
      reopenReason: reason,
    };
  }

  // ============================================================================
  // Ledger
  // ============================================================================

  async listEntries(periodId: string): Promise<{ entries: LedgerEntry[] }> {
    const entries = DEMO_LEDGER_ENTRIES.filter((e) => e.periodId === periodId);
    return { entries };
  }

  async downloadLedgerCsv(periodId: string): Promise<void> {
    const entries = DEMO_LEDGER_ENTRIES.filter((e) => e.periodId === periodId);
    const escapeCsv = (val: string): string => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };

    const headers = ['Date', 'Type', 'Description', 'Debit', 'Credit', 'Account', 'Reference'];
    const rows = entries.map((entry) => {
      const amountDollars = Math.abs(entry.amountCents) / 100;
      const debit = entry.amountCents > 0 ? amountDollars.toFixed(2) : '';
      const credit = entry.amountCents < 0 ? amountDollars.toFixed(2) : '';
      const accountCode = entry.account?.code || entry.accountId;
      return [
        escapeCsv(new Date(entry.postedAt).toISOString().slice(0, 10)),
        escapeCsv(entry.entryType),
        escapeCsv(entry.description || ''),
        debit,
        credit,
        escapeCsv(accountCode),
        escapeCsv(entry.id),
      ].join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ledger-${periodId}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async postEntry(data: {
    accountId: string;
    periodId: string;
    entryType: string;
    amountCents: number;
    description?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ entry: LedgerEntry }> {
    const newEntry: LedgerEntry = {
      id: `demo_le_${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      accountId: data.accountId,
      periodId: data.periodId,
      entryType: data.entryType,
      amountCents: data.amountCents,
      description: data.description || null,
      metadata: data.metadata ? JSON.stringify(data.metadata) : null,
      postedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    // Add to the mutable ledgerEntries array so it appears in listEntries()
    DEMO_LEDGER_ENTRIES.push(newEntry);
    return { entry: newEntry };
  }

  // ============================================================================
  // Accounts
  // ============================================================================

  async listAccounts(): Promise<{ accounts: Account[] }> {
    return { accounts: [...DEMO_ACCOUNTS] };
  }

  async createAccount(data: {
    code: string;
    name: string;
    accountType: string;
    isDesignatedTaxAccount?: boolean;
  }): Promise<{ account: Account }> {
    const account: Account = {
      id: `demo_acct_${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      code: data.code,
      name: data.name,
      accountType: data.accountType,
      isDesignatedTaxAccount: data.isDesignatedTaxAccount || false,
    };
    DEMO_ACCOUNTS.push(account);
    return { account };
  }

  async updateAccount(
    id: string,
    data: { name?: string; isDesignatedTaxAccount?: boolean; version: number },
  ) {
    const idx = DEMO_ACCOUNTS.findIndex((a) => a.id === id);
    if (idx >= 0) {
      DEMO_ACCOUNTS[idx] = {
        ...DEMO_ACCOUNTS[idx],
        ...(data.name !== undefined && { name: data.name }),
        ...(data.isDesignatedTaxAccount !== undefined && {
          isDesignatedTaxAccount: data.isDesignatedTaxAccount,
        }),
      };
      return { account: { ...DEMO_ACCOUNTS[idx] } };
    }
    return {
      account: {
        id,
        organisationId: 'demo_org_clearcompliance_v1',
        ...data,
        code: '0000',
        accountType: 'EXPENSE',
        isDesignatedTaxAccount: data.isDesignatedTaxAccount ?? false,
        version: (data.version || 1) + 1,
      },
    };
  }

  async deleteAccount(id: string) {
    const idx = DEMO_ACCOUNTS.findIndex((a) => a.id === id);
    if (idx >= 0) DEMO_ACCOUNTS.splice(idx, 1);
    // Cascade: remove dangling ledger entries for this account
    for (let i = DEMO_LEDGER_ENTRIES.length - 1; i >= 0; i--) {
      if (DEMO_LEDGER_ENTRIES[i].accountId === id) DEMO_LEDGER_ENTRIES.splice(i, 1);
    }
    return { success: true };
  }

  // ============================================================================
  // Allocations
  // ============================================================================

  async calculateAllocations(periodId: string): Promise<{ allocation: AllocationResult }> {
    const result = DEMO_ALLOCATION_RESULTS[periodId] ?? Object.values(DEMO_ALLOCATION_RESULTS)[0];
    return { allocation: result };
  }

  async executeAllocations(data: {
    periodId: string;
    allocations: Array<{
      taxType: string;
      amountCents: number;
      targetAccountId: string;
    }>;
  }): Promise<{ success: boolean; entriesCreated: number; entryIds: string[] }> {
    // Persist allocation changes so recalculation reflects executed amounts
    const alloc = DEMO_ALLOCATION_RESULTS[data.periodId];
    if (alloc) {
      for (const exec of data.allocations) {
        const rec = alloc.recommendations.find(
          (r) => r.taxType === exec.taxType && r.targetAccountId === exec.targetAccountId,
        );
        if (rec) {
          rec.currentAllocatedCents += exec.amountCents;
          rec.recommendedAllocationCents = Math.max(
            0,
            rec.recommendedAllocationCents - exec.amountCents,
          );
        }
      }
      alloc.totalAllocatedCents = alloc.recommendations.reduce(
        (s, r) => s + r.currentAllocatedCents,
        0,
      );
      alloc.totalGapCents = alloc.recommendations.reduce(
        (s, r) => s + r.recommendedAllocationCents,
        0,
      );
    }
    // Create actual ledger entries for each allocation
    const now = new Date().toISOString();
    const entryIds = data.allocations.map((exec, i) => {
      const id = `demo_alloc_entry_${Date.now()}_${i}`;
      const entry: LedgerEntry = {
        id,
        organisationId: 'demo_org_clearcompliance_v1',
        periodId: data.periodId,
        accountId: exec.targetAccountId,
        entryType: 'FUNDING_ALLOCATED',
        amountCents: exec.amountCents,
        description: `Tax allocation — ${exec.taxType}`,
        metadata: null,
        postedAt: now,
        createdAt: now,
      };
      DEMO_LEDGER_ENTRIES.push(entry);
      return id;
    });
    return {
      success: true,
      entriesCreated: data.allocations.length,
      entryIds,
    };
  }

  async getTaxAccountBalances(): Promise<{ balances: TaxAccountBalance[] }> {
    return { balances: [...DEMO_TAX_ACCOUNT_BALANCES] };
  }

  // ============================================================================
  // Reconciliation
  // ============================================================================

  // Per-period reconciliation state — reconcilePeriod sets status to BALANCED
  private reconciledPeriods = new Set<string>();

  async reconcilePeriod(periodId: string): Promise<{ reconciliation: ReconciliationResult }> {
    this.reconciledPeriods.add(periodId);
    const result = this.getReconResult(periodId);
    return { reconciliation: result };
  }

  async getReconciliation(periodId: string): Promise<{ reconciliation: ReconciliationResult }> {
    return { reconciliation: this.getReconResult(periodId) };
  }

  async canLockPeriod(periodId: string): Promise<{ canLock: boolean; reason?: string }> {
    const reconciled = this.reconciledPeriods.has(periodId);
    const periodData = DEMO_RECONCILIATION_RESULTS[periodId];
    // Locked/archived periods already passed reconciliation
    if (periodData && periodData.status === 'BALANCED') {
      return { canLock: true };
    }
    return {
      canLock: reconciled,
      reason: reconciled ? undefined : (periodData?.lockBlockReason ?? 'Reconciliation required'),
    };
  }

  private getReconResult(periodId: string): ReconciliationResult {
    // If the user has reconciled this period during the session, return balanced
    if (this.reconciledPeriods.has(periodId)) {
      const base = DEMO_RECONCILIATION_RESULTS[periodId] ?? DEMO_RECONCILIATION_RESULT;
      return {
        ...base,
        periodId,
        status: 'BALANCED',
        canLock: true,
        lockBlockReason: undefined as any,
        reconciledAt: new Date().toISOString(),
        totalVarianceCents: 0,
        variances: (base.variances || []).map((v) => ({
          ...v,
          actualCents: v.expectedCents,
          varianceCents: 0,
          variancePercent: 0,
          status: 'MATCHED',
        })),
      };
    }
    // Return the per-period seed data (locked periods are already BALANCED)
    const periodData = DEMO_RECONCILIATION_RESULTS[periodId];
    if (periodData) {
      return { ...periodData };
    }
    // Fallback for unknown periods
    return { ...DEMO_RECONCILIATION_RESULT, periodId };
  }

  // ============================================================================
  // Evidence
  // ============================================================================

  async generateEvidence(periodId: string): Promise<{ pack: unknown; manifest: unknown }> {
    return {
      pack: {
        id: `demo_evpack_${Date.now()}`,
        periodId,
        generatedAt: new Date().toISOString(),
      },
      manifest: {
        entries: 10,
        hashAlgorithm: 'SHA-256',
        signatureValid: true,
      },
    };
  }

  async listEvidencePacks(periodId?: string): Promise<{ packs: EvidencePackSummary[] }> {
    const lockedPeriods = DEMO_PERIODS.filter((p) => p.status === 'LOCKED');
    let packs: EvidencePackSummary[] = lockedPeriods.map((p, i) => {
      const startDate = new Date(p.startDate);
      const quarter = Math.ceil((startDate.getMonth() + 1) / 3);
      const year = startDate.getFullYear();
      const periodLabel =
        p.periodType === 'QUARTERLY'
          ? `Q${quarter} ${year}`
          : `${startDate.toLocaleString('en-AU', { month: 'short' })} ${year}`;
      return {
        id: `demo_evpack_${i}`,
        packId: `pack-${p.id}`,
        periodId: p.id,
        periodLabel,
        generatedAt: new Date(
          Date.now() - (lockedPeriods.length - i) * 7 * 24 * 60 * 60 * 1000,
        ).toISOString(),
        format: 'JSON',
        manifestHash: `sha256_demo_${p.id.slice(0, 16)}`,
        fileCount: 5,
        sizeBytes: 24576,
        verified: true,
        downloadUrl: `/v1/periods/${p.id}/evidence/download`,
      };
    });
    if (periodId) {
      packs = packs.filter((p) => p.periodId === periodId);
    }
    return { packs };
  }

  // ============================================================================
  // Tax Calculations
  // ============================================================================

  async getTaxPlugins(): Promise<{
    plugins: Array<{
      id: string;
      name: string;
      version: string;
      jurisdiction: string;
      effectiveFrom: string;
      effectiveTo: string | null;
      taxTypes: string[];
    }>;
  }> {
    return {
      plugins: [
        {
          id: 'au-2025',
          name: 'Australia 2025-26',
          version: '1.0.0',
          jurisdiction: 'AU',
          effectiveFrom: '2025-07-01',
          effectiveTo: null,
          taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE', 'FTC', 'WET', 'LCT'],
        },
        {
          id: 'au-2024',
          name: 'Australia 2024-25',
          version: '1.0.0',
          jurisdiction: 'AU',
          effectiveFrom: '2024-07-01',
          effectiveTo: '2025-06-30',
          taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE'],
        },
        {
          id: 'au-2023',
          name: 'Australia 2023-24',
          version: '1.0.0',
          jurisdiction: 'AU',
          effectiveFrom: '2023-07-01',
          effectiveTo: '2024-06-30',
          taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE'],
        },
        {
          id: 'au-2022',
          name: 'Australia 2022-23',
          version: '1.0.0',
          jurisdiction: 'AU',
          effectiveFrom: '2022-07-01',
          effectiveTo: '2023-06-30',
          taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT'],
        },
        {
          id: 'au-2021',
          name: 'Australia 2021-22',
          version: '1.0.0',
          jurisdiction: 'AU',
          effectiveFrom: '2021-07-01',
          effectiveTo: '2022-06-30',
          taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT'],
        },
      ],
    };
  }

  async calculateTax(data: {
    taxType: 'PAYGW' | 'GST' | 'SUPER' | 'FBT' | 'MEDICARE' | 'PAYGI' | 'FTC' | 'WET' | 'LCT';
    amountCents: number;
    effectiveDate: string;
    options?: {
      payPeriod?: 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY';
      claimsTaxFreeThreshold?: boolean;
      isGstInclusive?: boolean;
      grossUpType?: 1 | 2;
      medicareCategory?: 'full' | 'half' | 'exempt';
      hasPrivateHealthInsurance?: boolean;
      paygiMethod?: 'rate' | 'amount';
      instalmentRate?: number;
      instalmentAmountCents?: number;
      isVariedRate?: boolean;
      litres?: number;
      fuelType?: 'DIESEL' | 'PETROL' | 'LPG';
      ftcUseType?: 'on-road' | 'off-road';
      claimProducerRebate?: boolean;
      rebateAlreadyClaimedCents?: number;
      isFuelEfficient?: boolean;
      jurisdiction?: string;
    };
  }): Promise<{ calculation: unknown }> {
    const rates: Record<string, number> = {
      PAYGW: 0.31,
      GST: 0.1,
      SUPER: 0.115,
      FBT: 0.47,
      MEDICARE: 0.02,
      PAYGI: 0.04,
      FTC: 0.496,
      WET: 0.29,
      LCT: 0.33,
    };
    const rate = rates[data.taxType] || 0.1;
    return {
      calculation: {
        taxType: data.taxType,
        inputAmountCents: data.amountCents,
        taxAmountCents: Math.round(data.amountCents * rate),
        effectiveRate: rate,
        effectiveDate: data.effectiveDate,
      },
    };
  }

  private static readonly ALL_SPECS: import('./client').TaxSpec[] = [
    {
      id: 'au-2025',
      name: 'Australia 2025-26',
      version: '1.0.0',
      jurisdiction: 'AU',
      effectiveFrom: '2025-07-01',
      effectiveTo: null,
      taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE', 'FTC', 'WET', 'LCT'],
      rates: { gst: 0.1, super: 0.12, fbt: 0.47, medicareLevy: 0.02 },
      penaltyConfig: {
        gicAnnualRate: 0.1122,
        gicDailyRate: 0.1122 / 365,
        gicEffectiveFrom: '2026-01-01',
        ftlPenaltyUnitDollars: 330,
        ftlMaxPeriods: 5,
        sgcNominalInterestRate: 0.1,
        sgcAdminFeePerEmployeeCents: 2000,
        atoLinks: {
          gicRates: 'https://www.ato.gov.au/rates/general-interest-charge-(gic)-rates/',
          failureToLodge:
            'https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties/penalties/failure-to-lodge-on-time-penalty',
          administrativePenalties:
            'https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties',
          sgCharge:
            'https://www.ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/the-super-guarantee-charge',
          penaltiesOverview:
            'https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties',
          paymentPlans:
            'https://www.ato.gov.au/individuals-and-families/paying-the-ato/help-with-paying/payment-plans',
        },
      },
    },
    {
      id: 'au-2024',
      name: 'Australia 2024-25',
      version: '1.0.0',
      jurisdiction: 'AU',
      effectiveFrom: '2024-07-01',
      effectiveTo: '2025-06-30',
      taxTypes: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE'],
      rates: { gst: 0.1, super: 0.115, fbt: 0.47, medicareLevy: 0.02 },
      penaltyConfig: null,
    },
  ];

  async getActiveTaxSpecs(): Promise<{ specs: import('./client').TaxSpec[]; activeIds: string[] }> {
    const activeIds = this.orgSettings.activeTaxSpecIds;
    const specs =
      activeIds.length === 0
        ? DemoApiClient.ALL_SPECS
        : DemoApiClient.ALL_SPECS.filter((s) => activeIds.includes(s.id));
    return {
      specs,
      activeIds: activeIds.length === 0 ? DemoApiClient.ALL_SPECS.map((s) => s.id) : activeIds,
    };
  }

  // ============================================================================
  // Next Actions
  // ============================================================================

  async getNextActions(): Promise<{ actions: NextAction[] }> {
    return { actions: [...DEMO_NEXT_ACTIONS] };
  }

  // ============================================================================
  // Alerts
  // ============================================================================

  async listAlerts(params?: {
    severity?: string;
    acknowledged?: boolean;
    periodId?: string;
  }): Promise<{ alerts: AlertItem[] }> {
    let alerts = [...DEMO_ALERTS];
    if (params?.severity) {
      alerts = alerts.filter((a) => a.severity === params.severity);
    }
    if (params?.acknowledged !== undefined) {
      alerts = alerts.filter((a) => a.acknowledged === params.acknowledged);
    }
    if (params?.periodId) {
      alerts = alerts.filter((a) => a.periodId === params.periodId);
    }
    return { alerts };
  }

  async getAlert(id: string): Promise<{ alert: AlertItem }> {
    const alert = DEMO_ALERTS.find((a) => a.id === id);
    if (!alert) {
      throw new ApiError('Alert not found', 404);
    }
    return { alert: { ...alert } };
  }

  async acknowledgeAlert(id: string, reason: string): Promise<{ alert: AlertItem }> {
    const idx = DEMO_ALERTS.findIndex((a) => a.id === id);
    if (idx === -1) throw new ApiError('Alert not found', 404);
    DEMO_ALERTS[idx] = {
      ...DEMO_ALERTS[idx],
      acknowledged: true,
      acknowledgedAt: new Date().toISOString(),
      acknowledgedByUserId: 'demo_user_admin',
      acknowledgementReason: reason,
    };
    return { alert: { ...DEMO_ALERTS[idx] } };
  }

  // ============================================================================
  // Obligations
  // ============================================================================

  async listObligations(params?: {
    periodId?: string;
    status?: string;
  }): Promise<{ obligations: ObligationItem[] }> {
    let obligations = [...DEMO_OBLIGATIONS];
    if (params?.periodId) {
      obligations = obligations.filter((o) => o.periodId === params.periodId);
    }
    if (params?.status) {
      obligations = obligations.filter((o) => o.status === params.status);
    }
    return { obligations };
  }

  async getObligation(id: string): Promise<{ obligation: ObligationItem }> {
    const obligation = DEMO_OBLIGATIONS.find((o) => o.id === id);
    if (!obligation) {
      throw new ApiError('Obligation not found', 404);
    }
    return { obligation: { ...obligation } };
  }

  async satisfyObligation(
    id: string,
    _data: { version: number; evidencePackId?: string; notes?: string },
  ): Promise<{ obligation: ObligationItem }> {
    const idx = DEMO_OBLIGATIONS.findIndex((o) => o.id === id);
    if (idx === -1) throw new ApiError('Obligation not found', 404);
    DEMO_OBLIGATIONS[idx] = {
      ...DEMO_OBLIGATIONS[idx],
      status: 'SATISFIED',
      satisfiedAt: new Date().toISOString(),
      satisfiedByUserId: 'demo_user_admin',
      version: DEMO_OBLIGATIONS[idx].version + 1,
    };
    return { obligation: { ...DEMO_OBLIGATIONS[idx] } };
  }

  async waiveObligation(
    id: string,
    data: { reason: string; version: number },
  ): Promise<{ obligation: ObligationItem }> {
    const idx = DEMO_OBLIGATIONS.findIndex((o) => o.id === id);
    if (idx === -1) throw new ApiError('Obligation not found', 404);
    DEMO_OBLIGATIONS[idx] = {
      ...DEMO_OBLIGATIONS[idx],
      status: 'WAIVED',
      notes: data.reason,
      version: DEMO_OBLIGATIONS[idx].version + 1,
    };
    return { obligation: { ...DEMO_OBLIGATIONS[idx] } };
  }

  async createObligation(data: {
    periodId: string;
    obligationType: string;
    dueDate: string;
    amountCents: number;
    notes?: string;
  }) {
    const now = new Date().toISOString();
    const newObl: ObligationItem = {
      id: `obl-${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      periodId: data.periodId,
      obligationType: data.obligationType,
      dueDate: data.dueDate,
      amountCents: data.amountCents,
      notes: data.notes || null,
      status: 'PENDING',
      version: 1,
      satisfiedAt: null,
      satisfiedByUserId: null,
      period: null,
      createdAt: now,
      updatedAt: now,
    } as ObligationItem;
    DEMO_OBLIGATIONS.push(newObl);
    return { obligation: newObl };
  }

  async updateObligation(
    id: string,
    data: { dueDate?: string; amountCents?: number; notes?: string; version: number },
  ) {
    const idx = DEMO_OBLIGATIONS.findIndex((o) => o.id === id);
    if (idx === -1) throw new ApiError('Obligation not found', 404);
    DEMO_OBLIGATIONS[idx] = {
      ...DEMO_OBLIGATIONS[idx],
      ...(data.dueDate && { dueDate: data.dueDate }),
      ...(data.amountCents && { amountCents: data.amountCents }),
      ...(data.notes !== undefined && { notes: data.notes }),
      version: (data.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    };
    return { obligation: { ...DEMO_OBLIGATIONS[idx] } };
  }

  // ============================================================================
  // Incidents
  // ============================================================================

  async listIncidents(params?: {
    severity?: string;
    resolved?: boolean;
    incidentType?: string;
  }): Promise<{ incidents: IncidentItem[] }> {
    let incidents = [...DEMO_INCIDENTS];
    if (params?.severity) {
      incidents = incidents.filter((i) => i.severity === params.severity);
    }
    if (params?.resolved !== undefined) {
      incidents = incidents.filter((i) => (i.resolvedAt !== null) === params.resolved);
    }
    if (params?.incidentType) {
      incidents = incidents.filter((i) => i.incidentType === params.incidentType);
    }
    return { incidents };
  }

  async getIncident(id: string): Promise<{ incident: IncidentItem }> {
    const incident = DEMO_INCIDENTS.find((i) => i.id === id);
    if (!incident) {
      throw new ApiError('Incident not found', 404);
    }
    return { incident: { ...incident } };
  }

  async resolveIncident(
    id: string,
    data: { resolution: string; rootCause?: string },
  ): Promise<{ incident: IncidentItem }> {
    const idx = DEMO_INCIDENTS.findIndex((i) => i.id === id);
    if (idx === -1) throw new ApiError('Incident not found', 404);
    DEMO_INCIDENTS[idx] = {
      ...DEMO_INCIDENTS[idx],
      resolution: data.resolution,
      rootCause: data.rootCause || DEMO_INCIDENTS[idx].rootCause,
      resolvedAt: new Date().toISOString(),
      resolvedByUserId: 'demo_user_admin',
    };
    return { incident: { ...DEMO_INCIDENTS[idx] } };
  }

  async createIncident(data: {
    incidentType: string;
    severity: string;
    title: string;
    description: string;
  }) {
    const now = new Date().toISOString();
    const incident: IncidentItem = {
      id: `inc-${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      ...data,
      severity: data.severity as IncidentItem['severity'],
      affectedEntities: null,
      resolution: null,
      rootCause: null,
      resolvedAt: null,
      resolvedByUserId: null,
      createdAt: now,
      updatedAt: now,
    };
    DEMO_INCIDENTS.push(incident);
    return { incident };
  }

  // ============================================================================
  // Connectors
  // ============================================================================

  async listConnectors(): Promise<{ connectors: ConnectorInfo[] }> {
    return { connectors: [...DEMO_CONNECTORS] };
  }

  async listIntegrations(): Promise<{ integrations: Integration[] }> {
    return { integrations: [...DEMO_INTEGRATIONS] };
  }

  async getIntegration(integrationId: string): Promise<{ integration: Integration }> {
    const integration = DEMO_INTEGRATIONS.find((i) => i.id === integrationId);
    if (!integration) {
      throw new ApiError('Integration not found', 404);
    }
    return { integration: { ...integration } };
  }

  async createIntegration(data: {
    connectorType: string;
    displayName: string;
    credentialId?: string;
    settings?: Record<string, unknown>;
  }): Promise<{ integration: Integration }> {
    const integration: Integration = {
      id: `demo_integ_${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      connectorType: data.connectorType,
      displayName: data.displayName,
      status: 'PENDING_AUTHORIZATION',
      syncCount: 0,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    DEMO_INTEGRATIONS.push(integration);
    return { integration };
  }

  async updateIntegration(
    id: string,
    data: { displayName?: string; isActive?: boolean },
  ): Promise<{ integration: Integration }> {
    const idx = DEMO_INTEGRATIONS.findIndex((i) => i.id === id);
    if (idx < 0) {
      throw new ApiError('Integration not found', 404);
    }
    DEMO_INTEGRATIONS[idx] = {
      ...DEMO_INTEGRATIONS[idx],
      ...(data.displayName !== undefined && { displayName: data.displayName }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      updatedAt: new Date().toISOString(),
    };
    return { integration: { ...DEMO_INTEGRATIONS[idx] } };
  }

  async authorizeIntegration(
    _integrationId: string,
    _data: { redirectUri: string; settings?: Record<string, unknown> },
  ): Promise<{ status: string; authorizationUrl?: string; state?: string }> {
    return {
      status: 'REDIRECT',
      authorizationUrl: 'https://demo.clearcompliance.au/oauth/authorize',
      state: `demo_state_${Date.now()}`,
    };
  }

  async syncIntegration(
    _integrationId: string,
    _data?: { fromDate?: string; toDate?: string; periodId?: string },
  ): Promise<{
    syncId: string;
    status: string;
    fetchedCount: number;
    transactions: unknown[];
  }> {
    return {
      syncId: `demo_sync_${Date.now()}`,
      status: 'SUCCESS',
      fetchedCount: 12,
      transactions: [],
    };
  }

  async getSyncHistory(_integrationId: string): Promise<{ history: SyncLog[] }> {
    const logs = DEMO_SYNC_LOGS.filter((l) => l.integrationId === _integrationId);
    return { history: logs.length > 0 ? logs : [...DEMO_SYNC_LOGS] };
  }

  async disconnectIntegration(integrationId: string): Promise<void> {
    const idx = DEMO_INTEGRATIONS.findIndex((i) => i.id === integrationId);
    if (idx >= 0) {
      DEMO_INTEGRATIONS[idx] = {
        ...DEMO_INTEGRATIONS[idx],
        status: 'DISCONNECTED',
        isActive: false,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  async getIntegrationTenants(_integrationId: string): Promise<{
    tenants: Array<{ tenantId: string; tenantName: string; tenantType: string }>;
    currentTenantId: string | null;
  }> {
    return {
      tenants: [
        { tenantId: 'demo-tenant-1', tenantName: 'Demo Organisation', tenantType: 'ORGANISATION' },
      ],
      currentTenantId: 'demo-tenant-1',
    };
  }

  async selectIntegrationTenant(
    _integrationId: string,
    tenantId: string,
  ): Promise<{ success: boolean; tenantId: string }> {
    return { success: true, tenantId };
  }

  async getExternalAccounts(_integrationId: string): Promise<{
    externalAccounts: ExternalAccount[];
    mappings: AccountMapping[];
  }> {
    return {
      externalAccounts: [
        {
          internalAccountId: 'demo_acct_operating',
          externalAccountId: 'ext_acct_001',
          externalAccountName: 'Business Cheque Account',
          isActive: true,
        },
      ],
      mappings: [],
    };
  }

  async getAccountMappings(integrationId: string): Promise<{ mappings: AccountMapping[] }> {
    return { mappings: [...(DEMO_ACCOUNT_MAPPINGS.get(integrationId) || [])] };
  }

  async addAccountMapping(
    integrationId: string,
    data: {
      internalAccountId: string;
      externalAccountId: string;
      externalAccountName?: string;
    },
  ): Promise<{ mapping: AccountMapping }> {
    const mapping: AccountMapping = {
      id: `demo_mapping_${Date.now()}`,
      integrationId,
      organisationId: 'demo_org_clearcompliance_v1',
      internalAccountId: data.internalAccountId,
      externalAccountId: data.externalAccountId,
      externalAccountName: data.externalAccountName,
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const existing = DEMO_ACCOUNT_MAPPINGS.get(integrationId) || [];
    existing.push(mapping);
    DEMO_ACCOUNT_MAPPINGS.set(integrationId, existing);
    return { mapping };
  }

  async deleteAccountMapping(integrationId: string, mappingId: string): Promise<void> {
    const mappings = DEMO_ACCOUNT_MAPPINGS.get(integrationId);
    if (mappings) {
      const idx = mappings.findIndex((m) => m.id === mappingId);
      if (idx >= 0) mappings.splice(idx, 1);
    }
  }

  async getImportStats(_integrationId: string): Promise<{ stats: ImportStats }> {
    return {
      stats: {
        totalImported: 142,
        lastImportedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        lastTransactionDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      },
    };
  }

  // ============================================================================
  // Search
  // ============================================================================

  async search(
    q: string,
    _types?: string,
    _limit?: number,
  ): Promise<{ query: string; results: SearchResult[]; totalResults: number }> {
    const lower = q.toLowerCase();
    const results = DEMO_SEARCH_RESULTS.filter(
      (r) =>
        r.title.toLowerCase().includes(lower) ||
        (r.subtitle && r.subtitle.toLowerCase().includes(lower)) ||
        r.type.toLowerCase().includes(lower),
    );
    return { query: q, results, totalResults: results.length };
  }

  // ============================================================================
  // BAS
  // ============================================================================

  async prepareBas(data: {
    periodId: string;
    autoPayOnLodge?: boolean;
  }): Promise<{ basReturn: BasReturn }> {
    const period = DEMO_PERIODS.find((p) => p.id === data.periodId);
    if (period && period.status === 'ARCHIVED') {
      throw new ApiError('Cannot prepare BAS for an ARCHIVED period', 400);
    }

    const existingIdx = DEMO_BAS_RETURNS.findIndex((b) => b.periodId === data.periodId);
    if (existingIdx !== -1) {
      return { basReturn: { ...DEMO_BAS_RETURNS[existingIdx] } };
    }

    // Compute BAS values from actual ledger entries for this period
    const entries = DEMO_LEDGER_ENTRIES.filter((e) => e.periodId === data.periodId);
    const sumByType = (type: string) =>
      entries.filter((e) => e.entryType === type).reduce((s, e) => s + e.amountCents, 0);

    const paygwWithheld = sumByType('PAYGW_WITHHELD');
    const gstCollected = sumByType('GST_COLLECTED');
    const gstPaid = sumByType('GST_PAID');
    const payrollGross = sumByType('PAYROLL_GROSS') + sumByType('BANK_TRANSACTION');
    const netGst = gstCollected - gstPaid;
    const totalPayable = paygwWithheld + netGst;

    const now = new Date().toISOString();
    const pStart = period ? period.startDate.slice(0, 10) : '';
    const pEnd = period ? period.endDate.slice(0, 10) : '';

    // Gross-up GST to derive total sales/purchases (GST = 1/11 of GST-inclusive amount)
    const totalSales = gstCollected * 11;
    const totalPurchases = gstPaid * 11;

    const newBas: BasReturn = {
      id: `bas-${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      periodId: data.periodId,
      status: 'DRAFT',
      periodType: period?.periodType ?? 'QUARTERLY',
      periodStart: pStart,
      periodEnd: pEnd,
      // PAYGW
      w1TotalSalaryWagesCents: payrollGross,
      w2AmountWithheldCents: paygwWithheld,
      w3AbnWithholdingCents: 0,
      w4TotalPAYGWCents: paygwWithheld,
      w5VoluntaryAgreementCents: 0,
      // GST on Sales
      g1TotalSalesCents: totalSales,
      g2ExportSalesCents: 0,
      g3OtherGSTFreeCents: 0,
      g4InputTaxedSalesCents: 0,
      g5GSTFreeSubtotalCents: 0,
      g6TotalSalesSubjectCents: totalSales,
      g7AdjustmentsCents: 0,
      g8TotalSalesAfterAdjCents: totalSales,
      g9ExportWithGSTCents: 0,
      label1AGSTOnSalesCents: gstCollected,
      // GST on Purchases
      g10CapitalPurchasesCents: 0,
      g11NonCapitalPurchasesCents: totalPurchases,
      g12TotalPurchasesCents: totalPurchases,
      g13InputTaxedPurchasesCents: 0,
      g14SubtotalPurchasesCents: 0,
      g15PrivateUsePurchasesCents: 0,
      g16SubtotalPurchases2Cents: 0,
      g17TotalPurchasesSubjectCents: totalPurchases,
      g18AdjustmentsPurchCents: 0,
      g19TotalPurchasesAfterAdjCents: totalPurchases,
      g20PurchasesGSTCents: 0,
      label1BGSTPurchasesCents: gstPaid,
      // PAYG Instalment (correct ATO mapping)
      t1InstalmentIncomeCents: 0,
      t2InstalmentRateBasisPts: 0,
      t3VariedRateBasisPts: 0,
      t4ReasonCode: null,
      t7AtoAmountCents: 0,
      t8EstimatedTaxCents: 0,
      t9VariedAmountCents: 0,
      t11CalculatedCents: 0,
      label5APayableCents: 0,
      // FBT Instalment
      f1AtoInstalmentCents: 0,
      f2EstimatedTotalFBTCents: 0,
      f3VariedAmountCents: 0,
      f4ReasonCode: null,
      // PAYG Credits — Label 4 (Division 18)
      label4PaygCreditCents: 0,
      // Credits
      label5AInstalmentCreditCents: 0,
      label5BVariationCreditCents: 0,
      label6ADeferredInstalmentCents: 0,
      label6BDeferredCreditCents: 0,
      // Other taxes
      label1CNetWETPayableCents: 0,
      label7CEligibleLitres: 0,
      label7DFuelTaxCreditCents: 0,
      label7ALCTPayableCents: 0,
      label7BLCTRefundableCents: 0,
      // Totals
      gstPayableCents: netGst,
      totalPayableCents: totalPayable,
      fieldMapping: null,
      autoPayOnLodge: data.autoPayOnLodge ?? true,
      lodgedAt: null,
      lodgedByUserId: null,
      atoReferenceNumber: null,
      paymentDueDate: null,
      paidAt: null,
      paymentEntryIds: [],
      createdAt: now,
      updatedAt: now,
    };
    DEMO_BAS_RETURNS.push(newBas);
    return { basReturn: newBas };
  }

  async lodgeBas(
    basId: string,
    _data?: { autoPayOnLodge?: boolean },
  ): Promise<{ basReturn: BasReturn }> {
    // Mirror server-side guard: BAS must be DRAFT to lodge
    const existing = DEMO_BAS_RETURNS.find((b) => b.id === basId);
    if (existing && existing.status !== 'DRAFT') {
      throw new ApiError(`Cannot lodge BAS with status ${existing.status} (must be DRAFT)`, 400);
    }

    const idx = DEMO_BAS_RETURNS.findIndex((b) => b.id === basId);
    if (idx !== -1) {
      const atoRef = `BAS-${DEMO_BAS_RETURNS[idx].periodEnd.slice(0, 4)}Q${Math.ceil(new Date(DEMO_BAS_RETURNS[idx].periodEnd).getMonth() / 3)}-${String(Math.floor(Math.random() * 90000) + 10000)}`;
      DEMO_BAS_RETURNS[idx] = {
        ...DEMO_BAS_RETURNS[idx],
        status: 'LODGED',
        lodgedAt: new Date().toISOString(),
        lodgedByUserId: 'demo_user_admin',
        atoReferenceNumber: atoRef,
        updatedAt: new Date().toISOString(),
      };
      // Satisfy only BAS_LODGMENT obligations for this period (not SUPER, PAYGW, etc.)
      const periodId = DEMO_BAS_RETURNS[idx].periodId;
      DEMO_OBLIGATIONS.forEach((obl, i) => {
        if (
          obl.periodId === periodId &&
          obl.obligationType === 'BAS_LODGMENT' &&
          (obl.status === 'PENDING' || obl.status === 'OVERDUE')
        ) {
          DEMO_OBLIGATIONS[i] = {
            ...obl,
            status: 'SATISFIED',
            satisfiedAt: new Date().toISOString(),
            satisfiedByUserId: 'demo_user_admin',
            notes: `BAS lodged — ATO Ref: ${atoRef}`,
            version: obl.version + 1,
          };
        }
      });
      return { basReturn: { ...DEMO_BAS_RETURNS[idx] } };
    }
    const fallback: BasReturn = {
      ...DEMO_BAS_RETURNS[0],
      id: basId,
      status: 'LODGED',
      lodgedAt: new Date().toISOString(),
    };
    DEMO_BAS_RETURNS.push(fallback);
    return { basReturn: fallback };
  }

  async listBasReturns(_periodId?: string): Promise<{ basReturns: BasReturn[] }> {
    if (_periodId) {
      const filtered = DEMO_BAS_RETURNS.filter((b) => b.periodId === _periodId);
      return { basReturns: filtered };
    }
    return { basReturns: [...DEMO_BAS_RETURNS] };
  }

  async getBasReturn(basId: string): Promise<{ basReturn: BasReturn }> {
    const basReturn = DEMO_BAS_RETURNS.find((b) => b.id === basId);
    if (!basReturn) {
      throw new ApiError('BAS return not found', 404);
    }
    return { basReturn: { ...basReturn } };
  }

  async confirmAtoLodgment(
    basId: string,
    data: { atoReferenceNumber: string },
  ): Promise<{ basReturn: BasReturn }> {
    const idx = DEMO_BAS_RETURNS.findIndex((b) => b.id === basId);
    if (idx === -1) throw new ApiError('BAS return not found', 404);
    DEMO_BAS_RETURNS[idx] = {
      ...DEMO_BAS_RETURNS[idx],
      atoReferenceNumber: data.atoReferenceNumber,
      updatedAt: new Date().toISOString(),
    };
    return { basReturn: { ...DEMO_BAS_RETURNS[idx] } };
  }

  async updateBasAdjustments(
    basId: string,
    overrides: Record<string, number | string>,
  ): Promise<{ basReturn: BasReturn }> {
    const idx = DEMO_BAS_RETURNS.findIndex((b) => b.id === basId);
    if (idx === -1) throw new ApiError('BAS return not found', 404);
    DEMO_BAS_RETURNS[idx] = {
      ...DEMO_BAS_RETURNS[idx],
      ...overrides,
      updatedAt: new Date().toISOString(),
    };
    return { basReturn: { ...DEMO_BAS_RETURNS[idx] } };
  }

  async getBasWorkflowStatus(periodId?: string) {
    const periods = DEMO_PERIODS.filter((p) => p.status === 'OPEN' || p.status === 'LOCKED').sort(
      (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
    );
    const period = periodId ? (periods.find((p) => p.id === periodId) ?? periods[0]) : periods[0];
    const bas = period ? DEMO_BAS_RETURNS.find((b) => b.periodId === period.id) : null;
    const connected = DEMO_INTEGRATIONS.filter((i) => i.status === 'CONNECTED');
    const hasIntegrations = connected.length > 0;
    const hasSynced = hasIntegrations && !!period;
    const hasBasPrepared = !!bas;
    const hasBasLodged = bas?.status === 'LODGED' || bas?.status === 'PAID';

    const s1 =
      hasIntegrations && hasSynced
        ? ('complete' as const)
        : hasIntegrations
          ? ('current' as const)
          : ('pending' as const);
    const s2 =
      s1 !== 'complete'
        ? ('pending' as const)
        : period
          ? ('complete' as const)
          : ('pending' as const);
    const s3 = s2 !== 'complete' ? ('pending' as const) : ('complete' as const);
    const s4 =
      s3 !== 'complete'
        ? ('pending' as const)
        : hasBasLodged
          ? ('complete' as const)
          : hasBasPrepared
            ? ('current' as const)
            : ('pending' as const);
    const s5 =
      s4 !== 'complete'
        ? ('pending' as const)
        : hasBasLodged
          ? ('complete' as const)
          : ('current' as const);

    return {
      workflowStatus: {
        readiness: hasBasLodged
          ? ('COMPLETE' as const)
          : hasBasPrepared
            ? ('READY' as const)
            : hasIntegrations
              ? ('IN_PROGRESS' as const)
              : ('NOT_STARTED' as const),
        periodId: period?.id ?? null,
        period: period
          ? {
              id: period.id,
              periodType: period.periodType,
              startDate: period.startDate,
              endDate: period.endDate,
              status: period.status,
            }
          : null,
        integrations: {
          connectedCount: connected.length,
          hasSynced,
          entryCount: period ? 25 : 0,
        },
        ledger: {
          entryCount: period ? 25 : 0,
          totalDebitsCents: period ? 1250000 : 0,
          totalCreditsCents: period ? 980000 : 0,
        },
        allocation: period
          ? {
              totalExpectedCents: 350000,
              totalAllocatedCents: 350000,
              totalGapCents: 0,
              isComplete: true,
            }
          : null,
        reconciliation: {
          status: period ? ('BALANCED' as const) : ('NOT_RUN' as const),
          totalVarianceCents: 0,
          topVariances: [],
        },
        bas: bas
          ? {
              id: bas.id,
              status: bas.status,
              totalPayableCents: bas.totalPayableCents,
              gstPayableCents: bas.gstPayableCents,
              w4TotalPAYGWCents: bas.w4TotalPAYGWCents,
              label1AGSTOnSalesCents: bas.label1AGSTOnSalesCents,
              label1BGSTPurchasesCents: bas.label1BGSTPurchasesCents,
              label5APayableCents: bas.label5APayableCents,
              atoReferenceNumber: bas.atoReferenceNumber ?? null,
            }
          : null,
        obligation: null,
        steps: [
          { status: s1, detail: s1 === 'complete' ? 'Synced' : 'Pending' },
          { status: s2, detail: s2 === 'complete' ? 'Reviewed' : 'Pending' },
          { status: s3, detail: s3 === 'complete' ? 'Balanced' : 'Pending' },
          {
            status: s4,
            detail: s4 === 'complete' ? 'Accepted' : s4 === 'current' ? 'Review BAS' : 'Pending',
          },
          {
            status: s5,
            detail: s5 === 'complete' ? 'Lodged' : s5 === 'current' ? 'Ready to lodge' : 'Pending',
          },
        ] as any,
      },
    };
  }

  async deleteBasReturn(id: string) {
    const idx = DEMO_BAS_RETURNS.findIndex((b) => b.id === id);
    if (idx !== -1) {
      const periodId = DEMO_BAS_RETURNS[idx].periodId;
      DEMO_BAS_RETURNS.splice(idx, 1);
      // Revert any obligations that were satisfied via this BAS back to PENDING
      DEMO_OBLIGATIONS.forEach((obl, i) => {
        if (obl.periodId === periodId && obl.status === 'SATISFIED') {
          DEMO_OBLIGATIONS[i] = {
            ...obl,
            status: 'PENDING',
            satisfiedAt: null,
            satisfiedByUserId: null,
            version: obl.version + 1,
          };
        }
      });
    }
    return { success: true };
  }

  // ============================================================================
  // Audit
  // ============================================================================

  async listAuditLogs(_params?: {
    entityType?: string;
    entityId?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ auditLogs: AuditLogItem[] }> {
    let logs = [...DEMO_AUDIT_LOGS];
    if (_params?.entityType) {
      logs = logs.filter((l) => l.entityType === _params.entityType);
    }
    if (_params?.entityId) {
      logs = logs.filter((l) => l.entityId === _params.entityId);
    }
    const offset = _params?.offset || 0;
    const limit = _params?.limit || logs.length;
    logs = logs.slice(offset, offset + limit);
    return { auditLogs: logs };
  }

  async verifyAuditChain(): Promise<AuditChainVerification> {
    return { ...DEMO_AUDIT_CHAIN_VERIFICATION };
  }

  async downloadAuditLogCsv(filters?: { entityType?: string; entityId?: string }): Promise<void> {
    let logs = [...DEMO_AUDIT_LOGS];
    if (filters?.entityType) {
      logs = logs.filter((l) => l.entityType === filters.entityType);
    }
    if (filters?.entityId) {
      logs = logs.filter((l) => l.entityId === filters.entityId);
    }

    const escapeCsv = (val: string): string => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };

    const headers = ['Timestamp', 'User', 'Action', 'Entity Type', 'Entity ID', 'Details'];
    const rows = logs.map((log) => {
      const details = log.changes || log.metadata || '';
      return [
        escapeCsv(log.createdAt),
        escapeCsv(log.actorUserId || 'System'),
        escapeCsv(log.action),
        escapeCsv(log.entityType),
        escapeCsv(log.entityId),
        escapeCsv(typeof details === 'string' ? details : JSON.stringify(details)),
      ].join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // ============================================================================
  // AI
  // ============================================================================

  async aiConsent(): Promise<{ consented: boolean; notice: string; message: string }> {
    return {
      consented: true,
      notice:
        'This feature sends your business’s identified financial information (account balances, ' +
        'BAS/period figures and ledger context) plus any text you type to an AI service hosted ' +
        'outside Australia (Anthropic, USA). This is not de-identified. By using AI features, you ' +
        'consent to this cross-border disclosure in accordance with Australian Privacy Principle 8.',
      message: 'Cross-border AI data disclosure consent recorded.',
    };
  }

  async aiChat(_data: { message: string; sessionId?: string }): Promise<AiChatResponse> {
    const q = _data.message.toLowerCase();
    let content: string;

    if (q.includes('gst') && (q.includes('liab') || q.includes('owe') || q.includes('amount'))) {
      content =
        'Based on your demo data, ClearCompliance Demo Pty Ltd has $4,545 in GST collected across the current period. After deducting $1,818 in GST credits (input tax), your estimated net GST liability is approximately **$2,727**. This would be reported at labels G1 and 1A on your BAS.\n\nRemember: GST is reported on a cash or accrual basis depending on your accounting method. Check your BAS page for the full breakdown.';
    } else if (q.includes('gst')) {
      content =
        'GST (Goods and Services Tax) is a 10% broad-based consumption tax on most goods and services in Australia. Key points for your organisation:\n\n- **GST collected** on sales is reported at BAS label 1A (G1)\n- **GST paid** on purchases is claimed as input tax credits at label 1B (G11)\n- **Net GST** = GST collected minus input tax credits\n- BAS is lodged quarterly (or monthly if turnover > $20M)\n- Due 28 days after the end of each quarter\n\nYour demo data shows $4,545 collected and $1,818 in credits across open periods.';
    } else if (q.includes('paygw') || q.includes('payg w') || q.includes('withholding')) {
      content =
        "PAYGW (Pay As You Go Withholding) is the tax your organisation withholds from employee wages and remits to the ATO. ClearCompliance calculates PAYGW using the ATO-published NAT 1004 Schedule 1 coefficient tables.\n\nFor your demo data:\n- **Gross wages** this period: $125,000\n- **PAYGW withheld**: $38,750 (effective rate ~31%)\n- Reported at BAS labels W1 (gross) and W2 (withheld)\n\nPAYGW is remitted to the ATO via your BAS. Ensure you're using the correct tax-free threshold based on each employee's TFN declaration.";
    } else if (q.includes('super') || q.includes('superannuation') || q.includes('sgc')) {
      content =
        "Super Guarantee (SG) requires employers to pay a minimum percentage of each eligible employee's ordinary time earnings (OTE) into their nominated super fund.\n\n**Current rate**: 11.5% (FY 2025-26)\n**Your demo estimate**: $14,375 on $125,000 gross wages\n\n**Key dates**:\n- Q1 (Jul-Sep): due 28 October\n- Q2 (Oct-Dec): due 28 January\n- Q3 (Jan-Mar): due 28 April\n- Q4 (Apr-Jun): due 28 July\n\nLate payments attract the Super Guarantee Charge (SGC) which is not tax-deductible. The Obligations page tracks your super due dates.";
    } else if (
      q.includes('bas') &&
      (q.includes('due') || q.includes('when') || q.includes('date') || q.includes('deadline'))
    ) {
      content =
        'BAS lodgment due dates for quarterly lodgers:\n\n| Quarter | Period | Due Date |\n|---------|--------|----------|\n| Q1 | Jul - Sep | 28 October |\n| Q2 | Oct - Dec | 28 February |\n| Q3 | Jan - Mar | 28 April |\n| Q4 | Apr - Jun | 28 August |\n\nIf you lodge through a registered tax agent, you may get an extended due date. Monthly lodgers must lodge by the 21st of the following month.\n\nCheck the **Obligations** page for your personalised due dates and reminders.';
    } else if (q.includes('bas')) {
      content =
        'The Business Activity Statement (BAS) is how your organisation reports and pays GST, PAYGW, and other tax obligations to the ATO.\n\nYour demo BAS includes:\n- **1A (G1)**: GST on sales — $4,545\n- **1B (G11)**: GST on purchases — $1,818\n- **W1**: Total gross wages — $125,000\n- **W2**: PAYGW withheld — $38,750\n\nUse the **BAS** page to prepare, review adjustments, lodge, and record payment. ClearCompliance supports 14 manual override fields (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B, 6A/6B, 7C).';
    } else if (q.includes('fbt') || q.includes('fringe benefit')) {
      content =
        "Fringe Benefits Tax (FBT) applies to non-cash benefits provided to employees (e.g., company cars, gym memberships, entertainment).\n\n**Current FBT rate**: 47%\n**FBT year**: 1 April to 31 March\n**Lodgment due**: 21 May (or 25 June via tax agent)\n\n**Gross-up rates**:\n- Type 1 (GST credits available): 2.0802\n- Type 2 (no GST credits): 1.8868\n\nClearCompliance's tax calculator on the **Tax** page can compute FBT liability for both Type 1 and Type 2 benefits.";
    } else if (q.includes('anomal') || q.includes('unusual') || q.includes('outlier')) {
      content =
        'ClearCompliance uses **Z-score statistical analysis** to detect anomalies in your PAYGW rates and GST amounts across periods.\n\n**How it works**:\n1. Calculate the mean and standard deviation across your locked periods\n2. Compute a Z-score for each period (how many std deviations from the mean)\n3. Flag periods with |Z| > 2.0 as anomalies\n\nYou need at least 3 locked periods for meaningful analysis (6+ recommended). Run a scan from the **Anomaly Detection** tab to check your data.\n\nCurrent demo data shows 1 anomaly: an unusually high PAYGW rate in Q2 (Z-score: 2.41).';
    } else if (q.includes('evidence') || q.includes('audit trail') || q.includes('hash')) {
      content =
        "ClearCompliance maintains a **cryptographic audit trail** using SHA-256 hash chains:\n\n1. Every action (create, update, delete) generates an AuditLog entry\n2. Each entry's hash includes the previous entry's hash — forming a tamper-evident chain\n3. If any entry is modified, the chain breaks and verification fails\n\n**Evidence Packs** are generated from locked periods and include:\n- All ledger entries with individual file hashes\n- Period metadata and snapshot data\n- A manifest.json with the root hash\n- Downloadable as a ZIP archive\n\nUse the **Evidence** page to generate packs, and the **Audit** page to verify chain integrity.";
    } else if (q.includes('help') || q.includes('what can') || q.includes('how do')) {
      content =
        'I can help you with questions about your tax compliance obligations. Here are some things you can ask:\n\n- **GST**: "What\'s my GST liability?", "How is GST calculated?"\n- **PAYGW**: "How much PAYGW was withheld?", "What are the PAYGW rates?"\n- **Super**: "What\'s the current super rate?", "When is super due?"\n- **BAS**: "When is my BAS due?", "What fields are on the BAS?"\n- **FBT**: "How is FBT calculated?", "What are the gross-up rates?"\n- **Anomalies**: "How does anomaly detection work?"\n- **Evidence**: "How does the audit trail work?"\n\nIn production, responses are powered by Claude AI with full access to your organisation\'s data for personalised analysis.';
    } else {
      content = `Thank you for your question about "${_data.message.slice(0, 80)}". Here's what I can tell you based on your demo organisation data:\n\nClearCompliance Demo Pty Ltd currently has:\n- **3 open periods** with active ledger entries\n- **$125,000** in gross payroll this quarter\n- **$38,750** PAYGW withheld (~31% effective rate)\n- **$4,545** GST collected, **$1,818** in input credits\n- **$14,375** estimated super guarantee obligation\n\nFor more specific analysis, try asking about GST liability, PAYGW rates, super guarantee, BAS due dates, FBT, anomaly detection, or evidence packs.\n\n*In production, this assistant has full access to your real-time organisation data and is powered by Claude AI for detailed, contextual answers.*`;
    }

    return {
      role: 'assistant',
      content,
      sessionId: _data.sessionId || `demo_session_${Date.now()}`,
    };
  }

  async aiChatHistory(
    sessionId: string,
  ): Promise<{ messages: AiChatMessage[]; sessionId: string }> {
    return { messages: [...DEMO_AI_CHAT_HISTORY], sessionId };
  }

  async aiSearch(query: string): Promise<AiSearchResponse> {
    return {
      query,
      interpretation: `Searching for entries matching "${query}"`,
      results: DEMO_LEDGER_ENTRIES.slice(0, 5).map((e) => ({
        id: e.id,
        entryType: e.entryType,
        amountCents: e.amountCents,
        description: e.description,
      })),
    };
  }

  async aiCategorize(_data: {
    description: string;
    amountCents: number;
    date: string;
    reference?: string;
  }): Promise<AiCategorizeResponse> {
    return {
      entryType: 'PAYROLL_GROSS',
      confidence: 0.85,
      reasoning:
        'Based on the description and amount, this appears to be a payroll-related transaction. In demo mode, categorisation uses a static response.',
      suggestedAccountCode: 'OPERATING',
    };
  }

  async aiListAnomalies(acknowledged?: boolean): Promise<{ anomalies: AiAnomaly[] }> {
    let anomalies = [...DEMO_AI_ANOMALIES];
    if (acknowledged !== undefined) {
      anomalies = anomalies.filter((a) => a.acknowledged === acknowledged);
    }
    return { anomalies };
  }

  async aiScanAnomalies(): Promise<AiAnomalyScanResult> {
    return {
      periodsAnalyzed: DEMO_PERIODS.length,
      anomalies: [...DEMO_AI_ANOMALIES],
      message: `Scanned ${DEMO_PERIODS.length} periods. Found ${DEMO_AI_ANOMALIES.length} anomalies.`,
    };
  }

  async aiAcknowledgeAnomaly(id: string): Promise<{ anomaly: AiAnomaly }> {
    const idx = DEMO_AI_ANOMALIES.findIndex((a) => a.id === id);
    if (idx === -1) throw new ApiError('Anomaly not found', 404);
    DEMO_AI_ANOMALIES[idx] = { ...DEMO_AI_ANOMALIES[idx], acknowledged: true };
    return { anomaly: { ...DEMO_AI_ANOMALIES[idx] } };
  }

  async aiForecast(): Promise<AiForecastResponse> {
    return { ...DEMO_AI_FORECAST };
  }

  // ============================================================================
  // ClearLearn
  // ============================================================================

  async listCourses(category?: string): Promise<{ courses: LearnCourse[] }> {
    let courses = [...DEMO_LEARN_COURSES];
    if (category) {
      courses = courses.filter((c) => c.category === category);
    }
    return { courses };
  }

  async getCourse(slug: string): Promise<{ course: LearnCourse }> {
    const course = DEMO_LEARN_COURSES.find((c) => c.slug === slug);
    if (!course) {
      throw new ApiError('Course not found', 404);
    }
    return { course: { ...course } };
  }

  async getLesson(
    courseSlug: string,
    lessonSlug: string,
  ): Promise<{ lesson: LearnLesson; course: LearnCourse }> {
    const course = DEMO_LEARN_COURSES.find((c) => c.slug === courseSlug);
    if (!course) {
      throw new ApiError('Course not found', 404);
    }
    const lesson = course.lessons?.find((l) => l.slug === lessonSlug);
    if (!lesson) {
      throw new ApiError('Lesson not found', 404);
    }
    return { lesson: { ...lesson }, course: { ...course } };
  }

  async getCourseProgress(courseId: string): Promise<{ progress: CourseProgressSummary }> {
    const progress = DEMO_COURSE_PROGRESS_SUMMARIES.find((p) => p.courseId === courseId);
    if (!progress) {
      return {
        progress: {
          courseId,
          totalLessons: 0,
          completedLessons: 0,
          percentComplete: 0,
          lessonProgress: [],
        },
      };
    }
    return { progress: { ...progress } };
  }

  async updateLessonProgress(data: {
    courseId: string;
    lessonId: string;
    status: 'IN_PROGRESS' | 'COMPLETED';
    quizScore?: number;
    timeSpentMinutes?: number;
  }): Promise<{ progress: LearnProgress; certificate: LearnCertificate | null }> {
    const progress: LearnProgress = {
      id: `demo_prog_${Date.now()}`,
      userId: 'demo_user_admin',
      organisationId: 'demo_org_clearcompliance_v1',
      courseId: data.courseId,
      lessonId: data.lessonId,
      status: data.status,
      quizScore: data.quizScore || null,
      completedAt: data.status === 'COMPLETED' ? new Date().toISOString() : null,
      timeSpentMinutes: data.timeSpentMinutes || 0,
    };

    // Update course progress summary (replace element, don't mutate)
    if (data.status === 'COMPLETED') {
      const sumIdx = DEMO_COURSE_PROGRESS_SUMMARIES.findIndex((p) => p.courseId === data.courseId);
      if (sumIdx !== -1) {
        const summary = DEMO_COURSE_PROGRESS_SUMMARIES[sumIdx];
        const alreadyCompleted = summary.lessonProgress.some(
          (lp) => lp.lessonId === data.lessonId && lp.status === 'COMPLETED',
        );
        const newCompleted = alreadyCompleted
          ? summary.completedLessons
          : Math.min(summary.completedLessons + 1, summary.totalLessons);
        DEMO_COURSE_PROGRESS_SUMMARIES[sumIdx] = {
          ...summary,
          completedLessons: newCompleted,
          percentComplete: Math.round((newCompleted / summary.totalLessons) * 100),
          lessonProgress: [...summary.lessonProgress, progress],
        };
      }
    }

    return { progress, certificate: null };
  }

  async listCertificates(): Promise<{ certificates: LearnCertificate[] }> {
    return { certificates: [...DEMO_LEARN_CERTIFICATES] };
  }

  async seedCourses(): Promise<{ seeded: number }> {
    return { seeded: DEMO_LEARN_COURSES.length };
  }

  // ============================================================================
  // Demo Data Management
  // ============================================================================

  async listDemoDatasets(): Promise<{ datasets: DemoDataset[] }> {
    return { datasets: [...DEMO_DATASETS] };
  }

  async resetDemoData(dataset: string): Promise<DemoResetResult> {
    // Restore all mutated module-level arrays to pristine state
    const restore = <T>(target: T[], source: T[]) => {
      target.length = 0;
      target.push(...JSON.parse(JSON.stringify(source)));
    };
    restore(DEMO_ACCOUNTS, PRISTINE_ACCOUNTS);
    restore(DEMO_ALERTS, PRISTINE_ALERTS);
    restore(DEMO_OBLIGATIONS, PRISTINE_OBLIGATIONS);
    restore(DEMO_BAS_RETURNS, PRISTINE_BAS_RETURNS);
    restore(DEMO_INTEGRATIONS, PRISTINE_INTEGRATIONS);
    restore(DEMO_INCIDENTS, PRISTINE_INCIDENTS);
    restore(DEMO_AI_ANOMALIES, PRISTINE_AI_ANOMALIES);
    restore(DEMO_PAYTO_AGREEMENTS, PRISTINE_PAYTO_AGREEMENTS);
    restore(DEMO_USERS, PRISTINE_USERS);
    restore(DEMO_REGULATOR_TOKENS, PRISTINE_REGULATOR_TOKENS);
    restore(DEMO_AGENT_CLIENTS, PRISTINE_AGENT_CLIENTS);
    restore(DEMO_COURSE_PROGRESS_SUMMARIES, PRISTINE_COURSE_PROGRESS);
    DEMO_ACCOUNT_MAPPINGS.clear();

    // Restore allocation results (Record, not array)
    for (const key of Object.keys(DEMO_ALLOCATION_RESULTS)) {
      delete DEMO_ALLOCATION_RESULTS[key];
    }
    Object.assign(DEMO_ALLOCATION_RESULTS, JSON.parse(JSON.stringify(PRISTINE_ALLOCATION_RESULTS)));

    // Reset periods and ledger (now module-level, use restore helper)
    restore(DEMO_PERIODS, PRISTINE_PERIODS);
    restore(DEMO_LEDGER_ENTRIES, PRISTINE_LEDGER_ENTRIES);

    // Reset remaining instance-level state
    this.orgSettings = { ...DemoApiClient.DEFAULT_SETTINGS };
    this.reconciledPeriods.clear();
    localStorage.removeItem(DemoApiClient.SETTINGS_KEY);

    // Trim data based on selected dataset
    const isStarter = dataset === 'starter';
    const isFull = dataset === 'full-compliance';

    if (isStarter) {
      // Minimal setup: only OPEN periods, empty ledger, no BAS/obligations/alerts
      for (let i = DEMO_PERIODS.length - 1; i >= 0; i--) {
        if (DEMO_PERIODS[i].status !== 'OPEN') DEMO_PERIODS.splice(i, 1);
      }
      DEMO_LEDGER_ENTRIES.length = 0;
      DEMO_BAS_RETURNS.length = 0;
      DEMO_OBLIGATIONS.length = 0;
      DEMO_ALERTS.length = 0;
      DEMO_INCIDENTS.length = 0;
      DEMO_INTEGRATIONS.length = 0;
      DEMO_AI_ANOMALIES.length = 0;
      DEMO_COURSE_PROGRESS_SUMMARIES.length = 0;
      for (const key of Object.keys(DEMO_ALLOCATION_RESULTS)) {
        delete DEMO_ALLOCATION_RESULTS[key];
      }
    } else if (!isFull) {
      // Active business: keep 4 most recent periods + matching data
      DEMO_PERIODS.sort(
        (a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
      );
      const keepPeriodIds = new Set(DEMO_PERIODS.slice(0, 4).map((p) => p.id));
      for (let i = DEMO_PERIODS.length - 1; i >= 0; i--) {
        if (!keepPeriodIds.has(DEMO_PERIODS[i].id)) DEMO_PERIODS.splice(i, 1);
      }
      for (let i = DEMO_LEDGER_ENTRIES.length - 1; i >= 0; i--) {
        if (!keepPeriodIds.has(DEMO_LEDGER_ENTRIES[i].periodId)) DEMO_LEDGER_ENTRIES.splice(i, 1);
      }
      // Trim BAS to kept periods
      for (let i = DEMO_BAS_RETURNS.length - 1; i >= 0; i--) {
        if (!keepPeriodIds.has(DEMO_BAS_RETURNS[i].periodId)) {
          DEMO_BAS_RETURNS.splice(i, 1);
        }
      }
      // Trim allocation results to kept periods
      for (const key of Object.keys(DEMO_ALLOCATION_RESULTS)) {
        if (!keepPeriodIds.has(key)) delete DEMO_ALLOCATION_RESULTS[key];
      }
      DEMO_OBLIGATIONS.splice(4);
      DEMO_ALERTS.splice(3);
      DEMO_INCIDENTS.length = 0;
      DEMO_AI_ANOMALIES.length = 0;
      DEMO_INTEGRATIONS.splice(2);
      DEMO_COURSE_PROGRESS_SUMMARIES.length = 0;
    }
    // full-compliance: keep all pristine data as-is

    return {
      dataset,
      cleaned: true,
      seeded: {
        organisation: true,
        users: isFull ? 5 : isStarter ? 1 : 2,
        accounts: DEMO_ACCOUNTS.length,
        periods: DEMO_PERIODS.length,
        ledgerEntries: DEMO_LEDGER_ENTRIES.length,
        obligations: DEMO_OBLIGATIONS.length,
        alerts: DEMO_ALERTS.length,
        incidents: DEMO_INCIDENTS.length,
        basReturns: DEMO_BAS_RETURNS.length,
        connectorIntegrations: DEMO_INTEGRATIONS.length,
        aiAnomalies: DEMO_AI_ANOMALIES.length,
        courses: isFull ? DEMO_LEARN_COURSES.length : 0,
      },
    };
  }

  // ============================================================================
  // Regulator Tokens
  // ============================================================================

  async listRegulatorTokens(): Promise<{ tokens: RegulatorToken[] }> {
    return { tokens: [...DEMO_REGULATOR_TOKENS] };
  }

  async issueRegulatorToken(data: {
    name: string;
    expiryDays?: number;
  }): Promise<{ token: RegulatorToken & { plaintext: string }; warning: string }> {
    const expiryDays = data.expiryDays || 90;
    const now = new Date().toISOString();
    const newToken: RegulatorToken & { plaintext: string } = {
      id: `demo_regtoken_${Date.now()}`,
      name: data.name,
      issuedByUserId: 'demo_user_admin',
      issuedAt: now,
      expiresAt: new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString(),
      revokedAt: null,
      lastUsedAt: null,
      useCount: 0,
      isValid: true,
      plaintext: 'demo_regulator_token_plaintext_value',
    };
    DEMO_REGULATOR_TOKENS.push(newToken);
    return {
      token: newToken,
      warning: 'Store this token securely. It will not be shown again.',
    };
  }

  async revokeRegulatorToken(tokenId: string): Promise<void> {
    const idx = DEMO_REGULATOR_TOKENS.findIndex((t) => t.id === tokenId);
    if (idx !== -1) {
      DEMO_REGULATOR_TOKENS[idx] = {
        ...DEMO_REGULATOR_TOKENS[idx],
        isValid: false,
        revokedAt: new Date().toISOString(),
      };
    }
  }

  // ============================================================================
  // PayTo
  // ============================================================================

  async listPayToAgreements(): Promise<{ agreements: PayToAgreement[] }> {
    return { agreements: [...DEMO_PAYTO_AGREEMENTS] };
  }

  async createPayToAgreement(data: {
    provider: string;
    debtorName: string;
    debtorBSB: string;
    debtorAccountNumber: string;
    maxAmountCents: number;
    frequency?: string;
  }): Promise<{ agreement: PayToAgreement }> {
    const now = new Date().toISOString();
    const agreement: PayToAgreement = {
      id: `demo_payto_${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      provider: data.provider,
      debtorName: data.debtorName,
      debtorBSB: data.debtorBSB,
      debtorAccountNumber: data.debtorAccountNumber,
      maxAmountCents: data.maxAmountCents,
      mandateId: `PAYTO-MOCK-${Date.now()}`,
      status: 'ACTIVE',
      frequency: data.frequency || 'QUARTERLY',
      createdAt: now,
      updatedAt: now,
    } as PayToAgreement;
    DEMO_PAYTO_AGREEMENTS.push(agreement);
    return { agreement };
  }

  async updatePayToAgreement(
    id: string,
    data: { status: string },
  ): Promise<{ agreement: PayToAgreement }> {
    const idx = DEMO_PAYTO_AGREEMENTS.findIndex((a) => a.id === id);
    if (idx >= 0) {
      DEMO_PAYTO_AGREEMENTS[idx] = {
        ...DEMO_PAYTO_AGREEMENTS[idx],
        ...data,
        updatedAt: new Date().toISOString(),
      };
      return { agreement: { ...DEMO_PAYTO_AGREEMENTS[idx] } };
    }
    return { agreement: { ...DEMO_PAYTO_AGREEMENTS[0], id, ...data } };
  }

  async submitPayToPayment(
    agreementId: string,
    data: { basReturnId: string; amountCents: number },
  ): Promise<{ payment: PayToPayment }> {
    const now = new Date().toISOString();
    const payment: PayToPayment = {
      id: `demo_payto_payment_${Date.now()}`,
      organisationId: 'demo_org_clearcompliance_v1',
      agreementId,
      basReturnId: data.basReturnId,
      amountCents: data.amountCents,
      status: 'SETTLED',
      paymentRef: `PAY-DEMO-${Date.now()}`,
      submittedAt: now,
      settledAt: now,
      failedReason: null,
      createdAt: now,
      updatedAt: now,
    };
    DEMO_PAYTO_PAYMENTS.push(payment);
    return { payment };
  }

  async listPayToPayments(): Promise<{ payments: PayToPayment[] }> {
    return { payments: [...DEMO_PAYTO_PAYMENTS] };
  }

  // ============================================================================
  // Trust Accounts
  // ============================================================================

  async getTrustAccounts(): Promise<{ accounts: TrustAccount[] }> {
    return { accounts: [...DEMO_TRUST_ACCOUNTS] };
  }

  async getTrustAccountSummary(): Promise<{ summary: TrustAccountSummary }> {
    return { summary: { ...DEMO_TRUST_SUMMARY } };
  }

  async fundTrustAccount(data: {
    accountId: string;
    amountCents: number;
    description?: string;
    periodId: string;
  }): Promise<{ entry: unknown }> {
    // Update trust summary balances (create new object to break reference)
    Object.assign(DEMO_TRUST_SUMMARY, {
      ...DEMO_TRUST_SUMMARY,
      totalBalanceCents: DEMO_TRUST_SUMMARY.totalBalanceCents + data.amountCents,
    });
    // Update individual trust account balance if found (replace element, don't mutate)
    const accIdx = DEMO_TRUST_ACCOUNTS.findIndex((a) => a.accountId === data.accountId);
    if (accIdx !== -1) {
      DEMO_TRUST_ACCOUNTS[accIdx] = {
        ...DEMO_TRUST_ACCOUNTS[accIdx],
        balanceCents: (DEMO_TRUST_ACCOUNTS[accIdx].balanceCents || 0) + data.amountCents,
      };
    }
    return {
      entry: {
        id: `demo_fund_entry_${Date.now()}`,
        ...data,
        entryType: 'FUNDING_ALLOCATED',
        createdAt: new Date().toISOString(),
      },
    };
  }

  // ============================================================================
  // Organisations (multi-org / agent access)
  // ============================================================================

  async getAccessibleOrganisations(): Promise<{
    organisations: Array<{
      id: string;
      name: string;
      organisationType: 'CUSTOMER' | 'AGENT';
      abn: string | null;
      acn: string | null;
      isHomeOrganisation: boolean;
      accessLevel: string | null;
      accessGrantedAt: string | null;
    }>;
  }> {
    return { organisations: [...DEMO_ACCESSIBLE_ORGANISATIONS] };
  }

  async switchOrganisation(
    _targetOrgId: string,
  ): Promise<{ accessToken: string; targetOrganisationId: string; message: string }> {
    return {
      accessToken: 'demo_access_token',
      targetOrganisationId: _targetOrgId,
      message: 'Switched organisation (demo)',
    };
  }

  // ============================================================================
  // Agent Client Management
  // ============================================================================

  async getAgentClients(_includeRevoked = false): Promise<{ clients: AgentClientAccess[] }> {
    return { clients: [...DEMO_AGENT_CLIENTS] };
  }

  async getAgentClientAccess(_clientOrgId: string): Promise<{ access: AgentClientAccess }> {
    const client = DEMO_AGENT_CLIENTS.find((c) => c.clientOrganisationId === _clientOrgId);
    if (!client) {
      throw new ApiError('Agent client access not found', 404);
    }
    return { access: { ...client } };
  }

  async grantAgentAccess(data: {
    clientOrganisationId: string;
    accessLevel?: 'FULL' | 'READ_ONLY' | 'LIMITED';
    expiresAt?: string;
    notes?: string;
  }): Promise<{ access: AgentClientAccess }> {
    const now = new Date().toISOString();
    const access: AgentClientAccess = {
      id: `demo_access_${Date.now()}`,
      agentOrganisationId: 'demo_org_clearcompliance_v1',
      clientOrganisationId: data.clientOrganisationId,
      accessLevel: data.accessLevel || 'READ_ONLY',
      grantedAt: now,
      grantedByUserId: 'demo_user_admin',
      revokedAt: null,
      revokedByUserId: null,
      expiresAt: data.expiresAt || null,
      notes: data.notes || null,
      createdAt: now,
      updatedAt: now,
      clientOrganisation: {
        id: data.clientOrganisationId,
        name: 'New Client (Demo)',
        organisationType: 'CUSTOMER',
        abn: null,
        acn: null,
      },
      isExpired: false,
    };
    DEMO_AGENT_CLIENTS.push(access);
    return { access };
  }

  async updateAgentAccess(
    _clientOrgId: string,
    _data: {
      accessLevel?: 'FULL' | 'READ_ONLY' | 'LIMITED';
      expiresAt?: string | null;
      notes?: string;
    },
  ): Promise<{ access: AgentClientAccess }> {
    const idx = DEMO_AGENT_CLIENTS.findIndex((c) => c.clientOrganisationId === _clientOrgId);
    if (idx === -1) {
      throw new ApiError('Agent client access not found', 404);
    }
    DEMO_AGENT_CLIENTS[idx] = {
      ...DEMO_AGENT_CLIENTS[idx],
      ...(_data.accessLevel && { accessLevel: _data.accessLevel }),
      ...(_data.expiresAt !== undefined && { expiresAt: _data.expiresAt }),
      ...(_data.notes !== undefined && { notes: _data.notes }),
      updatedAt: new Date().toISOString(),
    };
    return { access: { ...DEMO_AGENT_CLIENTS[idx] } };
  }

  async revokeAgentAccess(clientOrgId: string, _reason?: string): Promise<{ message: string }> {
    const idx = DEMO_AGENT_CLIENTS.findIndex((c) => c.clientOrganisationId === clientOrgId);
    if (idx !== -1) {
      DEMO_AGENT_CLIENTS[idx] = {
        ...DEMO_AGENT_CLIENTS[idx],
        revokedAt: new Date().toISOString(),
        revokedByUserId: 'demo_user_admin',
      };
    }
    return { message: 'Agent access revoked (demo)' };
  }

  // ============================================================================
  // Billing
  // ============================================================================

  async getBillingPlans(): Promise<{ plans: import('./client').BillingPlan[] }> {
    return {
      plans: [
        {
          id: 'plan_free',
          name: 'Free',
          slug: 'free',
          description: 'Get started with basic compliance tracking for a single entity.',
          monthlyCents: 0,
          annualCents: 0,
          maxUsers: 2,
          maxClients: 1,
          features: {
            aiFeatures: false,
            payTo: false,
            evidencePacks: false,
            prioritySupport: false,
            apiAccess: false,
            customBranding: false,
          },
          isActive: true,
          displayOrder: 0,
        },
        {
          id: 'plan_starter',
          name: 'Starter',
          slug: 'starter',
          description: 'For small businesses managing their own tax compliance.',
          monthlyCents: 4900,
          annualCents: 49000,
          maxUsers: 5,
          maxClients: 5,
          features: {
            aiFeatures: false,
            payTo: true,
            evidencePacks: true,
            prioritySupport: false,
            apiAccess: false,
            customBranding: false,
          },
          isActive: true,
          displayOrder: 1,
        },
        {
          id: 'plan_professional',
          name: 'Professional',
          slug: 'professional',
          description: 'For growing practices with AI-powered compliance insights.',
          monthlyCents: 9900,
          annualCents: 99000,
          maxUsers: 25,
          maxClients: 100,
          features: {
            aiFeatures: true,
            payTo: true,
            evidencePacks: true,
            prioritySupport: false,
            apiAccess: false,
            customBranding: false,
          },
          isActive: true,
          displayOrder: 2,
        },
        {
          id: 'plan_enterprise',
          name: 'Enterprise',
          slug: 'enterprise',
          description: 'Unlimited access with dedicated support for large firms.',
          monthlyCents: 24900,
          annualCents: 249000,
          maxUsers: 9999,
          maxClients: 9999,
          features: {
            aiFeatures: true,
            payTo: true,
            evidencePacks: true,
            prioritySupport: true,
            apiAccess: true,
            customBranding: true,
          },
          isActive: true,
          displayOrder: 3,
        },
      ],
    };
  }

  async getSubscription(): Promise<{ subscription: import('./client').BillingSubscription }> {
    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + 1);
    const trialEnd = new Date(now);
    trialEnd.setDate(trialEnd.getDate() + 14);

    return {
      subscription: {
        id: 'sub_demo_001',
        plan: 'Professional',
        planSlug: 'professional',
        status: 'ACTIVE',
        billingCycle: 'MONTHLY',
        currentPeriodStart: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
        currentPeriodEnd: periodEnd.toISOString(),
        trialEndsAt: null,
        trialDaysRemaining: null,
        cancelledAt: null,
        features: {
          maxUsers: 25,
          maxClients: 100,
          aiFeatures: true,
          payToEnabled: true,
          evidencePacks: true,
          prioritySupport: false,
          apiAccess: false,
          customBranding: false,
        },
        usage: {
          users: 4,
          clients: 1,
          periodsThisMonth: 3,
          basLodgmentsThisMonth: 1,
          evidencePacksGenerated: 5,
          storageEstimateBytes: 512000,
        },
        pricing: {
          monthlyAud: 99,
          annualAud: 990,
        },
      },
    };
  }

  async createSubscription(_data: {
    planSlug: string;
    billingCycle?: 'MONTHLY' | 'ANNUAL';
  }): Promise<{ subscription: unknown }> {
    return { subscription: { id: 'sub_demo_new', status: 'ACTIVE' } };
  }

  async updateSubscription(_data: {
    planSlug?: string;
    billingCycle?: 'MONTHLY' | 'ANNUAL';
  }): Promise<{ subscription: unknown }> {
    return { subscription: { id: 'sub_demo_001', status: 'ACTIVE' } };
  }

  async cancelSubscription(): Promise<{ subscription: unknown }> {
    return { subscription: { id: 'sub_demo_001', status: 'CANCELLED' } };
  }

  async reactivateSubscription(): Promise<{ subscription: unknown }> {
    return { subscription: { id: 'sub_demo_001', status: 'ACTIVE' } };
  }

  async getBillingInvoices(): Promise<{ invoices: import('./client').BillingInvoice[] }> {
    const now = new Date();
    return {
      invoices: [
        {
          id: 'inv_2026_02',
          invoiceNumber: 'CC-INV-2026-003',
          description: 'Professional Plan - Monthly',
          amountCents: 9000,
          taxCents: 900,
          totalCents: 9900,
          status: 'PAID',
          issuedAt: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(),
          dueAt: new Date(now.getFullYear(), now.getMonth() - 1, 15).toISOString(),
          paidAt: new Date(now.getFullYear(), now.getMonth() - 1, 3).toISOString(),
        },
        {
          id: 'inv_2026_01',
          invoiceNumber: 'CC-INV-2026-002',
          description: 'Professional Plan - Monthly',
          amountCents: 9000,
          taxCents: 900,
          totalCents: 9900,
          status: 'PAID',
          issuedAt: new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString(),
          dueAt: new Date(now.getFullYear(), now.getMonth() - 2, 15).toISOString(),
          paidAt: new Date(now.getFullYear(), now.getMonth() - 2, 5).toISOString(),
        },
        {
          id: 'inv_2025_12',
          invoiceNumber: 'CC-INV-2026-001',
          description: 'Professional Plan - Monthly',
          amountCents: 9000,
          taxCents: 900,
          totalCents: 9900,
          status: 'PAID',
          issuedAt: new Date(now.getFullYear(), now.getMonth() - 3, 1).toISOString(),
          dueAt: new Date(now.getFullYear(), now.getMonth() - 3, 15).toISOString(),
          paidAt: new Date(now.getFullYear(), now.getMonth() - 3, 2).toISOString(),
        },
      ],
    };
  }

  async seedBillingPlans(): Promise<{ seeded: number; total: number }> {
    return { seeded: 0, total: 4 };
  }

  // ============================================================================
  // Ingest-Sweep
  // ============================================================================

  async getIngestSweepStatus() {
    return {
      autoIngestEnabled: this.orgSettings.autoIngestEnabled,
      sweepFrequency: this.orgSettings.sweepFrequency,
      enabledTaxTypes:
        this.orgSettings.enabledTaxTypes.length > 0
          ? this.orgSettings.enabledTaxTypes
          : ['PAYGW', 'GST', 'SUPER', 'FBT', 'MEDICARE', 'PAYGI', 'FTC', 'WET', 'LCT'],
      lastIngestAt: this.orgSettings.lastIngestAt || '2026-02-01T09:15:03.400Z',
      isDue: true,
      nextRunAt: '2026-03-01T02:00:00.000Z',
    };
  }

  async triggerIngestSweep() {
    // Generate new ledger entries for OPEN periods that simulate data being pulled
    const openPeriods = DEMO_PERIODS.filter((p) => p.status === 'OPEN');
    let imported = 0;
    let totalSweptCents = 0;
    const now = new Date().toISOString();

    for (const period of openPeriods) {
      const existing = DEMO_LEDGER_ENTRIES.filter((e) => e.periodId === period.id);
      // Only add entries if this period has fewer than 10 entries (avoid duplicating on repeat pulls)
      if (existing.length >= 10) continue;

      const suffix = `_ingest_${Date.now()}_${period.id.slice(-6)}`;
      const start = new Date(period.startDate);
      const midMonth = new Date(start);
      midMonth.setMonth(midMonth.getMonth() + 1);

      const newEntries: LedgerEntry[] = [
        {
          id: `le${suffix}_payroll`,
          organisationId: 'demo_org_clearcompliance_v1',
          accountId: 'demo_acct_operating',
          periodId: period.id,
          entryType: 'BANK_TRANSACTION',
          amountCents: 13800000,
          description: `Payroll run — ${start.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })} gross wages (8 employees)`,
          metadata: null,
          postedAt: midMonth.toISOString(),
          createdAt: now,
        },
        {
          id: `le${suffix}_paygw`,
          organisationId: 'demo_org_clearcompliance_v1',
          accountId: 'demo_acct_paygw',
          periodId: period.id,
          entryType: 'PAYGW_WITHHELD',
          amountCents: 4278000,
          description: `PAYGW withholding — Schedule 1 coefficients applied`,
          metadata: null,
          postedAt: midMonth.toISOString(),
          createdAt: now,
        },
        {
          id: `le${suffix}_gst_col`,
          organisationId: 'demo_org_clearcompliance_v1',
          accountId: 'demo_acct_gst',
          periodId: period.id,
          entryType: 'GST_COLLECTED',
          amountCents: 3650000,
          description: `GST collected on taxable supplies`,
          metadata: null,
          postedAt: midMonth.toISOString(),
          createdAt: now,
        },
        {
          id: `le${suffix}_gst_paid`,
          organisationId: 'demo_org_clearcompliance_v1',
          accountId: 'demo_acct_gst',
          periodId: period.id,
          entryType: 'GST_PAID',
          amountCents: 1420000,
          description: `GST input tax credits on business purchases`,
          metadata: null,
          postedAt: midMonth.toISOString(),
          createdAt: now,
        },
        {
          id: `le${suffix}_super`,
          organisationId: 'demo_org_clearcompliance_v1',
          accountId: 'demo_acct_super',
          periodId: period.id,
          entryType: 'SUPER_CONTRIBUTION',
          amountCents: 1587000,
          description: `Super guarantee 11.5% — employer contribution`,
          metadata: null,
          postedAt: midMonth.toISOString(),
          createdAt: now,
        },
      ];

      DEMO_LEDGER_ENTRIES.push(...newEntries);
      imported += newEntries.length;
      totalSweptCents += newEntries.reduce((sum, e) => sum + e.amountCents, 0);
    }

    return {
      result: {
        logId: `demo-ingest-${Date.now()}`,
        organisationId: 'demo_org_clearcompliance_v1',
        status: 'SUCCESS',
        integrationsSynced: 2,
        transactionsFetched: imported + 3,
        transactionsImported: imported,
        allocationsCreated: imported > 0 ? 3 : 0,
        totalSweptCents,
        sweepDetails: [
          { taxType: 'PAYGW', amountCents: 4278000, accountCode: 'PAYGW-HOLD' },
          { taxType: 'GST', amountCents: 2230000, accountCode: 'GST-HOLD' },
          { taxType: 'SUPER', amountCents: 1587000, accountCode: 'SUPER-HOLD' },
        ],
        errors: [],
        durationMs: 1500,
      },
    };
  }

  async getIngestSweepHistory() {
    return { logs: [...DEMO_INGEST_SWEEP_LOGS] };
  }

  // ============================================================================
  // Team Management
  // ============================================================================

  async getTeamMembers(): Promise<{ members: TeamMember[] }> {
    return {
      members: DEMO_USERS.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        isActive: true,
        mfaEnabled: false,
        mfaRequired: false,
        createdAt: u.createdAt,
        updatedAt: u.createdAt,
      })),
    };
  }

  async inviteTeamMember(data: {
    email: string;
    name: string;
    role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY';
  }): Promise<{ member: TeamMember }> {
    const now = new Date().toISOString();
    const id = `demo_user_${Date.now()}`;
    const member: TeamMember = {
      id,
      email: data.email,
      name: data.name,
      role: data.role,
      isActive: true,
      mfaEnabled: false,
      mfaRequired: false,
      createdAt: now,
      updatedAt: now,
    };
    DEMO_USERS.push({
      id,
      email: data.email,
      name: data.name,
      role: data.role,
      mfaEnabled: false,
      mfaMethod: null,
      organisationId: 'demo_org_clearcompliance_v1',
      createdAt: now,
    });
    return { member };
  }

  async updateTeamMemberRole(
    userId: string,
    role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY',
  ): Promise<{ member: TeamMember }> {
    return this.updateTeamMember(userId, { role });
  }

  async updateTeamMember(
    userId: string,
    data: {
      name?: string;
      role?: 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY';
      isActive?: boolean;
      mfaRequired?: boolean;
    },
  ): Promise<{ member: TeamMember }> {
    const idx = DEMO_USERS.findIndex((u) => u.id === userId);
    if (idx < 0) {
      throw new ApiError('User not found', 404);
    }
    const existing = DEMO_USERS[idx];
    if (data.name !== undefined) existing.name = data.name;
    if (data.role !== undefined) existing.role = data.role;
    return {
      member: {
        id: existing.id,
        email: existing.email,
        name: existing.name,
        role: existing.role,
        isActive: data.isActive ?? true,
        mfaEnabled: false,
        mfaRequired: data.mfaRequired ?? false,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  async removeTeamMember(userId: string): Promise<{ success: boolean; message: string }> {
    const idx = DEMO_USERS.findIndex((u) => u.id === userId);
    if (idx >= 0) DEMO_USERS.splice(idx, 1);
    return { success: true, message: 'Member removed from organisation (demo)' };
  }

  // ── ATO Monitor (demo stubs) ─────────────────────────────────────────

  override async getAtoMonitorStatus() {
    const now = new Date().toISOString();
    return {
      monitors: [
        {
          id: 'demo-1',
          url: 'https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld',
          name: 'NAT 1004 PAYGW Schedules',
          enabled: true,
          isCustom: false,
          checkFrequency: 'daily',
          lastHash: 'abc123',
          lastChecked: now,
          lastResponseMs: 342,
          lastStatusCode: 200,
          uptimeCount: 48,
          downtimeCount: 0,
          uptimePercent: 100,
          createdAt: now,
        },
        {
          id: 'demo-2',
          url: 'https://www.ato.gov.au/tax-rates-and-codes/super-guarantee-percentage',
          name: 'Super Guarantee Rate',
          enabled: true,
          isCustom: false,
          checkFrequency: 'daily',
          lastHash: 'def456',
          lastChecked: now,
          lastResponseMs: 287,
          lastStatusCode: 200,
          uptimeCount: 47,
          downtimeCount: 1,
          uptimePercent: 98,
          createdAt: now,
        },
        {
          id: 'demo-3',
          url: 'https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst',
          name: 'GST Registration Thresholds',
          enabled: true,
          isCustom: false,
          checkFrequency: 'daily',
          lastHash: 'ghi789',
          lastChecked: now,
          lastResponseMs: 415,
          lastStatusCode: 200,
          uptimeCount: 48,
          downtimeCount: 0,
          uptimePercent: 100,
          createdAt: now,
        },
        {
          id: 'demo-4',
          url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/bas-lodgment-and-payment-dates',
          name: 'BAS Lodgment Dates',
          enabled: true,
          isCustom: false,
          checkFrequency: 'daily',
          lastHash: 'jkl012',
          lastChecked: now,
          lastResponseMs: 523,
          lastStatusCode: 200,
          uptimeCount: 46,
          downtimeCount: 2,
          uptimePercent: 96,
          createdAt: now,
        },
        {
          id: 'demo-5',
          url: 'https://softwaredevelopers.ato.gov.au/',
          name: 'Software Developer News',
          enabled: true,
          isCustom: false,
          checkFrequency: 'daily',
          lastHash: 'mno345',
          lastChecked: now,
          lastResponseMs: 198,
          lastStatusCode: 200,
          uptimeCount: 48,
          downtimeCount: 0,
          uptimePercent: 100,
          createdAt: now,
        },
      ],
    };
  }

  override async triggerAtoMonitorCheck(_id?: string) {
    return { checked: 5, changed: 0 };
  }

  override async getAtoMonitorEvents(_monitorId?: string, _limit = 50) {
    const now = new Date().toISOString();
    return {
      events: [
        {
          id: 'evt-1',
          monitorId: 'demo-1',
          eventType: 'CHECK_OK',
          statusCode: 200,
          responseMs: 342,
          previousHash: null,
          newHash: null,
          errorMessage: null,
          createdAt: now,
        },
        {
          id: 'evt-2',
          monitorId: 'demo-2',
          eventType: 'CHANGE_DETECTED',
          statusCode: 200,
          responseMs: 287,
          previousHash: 'old123',
          newHash: 'def456',
          errorMessage: null,
          createdAt: now,
        },
        {
          id: 'evt-3',
          monitorId: 'demo-4',
          eventType: 'CHECK_FAILED',
          statusCode: 503,
          responseMs: 1523,
          previousHash: null,
          newHash: null,
          errorMessage: 'HTTP 503',
          createdAt: now,
        },
      ],
    };
  }

  override async addAtoMonitorUrl(data: { url: string; name: string; checkFrequency?: string }) {
    return {
      monitor: {
        id: `demo-custom-${Date.now()}`,
        url: data.url,
        name: data.name,
        enabled: true,
        isCustom: true,
        checkFrequency: data.checkFrequency || 'daily',
        lastHash: '',
        lastChecked: new Date(0).toISOString(),
        lastResponseMs: null,
        lastStatusCode: null,
        uptimeCount: 0,
        downtimeCount: 0,
        uptimePercent: 100,
        createdAt: new Date().toISOString(),
      },
    };
  }

  override async updateAtoMonitorUrl(
    id: string,
    data: { name?: string; checkFrequency?: string; enabled?: boolean },
  ) {
    const status = await this.getAtoMonitorStatus();
    const existing = status.monitors.find((m) => m.id === id) || status.monitors[0]!;
    return { monitor: { ...existing, ...data } };
  }

  override async deleteAtoMonitorUrl(_id: string) {
    return { success: true };
  }

  override async seedAtoMonitorDefaults() {
    return { seeded: 0 };
  }

  // ─── Bulk BAS ───────────────────────────────────────────────────

  override async prepareBulkBas(data: { periodIds: string[]; autoPayOnLodge?: boolean }) {
    return {
      summary: { total: data.periodIds.length, succeeded: data.periodIds.length, failed: 0 },
      results: data.periodIds.map((periodId) => ({
        periodId,
        status: 'success' as const,
        basReturn: { id: `bas_bulk_${periodId}`, status: 'DRAFT' },
      })),
    };
  }

  // ─── SLA Dashboard ─────────────────────────────────────────────

  override async getSlaDashboard() {
    return {
      generatedAt: new Date().toISOString(),
      overallCompliancePercent: 85,
      services: [
        { serviceType: 'BAS_LODGMENT', total: 4, compliant: 3, atRisk: 1, breached: 0 },
        { serviceType: 'PAYMENT_OBLIGATIONS', total: 6, compliant: 4, atRisk: 1, breached: 1 },
        { serviceType: 'CONNECTOR_SYNC', total: 3, compliant: 2, atRisk: 1, breached: 0 },
        { serviceType: 'REFUND_VERIFICATION', total: 1, compliant: 1, atRisk: 0, breached: 0 },
      ],
    };
  }

  override async getSlaDetails(serviceType: string) {
    return { serviceType, items: [] };
  }

  // ─── SSO Configuration ─────────────────────────────────────────

  override async getSsoConfig() {
    return { config: null };
  }

  override async updateSsoConfig(config: Record<string, unknown>) {
    return { config: { ...config, updatedAt: new Date().toISOString() } };
  }

  override async deleteSsoConfig() {
    return { ok: true };
  }

  override async testSsoConnection() {
    return { success: false, message: 'SSO not configured in demo mode' };
  }

  // ─── User Preferences ─────────────────────────────────────────

  override async getUserPreferences() {
    return { preferences: {} };
  }

  override async updateUserPreferences(data: Record<string, unknown>) {
    return { preferences: { ...data } };
  }

  override async getReEngagement() {
    return { show: false } as const;
  }

  override async getSyncStatus() {
    return {
      lastSyncAt: new Date().toISOString(),
      lastSyncStatus: 'COMPLETED',
      pendingChanges: 0,
      isOnline: true,
    };
  }
}
