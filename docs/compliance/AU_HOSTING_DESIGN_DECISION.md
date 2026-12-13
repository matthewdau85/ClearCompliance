> [!WARNING]
> **DRAFT DESIGN DECISION — NOT PROOF OF DEPLOYED AUSTRALIAN HOSTING.**
>
> This document expressly states that it changes no code, configuration or live infrastructure. Its Sydney AWS statements describe an intended/target architecture and must not be presented as evidence that production compute, databases, backups, disaster recovery, logs, support access, AI processing or all subprocessors are currently in Australia. Obtain live AWS configuration and provider evidence before making a residency claim.
>
> Current evidence register: docs/dsp/02-OSF-EVIDENCE-REGISTER.md.
>
> ---
>
> **CONTROL NOTICE — DESIGN INTENT ONLY (30 November 2026).** The Sydney AWS / Bedrock architecture described here is a proposed design decision, not evidence that production infrastructure or AI processing has been migrated or deployed in Australia. Do not make an Australian-hosting or Australian-AI-processing claim until the live configuration, backups, telemetry, support access, contracts and end-to-end data path have been verified. See [docs/ato-dsp-pack/05_SECURITY_PRIVACY_AND_CONNECTORS.md](../ato-dsp-pack/05_SECURITY_PRIVACY_AND_CONNECTORS.md).

# AU Hosting Design Decision — All Data in Australian AWS (Sydney, ap-southeast-2)

> **Status:** DRAFT — design decision record only. No code, config, or live infrastructure is changed by this PR.
> **Implementation:** draft PR (item 4, 30 Nov 2026) lands the canonical Bedrock client and deletes the US path. Not merged; see §4 for what the PR does and does not do.
> **Date decided:** 29 November 2026
> **Decision owner:** Matthew Donovan (sole director, The Elite Vending Bros Pty Ltd / ClearCompliance)
> **Applies to:** ClearCompliance APGMS (TypeScript monorepo: Fastify API, React webapp, Prisma)
> **Related documents:** `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` (DSA-001 v2.0, 25 Feb 2026),
> `docs/assessments/PRIVACY_APP_ASSESSMENT_2026-02-25.md` (APP-ASS-001, APP 8: Partially Compliant),
> `docs/governance/privacy-policy.md` (PP-001 v1.0), `docs/compliance/sub-processor-list.md` (SPL-001 v1.0)
> **Related code (current, main @ a0c0d34):** `apps/api-gateway/src/services/aiService.ts`,
> `.env.example`, `infra/terraform/backend.tf.example`

---

## 1. Decision

**All ClearCompliance data is housed in Australian AWS, Sydney region (`ap-southeast-2`), and AU hosting is the default for every new service, sub-processor, and integration, per the ATO Digital Service Provider Operational Security Framework (DSP OSF), Domain 12 (Privacy).**

Concretely:

1. **Primary storage and compute stay in `ap-southeast-2`.** PostgreSQL (RDS), ECS Fargate application servers, S3 (origin), and Terraform remote state already sit in Sydney, with region locks recorded in DSA-001 §5.1 (S3 no cross-region replication, RDS no cross-region replicas, Fargate ap-southeast-2 only, VPC with no peering to other regions). This decision **confirms and locks in** that posture — it does not move anything that is already there.
2. **AI inference moves to Claude on AWS Bedrock in Sydney — not the first-party Anthropic API in the US.** When AI features are enabled, inference must run through Amazon Bedrock in `ap-southeast-2`, using the **`au` inference profile** for the chosen Claude model, so prompts, org context, and responses are processed inside Australia. The first-party Anthropic API must no longer be the production AI path — the item-4 implementation PR deletes it entirely, with a guard test enforcing the deletion.
3. **No new overseas processor by default.** Any service that would store or process personal information outside Australia requires a documented exception: an APP 8 assessment, a named owner, and (where applicable) ATO DSP OSF notification — before it is engaged. "Planned" US services do not become live by being listed in a doc.
4. **Docs must stop contradicting the code.** The privacy policy currently says "we do not disclose personal information to overseas recipients" while the code sends AI queries to the US (see §2). That contradiction is a known APP 8 gap (APP-ASS-001, P1-Critical) and must be closed as part of implementing this decision — either by completing the Bedrock move (so the statement becomes true for AI inference) or, until then, by disclosing the overseas AI processing honestly.

