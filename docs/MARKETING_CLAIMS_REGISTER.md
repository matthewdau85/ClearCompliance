# Marketing claims register

A living control so fast consumer marketing never outruns what the regulated product can actually back up. Every public-facing claim — landing pages, pricing, course copy, in-app banners, ads, decks — must appear here with a status of **Verified** before it ships.

Source reviews: `APGMS_Trial_Readiness_Review/GoToMarket.md`, `TaxCompliance.md`, `PrivacyLegal.md`, `UX.md`.

Risk types: **ACL** = Australian Consumer Law misleading/deceptive risk · **Factual** = incorrect statement · **Regulatory** = touches AFSL/TPB/Privacy perimeter.
Status: ❌ blocked (must not ship) · �needs rewrite · ⏳ awaiting legal sign-off · ✅ verified.

> Rule: no claim ships to a public page while status is ❌ or �. Anything touching tax outcomes, "evidence/compliance", money movement, or data handling requires legal/professional sign-off (⏳ → ✅).

---

## Register

| ID | Claim (as stated) | Where it appears | Risk | Sev | Issue | Safer wording | Status |
|----|-------------------|------------------|------|-----|-------|---------------|--------|
| MC-1 | "No PII transmitted / de-identified" (AI) | `AiConsentBanner.tsx` | Regulatory / ACL | Critical | False — real financial position and free-text/transaction descriptions are sent to Anthropic (US). Misrepresents data handling. | State plainly what is sent, to whom, and where it's processed; obtain genuine APP 8 consent. Don't claim de-identification. | ⏳ FIXED IN CODE (2026-06-07) — false "de-identified / no PII" wording removed from `AiConsentBanner.tsx`, `StartupWizard.tsx`, `demoClient.ts` and the server notice in `routes/ai.ts`; now states identified data is sent to Anthropic (US). AI also disabled server-side by default (`AI_ENABLED=false`). Privacy-practitioner sign-off still required → keep ⏳ until verified. |
| MC-2 | Placeholder ABN + `[PLACEHOLDER]` Privacy Policy & Terms on a page that takes payment | `LegalPage.tsx`, `SignupPage.tsx` | Regulatory / ACL | Critical | Cannot collect payment or PII behind non-existent policies and a placeholder ABN. | Publish real ABN, Privacy Policy, and Terms; link them at the point of consent. | ⏳ DRAFTED (2026-06-07) — `[PLACEHOLDER]` Privacy Policy & Terms replaced with DRAFT templates tailored to AU jurisdiction, TFN/APP handling, simulated-money trial, and not-advice positioning; a Trial Participation Agreement added; SignupPage now links all three (public `/legal` route). Marked "DRAFT — REQUIRES AUSTRALIAN SOLICITOR REVIEW". ABN/entity/address still `[INSERT]`. BLOCKING until solicitor sign-off + real ABN. |
| MC-3 | "Tamper-proof" / "compliance evidence" / "proof of compliance" | Landing / app evidence-pack copy | ACL | High | Overstates. Packs prove *record integrity*, not that the business is ATO-compliant; a known ledger-desync bug exists. | "Tamper-evident record-keeping evidence" / "an auditable record of what you set aside." Drop "proof of compliance." | ⏳ FIXED IN CODE (2026-06-07) — in-app "tamper-proof" → "tamper-evident" in `AuditPage.tsx`, `EvidencePage.tsx`, `HelpPage.tsx`, and the ClearLearn evidence module; audit-chain determinism bug (C9) fixed + scheduled verification added. EXTERNAL landing-page copy still owner-controlled. Keep ⏳ until landing copy reconciled. |
| MC-4 | "Weekly tax buffer" | Landing, course title, app | ACL / Factual | High | Contradicts the app's monthly-default sweep behaviour. | Either make the default actually weekly, or describe it as "a regular (weekly or monthly) set-aside." | ⏳ NO in-app "weekly" claim found in this repo (sweep default is monthly/period-lock). The claim lives on the EXTERNAL landing page / course title — must be reconciled by the copy owner to "a regular (weekly or monthly) set-aside". |
| MC-5 | "The 11.5% rule" (super) | Course Module 3 | Factual | High (fast fix) | Wrong — Super Guarantee is **12%** from 1 July 2025. | Update to 12%; add an effective-date note so it tracks future changes. | ✅ FIXED (2026-06-07) — ClearLearn SG module updated to 12% with a "from 1 July 2025" effective-date note and quiz answer corrected (`clearLearnService.ts`). |
| MC-6 | GST "collected and remitted" | Course / app copy | Factual / ACL | Med | Only true once the business is GST-registered (≥$75k turnover). | Qualify: "if you're registered for GST…". | ⏳ In-app GST banner already qualifies registration ($75k threshold, "once registered"); no unqualified "collected and remitted" claim found in in-repo course/app copy. Verify any external copy. |
| MC-7 | One brand implies the $179 course buyer is buying the money-moving app | Brand / funnel | ACL | High | A course buyer can reasonably think they're buying the fintech that moves their tax money. | Separate the course brand/funnel from the app; make explicit the course teaches, the app (invite-only) acts. | �|
| MC-8 | "Partner portal" / agent commissions on the consumer Pro tier | Pricing / Pro tier | Regulatory / ACL | Med | Mixing a consumer course with an agent-referral/commission model invites TPB and conduct questions. | Pull "partner portal" from the consumer tier; offer agents a separate white-label licence, no per-referral fee. | �|
| MC-9 | Selling "Club" subscription before it's defined | Pricing / checkout | ACL | Med | Charging recurring for an undefined deliverable. | Waitlist, not checkout, until the Club deliverable + price are defined. | �|
| MC-10 | Any phrasing implying personalised tax/financial advice | AI answers, dashboards, recommendations | Regulatory (TPB) | High | The education-vs-advice line is enforced only in the LLM prompt; "recommended" amounts + AI analysis can read as advice. | Keep strictly general/educational; enforce the boundary server-side; add per-answer "general information, not advice; see a registered tax agent." | ⏳ FIXED IN CODE (2026-06-07) — AI surface disabled server-side by default (`AI_ENABLED=false`); when on, the not-advice disclaimer is now appended in CODE on every chat answer incl. the fallback path (`aiService.withNotAdviceDisclaimer`), not just the prompt. TPB advice-perimeter sign-off still required. |

---

## How to use this register

1. Before any public copy ships, add or find its claim here and drive it to ✅.
2. Critical/❌ items are launch blockers for the page they appear on.
3. Claims touching tax figures, "evidence/compliance", money movement, or data handling need professional sign-off — record who signed off and when in a new "Sign-off" column when you get there.
4. Re-review at every pricing or copy change, and whenever an underlying behaviour changes (e.g. the weekly/monthly sweep, the SG rate) — the `ato-changeover-intensive` and monthly watchers will flag rate/threshold changes that can invalidate a "Verified" claim (e.g. MC-5).
5. Keep the course (education, public-ready) and the app (regulated, invite-only, simulated money for the trial) as separate surfaces — most of the risk above comes from conflating them.

*This register flags areas for legal/professional review; it is not itself legal advice.*
