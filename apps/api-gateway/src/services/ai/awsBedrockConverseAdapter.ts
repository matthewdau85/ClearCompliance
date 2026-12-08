// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AWS SDK transport for the canonical Bedrock client.
 *
 * This is the ONLY place the AWS SDK is constructed for AI inference. It
 * builds a `BedrockRuntimeClient` pinned to `ap-southeast-2` (Sydney) and
 * invokes the `au` inference profile id it is given via the Converse API.
 * There is no fallback to any other provider or region: a failed call
 * throws and the caller degrades to its local fallback.
 *
 * Prompt caching: the canonical client's system prompt is static, so it is
 * sent with a cache point after it (same convention as the pricing tree).
 * Cache-token counts are passed through when Bedrock reports them; the
 * client never understates usage.
 *
 * Bedrock Guardrails: if `guardrailId` is configured, it is passed on every
 * call. If it is unset, calls proceed without a guardrail — creating a
 * Guardrail in the AWS account is still open work (see the item-4 PR body).
 *
 * @module @clearcompliance/api-gateway
 */

import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import type {
  BedrockConverseRequest,
  BedrockConverseResponse,
  BedrockConverseTransport,
  CanonicalBedrockClient,
} from './bedrockClient.js';
import {
  BEDROCK_AU_REGION,
  bedrockConfigFromEnv,
  validateBedrockConfig,
  CanonicalBedrockClient as CanonicalBedrockClientClass,
} from './bedrockClient.js';

export interface AwsBedrockTransportOptions {
  region: string;
  /** Optional Bedrock Guardrail id, created in the AWS account. */
  guardrailId?: string;
  /** Guardrail version to use when `guardrailId` is set. Defaults to 'DRAFT'. */
  guardrailVersion?: string;
}

export function createAwsBedrockTransport(
  options: AwsBedrockTransportOptions,
): BedrockConverseTransport {
  if (options.region !== BEDROCK_AU_REGION) {
    throw new Error(
      `Bedrock transport region must be ${BEDROCK_AU_REGION} (Sydney). Got "${options.region}". ` +
        `AI inference outside Australia is not permitted for client data.`,
    );
  }
  const client = new BedrockRuntimeClient({ region: options.region });
  return {
    async converse(request: BedrockConverseRequest): Promise<BedrockConverseResponse> {
      const command = new ConverseCommand({
        modelId: request.inferenceProfileId,
        system: [
          { text: request.systemPrompt },
          { cachePoint: { type: 'default' } },
        ],
        messages: [{ role: 'user', content: [{ text: request.userText }] }],
        inferenceConfig: { maxTokens: request.maxOutputTokens },
        ...(options.guardrailId
          ? {
              guardrailConfig: {
                guardrailIdentifier: options.guardrailId,
                guardrailVersion: options.guardrailVersion ?? 'DRAFT',
              },
            }
          : {}),
      });
      const response = await client.send(command);
      const text = (response.output?.message?.content ?? [])
        .map((block) => block.text ?? '')
        .join('');
      // SDK field names are cacheReadInputTokens / cacheWriteInputTokens;
      // the canonical client's usage shape calls them cacheReadTokens /
      // cacheWriteTokens. Map them here, never understate usage.
      const usage = response.usage;
      return {
        text,
        usage: {
          inputTokens: usage?.inputTokens ?? 0,
          outputTokens: usage?.outputTokens ?? 0,
          cacheReadTokens: usage?.cacheReadInputTokens ?? null,
          cacheWriteTokens: usage?.cacheWriteInputTokens ?? null,
        },
      };
    },
  };
}

/**
 * Build a `CanonicalBedrockClient` wired to the real AWS SDK transport from
 * environment variables, or `null` when Bedrock is not configured at all
 * (AI stays off — the service degrades to its local fallbacks).
 *
 * Fail-closed: a half-configured setup (region set but a profile missing,
 * a non-Sydney region, a non-`au` profile, or the kill switch on) throws
 * here, at construction, rather than silently running AI in a wrong or
 * partial configuration. Set all three of `BEDROCK_REGION`,
 * `BEDROCK_HAIKU_INFERENCE_PROFILE_ID` and
 * `BEDROCK_SONNET_INFERENCE_PROFILE_ID`, or none of them.
 */
export function createCanonicalBedrockClientFromEnv(
  env: Record<string, string | undefined>,
): CanonicalBedrockClient | null {
  const config = bedrockConfigFromEnv(env);
  if (!config) return null;
  validateBedrockConfig(config);
  return new CanonicalBedrockClientClass(
    config,
    createAwsBedrockTransport({ region: config.region, guardrailId: config.guardrailId }),
  );
}
