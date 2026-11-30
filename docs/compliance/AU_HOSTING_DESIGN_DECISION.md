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
2. **AI inference moves to Claude on AWS Bedrock in Sydney — not the first-party Anthropic API in the US.** When AI features are enabled, inference must run through Amazon Bedrock in `ap-southeast-2`, using the **`au` inference profile** for the chosen Claude model, so prompts, org context, and responses are processed inside Australia. The first-party Anthropic API (`https://api.anthropic.com/v1/messages`) must no longer be the production AI path.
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
| `apps/api-gateway/src/services/aiService.ts` | Line 19: `const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages'`; `callClaudeAPI()` (~line 750) POSTs to it with `x-api-key: ANTHROPIC_API_KEY`, model `claude-sonnet-4-5-20250929`; `ANTHROPIC_API_KEY` read at lines 333, 437, 536. **No reference to Bedrock anywhere in this file.** | The code today is exactly the US path DSA-001 flags. Nothing in this PR changes this file — see §4 for the plan |
| `.env.example` | `# AI (Anthropic)` / `ANTHROPIC_API_KEY=…` (twice, incl. Production Settings); `AI_ENABLED=false` (master switch, default OFF for the trial); `AWS_REGION=ap-southeast-2` (commented out in Production Settings); `SENTRY_DSN=https://key@sentry.io/project` (commented, US default); `VITE_API_URL` production example is `https://your-api.railway.app` | Env template still documents the Anthropic path as the AI path; the Sydney region is commented out; the Railway example URL is a non-AU hosting placeholder that must not be copied into production config |
| `infra/terraform/backend.tf.example` | Terraform state S3 bucket + DynamoDB lock table both `region = "ap-southeast-2"` (staging and production backends) | State/locks already Sydney — consistent with this decision |

**Net finding:** the "all data in Sydney" claim is true for primary storage/compute and false for AI inference. The privacy policy asserts the AU-only position the code does not yet implement. This decision closes that gap by changing the AI path, not by rewording the claim.

## 3. What changes (target state)

### 3.1 AI inference: Anthropic first-party API → AWS Bedrock, ap-southeast-2, `au` inference profile

| Aspect | Current (main) | Target under this decision |
|---|---|---|
| AI provider endpoint | First-party Anthropic API, `https://api.anthropic.com/v1/messages` (US) | Amazon Bedrock Runtime, `ap-southeast-2` endpoint only |
| Model routing | Direct model ID `claude-sonnet-4-5-20250929` | Bedrock **`au` inference profile** for the chosen Claude model (profile ID to be confirmed against the Bedrock ap-southeast-2 model catalogue at implementation time — do not hard-code a profile ID from memory; verify availability of the intended Claude model under the `au` profile in Sydney first) |
| Credentials | `ANTHROPIC_API_KEY` (first-party API key) | AWS credentials / IAM role for Bedrock in ap-southeast-2 (no Anthropic API key in production); `ANTHROPIC_API_KEY` retained only as a deprecated, fail-closed fallback if at all — see §4 |
| Data residency for AI | Prompts + org context processed in the US | Prompts + org context processed in AWS Sydney; no inference traffic leaves Australia |
| PII controls | PII stripping before send (already implemented, DSA-001 §5.2) | **Keep.** Bedrock does not remove the need for minimisation — stripping stays, and TFNs must never be sent to any model (TFN zero-retention, in-memory only) |
| AI master switch | `AI_ENABLED=false` default OFF; routes disabled server-side when off | **Unchanged.** Bedrock does not switch AI on. `AI_ENABLED` stays OFF until the TPB / tax-agent-service perimeter work clears, and `SIMULATION_MODE=true` stays ON until the regulatory track clears |

**Why Bedrock + `au` profile, not just "Bedrock":** a plain Bedrock model invocation can still route across regions unless pinned. The `au` inference profile is the mechanism that keeps inference inside Australia. The implementation must assert this (region-pinned client + `au` profile ID) and must fail closed if the profile/model is unavailable in `ap-southeast-2` — degrade to the rule-based fallback, never silently fall back to the US Anthropic API.

### 3.2 Configuration and docs that must follow the code change

- `.env.example`: replace the `# AI (Anthropic)` block with a Bedrock block — `AWS_REGION=ap-southeast-2` (uncommented, required in production), `BEDROCK_MODEL_INFERENCE_PROFILE_ID` (or equivalent, name to be settled at implementation), `BEDROCK_REGION=ap-southeast-2`; mark `ANTHROPIC_API_KEY` as **deprecated — do not configure in production** (remove in a follow-up once the US path is deleted). Fix the `VITE_API_URL` production example to an AU-hosted endpoint; remove the Railway example.
- `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` (DSA-001): new version recording Bedrock Sydney as the AI path, Anthropic US API as retired, and the APP 8 matrix updated (AI inference: AU, compliant subject to policy update).
- `docs/compliance/sub-processor-list.md` (SPL-001): replace the Anthropic (US) entry with Amazon Bedrock (ap-southeast-2, Sydney) as the AI sub-processor; retain Anthropic only as a historical note until the US path is deleted, then remove it. Give customers the 30 days' notice SPL-001 requires for sub-processor changes.
- `docs/governance/privacy-policy.md` (PP-001): after the Bedrock move lands, §5's "no overseas recipients" statement becomes true for AI inference and can stand; until it lands, the policy must disclose the US AI processing (APP-ASS-001 P1). Do not edit PP-001 to claim the Bedrock position before the code ships.
- `docs/assessments/PRIVACY_APP_ASSESSMENT_2026-02-25.md` (APP-ASS-001): APP 8 re-assessment after implementation; the Anthropic-DPA gap closes only when the US path is gone (AWS DPA/Addendum then covers Bedrock — verify it covers the Bedrock service in ap-southeast-2).