## 2. Why now — what the repo actually says today (checked 29 Nov 2026, main @ a0c0d34)

| Location | What it says | Implication |
|---|---|---|
| `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` §3.1 | PostgreSQL, ECS Fargate, S3/CloudFront origin all in AWS ap-southeast-2 (Sydney); desktop data local to the user's machine | Primary residency already AU — this decision ratifies it |
| `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` §3.2, §4.1 | **Anthropic Claude API — Anthropic (US), US servers; HIGH PRIORITY.** Sends compliance queries, org context (ABN, period dates, tax amounts), chatbot history; "Potentially" contains personal information (employee names, salary amounts in natural language) | The single material cross-border flow (DSA-001 §8.1). APP 8 compliance: **Partial** |
| `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` §4.1 mitigations | PII stripping [x] done; consent notice [x] done; **Anthropic DPA review [ ] INPUT REQUIRED; data retention/deletion policies [ ] INPUT REQUIRED; Privacy Policy update [ ] INPUT REQUIRED** | The DPA/retention/policy work was never completed — the Bedrock move makes the DPA item moot for AI inference (AWS DPA/Addendum applies instead) but does not erase the need to update the policy |
| `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` §4.3 | SendGrid (planned, US) — Medium risk, "Use AWS SES (Sydney region) instead"; Sentry (planned, US) — Low risk, strip PII | Both still listed as planned/US; SES is the AU-preferred alternative for email |
| `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` §5.1, §6.1–6.2 | Terraform region locks implemented; APP 8 matrix: primary storage Yes; Anthropic Partial; DSP OSF Domain 12 "Cross-border disclosure documented: Partial — Claude API cross-border not yet disclosed in Privacy Policy" | The framework is in place; the AI exception is the hole |
| `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` §7.4 | For government clients: Option A disable AI, **Option B Australian-hosted LLM**, Option C aggressive PII stripping; recommended: A short-term, transitioning to B | **This decision adopts Option B as the product-wide default**, not just for government clients |
| `docs/governance/privacy-policy.md` §5 | "We do not disclose personal information to overseas recipients. All data is processed and stored within Australian jurisdiction (APP 8)." (§6.1: "All personal information is stored in PostgreSQL databases hosted within Australian data centres.") | **False while the Anthropic US API is the AI path.** APP-ASS-001 §APP 8, Gap 2, and P1-Critical action: "Update Privacy Policy to disclose Anthropic cross-border processing" |
| `docs/assessments/PRIVACY_APP_ASSESSMENT_2026-02-25.md` §APP 8 | **Rating: PARTIALLY COMPLIANT.** Gaps: (1) Anthropic DPA review incomplete; (2) Privacy Policy does not disclose AI cross-border processing; (3) consent-notice wording (`aiDataConsentAt`) not verified against APP 8.2(b); (4) Sentry and SendGrid planned but not assessed. Also: Sentry error reports "may contain PII … sent to US-based Sentry servers" (§3, NDB; Risk R7) — request-body scrubbing still outstanding (P3) | APP 8 stays Partial until the Bedrock move lands *and* the policy/consent wording is fixed |
| `docs/compliance/sub-processor-list.md` (SPL-001) §3.2 | **Anthropic — United States**, SOC 2 Type II, DPA status: "Anthropic Terms of Service" only (no executed DPA); "AI features are optional … no data is transmitted to Anthropic" when disabled | No DPA was ever executed with Anthropic — another reason to move the AI path to Bedrock/AWS rather than paper over the US API |
| `apps/api-gateway/src/services/aiService.ts` | **Deleted by the item-4 implementation PR (draft, 30 Nov 2026)** and replaced by `bedrockAiService.ts` + the canonical Bedrock client (`services/ai/bedrockClient.ts`). Previously: `callClaudeAPI()` POSTed to the first-party Anthropic API (US) with the Anthropic API key, model `claude-sonnet-4-5-20250929`. **No reference to Bedrock anywhere in the old file.** | The code was exactly the US path DSA-001 flags. The implementation PR deletes it; a guard test (`noDirectAnthropic.test.ts`) fails CI while it exists. |
| `.env.example` | Updated by the item-4 implementation PR (draft): `# AI (AWS Bedrock, Sydney only)` block with `BEDROCK_REGION`, `BEDROCK_HAIKU_INFERENCE_PROFILE_ID`, `BEDROCK_SONNET_INFERENCE_PROFILE_ID`, `AI_KILL_SWITCH`, optional `BEDROCK_GUARDRAIL_ID`; the Anthropic key is removed from both places it appeared; `AWS_REGION=ap-southeast-2` is uncommented in Production Settings; the `VITE_API_URL` production example is now an AU-hosted placeholder. `AI_ENABLED=false` (master switch, default OFF) is unchanged. | Env template now documents the Bedrock path as the AI path. |
| `infra/terraform/backend.tf.example` | Terraform state S3 bucket + DynamoDB lock table both `region = "ap-southeast-2"` (staging and production backends) | State/locks already Sydney — consistent with this decision |

