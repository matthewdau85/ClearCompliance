# App Design Assessment — ClearCompliance APGMS v1.41.0

**Date**: 25 February 2026
**Assessor perspective**: Product/UX Designer evaluating a compliance SaaS platform targeting BAS agents who serve Australian SMEs.
**Scope**: Visual design, information architecture, component system, accessibility, mobile UX, brand identity.

---

## Overall Impression

This is a **well-engineered compliance platform** built with a solid component system (shadcn/ui-inspired, Tailwind CSS, Recharts). The design is functional and consistent. However, it reads as **developer-designed** rather than **designer-led** — the bones are strong, but the visual identity, emotional design, and information architecture need work before it's client-ready.

**Design maturity**: 6/10 — Functional and consistent, but lacks the visual polish and brand identity that builds trust in a financial/compliance product.

---

## What's Working Well

### 1. Component consistency
Card/Button/Badge primitives are well-defined with proper variants (6 button variants, 4 sizes, 6 badge variants + 4 domain-specific status badges). Every page uses the same building blocks. This is better than most early-stage apps.

### 2. Progressive disclosure
The startup wizard gates advanced nav items. Simplified navigation toggle exists. Role-based visibility is implemented across 4 nav groups and 22 items. This prevents overwhelm for new users and scales complexity with user maturity.

### 3. Accessibility (WCAG 2.1 AA)
Genuinely strong and rare at this stage:
- Focus traps in all modals (`useFocusTrap` hook)
- ARIA labels, roles, and live regions throughout
- 44px minimum touch targets on mobile (WCAG 2.5.5)
- Keyboard navigation with visible focus rings
- Skip-to-content link
- Screen reader support with semantic HTML
- `AccessibleChart` wrapper for data visualisations

### 4. Mobile-first responsive design
Bottom tab bar (not hamburger), pull-to-refresh, safe area insets (iOS notch, Android nav bar), collapsing grids, sidebar-to-drawer conversion. The mobile experience is **designed**, not just responsive.

### 5. Dark mode
Full class-based dark mode with proper HSL colour token inversion. System preference detection with user override (Light/Dark/System). Not just "add opacity" — actual design tokens for dark.

### 6. Status communication
Badges for every domain state (period, BAS, integration, obligation, reconciliation). Colour-coded severity (critical/error/warning/info). Contextual banners for mode (demo, offline, read-only, re-engagement, session expiry).

---

## Critical Design Issues

### 1. No visual brand identity

The platform uses raw Tailwind defaults — navy primary (`hsl(222.2 84% 11.2%)`), gray secondary. There's no distinctive colour palette, no brand gradient, no visual signature. Every shadcn/ui starter template looks identical to this.

For a **financial compliance product**, brand identity is trust. BAS agents evaluating this will unconsciously compare it to Xero (distinctive teal), MYOB (purple), and QuickBooks (green). ClearCompliance currently has no visual identity to remember.

**Recommendation**: Define 1-2 brand colours beyond the Tailwind defaults. Even something as simple as a signature teal or emerald accent would differentiate. Apply it to the navbar, primary buttons, and dashboard stat cards. The logo exists — extend its palette into the UI.

### 2. Settings page is a single-scroll wall

15+ cards in a single vertical scroll: Organisation details, user profile, data mode toggle, MFA, feature toggles, ingestion config (frequency select + 9 tax type checkboxes), financial year rules (5+ plugin buttons with rate displays), payments, desktop settings, navigation, appearance, app info, and demo data management.

This is the worst UX anti-pattern in the app. No user can find what they need without scrolling 20+ times.

**Recommendation**: Tab-based Settings page with 4-5 groups: Organisation, Account & Security, Features & Automation, Appearance, Developer/Demo. Each tab loads only its section.

### 3. Dashboard information density

4 stat cards + "What Needs Doing" panel + 4-5 charts (pie for period status, pie for alert severity, bar for tax balances, pie for obligations, area for BAS trends) + forecast section + anomaly alerts + next actions widget. On desktop: ~6-8 scrolls. On mobile: 12-15.