## 4. Implementation plan (design + plan only — no code changed in this PR)

This PR deliberately contains **no code changes**. The switch is a provider migration with auth, SDK, model-availability, and cost differences that must not be done blind. The implementation PR should:

1. **Verify Bedrock availability first.** Confirm in AWS (ap-southeast-2) that the intended Claude model is available via an `au` inference profile; record the exact profile ID and model ARN pattern. If the intended model is not available under the `au` profile in Sydney, stop and re-decide (different Claude model under `au`, or keep AI disabled) — do not route to another region.
2. **Add the Bedrock client.** Add `@aws-sdk/client-bedrock-runtime` (or the repo's agreed AWS SDK), pinned to `region: 'ap-southeast-2'` from config (fail-closed if unset). Replace `callClaudeAPI()` in `apps/api-gateway/src/services/aiService.ts` with a `callBedrockClaude()` that invokes the `au` inference profile via `Converse`/`InvokeModel`, preserving the existing function signatures, PII-stripped inputs, graceful degradation, and `AI_ENABLED` gating. Keep anomaly detection (statistical, no external API) and BAS forecasting untouched.
3. **Remove / flag the Anthropic path.** Delete `ANTHROPIC_API_URL` and the `x-api-key` fetch path, or — if a staged rollout is genuinely needed — gate it behind an explicit, default-off `AI_LEGACY_ANTHROPIC_US_ENABLED` flag that logs a warning and requires a recorded APP 8 exception. Default must be: no US fallback. Remove `ANTHROPIC_API_KEY` from `.env.example` production guidance.
4. **Config and Terraform.** Uncomment/require `AWS_REGION=ap-southeast-2`; add the Bedrock env vars; ensure Terraform/IAM grants `bedrock:InvokeModel` / `Converse` only for the `au` profile in ap-southeast-2 (least privilege, region-scoped if the policy language supports it); no Bedrock access in any other region.
5. **Tests.** Add a test asserting: (a) the AI service never calls `api.anthropic.com` (no such URL string remains in the service); (b) the Bedrock client is constructed with `ap-southeast-2`; (c) the inference profile ID starts with `au.`; (d) with no Bedrock config, AI degrades to the rule-based fallback; (e) TFNs / individual employee records are still stripped before any model call.
6. **Docs + notice.** Update DSA-001, SPL-001, and PP-001 as in §3.2; give the SPL-001 30-day sub-processor notice; re-run the APP 8 assessment (APP-ASS-001) and record the new rating.
7. **Verify in deployment, don't assume.** After deploy, confirm from logs/telemetry that inference calls go to Bedrock ap-southeast-2 only, and that no `ANTHROPIC_API_KEY` is configured in production. Record the verification evidence in DSA-001.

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
| **Anthropic first-party API (US)** | Retired by this decision for production — see §3.1 | Ceases to be an exposure only when the code in §4 ships and `ANTHROPIC_API_KEY` is removed from production. Until then it remains the live APP 8 gap |

## 6. What this decision does NOT fix

- **No DSP registration.** ClearCompliance has no DSP registration (ATO DSP ticket DSPPT-53522 is a ticket, not registration). This decision supports a future DSP OSF assessment (Domain 12) but does not grant, imply, or accelerate DSP status, EVTE/PVT, or whitelisting.
- **Legal opinions outstanding.** AFSL, AML/CTF, Banking Act, and TASA/TPB opinions are still outstanding. Nothing in this decision resolves them, and the `SIMULATION_MODE=true` fence and `AI_ENABLED=false` default stay in place until the regulatory track clears.
- **APP 8 is not "done".** APP 8 stays Partially Compliant until the Bedrock implementation lands, the privacy policy and consent wording are corrected/verified (APP 8.2(b)), and each remaining overseas processor in §5 is assessed. The Anthropic DPA review item becomes moot only for AI inference once the US path is deleted — it is not "completed" by writing this doc.
- **No IRAP / government suitability.** DSA-001 §7: no IRAP assessment; PROTECTED / OFFICIAL:Sensitive data remain not suitable. This decision does not change that.
- **No live-infrastructure change.** No AWS resource, Terraform state, secret, or deployment is changed by this PR. The Bedrock move, env changes, and doc updates in §3.2/§4 are follow-up work.
- **Privacy Policy placeholder contact.** PP-001 still references `privacy@clearcompliance.example.com` (APP-ASS-001 APP 1 gap) — untouched by this decision.
- **TFN handling.** Unchanged: TFNs in-memory only, never persisted, never sent to any model (including Bedrock).

## 7. Acceptance criteria (for the follow-up implementation PR)

- [ ] No reference to `api.anthropic.com` or `ANTHROPIC_API_KEY` remains in production AI code/config.
- [ ] Bedrock client is region-pinned to `ap-southeast-2` and invokes only the `au` inference profile; verified against the live Bedrock catalogue.
- [ ] AI degrades to rule-based fallback when Bedrock is unavailable/unconfigured; never falls back to the US API.
- [ ] DSA-001, SPL-001 (with 30-day notice), and PP-001 updated; APP 8 re-assessed.
- [ ] Deployment verified from logs: inference traffic to Bedrock ap-southeast-2 only.
- [ ] §5 items each have an owner and a date (assess, replace with AU alternative, or disable).

---

*Draft design-decision record, 29 November 2026. Prepared as a draft PR only — for review, not for merge as an assertion that any code or infrastructure has changed.*
