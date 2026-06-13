# ClearCompliance APGMS — Trial Readiness Audit

**Date:** 2026-06-13
**Scope:** Whole-codebase review from trial/production, security, privacy (Australian Privacy Act/APPs),
ATO Digital Service Provider (DSP) Operational Framework, and regulator perspectives.
**Method:** (1) code-verified controls against actual source; (2) reconciled against the repo's own
prior assessment docs (Feb–Mar 2026). Where code and docs disagree, **code wins** — it's current.

> **Disclaimer:** This is an engineering/compliance readiness review, not legal, tax, or financial
> advice. TASA/TPB, AFSL, AML-CTF and privacy positions require a qualified Australian practitioner.

---

## 0. Bottom line

| Question | Verdict |
|---|---|
| Ready for a **private trial** (demo/synthetic data, you + a few testers)? | **Yes** — strong engineering, fail-closed defaults. Do this now. |
| Ready for a **public/production launch with real client tax data**? | **No.** Hard regulatory blockers (no ATO DSP registration, TASA/TPB RED, SBR/PayTo are framework-only) plus 3 code fixes. |
| Is the codebase itself high quality? | **Yes — genuinely.** Auth, encryption, audit immutability, MFA, tenant middleware, and security test coverage are well above typical solo-founder standard. |

The gap to a real launch is **regulatory and external** (registrations, legal opinions, audits), not
"the code doesn't work." For a trial, you're essentially there once 3 code items below are closed.

---

## 1. Trial / production readiness

### Strengths (code-verified)
- **Fail-closed by design.** In production the API hard-exits if `JWT_SECRET`, `EVIDENCE_SIGNING_KEY`,
  or a valid `CONNECTOR_SECRET_KEY` is missing, and explicitly rejects the committed dev-default key
  (`apps/api-gateway/src/server.ts:70-114`). `SIMULATION_MODE` defaults **true** (`config/schema.ts:163`),
  so real payments / PayTo / live ATO lodgment are blocked at the service layer until deliberately enabled.
  `AI_ENABLED` defaults off. This is exactly the right posture for a trial.
- **Full deploy + IaC exists** (Terraform 5 modules + staging/prod, `scripts/deploy-aws.sh`, 7 CI workflows,
  docker-compose). 39 Prisma migrations, 156 test files.

### Trial blockers (must fix before even a private trial) — all small
1. **Postgres RLS is currently inert (B1, CONCERN).** The `ENABLE ROW LEVEL SECURITY` migration exists,
   but **no code ever sets `app.current_org`** (zero hits for `set_config`/`SET LOCAL`/`current_setting`
   in app code). The policy fails *open*: when the session var is empty the predicate becomes
   `organisationId = organisationId` → always true. So DB-level isolation does nothing today; isolation
   rests **entirely** on the Prisma middleware. That middleware is solid, but the "defense-in-depth"
   claim is false until you either (a) set `app.current_org` per transaction, or (b) stop claiming DB-level RLS.
   *Ref: `infra/prisma/migrations/20260205100000_add_row_level_security/migration.sql`.*
2. **No PII/TFN redaction in logs (H1, HIGH).** Fastify logger has **no pino `redact`** paths and request
   logging is on (`server.ts:172`). If any handler logs a body containing a TFN/password/token it lands
   in logs in plaintext. Add `redact` for `tfn`, `password`, `authorization`, `token`, `*.tfn`.
3. **Plaintext `tfn` column still live (H2, HIGH).** `model Employee` still has `tfn String? // deprecated`
   beside `tfnEncrypted`/`tfnMasked` (`schema.prisma:1542-1544`). Write paths are clean (they write
   `tfn: null` and refuse ingest with no key — `stp.ts:352` returns 503), but the column exists, a
   plaintext read-fallback remains (`tfnService.ts:156-157`), and the drop migration is parked in
   `infra/prisma/_migrations_hold/` so Prisma won't run it. Run `migrateOrgTFNs` for all orgs, then
   promote the hold migration and delete the fallback.

### Production-only blockers (from repo's own 2 Mar certs, still open)
No production environment yet; no external security assessment/pentest; backup/restore never tested;
no monitoring/alerting; no KMS (raw env-var keys); Redis not wired for lockout/rate-limit across instances
(M1 — in-memory today, bypassable multi-instance).

