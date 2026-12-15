// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Centralised pino log redaction paths.
 *
 * Privacy/PII protection (audit fix H1): ensures sensitive fields — Tax File
 * Numbers, passwords, tokens and auth headers — are never written to logs in
 * plaintext, regardless of which handler or service emits the log record.
 *
 * Used by both the Fastify root logger (server.ts) and the standalone
 * service logger (utils/logger.ts) so coverage is uniform.
 *
 * Pino matches these as object paths against whatever is logged. We cover:
 *  - HTTP request headers (authorization/cookie) on Fastify's `req` serializer
 *  - top-level and one-level-nested sensitive fields (e.g. a logged request body)
 *  - two-level nesting (`*.*.tfn`) and the common envelope shapes
 *    (`body` / `data` / `payload` / `employee`) for TFNs, because a TFN
 *    inside a nested object is otherwise logged in the clear
 *  - bank-account and card fields (gap 4): BSB / account numbers and card
 *    details must never appear in logs, just like TFNs
 *
 * Deliberately NOT redacted:
 *  - `tfnMasked` — masked by construction ("*** 6782", last 4 digits);
 *    safe to log and useful for correlating an STP event with an employee
 *    without exposing the TFN.
 *  - `dateOfBirth` — PII, but redacting it would break STP debugging and
 *    it is not a credential or account identifier on its own. Revisit if
 *    log retention policy changes.
 *  - `abn` — public identifier.
 *
 * KNOWN LIMIT (pino redact is object-path only): a TFN or account number
 * typed into a free-text log MESSAGE (not a logged object field) is NOT
 * redacted. Callers must never interpolate secrets into log messages.
 * `console.log` also bypasses pino entirely — `emailService.ts` used to
 * log whole email bodies that way (including password-reset tokens) and
 * is routed through pino by the log-redaction PR; audit the codebase for
 * any other `console.log` that prints request/response data.
 *
 * DEPTH LIMIT: pino paths match a fixed number of levels (`*` is one
 * level). The paths below cover up to THREE levels of nesting for the
 * sensitive families, plus the known envelope shapes. Anything deeper
 * (arbitrary-depth free-form objects) is NOT covered by paths — use
 * `scrubSensitiveDeep()` below before logging such objects, and use it
 * for Sentry event scrubbing (see utils/sentryScrub.ts).
 */
export const LOG_REDACT_PATHS: string[] = [
  // Auth headers (Fastify request serializer shape)
  'req.headers.authorization',
  'req.headers.cookie',
  'headers.authorization',
  'headers.cookie',
  // Tax File Numbers — never log, in any casing/shape we emit
  'tfn',
  '*.tfn',
  '*.*.tfn',
  'body.tfn',
  'body.*.tfn',
  'data.tfn',
  'data.*.tfn',
  'payload.tfn',
  'payload.*.tfn',
  'employee.tfn',
  'employee.*.tfn',
  'tfnEncrypted',
  '*.tfnEncrypted',
  '*.*.tfnEncrypted',
  'body.tfnEncrypted',
  'data.tfnEncrypted',
  'payload.tfnEncrypted',
  'taxFileNumber',
  '*.taxFileNumber',
  '*.*.taxFileNumber',
  // Bank accounts — BSB / account numbers must never appear in logs
  'bsb',
  '*.bsb',
  '*.*.bsb',
  'accountNumber',
  '*.accountNumber',
  '*.*.accountNumber',
  'bankAccountNumber',
  '*.bankAccountNumber',
  'bankAccount',
  '*.bankAccount',
  'accountBsb',
  '*.accountBsb',
  // Payment cards
  'cardNumber',
  '*.cardNumber',
  'cardCvv',
  '*.cardCvv',
  'cvv',
  '*.cvv',
  'cardExpiry',
  '*.cardExpiry',
  // Credentials & secrets
  'password',
  '*.password',
  'passwordHash',
  '*.passwordHash',
  'currentPassword',
  '*.currentPassword',
  'newPassword',
  '*.newPassword',
  'token',
  '*.token',
  'tokenHash',
  '*.tokenHash',
  'accessToken',
  '*.accessToken',
  'refreshToken',
  '*.refreshToken',
  'sessionToken',
  '*.sessionToken',
  'jwtSecret',
  '*.jwtSecret',
  'encryptedSecret',
  '*.encryptedSecret',
  'secret',
  '*.secret',
  'secretKey',
  '*.secretKey',
  'clientSecret',
  '*.clientSecret',
  'privateKey',
  '*.privateKey',
  'webhookSecret',
  '*.webhookSecret',
  'encryptionKey',
  '*.encryptionKey',
  'connectorSecret',
  '*.connectorSecret',
  'apiKey',
  '*.apiKey',
  'authorization',
  '*.authorization',
  // Password-reset / one-time tokens — must never appear in logs
  'resetToken',
  '*.resetToken',
  '*.*.resetToken',
  'reset_token',
  '*.reset_token',
  'passwordResetToken',
  '*.passwordResetToken',
  // MFA / OTP material
  'totpSecret',
  '*.totpSecret',
  'mfaSecret',
  '*.mfaSecret',
  'otp',
  '*.otp',
  'otpCode',
  '*.otpCode',
  'verificationCode',
  '*.verificationCode',
  'recoveryCode',
  '*.recoveryCode',
  // Three levels of nesting for the sensitive families (pino `*` is one
  // level; two levels were covered before, three covers body.employee.*.tfn
  // and similar shapes). Deeper than this, use scrubSensitiveDeep().
  '*.*.*.tfn',
  'body.*.*.tfn',
  'data.*.*.tfn',
  'payload.*.*.tfn',
  'request.*.*.tfn',
  'req.body.tfn',
  'req.body.*.tfn',
  'request.body.tfn',
  'request.body.*.tfn',
  '*.*.*.tfnEncrypted',
  '*.*.*.taxFileNumber',
  '*.*.*.token',
  '*.*.*.password',
  '*.*.*.secret',
  '*.*.*.apiKey',
  '*.*.*.authorization',
  '*.*.*.resetToken',
];

