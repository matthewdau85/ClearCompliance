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
  'tfnEncrypted',
  '*.tfnEncrypted',
  'taxFileNumber',
  '*.taxFileNumber',
  // Credentials & secrets
  'password',
  '*.password',
  'currentPassword',
  '*.currentPassword',
  'newPassword',
  '*.newPassword',
  'token',
  '*.token',
  'accessToken',
  '*.accessToken',
  'refreshToken',
  '*.refreshToken',
  'jwtSecret',
  '*.jwtSecret',
  'encryptedSecret',
  '*.encryptedSecret',
  'secret',
  '*.secret',
  'apiKey',
  '*.apiKey',
  'authorization',
  '*.authorization',
];

/** Standard censor marker written in place of redacted values. */
export const LOG_REDACT_CENSOR = '[REDACTED]';
