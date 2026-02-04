/**
 * API Client for ClearCompliance
 *
 * Provides typed access to the API Gateway endpoints.
 *
 * @module @clearcompliance/webapp
 */

// Types for API responses
export interface Period {
  id: string;
  organisationId: string;
  periodType: 'QUARTERLY' | 'MONTHLY';
  startDate: string;
  endDate: string;
  status: 'OPEN' | 'LOCKED';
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

/**
 * API Error class
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public details?: unknown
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
export class ApiClient {
  private baseUrl: string;

  constructor(
    private organisationId: string,
    private userId: string,
    baseUrl?: string
  ) {
    this.baseUrl = baseUrl || import.meta.env.VITE_API_URL || '';
  }

  /**
   * Make an authenticated API request
   */
  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Organisation-Id': this.organisationId,
        'X-User-Id': this.userId,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      let errorMessage = 'API request failed';
      let details: unknown;

      try {
        const errorData = await response.json();
        errorMessage = errorData.message || errorMessage;
        details = errorData;
      } catch {
        // Ignore JSON parse errors
      }

      throw new ApiError(errorMessage, response.status, details);
    }

    return response.json();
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
    force?: boolean
  ): Promise<{ period: Period; snapshot: unknown }> {
    const query = force ? '?force=true' : '';
    return this.request('POST', `/periods/${periodId}/lock${query}`);
  }

  /**
   * Reopen a period
   */
  async reopenPeriod(
    periodId: string,
    reason: string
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

  // ============================================================================
  // Allocations
  // ============================================================================

  /**
   * Calculate allocation recommendations
   */
  async calculateAllocations(
    periodId: string
  ): Promise<{ allocation: AllocationResult }> {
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
  async reconcilePeriod(
    periodId: string
  ): Promise<{ reconciliation: ReconciliationResult }> {
    return this.request('POST', '/reconciliation/reconcile', { periodId });
  }

  /**
   * Get reconciliation status
   */
  async getReconciliation(
    periodId: string
  ): Promise<{ reconciliation: ReconciliationResult }> {
    return this.request('GET', `/reconciliation/${periodId}`);
  }

  /**
   * Check if period can be locked
   */
  async canLockPeriod(
    periodId: string
  ): Promise<{ canLock: boolean; reason?: string }> {
    return this.request('GET', `/reconciliation/${periodId}/can-lock`);
  }

  // ============================================================================
  // Evidence
  // ============================================================================

  /**
   * Generate evidence pack
   */
  async generateEvidence(
    periodId: string
  ): Promise<{ pack: unknown; manifest: unknown }> {
    return this.request('POST', '/evidence/generate', { periodId });
  }

  // ============================================================================
  // Tax Calculations
  // ============================================================================

  /**
   * Calculate tax
   */
  async calculateTax(data: {
    taxType: 'PAYGW' | 'GST' | 'SUPER';
    amountCents: number;
    effectiveDate: string;
    options?: {
      payPeriod?: 'WEEKLY' | 'FORTNIGHTLY' | 'MONTHLY' | 'QUARTERLY';
      claimsTaxFreeThreshold?: boolean;
      isGstInclusive?: boolean;
    };
  }): Promise<{ calculation: unknown }> {
    return this.request('POST', '/tax/calculate', data);
  }
}

/**
 * Create an API client with demo credentials
 */
export function createDemoClient(): ApiClient {
  return new ApiClient('demo_org', 'demo_user');
}