/** Standard censor marker written in place of redacted values. */
export const LOG_REDACT_CENSOR = '[REDACTED]';

/**
 * Keys that are sensitive at ANY depth, matched by scrubSensitiveDeep().
 * `tfnMasked` is deliberately absent: masked by construction, safe to log.
 */
const SENSITIVE_KEY_NAMES = new Set([
  'tfn',
  'tfnencrypted',
  'taxfilenumber',
  'password',
  'passwordhash',
  'currentpassword',
  'newpassword',
  'token',
  'tokenhash',
  'accesstoken',
  'refreshtoken',
  'sessiontoken',
  'resettoken',
  'reset_token',
  'passwordresettoken',
  'totpsecret',
  'mfasecret',
  'otp',
  'otpcode',
  'verificationcode',
  'recoverycode',
  'secret',
  'secretkey',
  'clientsecret',
  'privatekey',
  'webhooksecret',
  'encryptionkey',
  'connectorsecret',
  'apikey',
  'authorization',
  'cookie',
  'bsb',
  'accountnumber',
  'bankaccountnumber',
  'accountbsb',
  'cardnumber',
  'cardcvv',
  'cvv',
  'cardexpiry',
  'jwtsecret',
  'encryptedsecret',
]);

const SENSITIVE_KEY_SUFFIXES = ['token', 'secret', 'password'];

/** True when an object key names a sensitive value at any depth. */
export function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (lower === 'tfnmasked') return false;
  if (SENSITIVE_KEY_NAMES.has(lower)) return true;
  return SENSITIVE_KEY_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}

/**
 * Recursively replace sensitive values in a free-form object.
 *
 * Use this before logging an object whose shape is not covered by the
 * fixed-depth pino paths (arbitrary nesting), and for Sentry event
 * scrubbing. Returns a new object; the input is not mutated. Non-object
 * values pass through unchanged. Depth is capped at 20 to avoid blowing
 * up on cyclic or pathological structures (a '[DEPTH]' marker is left).
 */
export function scrubSensitiveDeep(value: unknown, depth = 0): unknown {
  if (depth > 20) return '[DEPTH]';
  if (Array.isArray(value)) {
    return value.map((item) => scrubSensitiveDeep(item, depth + 1));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      out[key] = isSensitiveKey(key)
        ? LOG_REDACT_CENSOR
        : scrubSensitiveDeep(entry, depth + 1);
    }
    return out;
  }
  return value;
}
