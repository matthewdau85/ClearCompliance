// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Startup secret-guard tests (security hardening, Nov 2026).
 *
 * The old fail-fasts only applied when NODE_ENV was exactly 'production',
 * so a staging host ran on docker-compose defaults with header auth
 * enabled. These tests pin the new rule: any NODE_ENV other than
 * development/test is a deployed environment and must have real secrets.
 */

import { describe, it, expect } from 'vitest';
import {
  assertDeployedSecrets,
  isDeployedEnv,
  DEV_DEFAULT_ENCRYPTION_KEY,
} from './startupGuards.js';

const VALID_KEY = 'a'.repeat(64);
const JWT = 'test-jwt-secret-at-least-32-chars-long';

function configFor(nodeEnv: string) {
  return {
    nodeEnv: nodeEnv as 'development' | 'test' | 'staging' | 'production',
    security: { jwtSecret: JWT },
  };
}

describe('isDeployedEnv', () => {
  it('development and test are not deployed', () => {
    expect(isDeployedEnv('development')).toBe(false);
    expect(isDeployedEnv('test')).toBe(false);
  });

  it('staging, production and unset are deployed', () => {
    expect(isDeployedEnv('staging')).toBe(true);
    expect(isDeployedEnv('production')).toBe(true);
    expect(isDeployedEnv(undefined)).toBe(true);
    expect(isDeployedEnv('')).toBe(true);
  });
});

describe('assertDeployedSecrets', () => {
  const goodEnv = {
    EVIDENCE_SIGNING_KEY: 'aGVsbG8=',
    CONNECTOR_SECRET_KEY: VALID_KEY,
    TFN_ENCRYPTION_KEY: 'b'.repeat(64),
  };

  it('passes in development/test without any secrets', () => {
    expect(() =>
      assertDeployedSecrets({ nodeEnv: 'development', security: {} } as never, {}),
    ).not.toThrow();
    expect(() =>
      assertDeployedSecrets({ nodeEnv: 'test', security: {} } as never, {}),
    ).not.toThrow();
  });

  it('passes on staging with all real secrets', () => {
    expect(() => assertDeployedSecrets(configFor('staging'), goodEnv)).not.toThrow();
  });

  it('throws on staging without JWT_SECRET', () => {
    expect(() =>
      assertDeployedSecrets(
        { nodeEnv: 'staging', security: {} } as never,
        goodEnv,
      ),
    ).toThrow('JWT_SECRET is required');
  });

  it('throws on staging without EVIDENCE_SIGNING_KEY', () => {
    const env = { ...goodEnv };
    delete (env as Record<string, string | undefined>).EVIDENCE_SIGNING_KEY;
    expect(() => assertDeployedSecrets(configFor('staging'), env)).toThrow(
      'EVIDENCE_SIGNING_KEY is required',
    );
  });

  it('throws when the connector key is missing or malformed', () => {
    expect(() =>
      assertDeployedSecrets(configFor('production'), {
        ...goodEnv,
        CONNECTOR_SECRET_KEY: 'too-short',
      }),
    ).toThrow('CONNECTOR_SECRET_KEY is required');
  });

  it('throws when a committed dev-default key is in use', () => {
    expect(() =>
      assertDeployedSecrets(configFor('staging'), {
        ...goodEnv,
        CONNECTOR_SECRET_KEY: DEV_DEFAULT_ENCRYPTION_KEY,
      }),
    ).toThrow('committed default encryption key');
    expect(() =>
      assertDeployedSecrets(configFor('staging'), {
        ...goodEnv,
        TFN_ENCRYPTION_KEY: DEV_DEFAULT_ENCRYPTION_KEY,
      }),
    ).toThrow('committed default encryption key');
  });

  it('throws when a set TFN key is malformed', () => {
    expect(() =>
      assertDeployedSecrets(configFor('staging'), {
        ...goodEnv,
        TFN_ENCRYPTION_KEY: 'not-hex',
      }),
    ).toThrow('TFN_ENCRYPTION_KEY must be');
  });

  it('passes when no TFN key is set (TFN storage simply unavailable)', () => {
    const env = { ...goodEnv };
    delete (env as Record<string, string | undefined>).TFN_ENCRYPTION_KEY;
    expect(() => assertDeployedSecrets(configFor('staging'), env)).not.toThrow();
  });
});
