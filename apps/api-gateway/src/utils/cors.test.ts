import { describe, it, expect } from 'vitest';
import { parseCorsOrigin } from '../server.js';

describe('parseCorsOrigin', () => {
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
