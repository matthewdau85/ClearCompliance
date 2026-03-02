// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { encryptSecret, decryptSecret, validateEncryptionKey } from './encryption.js';
import { randomBytes } from 'crypto';

describe('encryption utilities', () => {
  const testKey = randomBytes(32).toString('hex');

  describe('encryptSecret', () => {
    it('should encrypt plaintext and return base64 string', () => {
      const plaintext = 'my-secret-api-key';
      const encrypted = encryptSecret(plaintext, testKey);

      expect(encrypted).toMatch(/^[A-Za-z0-9+/]+=*$/); // Valid base64
      expect(encrypted.length).toBeGreaterThan(0);
    });

    it('should produce different ciphertext for same plaintext (random IV)', () => {
      const plaintext = 'same-secret';
      const encrypted1 = encryptSecret(plaintext, testKey);
      const encrypted2 = encryptSecret(plaintext, testKey);

      expect(encrypted1).not.toEqual(encrypted2); // Different IVs
    });

    it('should throw on empty plaintext', () => {
      expect(() => encryptSecret('', testKey)).toThrow('Plaintext cannot be empty');
    });

    it('should throw on invalid key length', () => {
      expect(() => encryptSecret('secret', 'short')).toThrow('64-character hex string');
    });
  });

  describe('decryptSecret', () => {
    it('should decrypt encrypted value back to original plaintext', () => {
      const plaintext = 'my-bank-api-token-xyz123';
      const encrypted = encryptSecret(plaintext, testKey);
      const decrypted = decryptSecret(encrypted, testKey);

      expect(decrypted).toEqual(plaintext);
    });

    it('should fail with wrong key', () => {
      const plaintext = 'secret';
      const encrypted = encryptSecret(plaintext, testKey);
      const wrongKey = randomBytes(32).toString('hex');

      expect(() => decryptSecret(encrypted, wrongKey)).toThrow();
    });

    it('should throw on tampered ciphertext', () => {
      const plaintext = 'secret';
      const encrypted = encryptSecret(plaintext, testKey);
      const tampered = encrypted.slice(0, -4) + 'XXXX'; // Corrupt last 4 chars

      expect(() => decryptSecret(tampered, testKey)).toThrow();
    });
  });

  describe('validateEncryptionKey', () => {
    it('should accept valid 64-char hex string', () => {
      expect(validateEncryptionKey(testKey)).toBe(true);
    });

    it('should reject undefined', () => {
      expect(validateEncryptionKey(undefined)).toBe(false);
    });

    it('should reject wrong length', () => {
      expect(validateEncryptionKey('abc123')).toBe(false);
    });

    it('should reject non-hex characters', () => {
      const invalidKey = 'g'.repeat(64); // Not hex
      expect(validateEncryptionKey(invalidKey)).toBe(false);
    });
  });
});
