// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ED25519 Signing Utilities
 *
 * Used for cryptographic signing of evidence packs.
 * Keys are stored as Base64-encoded DER format.
 *
 * Generate a key pair:
 *   import { generateSigningKeyPair } from '@clearcompliance/shared';
 *   const { publicKey, privateKey } = generateSigningKeyPair();
 */

import { generateKeyPairSync, sign, verify, createPrivateKey, createPublicKey } from 'node:crypto';
import type { EvidenceSignature } from '../evidence/types.js';

/**
 * Generate an Ed25519 signing key pair.
 * Returns Base64-encoded DER keys suitable for environment variable storage.
 */
export function generateSigningKeyPair(): {
  publicKey: string;
  privateKey: string;
} {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'der' },
  });

  return {
    publicKey: publicKey.toString('base64'),
    privateKey: privateKey.toString('base64'),
  };
}

/**
 * Sign data with an Ed25519 private key.
 *
 * @param data - The string data to sign (typically a SHA-256 hash)
 * @param privateKeyBase64 - Base64-encoded DER private key
 * @returns EvidenceSignature with algorithm, publicKey, and signature
 */
export function signData(data: string, privateKeyBase64: string): EvidenceSignature {
  const privateKeyDer = Buffer.from(privateKeyBase64, 'base64');
  const privateKeyObj = createPrivateKey({
    key: privateKeyDer,
    format: 'der',
    type: 'pkcs8',
  });

  // Derive public key from private key
  const publicKeyObj = createPublicKey(privateKeyObj);
  const publicKeyDer = publicKeyObj.export({ type: 'spki', format: 'der' });

  // SECURITY: Ed25519 uses null algorithm parameter — the algorithm is
  // inferred from the key type. Do not pass 'ed25519' as the algorithm.
  const signature = sign(null, Buffer.from(data, 'utf-8'), privateKeyObj);

  return {
    algorithm: 'ED25519',
    publicKey: (publicKeyDer as Buffer).toString('base64'),
    signature: signature.toString('base64'),
  };
}

export interface SignatureVerificationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verify an Ed25519 signature.
 *
 * - algorithm='NONE' → valid (unsigned packs are accepted but unverified)
 * - algorithm='ED25519' → cryptographically verifies the signature
 * - Other algorithms → invalid with reason
 *
 * @param data - The string data that was signed
 * @param sig - The EvidenceSignature to verify
 * @returns Object with `valid` boolean and optional `reason` when invalid
 */
export function verifySignature(data: string, sig: EvidenceSignature): SignatureVerificationResult {
  if (sig.algorithm === 'NONE') {
    return { valid: true };
  }

  if (sig.algorithm !== 'ED25519') {
    return { valid: false, reason: `Unsupported algorithm: ${sig.algorithm}` };
  }

  if (!sig.publicKey || !sig.signature) {
    return { valid: false, reason: 'Missing publicKey or signature' };
  }

  try {
    const publicKeyDer = Buffer.from(sig.publicKey, 'base64');
    const publicKeyObj = createPublicKey({
      key: publicKeyDer,
      format: 'der',
      type: 'spki',
    });

    const isValid = verify(
      null,
      Buffer.from(data, 'utf-8'),
      publicKeyObj,
      Buffer.from(sig.signature, 'base64'),
    );

    return isValid ? { valid: true } : { valid: false, reason: 'Signature does not match data' };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { valid: false, reason: `Crypto error: ${message}` };
  }
}
