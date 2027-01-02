// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * API Client for ClearCompliance
 *
 * Provides typed access to the API Gateway endpoints.
 *
 * @module @clearcompliance/webapp
 */

// Re-exported types from shared contracts (single source of truth)
import type { BasReturn, ChainVerificationResponse } from '@clearcompliance/shared';
export type { BasReturn };
export type AuditChainVerification = ChainVerificationResponse;

// Types for API responses
export interface Period {
  id: string;
  organisationId: string;
  periodType: 'QUARTERLY' | 'MONTHLY';
  startDate: string;
  endDate: string;
  status: 'OPEN' | 'LOCKED' | 'ARCHIVED';
  version: number;
  lockedAt: string | null;
  lockedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  organisationId: string;
  accountId: string;
  periodId: string;
  entryType: string;
  amountCents: number;
  description: string | null;
  metadata: string | null;
  postedAt: string;
  createdAt: string;
  account?: Account;
}

export interface Account {
  id: string;
  organisationId: string;
  code: string;
  name: string;
  accountType: string;
  isDesignatedTaxAccount: boolean;
}

export interface AllocationRecommendation {
  taxType: 'PAYGW' | 'GST' | 'SUPER';
  sourceEntryIds: string[];
  expectedAmountCents: number;
  currentAllocatedCents: number;
  recommendedAllocationCents: number;
  targetAccountId: string;
  targetAccountCode: string;
}

export interface AllocationResult {
  periodId: string;
  calculatedAt: string;
  recommendations: AllocationRecommendation[];
  totalExpectedCents: number;
  totalAllocatedCents: number;
  totalGapCents: number;
  pluginId: string;
}

export interface ReconciliationVariance {
  taxType: string;
  accountId: string;
  accountCode: string;
  expectedCents: number;
  actualCents: number;
  varianceCents: number;
  variancePercent: number;
  status: 'MATCHED' | 'UNDER' | 'OVER';
}

export interface ReconciliationResult {
  periodId: string;
  reconciledAt: string;
  status: 'BALANCED' | 'UNBALANCED';
  canLock: boolean;
  lockBlockReason?: string;
  variances: ReconciliationVariance[];
  totalExpectedCents: number;
  totalActualCents: number;
  totalVarianceCents: number;
  thresholdPercent: number;
}

export interface TaxAccountBalance {
  accountId: string;
  accountCode: string;
  balanceCents: number;
}

export interface PayToAgreement {
  id: string;
  organisationId: string;
  provider: string;
  mandateId: string;
  debtorName: string;
  debtorBSB: string;
  debtorAccountNumber: string;
  status: string;
  maxAmountCents: number;
  frequency: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayToPayment {
  id: string;
  organisationId: string;
  agreementId: string;
  basReturnId: string | null;
  amountCents: number;
  status: string;
  paymentRef: string | null;
  submittedAt: string | null;
  settledAt: string | null;
  failedReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TrustAccount {
  accountId: string;
  code: string;
  name: string;
  balanceCents: number;
}

export interface TrustAccountSummary {
  totalBalanceCents: number;
  accounts: TrustAccount[];
}

export interface AgentClientAccess {
  id: string;
  agentOrganisationId: string;
  clientOrganisationId: string;
  accessLevel: string;
  grantedAt: string;
  grantedByUserId: string | null;
  revokedAt: string | null;
  revokedByUserId: string | null;
  expiresAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  clientOrganisation: {
    id: string;
    name: string;
    organisationType: string;
    abn: string | null;
    acn: string | null;
  };
  isExpired: boolean;
}

/**
 * API Error class
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * API Client
 *
 * Handles all communication with the backend API.
 */
export interface AuthResponse {
  user: { id: string; email: string; role: string; organisationId: string };
  organisation: {
    id: string;
    name: string;
    learnModuleEnabled: boolean;
    wizardCompletedAt: string | null;
    prototypeMode?: boolean;
  };
  tokens: { accessToken: string; refreshToken: string };
}

export interface MfaRequiredResponse {
  requiresMfa: true;
  mfaSessionToken: string;
  mfaMethod: 'TOTP' | 'WEBAUTHN';
}

export interface MfaChallengeResponse {
  mfaMethod: string;
  challengeData?: unknown;
}

export interface MfaTotpSetupResponse {
  secret: string;
  qrCodeDataUrl: string;
  otpauthUrl: string;
}

export interface MfaTotpVerifySetupResponse {
  recoveryCodes: string[];
  message: string;
}

export interface MfaWebAuthnRegisterVerifyResponse {
  verified: boolean;
  recoveryCodes?: string[];
  message: string;
}

export type LoginResponse = AuthResponse | MfaRequiredResponse;

export function isMfaRequired(response: LoginResponse): response is MfaRequiredResponse {
  return 'requiresMfa' in response && response.requiresMfa === true;
}

export interface OrgSettings {
  id: string;
  name: string;
  abn: string | null;
  acn: string | null;
  learnModuleEnabled: boolean;
  wizardCompletedAt: string | null;
  reconciliationThresholdPercent: number;
  payToEnabled: boolean;
  trustAccountBSB: string | null;
  trustAccountNumber: string | null;
  trustAccountName: string | null;
  activeTaxSpecIds: string[];
  autoSweepEnabled: boolean;
  sweepFrequency: string;
  enabledTaxTypes: string[];
  autoIngestEnabled: boolean;
  lastIngestAt: string | null;
  termsAcceptedAt: string | null;
  termsVersion: string | null;
  payToConsentAt: string | null;
  aiDataConsentAt: string | null;
  paymentTimingStrategy: string;
  prototypeMode: boolean;
}

export interface IngestSweepStatus {
  autoIngestEnabled: boolean;
  sweepFrequency: string;
  enabledTaxTypes: string[];
  lastIngestAt: string | null;
  isDue: boolean;
  nextRunAt: string | null;
}

export interface IngestSweepResult {
  logId: string;
  organisationId: string;
  status: string;
  integrationsSynced: number;
  transactionsFetched: number;
  transactionsImported: number;
  allocationsCreated: number;
  totalSweptCents: number;
  sweepDetails: Array<{ taxType: string; amountCents: number; accountCode: string }>;
  errors: string[];
  durationMs: number;
}

export interface IngestSweepLog {
  id: string;
  organisationId: string;
  triggeredBy: string;
  status: string;
  integrationsSynced: number;
  transactionsFetched: number;
  transactionsImported: number;
  allocationsCreated: number;
  totalSweptCents: number;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
}

export interface TaxSpecRates {
  gst: number;
  super: number;
  fbt: number | null;
  medicareLevy: number | null;
}

export interface PenaltyConfig {
  gicAnnualRate: number;
  gicDailyRate: number;
  gicEffectiveFrom: string;
  ftlPenaltyUnitDollars: number;
  ftlMaxPeriods: number;
  sgcNominalInterestRate: number;
  sgcAdminFeePerEmployeeCents: number;
  atoLinks: {
    gicRates: string;
    failureToLodge: string;
    administrativePenalties: string;
    sgCharge: string;
    penaltiesOverview: string;
    paymentPlans: string;
  };
}

export interface TaxSpec {
  id: string;
  name: string;
  version: string;
  jurisdiction: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  taxTypes: string[];
  rates: TaxSpecRates;
  penaltyConfig: PenaltyConfig | null;
}

export class ApiClient {
  rehearseReserve(input: {
    scenario: string;
    withdrawalCents: number;
    decision: string;
    reason?: string;
  }) {
    return this.request<ReserveReport>('POST', '/allocations/rehearse', input);
  }
  private baseUrl: string;
  private token: string | null = null;
  private refreshTokenValue: string | null = null;
  private isRefreshing = false;
  private onTokenRefreshed: ((token: string) => void) | null = null;

  constructor(
    private organisationId: string = '',
    private userId: string = '',
    baseUrl?: string,
  ) {
    // Desktop app injects the actual API URL (port may differ from build-time default)
    this.baseUrl =
      baseUrl ||
      (typeof window !== 'undefined' && window.desktop?.apiUrl) ||
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
      '';
    if (!this.baseUrl) {
      console.warn(
        '[ApiClient] No API base URL configured. ' +
          'Set VITE_API_URL in your .env or ensure window.desktop.apiUrl is provided.',
      );
    }
  }

  setToken(token: string | null) {
    this.token = token;
  }

  setRefreshToken(refreshToken: string | null) {
    this.refreshTokenValue = refreshToken;
  }

  /** Register a callback invoked when the token is auto-refreshed */
  setOnTokenRefreshed(callback: ((token: string) => void) | null) {
    this.onTokenRefreshed = callback;
  }

  /**
   * Make an authenticated API request.
   * On 401, automatically attempts token refresh and retries once.
   */
  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    try {
      return await this.doRequest<T>(method, path, body);
    } catch (error) {
      // On 401, try refreshing the token and retry once
      if (
        error instanceof ApiError &&
        error.statusCode === 401 &&
        this.refreshTokenValue &&
        !this.isRefreshing
      ) {
        this.isRefreshing = true;
        try {
          const { accessToken } = await this.doRequest<{ accessToken: string }>(
            'POST',
            '/v1/auth/refresh',
            { refreshToken: this.refreshTokenValue },
          );
          this.token = accessToken;
          this.onTokenRefreshed?.(accessToken);
        } catch {
          this.isRefreshing = false;
          throw error; // Refresh failed — throw the original 401
        }
        this.isRefreshing = false;
        return this.doRequest<T>(method, path, body);
      }
      throw error;
    }
  }

  private static readonly MAX_RETRIES = 3;
  private static readonly RETRY_BASE_MS = 500;
  private static readonly RETRYABLE_STATUS_CODES = [429, 503];

  /**
   * Low-level fetch wrapper with retry for transient errors (429/503).
   * Uses exponential backoff: 500ms, 1s, 2s.
   */
  private async doRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
    // Normalize paths: auto-add /v1 prefix if missing (except /health endpoints)
    const normalizedPath =
      path.startsWith('/v1/') || path.startsWith('/health') ? path : `/v1${path}`;
    const url = `${this.baseUrl}${normalizedPath}`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    } else if (this.organisationId && this.userId) {
      headers['X-Organisation-Id'] = this.organisationId;
      headers['X-User-Id'] = this.userId;
    }

