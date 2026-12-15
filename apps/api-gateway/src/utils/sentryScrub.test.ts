// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Sentry scrub tests (security hardening, Nov 2026).
 *
 * The old beforeSend stripped only authorization/cookie headers, so a
 * request body carrying a TFN, password or token was shipped to Sentry
 * (US) in the clear. These tests prove the scrubber removes body PII at
 * any depth, strips sensitive query params, and drops user PII.
 */

import { describe, it, expect } from 'vitest';
import { scrubSentryEvent } from './sentryScrub.js';
import { LOG_REDACT_CENSOR } from './logRedaction.js';

describe('scrubSentryEvent', () => {
  it('deep-scrubs request-body PII at any depth', () => {
    const event = {
      request: {
        url: 'https://api.example.test/v1/stp/employees',
        method: 'POST',
        data: {
          employee: { tfn: '123456782', givenName: 'Jo' },
          body: { nested: { deep: { password: 'hunter2' } } },
          amountCents: 500000,
        },
      },
    };
    const out = scrubSentryEvent(event) as typeof event;
    const data = out.request.data as Record<string, unknown>;
    expect((data.employee as Record<string, unknown>).tfn).toBe(LOG_REDACT_CENSOR);
    expect((data.employee as Record<string, unknown>).givenName).toBe('Jo');
    const body = data.body as Record<string, unknown>;
    const nested = body.nested as Record<string, unknown>;
    expect((nested.deep as Record<string, unknown>).password).toBe(LOG_REDACT_CENSOR);
    expect(data.amountCents).toBe(500000);
  });

  it('strips auth headers (any casing) and cookies', () => {
    const event = {
      request: {
        headers: {
          Authorization: 'Bearer abc',
          COOKIE: 'session=xyz',
          'X-Api-Key': 'sk_live_123',
          'User-Agent': 'test',
        },
        cookies: { session: 'xyz' },
      },
    };
    const out = scrubSentryEvent(event) as typeof event;
    const headers = out.request.headers as Record<string, unknown>;
    expect(headers.Authorization).toBeUndefined();
    expect(headers.COOKIE).toBeUndefined();
    expect(headers['X-Api-Key']).toBeUndefined();
    expect(headers['User-Agent']).toBe('test');
    expect((out.request as Record<string, unknown>).cookies).toBeUndefined();
  });

  it('scrubs sensitive query-string parameters', () => {
    const event = {
      request: {
        query_string: 'org=123&token=abc123&code=xyz&tab=periods',
      },
    };
    const out = scrubSentryEvent(event) as typeof event;
    expect(out.request.query_string).toBe(
      `org=123&token=${LOG_REDACT_CENSOR}&code=${LOG_REDACT_CENSOR}&tab=periods`,
    );
  });

  it('drops user PII, keeping only the id', () => {
    const event = {
      user: { id: 'user-1', email: 'jo@example.com', ip_address: '1.2.3.4', username: 'jo' },
    };
    const out = scrubSentryEvent(event) as typeof event;
    expect(out.user).toEqual({ id: 'user-1' });
  });

  it('scrubs extra, contexts and breadcrumb data', () => {
    const event = {
      extra: { debug: { apiKey: 'sk_123', count: 3 } },
      contexts: { runtime: { token: 'tok' } },
      breadcrumbs: [{ data: { password: 'hunter2', url: '/v1/periods' } }],
    };
    const out = scrubSentryEvent(event) as typeof event;
    expect(((out.extra as Record<string, unknown>).debug as Record<string, unknown>).apiKey).toBe(
      LOG_REDACT_CENSOR,
    );
    expect(((out.extra as Record<string, unknown>).debug as Record<string, unknown>).count).toBe(3);
    expect(
      ((out.contexts as Record<string, unknown>).runtime as Record<string, unknown>).token,
    ).toBe(LOG_REDACT_CENSOR);
    expect((out.breadcrumbs![0]!.data as Record<string, unknown>).password).toBe(
      LOG_REDACT_CENSOR,
    );
    expect((out.breadcrumbs![0]!.data as Record<string, unknown>).url).toBe('/v1/periods');
  });

  it('never throws on unexpected shapes', () => {
    expect(() => scrubSentryEvent({} as Record<string, unknown>)).not.toThrow();
    expect(() => scrubSentryEvent({ request: null } as never)).not.toThrow();
  });
});
