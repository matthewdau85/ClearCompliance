import { describe, it, expect } from 'vitest';
import {
  encryptField,
  decryptField,
  isEncryptedField,
  validateFieldEncryptionKey,
  encryptFields,
  decryptFields,
} from './fieldEncryption.js';

// Test key: 32 bytes (64 hex chars) — NOT a real key, for testing only
const TEST_KEY = 'a'.repeat(64);
const INVALID_KEY_SHORT = 'abcdef';
const INVALID_KEY_CHARS = 'g'.repeat(64); // 'g' is not a hex char

describe('Field-Level Encryption', () => {
  describe('encryptField / decryptField', () => {
    it('should encrypt and decrypt a string value', () => {
      const plaintext = 'sensitive-account-name';
      const encrypted = encryptField(plaintext, TEST_KEY);
      expect(encrypted).toMatch(/^enc:/);
      expect(encrypted).not.toContain(plaintext);

      const decrypted = decryptField(encrypted, TEST_KEY);
      expect(decrypted).toBe(plaintext);
    });

    it('should encrypt and decrypt a numeric value', () => {
      const amount = 150000; // $1,500.00 in cents
      const encrypted = encryptField(amount, TEST_KEY);
      const decrypted = decryptField(encrypted, TEST_KEY);
      expect(decrypted).toBe('150000');
    });

    it('should produce different ciphertexts for the same input (random IV)', () => {
      const value = 'same-value';
      const enc1 = encryptField(value, TEST_KEY);
      const enc2 = encryptField(value, TEST_KEY);
      expect(enc1).not.toBe(enc2); // Different IVs = different ciphertexts
      expect(decryptField(enc1, TEST_KEY)).toBe(value);
      expect(decryptField(enc2, TEST_KEY)).toBe(value);
    });

    it('should fail to decrypt with wrong key', () => {
      const encrypted = encryptField('secret', TEST_KEY);
      const wrongKey = 'b'.repeat(64);
      expect(() => decryptField(encrypted, wrongKey)).toThrow();
    });

    it('should fail to decrypt tampered ciphertext', () => {
      const encrypted = encryptField('secret', TEST_KEY);
      // Tamper with the base64 content (after enc: prefix)
      const tampered = 'enc:' + Buffer.from('tampered-content').toString('base64');
      expect(() => decryptField(tampered, TEST_KEY)).toThrow();
    });

    it('should throw on non-encrypted value passed to decryptField', () => {
      expect(() => decryptField('not-encrypted', TEST_KEY)).toThrow('missing enc: prefix');
    });
  });

  describe('isEncryptedField', () => {
    it('should return true for encrypted values', () => {
      expect(isEncryptedField('enc:abc123')).toBe(true);
    });

    it('should return false for plain values', () => {
      expect(isEncryptedField('plain-text')).toBe(false);
      expect(isEncryptedField(12345)).toBe(false);
      expect(isEncryptedField(null)).toBe(false);
      expect(isEncryptedField(undefined)).toBe(false);
    });
  });

  describe('validateFieldEncryptionKey', () => {
    it('should accept valid 64-char hex key', () => {
      expect(() => validateFieldEncryptionKey(TEST_KEY)).not.toThrow();
    });

    it('should reject short key', () => {
      expect(() => validateFieldEncryptionKey(INVALID_KEY_SHORT)).toThrow('64-character hex');
    });

    it('should reject non-hex key', () => {
      expect(() => validateFieldEncryptionKey(INVALID_KEY_CHARS)).toThrow('hexadecimal');
    });

    it('should reject empty key', () => {
      expect(() => validateFieldEncryptionKey('')).toThrow();
    });
  });

  describe('encryptFields / decryptFields', () => {
    it('should encrypt specified fields in an object', () => {
      const obj = { name: 'Test Account', code: 'ACC-001', type: 'ASSET' };
      const encrypted = encryptFields(obj, ['name', 'code'], TEST_KEY);

      expect(isEncryptedField(encrypted.name)).toBe(true);
      expect(isEncryptedField(encrypted.code)).toBe(true);
      expect(encrypted.type).toBe('ASSET'); // Not encrypted
    });

    it('should decrypt specified fields in an object', () => {
      const obj = { name: 'Test Account', code: 'ACC-001', type: 'ASSET' };
      const encrypted = encryptFields(obj, ['name', 'code'], TEST_KEY);
      const decrypted = decryptFields(encrypted, ['name', 'code'], TEST_KEY);

      expect(decrypted.name).toBe('Test Account');
      expect(decrypted.code).toBe('ACC-001');
      expect(decrypted.type).toBe('ASSET');
    });

    it('should skip null/undefined fields', () => {
      const obj = { name: null as string | null, code: 'ACC-001' };
      const encrypted = encryptFields(obj, ['name', 'code'], TEST_KEY);
      expect(encrypted.name).toBeNull();
      expect(isEncryptedField(encrypted.code)).toBe(true);
    });

    it('should handle numeric fields', () => {
      const obj = { amountCents: 50000, description: 'Test' };
      const encrypted = encryptFields(obj, ['amountCents'], TEST_KEY);
      expect(isEncryptedField(encrypted.amountCents)).toBe(true);

      const decrypted = decryptFields(encrypted, ['amountCents'], TEST_KEY);
      expect(decrypted.amountCents).toBe('50000'); // Returns string after decrypt
    });
  });
});
