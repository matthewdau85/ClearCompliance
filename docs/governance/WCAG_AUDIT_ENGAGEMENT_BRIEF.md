# WCAG 2.2 AA Audit -- Engagement Brief

> **Classification:** Internal -- Ready for External Distribution

**Document ID:** WCAG-EB-001
**Version:** 1.0
**Date:** 28 February 2026
**Prepared by:** ClearCompliance Pty Ltd
**Status:** Ready for Distribution to Vendors

---

## 1. Purpose

ClearCompliance seeks to engage a qualified accessibility specialist to conduct an independent audit of the APGMS webapp against the Web Content Accessibility Guidelines (WCAG) 2.2 Level AA. The objective is to achieve a verified WCAG 2.2 AA conformance statement prior to the platform's production launch.

This engagement supports:
- Disability Discrimination Act 1992 (Cth) compliance obligations
- Australian Government Digital Service Standard alignment
- ClearCompliance's commitment to inclusive design for all users, including BAS agents and SMB operators who may have disabilities

---

## 2. Platform Overview

### 2.1 Application Architecture

| Component | Technology | Notes |
|-----------|------------|-------|
| Framework | React 18 + TypeScript | Single-page application with client-side routing |
| Styling | Tailwind CSS | Utility-first CSS; custom colour palette; responsive design |
| Build | Vite | Development and production builds |
| State | React Context + custom hooks | AuthContext, TenantContext, ThemeContext |
| Routing | React Router v6 | BrowserRouter (web/desktop), HashRouter (mobile/Capacitor) |
| Charts | Recharts | Data visualisation for dashboards and reports |
| Forms | Controlled components with Zod validation | Form validation with inline error messages |

### 2.2 Current Accessibility Implementation

ClearCompliance has implemented accessibility features as part of its development process. The current state represents a good-faith engineering effort that has not been independently validated.

| Feature | Implementation | Notes |
|---------|---------------|-------|
| **Semantic HTML** | Consistent use of `<nav>`, `<main>`, `<header>`, `<footer>`, `<section>`, `<article>`, `<table>`, `<form>` | Engineering standard; not independently audited |
| **ARIA labels** | 471 `aria-label` annotations across the webapp codebase | Applied to interactive elements, navigation, icons, and data visualisations |
| **ContextualTooltip** | Custom tooltip component with `aria-describedby` linking | Used throughout the application for field-level help and contextual information |
| **AccessibleChart** | Custom chart wrapper component providing text alternatives for Recharts visualisations | Provides tabular data alternative and screen-reader-friendly descriptions |
| **Skip link** | "Skip to main content" link on page load | Implemented in the application shell |
| **Focus management** | Programmatic focus management on route changes and modal open/close | React Router integration for SPA navigation |
| **Form validation** | Inline error messages with `aria-invalid` and `aria-describedby` associations | Zod-validated forms with accessible error announcement |
| **Keyboard navigation** | Tab order management; Enter/Space activation; Escape to close modals and dropdowns | Standard keyboard interaction patterns |
| **Colour contrast** | Tailwind CSS colour palette selected for contrast compliance | Not independently verified; amber warning text on white backgrounds is a known concern |
| **Responsive design** | Mobile-first responsive layout; compact navbar (h-14 mobile, h-28 desktop) | Tested at common breakpoints; not tested with screen magnification tools |
| **Safe areas** | CSS custom properties for mobile safe areas (--sat, --sab, --sal, --sar) | Capacitor mobile app support |

### 2.3 Known Accessibility Concerns

The following areas have been identified internally as requiring attention. The external audit should specifically address these.

