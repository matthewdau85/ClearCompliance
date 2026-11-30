// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Startup secret guards.
 *
 * The production fail-fasts used to live inline in server.ts and only
 * applied when NODE_ENV was exactly 'production'. A staging host with
 * NODE_ENV=staging (or an unset NODE_ENV defaulting to development) got
 * none of them — and docker-compose used to ship committed default secrets,
 * so a forgotten override meant a deployed host ran on public keys.
 *
 * The rule now: any environment that is not development/test is a
 * DEPLOYED environment and must have real secrets. Development and test
 * are the only environments allowed to run without them.
 */

import type { AppConfig } from '@clearcompliance/shared';
import { validateEncryptionKey } from '@clearcompliance/shared';

/** The committed dev-default connector key that must never reach a deployed host. */
export const DEV_DEFAULT_ENCRYPTION_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

/** True for every NODE_ENV except development and test (incl. staging, production, unset). */
export function isDeployedEnv(nodeEnv: string | undefined): boolean {
  return nodeEnv !== 'development' && nodeEnv !== 'test';
}

/**
 * Fail fast (throw) when a deployed environment is missing a required
 * secret or is running on a known dev-default value. Pure function over
 * (nodeEnv, env) so it is unit-testable; server.ts converts the throw
 * into a FATAL log + process.exit(1).
 *
 * No-ops in development/test, where header fallback auth and unsigned
 * evidence packs are acceptable.
 */
export function assertDeployedSecrets(
  config: Pick<AppConfig, 'nodeEnv' | 'security'>,
  env: Record<string, string | undefined> = process.env,
): void {
  if (!isDeployedEnv(config.nodeEnv)) return;

  const where = `NODE_ENV=${config.nodeEnv}`;

  if (!config.security.jwtSecret) {
    throw new Error(
      `JWT_SECRET is required in ${where}. Header-based authentication is disabled outside development/test — only JWT Bearer tokens are accepted. Generate with: openssl rand -base64 48`,
    );
  }

  if (!env.EVIDENCE_SIGNING_KEY) {
    throw new Error(
      `EVIDENCE_SIGNING_KEY is required in ${where}. Generate a key pair with generateSigningKeyPair() from @clearcompliance/shared (Ed25519, base64 PKCS8 DER).`,
    );
  }

  const connectorKey = env.CONNECTOR_SECRET_KEY;
  if (!validateEncryptionKey(connectorKey)) {
    throw new Error(
      `CONNECTOR_SECRET_KEY is required in ${where} and must be a 64-character hex (32-byte) key. Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
    );
  }

  // The TFN key is separate from the connector key (key-split PR). If one
  // is set, it must be valid and must not be the committed dev default.
  // (TFN_ENCRYPTION_KEY itself is not required here: a deployment without
  // TFN storage can run without it — TfnService fails closed at use.)
  const tfnKey = env.TFN_ENCRYPTION_KEY;
  if (tfnKey && !validateEncryptionKey(tfnKey)) {
    throw new Error('TFN_ENCRYPTION_KEY must be a 64-character hex (32-byte) key.');
  }

  if (
    connectorKey === DEV_DEFAULT_ENCRYPTION_KEY ||
    tfnKey === DEV_DEFAULT_ENCRYPTION_KEY
  ) {
    throw new Error(
      'A committed default encryption key is in use ' +
        '(CONNECTOR_SECRET_KEY / TFN_ENCRYPTION_KEY). Rotate to a freshly generated 32-byte key before deploying.',
    );
  }
}
