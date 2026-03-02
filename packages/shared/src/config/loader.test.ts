// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { loadConfig, ConfigurationError, requireConfig } from './loader.js';

describe('loadConfig', () => {
  it('should load config with defaults', () => {
    const config = loadConfig({});

    expect(config.nodeEnv).toBe('development');
    expect(config.server.host).toBe('0.0.0.0');
    expect(config.server.port).toBe(3000);
    expect(config.server.logLevel).toBe('info');
    expect(config.cors.origin).toBe('false');
    expect(config.features.demoMode).toBe(false);
  });

  it('should load config from environment', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: '8080',
      LOG_LEVEL: 'debug',
      DEMO_MODE: 'true',
    });

    expect(config.nodeEnv).toBe('production');
    expect(config.server.host).toBe('127.0.0.1');
    expect(config.server.port).toBe(8080);
    expect(config.server.logLevel).toBe('debug');
    expect(config.features.demoMode).toBe(true);
  });

  it('should validate connector secret key format', () => {
    const validKey = 'a'.repeat(64);
    const config = loadConfig({
      CONNECTOR_SECRET_KEY: validKey,
    });

    expect(config.security.connectorSecretKey).toBe(validKey);
  });

  it('should reject invalid connector secret key', () => {
    expect(() =>
      loadConfig({
        CONNECTOR_SECRET_KEY: 'too-short',
      }),
    ).toThrow(ConfigurationError);
  });

  it('should reject invalid port number', () => {
    expect(() =>
      loadConfig({
        PORT: '99999',
      }),
    ).toThrow(ConfigurationError);
  });

  it('should reject invalid log level', () => {
    expect(() =>
      loadConfig({
        LOG_LEVEL: 'invalid-level',
      }),
    ).toThrow(ConfigurationError);
  });

  it('should reject invalid NODE_ENV', () => {
    expect(() =>
      loadConfig({
        NODE_ENV: 'staging',
      }),
    ).toThrow(ConfigurationError);
  });

  it('should coerce port string to number', () => {
    const config = loadConfig({
      PORT: '4000',
    });

    expect(config.server.port).toBe(4000);
    expect(typeof config.server.port).toBe('number');
  });

  it('should load CORS_ORIGIN from environment', () => {
    const config = loadConfig({
      CORS_ORIGIN: 'https://app.example.com,https://admin.example.com',
    });
    expect(config.cors.origin).toBe('https://app.example.com,https://admin.example.com');
  });

  it('should default CORS_ORIGIN to false (same-origin) when not set', () => {
    const config = loadConfig({});
    expect(config.cors.origin).toBe('false');
  });

  it('should coerce boolean strings', () => {
    const config1 = loadConfig({ DEMO_MODE: '1' });
    expect(config1.features.demoMode).toBe(true);

    const config2 = loadConfig({ DEMO_MODE: '0' });
    expect(config2.features.demoMode).toBe(false);

    const config3 = loadConfig({ DEMO_MODE: 'false' });
    expect(config3.features.demoMode).toBe(false);
  });
});

describe('ConfigurationError', () => {
  it('should format errors for console output', () => {
    try {
      loadConfig({
        PORT: 'not-a-number',
        LOG_LEVEL: 'invalid',
      });
      expect.fail('Should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigurationError);
      const configError = error as ConfigurationError;

      expect(configError.errors.length).toBeGreaterThan(0);
      const formatted = configError.formatErrors();
      expect(formatted).toContain('Configuration validation failed');
    }
  });
});

describe('requireConfig', () => {
  it('should return value when defined', () => {
    const value = requireConfig('secret-key', 'Encryption', 'CONNECTOR_SECRET_KEY');
    expect(value).toBe('secret-key');
  });

  it('should throw when value is undefined', () => {
    expect(() => requireConfig(undefined, 'Encryption', 'CONNECTOR_SECRET_KEY')).toThrow(
      'Encryption requires CONNECTOR_SECRET_KEY to be set',
    );
  });
});
