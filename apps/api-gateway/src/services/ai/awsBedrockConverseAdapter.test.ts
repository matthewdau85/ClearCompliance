// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AWS Bedrock transport tests.
 *
 * The AWS SDK is mocked (no credentials, no network). These tests assert
 * the request the adapter builds: Sydney region, the `au` profile id as
 * modelId, the static system prompt with a cache point, the token cap, and
 * the optional guardrail config.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { sendMock } = vi.hoisted(() => ({ sendMock: vi.fn() }));

vi.mock('@aws-sdk/client-bedrock-runtime', () => ({
  BedrockRuntimeClient: class {
    constructor(public config: unknown) {}
    send = sendMock;
  },
  ConverseCommand: class {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  },
}));

import {
  createAwsBedrockTransport,
  createCanonicalBedrockClientFromEnv,
} from './awsBedrockConverseAdapter.js';

const REQUEST = {
  inferenceProfileId: 'au.anthropic.claude-sonnet-4-6',
  systemPrompt: 'You are an assistant.',
  userText: 'Explain BAS label 1A.',
  maxOutputTokens: 256,
};

function cannedResponse() {
  return {
    output: { message: { content: [{ text: 'General information only.' }] } },
    // Real SDK field names (TokenUsage): cacheReadInputTokens /
    // cacheWriteInputTokens — the adapter maps them to the canonical
    // client's cacheReadTokens / cacheWriteTokens.
    usage: { inputTokens: 10, outputTokens: 5, cacheReadInputTokens: 2, cacheWriteInputTokens: 3 },
  };
}

describe('createAwsBedrockTransport', () => {
  beforeEach(() => {
    sendMock.mockReset();
    sendMock.mockResolvedValue(cannedResponse());
  });

  it('should send a Converse call with the au profile id and the token cap', async () => {
    const transport = createAwsBedrockTransport({ region: 'ap-southeast-2' });
    const result = await transport.converse(REQUEST);
    expect(result.text).toBe('General information only.');
    expect(result.usage).toEqual({
      inputTokens: 10,
      outputTokens: 5,
      cacheReadTokens: 2,
      cacheWriteTokens: 3,
    });
    expect(sendMock).toHaveBeenCalledTimes(1);
    const command = sendMock.mock.calls[0]?.[0] as { input: Record<string, unknown> };
    expect(command.input.modelId).toBe('au.anthropic.claude-sonnet-4-6');
    expect(command.input.inferenceConfig).toEqual({ maxTokens: 256 });
    const system = command.input.system as Array<Record<string, unknown>>;
    expect(system[0]).toEqual({ text: 'You are an assistant.' });
    expect(system[1]).toEqual({ cachePoint: { type: 'default' } });
    const messages = command.input.messages as Array<Record<string, unknown>>;
    expect(messages[0]?.role).toBe('user');
    expect(command.input.guardrailConfig).toBeUndefined();
  });

  it('should pass the guardrail config when a guardrail id is set', async () => {
    const transport = createAwsBedrockTransport({
      region: 'ap-southeast-2',
      guardrailId: 'gr-123',
    });
    await transport.converse(REQUEST);
    const command = sendMock.mock.calls[0]?.[0] as { input: Record<string, unknown> };
    expect(command.input.guardrailConfig).toEqual({
      guardrailIdentifier: 'gr-123',
      guardrailVersion: 'DRAFT',
    });
  });

  it('should throw for a non-Sydney region', () => {
    expect(() => createAwsBedrockTransport({ region: 'us-east-1' })).toThrow(/ap-southeast-2/);
  });

  it('should surface Bedrock errors to the caller (no fallback here)', async () => {
    sendMock.mockRejectedValue(new Error('AccessDenied'));
    const transport = createAwsBedrockTransport({ region: 'ap-southeast-2' });
    await expect(transport.converse(REQUEST)).rejects.toThrow(/AccessDenied/);
  });
});

describe('createCanonicalBedrockClientFromEnv', () => {
  it('should return null when Bedrock is not configured', () => {
    expect(createCanonicalBedrockClientFromEnv({})).toBeNull();
  });

  it('should throw fail-closed on a non-Sydney region', () => {
    expect(() =>
      createCanonicalBedrockClientFromEnv({
        BEDROCK_REGION: 'us-east-1',
        BEDROCK_HAIKU_INFERENCE_PROFILE_ID: 'au.anthropic.claude-haiku-4-5-20251001-v1:0',
        BEDROCK_SONNET_INFERENCE_PROFILE_ID: 'au.anthropic.claude-sonnet-4-6',
      }),
    ).toThrow(/ap-southeast-2/);
  });
});