The dashboard tries to be everything — status overview, action list, trend viewer, and anomaly detector. New users don't know where to look.

**Recommendation**: The "What Needs Doing" panel is the killer feature — it tells users what to do right now. Elevate it. Move charts to a "Trends" tab or collapsible section. The dashboard should answer one question: **"What do I need to do today?"** Everything else is secondary.

### 4. Typography lacks hierarchy depth

Page titles are `text-3xl font-bold` (~30px). Card titles are `text-2xl font-semibold` (~26px). Body text is `text-sm` (~14px). There's a significant jump from headings to body text with very little in between. Section headers within cards, labels, and supporting text all blur together at `text-sm`.

**Recommendation**: Add a `text-base font-medium` tier for section headers within cards. Use `text-sm text-muted-foreground` for metadata/timestamps to differentiate from `text-sm` primary body text. Consider a slightly larger base font (15px) — compliance content is dense and readability matters.

### 5. Native HTML form inputs

Settings and BAS pages use raw `<select>` and `<input>` elements with minimal styling (`rounded-md border bg-background px-3 py-2`). These look noticeably different from the polished Button/Card components. The inconsistency undermines perceived quality.

**Recommendation**: Create `Input`, `Select`, and `Textarea` UI primitives with the same CVA (class-variance-authority) pattern as Button. Consistent focus rings, hover states, error states, and disabled states.

---

## Medium-Priority Issues

### 6. Chart styling is generic Recharts defaults
The Recharts tooltips, legends, and axes use default styling. Custom `ChartTooltip` exists but the charts themselves don't feel integrated into the design system. Axis labels, gridlines, and legend positioning look like a tutorial project.

**Recommendation**: Muted gridlines (`stroke: var(--border)`), rounded bar corners, branded colour ramp instead of rainbow palette. Consistent tooltip card styling.

### 7. Empty states are inconsistent
Some pages show "No data yet" text, others show dashed border boxes, others show nothing. Empty states are the first thing a new user sees.

**Recommendation**: Design a single `EmptyState` component with icon + heading + description + CTA button. Apply consistently across all pages.

### 8. Modal widths vary
`max-w-lg`, `max-w-xl`, `max-w-2xl` used across different modals. ProductionTransitionWizard, ConnectorConnectModal, IrreversibleActionModal, and AccountMappingModal all have different widths and internal spacing.

**Recommendation**: Standardise on 2-3 modal sizes (sm: `max-w-md`, md: `max-w-lg`, lg: `max-w-2xl`) with consistent internal padding.

### 9. Card hover states are inconsistent
Dashboard stat cards have `hover:shadow-md hover:ring-1` effects. Integration cards have `hover:bg-muted/50`. Most cards have no hover state. Clickable vs. non-clickable cards are not visually distinguishable until interaction.

**Recommendation**: Add `cursor-pointer` + consistent hover state to all clickable cards. Non-clickable cards should have no hover effect. Consider a subtle `hover:border-primary/30` for interactive cards.

### 10. No shared DataTable component
Pages like Ledger, Audit, and Evidence show tabular data but each builds its own table markup. This leads to inconsistent column widths, sort indicators, and responsive behaviour.

**Recommendation**: Create a shared `DataTable` component with sort, filter, pagination, and responsive stacking. Apply to Ledger, Audit, Evidence, and BAS returns.

---

## Low-Priority Polish Items

### 11. Sidebar icon density
22 nav items across 4 groups. When collapsed to icon-only mode, 22 icons are hard to distinguish at a glance.

**Recommendation**: Badge counts on Alerts/Obligations icons. Consider reducing icon-only mode to top-5 favourites with a "more" overflow.

### 12. No micro-interactions on state changes
When a BAS return moves from DRAFT to LODGED, or a period locks, there's no visual celebration or confirmation animation. In compliance, users need to feel confident an action completed.