**Net finding:** the "all data in Sydney" claim is true for primary storage/compute and false for AI inference. The privacy policy asserts the AU-only position the code does not yet implement. This decision closes that gap by changing the AI path, not by rewording the claim.

## 3. What changes (target state)

### 3.1 AI inference: Anthropic first-party API → AWS Bedrock, ap-southeast-2, `au` inference profile

| Aspect | Current (main) | Target under this decision |
|---|---|---|
| AI provider endpoint | First-party Anthropic API (US) | Amazon Bedrock Runtime, `ap-southeast-2` endpoint only |
| Model routing | Direct model ID `claude-sonnet-4-5-20250929` | Bedrock **`au` inference profile** for the chosen Claude model (profile ID to be confirmed against the Bedrock ap-southeast-2 model catalogue at implementation time — do not hard-code a profile ID from memory; verify availability of the intended Claude model under the `au` profile in Sydney first) |
| Credentials | Anthropic API key (first-party API key) | AWS credentials / IAM role for Bedrock in ap-southeast-2. No Anthropic API key exists anywhere in production config — the item-4 decision deletes the US path entirely, so the deprecated-fallback option in §4 is NOT taken up. |
| Data residency for AI | Prompts + org context processed in the US | Prompts + org context processed in AWS Sydney; no inference traffic leaves Australia |
| PII controls | PII stripping before send (claimed implemented, DSA-001 §5.2 — **this claim was incorrect: no stripping code existed on main**; see the item-4 implementation PR) | **Corrected in the implementation PR.** What exists now: the canonical Bedrock client refuses checksum-valid TFNs before any network call, and the service sends only minimised payloads by design (aggregates + free text the user/bank feed supplies — see AI-TR-001 §3.1). TFNs must never be sent to any model (TFN zero-retention, in-memory only). Per-client consent + metering remain follow-up work. |
| AI master switch | `AI_ENABLED=false` default OFF; routes disabled server-side when off | **Unchanged.** Bedrock does not switch AI on. `AI_ENABLED` stays OFF until the TPB / tax-agent-service perimeter work clears, and `SIMULATION_MODE=true` stays ON until the regulatory track clears |

**Why Bedrock + `au` profile, not just "Bedrock":** a plain Bedrock model invocation can still route across regions unless pinned. The `au` inference profile is the mechanism that keeps inference inside Australia. The implementation must assert this (region-pinned client + `au` profile ID) and must fail closed if the profile/model is unavailable in `ap-southeast-2` — degrade to the rule-based fallback, never silently fall back to the US Anthropic API.

### 3.2 Configuration and docs that must follow the code change

