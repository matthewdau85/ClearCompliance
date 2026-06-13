# ClearCompliance — Stripe Checkout & Landing Page Plan
**Created:** 2026-04-22 | **Status:** Ready to implement

---

## Products to Create in Stripe

| Product | Price (incl. GST) | Price (excl. GST) | Type | Stripe Product ID |
|---------|------------------|-------------------|------|-------------------|
| ClearCompliance Core Course | $179.00 | $162.73 | One-time | (create) |
| ClearCompliance Pro Bundle | $329.00 | $299.09 | One-time | (create) |
| ClearCompliance Club | TBD/month | TBD | Recurring subscription | (create) |
| Business Licence | Contact for pricing | — | Custom/invoice | — |

**Note:** All prices are in AUD. GST must be collected and remitted on these sales. Stripe Tax can automate this — enable it in the Stripe Dashboard under Settings → Tax.

---

## Step-by-Step: Stripe Setup (No-Code Path — Start Here)

### Step 1: Create Products (Stripe Dashboard)

1. Go to https://dashboard.stripe.com/products
2. Click **+ Add product**
3. For **Core Course:**
   - Name: `ClearCompliance Core Course`
   - Description: `7-module tax compliance training for Australian micro-businesses. Includes GST, PAYGW/PAYGI, Super, income tax, Buffer Tracker, and ATO Compliance Calendar.`
   - Price: $179.00 AUD, one-time
4. Repeat for **Pro Bundle** ($329.00 AUD, one-time)
5. Repeat for **Club** (set recurring interval — monthly or annual)

### Step 2: Create Payment Links (Stripe Dashboard)

Payment Links are the fastest path to a working checkout — no code needed.

1. In Stripe Dashboard, go to **Payment Links**
2. Click **+ New**
3. Select the Core Course product → set quantity to 1
4. Enable: collect billing address (required for Australian GST)
5. Add success page redirect: `https://clearcompliance.com.au/thank-you` (or a Vercel URL)
6. Copy the Payment Link URL — this goes on the landing page as the Core CTA button
7. Repeat for Pro Bundle

Payment Link URLs look like: `https://buy.stripe.com/XXXXXX`

### Step 3: Enable Stripe Tax (Optional but Recommended)

1. Stripe Dashboard → Settings → Tax
2. Enable automatic tax calculation
3. Add your business address (Australia)
4. Stripe will automatically calculate and collect 10% GST on Australian sales

### Step 4: Webhook for Access Provisioning (Code Required)

When a customer completes payment, the APGMS platform needs to grant them course access. This requires a webhook endpoint in the API gateway.

**Endpoint to create:** `POST /webhooks/stripe`

Logic:
```
1. Verify Stripe-Signature header (use stripe.webhooks.constructEvent)
2. On event type checkout.session.completed:
   a. Extract customer email from session
   b. Determine product purchased (Core or Pro) from line_items
   c. Create or update user account in DB with course access flag
   d. Send welcome email with login link
3. Return 200 OK
```

File location: `apps/api-gateway/src/routes/webhooks/stripe.ts` (create)

**Stripe webhook secret:** Set in environment variables as `STRIPE_WEBHOOK_SECRET`
**Stripe secret key:** Set as `STRIPE_SECRET_KEY`

---

## Landing Page Requirements

### Target Audience

- Sole traders earning $60k–$200k/year (approaching or past GST threshold)
- Cafe and hospitality owners
- Tradies (plumbers, electricians, builders)
- Online sellers (Etsy, Shopify, eBay)
- Freelancers and consultants

### Page Structure

