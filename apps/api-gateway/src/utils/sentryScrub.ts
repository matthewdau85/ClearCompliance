// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Sentry event scrubbing.
 *
 * Sentry receives error reports from the server, and its default SDK
 * behaviour ships the request (headers, body, query string, cookies) with
 * the event. The old `beforeSend` in server.ts stripped only the
 * `authorization`/`cookie` headers — a request body carrying a TFN,
 * password or token went to Sentry (US) in the clear.
 *
 * This module is a pure function over the event so it is unit-testable
 * without initialising Sentry. It:
 *  - deep-scrubs `event.request.data` (any depth, via scrubSensitiveDeep)
 *  - strips `authorization`/`cookie` headers (case-insensitive) and
 *    `event.request.cookies`
 *  - scrubs sensitive query-string parameters (token, code, etc.)
 *  - removes `event.user` PII (email, IP, username), keeping only `id`
 *  - deep-scrubs `event.extra`, `event.contexts` and breadcrumb data
 *
 * Sentry is initialised with `sendDefaultPii: false` as well (server.ts).
 * Neither measure redacts a secret typed into a free-text error MESSAGE —
 * callers must still never interpolate secrets into thrown errors.
 */

import { scrubSensitiveDeep, LOG_REDACT_CENSOR } from './logRedaction.js';

type MutableRecord = Record<string, unknown>;

const SENSITIVE_QUERY_PARAMS = new Set([
  'token',
  'accesstoken',
  'refreshtoken',
  'reset_token',
  'resettoken',
  'code',
  'secret',
  'apikey',
  'api_key',
  'password',
  'tfn',
]);

function scrubQueryString(queryString: string): string {
  if (!queryString) return queryString;
  return queryString
    .split('&')
    .map((pair) => {
      const [rawKey, ...rest] = pair.split('=');
      const key = decodeURIComponent(rawKey ?? '');
      if (SENSITIVE_QUERY_PARAMS.has(key.toLowerCase())) {
        return `${rawKey}=${LOG_REDACT_CENSOR}`;
      }
      return rest.length > 0 ? `${rawKey}=${rest.join('=')}` : pair;
    })
    .join('&');
}

/**
 * Scrub a Sentry error event in place (mutates and returns it, matching
 * the `beforeSend` contract). Never throws: on any unexpected shape the
 * original event is returned rather than dropping the error report.
 */
export function scrubSentryEvent<T extends MutableRecord>(event: T): T {
  try {
    const request = (event as MutableRecord).request as MutableRecord | undefined;
    if (request && typeof request === 'object') {
      if (request.headers && typeof request.headers === 'object') {
        const headers = request.headers as MutableRecord;
        for (const key of Object.keys(headers)) {
          const lower = key.toLowerCase();
          if (lower === 'authorization' || lower === 'cookie' || lower === 'x-api-key') {
            delete headers[key];
          }
        }
      }
      if (request.cookies) delete request.cookies;
      if (request.data !== undefined) {
        request.data = scrubSensitiveDeep(request.data);
      }
      if (typeof request.query_string === 'string') {
        request.query_string = scrubQueryString(request.query_string);
      }
    }

    const user = (event as MutableRecord).user as MutableRecord | undefined;
    if (user && typeof user === 'object') {
      // Keep only the id — email, IP address and username are PII.
      const id = user.id;
      const scrubbed: MutableRecord = {};
      if (id !== undefined) scrubbed.id = id;
      (event as MutableRecord).user = scrubbed;
    }

    if ((event as MutableRecord).extra !== undefined) {
      (event as MutableRecord).extra = scrubSensitiveDeep((event as MutableRecord).extra);
    }
    if ((event as MutableRecord).contexts !== undefined) {
      (event as MutableRecord).contexts = scrubSensitiveDeep(
        (event as MutableRecord).contexts,
      );
    }
    const breadcrumbs = (event as MutableRecord).breadcrumbs as
      | Array<MutableRecord>
      | undefined;
    if (Array.isArray(breadcrumbs)) {
      for (const crumb of breadcrumbs) {
        if (crumb && typeof crumb === 'object' && crumb.data !== undefined) {
          crumb.data = scrubSensitiveDeep(crumb.data);
        }
      }
    }
    return event;
  } catch {
    return event;
  }
}
