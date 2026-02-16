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

  describe('Connect URL Construction', () => {
    it('should include all required scopes', async () => {
      const connector = new XeroConnector();
      await connector.initialize({
        credentials: { clientId: 'test-id', clientSecret: 'test-secret' },
        settings: { redirectUri: 'http://localhost/callback' },
      });

      const result = await connector.connect();
      const url = new URL(result.authorizationUrl!);
      const scopes = url.searchParams.get('scope')!.split(' ');

      expect(scopes).toContain('openid');
      expect(scopes).toContain('profile');
      expect(scopes).toContain('email');
      expect(scopes).toContain('accounting.transactions.read');
      expect(scopes).toContain('accounting.transactions');
      expect(scopes).toContain('accounting.settings.read');
      expect(scopes).toContain('accounting.contacts.read');
      expect(scopes).toContain('offline_access');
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