- `.env.example`: **done in the item-4 implementation PR (draft).** The `# AI (Anthropic)` block is replaced by a Bedrock block — `BEDROCK_REGION=ap-southeast-2`, `BEDROCK_HAIKU_INFERENCE_PROFILE_ID`, `BEDROCK_SONNET_INFERENCE_PROFILE_ID`, `AI_KILL_SWITCH`, optional `BEDROCK_GUARDRAIL_ID`; the Anthropic key is removed (not deprecated — deleted, per the US-path decision). `AWS_REGION=ap-southeast-2` is uncommented in Production Settings. The `VITE_API_URL` production example is now an AU-hosted placeholder; the Railway example is removed.
- `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` (DSA-001): **re-issue still open — not in the item-4 PR.** Needs a new version recording Bedrock Sydney as the AI path, the Anthropic US API as retired, and the APP 8 matrix updated (AI inference: AU, compliant subject to policy update). Until it lands, DSA-001 still describes the retired US path.
- `docs/compliance/sub-processor-list.md` (SPL-001): **done in the item-4 implementation PR (draft)** — the Anthropic (US) entry is replaced by Amazon Bedrock (ap-southeast-2, Sydney, `au` profile) as the AI sub-processor; the removal is recorded in the change log. Give customers the 30 days' notice SPL-001 requires for sub-processor changes — **still required before the change takes effect; not done by the PR.**
- `docs/governance/privacy-policy.md` (PP-001): after the Bedrock move lands, §5's "no overseas recipients" statement becomes true for AI inference and can stand; until it lands, the policy must disclose the US AI processing (APP-ASS-001 P1). Do not edit PP-001 to claim the Bedrock position before the code ships.
- `docs/assessments/PRIVACY_APP_ASSESSMENT_2026-02-25.md` (APP-ASS-001): APP 8 re-assessment after implementation; the Anthropic-DPA gap closes only when the US path is gone (AWS DPA/Addendum then covers Bedrock — verify it covers the Bedrock service in ap-southeast-2).

## 4. Implementation plan (design + plan only — no code changed in this PR)

This PR deliberately contains **no code changes**. The switch is a provider migration with auth, SDK, model-availability, and cost differences that must not be done blind. The implementation PR should:

