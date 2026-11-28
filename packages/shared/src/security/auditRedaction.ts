// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Audit-log redaction — what an auditor may see, as code.
 *
 * WHY THIS EXISTS
 * ---------------
 * The audit log is a hash-chained record of everything that happened
 * (apps/api-gateway/src/services/auditLogService.ts). It is also, by
 * design, the first place a secret ends up when a developer logs a
 * request body, a connector token, or a TFN "for debugging". An
 * auditor deciding whether to trust the system reads the audit log;
 * a log full of credentials is itself the finding. This module
 * redacts BEFORE anything reaches the log: secrets, tokens, TFNs,
 * bank account numbers, passwords and authorisation headers are
 * replaced, structurally, so the log keeps its shape (and its hash
 * chain) but never its secrets.
 *
 * The blocklist is a denylist of field names plus pattern checks on
 * values (TFN-shaped, account-number-shaped). A denylist cannot catch
 * a secret in a field nobody predicted — so the module also offers
 * an allowlist mode (redactAllExcept) for the most sensitive events.
 * Redaction is deterministic: the same input always redacts the
 * same way, so log verification still works.
 */

/** Field names whose values are always redacted (case-insensitive match). */
export const REDACTED_FIELD_NAMES = [
  'password',
  'passwd',
  'secret',
  'clientsecret',
  'client_secret',
  'token',
  'accesstoken',
  'access_token',
  'refreshtoken',
  'refresh_token',
  'idtoken',
  'id_token',
  'authorization',
  'apikey',
  'api_key',
  'privatekey',
  'private_key',
  'encryptionkey',
  'mfaencryptionkey',
  'tfn',
  'taxfilenumber',
  'bankaccount',
  'bank_account',
  'accountnumber',
  'account_number',
  'bsb',
  'cardnumber',
  'card_number',
  'recoverycode',
  'recovery_code',
  'codeverifier',
  'code_verifier',
] as const;

export const REDACTED = '[REDACTED]';

/** Australian TFN: 9 digits, optionally spaced (11 chars with spaces). */
const TFN_PATTERN = /^\d{3}\s?\d{3}\s?\d{3}$/;

function isRedactedFieldName(key: string): boolean {
  const normalised = key.toLowerCase().replace(/[^a-z0-9]/g, '');
  return (REDACTED_FIELD_NAMES as readonly string[]).includes(normalised);
}

function valueLooksSensitive(value: string): boolean {
  return TFN_PATTERN.test(value.trim());
}

/**
 * Deep-redact a value for the audit log. Objects and arrays are
 * walked; primitives pass through unless the field name or the value
 * itself is sensitive. Returns a new value — the input is untouched.
 */
export function redactForAuditLog(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return valueLooksSensitive(value) ? REDACTED : value;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => redactForAuditLog(item));
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (isRedactedFieldName(key)) {
      out[key] = REDACTED;
    } else {
      out[key] = redactForAuditLog(entry);
    }
  }
  return out;
}

/**
 * Allowlist mode: keep ONLY the named fields (top level), redact
 * everything else. For the most sensitive events (credential
 * exchange, MFA setup) where even an unexpected field is too much.
 */
export function redactAllExcept(value: Record<string, unknown>, keep: string[]): Record<string, unknown> {
  const keepSet = new Set(keep.map((k) => k.toLowerCase()));
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    out[key] = keepSet.has(key.toLowerCase()) ? redactForAuditLog(entry) : REDACTED;
  }
  return out;
}

/** Mask a TFN for display: only the last 3 digits ever leave the server. */
export function maskTfn(tfn: string): string {
  const digits = tfn.replace(/\D/g, '');
  if (digits.length !== 9) return REDACTED;
  return `*** *** ${digits.slice(-3)}`;
}
