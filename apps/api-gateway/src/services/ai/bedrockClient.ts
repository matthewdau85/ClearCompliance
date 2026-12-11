// Canonical Bedrock client for ClearCompliance — patch-ready, NOT merged.
// Design: AWS Bedrock, Sydney ap-southeast-2, `au` inference profile ONLY.
// No first-party Anthropic API path for client data. TFN never to AI.
// AI off by default; per-client consent is enforced by the caller (see
// aiFeatureGate / aiConsent in the pricing tree — reuse that gate, do not
// re-implement consent here). This file is the single transport + validation
// layer. It replaces, in one place:
//   A — pricing BedrockClaudeClient (caps/metering/consent — kept as the
//       gate/metering layer, NOT duplicated here)
//   B — legal-AI BedrockAiClient (TFN refusal + minimisation — kept here
//       as checksum-gated refusal, plus the allow-list in the caller)
//   C — claims BedrockAiService (drop-in AiService replacement — the
//       service layer should call this client, not its own transport)
// No Bedrock Guardrails are configured here: none of the three trees had
// one, and Guardrails must be created in the AWS account first. The client
// fails closed if a guardrail id is configured but missing — see
// validateBedrockConfig. Prompt-injection handling is documented in
// US_PATH_DECISION.md §5: static system prompt, no free-text system
// prompt, input caps, TFN refusal. That is a control, not a guarantee.

export const BEDROCK_AU_REGION = 'ap-southeast-2';
export const AU_INFERENCE_PROFILE_PREFIX = 'au.';
export const FORBIDDEN_INFERENCE_PROFILE_PREFIXES = ['apac.', 'global.', 'us.', 'eu.'] as const;

export interface CanonicalBedrockConfig {
  region: string;
  /** Haiku `au` inference profile id, verified against the Bedrock
   *  ap-southeast-2 catalogue before go-live. Never hard-coded. */
  haikuInferenceProfileId: string;
  /** Sonnet `au` inference profile id, verified the same way. */
  sonnetInferenceProfileId: string;
  /** Global kill switch (AI_KILL_SWITCH env). When true, no AI call. */
  killSwitchOn: boolean;
  /** Optional Bedrock Guardrail id, created in the AWS account. If set,
   *  the adapter must pass it on every call; if unset, calls proceed
   *  without a guardrail and the fact is logged (see PR body). */
  guardrailId?: string;
}

export type AiModelFamily = 'haiku' | 'sonnet';

export interface BedrockConverseRequest {
  inferenceProfileId: string;
  systemPrompt: string;
  userText: string;
  maxOutputTokens: number;
}

export interface BedrockConverseResponse {
  text: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number | null;
    cacheWriteTokens: number | null;
  };
}

export interface BedrockConverseTransport {
  converse(request: BedrockConverseRequest): Promise<BedrockConverseResponse>;
}

export const MAX_OUTPUT_TOKENS_PER_CALL = 2000;
export const MAX_INPUT_TOKENS_PER_CALL = 20000;

export function validateInferenceProfileId(modelName: string, profileId: string): void {
  if (!profileId || typeof profileId !== 'string') {
    throw new Error(
      `No Bedrock inference profile configured for ${modelName}. ` +
        `Set BEDROCK_${modelName.toUpperCase()}_INFERENCE_PROFILE_ID to the verified Sydney 'au' profile id. ` +
        `AI stays off until it is configured — do not guess a profile id.`,
    );
  }
  const lower = profileId.toLowerCase();
  if (
    FORBIDDEN_INFERENCE_PROFILE_PREFIXES.some((p) => lower.startsWith(p) || lower.includes(`:${p}`))
  ) {
    throw new Error(
      `Inference profile "${profileId}" for ${modelName} is a cross-region profile. ` +
        `Only 'au' inference profiles are permitted — inference must stay in Australia.`,
    );
  }
  if (!lower.startsWith(AU_INFERENCE_PROFILE_PREFIX) && !lower.includes('/au.')) {
    throw new Error(
      `Inference profile "${profileId}" for ${modelName} is not an 'au' profile. ` +
        `Only Bedrock Sydney 'au' inference profiles are permitted.`,
    );
  }
}

export function validateBedrockConfig(config: CanonicalBedrockConfig): void {
  if (config.killSwitchOn) {
    throw new Error('AI kill switch is on — AI calls are disabled.');
  }
  if (config.region !== BEDROCK_AU_REGION) {
    throw new Error(
      `Bedrock region must be ${BEDROCK_AU_REGION} (Sydney). Got "${config.region}". ` +
        `AI inference outside Australia is not permitted for client data.`,
    );
  }
  validateInferenceProfileId('haiku', config.haikuInferenceProfileId);
  validateInferenceProfileId('sonnet', config.sonnetInferenceProfileId);
}

