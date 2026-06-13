# ClearCompliance — Post-MVP Sprint Scope
**Sprint start:** 2026-04-22 | **Target end:** 2026-05-06 (2 weeks)
**Status:** ACTIVE | **Platform:** v1.42.0

> This sprint converts the completed MVP into a launchable, sellable product.
> Focus is split across three tracks running in parallel: Code, Content, and Commerce.

---

## Sprint Goal

Ship a version of ClearCompliance that a real micro-business owner can discover, purchase, and use — with correct compliance disclaimers, accessible UI, and a working payment path.

---

## Track A — Code: Tier 0 Fixes (Pre-Launch Blockers)

> **STATUS: ALL TIER 0 ITEMS VERIFIED COMPLETE** — Audited 2026-04-22. All items were implemented in v1.42.0. Track A is done. Proceed to Tracks B and C.

| # | Item | Status | Verified in |
|---|------|--------|-------------|
| A1 | Focus trapping in `IrreversibleActionModal` — `useFocusTrap` + Escape handler | ✅ DONE | `IrreversibleActionModal.tsx` line 125 |
| A2 | Focus trapping in `ConfirmAtoModal` — same pattern | ✅ DONE | `BasPage.tsx` line 281 |
| A3 | Add `prefers-reduced-motion` CSS | ✅ DONE | `index.css` lines 116–125 |
| A4 | Fix `muted-foreground` contrast ratio (WCAG AA) | ✅ DONE | `index.css` — HSL 42% (v1.42.0 fix) |
| A5 | AI human review gates — user must approve before BAS is affected | ✅ DONE | `LedgerPage.tsx` — suggest→review→apply pattern |
| A6 | AI disclaimers + confidence scores — "Advisory only. Not tax advice." | ✅ DONE | `AiPage.tsx` lines 87–103 |
| A7 | BAS delete → `IrreversibleActionModal` | ✅ DONE | `BasPage.tsx` line 1866 |

**Track A: COMPLETE ✅**

### Quick wins from Tier 1 to add if capacity allows
- A8: Unsaved-changes warning on BAS / settings forms (`useBlocker()`) — 4h
- A9: Remove stale `DesktopOnlyBanner` from BAS page — 0.5h
- A10: Remove `DesktopOnlyBanner` from Period Detail — 0.5h

---

## Track B — Content: ClearLearn Module Scripts

ElevenLabs audio production cannot begin without scripts. Target: one complete module script per week.

| Week | Module | Competencies covered | Status |
|------|--------|----------------------|--------|
| Week 1 | Module 1: GST Basics for Australian Micro-Businesses | F1, F3, C3 | **In progress — see MODULE_1_SCRIPT.md** |
| Week 2 | Module 2: PAYG Withholding Essentials | F1, C2 | Pending |
| (Later) | Module 3: Super Guarantee Obligations | C4 | Pending |
| (Later) | Module 4: BAS — Reading and Lodging | F5, C1, C5 | Pending |
| (Later) | Module 5: Record Keeping and the 5-Year Rule | C7 | Pending |
| (Later) | Module 6: ATO Debt — What Happens and What to Do | P1-P4 | Pending |
| (Later) | Module 7: One-Way Tax Buffer System | Full framework | Pending |

**Content note:** All module scripts must include the disclaimer: *"This module is educational content, not personalised tax advice. Always consult a registered tax agent for your specific circumstances."*

---

## Track C — Commerce: Stripe Checkout + Landing Page

Nothing sells without a purchase path. This track unblocks all revenue.

| # | Item | Est. | Notes |
|---|------|------|-------|
| C1 | Set up Stripe products: Core ($179 incl. GST), Pro ($329 incl. GST) | 1h | Stripe Dashboard |
| C2 | Create Stripe Payment Links for each product | 0.5h | No-code, shareable URLs |
| C3 | Add Club subscription product ($X/month) to Stripe | 0.5h | Price TBD |
| C4 | Draft landing page copy — headline, problem, solution, social proof, CTA | 4h | Target: sole traders, cafes, tradies, online sellers |
| C5 | Build landing page (HTML or React) with Stripe Payment Link CTAs | 6h | Can deploy to Vercel |
| C6 | Connect Stripe webhook to grant course access on payment | 4h | `apps/api-gateway/src/` |
| C7 | Test full purchase flow end-to-end (sandbox) | 2h | Stripe test mode |

**Track C total: ~18 hours**

---

## Blocked / Deferred (Not This Sprint)

These are valid but deliberately out of scope:

- **Birchal CSF raise** — pitch deck exists; offer document audit is the next step (use `AI_Prompts/You are a CSF...` prompt). Defer to post-launch sprint once revenue baseline established.
- **Tier 2 component cleanup** (~34hrs) — important but not launch-blocking
- **Tier 3A product features** (debt visibility dashboard, automated trust provisioning) — key for growth, not for initial sale
- **RouteIQ / Flowly / Zenflow active development** — deployed and stable; defer until ClearCompliance generating revenue

---

## Definition of Done (Sprint Close)

- [ ] All 7 Tier 0 items resolved and committed
- [ ] Module 1 script complete and ready for ElevenLabs production
- [ ] Stripe checkout live (at minimum Payment Links) for Core and Pro products
- [ ] Landing page deployed to Vercel with working purchase CTAs
- [ ] Agent state maintained and journal updated weekly

---

## Capacity Notes

- Capacity level: 7/10 as of 2026-04-15 (Matthew self-report)
- Legal/health management (FWC, Meta Psychiatry) adds significant untracked cognitive load
- Track A items should be batched in 2-3 hour focused sessions
- Track B (module scripts) suits lower-energy periods — writing over coding
- If capacity drops below 5, defer Track A and focus Track B only

*Last updated: 2026-04-22 by clearcompliance agent*
