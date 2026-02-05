import { describe, it, expect } from 'vitest';
import { generateSigningKeyPair, signData, verifySignature } from './signing.js';
import type { EvidenceSignature } from '../evidence/types.js';

describe('generateSigningKeyPair', () => {
  it('should generate a valid key pair', () => {
    const { publicKey, privateKey } = generateSigningKeyPair();

    expect(publicKey).toBeTruthy();
    expect(privateKey).toBeTruthy();
    // Base64-encoded DER keys
    expect(() => Buffer.from(publicKey, 'base64')).not.toThrow();
    expect(() => Buffer.from(privateKey, 'base64')).not.toThrow();
  });

  it('should generate different keys each time', () => {
    const kp1 = generateSigningKeyPair();
    const kp2 = generateSigningKeyPair();

    expect(kp1.privateKey).not.toBe(kp2.privateKey);
    expect(kp1.publicKey).not.toBe(kp2.publicKey);
  });
});

describe('signData', () => {
  it('should return ED25519 signature', () => {
    const { privateKey } = generateSigningKeyPair();
    const sig = signData('hello world', privateKey);

    expect(sig.algorithm).toBe('ED25519');
    expect(sig.publicKey).toBeTruthy();
    expect(sig.signature).toBeTruthy();
  });

  it('should produce consistent signatures for same data and key', () => {
    const { privateKey } = generateSigningKeyPair();
    const sig1 = signData('test data', privateKey);
    const sig2 = signData('test data', privateKey);

    // Ed25519 is deterministic
    expect(sig1.signature).toBe(sig2.signature);
    expect(sig1.publicKey).toBe(sig2.publicKey);
  });

  it('should produce different signatures for different data', () => {
    const { privateKey } = generateSigningKeyPair();
    const sig1 = signData('data one', privateKey);
    const sig2 = signData('data two', privateKey);

    expect(sig1.signature).not.toBe(sig2.signature);
  });
});

describe('verifySignature', () => {
  it('should verify a valid signature', () => {
    const { privateKey } = generateSigningKeyPair();
    const data = 'hello world';
    const sig = signData(data, privateKey);

    expect(verifySignature(data, sig)).toBe(true);
  });

  it('should reject tampered data', () => {
    const { privateKey } = generateSigningKeyPair();
    const sig = signData('original data', privateKey);

    expect(verifySignature('tampered data', sig)).toBe(false);
  });

  it('should reject signature with wrong key', () => {
    const kp1 = generateSigningKeyPair();
    const kp2 = generateSigningKeyPair();
    const sig = signData('hello', kp1.privateKey);

    // Replace public key with kp2's public key
    const tamperedSig: EvidenceSignature = {
      ...sig,
      publicKey: kp2.publicKey,
    };

    expect(verifySignature('hello', tamperedSig)).toBe(false);
  });

  it('should return true for algorithm NONE', () => {
    const sig: EvidenceSignature = {
      algorithm: 'NONE',
      publicKey: null,
      signature: '',
    };

    expect(verifySignature('anything', sig)).toBe(true);
  });

  it('should return false for unsupported algorithm', () => {
    const sig: EvidenceSignature = {
      algorithm: 'RSA-SHA256',
      publicKey: 'abc',
      signature: 'def',
    };

    expect(verifySignature('data', sig)).toBe(false);
  });

  it('should return false for missing publicKey', () => {
    const sig: EvidenceSignature = {
      algorithm: 'ED25519',
      publicKey: null,
      signature: 'abc',
    };

    expect(verifySignature('data', sig)).toBe(false);
  });

  it('should return false for invalid Base64 key', () => {
    const sig: EvidenceSignature = {
      algorithm: 'ED25519',
      publicKey: 'not-valid-base64!!!',
      signature: 'not-valid-base64!!!',
    };

    expect(verifySignature('data', sig)).toBe(false);
  });
});