1. **Verify Bedrock availability first.** **Partially done in the item-4 PR (docs only, not the live catalogue — no AWS access in this session).** AWS Bedrock documentation confirms these `au` profiles route Sydney↔Melbourne: Haiku 4.5 (`au.anthropic.claude-haiku-4-5-20251001-v1:0`) and Sonnet 4.6 (`au.anthropic.claude-sonnet-4-6`); Sonnet 4.5 (`au.anthropic.claude-sonnet-4-5-20250929-v1:0`) is Legacy with end-of-life 8 Apr 2027. The canonical client's unit tests use unverified 'Claude 5.5' placeholder IDs as routing-test strings only — do not configure them. **Still open: verify the configured IDs against the live Bedrock ap-southeast-2 catalogue (GetInferenceProfile / console) in the AWS account before go-live, and confirm model access is enabled.** If the intended model is not available under the `au` profile in Sydney, stop and re-decide (different Claude model under `au`, or keep AI disabled) — do not route to another region.
2. **Add the Bedrock client.** **Done in the item-4 PR (draft).** `@aws-sdk/client-bedrock-runtime` `^3.1180.0` (latest published 30 Nov 2026; the pricing tree's `^3.900.0` was never published, and the claims tree's `^3.1179.0` exists but is one behind latest). The canonical client (`services/ai/bedrockClient.ts`) is region-pinned to `ap-southeast-2` and invokes only `au` profiles via Converse; `bedrockAiService.ts` replaces `aiService.ts` keeping the same public interface, the same graceful degradation, and the same `AI_ENABLED` gating. Anomaly detection and BAS forecasting are untouched (carried over verbatim). **Not done: `pnpm install` to update `pnpm-lock.yaml` — no full checkout was available in this session; run it on a full checkout before merge.**
3. **Remove / flag the Anthropic path.** **Done in the item-4 PR (draft) — deletion, not a flag.** The US path is deleted entirely per the 30 Nov 2026 decision: `aiService.ts` is removed, the key is removed from `.env.example` and the bootstrap script, and a guard test (`noDirectAnthropic.test.ts`) fails CI while the old file or any live reference to the endpoint/key remains. There is no `AI_LEGACY_ANTHROPIC_US_ENABLED` flag and no US fallback.
4. **Config and Terraform.** **Partially done in the item-4 PR (draft):** `AWS_REGION=ap-southeast-2` is uncommented and the Bedrock env vars are added. **Still open: Terraform/IAM** — grant `bedrock:InvokeModel` / `bedrock:Converse` only for the `au` profile in ap-southeast-2 (least privilege), plus Bedrock model access in the AWS account; create a Bedrock Guardrail and pass its id via `BEDROCK_GUARDRAIL_ID`. No AWS resources were created by this PR.
5. **Tests.** **Done in the item-4 PR (draft) — run locally, see the PR body for results.** (a) `noDirectAnthropic.test.ts` guard test; (b–c) `bedrockClient.test.ts` (16 tests); (d) `bedrockAiService.test.ts` no-client fallbacks; (e) TFN refusal is tested (checksum-valid TFN refused before any model call; ordinary 9-digit numbers not blocked). **Not done: full-repo `pnpm typecheck` / `prisma generate` / full-repo vitest and CI — no full checkout was available; CI must run before any merge.**
6. **Docs + notice.** **Partially done in the item-4 PR (draft):** SPL-001 updated, AI-TR-001 updated (v1.1, incl. a draft APP 1.8 ADM disclosure for lawyer review before 10 Dec 2026), this doc updated, consent notice in routes + webapp updated to AU-only. **Still open:** DSA-001 re-issue, PP-001 update, the SPL-001 30-day customer notice, and the APP 8 re-assessment (APP-ASS-001).
7. **Verify in deployment, don't assume.** **Still open (nothing deployed by this PR).** After deploy, confirm from logs/telemetry that inference calls go to Bedrock ap-southeast-2 only, and that no Anthropic API key is configured in production. Record the verification evidence in DSA-001.

## 5. What remains overseas and still needs APP 8 assessment

This decision fixes **AI inference only**. The following are **not** fixed by it and each still needs its own APP 8 assessment (or a decision to use an AU alternative / disable):

| Overseas exposure | Status found 29 Nov 2026 | APP 8 work still needed |
|---|---|---|
| **QuickBooks (Intuit, US)** — QuickBooks Online data stored in US; journal entries pushed back | DSA-001 §3.3/§4.2: "Low risk — user-consented integration"; SPL-001 lists it AU/US, DPA "To be executed" | Assessment exists but is thin ("user already consents to Intuit's terms"); confirm the push-back disclosure is covered, and execute/verify the DPA. Customer's pre-existing Intuit relationship does not automatically discharge ClearCompliance's APP 8 duty for data *it* discloses |
| **Stripe (payments, US)** | **Not found in DSA-001, APP-ASS-001, or SPL-001 as checked 29 Nov 2026** — no residency/DPA entry for Stripe in those files, although Stripe is the repo's payments provider. Its absence from the assessments is itself a gap | Add Stripe to DSA-001 and SPL-001 with data residency, data types sent, and DPA status; complete an APP 8 assessment for any personal information sent to Stripe (cardholder/payer details). Do not assume Stripe's AU presence means data stays in AU — verify |
| **Sentry (error tracking, US)** | DSA-001 §4.3: planned, US. But APP-ASS-001 treats Sentry as live in code: `beforeSend` scrubs `authorization`/`cookie`, yet **request-body data (which may contain PII) may still be captured in error reports sent to US-based Sentry servers** (Risk R7, P3: add request-body scrubbing) | Decide: AU-region Sentry, self-hosted/AU alternative, or keep US Sentry with verified request-body scrubbing + APP 8 assessment. Until decided, the P3 scrubbing fix is still outstanding |
| **SendGrid (email, Twilio US) — planned** | DSA-001 §4.3: planned, Medium risk; recommended alternative is **AWS SES (Sydney region)** | Do not implement SendGrid US. Use SES ap-southeast-2 (or another AU-region email provider) and assess it; if SendGrid is ever used, it needs its own APP 8 assessment first |
| **GitHub (Microsoft, US) / npm registry (US CDN)** | DSA-001 §3.2: source code / package downloads only, **no personal/customer data** | No APP 8 action (no personal information) — record as such and keep customer data out of the repo (already the rule); revisit if any workflow ever sends customer data |
| **CloudFront CDN — global edge locations** | DSA-001 §3.2: static webapp files only, **no personal data** in static assets | No APP 8 action on current facts — but verify no personal data (e.g. pre-rendered content, error pages) is ever served via edge locations, and that the S3 origin stays ap-southeast-2 |
| **Xero (NZ/AU)** | DSA-001 §3.3: AU — Xero stores AU customer data in AU | AU; no overseas disclosure on current facts. Note NZ is a separate jurisdiction — confirm the "AU" claim for the data actually exchanged, and keep the DPA current |
| **Anthropic first-party API (US)** | Retired by this decision for production — see §3.1 | Ceases to be an exposure when the item-4 implementation PR merges and deploys (code deleted, key removed from config). Until then it remains the live APP 8 gap. |

