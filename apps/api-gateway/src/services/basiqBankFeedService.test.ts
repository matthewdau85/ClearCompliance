// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import {
  BasiqBankFeedService,
  requireBasiqConfig,
  type BasiqHttp,
} from './basiqBankFeedService.js';

const CONFIG = {
  apiKey: 'test-basiq-key',
  apiUrl: 'https://au-api.basiq.io',
  consentUrl: 'https://consent.basiq.io',
};

function stubHttp(routes: Record<string, { status: number; json: unknown }>): BasiqHttp {
  return {
    request: async ({ url }) => {
      const hit = Object.entries(routes).find(([prefix]) => url.startsWith(prefix));
      if (!hit) throw new Error(`unexpected Basiq URL: ${url}`);
      return hit[1];
    },
  };
}

describe('basiqBankFeedService — wiring the read-only feed', () => {
  it('fails closed without an API key', () => {
    expect(() => requireBasiqConfig({ apiKey: null, apiUrl: CONFIG.apiUrl, consentUrl: CONFIG.consentUrl })).toThrow(
      /BASIQ_API_KEY is not set/,
    );
    expect(() => new BasiqBankFeedService({ apiKey: '', apiUrl: CONFIG.apiUrl, consentUrl: CONFIG.consentUrl }, stubHttp({}))).toThrow(
      /BASIQ_API_KEY/,
    );
  });

  it('starts a CDR consent and returns the hosted consent URL', async () => {
    const svc = new BasiqBankFeedService(
      CONFIG,
      stubHttp({
        'https://au-api.basiq.io/users/u1/auth/link': {
          status: 201,
          json: { data: { link: 'https://consent.basiq.io/abc' } },
        },
      }),
    );
    await expect(svc.startConsent({ userId: 'u1' })).resolves.toEqual({
      consentUrl: 'https://consent.basiq.io/abc',
      userId: 'u1',
    });
  });

  it('verifies a linked account when BSB, last-4 and holder name all agree', async () => {
    const svc = new BasiqBankFeedService(
      CONFIG,
      stubHttp({
        'https://au-api.basiq.io/users/u1/accounts': {
          status: 200,
          json: {
            data: [
              { id: 'acc_1', accountNo: '12345678', bsb: '063000', accountHolder: 'Greenfield Consulting Pty Ltd', institution: { shortName: 'CBA' } },
              { id: 'acc_2', accountNo: '87654321', bsb: '063000', accountHolder: 'Someone Else', institution: { shortName: 'ANZ' } },
            ],
          },
        },
      }),
    );
    await expect(
      svc.verifyLinkedBankAccount({
        basiqUserId: 'u1',
        linkedBankAccount: { bsb: '063000', maskedLast4: '****5678', holderLegalName: 'greenfield consulting pty ltd' },
      }),
    ).resolves.toEqual({ basiqAccountId: 'acc_1', institutionName: 'CBA' });
  });

  it('refuses verification when no feed account matches BSB + last-4', async () => {
    const svc = new BasiqBankFeedService(
      CONFIG,
      stubHttp({
        'https://au-api.basiq.io/users/u1/accounts': {
          status: 200,
          json: { data: [{ id: 'acc_1', accountNo: '99999999', bsb: '063000', accountHolder: 'Greenfield Consulting Pty Ltd' }] },
        },
      }),
    );
    await expect(
      svc.verifyLinkedBankAccount({
        basiqUserId: 'u1',
        linkedBankAccount: { bsb: '063000', maskedLast4: '****5678', holderLegalName: 'Greenfield Consulting Pty Ltd' },
      }),
    ).rejects.toThrow(/no account in the Basiq feed matches/);
  });

  it('refuses verification when the holder name disagrees', async () => {
    const svc = new BasiqBankFeedService(
      CONFIG,
      stubHttp({
        'https://au-api.basiq.io/users/u1/accounts': {
          status: 200,
          json: { data: [{ id: 'acc_1', accountNo: '12345678', bsb: '063000', accountHolder: 'Different Name Pty Ltd' }] },
        },
      }),
    );
    await expect(
      svc.verifyLinkedBankAccount({
        basiqUserId: 'u1',
        linkedBankAccount: { bsb: '063000', maskedLast4: '****5678', holderLegalName: 'Greenfield Consulting Pty Ltd' },
      }),
    ).rejects.toThrow(/account-holder name in the feed does not match/);
  });

  it('finds the funding transaction by amount and value date (read-only)', async () => {
    const svc = new BasiqBankFeedService(
      CONFIG,
      stubHttp({
        'https://au-api.basiq.io/users/u1/transactions': {
          status: 200,
          json: {
            data: [
              { id: 'tx_1', amount: '-500.00', postDate: '2026-11-28', account: { id: 'acc_1' } },
              { id: 'tx_2', amount: '-123.45', postDate: '2026-11-28', account: { id: 'acc_1' } },
            ],
          },
        },
      }),
    );
    const found = await svc.findFundingTransaction({
      basiqUserId: 'u1',
      basiqAccountId: 'acc_1',
      amountCents: 50000,
      valueDate: '2026-11-28',
    });
    expect(found?.id).toBe('tx_1');
    const missing = await svc.findFundingTransaction({
      basiqUserId: 'u1',
      basiqAccountId: 'acc_1',
      amountCents: 99999,
      valueDate: '2026-11-28',
    });
    expect(missing).toBeNull();
  });
});