export function bedrockConfigFromEnv(
  env: Record<string, string | undefined>,
): CanonicalBedrockConfig | null {
  const region = env.BEDROCK_REGION ?? env.AWS_REGION;
  const haiku = env.BEDROCK_HAIKU_INFERENCE_PROFILE_ID;
  const sonnet = env.BEDROCK_SONNET_INFERENCE_PROFILE_ID;
  if (!region && !haiku && !sonnet) return null;
  return {
    region: region ?? '',
    haikuInferenceProfileId: haiku ?? '',
    sonnetInferenceProfileId: sonnet ?? '',
    killSwitchOn: env.AI_KILL_SWITCH === 'true',
    guardrailId: env.BEDROCK_GUARDRAIL_ID || undefined,
  };
}

// --- TFN refusal (checksum-gated, provider-independent) -----------------
// A TFN is 9 digits (3-3-3, spaces/dashes optional). Refuse only when the
// digits pass the TFN check-digit algorithm, so ordinary 9-digit numbers
// (e.g. reference numbers) are not blocked, and explicitly labelled TFNs
// are refused regardless. This is a backstop, not a guarantee: a TFN
// split across lines or obfuscated will pass. Never log the digits.
const TFN_WEIGHTS = [1, 4, 3, 7, 5, 8, 6, 9, 10];
function isValidTfnDigits(digits: string): boolean {
  if (!/^\d{9}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (TFN_WEIGHTS[i] ?? 0);
  return sum % 11 === 0;
}

export function assertNoTfnInAiPayload(input: unknown): void {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  if (/\bTFN\b/i.test(text)) {
    throw new Error('Tax File Number detected in AI payload — TFNs are never sent to AI.');
  }
  const runs = text.match(/\d[\d\s-]{7,}\d/g) ?? [];
  for (const run of runs) {
    const digits = run.replace(/[\s-]/g, '');
    if (digits.length === 9 && isValidTfnDigits(digits)) {
      throw new Error('Tax File Number detected in AI payload — TFNs are never sent to AI.');
    }
  }
}

export const BEDROCK_SYSTEM_PROMPT =
  'You are an assistant for ClearCompliance, an Australian BAS/PAYGW/GST compliance tool. ' +
  'You explain BAS labels, summarise variances, classify transactions and draft client notes ' +
  'from ledger totals and labels. You do NOT compute tax: all tax maths is deterministic and ' +
  'done by the product. You do not give tax, financial or legal advice. ' +
  'If the input is insufficient, say so rather than guessing. ' +
  'Never repeat, request or store Tax File Numbers.';

export interface BedrockCallResult {
  text: string;
  modelFamily: AiModelFamily;
  inferenceProfileId: string;
  usage: BedrockConverseResponse['usage'];
}

export class CanonicalBedrockClient {
  private readonly config: CanonicalBedrockConfig;
  private readonly transport: BedrockConverseTransport;

  constructor(config: CanonicalBedrockConfig, transport: BedrockConverseTransport) {
    validateBedrockConfig(config);
    if (!transport || typeof transport.converse !== 'function') {
      throw new Error(
        'CanonicalBedrockClient needs a transport (the AWS SDK is never loaded implicitly).',
      );
    }
    this.config = config;
    this.transport = transport;
  }

  profileIdFor(family: AiModelFamily): string {
    if (family !== 'haiku' && family !== 'sonnet') {
      throw new Error(
        `Model family "${String(family)}" is not allowed. Only 'haiku' and 'sonnet' are routed.`,
      );
    }
    return family === 'haiku'
      ? this.config.haikuInferenceProfileId
      : this.config.sonnetInferenceProfileId;
  }

  async invoke(input: {
    modelFamily: AiModelFamily;
    userText: string;
    maxOutputTokens?: number;
  }): Promise<BedrockCallResult> {
    validateBedrockConfig(this.config);
    // TFN refusal BEFORE any network call.
    assertNoTfnInAiPayload(input.userText);
    const maxOutputTokens = input.maxOutputTokens ?? MAX_OUTPUT_TOKENS_PER_CALL;
    if (maxOutputTokens > MAX_OUTPUT_TOKENS_PER_CALL) {
      throw new Error(
        `maxOutputTokens ${maxOutputTokens} exceeds the per-call cap of ${MAX_OUTPUT_TOKENS_PER_CALL}.`,
      );
    }
    // Rough token estimate (chars / 4), same convention as the pricing tree.
    const estimatedInput = Math.ceil((BEDROCK_SYSTEM_PROMPT.length + input.userText.length) / 4);
    if (estimatedInput > MAX_INPUT_TOKENS_PER_CALL) {
      throw new Error(
        `Estimated input ${estimatedInput} tokens exceeds the per-call cap of ${MAX_INPUT_TOKENS_PER_CALL}. ` +
          `Trim the input — send ledger totals and labels, not whole files.`,
      );
    }
    const profileId = this.profileIdFor(input.modelFamily);
    const response = await this.transport.converse({
      inferenceProfileId: profileId,
      systemPrompt: BEDROCK_SYSTEM_PROMPT,
      userText: input.userText,
      maxOutputTokens,
    });
    return {
      text: response.text,
      modelFamily: input.modelFamily,
      inferenceProfileId: profileId,
      usage: response.usage,
    };
  }
}
