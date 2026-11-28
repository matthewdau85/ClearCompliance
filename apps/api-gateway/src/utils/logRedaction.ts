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
 *  - `tfnMasked` — masked by construction ("***456 782"); safe to log and
 *    useful for correlating an STP event with an employee without
 *    exposing the TFN.
 *  - `dateOfBirth` — PII, but redacting it would break STP debugging and
 *    it is not a credential or account identifier on its own. Revisit if
 *    log retention policy changes.
 *  - `abn` — public identifier.
 *
 * KNOWN LIMIT (pino redact is object-path only): a TFN or account number
 * typed into a free-text log MESSAGE (not a logged object field) is NOT
 * redacted. Callers must never interpolate secrets into log messages.
 * `console.log` also bypasses pino entirely (see emailService.ts) — a
 * separate follow-up, not covered by these paths.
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
];

/** Standard censor marker written in place of redacted values. */
export const LOG_REDACT_CENSOR = '[REDACTED]';