    // Auto-generate idempotency key for mutating requests
    if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
      headers['Idempotency-Key'] = crypto.randomUUID();
    }

    let lastError: ApiError | null = null;

    for (let attempt = 0; attempt <= ApiClient.MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        const delayMs = ApiClient.RETRY_BASE_MS * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }

      const response = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });

      if (response.ok) {
        return response.json();
      }

      let errorMessage = 'API request failed';
      let details: unknown;

      try {
        const errorData = await response.json();
        errorMessage = errorData.message || errorMessage;
        details = errorData;
      } catch {
        // Ignore JSON parse errors
      }

      lastError = new ApiError(errorMessage, response.status, details);

      // Only retry on transient errors
      if (
        !ApiClient.RETRYABLE_STATUS_CODES.includes(response.status) ||
        attempt === ApiClient.MAX_RETRIES
      ) {
        throw lastError;
      }

      // Respect Retry-After header if present
      const retryAfter = response.headers.get('Retry-After');
      if (retryAfter) {
        const retryMs = parseInt(retryAfter, 10) * 1000;
        if (!isNaN(retryMs) && retryMs > 0 && retryMs <= 30000) {
          await new Promise((resolve) => setTimeout(resolve, retryMs));
        }
      }
    }

    throw lastError!;
  }

  // ============================================================================
  // Organisations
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
    return this.request('GET', '/v1/organisations/accessible');
  }

  async switchOrganisation(targetOrgId: string): Promise<{
    accessToken: string;
    targetOrganisationId: string;
    message: string;
  }> {
    return this.request('POST', `/v1/organisations/switch/${targetOrgId}`);
  }

  // ============================================================================
  // Agent Client Management
  // ============================================================================

  async getAgentClients(includeRevoked = false): Promise<{ clients: AgentClientAccess[] }> {
    const qs = includeRevoked ? '?includeRevoked=true' : '';
    return this.request('GET', `/v1/organisations/clients${qs}`);
  }

  async getAgentClientAccess(clientOrgId: string): Promise<{ access: AgentClientAccess }> {
    return this.request('GET', `/v1/organisations/clients/${clientOrgId}`);
  }

  async grantAgentAccess(data: {
    clientOrganisationId: string;
    accessLevel?: 'FULL' | 'READ_ONLY' | 'LIMITED';
    expiresAt?: string;
    notes?: string;
  }): Promise<{ access: AgentClientAccess }> {
    return this.request('POST', '/v1/organisations/clients', data);
  }

  async updateAgentAccess(
    clientOrgId: string,
    data: {
      accessLevel?: 'FULL' | 'READ_ONLY' | 'LIMITED';
      expiresAt?: string | null;
      notes?: string;
    },
  ): Promise<{ access: AgentClientAccess }> {
    return this.request('PATCH', `/v1/organisations/clients/${clientOrgId}`, data);
  }

  async revokeAgentAccess(clientOrgId: string, reason?: string): Promise<{ message: string }> {
    return this.request('POST', `/v1/organisations/clients/${clientOrgId}/revoke`, {
      reason,
    });
  }

  // ============================================================================
  // Auth
  // ============================================================================

  async signup(
    orgName: string,
    email: string,
    password: string,
    name?: string,
    acceptTerms?: boolean,
  ): Promise<AuthResponse> {
    return this.request('POST', '/v1/auth/signup', { orgName, name, email, password, acceptTerms });
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    return this.request('POST', '/v1/auth/login', { email, password });
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    return this.request('POST', '/v1/auth/refresh', { refreshToken });
  }

  async logout(refreshToken: string): Promise<{ ok: boolean }> {
    return this.request('POST', '/v1/auth/logout', { refreshToken });
  }

  async startXeroAuth(
    mode: 'login' | 'signup',
    redirectUri: string,
  ): Promise<{ authorizationUrl: string; state: string }> {
    const response = await fetch(`${this.baseUrl}/v1/auth/xero/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, redirectUri }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error || 'Failed to start Xero authorization');
    }
    return response.json();
  }

  async completeXeroAuth(code: string, state: string, orgName?: string): Promise<AuthResponse> {
    const response = await fetch(`${this.baseUrl}/v1/auth/xero/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, state, orgName }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error || 'Xero authentication failed');
    }
    return response.json();
  }

  async getMe(): Promise<{
    user: AuthResponse['user'];
    organisation: AuthResponse['organisation'];
  }> {
    return this.request('GET', '/v1/auth/me');
  }

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean }> {
    return this.request('POST', '/v1/auth/change-password', {
      currentPassword,
      newPassword,
    });
  }

  // ============================================================================
  // MFA
  // ============================================================================

  async mfaChallenge(mfaSessionToken: string): Promise<MfaChallengeResponse> {
    return this.request('POST', '/v1/auth/mfa/challenge', { mfaSessionToken });
  }

  async mfaVerify(data: {
    mfaSessionToken: string;
    code?: string;
    webauthnResponse?: unknown;
  }): Promise<AuthResponse> {
    return this.request('POST', '/v1/auth/mfa/verify', data);
  }

  async mfaRecovery(data: {
    mfaSessionToken: string;
    recoveryCode: string;
  }): Promise<AuthResponse> {
    return this.request('POST', '/v1/auth/mfa/recovery', data);
  }

  async mfaTotpSetup(): Promise<MfaTotpSetupResponse> {
    return this.request('POST', '/v1/auth/mfa/totp/setup');
  }

  async mfaTotpVerifySetup(code: string): Promise<MfaTotpVerifySetupResponse> {
    return this.request('POST', '/v1/auth/mfa/totp/verify-setup', { code });
  }

  async mfaWebauthnRegisterOptions(): Promise<unknown> {
    return this.request('POST', '/v1/auth/mfa/webauthn/register-options');
  }

  async mfaWebauthnRegisterVerify(
    response: unknown,
    deviceName?: string,
  ): Promise<MfaWebAuthnRegisterVerifyResponse> {
    return this.request('POST', '/v1/auth/mfa/webauthn/register-verify', {
      response,
      deviceName,
    });
  }

  async mfaDisable(password: string): Promise<{ ok: boolean; message: string }> {
    return this.request('DELETE', '/v1/auth/mfa', { password });
  }

  // ============================================================================
  // Organisation Settings
  // ============================================================================

  async getOrgSettings(): Promise<{ settings: OrgSettings }> {
    return this.request('GET', '/v1/org/settings');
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
        | 'activeTaxSpecIds'
        | 'autoSweepEnabled'
        | 'sweepFrequency'
        | 'enabledTaxTypes'
        | 'autoIngestEnabled'
        | 'paymentTimingStrategy'
        | 'termsAcceptedAt'
        | 'termsVersion'
        | 'payToConsentAt'
        | 'aiDataConsentAt'
        | 'prototypeMode'
      >
    >,
  ): Promise<{ settings: OrgSettings }> {
    return this.request('PATCH', '/v1/org/settings', data);
  }

  async getActiveTaxSpecs(): Promise<{ specs: TaxSpec[]; activeIds: string[] }> {
    return this.request('GET', '/v1/tax/active-specs');
  }

  // ============================================================================
  // Health
  // ============================================================================

  /**
   * Check API health
   */
  async health(): Promise<{ ok: boolean }> {
    return this.request('GET', '/health');
  }

  // ============================================================================
  // Periods
  // ============================================================================

  /**
   * List all periods
   */
  async listPeriods(): Promise<{ periods: Period[] }> {
    return this.request('GET', '/periods');
  }

  /**
   * Get a single period
   */
  async getPeriod(periodId: string): Promise<{ period: Period }> {
    return this.request('GET', `/periods/${periodId}`);
  }

  /**
   * Create a new period
   */
  async createPeriod(data: {
    periodType: 'QUARTERLY' | 'MONTHLY';
    startDate: string;
    endDate: string;
  }): Promise<{ period: Period }> {
    return this.request('POST', '/periods', data);
  }

  /**
   * Lock a period
   */
  async lockPeriod(
    periodId: string,
    force?: boolean,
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
    const query = force ? '?force=true' : '';
    return this.request('POST', `/periods/${periodId}/lock${query}`);
  }

  /**
   * Reopen a period
   */
  async reopenPeriod(
    periodId: string,
    reason: string,
  ): Promise<{ period: Period; reopenReason: string }> {
    return this.request('POST', `/periods/${periodId}/reopen`, { reason });
  }

  // ============================================================================
  // Ledger
  // ============================================================================

  /**
   * List ledger entries for a period
   */
  async listEntries(periodId: string): Promise<{ entries: LedgerEntry[] }> {
    return this.request('GET', `/ledger/entries?periodId=${periodId}`);
  }

  /**
   * Download ledger entries as CSV
   */
  async downloadLedgerCsv(periodId: string): Promise<void> {
    const normalizedPath = `/v1/periods/${periodId}/ledger/export?format=csv`;
    const url = `${this.baseUrl}${normalizedPath}`;
    const headers: Record<string, string> = {};

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    } else if (this.organisationId && this.userId) {
      headers['X-Organisation-Id'] = this.organisationId;
      headers['X-User-Id'] = this.userId;
    }

    const response = await fetch(url, { method: 'GET', headers });
    if (!response.ok) {
      throw new ApiError('Failed to download ledger CSV', response.status);
    }

    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `ledger-${periodId}.csv`;
    link.click();
    URL.revokeObjectURL(blobUrl);
  }

  /**
   * Post a ledger entry
   */
  async postEntry(data: {
    accountId: string;
    periodId: string;
    entryType: string;
    amountCents: number;
    description?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ entry: LedgerEntry }> {
    return this.request('POST', '/ledger/entries', data);
  }

  // ============================================================================
  // Accounts
  // ============================================================================

  /**
   * List all accounts
   */
  async listAccounts(): Promise<{ accounts: Account[] }> {
    return this.request('GET', '/accounts');
  }

  async createAccount(data: {
    code: string;
    name: string;
    accountType: string;
    isDesignatedTaxAccount?: boolean;
  }): Promise<{ account: Account }> {
    return this.request('POST', '/accounts', data);
  }

  async updateAccount(
    id: string,
    data: { name?: string; isDesignatedTaxAccount?: boolean; version: number },
  ): Promise<{ account: any }> {
    return this.request('PATCH', `/accounts/${id}`, data);
  }

  async deleteAccount(id: string): Promise<{ success: boolean }> {
    return this.request('DELETE', `/accounts/${id}`);
  }

  // ============================================================================
  // Allocations
  // ============================================================================

  /**
   * Calculate allocation recommendations
   */
  async calculateAllocations(periodId: string): Promise<{ allocation: AllocationResult }> {
    return this.request('POST', '/allocations/calculate', { periodId });
  }

  /**
   * Execute allocations
   */
  async executeAllocations(data: {
    periodId: string;
    allocations: Array<{
      taxType: string;
      amountCents: number;
      targetAccountId: string;
    }>;
  }): Promise<{ success: boolean; entriesCreated: number; entryIds: string[] }> {
    return this.request('POST', '/allocations/execute', data);
  }

  /**
   * Get tax account balances
   */
  async getTaxAccountBalances(): Promise<{ balances: TaxAccountBalance[] }> {
    return this.request('GET', '/allocations/balances');
  }

  // ============================================================================
  // Reconciliation
  // ============================================================================

  /**
   * Reconcile a period
   */
  async reconcilePeriod(periodId: string): Promise<{ reconciliation: ReconciliationResult }> {
    return this.request('POST', '/reconciliation/reconcile', { periodId });
  }

  /**
   * Get reconciliation status
   */
  async getReconciliation(periodId: string): Promise<{ reconciliation: ReconciliationResult }> {
    return this.request('GET', `/reconciliation/${periodId}`);
  }

  /**
   * Check if period can be locked
   */
  async canLockPeriod(periodId: string): Promise<{ canLock: boolean; reason?: string }> {
    return this.request('GET', `/reconciliation/${periodId}/can-lock`);
  }

  // ============================================================================
  // Evidence
  // ============================================================================

  /**
   * Generate evidence pack
   */
  async generateEvidence(periodId: string): Promise<{ pack: unknown; manifest: unknown }> {
    return this.request('POST', '/evidence/generate', { periodId });
  }

  /**
   * List previously generated evidence packs
   */
  async listEvidencePacks(periodId?: string): Promise<{ packs: EvidencePackSummary[] }> {
    const qs = periodId ? `?periodId=${periodId}` : '';
    return this.request('GET', `/evidence/packs${qs}`);
  }

  // ============================================================================
  // Tax Calculations
  // ============================================================================

  /**
   * Calculate tax
   */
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
    return this.request('POST', '/tax/calculate', data);
  }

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
    return this.request('GET', '/v1/tax/plugins');
  }

  // ============================================================================
  // Next Actions
  // ============================================================================

  /**
   * Get prioritized next compliance actions
   */
  async getNextActions(): Promise<{ actions: NextAction[] }> {
    return this.request('GET', '/next-actions');
  }

  // ============================================================================
  // Alerts
  // ============================================================================

  async listAlerts(params?: {
    severity?: string;
    acknowledged?: boolean;
    periodId?: string;
  }): Promise<{ alerts: AlertItem[] }> {
    const searchParams = new URLSearchParams();
    if (params?.severity) searchParams.set('severity', params.severity);
    if (params?.acknowledged !== undefined)
      searchParams.set('acknowledged', String(params.acknowledged));
    if (params?.periodId) searchParams.set('periodId', params.periodId);
    const qs = searchParams.toString();
    return this.request('GET', `/alerts${qs ? `?${qs}` : ''}`);
  }

  async getAlert(id: string): Promise<{ alert: AlertItem }> {
    return this.request('GET', `/alerts/${id}`);
  }

  async acknowledgeAlert(id: string, reason: string): Promise<{ alert: AlertItem }> {
    return this.request('POST', `/alerts/${id}/acknowledge`, { reason });
  }

  // ============================================================================
  // Obligations
  // ============================================================================

  async listObligations(params?: {
    periodId?: string;
    status?: string;
  }): Promise<{ obligations: ObligationItem[] }> {
    const searchParams = new URLSearchParams();
    if (params?.periodId) searchParams.set('periodId', params.periodId);
    if (params?.status) searchParams.set('status', params.status);
    const qs = searchParams.toString();
    return this.request('GET', `/obligations${qs ? `?${qs}` : ''}`);
  }

  async getObligation(id: string): Promise<{ obligation: ObligationItem }> {
    return this.request('GET', `/obligations/${id}`);
  }

  async satisfyObligation(
    id: string,
    data: { version: number; evidencePackId?: string; notes?: string },
  ): Promise<{ obligation: ObligationItem }> {
    return this.request('POST', `/obligations/${id}/satisfy`, data);
  }

  async waiveObligation(
    id: string,
    data: { reason: string; version: number },
  ): Promise<{ obligation: ObligationItem }> {
    return this.request('POST', `/obligations/${id}/waive`, data);
  }

  async createObligation(data: {
    periodId: string;
    obligationType: string;
    dueDate: string;
    amountCents: number;
    notes?: string;
  }): Promise<{ obligation: any }> {
    return this.request('POST', '/obligations', data);
  }

  async updateObligation(
    id: string,
    data: { dueDate?: string; amountCents?: number; notes?: string; version: number },
  ): Promise<{ obligation: any }> {
    return this.request('PATCH', `/obligations/${id}`, data);
  }

  // ============================================================================
  // Incidents
  // ============================================================================

  async listIncidents(params?: {
    severity?: string;
    resolved?: boolean;
    incidentType?: string;
  }): Promise<{ incidents: IncidentItem[] }> {
    const searchParams = new URLSearchParams();
    if (params?.severity) searchParams.set('severity', params.severity);
    if (params?.resolved !== undefined) searchParams.set('resolved', String(params.resolved));
    if (params?.incidentType) searchParams.set('incidentType', params.incidentType);
    const qs = searchParams.toString();
    return this.request('GET', `/incidents${qs ? `?${qs}` : ''}`);
  }

  async getIncident(id: string): Promise<{ incident: IncidentItem }> {
    return this.request('GET', `/incidents/${id}`);
  }

  async resolveIncident(
    id: string,
    data: { resolution: string; rootCause?: string },
  ): Promise<{ incident: IncidentItem }> {
    return this.request('POST', `/incidents/${id}/resolve`, data);
  }

  async createIncident(data: {
    incidentType: string;
    severity: string;
    title: string;
    description: string;
  }): Promise<{ incident: any }> {
    return this.request('POST', '/incidents', data);
  }

  // ============================================================================
  // Connectors
  // ============================================================================

  /**
   * List available connectors
   */
  async listConnectors(): Promise<{ connectors: ConnectorInfo[] }> {
    return this.request('GET', '/connectors');
  }

  /**
   * List integrations
   */
  async listIntegrations(): Promise<{ integrations: Integration[] }> {
    return this.request('GET', '/connectors/integrations');
  }

  /**
   * Get integration
   */
  async getIntegration(integrationId: string): Promise<{ integration: Integration }> {
    return this.request('GET', `/connectors/integrations/${integrationId}`);
  }

  /**
   * Create integration
   */
  async createIntegration(data: {
    connectorType: string;
    displayName: string;
    credentialId?: string;
    settings?: Record<string, unknown>;
  }): Promise<{ integration: Integration }> {
    return this.request('POST', '/connectors/integrations', data);
  }

  /**
   * Update integration settings
   */
  async updateIntegration(
    id: string,
    data: { displayName?: string; isActive?: boolean },
  ): Promise<{ integration: Integration }> {
    return this.request('PATCH', `/connectors/integrations/${id}`, data);
  }

  /**
   * Start OAuth authorization
   */
  async authorizeIntegration(
    integrationId: string,
    data: { redirectUri: string; settings?: Record<string, unknown> },
  ): Promise<{ status: string; authorizationUrl?: string; state?: string }> {
    return this.request('POST', `/connectors/integrations/${integrationId}/authorize`, data);
  }

  /**
   * Trigger sync
   */
  async syncIntegration(
    integrationId: string,
    data?: { fromDate?: string; toDate?: string; periodId?: string },
  ): Promise<{ syncId: string; status: string; fetchedCount: number; transactions: unknown[] }> {
    return this.request('POST', `/connectors/integrations/${integrationId}/sync`, data || {});
  }

  /**
   * Get sync history
   */
  async getSyncHistory(integrationId: string): Promise<{ history: SyncLog[] }> {
    return this.request('GET', `/connectors/integrations/${integrationId}/sync-history`);
  }

  /**
   * Disconnect integration
   */
  async disconnectIntegration(integrationId: string): Promise<void> {
    await this.request('DELETE', `/connectors/integrations/${integrationId}`);
  }

  /**
   * List available tenants for an integration (Xero multi-org)
   */
  async getIntegrationTenants(integrationId: string): Promise<{
    tenants: Array<{ tenantId: string; tenantName: string; tenantType: string }>;
    currentTenantId: string | null;
  }> {
    return this.request('GET', `/connectors/integrations/${integrationId}/tenants`);
  }

  /**
   * Select tenant for an integration
   */
  async selectIntegrationTenant(
    integrationId: string,
    tenantId: string,
  ): Promise<{ success: boolean; tenantId: string }> {
    return this.request('PATCH', `/connectors/integrations/${integrationId}/tenant`, {
      tenantId,
    });
  }

  /**
   * Get external accounts from integration
   */
  async getExternalAccounts(
    integrationId: string,
  ): Promise<{ externalAccounts: ExternalAccount[]; mappings: AccountMapping[] }> {
    return this.request('GET', `/connectors/integrations/${integrationId}/accounts`);
  }

  /**
   * Get account mappings
   */
  async getAccountMappings(integrationId: string): Promise<{ mappings: AccountMapping[] }> {
    return this.request('GET', `/connectors/integrations/${integrationId}/mappings`);
  }

  /**
   * Add account mapping
   */
  async addAccountMapping(
    integrationId: string,
    data: { internalAccountId: string; externalAccountId: string; externalAccountName?: string },
  ): Promise<{ mapping: AccountMapping }> {
    return this.request('POST', `/connectors/integrations/${integrationId}/mappings`, data);
  }

  /**
   * Delete account mapping
   */
  async deleteAccountMapping(integrationId: string, mappingId: string): Promise<void> {
    await this.request('DELETE', `/connectors/integrations/${integrationId}/mappings/${mappingId}`);
  }

  /**
   * Get import statistics for integration
   */
  async getImportStats(integrationId: string): Promise<{ stats: ImportStats }> {
    return this.request('GET', `/connectors/integrations/${integrationId}/import-stats`);
  }

  // ============================================================================
  // Search
  // ============================================================================

  async search(
    q: string,
    types?: string,
    limit?: number,
  ): Promise<{ query: string; results: SearchResult[]; totalResults: number }> {
    const params = new URLSearchParams({ q });
    if (types) params.set('types', types);
    if (limit) params.set('limit', String(limit));
    return this.request('GET', `/search?${params}`);
  }

  // ============================================================================
  // BAS
  // ============================================================================

  async prepareBas(data: {
    periodId: string;
    autoPayOnLodge?: boolean;
  }): Promise<{ basReturn: BasReturn }> {
    return this.request('POST', '/bas/prepare', data);
  }

  async lodgeBas(
    basId: string,
    data?: { autoPayOnLodge?: boolean },
  ): Promise<{ basReturn: BasReturn }> {
    return this.request('POST', `/bas/${basId}/lodge`, data || {});
  }

  async listBasReturns(periodId?: string): Promise<{ basReturns: BasReturn[] }> {
    const qs = periodId ? `?periodId=${periodId}` : '';
    return this.request('GET', `/bas${qs}`);
  }

  async getBasReturn(basId: string): Promise<{ basReturn: BasReturn }> {
    return this.request('GET', `/bas/${basId}`);
  }

  async confirmAtoLodgment(
    basId: string,
    data: { atoReferenceNumber: string },
  ): Promise<{ basReturn: BasReturn }> {
    return this.request('POST', `/bas/${basId}/confirm-ato`, data);
  }

  async updateBasAdjustments(
    basId: string,
    overrides: Record<string, number | string>,
  ): Promise<{ basReturn: BasReturn }> {
    return this.request('PATCH', `/bas/${basId}/adjustments`, overrides);
  }

  async deleteBasReturn(id: string): Promise<{ success: boolean }> {
    return this.request('DELETE', `/bas/${id}`);
  }

  async getBasWorkflowStatus(periodId?: string): Promise<{ workflowStatus: BasWorkflowStatus }> {
    const qs = periodId ? `?periodId=${periodId}` : '';
    return this.request('GET', `/bas/workflow-status${qs}`);
  }

  // ============================================================================
  // Audit
  // ============================================================================

  async listAuditLogs(params?: {
    entityType?: string;
    entityId?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ auditLogs: AuditLogItem[] }> {
    const searchParams = new URLSearchParams();
    if (params?.entityType) searchParams.set('entityType', params.entityType);
    if (params?.entityId) searchParams.set('entityId', params.entityId);
    if (params?.limit) searchParams.set('limit', String(params.limit));
    if (params?.offset) searchParams.set('offset', String(params.offset));
    const qs = searchParams.toString();
    return this.request('GET', `/audit/logs${qs ? `?${qs}` : ''}`);
  }

  async verifyAuditChain(): Promise<AuditChainVerification> {
    return this.request('GET', '/audit/verify');
  }

  /**
   * Download audit logs as CSV
   */
  async downloadAuditLogCsv(filters?: { entityType?: string; entityId?: string }): Promise<void> {
    const searchParams = new URLSearchParams({ format: 'csv' });
    if (filters?.entityType) searchParams.set('entityType', filters.entityType);
    if (filters?.entityId) searchParams.set('entityId', filters.entityId);
    const normalizedPath = `/v1/audit/logs/export?${searchParams}`;
    const url = `${this.baseUrl}${normalizedPath}`;
    const headers: Record<string, string> = {};

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    } else if (this.organisationId && this.userId) {
      headers['X-Organisation-Id'] = this.organisationId;
      headers['X-User-Id'] = this.userId;
    }

    const response = await fetch(url, { method: 'GET', headers });
    if (!response.ok) {
      throw new ApiError('Failed to download audit log CSV', response.status);
    }

    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(blobUrl);
  }

  // ============================================================================
  // AI
  // ============================================================================

  async aiConsent(): Promise<{ consented: boolean; notice: string; message: string }> {
    return this.request('POST', '/ai/consent');
  }

  async aiChat(data: { message: string; sessionId?: string }): Promise<AiChatResponse> {
    return this.request('POST', '/ai/chat', data);
  }

  async aiChatHistory(
    sessionId: string,
  ): Promise<{ messages: AiChatMessage[]; sessionId: string }> {
    return this.request('GET', `/ai/chat/history/${sessionId}`);
  }

  async aiSearch(query: string): Promise<AiSearchResponse> {
    return this.request('POST', '/ai/search', { query });
  }

  async aiCategorize(data: {
    description: string;
    amountCents: number;
    date: string;
    reference?: string;
  }): Promise<AiCategorizeResponse> {
    return this.request('POST', '/ai/categorize', data);
  }

  async aiListAnomalies(acknowledged?: boolean): Promise<{ anomalies: AiAnomaly[] }> {
    const qs = acknowledged !== undefined ? `?acknowledged=${acknowledged}` : '';
    return this.request('GET', `/ai/anomalies${qs}`);
  }

  async aiScanAnomalies(): Promise<AiAnomalyScanResult> {
    return this.request('POST', '/ai/anomalies/scan');
  }

  async aiAcknowledgeAnomaly(id: string): Promise<{ anomaly: AiAnomaly }> {
    return this.request('POST', `/ai/anomalies/${id}/acknowledge`);
  }

  async aiForecast(): Promise<AiForecastResponse> {
    return this.request('GET', '/ai/forecast');
  }

  // ============================================================================
  // ClearLearn
  // ============================================================================

  async listCourses(category?: string): Promise<{ courses: LearnCourse[] }> {
    const qs = category ? `?category=${category}` : '';
    return this.request('GET', `/learn/courses${qs}`);
  }

  async getCourse(slug: string): Promise<{ course: LearnCourse }> {
    return this.request('GET', `/learn/courses/${slug}`);
  }

  async getLesson(
    courseSlug: string,
    lessonSlug: string,
  ): Promise<{ lesson: LearnLesson; course: LearnCourse }> {
    return this.request('GET', `/learn/courses/${courseSlug}/${lessonSlug}`);
  }

  async getCourseProgress(courseId: string): Promise<{ progress: CourseProgressSummary }> {
    return this.request('GET', `/learn/progress/${courseId}`);
  }

  async updateLessonProgress(data: {
    courseId: string;
    lessonId: string;
    status: 'IN_PROGRESS' | 'COMPLETED';
    quizScore?: number;
    timeSpentMinutes?: number;
  }): Promise<{ progress: LearnProgress; certificate: LearnCertificate | null }> {
    return this.request('POST', '/learn/progress', data);
  }

  async listCertificates(): Promise<{ certificates: LearnCertificate[] }> {
    return this.request('GET', '/learn/certificates');
  }

  /**
   * Download a certificate as PDF (same fetch+blob pattern as the
   * ledger/audit CSV downloads).
   */
  async downloadCertificatePdf(id: string, certificateNumber: string): Promise<void> {
    const normalizedPath = `/v1/learn/certificates/${id}/download`;
    const url = `${this.baseUrl}${normalizedPath}`;
    const headers: Record<string, string> = {};

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    } else if (this.organisationId && this.userId) {
      headers['X-Organisation-Id'] = this.organisationId;
      headers['X-User-Id'] = this.userId;
    }

    const response = await fetch(url, { method: 'GET', headers });
    if (!response.ok) {
      throw new ApiError('Failed to download certificate PDF', response.status);
    }

    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `certificate-${certificateNumber}.pdf`;
    link.click();
    URL.revokeObjectURL(blobUrl);
  }

  /** Public verification lookup — no auth needed. */
  async verifyCertificate(certificateNumber: string): Promise<CertificateVerification> {
    return this.request('GET', `/learn/certificates/verify/${certificateNumber}`);
  }

  async seedCourses(): Promise<{ seeded: number }> {
    return this.request('POST', '/learn/seed');
  }

  // ============================================================================
  // Demo Data Management
  // ============================================================================

  async listDemoDatasets(): Promise<{ datasets: DemoDataset[] }> {
    return this.request('GET', '/demo/datasets');
  }

  async resetDemoData(dataset: string): Promise<DemoResetResult> {
    return this.request('POST', '/demo/reset', { dataset });
  }

  // ============================================================================
  // Regulator Tokens
  // ============================================================================

  async listRegulatorTokens(): Promise<{ tokens: RegulatorToken[] }> {
    return this.request('GET', '/regulator-tokens');
  }

  async issueRegulatorToken(data: {
    name: string;
    expiryDays?: number;
  }): Promise<{ token: RegulatorToken & { plaintext: string }; warning: string }> {
    return this.request('POST', '/regulator-tokens', data);
  }

  async revokeRegulatorToken(tokenId: string): Promise<void> {
    return this.request('DELETE', `/regulator-tokens/${tokenId}`);
  }

  // ============================================================================
  // PayTo
  // ============================================================================

  async listPayToAgreements(): Promise<{ agreements: PayToAgreement[] }> {
    return this.request('GET', '/payto/agreements');
  }

  async createPayToAgreement(data: {
    provider: string;
    debtorName: string;
    debtorBSB: string;
    debtorAccountNumber: string;
    maxAmountCents: number;
    frequency?: string;
  }): Promise<{ agreement: PayToAgreement }> {
    return this.request('POST', '/payto/agreements', data);
  }

  async updatePayToAgreement(
    id: string,
    data: { status: string },
  ): Promise<{ agreement: PayToAgreement }> {
    return this.request('PATCH', `/payto/agreements/${id}`, data);
  }

  async submitPayToPayment(
    agreementId: string,
    data: { basReturnId: string; amountCents: number },
  ): Promise<{ payment: PayToPayment }> {
    return this.request('POST', `/payto/agreements/${agreementId}/pay`, data);
  }

  async listPayToPayments(): Promise<{ payments: PayToPayment[] }> {
    return this.request('GET', '/payto/payments');
  }

  // ============================================================================
  // Trust Accounts
  // ============================================================================

  async getTrustAccounts(): Promise<{ accounts: TrustAccount[] }> {
    return this.request('GET', '/trust-accounts');
  }

  async getTrustAccountSummary(): Promise<{ summary: TrustAccountSummary }> {
    return this.request('GET', '/trust-accounts/summary');
  }

  async fundTrustAccount(data: {
    accountId: string;
    amountCents: number;
    description?: string;
    periodId: string;
  }): Promise<{ entry: unknown }> {
    return this.request('POST', '/trust-accounts/fund', data);
  }

  // ============================================================================
  // Billing
  // ============================================================================

  async getBillingPlans(): Promise<{ plans: BillingPlan[] }> {
    return this.request('GET', '/billing/plans');
  }

  async getSubscription(): Promise<{ subscription: BillingSubscription }> {
    return this.request('GET', '/billing/subscription');
  }

  async createSubscription(data: {
    planSlug: string;
    billingCycle?: 'MONTHLY' | 'ANNUAL';
  }): Promise<{ subscription: unknown }> {
    return this.request('POST', '/billing/subscription', data);
  }

  async updateSubscription(data: {
    planSlug?: string;
    billingCycle?: 'MONTHLY' | 'ANNUAL';
  }): Promise<{ subscription: unknown }> {
    return this.request('PATCH', '/billing/subscription', data);
  }

  async cancelSubscription(): Promise<{ subscription: unknown }> {
    return this.request('DELETE', '/billing/subscription');
  }

  async reactivateSubscription(): Promise<{ subscription: unknown }> {
    return this.request('POST', '/billing/subscription/reactivate');
  }

  async getBillingInvoices(): Promise<{ invoices: BillingInvoice[] }> {
    return this.request('GET', '/billing/invoices');
  }

  async seedBillingPlans(): Promise<{ seeded: number; total: number }> {
    return this.request('POST', '/billing/seed-plans');
  }

  // ============================================================================
  // Ingest-Sweep
  // ============================================================================

  async getIngestSweepStatus(): Promise<IngestSweepStatus> {
    return this.request('GET', '/v1/ingest-sweep/status');
  }

  async triggerIngestSweep(): Promise<{ result: IngestSweepResult }> {
    return this.request('POST', '/v1/ingest-sweep/trigger');
  }

  async getIngestSweepHistory(limit?: number): Promise<{ logs: IngestSweepLog[] }> {
    return this.request('GET', `/v1/ingest-sweep/history${limit ? `?limit=${limit}` : ''}`);
  }

  // ============================================================================
  // Team Management
  // ============================================================================

  async getTeamMembers(): Promise<{ members: TeamMember[] }> {
    return this.request('GET', '/team/members');
  }

  async inviteTeamMember(data: {
    email: string;
    name: string;
    role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY';
  }): Promise<{ member: TeamMember }> {
    return this.request('POST', '/team/invite', data);
  }

  async updateTeamMemberRole(
    userId: string,
    role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY',
  ): Promise<{ member: TeamMember }> {
    return this.request('PATCH', `/team/members/${userId}`, { role });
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
    return this.request('PATCH', `/team/members/${userId}`, data);
  }

  async removeTeamMember(userId: string): Promise<{ success: boolean; message: string }> {
    return this.request('DELETE', `/team/members/${userId}`);
  }

  // ── ATO Monitor ──────────────────────────────────────────────────────

  async getAtoMonitorStatus(): Promise<{ monitors: AtoMonitor[] }> {
    return this.request('GET', '/ato-monitor/status');
  }

  async triggerAtoMonitorCheck(id?: string): Promise<{ checked: number; changed: number }> {
    if (id) return this.request('POST', `/ato-monitor/check/${id}`);
    return this.request('POST', '/ato-monitor/check');
  }

  async getAtoMonitorEvents(
    monitorId?: string,
    limit = 50,
  ): Promise<{ events: AtoMonitorEvent[] }> {
    if (monitorId) return this.request('GET', `/ato-monitor/events/${monitorId}?limit=${limit}`);
    return this.request('GET', `/ato-monitor/events?limit=${limit}`);
  }

  async addAtoMonitorUrl(data: {
    url: string;
    name: string;
    checkFrequency?: string;
  }): Promise<{ monitor: AtoMonitor }> {
    return this.request('POST', '/ato-monitor/urls', data);
  }

  async updateAtoMonitorUrl(
    id: string,
    data: { name?: string; checkFrequency?: string; enabled?: boolean },
  ): Promise<{ monitor: AtoMonitor }> {
    return this.request('PATCH', `/ato-monitor/urls/${id}`, data);
  }

  async deleteAtoMonitorUrl(id: string): Promise<{ success: boolean }> {
    return this.request('DELETE', `/ato-monitor/urls/${id}`);
  }

  async seedAtoMonitorDefaults(): Promise<{ seeded: number }> {
    return this.request('POST', '/ato-monitor/seed');
  }

  // ─── Bulk BAS ───────────────────────────────────────────────────

  async prepareBulkBas(data: { periodIds: string[]; autoPayOnLodge?: boolean }): Promise<{
    summary: { total: number; succeeded: number; failed: number };
    results: Array<{ periodId: string; status: string; basReturn?: unknown; error?: string }>;
  }> {
    return this.request('POST', '/bas/prepare-bulk', data);
  }

  // ─── SLA Dashboard ─────────────────────────────────────────────

  async getSlaDashboard(): Promise<{
    generatedAt: string;
    overallCompliancePercent: number;
    services: Array<{
      serviceType: string;
      total: number;
      compliant: number;
      atRisk: number;
      breached: number;
    }>;
  }> {
    return this.request('GET', '/sla/dashboard');
  }

  async getSlaDetails(serviceType: string): Promise<{
    serviceType: string;
    items: Array<Record<string, unknown>>;
  }> {
    return this.request('GET', `/sla/details?serviceType=${serviceType}`);
  }

  // ─── SSO Configuration ─────────────────────────────────────────

  async getSsoConfig(): Promise<{ config: Record<string, unknown> | null }> {
    return this.request('GET', '/sso/config');
  }

  async updateSsoConfig(
    config: Record<string, unknown>,
  ): Promise<{ config: Record<string, unknown> }> {
    return this.request('PATCH', '/sso/config', config);
  }

  async deleteSsoConfig(): Promise<{ ok: boolean }> {
    return this.request('DELETE', '/sso/config');
  }

  async testSsoConnection(): Promise<{
    success: boolean;
    message: string;
    latencyMs?: number;
  }> {
    return this.request('POST', '/sso/test');
  }

  // ── User Preferences ───────────────────────────────────────────

  async getUserPreferences(): Promise<{ preferences: UserPreferences }> {
    return this.request('GET', '/users/me/preferences');
  }

  async updateUserPreferences(
    data: Partial<UserPreferences>,
  ): Promise<{ preferences: UserPreferences }> {
    return this.request('PATCH', '/users/me/preferences', data);
  }

  async getReEngagement(): Promise<ReEngagementStatus> {
    return this.request('GET', '/users/me/re-engagement');
  }

  // ── Sync Status ───────────────────────────────────────────────────────────

  async getSyncStatus(): Promise<SyncStatus> {
    return this.request('GET', '/sync/status');
  }
}