**Recommendation**: Brief checkmark animation or colour transition on successful state changes. A confetti moment for first BAS lodgment.

### 13. "What Needs Doing" panel visual weight
Uses `border-2 border-primary/20`, which is subtle and doesn't clearly distinguish it from surrounding cards.

**Recommendation**: Left-border accent stripe (`border-l-4 border-primary`) or slightly different background tint to make it the obvious focal point.

### 14. No onboarding empty-dashboard state
Brand new users see empty stat cards (0, 0, 0, 0) and empty charts. This is the critical first impression moment.

**Recommendation**: Dedicated "Welcome" dashboard state with illustration and setup CTA that appears before wizard completion.

### 15. Footer is minimal
Just `LegalDisclaimer compact`. For a compliance product, the footer should reinforce trust.

**Recommendation**: Add version number, security badge, last data sync timestamp, and support link to footer.

---

## Design System Inventory

### Current Components
| Component | Variants | Sizes | Status |
|-----------|----------|-------|--------|
| Button | 6 (default, destructive, outline, secondary, ghost, link) | 4 (sm, default, lg, icon) | Complete |
| Card | 5 sub-components (Card, Header, Title, Description, Content, Footer) | - | Complete |
| Badge | 6 generic + 4 domain-specific status badges | - | Complete |
| Breadcrumb | Auto-generated from route | - | Complete |
| Pagination | Previous/Next with page indicator | - | Complete |
| AccessibleChart | Recharts wrapper | - | Complete |
| Toast | 4 types (success, error, warning, info) | - | Complete |

### Missing Components
| Component | Impact | Pages Affected |
|-----------|--------|----------------|
| Input | High | Settings, BAS, Wizard, all forms |
| Select | High | Settings, BAS, Integrations |
| Textarea | Medium | AI chat, notes |
| DataTable | Medium | Ledger, Audit, Evidence, BAS |
| EmptyState | Medium | All pages |
| Modal (standardised sizes) | Low-Medium | All modals |
| Tabs | Medium | Settings (critical for refactor) |

---

## Implementation Plan

### Phase 1: Foundation (4-6 hours) — Highest Impact

| # | Task | Effort | Impact | Files |
|---|------|--------|--------|-------|
| 1.1 | **Define brand colour palette** — Choose 1-2 accent colours from logo. Update CSS variables in `index.css`. Apply to `--primary`, navbar background, stat card icons. | 1h | High | `index.css` |
| 1.2 | **Create Input/Select/Textarea primitives** — CVA-based with variants (default, error), sizes (sm, default, lg), focus/hover/disabled states. | 2h | High | New: `components/ui/Input.tsx`, `Select.tsx`, `Textarea.tsx` |
| 1.3 | **Create Tabs component** — Simple tab bar with active indicator. Needed for Settings refactor. | 1h | High | New: `components/ui/Tabs.tsx` |
| 1.4 | **Refactor Settings into tabs** — Organisation / Account & Security / Features & Automation / Appearance / Developer. Move existing cards into tab panels. Replace native inputs with new Input/Select primitives. | 2h | High | `pages/settings/SettingsPage.tsx` |

### Phase 2: Dashboard & Empty States (3-4 hours) — Medium-High Impact

| # | Task | Effort | Impact | Files |
|---|------|--------|--------|-------|
| 2.1 | **Create EmptyState component** — Icon + heading + description + optional CTA button. 2 variants: page-level (large) and card-level (compact). | 1h | Medium | New: `components/shared/EmptyState.tsx` |
| 2.2 | **Dashboard focus mode** — Move charts into collapsible "Trends & Analytics" section (collapsed by default). Elevate "What Needs Doing" with `border-l-4 border-primary` accent. Add welcome state for pre-wizard users. | 2h | Medium-High | `pages/dashboard/Dashboard.tsx` |
| 2.3 | **Apply EmptyState to key pages** — Dashboard, Integrations, Ledger, Alerts, Obligations. Replace ad-hoc empty text with consistent component. | 1h | Medium | 5-6 page files |