---

## 2. Security posture

**Verified SOLID in code:** bcrypt(12) password hashing; 15-min JWT access tokens; opaque refresh tokens
stored only as SHA-256 hash and **rotated on every use** with old-token revocation; JWT secret rotation
support; account lockout (5/15min); 30-min inactivity timeout; header-mock auth hard-disabled in prod;
AES-256-GCM at-rest (connector creds, TOTP secrets, OAuth tokens, TFNs) with per-op random IV; MFA present
(TOTP + WebAuthn/FIDO2 models, encrypted secrets, challenge/verify routes); zod + Fastify schema validation;
1MB body limit; security headers (CSP/HSTS/etc.); 4-tier rate limiting with Redis store option; audit-log
**immutability via DB triggers** (UPDATE/DELETE blocked on `audit_logs` and ledger) plus SHA-256 hash chain;
dedicated security tests for auth, tenant isolation, audit, TFN, MFA, RBAC, headers.

**Residual risks (mix of code + repo threat-model):** RLS inert (see B1); no KMS (env-var keys, single point
of failure); no WAF (threat model lists it P1); refresh-token rotation good but MFA/lockout challenge stores
in-memory; IP-based rate limiting bypassable; Sentry may capture PII in error payloads. OWASP self-rated 7/10
mitigated. **No external pentest done** (H-02, pending, ~$10-25k).

---

## 3. Privacy / Australian Privacy Principles

Per the repo's `PRIVACY_APP_ASSESSMENT_2026-02-25.md`: **Partially compliant** (8 APPs compliant, 4 partial).

- **TFN Rule (Privacy (TFN) Rule 2015): the standout.** Documented "zero retention" — TFNs processed
  in-memory, never logged, never in API responses. **Caveat:** this claim is undermined by H1 (no log
  redaction) and H2 (plaintext column + read-fallback still present). Close those to make the TFN story true.
- **APP 8 (cross-border): PARTIAL — important.** Privacy policy says "we do not disclose to overseas
  recipients," but the **Anthropic AI API processes data in the US**. Either keep `AI_ENABLED` off
  (current default) or fix the policy wording + consent (`aiDataConsentAt` field exists). This is
  independent of where you host (see §6).
- **APP 5: code gap.** `SignupSchema.acceptTerms` is `z.boolean().optional()` → terms acceptance is
  **not enforced at the API** (UI-only, bypassable). Make it required.
- **APP 1 placeholders:** privacy policy uses `privacy@clearcompliance.example.com` and is not yet public;
  PIA sign-off pending. **APP 12:** no automated data-subject-access/DSAR tool yet.
- **Retention:** policy defined (7-yr tax records per TAA 1953 s262A) but automated enforcement/destruction
  log not implemented.

---

## 4. ATO DSP / regulator readiness

**This is the real launch gate, and it's external, not code.**

- **No ATO DSP registration (C-02, P0).** Without it you **cannot** electronically lodge BAS or STP.
  Requires myID + RAM, the OSF questionnaire/self-assessment, DPO approval. Not started.
- **SBR/STP is framework-only.** `sbrSubmissionService.ts` is **sandbox/simulation only** (clearly
  simulated receipts). Repo audits rate real ATO integration ~5% (type definitions). Must pass ATO
  **conformance testing in EVTE** before any production lodgment. *For a trial this is fine — it's the
  correct, safe state.*
- **TLS 1.3 mandatory** when interacting with ATO systems (from 31 Jan 2026); DSP self-assessment has
  a 2-year currency requirement.
- **DSP OSF self-assessment** exists (`compliance/dsp-osf-mapping.md`) — self-rated ~11/12 domains
  compliant (D2 personnel-security training partial), but **Reviewed/Approved = Pending** and **not ATO-accepted**.
- **TASA 2009 / TPB: the biggest legal risk.** Internal view = "software tool, not a BAS service," but the
  repo's own tax-law audit rates TASA/TPB **RED** and the 2 Mar regulatory review calls it a **FATAL**,
  binary launch gate. **Get external counsel before charging for anything that looks like tax advice.**
- **Tax-calc correctness unverified by ATO test vectors;** PAYGW implements only Scales 1–2 (missing 3/4/5:
  foreign residents, no-TFT+STSL, working-holiday makers); GIC rate hardcoded `0.1122` with no auto-update.
