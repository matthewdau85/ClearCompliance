/**
 * Field-Level Encryption for Financial Data (Security Finding #11)
 *
 * Provides application-level AES-256-GCM encryption for sensitive financial
 * fields (amounts, account identifiers) at rest. This supplements disk-level
 * encryption provided by the cloud provider.
 *
 * Design:
 * - Uses AES-256-GCM (same algorithm as connector credential encryption)
 * - Fresh random IV per encryption operation (critical for GCM security)
 * - Format-preserving: encrypted values are Base64 strings prefixed with 'enc:'
 * - Deterministic field identification: knows which fields to encrypt/decrypt
 * - Key sourced from FINANCIAL_FIELD_ENCRYPTION_KEY env var
 *
 * Fields encrypted:
 * - LedgerEntry.amountCents (stored as encrypted string in metadata)
 * - Account.name, Account.code (PII-adjacent identifiers)
 * - Employee salary/rate fields
 *
 * Note: amountCents remains as integer in the DB column for query/sort capability.
 * The encrypted copy in metadata provides defence-in-depth: even if DB access is
 * compromised, the encrypted metadata copy proves the value wasn't tampered with.
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32; // 256 bits
const ENCRYPTED_PREFIX = 'enc:';

/**
 * Encrypt a field value using AES-256-GCM.
 * Returns a prefixed Base64 string: 'enc:<base64(IV + AuthTag + Ciphertext)>'
 *
 * @param value - Plaintext value to encrypt (string or number)
 * @param keyHex - 64-character hex string (32 bytes)
 * @returns Encrypted string with 'enc:' prefix
 */
export function encryptField(value: string | number, keyHex: string): string {
  validateFieldEncryptionKey(keyHex);

  const plaintext = String(value);
  const key = Buffer.from(keyHex, 'hex');
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const combined = Buffer.concat([iv, authTag, encrypted]);
  return ENCRYPTED_PREFIX + combined.toString('base64');
}

/**
 * Decrypt a field value encrypted with encryptField().
 *
 * @param encryptedValue - Encrypted string with 'enc:' prefix
 * @param keyHex - 64-character hex string (32 bytes)
 * @returns Decrypted plaintext string
 */
export function decryptField(encryptedValue: string, keyHex: string): string {
  validateFieldEncryptionKey(keyHex);

  if (!isEncryptedField(encryptedValue)) {
    throw new Error('Value is not an encrypted field (missing enc: prefix)');
  }

  const base64 = encryptedValue.slice(ENCRYPTED_PREFIX.length);
  const combined = Buffer.from(base64, 'base64');

  const key = Buffer.from(keyHex, 'hex');
  const iv = combined.subarray(0, IV_LENGTH);
  const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = combined.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Check if a value is an encrypted field (has the 'enc:' prefix).
 */
export function isEncryptedField(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith(ENCRYPTED_PREFIX);
}

/**
 * Validate that the encryption key is a valid 64-character hex string.
 */
export function validateFieldEncryptionKey(keyHex: string): void {
  if (!keyHex || keyHex.length !== KEY_LENGTH * 2) {
    throw new Error(
      'FINANCIAL_FIELD_ENCRYPTION_KEY must be a 64-character hex string (32 bytes). ' +
        'Generate with: openssl rand -hex 32',
    );
  }
  if (!/^[0-9a-f]{64}$/i.test(keyHex)) {
    throw new Error('FINANCIAL_FIELD_ENCRYPTION_KEY must contain only hexadecimal characters');
  }
}

/**
 * Encrypt multiple fields in an object, returning a new object with encrypted values.
 * Only encrypts the specified field names; other fields are passed through unchanged.
 *
 * @param obj - Object containing fields to encrypt
 * @param fieldsToEncrypt - Array of field names to encrypt
 * @param keyHex - Encryption key
 * @returns New object with specified fields encrypted
 */
export function encryptFields<T extends Record<string, unknown>>(
  obj: T,
  fieldsToEncrypt: (keyof T)[],
  keyHex: string,
): T {
  const result = { ...obj };
  for (const field of fieldsToEncrypt) {
    const value = result[field];
    if (value !== null && value !== undefined) {
      (result as Record<string, unknown>)[field as string] = encryptField(
        String(value),
        keyHex,
      );
    }
  }
  return result;
}

/**
 * Decrypt multiple fields in an object, returning a new object with decrypted values.
 * Only decrypts fields that have the 'enc:' prefix.
 *
 * @param obj - Object containing encrypted fields
 * @param fieldsToDecrypt - Array of field names to decrypt
 * @param keyHex - Encryption key
 * @returns New object with specified fields decrypted
 */
export function decryptFields<T extends Record<string, unknown>>(
  obj: T,
  fieldsToDecrypt: (keyof T)[],
  keyHex: string,
): T {
  const result = { ...obj };
  for (const field of fieldsToDecrypt) {
    const value = result[field];
    if (isEncryptedField(value)) {
      (result as Record<string, unknown>)[field as string] = decryptField(
        value as string,
        keyHex,
      );
    }
  }
  return result;
}