### Phase 3: Visual Polish (3-4 hours) — Medium Impact

| # | Task | Effort | Impact | Files |
|---|------|--------|--------|-------|
| 3.1 | **Chart theming** — Muted gridlines matching `--border`, brand colour ramp, rounded bar corners, consistent tooltip styling. | 1.5h | Medium | `Dashboard.tsx`, `AccessibleChart.tsx`, chart pages |
| 3.2 | **Standardise modal sizes** — Define sm/md/lg constants. Apply to all modals. Consistent internal padding. | 1h | Low-Medium | All modal components (~8 files) |
| 3.3 | **Card interaction states** — Add `cursor-pointer` + `hover:border-primary/30` to clickable cards. Remove hover from static cards. | 0.5h | Low-Medium | Dashboard, Integrations, Obligations |
| 3.4 | **Success micro-animations** — CSS keyframe for checkmark pulse on period lock, BAS lodge, payment confirmation. | 1h | Low | `index.css`, action handlers |

### Phase 4: Data & Navigation (3-4 hours) — Medium Impact

| # | Task | Effort | Impact | Files |
|---|------|--------|--------|-------|
| 4.1 | **Create DataTable component** — Sortable columns, pagination integration, responsive stacking (cards on mobile). | 3h | Medium | New: `components/ui/DataTable.tsx` |
| 4.2 | **Apply DataTable** to Ledger, Audit, Evidence pages. Replace custom table markup. | 1h | Medium | 3 page files |
| 4.3 | **Sidebar badge counts** — Show unread alert count and overdue obligation count on sidebar icons. | 0.5h | Low | `Sidebar.tsx` |
| 4.4 | **Footer enhancement** — Version, last sync time, support link. | 0.5h | Low | `Layout.tsx` |

### Total Estimated Effort: 13-18 hours across 4 phases

### Priority Execution Order
1. **Phase 1** first — brand identity + Settings tabs are the two highest-impact changes
2. **Phase 2** next — dashboard focus and empty states improve first-impression
3. **Phases 3-4** can be done in any order as polish passes

---

## Comparison: Current vs. Target State

| Aspect | Current (v1.41.0) | Target (post-implementation) |
|--------|-------------------|------------------------------|
| Brand identity | Generic shadcn/ui defaults | Distinctive colour palette matching logo |
| Settings UX | 15+ cards, single scroll | 5-tab organised layout |
| Dashboard | Everything-at-once | Focused "What Needs Doing" + collapsible analytics |
| Form inputs | Native HTML styling | Polished CVA-based Input/Select primitives |
| Empty states | Inconsistent ad-hoc text | Unified EmptyState component |
| Charts | Default Recharts styling | Themed, branded, muted gridlines |
| Tables | Per-page custom markup | Shared DataTable with sort/filter |
| Modals | Varying widths/padding | 3 standardised sizes |
| Card interactions | Inconsistent hover states | Clear clickable vs. static distinction |
| State transitions | No visual feedback | Micro-animations on key actions |

---

## Assessor Verdict

The engineering quality is **ahead of the design quality**. The component system, accessibility, mobile support, and progressive disclosure are strong foundations that most early-stage apps lack. The platform is functional and consistent — it just doesn't look like something a BAS agent would trust with their clients' compliance data. Not because it isn't capable, but because it doesn't **look** capable.

With Phase 1 alone (4-6 hours), the platform moves from "works but generic" to "has a professional identity." With all 4 phases (~15 hours), it moves from 6/10 to 8/10 design maturity — competitive with commercial SaaS products in the Australian compliance space.

The good news: the architecture supports all of these changes. Tailwind tokens are centralised, the component system is composable, and the layout is well-structured. None of these recommendations require architectural changes — they're all incremental polish on strong foundations.
