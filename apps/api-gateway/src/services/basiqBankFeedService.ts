// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Basiq bank-feed service — wire the read-only feed into the app
 *
 * WHY THIS EXISTS
 * ---------------
 * Basiq was registered as a connector (connectorRegistry.register('BASIQ')
 * in routes/connectors.ts) and described in demo data as "Secure bank feed
 * ... via Basiq Open Banking", but the wiring stopped there:
 *   - No BASIQ_API_KEY (or API URL / consent URL) exists in config
 *     (packages/shared/src/config/schema.ts has Xero keys and no Basiq
 *     keys at all; there is no .env.example in the repo snapshot).
 *   - No Basiq consent endpoint exists: the generic OAuth authorize route
 *     is the only path, and Basiq's flow is a hosted consent UI at
 *     consent.basiq.io, not a generic OAuth callback the app can drive
 *     blindly.
 *   - No bank-feed verification exists: nothing ever matched a Basiq
 *     account back to a LinkedBankAccount (BSB + last-4 + holder name),
 *     so a feed could be attached to the wrong account and no check
 *     would catch it.
 *   - The webapp client (apps/webapp/src/api/client.ts) has generic
 *     connector methods (list/create/authorize/sync/tenants) but no
 *     Basiq consent or verify methods; the only Basiq UI is demo data.
 *
 * This service completes the wiring at the server layer: it calls the
 * Basiq API (au-api.basiq.io) with an API key supplied by config (never
 * hard-coded, never logged), starts a CDR consent, lists the accounts a
 * consent covers, and verifies a LinkedBankAccount against the feed —
 * BSB + account last-4 + holder legal name must all agree before the
 * account is marked VERIFIED via BASIQ_CDR. It is read-only: Basiq
 * exposes no push/write of entries, and this service never attempts one
 * (canPushEntries: false in the connector's own terms).
 *
 * The HTTP layer is injected (BasiqHttp) so the logic is unit-testable
 * without a Basiq key or network. The companion config patch adds
 * BASIQ_API_KEY / BASIQ_API_URL / BASIQ_CONSENT_URL; without a key the
 * service fails closed with a message naming the missing key.
 *
 * EXTERNAL (not code): a Basiq API key, a Basiq commercial agreement,
 * and a CDR consent flow in production all sit outside this repo. Until
 * those exist, this service can only run against Basiq's sandbox/test
 * credentials, and verifyLinkedBankAccount() will refuse with
 * "Basiq is not configured" rather than pretend a feed exists.
 */

import { maskAccountNumber } from '@clearcompliance/shared';

export interface BasiqConfig {
  apiKey: string | null | undefined;
  apiUrl: string;
  consentUrl: string;
}

export function requireBasiqConfig(config: BasiqConfig): {
  apiKey: string;
  apiUrl: string;
  consentUrl: string;
} {
  if (!config.apiKey) {
    throw new Error(
      'Basiq is not configured: BASIQ_API_KEY is not set. Obtain an API key ' +
        'from Basiq (commercial agreement required) and set it in the server ' +
        'environment; bank-feed verification is unavailable until then.',
    );
  }
  return { apiKey: config.apiKey, apiUrl: config.apiUrl, consentUrl: config.consentUrl };
}

/** Minimal HTTP surface the service needs (fetch-compatible). */
export interface BasiqHttp {
  request(input: {
    method: 'GET' | 'POST';
    url: string;
    headers: Record<string, string>;
    body?: unknown;
  }): Promise<{ status: number; json: unknown }>;
}

/** A Basiq account as returned by GET /users/:userId/accounts. */
export interface BasiqAccount {
  id: string;
  accountNo: string;
  bsb?: string;
  name?: string;
  accountHolder?: string;
  institution?: { shortName?: string; name?: string };
}

/** A Basiq transaction as returned by GET /users/:userId/transactions. */
export interface BasiqTransaction {
  id: string;
  amount: string; // decimal dollars, e.g. "-123.45"
  postDate: string; // ISO date
  description?: string;
  account?: { id: string };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return {};
  return value as Record<string, unknown>;
}

function parseBasiqAccounts(payload: unknown): BasiqAccount[] {
  const data = asRecord(payload).data;
  if (!Array.isArray(data)) return [];
  return data.map((row) => {
    const r = asRecord(row);
    const account = asRecord(r.account);
    return {
      id: String(r.id ?? ''),
      accountNo: String(r.accountNo ?? account.accountNo ?? ''),
      bsb: r.bsb != null ? String(r.bsb) : undefined,
      name: r.name != null ? String(r.name) : undefined,
      accountHolder: r.accountHolder != null ? String(r.accountHolder) : undefined,
      institution: r.institution ? { shortName: String(asRecord(r.institution).shortName ?? '') } : undefined,
    };
  });
}

function parseBasiqTransactions(payload: unknown): BasiqTransaction[] {
  const data = asRecord(payload).data;
  if (!Array.isArray(data)) return [];
  return data.map((row) => {
    const r = asRecord(row);
    return {
      id: String(r.id ?? ''),
      amount: String(r.amount ?? '0'),
      postDate: String(r.postDate ?? ''),
      description: r.description != null ? String(r.description) : undefined,
      account: r.account ? { id: String(asRecord(r.account).id ?? '') } : undefined,
    };
  });
}

export class BasiqBankFeedService {
  private readonly apiKey: string;
  private readonly apiUrl: string;
  private readonly consentUrl: string;
  private readonly http: BasiqHttp;

  constructor(config: BasiqConfig, http: BasiqHttp) {
    const resolved = requireBasiqConfig(config);
    this.apiKey = resolved.apiKey;
    this.apiUrl = resolved.apiUrl.replace(/\/$/, '');
    this.consentUrl = resolved.consentUrl.replace(/\/$/, '');
    this.http = http;
  }

  private headers(): Record<string, string> {
    return { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' };
  }

  /**
   * Start a Basiq CDR consent for a user. Returns the hosted consent URL
   * (consent.basiq.io) the user must be sent to. Basiq owns the consent
   * UI; this app never sees or stores bank login credentials.
   */
  async startConsent(input: {
    userId: string;
    institutionId?: string;
  }): Promise<{ consentUrl: string; userId: string }> {
    const res = await this.http.request({
      method: 'POST',
      url: `${this.apiUrl}/users/${encodeURIComponent(input.userId)}/auth/link`,
      headers: this.headers(),
      body: input.institutionId ? { institutionId: input.institutionId } : {},
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`Basiq consent request failed (HTTP ${res.status})`);
    }
    // The hosted link is returned by Basiq; fall back to the configured
    // consent base URL if the response does not carry one.
    const link = asRecord(asRecord(res.json).data).link;
    return {
      consentUrl: typeof link === 'string' && link.length > 0 ? link : this.consentUrl,
      userId: input.userId,
    };
  }

  /** List the bank accounts a Basiq consent covers for a user. */
  async listAccounts(userId: string): Promise<BasiqAccount[]> {
    const res = await this.http.request({
      method: 'GET',
      url: `${this.apiUrl}/users/${encodeURIComponent(userId)}/accounts`,
      headers: this.headers(),
    });
    if (res.status !== 200) {
      throw new Error(`Basiq account list failed (HTTP ${res.status})`);
    }
    return parseBasiqAccounts(res.json);
  }

  /** List transactions for a user (read-only; Basiq cannot push entries). */
  async listTransactions(
    userId: string,
    filter?: { fromDate?: string; toDate?: string },
  ): Promise<BasiqTransaction[]> {
    const parts: string[] = [];
    if (filter?.fromDate) parts.push(`filter.postDate.gteq=${encodeURIComponent(filter.fromDate)}`);
    if (filter?.toDate) parts.push(`filter.postDate.lteq=${encodeURIComponent(filter.toDate)}`);
    const query = parts.join('&');
    const res = await this.http.request({
      method: 'GET',
      url: `${this.apiUrl}/users/${encodeURIComponent(userId)}/transactions${query ? `?${query}` : ''}`,
      headers: this.headers(),
    });
    if (res.status !== 200) {
      throw new Error(`Basiq transaction list failed (HTTP ${res.status})`);
    }
    return parseBasiqTransactions(res.json);
  }

  /**
   * Verify a linked bank account against the live Basiq feed. All three
   * must agree: BSB, account last-4, and holder legal name (case-insensitive).
   * Returns the matched Basiq account id for the audit trail.
   *
   * @throws Error naming which check failed. A failed verification must
   *   leave the linked account PENDING/FAILED — never mark it VERIFIED.
   */
  async verifyLinkedBankAccount(input: {
    basiqUserId: string;
    linkedBankAccount: {
      bsb: string;
      maskedLast4: string;
      holderLegalName: string;
    };
  }): Promise<{ basiqAccountId: string; institutionName: string | null }> {
    const accounts = await this.listAccounts(input.basiqUserId);
    const wantLast4 = input.linkedBankAccount.maskedLast4.replace(/\*/g, '');
    const candidates = accounts.filter(
      (a) => a.bsb === input.linkedBankAccount.bsb && maskAccountNumber(a.accountNo) === input.linkedBankAccount.maskedLast4,
    );
    if (candidates.length === 0) {
      throw new Error(
        'Basiq verification failed: no account in the Basiq feed matches this ' +
          `BSB and account ending ${wantLast4}; check the BSB/account number or re-link the feed`,
      );
    }
    const holder = input.linkedBankAccount.holderLegalName.trim().toLowerCase();
    const matched = candidates.find((a) => {
      const feedHolder = (a.accountHolder ?? a.name ?? '').trim().toLowerCase();
      return feedHolder.length > 0 && feedHolder === holder;
    });
    if (!matched) {
      throw new Error(
        'Basiq verification failed: the BSB and account match, but the account-holder ' +
          'name in the feed does not match the holder legal name on the linked account',
      );
    }
    return {
      basiqAccountId: matched.id,
      institutionName: matched.institution?.shortName ?? matched.institution?.name ?? null,
    };
  }

  /**
   * Find the Basiq transaction that evidences a trust-account funding:
   * same account, same amount (to the cent), on the funding's value date.
   * Used by the funding flow's BASIQ_CDR evidence path.
   */
  async findFundingTransaction(input: {
    basiqUserId: string;
    basiqAccountId: string;
    amountCents: number;
    valueDate: string;
  }): Promise<BasiqTransaction | null> {
    const transactions = await this.listTransactions(input.basiqUserId, {
      fromDate: input.valueDate,
      toDate: input.valueDate,
    });
    const want = input.amountCents;
    return (
      transactions.find((t) => {
        if (t.account?.id && t.account.id !== input.basiqAccountId) return false;
        const cents = Math.round(Math.abs(Number(t.amount)) * 100);
        return cents === want && t.postDate.slice(0, 10) === input.valueDate;
      }) ?? null
    );
  }
}
