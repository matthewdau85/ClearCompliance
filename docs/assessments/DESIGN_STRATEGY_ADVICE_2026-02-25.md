# Design Strategy Advice — ClearCompliance APGMS

**Date**: 25 February 2026
**Context**: How to think about design investment given assessor feedback, market position, and go-to-market priorities.

---

## The Core Tension

Every assessor has said the same thing: **stop building, start selling**. The app design assessment says the UI is a 6/10. These seem contradictory — should you polish the UI or go find users?

## The Answer: Design Is Not the Bottleneck, But It IS the First Impression

The target customer is a **BAS agent** — typically 35-55, uses Xero/MYOB daily, evaluates new tools in under 3 minutes. They won't read architecture docs or care about hash-chain evidence systems. They'll open the app, look at the dashboard, and make a gut decision: *"Does this look like something I'd trust with my clients' ATO obligations?"*

Right now, the honest answer is: **"It works, but it looks like every other developer template."** That's not a 15-hour design sprint problem — it's a 4-hour brand identity problem.

---

## What Works Best Given Intent, Purpose, Market, Customers and Stakeholders

### 1. Do Phase 1 Only (4-6 hours), Then Stop Designing and Go Sell

- Brand colours (1 hour) — gives you visual identity
- Settings tabs (2 hours) — fixes the worst UX problem
- Input/Select primitives (2 hours) — makes forms feel polished

That gets you from 6/10 to 7.5/10 — good enough for early BAS agent demos. Xero was uglier than this when they launched.

### 2. Don't Aim for "Beautiful" — Aim for "Trustworthy"

The market is compliance. BAS agents don't want flashy — they want **predictable, clear, and boring in a good way**. Think government portal meets Xero, not Stripe's marketing site. The current card-based layout, muted colours, and clear status badges are actually closer to right than you think. The missing piece is **brand identity** (so it doesn't look generic) and **information density management** (so it doesn't overwhelm).

### 3. Let Real Users Drive Design Priorities

Phases 2-4 of the implementation plan are guesses about what matters. The first BAS agent who tries to set up their organisation will tell you in 30 seconds whether the Settings page is actually a problem or whether they only touch it once and never care. **Ship Phase 1, demo to 3 agents, then decide what Phase 2 should be based on what they actually struggle with.**

### 4. Stakeholders Care About Different Things

| Stakeholder | What They Care About | Design Implication |
|-------------|---------------------|--------------------|
| **BAS agents** (users) | "Can I lodge a BAS faster than my current workflow?" | BAS page and Dashboard matter most, not Settings |
| **ATO** (regulator) | "Is the evidence trail auditable?" | Evidence and Audit pages matter, not brand colours |
| **Investors** (Birchal) | "Does this look like a product people would pay for?" | Screenshots in the pitch deck — brand identity matters most |
| **You** (founder) | Design time is opportunity cost | Every hour on CSS is an hour not spent on Xero OAuth, which is the actual blocker to real data flowing |

---

## Bottom Line

Do the brand colours and Settings tabs. Screenshot the result for the pitch deck. Then go find the first BAS agent. Everything else is premature optimisation on a product that hasn't been used by a single real customer yet.
