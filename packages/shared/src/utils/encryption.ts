// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

/**
 * AES-256-GCM encryption for connector credentials
 *
 * Format of encrypted output: IV (16 bytes) + AuthTag (16 bytes) + Ciphertext
 * Encoding: Base64 for database storage
 */

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32; // 256 bits

/**
 * Encrypt plaintext secret using AES-256-GCM
 * @param plaintext - Secret to encrypt (e.g., API key, password)
 * @param keyHex - 32-byte hex string from CONNECTOR_SECRET_KEY
 * @returns Base64-encoded encrypted blob (IV + AuthTag + Ciphertext)
 */
export function encryptSecret(plaintext: string, keyHex: string): string {
  if (!plaintext) throw new Error('Plaintext cannot be empty');
  if (!keyHex || keyHex.length !== KEY_LENGTH * 2) {
    throw new Error('Encryption key must be 64-character hex string (32 bytes)');
  }

  const key = Buffer.from(keyHex, 'hex');
  // SECURITY: Fresh random IV per encryption — never reuse IVs with GCM.
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

  const authTag = cipher.getAuthTag();

  // Concatenate: IV (16) + AuthTag (16) + Ciphertext
  const combined = Buffer.concat([iv, authTag, encrypted]);

  return combined.toString('base64');
}

/**
 * Decrypt AES-256-GCM encrypted secret
 * @param encryptedBase64 - Base64-encoded encrypted blob
 * @param keyHex - 32-byte hex string from CONNECTOR_SECRET_KEY
 * @returns Decrypted plaintext secret
 */
export function decryptSecret(encryptedBase64: string, keyHex: string): string {
  if (!encryptedBase64) throw new Error('Encrypted value cannot be empty');
  if (!keyHex || keyHex.length !== KEY_LENGTH * 2) {
    throw new Error('Encryption key must be 64-character hex string (32 bytes)');
  }

  const key = Buffer.from(keyHex, 'hex');
  const combined = Buffer.from(encryptedBase64, 'base64');

  // Extract: IV (16) + AuthTag (16) + Ciphertext
  const iv = combined.subarray(0, IV_LENGTH);
  const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const encrypted = combined.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);

  return decrypted.toString('utf8');
}

/**
 * Validate encryption key format
 * @param keyHex - Key to validate
 * @returns true if valid 32-byte hex string
 */
export function validateEncryptionKey(keyHex: string | undefined): boolean {
  if (!keyHex) return false;
  if (keyHex.length !== KEY_LENGTH * 2) return false;
  if (!/^[0-9a-f]{64}$/i.test(keyHex)) return false;
  return true;
}
