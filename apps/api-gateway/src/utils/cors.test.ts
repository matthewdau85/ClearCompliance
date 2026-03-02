// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { parseCorsOrigin } from './cors.js';
import { CorsConfigSchema } from '@clearcompliance/shared';

describe('parseCorsOrigin', () => {
  it('should default to closed (same-origin) when CORS_ORIGIN not set', () => {
    // CorsConfigSchema defaults origin to 'false' which parseCorsOrigin maps to false (same-origin)
    const config = CorsConfigSchema.parse({});
    expect(config.origin).toBe('false');
    expect(parseCorsOrigin(config.origin)).toBe(false);
  });

  it('should return true for "true"', () => {
    expect(parseCorsOrigin('true')).toBe(true);
  });

  it('should return false for "false"', () => {
    expect(parseCorsOrigin('false')).toBe(false);
  });

  it('should parse comma-separated origins', () => {
    const result = parseCorsOrigin('https://app.example.com,https://admin.example.com');
    expect(result).toEqual(['https://app.example.com', 'https://admin.example.com']);
  });

  it('should trim whitespace from origins', () => {
    const result = parseCorsOrigin('https://a.com , https://b.com');
    expect(result).toEqual(['https://a.com', 'https://b.com']);
  });

  it('should handle single origin string', () => {
    const result = parseCorsOrigin('https://app.example.com');
    expect(result).toEqual(['https://app.example.com']);
  });
});