// ============================================================================
// Connector Types
// ============================================================================

export interface ConnectorInfo {
  type: string;
  name: string;
  description: string;
  version: string;
  category:
    | 'BANK_FEED'
    | 'ACCOUNTING_SOFTWARE'
    | 'PAYROLL_SYSTEM'
    | 'ATO_PORTAL'
    | 'PAYMENT_GATEWAY';
  authMethod: 'OAUTH2' | 'API_KEY' | 'MACHINE_CREDENTIAL';
  capabilities: {
    canFetchTransactions: boolean;
    canPushEntries: boolean;
    canReceiveWebhooks: boolean;
    canFetchAccounts: boolean;
    canFetchContacts: boolean;
    supportsRealTimeSync: boolean;
  };
  logoUrl?: string;
  documentationUrl?: string;
  displayCategory?: string;
}

export interface Integration {
  id: string;
  organisationId: string;
  connectorType: string;
  displayName: string;
  status: 'PENDING_AUTHORIZATION' | 'CONNECTED' | 'ERROR' | 'EXPIRED' | 'DISCONNECTED';
  externalUserId?: string;
  externalTenantId?: string;
  lastSyncAt?: string;
  lastSyncStatus?: string;
  syncCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SyncLog {
  id: string;
  integrationId: string;
  syncType: string;
  status: string;
  fetchedCount: number;
  importedCount: number;
  skippedCount: number;
  failedCount: number;
  errors?: string;
  startedAt: string;
  completedAt?: string;
  durationMs?: number;
}

export interface ExternalAccount {
  internalAccountId: string;
  externalAccountId: string;
  externalAccountName?: string;
  isActive: boolean;
}

export interface AccountMapping {
  id: string;
  integrationId: string;
  organisationId: string;
  internalAccountId: string;
  externalAccountId: string;
  externalAccountName?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  account?: Account;
}

export interface ImportStats {
  totalImported: number;
  lastImportedAt: string | null;
  lastTransactionDate: string | null;
}

export interface NextAction {
  id: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  targetPath: string;
}

export interface AlertItem {
  id: string;
  organisationId: string;
  periodId: string | null;
  alertType: string;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
  title: string;
  description: string;
  ruleId: string | null;
  evidence: Record<string, unknown> | null;
  acknowledged: boolean;
  acknowledgedAt: string | null;
  acknowledgedByUserId: string | null;
  acknowledgementReason: string | null;
  createdAt: string;
  period?: { periodType: string; startDate: string; endDate: string } | null;
}

export interface ObligationItem {
  id: string;
  organisationId: string;
  periodId: string;
  version: number;
  obligationType: string;
  dueDate: string;
  amountCents: number;
  status: 'PENDING' | 'SATISFIED' | 'OVERDUE' | 'WAIVED';
  satisfiedAt: string | null;
  satisfiedByUserId: string | null;
  evidencePackId: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  period?: { periodType: string; startDate: string; endDate: string } | null;
  evidencePack?: { id: string; packId: string; generatedAt: string } | null;
}

export interface IncidentItem {
  id: string;
  organisationId: string;
  incidentType: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  title: string;
  description: string;
  affectedEntities: Record<string, unknown>[] | null;
  rootCause: string | null;
  resolution: string | null;
  resolvedAt: string | null;
  resolvedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// Search Types
// ============================================================================

export interface SearchResult {
  type: string;
  id: string;
  title: string;
  subtitle?: string;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// BAS Workflow Status Types
// ============================================================================

export interface BasWorkflowStepStatus {
  status: 'complete' | 'current' | 'pending';
  detail: string;
}

export interface BasWorkflowStatus {
  readiness: 'NOT_STARTED' | 'IN_PROGRESS' | 'READY' | 'COMPLETE';
  periodId: string | null;
  period: {
    id: string;
    periodType: string;
    startDate: string;
    endDate: string;
    status: string;
  } | null;
  integrations: {
    connectedCount: number;
    hasSynced: boolean;
    entryCount: number;
  };
  ledger: {
    entryCount: number;
    totalDebitsCents: number;
    totalCreditsCents: number;
  };
  allocation: {
    totalExpectedCents: number;
    totalAllocatedCents: number;
    totalGapCents: number;
    isComplete: boolean;
  } | null;
  reconciliation: {
    status: 'BALANCED' | 'UNBALANCED' | 'NOT_RUN';
    totalVarianceCents: number;
    topVariances: Array<{
      taxType: string;
      varianceCents: number;
      status: string;
    }>;
  };
  bas: {
    id: string;
    status: string;
    totalPayableCents: number;
    gstPayableCents: number;
    w4TotalPAYGWCents: number;
    label1AGSTOnSalesCents: number;
    label1BGSTPurchasesCents: number;
    t9InstalmentAmountCents: number;
    atoReferenceNumber: string | null;
  } | null;
  obligation: {
    id: string;
    obligationType: string;
    dueDate: string;
    status: string;
    daysUntilDue: number;
    isOverdue: boolean;
  } | null;
  steps: [
    BasWorkflowStepStatus,
    BasWorkflowStepStatus,
    BasWorkflowStepStatus,
    BasWorkflowStepStatus,
    BasWorkflowStepStatus,
  ];
}

// ============================================================================
// Audit Types
// ============================================================================

export interface AuditLogItem {
  id: string;
  organisationId: string;
  entityType: string;
  entityId: string;
  action: string;
  actorUserId: string | null;
  requestId: string | null;
  previousHash: string | null;
  currentHash: string;
  changes: string | null;
  metadata: string | null;
  createdAt: string;
}

// ============================================================================
// AI Types
// ============================================================================

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface AiChatResponse {
  role: 'assistant';
  content: string;
  sessionId: string;
}

export interface AiSearchResponse {
  query: string;
  interpretation: string;
  results: Array<{
    id: string;
    entryType: string;
    amountCents: number;
    description: string | null;
  }>;
}

export interface AiCategorizeResponse {
  entryType: string;
  confidence: number;
  reasoning: string;
  suggestedAccountCode: string;
}

export interface AiAnomaly {
  id: string;
  anomalyType: string;
  periodId: string;
  description: string;
  severity: string;
  zScore: number;
  acknowledged: boolean;
  createdAt: string;
}

export interface AiAnomalyScanResult {
  periodsAnalyzed: number;
  anomalies: AiAnomaly[];
  message?: string;
}

export interface AiForecastResponse {
  forecast: {
    nextPeriod: {
      paygwCents: number;
      gstCents: number;
      totalCents: number;
    };
    confidence: string;
    trends: {
      paygw: string;
      gst: string;
    };
  } | null;
  historical: Array<{
    periodId: string;
    paygwCents: number;
    gstCents: number;
  }>;
  message?: string;
}

// ============================================================================
// ClearLearn Types
// ============================================================================

export interface LearnCourse {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  difficultyLevel: string;
  estimatedMinutes: number;
  isPublished: boolean;
  sortOrder: number;
  /** ISO date the course content was last reviewed against ATO guidance. */
  reviewedAt?: string | null;
  /** Tax year the course figures apply to, e.g. "2025-26". */
  appliesToTaxYear?: string | null;
  lessons?: LearnLesson[];
}

export interface LearnLesson {
  id: string;
  slug: string;
  title: string;
  content: string;
  sortOrder: number;
  estimatedMinutes: number;
  quizQuestions?: string | null;
}

export interface LearnProgress {
  id: string;
  userId: string;
  organisationId: string;
  courseId: string;
  lessonId: string | null;
  status: string;
  quizScore: number | null;
  completedAt: string | null;
  timeSpentMinutes: number;
}

export interface CourseProgressSummary {
  courseId: string;
  totalLessons: number;
  completedLessons: number;
  percentComplete: number;
  lessonProgress: LearnProgress[];
}

export interface LearnCertificate {
  id: string;
  userId: string;
  organisationId: string;
  courseId: string;
  /** Course title, joined server-side — the UI must never show courseId. */
  courseTitle?: string | null;
  certificateNumber: string;
  issuedAt: string;
  expiresAt: string | null;
  /**
   * Average quiz score across assessed lessons only. Null when no lesson
   * in the course had a quiz — never render this as 100%.
   */
  averageQuizScore: number | null;
  totalTimeMinutes: number;
}

export interface CertificateVerification {
  certificateNumber: string;
  courseTitle: string | null;
  issuedAt: string;
  expiresAt: string | null;
  status: 'VALID' | 'EXPIRED';
}

// ============================================================================
// Billing Types
// ============================================================================

export interface BillingPlan {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  monthlyCents: number;
  annualCents: number;
  maxUsers: number;
  maxClients: number;
  features: {
    aiFeatures: boolean;
    payTo: boolean;
    evidencePacks: boolean;
    prioritySupport: boolean;
    apiAccess: boolean;
    customBranding: boolean;
  };
  isActive: boolean;
  displayOrder: number;
}

export interface BillingSubscription {
  id: string;
  plan: string;
  planSlug: string;
  status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
  billingCycle: 'MONTHLY' | 'ANNUAL';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  trialEndsAt: string | null;
  trialDaysRemaining: number | null;
  cancelledAt: string | null;
  features: {
    maxUsers: number;
    maxClients: number;
    aiFeatures: boolean;
    payToEnabled: boolean;
    evidencePacks: boolean;
    prioritySupport: boolean;
    apiAccess: boolean;
    customBranding: boolean;
  };
  usage: {
    users: number;
    clients: number;
    periodsThisMonth: number;
    basLodgmentsThisMonth: number;
    evidencePacksGenerated: number;
    storageEstimateBytes: number;
  };
  pricing: {
    monthlyAud: number;
    annualAud: number;
  };
}

export interface BillingInvoice {
  id: string;
  invoiceNumber: string;
  description: string;
  amountCents: number;
  taxCents: number;
  totalCents: number;
  status: 'DRAFT' | 'ISSUED' | 'PAID' | 'VOID' | 'OVERDUE';
  issuedAt: string;
  dueAt: string;
  paidAt: string | null;
}

// ============================================================================
// Evidence Pack Types
// ============================================================================

export interface EvidencePackSummary {
  id: string;
  packId: string;
  periodId: string;
  periodLabel: string;
  generatedAt: string;
  format: string;
  manifestHash: string;
  fileCount: number;
  sizeBytes: number;
  verified: boolean;
  downloadUrl: string;
}

// ============================================================================
// Demo Types
// ============================================================================

export interface DemoDataset {
  id: string;
  name: string;
  description: string;
  features: string[];
}

export interface DemoResetResult {
  dataset: string;
  cleaned: boolean;
  seeded: {
    organisation: boolean;
    users: number;
    accounts: number;
    periods: number;
    ledgerEntries: number;
    obligations: number;
    alerts: number;
    incidents: number;
    basReturns: number;
    connectorIntegrations: number;
    aiAnomalies: number;
    courses: number;
  };
}

export interface RegulatorToken {
  id: string;
  name: string;
  issuedByUserId: string;
  issuedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
  useCount: number;
  isValid: boolean;
}

// ============================================================================
// Team Types
// ============================================================================

export interface TeamMember {
  id: string;
  email: string;
  name?: string;
  role: string;
  isActive: boolean;
  mfaEnabled: boolean;
  mfaRequired: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// ATO Monitor Types
// ============================================================================

export interface AtoMonitor {
  id: string;
  url: string;
  name: string;
  enabled: boolean;
  isCustom: boolean;
  checkFrequency: string;
  lastHash: string;
  lastChecked: string;
  lastResponseMs: number | null;
  lastStatusCode: number | null;
  uptimeCount: number;
  downtimeCount: number;
  uptimePercent: number;
  createdAt: string;
}

export interface AtoMonitorEvent {
  id: string;
  monitorId: string;
  eventType: string;
  statusCode: number | null;
  responseMs: number | null;
  previousHash: string | null;
  newHash: string | null;
  errorMessage: string | null;
  createdAt: string;
}

// ============================================================================
// User Preferences Types
// ============================================================================

export interface UserPreferences {
  tourCompleted?: boolean;
  reEngagementDismissedAt?: string;
}

export interface ReEngagementStatus {
  show: boolean;
  daysSinceLastLogin?: number;
  newAlertCount?: number;
  upcomingObligationCount?: number;
  pendingBasCount?: number;
}

export interface SyncStatus {
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  pendingChanges: number;
  isOnline: boolean;
}

/**
 * Create an API client with demo credentials (no auth token).
 * For rich demo data, use DemoApiClient from ./demoClient instead.
 */
export function createDemoClient(): ApiClient {
  return new ApiClient('demo_org_clearcompliance_v1', 'demo_user_admin');
}

export interface ReserveReport {
  simulation: true;
  version: number;
  asOf: string;
  scenario: string;
  decision: string;
  reason: string | null;
  gstCollected: number;
  gstCredits: number;
  paygw: number | null;
  due: number | null;
  reserve: number;
  withdrawalCents: number;
  projected: number;
  projectedGap: number | null;
  after: number;
  remainingGap: number | null;
  available: number | null;
}
