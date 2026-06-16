// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Xero Connector Tests
 *
 * Tests PKCE, rate limit retry, webhook signature verification,
 * and core connector lifecycle.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createHmac, createHash } from 'node:crypto';
import { XeroConnector } from './xero.js';

describe('XeroConnector', () => {
  describe('Static Info', () => {
    it('should have correct static info', () => {
      const info = XeroConnector.info;
      expect(info.type).toBe('xero');
      expect(info.name).toBe('Xero Accounting');
      expect(info.category).toBe('ACCOUNTING_SOFTWARE');
      expect(info.authMethod).toBe('OAUTH2');
      expect(info.version).toBe('1.0.0');
      expect(info.capabilities.canFetchTransactions).toBe(true);
      expect(info.capabilities.canPushEntries).toBe(true);
      expect(info.capabilities.canReceiveWebhooks).toBe(true);
      expect(info.capabilities.canFetchAccounts).toBe(true);
    });

    it('should create connector via factory', () => {
      const connector = XeroConnector.factory({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: {},
      });
      expect(connector.id).toBe('xero');
      expect(connector.name).toBe('Xero Accounting');
      expect(connector.type).toBe('ACCOUNTING_SOFTWARE');
    });
  });

  describe('Initialization', () => {
    it('should reject initialization with missing credentials', async () => {
      const connector = new XeroConnector();
      await expect(connector.initialize({ credentials: {}, settings: {} })).rejects.toThrow(
        'Client ID and Client Secret are required',
      );
    });

    it('should reject initialization with missing clientSecret', async () => {
      const connector = new XeroConnector();
      await expect(
        connector.initialize({ credentials: { clientId: 'test' }, settings: {} }),
      ).rejects.toThrow('Client ID and Client Secret are required');
    });

    it('should initialize successfully with valid credentials', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });
      // Should not throw
      expect(connector.id).toBe('xero');
    });
  });

  describe('PKCE (RFC 7636)', () => {
    it('should include code_challenge and code_challenge_method in authorization URL', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      const result = await connector.connect();

      expect(result.status).toBe('PENDING_AUTHORIZATION');
      expect(result.authorizationUrl).toBeDefined();
      expect(result.codeVerifier).toBeDefined();
      expect(result.state).toBeDefined();

      // Parse the authorization URL
      const url = new URL(result.authorizationUrl!);
      expect(url.searchParams.get('code_challenge')).toBeDefined();
      expect(url.searchParams.get('code_challenge_method')).toBe('S256');
      expect(url.searchParams.get('response_type')).toBe('code');
      expect(url.searchParams.get('client_id')).toBe('test-id');
    });

    it('should generate correct S256 code_challenge from code_verifier', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      const result = await connector.connect();
      const url = new URL(result.authorizationUrl!);
      const codeChallenge = url.searchParams.get('code_challenge')!;
      const codeVerifier = result.codeVerifier!;

      // Verify S256: base64url(SHA-256(code_verifier))
      const expectedChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

      expect(codeChallenge).toBe(expectedChallenge);
    });

    it('should generate code_verifier of correct length (128 chars hex)', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      const result = await connector.connect();
      expect(result.codeVerifier).toBeDefined();
      expect(result.codeVerifier!.length).toBe(128);
      // Should be hex characters
      expect(result.codeVerifier).toMatch(/^[0-9a-f]+$/);
    });

    it('should generate unique state and verifier each time', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      const result1 = await connector.connect();
      const result2 = await connector.connect();

      expect(result1.state).not.toBe(result2.state);
      expect(result1.codeVerifier).not.toBe(result2.codeVerifier);
    });
  });

  describe('Rate Limit Retry', () => {
    let connector: XeroConnector;

    beforeEach(async () => {
      connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback', tenantId: 'tenant-123' },
      });
      // Simulate connected state
      (connector as unknown as { isConnected: boolean }).isConnected = true;
      (connector as unknown as { accessToken: string }).accessToken = 'test-token';
      (connector as unknown as { tokenExpiresAt: Date }).tokenExpiresAt = new Date(
        Date.now() + 3600000,
      );
      (connector as unknown as { tenantId: string }).tenantId = 'tenant-123';
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should retry on 429 with exponential backoff', async () => {
      let callCount = 0;
      vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
        callCount++;
        if (callCount <= 2) {
          return new Response('Rate limited', {
            status: 429,
            headers: { 'Retry-After': '1' },
          });
        }
        return new Response(
          JSON.stringify({
            Id: '1',
            Status: 'OK',
            Accounts: [
              {
                AccountID: 'acc-1',
                Code: '200',
                Name: 'Sales',
                Type: 'REVENUE',
                Status: 'ACTIVE',
                Class: 'REVENUE',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      });

      // Mock sleep to avoid real delays in tests
      const sleepSpy = vi
        .spyOn(connector as unknown as { sleep: (ms: number) => Promise<void> }, 'sleep')
        .mockResolvedValue(undefined);

      const accounts = await connector.getAccounts!();
      expect(accounts).toHaveLength(1);
      expect(callCount).toBe(3); // 2 retries + 1 success
      expect(sleepSpy).toHaveBeenCalledTimes(2);
    });

    it('should throw after max retries exhausted', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
        return new Response('Rate limited', {
          status: 429,
          headers: { 'Retry-After': '1' },
        });
      });

      vi.spyOn(
        connector as unknown as { sleep: (ms: number) => Promise<void> },
        'sleep',
      ).mockResolvedValue(undefined);

      // getAccounts catches errors and returns [], so use healthCheck which re-throws
      const result = await connector.healthCheck();
      expect(result.status).toBe('unhealthy');
      expect(result.error).toContain('Rate limited');
    });
  });

  describe('Webhook Signature Verification', () => {
    it('should verify valid HMAC-SHA256 signature', async () => {
      const connector = new XeroConnector();
      const webhookKey = 'test-webhook-secret-key-12345';

      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { webhookKey },
      });

      const rawBody = JSON.stringify({
        events: [
          {
            resourceUrl: 'https://api.xero.com/api.xro/2.0/Invoices/abc-123',
            resourceId: 'abc-123',
            eventType: 'UPDATE',
            eventDateUtc: '2026-02-17T10:00:00Z',
            tenantId: 'tenant-456',
          },
        ],
      });

      const signature = createHmac('sha256', webhookKey).update(rawBody).digest('base64');

      // Should not throw
      await connector.handleWebhook!({
        eventType: 'xero.webhook',
        timestamp: new Date(),
        data: JSON.parse(rawBody),
        signature,
        rawBody,
      });
    });

    it('should reject invalid signature', async () => {
      const connector = new XeroConnector();
      const webhookKey = 'test-webhook-secret-key-12345';

      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { webhookKey },
      });

      const rawBody = JSON.stringify({ events: [] });

      await expect(
        connector.handleWebhook!({
          eventType: 'xero.webhook',
          timestamp: new Date(),
          data: JSON.parse(rawBody),
          signature: 'invalid-signature',
          rawBody,
        }),
      ).rejects.toThrow('Invalid webhook signature');
    });

    it('should handle intent-to-receive validation (empty events)', async () => {
      const connector = new XeroConnector();
      const webhookKey = 'test-webhook-secret-key-12345';

      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { webhookKey },
      });

      const rawBody = JSON.stringify({ events: [] });
      const signature = createHmac('sha256', webhookKey).update(rawBody).digest('base64');

      // Should succeed silently for intent-to-receive
      await connector.handleWebhook!({
        eventType: 'xero.webhook',
        timestamp: new Date(),
        data: { events: [] },
        signature,
        rawBody,
      });
    });

    it('should throw when webhook key is not configured', async () => {
      const connector = new XeroConnector();

      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: {},
      });

      await expect(
        connector.handleWebhook!({
          eventType: 'xero.webhook',
          timestamp: new Date(),
          data: {},
          rawBody: '{}',
        }),
      ).rejects.toThrow('Webhook key not configured');
    });
  });

  describe('Capabilities', () => {
    it('should report correct capabilities', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: {},
      });

      const caps = connector.getCapabilities();
      expect(caps.canFetchTransactions).toBe(true);
      expect(caps.canPushEntries).toBe(true);
      expect(caps.canReceiveWebhooks).toBe(true);
      expect(caps.canFetchAccounts).toBe(true);
      expect(caps.canFetchContacts).toBe(true);
      expect(caps.supportsRealTimeSync).toBe(false);
    });
  });

  describe('Token Refresh', () => {
    let connector: XeroConnector;

    beforeEach(async () => {
      connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback', tenantId: 'tenant-123' },
      });
      // Simulate connected state with refresh token
      (connector as unknown as { isConnected: boolean }).isConnected = true;
      (connector as unknown as { accessToken: string }).accessToken = 'old-access-token';
      (connector as unknown as { refreshToken: string }).refreshToken = 'valid-refresh-token';
      (connector as unknown as { tokenExpiresAt: Date }).tokenExpiresAt = new Date(
        Date.now() + 3600000,
      );
      (connector as unknown as { tenantId: string }).tenantId = 'tenant-123';
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should refresh tokens successfully', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'new-access-token',
            refresh_token: 'new-refresh-token',
            expires_in: 1800,
            token_type: 'Bearer',
            scope: 'openid',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

      await connector.refreshTokens();

      const storedTokens = connector.getTokensForStorage();
      expect(storedTokens.accessToken).toBe('new-access-token');
      expect(storedTokens.refreshToken).toBe('new-refresh-token');
      expect(storedTokens.tokenExpiresAt).toBeDefined();
    });

    it('should throw when no refresh token is available', async () => {
      (connector as unknown as { refreshToken: string | null }).refreshToken = null;

      await expect(connector.refreshTokens()).rejects.toThrow('No refresh token available');
    });

    it('should throw on failed token refresh', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('Unauthorized', { status: 401 }),
      );

      await expect(connector.refreshTokens()).rejects.toThrow('Token refresh failed');
    });
  });

  describe('Tenant Selection', () => {
    let connector: XeroConnector;

    beforeEach(async () => {
      connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });
      // Simulate connected state with tenants
      (connector as unknown as { isConnected: boolean }).isConnected = true;
      (connector as unknown as { accessToken: string }).accessToken = 'test-token';
      (
        connector as unknown as { tenants: Array<{ tenantId: string; tenantName: string }> }
      ).tenants = [
        { tenantId: 'tenant-1', tenantName: 'Org Alpha' },
        { tenantId: 'tenant-2', tenantName: 'Org Beta' },
      ] as Array<{ tenantId: string; tenantName: string }>;
    });

    it('should list available tenants', () => {
      const tenants = connector.getTenants();
      expect(tenants).toHaveLength(2);
      expect(tenants[0]!.tenantId).toBe('tenant-1');
      expect(tenants[1]!.tenantName).toBe('Org Beta');
    });

    it('should set active tenant', () => {
      connector.setTenant('tenant-2');
      // Verify tenant is set by checking internals
      expect((connector as unknown as { tenantId: string }).tenantId).toBe('tenant-2');
    });

    it('should reject setting invalid tenant', () => {
      expect(() => connector.setTenant('tenant-invalid')).toThrow(
        'Tenant tenant-invalid not found',
      );
    });

    it('should return a copy of tenants array', () => {
      const tenants1 = connector.getTenants();
      const tenants2 = connector.getTenants();
      expect(tenants1).not.toBe(tenants2); // Different references
      expect(tenants1).toEqual(tenants2); // Same content
    });
  });

  describe('Contra Account Configuration', () => {
    let connector: XeroConnector;

    beforeEach(async () => {
      connector = new XeroConnector();
      (connector as unknown as { isConnected: boolean }).isConnected = true;
      (connector as unknown as { accessToken: string }).accessToken = 'test-token';
      (connector as unknown as { tokenExpiresAt: Date }).tokenExpiresAt = new Date(
        Date.now() + 3600000,
      );
      (connector as unknown as { tenantId: string }).tenantId = 'tenant-123';
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should use default contra account code 999', async () => {
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { tenantId: 'tenant-123' },
      });

      let capturedBody: string | undefined;
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, opts) => {
        capturedBody = opts?.body as string;
        return new Response(
          JSON.stringify({
            Id: '1',
            Status: 'OK',
            ManualJournals: [{ ManualJournalID: 'mj-1' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      });

      await connector.pushEntry({
        date: new Date('2026-02-17'),
        amountCents: 10000,
        description: 'Test journal',
        accountCode: '200',
        reference: 'REF-001',
      });

      expect(capturedBody).toBeDefined();
      const parsed = JSON.parse(capturedBody!);
      expect(parsed.ManualJournals[0].JournalLines[1].AccountCode).toBe('999');
    });

    it('should use contra account from integration settings', async () => {
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { tenantId: 'tenant-123', contraAccountCode: '850' },
      });

      let capturedBody: string | undefined;
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, opts) => {
        capturedBody = opts?.body as string;
        return new Response(
          JSON.stringify({
            Id: '1',
            Status: 'OK',
            ManualJournals: [{ ManualJournalID: 'mj-2' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      });

      await connector.pushEntry({
        date: new Date('2026-02-17'),
        amountCents: 5000,
        description: 'Test journal 2',
        accountCode: '400',
      });

      const parsed = JSON.parse(capturedBody!);
      expect(parsed.ManualJournals[0].JournalLines[1].AccountCode).toBe('850');
    });

    it('should prefer per-entry metadata over integration settings', async () => {
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { tenantId: 'tenant-123', contraAccountCode: '850' },
      });

      let capturedBody: string | undefined;
      vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, opts) => {
        capturedBody = opts?.body as string;
        return new Response(
          JSON.stringify({
            Id: '1',
            Status: 'OK',
            ManualJournals: [{ ManualJournalID: 'mj-3' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      });

      await connector.pushEntry({
        date: new Date('2026-02-17'),
        amountCents: 7500,
        description: 'Test journal 3',
        accountCode: '300',
        metadata: { contraAccountCode: '777' },
      });

      const parsed = JSON.parse(capturedBody!);
      expect(parsed.ManualJournals[0].JournalLines[1].AccountCode).toBe('777');
    });
  });

  describe('OAuth Callback', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should auto-select first tenant when only one', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      // Generate a valid state by calling connect()
      const connectResult = await connector.connect();
      const validState = connectResult.state!;

      // Mock token exchange
      vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              access_token: 'at',
              refresh_token: 'rt',
              expires_in: 1800,
              token_type: 'Bearer',
              scope: 'openid',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        // Mock tenants fetch
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify([
              {
                id: 'conn-1',
                tenantId: 'single-tenant',
                tenantType: 'ORGANISATION',
                tenantName: 'My Org',
                createdDateUtc: '2026-01-01',
                updatedDateUtc: '2026-02-01',
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );

      await connector.handleOAuthCallback('auth-code', validState, 'verifier');

      expect(connector.getTenants()).toHaveLength(1);
      expect((connector as unknown as { tenantId: string }).tenantId).toBe('single-tenant');
    });

    it('should not auto-select tenant when multiple exist', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      // Generate a valid state by calling connect()
      const connectResult = await connector.connect();
      const validState = connectResult.state!;

      vi.spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              access_token: 'at',
              refresh_token: 'rt',
              expires_in: 1800,
              token_type: 'Bearer',
              scope: 'openid',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify([
              {
                id: 'conn-1',
                tenantId: 'tenant-a',
                tenantType: 'ORGANISATION',
                tenantName: 'Org A',
                createdDateUtc: '2026-01-01',
                updatedDateUtc: '2026-02-01',
              },
              {
                id: 'conn-2',
                tenantId: 'tenant-b',
                tenantType: 'ORGANISATION',
                tenantName: 'Org B',
                createdDateUtc: '2026-01-01',
                updatedDateUtc: '2026-02-01',
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );

      await connector.handleOAuthCallback('auth-code', validState, 'verifier');

      expect(connector.getTenants()).toHaveLength(2);
      // Should NOT auto-select when multiple tenants
      expect((connector as unknown as { tenantId: string | null }).tenantId).toBeNull();
    });

    it('should throw on failed token exchange', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      // Generate a valid state by calling connect()
      const connectResult = await connector.connect();
      const validState = connectResult.state!;

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('Invalid grant', { status: 400 }),
      );

      await expect(
        connector.handleOAuthCallback('bad-code', validState, 'verifier'),
      ).rejects.toThrow('Token exchange failed');
    });

    it('should tolerate an unrecognised OAuth state at the connector layer', async () => {
      // CSRF state validation now happens at the API layer, which looks up the
      // integration by `state` before invoking this callback. A connector that
      // has been rebuilt from stored tokens has an empty in-memory state map, so
      // it must NOT throw on an unknown state — it should proceed to token
      // exchange (which then fails here only because fetch is mocked to 400).
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response('Invalid grant', { status: 400 }),
      );

      await expect(
        connector.handleOAuthCallback('code', 'unknown-state', 'verifier'),
      ).rejects.toThrow('Token exchange failed');
    });

    it('should reject a known but expired OAuth state', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      const { state } = await connector.connect();
      // Backdate the stored state past the 10-minute TTL.
      const pending = (connector as unknown as { pendingOAuthStates: Map<string, number> })
        .pendingOAuthStates;
      pending.set(state!, Date.now() - 11 * 60 * 1000);

      await expect(
        connector.handleOAuthCallback('code', state!, 'verifier'),
      ).rejects.toThrow('OAuth state parameter expired');
    });
  });

  describe('Connect URL Construction', () => {
    it('should request only the granular read-only scopes', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      const result = await connector.connect();
      const url = new URL(result.authorizationUrl!);
      const scopes = url.searchParams.get('scope')!.split(' ');

      // Per Xero Support (CX0018313398): only the granular read-only accounting
      // scopes may be requested in the auth-code flow. `app.connections` is a
      // Client-Credentials-only scope and triggers access_denied "Requested wrong
      // apps scopes" if included, so it must NOT be here.
      expect(scopes).toContain('accounting.banktransactions.read');
      expect(scopes).toContain('accounting.settings.read');
      expect(scopes).toHaveLength(2);
      // app.connections (client-credentials only), identity and offline scopes
      // are intentionally NOT requested.
      expect(scopes).not.toContain('app.connections');
      expect(scopes).not.toContain('openid');
      expect(scopes).not.toContain('offline_access');
    });

    it('should use correct Xero auth endpoint', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      const result = await connector.connect();
      const url = new URL(result.authorizationUrl!);

      expect(url.origin).toBe('https://login.xero.com');
      expect(url.pathname).toBe('/identity/connect/authorize');
    });

    it('should reject connect without redirectUri', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: {},
      });

      await expect(connector.connect()).rejects.toThrow('redirectUri is required');
    });
  });
});