| Concern | Description | Potential WCAG Criterion |
|---------|-------------|-------------------------|
| **Amber warning text** | Warning states use amber/yellow text (#D97706 or similar) on white backgrounds, which may not meet 4.5:1 contrast ratio for normal text | 1.4.3 Contrast (Minimum) |
| **Data-heavy tables** | Ledger and BAS tables contain many columns; complex header relationships may not be properly associated | 1.3.1 Info and Relationships |
| **Chart accessibility** | AccessibleChart provides text alternatives, but the quality and completeness of those alternatives needs validation | 1.1.1 Non-text Content |
| **Wizard flow** | 8-step Production Transition Wizard uses step indicators that may not communicate progress to screen readers | 1.3.1 Info and Relationships; 4.1.3 Status Messages |
| **Dynamic content** | AI chatbot responses, real-time sync status, and notification toasts may not use ARIA live regions correctly | 4.1.3 Status Messages |
| **PDF evidence packs** | Generated PDF evidence packs may not be accessible (tagged PDF, reading order, alternative text) | Not directly WCAG (but relevant to DDA compliance) |
| **Mobile bottom tab bar** | Custom MobileTabBar component needs validation for screen reader compatibility and touch target sizing | 2.5.8 Target Size (Minimum) -- WCAG 2.2 |

---

## 3. Scope of Audit

### 3.1 In Scope

| Area | Pages / Components | Priority |
|------|-------------------|----------|
| **Dashboard** | Home dashboard with summary cards, charts, compliance status indicators | High |
| **Ledger** | General ledger with sortable, filterable data table; account detail modals; entry creation forms | High |
| **BAS Management** | BAS list, BAS detail with G-field breakdown, BAS adjustments form, BAS lodgment workflow | High |
| **Period Management** | Period list, period detail with status transitions (OPEN/LOCKED/ARCHIVED), period snapshot comparison | High |
| **Reconciliation** | Reconciliation dashboard, discrepancy tables, allocation management | High |
| **Authentication** | Login, signup, password reset, MFA setup (TOTP QR code, WebAuthn), refresh token handling | High |
| **Onboarding Wizard** | 8-step Production Transition Wizard (Welcome, Connect, Auto-Ingest, PayTo Setup, Education, Ready + 2 additional steps) | High |
| **Payment Management** | PayTo agreements, outbound payments, trust account summary, payment history | Medium |
| **Settings** | Organisation settings, user profile, role management, connector configuration, data mode toggle | Medium |
| **AI Features** | Compliance chatbot interface, anomaly alerts, BAS forecast display, NL search | Medium |
| **ClearLearn** | Course listing, lesson viewer, progress tracking, certificate display | Medium |
| **Evidence Packs** | Evidence pack listing, pack detail, download interface | Medium |
| **Reports** | Compliance reports, security metrics, audit log viewer | Medium |
| **Navigation** | Top navbar, sidebar, breadcrumbs, mobile bottom tab bar, skip link | High |
| **Common Components** | Modals, dropdowns, tooltips (ContextualTooltip), toasts, loading states, empty states, error boundaries | High |
| **Responsive Views** | All above pages tested at mobile (375px), tablet (768px), and desktop (1280px) breakpoints | Medium |
| **PDF Evidence Packs** | Accessibility of generated PDF documents (tagged PDF, reading order) | Low |

### 3.2 Out of Scope

| Exclusion | Rationale |
|-----------|-----------|
| API (backend) | Backend accessibility is not applicable; API responses are consumed by the webapp |
| Electron desktop shell | Chrome-based; webapp audit covers the rendered content; Electron menu bar is standard |
| Native mobile components | Capacitor wrapper uses the same webapp; native components (status bar, splash screen) are platform-standard |
| Third-party embedded content | External iframes or embedded content from third parties (none currently present) |

### 3.3 Conformance Target

| Standard | Level | Notes |
|----------|-------|-------|
| **WCAG 2.2** | **Level AA** | All Level A and Level AA success criteria |
| WCAG 2.2 Level AAA | Informational only | Note any AAA failures observed during testing, but AAA conformance is not required |

---

## 4. Two-Phase Approach

### Phase 1 -- Automated Testing (Internal)

ClearCompliance will conduct automated accessibility testing using axe-core integrated into the CI/CD pipeline prior to the external audit.

| Activity | Tool | Timeline |
|----------|------|----------|
| Integrate axe-core into Vitest test suite | @axe-core/react, vitest-axe | Pre-audit (1 week) |
| Run automated scan on all 50+ pages | axe-core CLI | Pre-audit |
| Remediate all automatically detectable violations | Engineering team | Pre-audit (1-2 weeks) |
| Provide automated scan results to external auditor | N/A | Delivered with engagement materials |

**Purpose:** Automated testing catches approximately 30-40% of WCAG issues (primarily contrast, missing alt text, form label associations, ARIA attribute validity). By resolving these before the external audit, the manual audit can focus on the remaining issues that require human judgment: keyboard interaction quality, screen reader experience, cognitive accessibility, and complex widget behaviour.

### Phase 2 -- External Manual Audit

The external audit firm conducts a comprehensive manual audit covering all WCAG 2.2 Level AA success criteria.

| Activity | Methodology | Timeline |
|----------|-------------|----------|
| **Screen reader testing** | NVDA (Windows), VoiceOver (macOS/iOS), TalkBack (Android) | During audit |
| **Keyboard-only navigation** | All pages navigable without mouse; focus visible; no keyboard traps | During audit |
| **Magnification testing** | 200% and 400% zoom; reflow at 320px CSS width | During audit |
| **Colour and contrast** | Automated + manual verification of all text, icons, and interactive element boundaries | During audit |
| **Cognitive accessibility** | Form error recovery, consistent navigation, predictable behaviour | During audit |
| **Complex widget testing** | Data tables, charts, modals, dropdowns, wizard steps, chatbot interface | During audit |

---

## 5. Vendor Requirements

### 5.1 Mandatory Requirements

| Requirement | Detail |
|-------------|--------|
| **Accessibility expertise** | Demonstrated expertise in WCAG 2.2 auditing; familiarity with Level AA success criteria including new 2.2 criteria (2.4.11 Focus Not Obscured, 2.4.13 Focus Appearance, 2.5.7 Dragging Movements, 2.5.8 Target Size, 3.2.6 Consistent Help, 3.3.7 Redundant Entry) |
| **Auditor qualifications** | Auditors should hold relevant certifications such as IAAP CPAC (Certified Professional in Accessibility Core Competencies), IAAP WAS (Web Accessibility Specialist), or equivalent demonstrated experience |
| **Assistive technology proficiency** | Testing must include NVDA, VoiceOver, and at least one mobile screen reader |
| **React SPA experience** | Experience auditing React single-page applications, including client-side routing and dynamic content updates |
| **Australian presence** | Firm must be registered and operating in Australia |

### 5.2 Desirable Requirements

| Requirement | Detail |
|-------------|--------|
| Experience with financial/compliance applications | Understanding of data table accessibility challenges in financial contexts |
| Experience with Tailwind CSS applications | Familiarity with utility-first CSS and common accessibility patterns/anti-patterns |
| PDF accessibility expertise | Ability to assess generated PDF documents for accessibility |
| Remediation support | Willingness to provide hands-on remediation guidance or code-level suggestions |
| Lived experience of disability | Auditors or testers with personal experience using assistive technology |

---

## 6. Vendor Shortlist

| Firm | Location | Key Capabilities | Notes |
|------|----------|-----------------|-------|
| **Intopia** | Melbourne, VIC | Australia's leading accessibility specialist; WCAG auditing, training, and remediation consulting; extensive experience with Australian government and enterprise clients | Founded by accessibility practitioners; strong technical depth |
| **Access iQ** (Media Access Australia) | Sydney, NSW | WCAG conformance auditing; accessibility certification; training and consulting; government and enterprise clients | Part of Media Access Australia; established reputation |
| **Vision Australia Digital Access** | Melbourne, VIC | WCAG auditing and testing by people with vision impairment; usability testing with assistive technology users; consulting and training | Unique perspective from auditors who are daily assistive technology users |

---

## 7. Special Testing Areas

The following areas require specific attention beyond standard WCAG testing.

### 7.1 Data Tables

The platform contains complex data tables throughout the ledger, BAS, reconciliation, and payment management pages.

| Concern | Detail |
|---------|--------|
| Column count | Ledger tables may have 8+ columns; BAS detail tables have 20+ fields |
| Sortable columns | Click-to-sort headers need accessible sort direction indicators |
| Filterable content | Dropdown and text filters above tables need association with the table they control |
| Expandable rows | Some tables support row expansion for detail views |
| Pagination | Tables with many rows use pagination controls |
| Empty states | Tables with no data display empty state messages |
| Responsive behaviour | Tables use horizontal scroll on mobile; "DesktopOnlyBanner" shown on complex pages in mobile view |

### 7.2 Chart Accessibility

| Chart Type | Usage | Current Accessible Alternative |
|------------|-------|-------------------------------|
| Line chart | BAS trend over time, forecast projections | AccessibleChart component provides tabular alternative |
| Bar chart | Tax type breakdown, period comparison | AccessibleChart component provides tabular alternative |
| Pie/donut chart | Tax composition, payment status distribution | AccessibleChart component provides tabular alternative |
| Dashboard summary cards | Key metrics with trend indicators | Text content with ARIA labels |

The audit should assess whether the AccessibleChart alternatives are sufficient or whether additional approaches are needed (e.g., sonification, more detailed descriptions).

### 7.3 Form Validation

| Pattern | Implementation |
|---------|---------------|
| Inline validation | Zod schema validation with error messages displayed adjacent to the field |
| Error association | `aria-invalid="true"` and `aria-describedby` pointing to error message element |
| Focus on error | Focus moves to first invalid field on form submission |
| Success confirmation | Toast notification on successful form submission |

### 7.4 Colour Contrast

| Concern | Specific Instance |
|---------|------------------|
| Amber warning text | Warning states across the application use amber text (#D97706) on white (#FFFFFF) background -- contrast ratio approximately 3.13:1, below 4.5:1 minimum |
| Status badges | Various status indicators (OPEN, LOCKED, ARCHIVED, PENDING, ACTIVE) use coloured badges; colour should not be the sole differentiator |
| Chart colours | Multi-series charts use colour to distinguish data series; patterns or labels may be needed |
| Disabled states | Disabled buttons and inputs may have insufficient contrast |

---

## 8. Budget

| Component | Estimated Range |
|-----------|----------------|
| WCAG 2.2 AA conformance audit (50+ pages) | $4,000 -- $8,000 |
| PDF evidence pack accessibility review | $500 -- $1,000 |
| Remediation consultation (optional, 2-4 hours) | $500 -- $1,000 |
| **Total** | **$5,000 -- $10,000** |

ClearCompliance prefers a fixed-fee engagement. Proposals with hourly pricing must include a maximum cap.

---

## 9. Timeline

| Phase | Duration | Activities |
|-------|----------|-----------|
| **Internal automated testing (Phase 1)** | 2 weeks (pre-engagement) | axe-core integration; automated violation remediation |
| **Engagement kick-off** | 1 day | Provide access to staging environment; briefing call on platform structure and known concerns |
| **External audit (Phase 2)** | 2--3 weeks | Manual testing against all WCAG 2.2 Level AA criteria; assistive technology testing; responsive testing |
| **Draft report delivery** | Within 1 week of audit completion | Draft conformance report with findings |
| **ClearCompliance review** | 3--5 days | Review draft for factual accuracy of platform descriptions |
| **Final report delivery** | Within 1 week of review feedback | Final conformance report |
| **Remediation period** | 2--4 weeks | ClearCompliance addresses findings |
| **Re-assessment (optional)** | 1 week | Vendor verifies remediation of Critical and Major findings |

**Target engagement:** Q2 2026, following penetration test engagement.

---

## 10. Expected Deliverables

### 10.1 WCAG 2.2 AA Conformance Report

| Section | Content |
|---------|---------|
| **Executive summary** | Overall conformance status; count of findings by severity; key areas of strength and weakness |
| **Methodology** | Testing tools and assistive technologies used; browsers and devices tested; testing approach |
| **Success criteria assessment** | Each WCAG 2.2 Level A and Level AA success criterion assessed as: Supports / Partially Supports / Does Not Support / Not Applicable |
| **Findings** | Each finding includes: affected success criterion; severity (Critical / Major / Minor); affected page(s) and component(s); description with screenshots; specific remediation guidance with code examples where applicable |
| **Positive observations** | Accessibility features that are well-implemented (e.g., skip link, ARIA labels, keyboard navigation) |
| **Prioritised remediation roadmap** | Findings ordered by severity and user impact; effort estimates where possible |

### 10.2 Finding Severity Classification

| Severity | Definition | Example |
|----------|-----------|---------|
| **Critical** | Prevents access to core functionality for assistive technology users | Form cannot be submitted with keyboard; critical content has no text alternative |
| **Major** | Significantly impairs usability for assistive technology users | Confusing reading order; missing form labels; poor focus management |
| **Minor** | Causes inconvenience but does not prevent access | Suboptimal contrast on non-essential elements; redundant ARIA attributes |
| **Advisory** | Best-practice recommendation beyond Level AA requirements | AAA-level improvements; enhanced screen reader experience |

### 10.3 Conformance Statement

Upon successful remediation, the vendor should provide:
- A signed WCAG 2.2 Level AA conformance statement (or partial conformance statement with noted exceptions)
- Statement suitable for publication on ClearCompliance's website and inclusion in compliance documentation

---

## 11. Proposal Requirements

Vendors should submit proposals including:

| Section | Content |
|---------|---------|
| **Company overview** | Firm background; auditor qualifications and certifications; Australian presence |
| **Relevant experience** | 3+ examples of WCAG 2.2 (or 2.1) audits for web applications, particularly financial or data-heavy applications |
| **Methodology** | Testing approach; assistive technologies and browsers to be used; coverage strategy for 50+ pages |
| **Team** | Named auditors with qualifications; any auditors with lived experience of disability |
| **Timeline** | Proposed schedule; earliest available start date; estimated duration |
| **Pricing** | Fixed-fee or capped pricing; breakdown if possible (initial audit, re-assessment) |
| **Sample report** | Redacted sample conformance report demonstrating report quality |

---

## 12. Submission

| Detail | Value |
|--------|-------|
| Submission method | Email to [To be completed] |
| Format | PDF |
| Deadline | [To be completed] |
| Contact | [To be completed] |

---

## 13. Related Documents

| Document | Reference |
|----------|-----------|
| Persona Cross-Reference Plan (A6) | `docs/assessments/PERSONA_CROSS_REFERENCE_AND_IMPROVEMENT_PLAN.md` |
| Institutional Review (accessibility observations) | `docs/assessments/INSTITUTIONAL_REVIEW_2026-02-27.md` |

---

*WCAG 2.2 AA Audit -- Engagement Brief v1.0 -- ClearCompliance Pty Ltd*
*Document ID: WCAG-EB-001*