- **Connectors:** only **Xero** is near certification; ATO + PayTo connectors are P0 framework/mock.

**Regulator verdict from the repo's own most recent (2 Mar 2026) certifications:**
`REGULATORY_AUDIT_ASSESSMENT` = **REJECTED** (3 fatal flaws); `PRODUCTION_READINESS_CERTIFICATION` =
**NOT READY FOR PRODUCTION** (10 blockers). Note: these are ~3 months old and self-authored; some code
items have since improved, but the *external* blockers (DSP reg, TASA opinion, pentest, SOC2) remain.

---

## 5. Accessibility (WCAG)

Grade **B**, ~80% WCAG 2.1 AA, ~70% 2.2; **not** at 2.2 AA. Two criticals: `user-scalable=no` blocks
pinch-zoom (SC 1.4.4, ~30-min fix); **zero** `prefers-reduced-motion` support (SC 2.3.3). Plus colour-only
chart series and disabled-button contrast. ~30-40h total remediation; no external audit done.

---

## 6. Oracle free-VM deployment vs. data-residency rules

**Short answer: Oracle can satisfy Australian data residency — but only if you choose an Australian home
region, and for the trial you should use demo data so it's moot.**

- Oracle Cloud has **two Australian regions: Sydney (`ap-sydney-1`) and Melbourne (`ap-melbourne-1`)**, and
  Always-Free ARM (Ampere A1) capacity is available in them. Your free VM **and its block storage live in
  the region you pick at signup** (home region — **unchangeable later**). Pick Sydney or Melbourne and your
  data sits physically onshore, the same residency posture as your AWS `ap-southeast-2` plan.
- **DSP OSF expectation:** Australian tax/super data should be hosted in Australia (offshore hosting triggers
  extra notification/controls). An AU-region Oracle VM meets the onshore requirement; you'd update any
  hosting attestation to name Oracle Cloud AU instead of AWS.
- **Privacy policy impact:** your policy currently implies AWS Sydney. If you ever put **real** personal data
  on Oracle, update the policy to disclose the actual host/region. For a **demo-data trial there is no
  personal information**, so APP/residency obligations don't bite — this is the clean path.
- **The cross-border issue that Oracle does NOT fix:** the Anthropic AI API (US) — that's a data *flow*,
  not hosting, so keep `AI_ENABLED` off for the trial regardless of where you host (see §3, APP 8).
- **Free-tier caveats for real data later:** Always Free has no SLA, no tailored DPA, and you self-manage
  patching/backups. Fine for a trial; for production with client data, move to AWS AU (your Terraform) or a
  paid Oracle AU shape with a proper agreement.

**Net:** for the trial, deploy to **Oracle Sydney or Melbourne home region with demo data** and you're
residency-clean. Don't load real client TFN/tax data onto the free box.

---

## 7. Prioritised action list

**Before the trial (small, do these):**
1. Add pino `redact` for tfn/password/token/authorization (H1).
2. Run `migrateOrgTFNs` for all orgs, promote the hold migration to drop `employees.tfn`, remove the
   plaintext read-fallback (H2).
3. Either implement `SET LOCAL app.current_org` per transaction or drop the DB-level-RLS claim (B1).
4. Make `acceptTerms` required in `SignupSchema` (APP 5).
5. Deploy to Oracle **AU region** with **demo data only**; keep `AI_ENABLED` + `SIMULATION_MODE` at safe defaults.

**Before charging customers / production (external, slower):**
6. ATO DSP registration + EVTE conformance testing (P0).
7. External legal opinion on TASA/TPB classification (P0, the FATAL item).
8. External pentest; then SOC 2 / ISO 27001 as commercial buyers demand them.
9. KMS for key management; Redis for lockout/rate-limit; backups + restore test; monitoring/alerting.
10. Publish real privacy policy (fix placeholder email; disclose Anthropic US processing + consent).
11. WCAG: fix the two criticals immediately; plan the rest.

---

*Findings reference files in `Dev/ClearCompliance` (source + `docs/assessments`, `docs/compliance`,
`docs/security`). Prior assessment docs are Feb–Mar 2026 and self-authored; the code-verified items in
§1–§2 are current as of this review.*
