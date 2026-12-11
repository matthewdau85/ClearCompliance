// Tests for the canonical Bedrock client. Fake transport only — no AWS
// credentials, no network, no SDK. NOT RUN: this file was written, not
// executed, in this session (see IMPLEMENTATION_STATUS.md — an
// execution-risk check blocked running/testing patch-tree content, and
// these tests must be run in CI / a local vitest harness before any merge).
import { describe, it, expect } from 'vitest';
import {
  CanonicalBedrockClient,
  validateBedrockConfig,
  validateInferenceProfileId,
  bedrockConfigFromEnv,
  assertNoTfnInAiPayload,
  BEDROCK_AU_REGION,
} from './bedrockClient.js';

const CONFIG = {
  region: BEDROCK_AU_REGION,
  haikuInferenceProfileId: 'au.anthropic.claude-haiku-5-5-20251101-v1:0',
  sonnetInferenceProfileId: 'au.anthropic.claude-sonnet-5-5-20251101-v1:0',
  killSwitchOn: false,
};

function fakeTransport(text = 'General information only.') {
  const calls: Array<{ inferenceProfileId: string; userText: string; maxOutputTokens: number }> =
    [];
  return {
    calls,
    async converse(req: { inferenceProfileId: string; userText: string; maxOutputTokens: number }) {
      calls.push(req);
      return {
        text,
        usage: {
          inputTokens: 100,
          outputTokens: 50,
          cacheReadTokens: null,
          cacheWriteTokens: null,
        },
      };
    },
  };
}

describe('validateBedrockConfig', () => {
  it('accepts Sydney + au profiles', () => {
    expect(() => validateBedrockConfig(CONFIG)).not.toThrow();
  });
  it('rejects a non-Sydney region', () => {
    expect(() => validateBedrockConfig({ ...CONFIG, region: 'us-east-1' })).toThrow(
      /ap-southeast-2/,
    );
  });
  it('rejects apac/global/us/eu profiles', () => {
    for (const bad of [
      'apac.anthropic.claude-sonnet-4-5-20250929',
      'global.anthropic.claude-sonnet-4-5-20250929',
      'us.anthropic.claude-sonnet-4-5-20250929',
    ]) {
      expect(() => validateInferenceProfileId('sonnet', bad)).toThrow(/cross-region/);
    }
  });
  it('rejects a missing profile (AI stays off, never guessed)', () => {
    expect(() => validateInferenceProfileId('haiku', '')).toThrow(/No Bedrock inference profile/);
  });
  it('fails closed on kill switch', () => {
    expect(() => validateBedrockConfig({ ...CONFIG, killSwitchOn: true })).toThrow(/kill switch/);
  });
  it('bedrockConfigFromEnv returns null when nothing is configured', () => {
    expect(bedrockConfigFromEnv({})).toBeNull();
  });
});

describe('CanonicalBedrockClient', () => {
  it('calls Bedrock Sydney with the au Sonnet profile', async () => {
    const transport = fakeTransport();
    const client = new CanonicalBedrockClient(CONFIG, transport);
    const result = await client.invoke({
      modelFamily: 'sonnet',
      userText: 'Explain BAS label 1A.',
    });
    expect(result.text).toBe('General information only.');
    expect(transport.calls).toHaveLength(1);
    expect(transport.calls[0]?.inferenceProfileId).toBe(CONFIG.sonnetInferenceProfileId);
  });
  it('routes Haiku to the Haiku profile', async () => {
    const transport = fakeTransport();
    const client = new CanonicalBedrockClient(CONFIG, transport);
    await client.invoke({ modelFamily: 'haiku', userText: 'Classify this transaction.' });
    expect(transport.calls[0]?.inferenceProfileId).toBe(CONFIG.haikuInferenceProfileId);
  });
  it('rejects Opus/Fable families', async () => {
    const transport = fakeTransport();
    const client = new CanonicalBedrockClient(CONFIG, transport);
    await expect(client.invoke({ modelFamily: 'opus' as never, userText: 'x' })).rejects.toThrow(
      /not allowed/,
    );
    expect(transport.calls).toHaveLength(0);
  });
  it('refuses a checksum-valid TFN before any model call', async () => {
    const transport = fakeTransport();
    const client = new CanonicalBedrockClient(CONFIG, transport);
    // 123 456 782 is the standard TFN check-digit example (valid).
    await expect(
      client.invoke({ modelFamily: 'sonnet', userText: 'My TFN is 123 456 782, what do I owe?' }),
    ).rejects.toThrow(/Tax File Number/);
    expect(transport.calls).toHaveLength(0);
  });
  it('does not block an ordinary 9-digit reference number', async () => {
    const transport = fakeTransport();
    const client = new CanonicalBedrockClient(CONFIG, transport);
    await client.invoke({ modelFamily: 'haiku', userText: 'Reference 123456789 for invoice 42.' });
    expect(transport.calls).toHaveLength(1);
  });
  it('rejects an oversize output cap and an oversize input', async () => {
    const transport = fakeTransport();
    const client = new CanonicalBedrockClient(CONFIG, transport);
    await expect(
      client.invoke({ modelFamily: 'sonnet', userText: 'x', maxOutputTokens: 5000 }),
    ).rejects.toThrow(/exceeds the per-call cap/);
    await expect(
      client.invoke({ modelFamily: 'sonnet', userText: 'x'.repeat(100000) }),
    ).rejects.toThrow(/exceeds the per-call cap/);
    expect(transport.calls).toHaveLength(0);
  });
  it('never falls back to another provider when Bedrock fails', async () => {
    const failing = {
      async converse() {
        throw new Error('AccessDenied');
      },
    };
    const client = new CanonicalBedrockClient(CONFIG, failing as never);
    await expect(
      client.invoke({ modelFamily: 'sonnet', userText: 'What is GST?' }),
    ).rejects.toThrow(/AccessDenied/);
  });
  it('requires a transport', () => {
    expect(() => new CanonicalBedrockClient(CONFIG, undefined as never)).toThrow(
      /needs a transport/,
    );
  });
});

describe('assertNoTfnInAiPayload', () => {
  it('refuses an explicitly labelled TFN', () => {
    expect(() => assertNoTfnInAiPayload('TFN 123 456 789')).toThrow(/Tax File Number/);
  });
});