```
1. HEADER
   - Logo + nav (Home | Course | Pro Bundle | Login)

2. HERO
   - Headline: "Stop losing money to tax surprises."
   - Subheadline: "ClearCompliance teaches Australian micro-businesses the one-way tax buffer system — a simple weekly habit that keeps you ahead of GST, super, and income tax."
   - CTA: [Get the Core Course — $179] [See what's included ↓]

3. PROBLEM SECTION
   - "Most ATO debt isn't caused by fraud. It's caused by spending GST you'd already collected."
   - 3 pain points: surprise BAS bills / ATO letters / scrambling for cash at tax time

4. SOLUTION SECTION
   - 7 modules overview (accordion or cards)
   - Module list: GST Basics / PAYG Withholding / Super / Income Tax / Buffer Tracker / ATO Calendar / Putting It Together
   - "Learn in your own time. Audio modules, plain English, practical examples."

5. WHAT'S INCLUDED
   - Core ($179): 7 modules, checklist, Buffer Tracker tool, ATO Calendar
   - Pro ($329): Core + advanced tools, partner portal access, priority support
   - Side-by-side comparison table

6. SOCIAL PROOF (placeholder until real reviews exist)
   - Testimonial slots — mark as "Early access feedback" initially

7. FAQ
   - Is this tax advice? (No — educational content, always consult a registered tax agent)
   - Who is this for? (Australian sole traders and micro-businesses, not large companies)
   - Can I do this at my own pace? (Yes — self-paced, no expiry)
   - What if I'm not yet registered for GST? (Still valuable — teaches you the threshold and what to expect)

8. FINAL CTA
   - [Get the Core Course — $179] [Get the Pro Bundle — $329]

9. FOOTER
   - ABN / ACN
   - Privacy Policy link
   - Terms of Service link
   - "ClearCompliance is general educational content, not tax advice."
```

### Technical Build Options

**Option A — Fastest (no-code):** Build in Framer or Webflow, deploy in hours. Stripe Payment Links embedded as button hrefs.

**Option B — Vercel (preferred for control):** Build as a single React page (`apps/landing/`) with Tailwind, deploy to Vercel alongside the existing products. Stripe Payment Links used as CTAs initially; swap to embedded Stripe checkout later.

**Option C — Canva (existing assets):** Use the ClearCompliance Canva design as a starting point, export to HTML, host on Vercel.

**Recommended: Option B.** Consistent with the existing stack and Vercel infrastructure already in place.

---

## Files Created (by clearcompliance agent, 2026-04-22)

| File | Status | Notes |
|------|--------|-------|
| `apps/landing/index.html` | ✅ BUILT | Full landing page — Tailwind CDN, all 7 modules, pricing, FAQ. Replace `REPLACE_CORE_URL` / `REPLACE_PRO_URL` with real Stripe Payment Link URLs. Add your ABN in footer. |
| `apps/api-gateway/src/routes/stripeWebhook.ts` | ✅ BUILT | Webhook handler — verifies Stripe-Signature, provisions learnModuleEnabled, creates/upgrades Subscription. |
| `apps/api-gateway/src/server.ts` | ✅ UPDATED | stripeWebhookRoutes registered outside /v1 (no JWT middleware). |

## Matthew's Manual Tasks (requires Stripe Dashboard access)

| # | Task | Est. |
|---|------|------|
| M1 | Create Core ($179 AUD) and Pro ($329 AUD) products in Stripe Dashboard | 15 min |
| M2 | Create Payment Links for each; copy URLs into `apps/landing/index.html` | 10 min |
| M3 | Enable Stripe Tax (Settings → Tax → Australia) | 5 min |
| M4 | Add webhook endpoint in Stripe Dashboard (URL: your-api/webhooks/stripe; events: checkout.session.completed) | 5 min |
| M5 | Add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CORE_PRICE_ID`, `STRIPE_PRO_PRICE_ID` to Vercel env vars | 10 min |
| M6 | Deploy landing page to Vercel (or host as static HTML anywhere) | 15 min |
| M7 | Run `pnpm add stripe` in `apps/api-gateway` | 2 min |
| M8 | Run `BillingService.seedPlans()` to ensure Core/Pro plan records exist | 5 min |
| M9 | Test end-to-end in Stripe test mode (Stripe CLI: `stripe trigger checkout.session.completed`) | 30 min |
| M10 | Add ABN to landing page footer (required for Australian Consumer Law) | 2 min |

---

## Environment Variables Required

```env
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_CORE_PRICE_ID=price_...
STRIPE_PRO_PRICE_ID=price_...
STRIPE_CLUB_PRICE_ID=price_...
```

---

## Go-Live Checklist

- [ ] Stripe products created (Core, Pro, Club)
- [ ] Stripe Payment Links generated and tested in sandbox
- [ ] Stripe Tax enabled
- [ ] Landing page built and deployed
- [ ] Payment Links wired to landing page CTAs
- [ ] Stripe webhook endpoint created and deployed
- [ ] Webhook tested end-to-end in Stripe test mode (simulate checkout.session.completed)
- [ ] Welcome email drafted and connected to webhook
- [ ] Privacy Policy and Terms of Service pages live
- [ ] ABN displayed in footer (required for Australian consumer law)
- [ ] GST disclaimer in footer

*Created: 2026-04-22 by clearcompliance agent*