## 6. What this decision does NOT fix

- **No DSP registration.** ClearCompliance has no DSP registration (ATO DSP ticket DSPPT-53522 is a ticket, not registration). This decision supports a future DSP OSF assessment (Domain 12) but does not grant, imply, or accelerate DSP status, EVTE/PVT, or whitelisting.
- **Legal opinions outstanding.** AFSL, AML/CTF, Banking Act, and TASA/TPB opinions are still outstanding. Nothing in this decision resolves them, and the `SIMULATION_MODE=true` fence and `AI_ENABLED=false` default stay in place until the regulatory track clears.
- **APP 8 is not "done".** APP 8 stays Partially Compliant until the Bedrock implementation lands, the privacy policy and consent wording are corrected/verified (APP 8.2(b)), and each remaining overseas processor in §5 is assessed. The Anthropic DPA review item becomes moot only for AI inference once the US path is deleted — it is not "completed" by writing this doc.
- **No IRAP / government suitability.** DSA-001 §7: no IRAP assessment; PROTECTED / OFFICIAL:Sensitive data remain not suitable. This decision does not change that.
- **No live-infrastructure change.** No AWS resource, Terraform state, secret, or deployment is changed by this PR. The Bedrock move, env changes, and doc updates in §3.2/§4 are follow-up work.
- **Privacy Policy placeholder contact.** PP-001 still references `privacy@clearcompliance.example.com` (APP-ASS-001 APP 1 gap) — untouched by this decision.
- **TFN handling.** Unchanged: TFNs in-memory only, never persisted, never sent to any model (including Bedrock).

## 7. Acceptance criteria (for the follow-up implementation PR)

- [x] No reference to the first-party Anthropic endpoint or key remains in production AI code/config. *(Draft PR; enforced by the `noDirectAnthropic` guard test. DSA-001 re-issue still open — see §3.2.)*
- [ ] Bedrock client is region-pinned to `ap-southeast-2` and invokes only the `au` inference profile; verified against the live Bedrock catalogue. *(Pinned + `au`-only in code and tested; live-catalogue verification still open — no AWS access in this session.)*
- [x] AI degrades to rule-based fallback when Bedrock is unavailable/unconfigured; never falls back to the US API. *(Draft PR; tested locally.)*
- [ ] DSA-001, SPL-001 (with 30-day notice), and PP-001 updated; APP 8 re-assessed. *(SPL-001 done in the draft PR; DSA-001, PP-001, 30-day notice and re-assessment still open.)*
- [ ] Deployment verified from logs: inference traffic to Bedrock ap-southeast-2 only. *(Nothing deployed by this PR.)*
- [ ] §5 items each have an owner and a date (assess, replace with AU alternative, or disable).

---

*Draft design-decision record, 29 November 2026. Prepared as a draft PR only — for review, not for merge as an assertion that any code or infrastructure has changed.*
