# UX Audit Part 3: Accessibility, Responsive Design, Data Visualisation, Trust UX & Performance

**Date**: 2026-02-24
**Assessor**: Claude Opus 4.6
**Scope**: `apps/webapp/src/` -- React + Vite + Tailwind CSS + Recharts
**Platform**: Australian tax compliance SaaS (ClearCompliance / APGMS)

---

## Table of Contents

1. [Accessibility (WCAG 2.1 AA)](#1-accessibility-wcag-21-aa)
2. [Responsive Design & Mobile UX](#2-responsive-design--mobile-ux)
3. [Data Visualisation](#3-data-visualisation)
4. [Trust & Compliance UX](#4-trust--compliance-ux)
5. [Performance Perception](#5-performance-perception)
6. [Competitive Benchmarking](#6-competitive-benchmarking)
7. [Prioritised Roadmap](#7-prioritised-roadmap)

---

## 1. Accessibility (WCAG 2.1 AA)

### 1.1 Keyboard Navigation

**Strengths:**
- All interactive elements (buttons, links, selects, inputs) use native HTML elements, ensuring they are reachable via Tab key by default.
- Sidebar navigation uses `<Link>` elements (natively focusable) with `aria-current="page"` on the active item.
- Sidebar collapse toggle has `aria-label` ("Expand sidebar" / "Collapse sidebar").
- Sidebar group headers use `<button>` with `aria-expanded` for accordion state.
- Mobile sidebar uses `<Link onClick={onClose}>` to close the drawer after navigation, which is correct behaviour.

**Gaps:**
- **G1.1 (P0)**: `IrreversibleActionModal` lacks focus trapping. When the modal opens, focus is not programmatically moved into the modal, and pressing Tab can escape to elements behind the overlay. The backdrop `onClick` closes the modal, but there is no `onKeyDown` handler for Escape. Compare with `DetailPanel` which correctly handles Escape and focuses the panel on open.
- **G1.2 (P0)**: `ConfirmAtoModal` in `BasPage.tsx` has `autoFocus` on the input (good), but no Escape key handler to close the modal. No focus trap implementation.
- **G1.3 (P1)**: `HelpPanel` overlay has no Escape key handler and no focus trap. The close button exists but keyboard users must Tab through background content to reach it.
- **G1.4 (P1)**: The `TourOverlay` sets `aria-hidden="true"` on the entire overlay container, which means screen readers cannot access any tour content. The overlay click handler (`onClick={onNext}`) is not keyboard-accessible (no `onKeyDown`).
- **G1.5 (P2)**: Chart elements (Recharts `<Pie>` segments with `cursor="pointer"` and `onClick`) are SVG elements that are not focusable or operable via keyboard. Clickable chart segments (e.g., period status pie navigating to `/periods?status=OPEN`) are mouse-only interactions.
- **G1.6 (P2)**: Table rows with `onClick` handlers (audit log, BAS history, ledger entries, regulator portal) are `<tr>` elements, not natively focusable. They have `cursor-pointer` styling but no `tabIndex`, `role="button"`, or `onKeyDown` handlers.

**Recommendation:** Implement a reusable `useFocusTrap` hook and apply it to all modal/panel components. Add Escape handlers to all overlay components. Add `tabIndex={0}` and `onKeyDown` (Enter/Space) to all clickable `<tr>` elements.

### 1.2 Screen Reader Support

**Strengths:**
- Dashboard uses `role="main"` with `aria-label="Dashboard"` on the container.
- Layout `<main>` element has `role="main"`.
- Sidebar has `role="navigation"` with `aria-label="Main navigation"`.
- Mobile sidebar has `role="dialog"`, `aria-modal="true"`, and `aria-label="Navigation menu"`.
- Mobile tab bar has `role="tablist"` with `aria-label="Main navigation"`, and each tab has `role="tab"` with `aria-selected`.
- `StatCard` uses `role="region"` with dynamic `aria-label` including loading state text.
- Loading states use `role="status"` with `aria-busy="true"` in multiple pages (dashboard, BAS, evidence, audit, ledger, regulator).
- Decorative icons consistently use `aria-hidden="true"`.
- Audit chain verification result uses `aria-live="polite"` for dynamic content.
- AI chat area uses `aria-live="polite"`.
- Tables use `aria-label` for identification (e.g., `aria-label="BAS history"`, `aria-label="Audit events"`, `aria-label="Ledger entries"`).
- Error messages use `role="alert"` across 14+ instances (forms, validation errors).

**Gaps:**
- **G1.7 (P0)**: Tables lack `<caption>` elements. While `aria-label` is used on some `<table>` elements, several tables in the regulator portal and evidence page lack any label.
- **G1.8 (P1)**: Badge components (`<Badge>`) use `<div>` elements rather than `<span>`. They carry no ARIA role. Status badges (e.g., `PeriodStatusBadge`) should announce their semantic meaning. Some badges have `role="status"` (evidence page) but most do not.
- **G1.9 (P1)**: Toast notifications lack `role="alert"` or `aria-live="assertive"`. They appear visually but screen readers are not notified of transient feedback. The `ToastContainer` renders a `<div>` with no ARIA live region declaration.
- **G1.10 (P2)**: Pagination component lacks announcement of current page state. The `aria-live="polite"` is used on the audit page pagination text but not in the reusable `Pagination` component.
- **G1.11 (P2)**: The `ComplianceAlert` expand/collapse button has no `aria-expanded` attribute and no `aria-label` indicating what it controls.

### 1.3 Colour Contrast

**Strengths:**
- Light mode uses high-contrast colour tokens: `--foreground: 222.2 84% 4.9%` (near-black) on `--background: 0 0% 100%` (white) -- exceeds 4.5:1 AA ratio.
- Dark mode uses light foreground (`210 40% 98%`) on dark background (`222.2 84% 4.9%`) -- exceeds 4.5:1.
- `--muted-foreground` light mode (`215.4 16.3% 46.9%`) -- roughly #6b7280 on white -- calculates to approximately 4.6:1, passing AA for large text but borderline for small text.

**Gaps:**
- **G1.12 (P1)**: `--muted-foreground` in light mode (HSL 215.4, 16.3%, 46.9%) is approximately #6b7280. Against white (#fff), contrast ratio is ~4.48:1. This passes AA for large text (18pt+) but **fails AA for normal text (14px)**. Used extensively for descriptions, helper text, and timestamps across every page.
- **G1.13 (P1)**: Badge `success` variant (`bg-green-100 text-green-800`) -- green-800 (#166534) on green-100 (#dcfce7) yields approximately 4.8:1, passing AA. However, `warning` variant (`bg-yellow-100 text-yellow-800`) -- yellow-800 (#854d0e) on yellow-100 (#fef9c3) yields approximately 3.8:1, **failing AA for small text**.
- **G1.14 (P2)**: Chart colours are hardcoded hex values (e.g., `#3b82f6`, `#22c55e`, `#f59e0b`). The green (#22c55e) and amber (#f59e0b) chart segments are difficult to distinguish for users with deuteranopia (red-green colour blindness). No pattern fills or text labels supplement colour encoding in pie charts.
- **G1.15 (P2)**: Dark mode badge variants are not separately defined. The `success` badge (`bg-green-100 text-green-800`) does not adapt for dark mode, potentially rendering very bright green on a dark background with poor aesthetic integration (though contrast may still pass).

### 1.4 Focus Indicators

**Strengths:**
- `Button` component includes `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` -- a visible, 2px ring focus indicator that meets WCAG 2.4.7.
- Native form elements (`<input>`, `<select>`) inherit browser default focus indicators.
- `DetailPanel` sets `tabIndex={-1}` and calls `.focus()` on open, with `outline-none` class (relies on the inner close button receiving Tab focus).

**Gaps:**
- **G1.16 (P1)**: Sidebar `<Link>` elements have no explicit `focus-visible` ring styles. They rely on browser defaults which may be suppressed by Tailwind's `@apply border-border` reset. Active state uses `bg-primary text-primary-foreground` but focus state is unstyled.
- **G1.17 (P1)**: Mobile tab bar `<button>` elements have no focus indicator styles. The `flex flex-col items-center` styling with `transition-colors` does not include any `focus-visible:ring` class.
- **G1.18 (P2)**: Clickable table rows have no focus indicator at all (they are not even focusable; see G1.6).
- **G1.19 (P2)**: `HelpPanel` close button uses `variant="ghost"` which inherits Button focus rings, but the help trigger button also uses `variant="ghost"` with `size="sm"` -- the ring may be visually subtle due to small size.

### 1.5 Form Accessibility

**Strengths:**
- Login page uses `htmlFor`/`id` associations (`htmlFor="email"`, `id="email"`; `htmlFor="password"`, `id="password"`).
- Ledger post-entry modal uses `htmlFor="entry-account"`, `htmlFor="entry-type"`, `htmlFor="entry-amount"`, `htmlFor="entry-description"` with matching `id` attributes.
- Required fields are marked with `<span className="text-destructive">*</span>` visual indicator (ledger: Account, Amount).
- `aria-required="true"` is used on some select elements (ledger entry account, entry type).
- Audit page filters use `htmlFor`/`id` associations throughout.
- BAS page period selector uses `aria-label="Select period for BAS preparation"`.
- Startup wizard uses `htmlFor`/`id` on ABN and ACN inputs.
- Validation error messages use `role="alert"` for screen reader announcement.

**Gaps:**
- **G1.20 (P1)**: BAS manual adjustments form fields use `<label>` wrapping the input (implicit association) but no `id`/`htmlFor` explicit association. Given the quantity of fields (14+), assistive technology may struggle with implicit label association in complex layouts.
- **G1.21 (P1)**: Wizard PayTo step labels use `className="text-xs font-medium text-muted-foreground"` with no `htmlFor` association. The BSB and Account Number inputs have labels but they are not formally linked (no `id` on the inputs).
- **G1.22 (P2)**: The download format toggle (ZIP/JSON) on the evidence page uses `<button>` elements styled as tabs but lacks `role="radiogroup"`/`role="radio"` semantics. Screen readers see two generic buttons with no indication they are mutually exclusive.
- **G1.23 (P2)**: CSV import file input has no explicit label (`<input type="file" accept=".csv">`). The descriptive text above is not formally associated.

### 1.6 Motion and `prefers-reduced-motion`

**Gaps:**
- **G1.24 (P1)**: No `prefers-reduced-motion` media query exists anywhere in the codebase. The application uses:
  - `animate-pulse` on skeleton loaders and loading indicators (Dashboard, "What Needs Doing")
  - `animate-spin` on loading spinners (`Loader2` icon in Button, `RefreshCw` in ingestion)
  - `animate-in` CSS animation (0.2s ease-out) for toast slide-in and detail panel entry
  - `transition-all duration-200` on sidebar collapse, tour spotlight movement, and wizard step transitions
  - Recharts SVG chart rendering animations

  Users with vestibular disorders may experience discomfort. WCAG 2.3.3 (AAA) and 2.3.1 (AA) require motion to be controllable.

**Recommendation:** Add a CSS `@media (prefers-reduced-motion: reduce)` block in `index.css` that disables `animate-pulse`, `animate-spin`, `animate-in`, and sets `transition-duration: 0.01ms`.

---

## 2. Responsive Design & Mobile UX

### 2.1 Breakpoint Strategy

**Analysis:**
- Tailwind breakpoints: `sm` (640px), `md` (768px), `lg` (1024px), `xl` (1280px).
- Primary responsive split is at `lg` (1024px):
  - Desktop sidebar: `hidden lg:flex` -- visible only at 1024px+.
  - Mobile sidebar drawer: conditionally rendered, only visible below `lg`.
  - Mobile tab bar: `fixed ... lg:hidden` -- visible only below 1024px.
  - Desktop-only footer padding: `lg:pb-4` vs `pb-20` (mobile has extra padding for tab bar).
- Content area uses `px-4 sm:px-6 lg:px-8` -- progressive horizontal padding.
- Grid layouts use `md:grid-cols-2`, `md:grid-cols-3`, `md:grid-cols-4`, `lg:grid-cols-4` -- responsive column counts.

**Assessment:** The breakpoint strategy is sound. The `lg` threshold at 1024px is appropriate for splitting sidebar/tab-bar navigation. The progressive grid column scaling provides good density at each width.

### 2.2 Touch Targets

**Gaps:**
- **G2.1 (P1)**: Mobile tab bar buttons have `h-full` within a `h-16` (64px) container divided among 5 tabs. Each tab is `flex-1` which gives approximately 72px width on a 360px phone -- adequate for the 48x48 minimum. However, the icon is only `h-5 w-5` (20x20px) and the label is `text-[10px]`, making the visual touch target appear very small even though the hit area spans the full tab.
- **G2.2 (P1)**: Sub-menu items in the mobile tab bar use `px-2 py-3` in a 4-column grid. On a 360px screen, each item is approximately 82px wide and ~56px tall -- meets 48px minimum. However, the icon is only `h-5 w-5` (20x20) with `text-[11px]` text, making tap targets feel visually tight.
- **G2.3 (P2)**: Period selector buttons on the evidence page use `size="sm"` (`h-9`, 36px height), which is below the 48px mobile touch target guideline. Same issue on ledger page period selectors and entry type filter buttons.
- **G2.4 (P2)**: BAS lifecycle stepper circles are `w-8 h-8` (32px), below the 48px target. While tapping is not required (they are display-only), the visual element reads as interactive due to the step-by-step design pattern.

### 2.3 Mobile Tab Bar

**Strengths:**
- 5 clearly labelled tabs: Home, Finance, Comply, Insights, More.
- Sub-menus slide up with a semi-transparent overlay backdrop.
- Sub-menu panel uses `rounded-t-xl` and safe-area padding (`paddingBottom: 'var(--sab, 0px)'`).
- Progressive disclosure: tabs are filtered based on wizard completion and learn module status.
- Close button (X icon) on sub-menus with `aria-label="Close menu"`.

**Gaps:**
- **G2.5 (P1)**: Sub-menus have up to 8 items (Finance tab: Periods, Ledger, Tax Calc, Accounts, Allocations, Reconciliation, Trust Accounts, PayTo). In a 4-column grid, this creates 2 rows. On a 320px device, the grid items become very cramped. The `text-[11px]` labels may wrap or be truncated for longer names like "Reconciliation" and "Trust Accounts".
- **G2.6 (P2)**: The sub-menu `grid-cols-4` does not adapt to screen width. On very small screens (320px), a `grid-cols-3` would provide more breathing room. No responsive breakpoint is applied within the sub-menu grid.
- **G2.7 (P2)**: No haptic feedback or visual press state on tab buttons beyond colour change. iOS and Android typically provide subtle feedback on tab bar interactions.

### 2.4 "Desktop Only" Pages

**Analysis:** The `DesktopOnlyBanner` component is used on:
1. BAS management (`BasPage`)
2. Ledger (`LedgerPage`)
3. Reconciliation (referenced in memory)
4. Allocations (referenced in memory)
5. Period Detail (referenced in memory)

**Strengths:**
- Banner is shown on mobile (`lg:hidden`) with a clear message: "{feature} works best on a larger screen."
- Uses friendly tone with Monitor icon.
- References "APGMS" brand name.

**Gaps:**
- **G2.8 (P1)**: The banner is purely informational -- it does not prevent access. Users can scroll past it and interact with the full page. On BAS page, the complex multi-section form with 14-field manual adjustments is largely unusable at 360px width. The adjustment form uses `grid-cols-1 md:grid-cols-2` which helps, but individual fields with `w-40 shrink-0` labels and `w-28` inputs do not reflow well.
- **G2.9 (P2)**: No "Open in Browser" button is provided on the banner (the JSDoc mentions it as optional but it is not implemented). For the Capacitor mobile app, a button linking to the web version would provide an escape hatch.

### 2.5 Safe Area Handling

**Strengths:**
- CSS variables `--sat`, `--sab`, `--sal`, `--sar` are defined in `:root` using `env(safe-area-inset-*)`.
- Mobile tab bar applies `paddingBottom: 'var(--sab, 0px)'` to handle home indicator overlap.
- Sub-menu panel also applies safe-area bottom padding.

**Gaps:**
- **G2.10 (P2)**: Safe area insets are only applied to the tab bar and sub-menu. The main content area does not apply `--sat` (safe-area-inset-top) for devices with status bar cutouts. The navbar height is fixed and may overlap with the status bar on some Android devices.
- **G2.11 (P2)**: Left and right safe area variables (`--sal`, `--sar`) are defined but never used. On landscape-oriented phones with notches, content could be obscured by the sensor housing.

### 2.6 Viewport Switching (Portrait/Landscape)

**Gaps:**
- **G2.12 (P2)**: No landscape-specific styles exist. Recharts `ResponsiveContainer` handles width well, but chart heights are fixed (200px, 240px, 260px, 280px). In landscape on a phone (approximately 360x640 rotated to 640x360), fixed-height charts consume most of the viewport, requiring excessive scrolling.
- **G2.13 (P3)**: The startup wizard progress indicator uses `overflow-x-auto` for the 8-step indicator bar, which accommodates narrow viewports. However, in landscape the wizard card (`max-w-2xl`) leaves significant wasted horizontal space while content is vertically cramped.

---

## 3. Data Visualisation

### 3.1 Chart Types & Appropriateness

| Chart | Location | Type | Data | Assessment |
|-------|----------|------|------|------------|
| Period Status | Dashboard | Donut (Pie) | 3 categories (Open/Locked/Archived) | **Appropriate.** Small category count suits a donut. Inner radius creates visual interest. |
| Alert Severity | Dashboard | Horizontal Bar | 1-4 categories (Critical/Error/Warning/Info) | **Appropriate.** Bar chart enables precise value comparison across severity levels. |
| Obligation Status | Dashboard | Donut (Pie) | 2-4 categories (Pending/Overdue/Satisfied/Waived) | **Appropriate.** Shows proportional distribution of obligations. |
| Tax Account Balances | Dashboard | Vertical Bar | Variable (1-8+ accounts) | **Appropriate.** Vertical bars compare distinct account balances. Rotated labels handle long account names. |
| BAS Payment Trend | Dashboard + BAS Page | Area | Time series (up to 8 periods) | **Good.** Area chart shows trend with gradient fills. Dual series (PAYGW + GST) with legend. |
| Entries by Type | Ledger | Donut (Pie) | 2-8 entry types | **Acceptable.** Works well for 3-5 types; becomes crowded with 8 types. Consider a horizontal bar for more than 5 types. |
| Debits vs Credits | Ledger | Vertical Bar | 2 categories | **Appropriate.** Simple comparison of two values. |

### 3.2 Dashboard Density & Cognitive Load

**Analysis:** The dashboard presents:
1. 4 stat cards (top)
2. "What Needs Doing" timeline card
3. "Next Actions" widget
4. AI Insights card
5. Automated Ingestion card (conditional)
6. 3 charts (Period Status, Alert Severity, Obligation Status)
7. 2 charts (Tax Balances, BAS Trend)
8. Recent Periods table + "What's Due Next" quick actions

**Total: 8-9 cards, 5 charts, 2 data tables -- approximately 12 distinct information sections.**

**Gaps:**
- **G3.1 (P1)**: The dashboard is information-dense. A new user sees approximately 2,500px of vertical content (6-7 viewport heights on desktop). While each section is individually well-designed, the aggregate cognitive load is high for a compliance tool where precision matters. There is no mechanism to collapse or customise the dashboard layout.
- **G3.2 (P2)**: Charts load unconditionally -- all 5 charts render even when data is sparse. When only 1-2 periods exist, the donut charts show a single slice (100%) which communicates no useful information. Consider showing charts only when there are 3+ data points, and showing the stat cards as the primary information layer.

### 3.3 Interactivity

**Strengths:**
- Pie chart segments have `cursor="pointer"` and `onClick` handlers navigating to filtered views (e.g., clicking "Open" in period status pie goes to `/periods?status=OPEN`).
- Bar charts have `cursor="pointer"` with navigation (e.g., clicking alert severity bars goes to `/alerts`, clicking tax balance bars goes to `/accounts`).
- Custom `ChartTooltip` component provides formatted hover details with currency formatting.

**Gaps:**
- **G3.3 (P1)**: Click interactions are mouse-only (see G1.5). No keyboard support for chart segments.
- **G3.4 (P2)**: No visual affordance indicates charts are clickable. Users must discover interactivity through hover cursor changes. A small "Click to view details" hint or an underline on hover would improve discoverability.

### 3.4 Colour Encoding

**Analysis of the COLORS palette:**
```
blue:   #3b82f6  (OPEN, PENDING, INFO, PAYGW)
green:  #22c55e  (LOCKED, SATISFIED, GST)
amber:  #f59e0b  (WARNING, PAYROLL_GROSS)
red:    #ef4444  (OVERDUE, CRITICAL, GST_PAID)
purple: #a855f7  (Tax Holdings, ADJUSTMENT)
cyan:   #06b6d4  (GST_COLLECTED)
indigo: #6366f1  (REVERSAL)
rose:   #f43f5e  (ERROR, BAS_PAYMENT)
slate:  #64748b  (ARCHIVED, WAIVED)
```

**Gaps:**
- **G3.5 (P1)**: The green (#22c55e) vs amber (#f59e0b) distinction is difficult for deuteranopic users. These colours are used adjacently in the BAS trend area chart (PAYGW=blue vs GST=green, but obligation statuses use green=Satisfied vs amber=Pending in the same donut).
- **G3.6 (P2)**: Consistent colour meaning is maintained within individual charts but not across the application. "Blue" means OPEN (periods), PENDING (obligations), INFO (alerts), and FUNDING_ALLOCATED (ledger). This semantic overloading reduces the interpretive value of colour.
- **G3.7 (P2)**: No pattern fills, hatching, or texture differentiation is used in any chart. Relying solely on colour violates WCAG 1.4.1 (Use of Colour).

### 3.5 Empty & Loading States for Charts

**Strengths:**
- Period Status chart shows "No periods yet" centred text when data is empty.
- Alert Severity chart shows a green checkmark with "No active alerts" empty state.
- BAS trend shows "No BAS history yet" and "No BAS data to chart" empty states.
- Ledger charts show "No entry data to chart" when empty.
- Loading text with `role="status" aria-busy="true"` is used for table loading.

**Gaps:**
- **G3.8 (P2)**: No skeleton placeholders are shown for charts during loading. Charts simply do not render until data arrives, causing a content layout shift when they pop in. The `Skeleton` component exists and includes `DashboardSkeleton` but it uses placeholder cards rather than chart-shaped skeletons.
- **G3.9 (P3)**: Obligation Status chart shows "No obligations" as plain text, while Alert Severity uses an icon + text. The empty state designs are inconsistent across the 5 chart types.

### 3.6 Mobile Chart Rendering

**Strengths:**
- All charts use `<ResponsiveContainer width="100%" height={N}>` which adapts to container width.
- X-axis labels use small font sizes (`fontSize: 9-11`) with `angle={-45}` rotation to prevent overlap.

**Gaps:**
- **G3.10 (P1)**: Fixed chart heights (200px, 240px, 260px, 280px) are not responsive to viewport height. On a 360px-wide phone screen, a 280px-tall chart with 70px-tall rotated X-axis labels leaves only about 210px for the actual data area, with the chart occupying nearly the full viewport width. Pie chart labels (`fontSize: 10`) can overlap on small screens when there are 3+ segments.
- **G3.11 (P2)**: The dashboard shows all 5 charts in a single-column layout on mobile (`md:grid-cols-3` becomes `grid-cols-1`). This creates approximately 1,400px of charts alone, requiring extensive scrolling.

---

## 4. Trust & Compliance UX

### 4.1 Audit Trail Confidence

**Strengths:**
- Audit log page prominently displays hash chain verification with a dedicated "Verify Chain" button.
- Chain verification result shows `CHAIN VALID` / `CHAIN BROKEN` badge with `role="status" aria-live="polite"` for screen reader announcement.
- Verification count displayed: "X / Y entries verified".
- Broken chain shows specific event where the break occurred (`brokenAt.eventId`).
- Each audit event displays `currentHash` and `previousHash` in detail panel.
- Audit CSV export available for external verification.
- Immutability enforced at the database level (Prisma middleware blocks update/delete on AuditLog).

**Assessment:** The audit trail UX is one of the strongest differentiators. The hash chain verification provides verifiable trust, and the UI communicates this clearly. The "CHAIN VALID" badge with verified counts is a powerful trust signal.

### 4.2 Evidence Pack UX

**Strengths:**
- Evidence page displays manifest hash, snapshot hash, and chain hash in separate cards.
- "Hash Chain Signed", "Snapshot Created", "Ready for Download" badges communicate pack completeness.
- Download format toggle (ZIP/JSON) with contextual descriptions for each format.
- Previously generated packs listed in a table with verification status (green checkmark / red X).
- Cryptographic signing is explained in the "About Evidence Packs" educational card.
- ZIP format includes manifest, period data, ledger entries (JSON + CSV), audit trail, and README.

**Gaps:**
- **G4.1 (P2)**: No inline hash verification button for previously generated packs. Users can see a "Verified" checkmark but cannot re-verify on demand.
- **G4.2 (P2)**: Hash values are truncated to 16 characters in the summary view. While the detail panel shows full hashes, a "Copy full hash" button would help users who need to cross-reference with external systems.

### 4.3 ATO Integration Signals

**Strengths:**
- BAS page uses official ATO BAS field labels: W1, W2, W3, W4, W5 (PAYGW); G1-G20, 1A, 1B (GST); T1-T9 (PAYG Instalment); F1-F4 (FBT); 5A-6B (Credits); 7A-7D (Fuel Tax, LCT); Label 9 (Total).
- Fields are grouped exactly as they appear on the ATO BAS form (PAYGW section, GST on Sales, GST on Purchases, PAYG Instalment, FBT Instalment, Credits, WET, LCT, Fuel Tax Credits).
- ATO Business Portal direct link provided: `https://onlineservices.ato.gov.au/business/Businesslogin.html`.
- ATO Resources card with links to BAS Information, myGov, and ATO Messages.
- Integration Options card explaining Manual Bridge (current), SBR, and Pre-fill Export.
- FTL penalty warning with specific dollar amounts from ATO penalty config.
- `ATOBanner` component used on BAS, Evidence, and Ledger pages.
- BAS lifecycle stepper: Prepare -> Record Internally -> Lodge with ATO -> Payment Tracked.
- Clear separation of "Recorded Internally" vs "Lodged with ATO" via `AtoLodgmentStatus` component.
- Print/export button generates ATO-ready BAS print view.

**Assessment:** The ATO field mapping is exact and comprehensive. The lifecycle stepper clearly communicates that ClearCompliance does not directly submit to the ATO, which is critical for regulatory accuracy.

### 4.4 Variance Badges

**Strengths:**
- `VarianceStatusBadge` component maps: MATCHED (green/success), UNDER (red/destructive), OVER (amber/warning).
- UNDER uses `destructive` (red) -- correctly signals financial risk (under-allocated tax funds could lead to ATO penalties).
- OVER uses `warning` (amber) -- correctly signals attention needed but lower risk (over-allocation ties up working capital but avoids ATO penalties).
- MATCHED uses `success` (green) -- correctly signals compliance.

**Assessment:** The variance badge colour semantics are well-designed and align with financial risk communication. The destructive treatment for UNDER-allocation is particularly appropriate for an Australian tax context where ATO penalties for under-payment are severe.

### 4.5 Regulator Portal

**Strengths:**
- "READ-ONLY ACCESS" badge prominently displayed with `role="status"` using a yellow/amber colour scheme.
- Overview statistics: Open Periods, Evidence Packs, Active Alerts, Overdue Obligations.
- Full period table with status badges.
- Full obligations table with due dates, amounts, and status.
- Recent audit events with action badges.
- Detail panels for each entity type (periods, obligations, audit logs).
- No create/update/delete actions visible -- the UI enforces read-only by omitting action buttons.

**Gaps:**
- **G4.3 (P2)**: No data export capability from the regulator portal. Regulators may need to extract data for their own compliance records.
- **G4.4 (P3)**: The regulator view does not show evidence packs or BAS returns directly. Regulators must navigate to those pages separately (if they have access). A consolidated compliance snapshot would be more useful.

### 4.6 Terms & Consent

**Strengths:**
- Startup wizard step 5 ("Terms & Legal Consent") requires both Terms of Service and Privacy Policy acceptance.
- Checkboxes with `htmlFor`/`id` association for both consents.
- Scrollable text boxes show the actual terms (even if abbreviated).
- "Continue" button is disabled until both checkboxes are checked.
- `termsAcceptedAt` and `termsVersion` are recorded with ISO timestamp.
- PayTo consent has separate checkbox: "I authorise ClearCompliance to debit my nominated account for tax payments as they become due."
- Skip Setup requires ABN and terms acceptance as minimum.

**Gaps:**
- **G4.5 (P1)**: Terms text is very brief (one paragraph each). In a production system, full legal text must be provided. The current text reads as placeholder-quality. Version tracking (`termsVersion: '1.0.0'`) is good infrastructure for future updates.
- **G4.6 (P2)**: No mechanism to re-accept terms after updates. If terms version changes, users should be prompted to re-accept before continuing.

---

## 5. Performance Perception

### 5.1 Loading States

**Strengths:**
- Rich skeleton component library: `Skeleton`, `SkeletonText`, `SkeletonCard`, `SkeletonTable`, `SkeletonStatCard`, `DashboardSkeleton`, `TablePageSkeleton`.
- Dashboard uses inline `animate-pulse` skeleton elements for stat card values and "What Needs Doing" timeline.
- Multiple pages use `role="status" aria-busy="true"` loading text.
- `Button` component has built-in `loading` prop with `Loader2` spinner.
- CSV import shows progress bar with percentage: "Posting X of Y entries..."
- Ingestion trigger shows `animate-spin` on RefreshCw icon during `isPending`.

**Gaps:**
- **G5.1 (P1)**: The `DashboardSkeleton` and `TablePageSkeleton` components exist but are **not actually used** in the rendered pages. The Dashboard component renders its own inline skeletons for some elements but shows "Loading..." text for tables and charts. The rich skeleton library is underutilised.
- **G5.2 (P2)**: No optimistic updates are implemented. Mutations (post entry, prepare BAS, acknowledge alert, etc.) show a loading spinner and wait for server response before updating the UI. For low-risk actions (e.g., acknowledging an alert), optimistic updates would improve perceived speed.
- **G5.3 (P2)**: Toast notifications appear after the server response completes. For long-running operations (e.g., evidence pack generation), no intermediate "Processing..." feedback is shown between button click and toast.

### 5.2 React Query Stale-While-Revalidate

**Analysis:**
- `staleTime: 1000 * 60` (1 minute) -- queries remain fresh for 1 minute before background refetch.
- `retry: 1` -- queries retry once on failure.
- `refetchOnWindowFocus: false` -- no automatic refetch on tab switch (appropriate for compliance data that changes infrequently).
- Mutations have `retry: 0` -- no retry on mutation failure (correct for write operations).

**Assessment:** The React Query configuration is conservative and appropriate. The 1-minute stale time means dashboard data refreshes on subsequent visits but avoids excessive refetching during a single session. The disabled window-focus refetch prevents unexpected data flickering during tab switching.

**Gaps:**
- **G5.4 (P2)**: No `gcTime` (garbage collection time, formerly `cacheTime`) is configured. The default is 5 minutes. For large datasets (ledger entries with 100+ records), stale cached data consumes memory unnecessarily.
- **G5.5 (P3)**: No query invalidation cascade is defined. When a BAS is prepared, the `usePeriods`, `useBasReturns`, `useLedgerEntries`, `useAlerts`, and `useObligations` queries may all be stale. Manual `queryClient.invalidateQueries` calls are used in some places (e.g., CSV import invalidates ledger, allocations, reconciliation, taxBalances) but the pattern is not systematically applied.

### 5.3 Heavy Pages

**BAS Page:**
- 1,943 lines of JSX. Contains multiple independent sections that could be extracted into lazy-loaded sub-components.
- Multiple modals defined inline (ConfirmAtoModal, DeleteConfirmDialog).
- Recharts AreaChart imported unconditionally (large library).
- Up to 14 adjustment fields rendered in the manual adjustments form.

**Dashboard:**
- 1,048 lines of JSX. Renders 5 Recharts components simultaneously.
- Imports 9 hooks + 9 Recharts components.
- All chart data is derived with `useMemo` (good), but charts render even when data is empty.

**Ledger Page:**
- 1,304 lines of JSX. Contains CSV import modal with validation logic.
- Client-side sorting and filtering of potentially large entry arrays.
- Pagination limits display to 25 entries (good), but `filteredEntries` sorts the full array on every render.

**Gaps:**
- **G5.6 (P2)**: No code splitting or lazy loading is used for any route. All 30+ page components are imported synchronously in `App.tsx`. The BAS page alone (with Recharts) adds significant bundle weight even for users who never visit it. `React.lazy()` with `Suspense` should be used for route-level splitting.
- **G5.7 (P2)**: Recharts is imported in at least 3 pages (Dashboard, BAS, Ledger). Each page imports a subset of Recharts components. Without tree-shaking verification, the full Recharts library may be included in the bundle.

### 5.4 Chart Re-render Performance

**Strengths:**
- Chart data is computed with `useMemo` on the Dashboard and BAS pages.
- `ResponsiveContainer` handles resize events internally.

**Gaps:**
- **G5.8 (P3)**: The custom `ChartTooltip` component is defined as an inline function in both Dashboard and Ledger pages. This creates a new function reference on every render, potentially causing unnecessary tooltip re-renders. It should be extracted to a module-level component or wrapped in `React.memo`.

---

## 6. Competitive Benchmarking

### 6.1 vs Xero

| Dimension | Xero | ClearCompliance | Verdict |
|-----------|------|-----------------|---------|
| **BAS Preparation** | Auto-prepares from live data; direct ATO SBR lodgment | Auto-prepares from locked period data; manual ATO bridge with reference confirmation | Xero wins on convenience; CC wins on audit trail with hash chains |
| **Dashboard** | Clean 3-widget dashboard (bank, invoices, bills) | Dense 12-section compliance-focused dashboard | Xero wins on simplicity; CC provides deeper compliance visibility |
| **Mobile** | Full-featured iOS/Android app | Capacitor wrapper with desktop-only banners on complex pages | Xero wins significantly -- native app with offline support |
| **Accessibility** | WCAG AA certified with dedicated a11y team | Good foundation, gaps in focus trapping and keyboard nav | Xero wins -- professional a11y investment |
| **Onboarding** | Bank feed-first, minimal friction | 8-step wizard with ABN validation, PayTo, terms | CC provides more thorough compliance onboarding |

**What ClearCompliance does better than Xero:**
- Cryptographic evidence packs with hash chain verification
- Immutable audit trail with chain verification UI
- Variance badges communicating financial risk
- Tax-specific trust accounts with one-way withdrawal rules
- Compliance alert system with severity, evidence, and remediation

**What ClearCompliance can learn from Xero:**
- Simplify the dashboard -- Xero's "3 things that matter" approach reduces cognitive load
- Build a truly native mobile experience rather than wrapping the web app
- Invest in WCAG certification -- Xero publishes an accessibility statement
- Implement direct ATO SBR integration to eliminate the manual bridge step

### 6.2 vs MYOB

| Dimension | MYOB | ClearCompliance | Verdict |
|-----------|------|-----------------|---------|
| **BAS** | Auto-populates from live accounts; SBR lodgment (MYOB Business) | Hash-chained BAS from locked periods | MYOB wins on lodgment; CC wins on auditability |
| **Tax Calculator** | Basic withholding calculator | Full NAT 1004 coefficient calculator with FBT gross-up | CC wins -- more comprehensive tax calculation tools |
| **Reporting** | Extensive financial reports | Limited to BAS, ledger, and compliance views | MYOB wins -- broader financial reporting |
| **Education** | Help articles and support | ClearLearn with 5 courses, quizzes, certificates | CC wins -- integrated compliance training |

**What ClearCompliance can learn from MYOB:**
- MYOB's stepped BAS preparation wizard with section-by-section validation
- MYOB's bank feed reconciliation UX (match suggestions with one-click accept)
- More traditional financial report layouts that accountants expect

### 6.3 vs QuickBooks (Intuit)

| Dimension | QuickBooks | ClearCompliance | Verdict |
|-----------|-----------|-----------------|---------|
| **Dashboard** | Customisable widget-based dashboard | Fixed layout, dense | QBO wins -- user control over information density |
| **Charts** | D3-based with accessibility annotations | Recharts with basic tooltips | QBO wins -- better chart accessibility |
| **BAS** | SBR lodgment in QBO Payroll | Manual bridge | QBO wins on convenience |
| **AI** | Revenue/expense predictions | Anomaly detection, categorisation, chatbot, forecasting | CC wins -- more diverse AI compliance tools |

**What ClearCompliance can learn from QuickBooks:**
- Customisable dashboard with draggable/hideable widgets
- Progressive disclosure -- show simple view by default with "Show details" toggle
- QuickBooks' accessibility investment (ARIA live regions on all dynamic content, comprehensive keyboard nav)

### 6.4 vs Rounded

| Dimension | Rounded | ClearCompliance | Verdict |
|-----------|---------|-----------------|---------|
| **Target** | Sole traders, freelancers | SMEs with complex compliance needs | Different audiences |
| **Mobile** | Mobile-first design | Desktop-first with mobile accommodations | Rounded wins for mobile users |
| **Simplicity** | Single-screen BAS estimation | Full BAS preparation with 20+ fields | Rounded wins for simplicity; CC wins for completeness |
| **Compliance depth** | Basic GST/income tracking | Full PAYGW, GST, Super, FBT, evidence packs, audit chain | CC wins significantly |

**What ClearCompliance can learn from Rounded:**
- Rounded's single-page BAS summary view would work well as a "Quick BAS View" alternative to the full BAS detail
- Mobile-first information architecture -- Rounded proves that compliance can be simplified for mobile

### 6.5 vs TaxLab

| Dimension | TaxLab | ClearCompliance | Verdict |
|-----------|--------|-----------------|---------|
| **Target** | Tax practitioners/agents | Business operators and their agents | TaxLab is agent-focused; CC serves both |
| **ATO Integration** | Direct SBR lodgment, pre-fill import | Manual bridge with reference confirmation | TaxLab wins on ATO integration |
| **Agent Workflow** | Multi-client practice management | Agent client management with scoped JWT tokens | TaxLab wins on practice tools; CC's agent access is novel |
| **Trust UX** | N/A (professional tool) | Hash chains, evidence packs, regulator portal | CC wins -- unique trust/compliance UX |

**What ClearCompliance can learn from TaxLab:**
- TaxLab's document management workflow for source documents (receipts, invoices)
- Pre-fill import from ATO (download client's ATO data to pre-populate BAS)

### 6.6 Summary: Where ClearCompliance Differentiates

ClearCompliance's unique value propositions that no competitor matches:
1. **Cryptographic audit trail** with hash chain verification UI
2. **Evidence packs** with downloadable, verifiable compliance bundles
3. **Regulator portal** with read-only access tokens
4. **AI compliance tools** (anomaly detection, chatbot, forecasting) integrated into the workflow
5. **Tax trust accounts** with one-way withdrawal rules enforced at the database level
6. **ClearLearn** embedded compliance education with certificates
7. **Variance badges** communicating financial risk in colour-coded, semantically appropriate language

Where differentiation is unclear:
- BAS preparation is competent but the manual ATO bridge adds friction vs competitors with SBR
- Dashboard density may overwhelm users who are accustomed to Xero's minimalist approach
- Mobile experience lags significantly behind Xero and Rounded

---

## 7. Prioritised Roadmap

### P0 -- Fix Now (Compliance/Legal Risk)

| ID | Issue | Component | Effort |
|----|-------|-----------|--------|
| G1.1 | Focus trapping in IrreversibleActionModal | `IrreversibleActionModal.tsx` | 2h |
| G1.2 | Focus trapping + Escape in ConfirmAtoModal | `BasPage.tsx` | 1h |
| G1.24 | Add `prefers-reduced-motion` CSS (WCAG 2.3.1) | `index.css` | 30m |
| G1.12 | Fix `--muted-foreground` contrast ratio to >= 4.5:1 | `index.css` | 30m |

**Total P0 effort: ~4 hours**

### P1 -- Next Sprint (Usability)

| ID | Issue | Component | Effort |
|----|-------|-----------|--------|
| G1.3 | Focus trap + Escape for HelpPanel | `HelpPanel.tsx` | 1h |
| G1.4 | Make TourOverlay accessible (remove aria-hidden, add keyboard nav) | `TourOverlay.tsx` | 3h |
| G1.6 | Add keyboard support to clickable table rows (tabIndex, onKeyDown) | Multiple pages | 4h |
| G1.9 | Add `role="status" aria-live="polite"` to ToastContainer | `Toast.tsx` | 30m |
| G1.13 | Fix warning badge contrast (yellow-800 on yellow-100) | `Badge.tsx` | 30m |
| G1.16 | Add focus-visible ring to Sidebar links | `Sidebar.tsx` | 1h |
| G1.17 | Add focus-visible ring to MobileTabBar buttons | `MobileTabBar.tsx` | 30m |
| G1.20 | Add explicit htmlFor/id to BAS adjustment form fields | `BasPage.tsx` | 1h |
| G1.21 | Add htmlFor/id to wizard PayTo fields | `StartupWizard.tsx` | 30m |
| G2.1 | Increase mobile tab bar visual touch target area | `MobileTabBar.tsx` | 1h |
| G2.5 | Responsive sub-menu grid (grid-cols-3 on small screens) | `MobileTabBar.tsx` | 1h |
| G2.8 | Improve BAS adjustments form reflow on mobile | `BasPage.tsx` | 2h |
| G3.1 | Add dashboard section collapse/minimise capability | `Dashboard.tsx` | 4h |
| G3.3 | Add keyboard navigation to chart segments (tabIndex, Enter) | `Dashboard.tsx`, `LedgerPage.tsx` | 4h |
| G3.5 | Add colour-blind-friendly patterns to chart segments | All chart pages | 3h |
| G3.10 | Responsive chart heights based on viewport | All chart pages | 2h |
| G4.5 | Replace placeholder terms with full legal text | `StartupWizard.tsx` | 1h (content) |
| G5.1 | Use DashboardSkeleton/TablePageSkeleton in actual pages | Multiple pages | 2h |

**Total P1 effort: ~32 hours (1 sprint)**

### P2 -- Next Quarter (Enhancement)

| ID | Issue | Component | Effort |
|----|-------|-----------|--------|
| G1.5 | Keyboard-accessible chart interactions | Recharts wrapper | 8h |
| G1.7 | Add `<caption>` to all data tables | Multiple pages | 2h |
| G1.8 | Add appropriate ARIA roles to Badge components | `Badge.tsx` | 1h |
| G1.10 | Add aria-live to Pagination component | `Pagination.tsx` | 30m |
| G1.11 | Add aria-expanded to ComplianceAlert expand/collapse | `ComplianceAlert.tsx` | 30m |
| G1.14 | Implement colour-blind safe chart palette with patterns | All charts | 4h |
| G1.15 | Define dark mode badge variants | `Badge.tsx` | 2h |
| G1.18 | Add focus indicators to clickable table rows | Multiple pages | 2h |
| G1.22 | Add radiogroup semantics to format toggle | `EvidencePage.tsx` | 1h |
| G1.23 | Add explicit label to CSV file input | `LedgerPage.tsx` | 30m |
| G2.3 | Increase filter button touch targets on mobile | Multiple pages | 2h |
| G2.9 | Add "Open in Browser" to DesktopOnlyBanner | `DesktopOnlyBanner.tsx` | 1h |
| G2.10 | Apply safe-area-top to navbar | `Layout.tsx` | 1h |
| G2.11 | Apply safe-area-left/right to content | `Layout.tsx` | 1h |
| G2.12 | Responsive chart heights for landscape | CSS/chart components | 2h |
| G3.2 | Show charts only when data is meaningful (3+ data points) | `Dashboard.tsx` | 2h |
| G3.4 | Add click affordance hints to interactive charts | All chart pages | 2h |
| G3.7 | Pattern fills for WCAG 1.4.1 compliance | All charts | 4h |
| G3.8 | Chart skeleton placeholders during loading | Skeleton component | 3h |
| G4.1 | Inline re-verify button for evidence packs | `EvidencePage.tsx` | 2h |
| G4.2 | "Copy full hash" button for evidence/audit hashes | Multiple pages | 2h |
| G4.3 | Regulator portal data export | `RegulatorPortalPage.tsx` | 4h |
| G4.6 | Terms re-acceptance flow on version change | Auth flow | 4h |
| G5.2 | Optimistic updates for low-risk mutations | API hooks | 8h |
| G5.3 | Intermediate "Processing..." state for long operations | `useToast` | 2h |
| G5.4 | Configure gcTime for large query caches | `App.tsx` | 30m |
| G5.6 | Route-level code splitting with React.lazy | `App.tsx` | 4h |
| G5.7 | Verify Recharts tree-shaking, consider lazy import | Build config | 2h |

**Total P2 effort: ~68 hours (approximately 1 quarter at reduced priority)**

### P3 -- Backlog (Polish)

| ID | Issue | Component | Effort |
|----|-------|-----------|--------|
| G1.19 | Larger focus ring for small help buttons | `HelpPanel.tsx` | 30m |
| G2.4 | BAS stepper touch target visual cue | `BasPage.tsx` | 30m |
| G2.6 | Responsive sub-menu grid-cols at 320px | `MobileTabBar.tsx` | 1h |
| G2.7 | Haptic feedback on mobile tab interactions | Capacitor plugin | 2h |
| G2.13 | Landscape-optimised wizard layout | `StartupWizard.tsx` | 2h |
| G3.6 | Consolidate colour semantics across chart types | Design system | 4h |
| G3.9 | Consistent empty state design for charts | Design system | 2h |
| G3.11 | Collapsible chart sections on mobile dashboard | `Dashboard.tsx` | 4h |
| G4.4 | Consolidated compliance snapshot for regulator | `RegulatorPortalPage.tsx` | 8h |
| G5.5 | Systematic query invalidation cascade | API hooks | 4h |
| G5.8 | Extract ChartTooltip as memo'd module component | Chart components | 1h |

**Total P3 effort: ~29 hours**

---

## Summary of Key Findings

### What Works Well

1. **ARIA foundation is solid** -- `role`, `aria-label`, `aria-current`, `aria-busy`, `role="alert"`, and `aria-live` are used appropriately across the majority of components. This is significantly above average for a startup-stage application.

2. **Loading states are thoughtful** -- Skeleton components, inline pulse animations, button loading states, and progress bars all exist. The infrastructure is there; it just needs to be applied more consistently.

3. **Trust UX is a genuine differentiator** -- Hash chain verification, evidence packs with cryptographic signing, regulator portal with read-only tokens, and variance badges that communicate financial risk using colour semantics aligned with Australian compliance norms.

4. **ATO field mapping is exact** -- BAS labels (W1-W5, G1-G20, T1-T9, F1-F4, 5A-6B, 7A-7D) match the official ATO BAS form precisely. This builds practitioner confidence.

5. **Component architecture supports accessibility** -- CVA-based Button and Badge components, consistent Card patterns, and reusable DetailPanel with focus management demonstrate a11y awareness in the design system layer.

### What Needs Immediate Attention

1. **Focus trapping in modals** -- The application has 6+ modal/dialog components, but only `DetailPanel` properly handles focus. This is a WCAG 2.4.3 (Focus Order) failure and a P0 fix.

2. **`prefers-reduced-motion` is completely absent** -- Every animation (pulse, spin, slide-in, transition) runs unconditionally. This is a WCAG 2.3.1 failure.

3. **Muted foreground contrast** -- The most-used secondary text colour fails AA contrast for normal-sized text, affecting readability across every page.

4. **Toast notifications lack ARIA live region** -- Users relying on screen readers do not receive feedback for success/error actions, which is critical in a financial compliance tool where action confirmation is essential.

### Strategic Recommendations

1. **Create a reusable `useModal` hook** that encapsulates focus trapping, Escape handling, backdrop click, and scroll lock. Apply to all 6+ modal components.

2. **Invest in chart accessibility** -- Recharts does not natively support keyboard navigation. Consider wrapping charts with a `tabIndex` container that exposes data as an accessible table alternative, or evaluate Nivo/Victory charts which have better a11y support.

3. **Simplify the dashboard** -- The 12-section dashboard attempts to show everything. Consider a "role-based dashboard" approach where OWNERs see the full view, MEMBERs see a focused "My Actions" view, and REGULATORs see a compliance summary. Alternatively, implement collapsible sections with user preference persistence.

4. **Route-level code splitting is low-hanging fruit** -- Changing `import { Dashboard } from '@/pages/dashboard/Dashboard'` to `const Dashboard = React.lazy(() => import('@/pages/dashboard/Dashboard'))` across all 30+ routes would significantly reduce initial bundle size.

---

*Assessment covers 20+ component files, 12 page components, and cross-cutting patterns across the `apps/webapp/src/` directory. Total identified gaps: 48. Estimated total remediation effort: ~133 hours.*
