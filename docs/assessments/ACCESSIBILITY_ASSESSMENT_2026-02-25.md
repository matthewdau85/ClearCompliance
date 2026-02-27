# Accessibility & Inclusive Design Assessment

**Platform:** ClearCompliance APGMS v1.42.0
**Assessment Date:** 25 February 2026
**Assessor Role:** Accessibility & Inclusive Design Specialist
**Standards:** WCAG 2.1 AA (minimum), WCAG 2.2 (target), Australian DDA, COGA, EN 301 549
**Scope:** Webapp frontend -- 14 core files plus codebase-wide patterns

---

## 1. Executive Summary

### Overall Grade: B (Good Foundation with Targeted Gaps)

ClearCompliance demonstrates a deliberate and commendable investment in accessibility. The codebase includes skip links, ARIA landmarks, focus management hooks, accessible chart alternatives, live regions for dynamic content, proper `role="alert"` and `role="status"` usage, and semantic HTML throughout. The development team has clearly considered assistive technology users from early in the design process.

However, several issues would create real barriers for users relying on assistive technologies, particularly in the areas of motion accessibility, pinch-zoom restriction, toast notification screen reader support, and colour-only information conveyance in charts. Two issues are classified as Critical (blocking access for specific user groups), and a handful of Major issues require prompt attention.

**Summary by severity:**

| Severity | Count | Description |
|----------|-------|-------------|
| Critical | 2 | Blocks access entirely for a user group |
| Major | 8 | Significant barrier requiring workaround |
| Minor | 7 | Inconvenience, degrades experience |
| Advisory | 6 | Best practice, polish |

**Estimated overall WCAG 2.1 AA conformance:** ~80% of success criteria met.
**Estimated WCAG 2.2 conformance:** ~70% of success criteria met (new 2.2 criteria not yet addressed).

---

## 2. Detailed Findings by WCAG Principle

### 2.1 Perceivable

#### 2.1.1 Non-text Content (SC 1.1.1) -- PASS with Advisory

**Status:** Largely compliant.

**Evidence of good practice:**
- `AccessibleChart` component (`/apps/webapp/src/components/ui/AccessibleChart.tsx`) wraps every Recharts visual with an `sr-only` data table, providing screen readers with equivalent tabular data. This is an exemplary pattern.
- Decorative icons consistently use `aria-hidden="true"` (85 occurrences across 31 files).
- The logo image has alt text: `alt="ClearCompliance"`.
- Icon-only buttons have `aria-label` attributes (Navbar help, settings, logout, sidebar toggle).

**Advisory (A-1):** The loading skeleton in `StatCard` uses an empty `<span>` with `animate-pulse`. Consider adding `aria-label="Loading"` or wrapping it in a live region so screen readers announce the loading state rather than silently skipping it.

#### 2.1.2 Colour as Sole Information Carrier (SC 1.4.1) -- MAJOR

**Finding M-1: Charts rely on colour alone to distinguish data series.**

The Dashboard charts use `COLORS` constants (blue, green, amber, red, purple, etc.) as the sole differentiator between data series in PieChart and BarChart. The `AccessibleChart` sr-only table mitigates this for screen reader users, but sighted users with colour vision deficiencies (affecting ~8% of males) cannot distinguish series visually.

- Period status pie chart: blue/green/grey.
- Alert severity chart: red/rose/amber/blue.
- Obligation status chart: blue/red/green/grey.

**Impact:** Users with deuteranopia cannot distinguish the green "Locked" from the red "Overdue" reliably.

**Remediation:** Add patterns, icons, or text labels directly on chart segments. Recharts supports `LabelList` components.

**Effort:** 4-6 hours.

**Finding M-2: Dashboard stat card value colour conveys status semantically.**

```tsx
color={unacknowledgedAlerts > 0 ? COLORS.red : COLORS.green}
```

The alert count uses red vs. green colouring as a status indicator without a secondary visual cue.

**Impact:** Colour-blind users cannot determine alert urgency from the colour alone.

**Remediation:** Pair colour with an icon change or text label (e.g., "0 alerts" with a checkmark icon vs. "3 alerts" with an alert icon -- partially done already with the AlertTriangle icon, but the icon is always the same regardless of state).

**Effort:** 1-2 hours.

#### 2.1.3 Contrast Ratios (SC 1.4.3, 1.4.6, 1.4.11) -- MAJOR

**Finding M-3: `text-muted-foreground` contrast may fail AA for small text.**

The CSS variable `--muted-foreground: 215.4 16.3% 46.9%` in light mode resolves to approximately `hsl(215.4, 16.3%, 46.9%)` which is roughly `#657085`. Against the white background `hsl(0, 0%, 100%)`, this yields a contrast ratio of approximately 4.6:1. This passes the 4.5:1 AA threshold for normal text, but is borderline.

However, the `text-[10px]` class used on Badge components (e.g., tax type badges on SettingsPage) may fall below AA requirements because:
- Text at 10px is well below the 18px/14px-bold threshold for "large text".
- At 4.6:1, this is technically passing but leaves no margin.

**Finding M-4: Disabled button opacity contrast failure.**

```tsx
disabled:opacity-50
```

The Button component reduces opacity to 50% when disabled. A primary button with `hsl(222.2, 47.4%, 11.2%)` text/background at 50% opacity will typically fail the 3:1 contrast ratio required for non-text UI components (SC 1.4.11). While WCAG does not strictly require disabled controls to meet contrast requirements, this is a real-world barrier -- users cannot read the button label to understand what action is unavailable.

**Remediation:** Use distinct disabled colours rather than opacity reduction, e.g., `disabled:bg-gray-300 disabled:text-gray-500`.

**Effort:** 2-3 hours.

#### 2.1.4 Resize/Reflow (SC 1.4.4, 1.4.10) -- CRITICAL

**Finding C-1: `user-scalable=no` and `maximum-scale=1.0` block pinch-to-zoom.**

```html
<meta name="viewport" content="viewport-fit=cover, width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
```

This is a **WCAG 2.1 AA failure** under SC 1.4.4 (Resize Text). Users who rely on pinch-to-zoom due to low vision are completely blocked from enlarging content on mobile devices. This is also a direct Australian DDA concern, as it prevents a reasonable adjustment for vision-impaired users.

**Impact:** All low-vision mobile users are blocked from their primary magnification method.

**Remediation:** Remove `maximum-scale=1.0` and `user-scalable=no`. If the concern is preventing accidental zoom on form inputs (iOS zoom on inputs < 16px), set the base font size to 16px on inputs instead.

**Effort:** 30 minutes (high-priority, low-effort fix).

#### 2.1.5 Text Spacing (SC 1.4.12) -- Advisory

**Advisory (A-2):** The codebase uses Tailwind's default spacing which generally handles text spacing well. However, the `whitespace-nowrap` class on the Button component could cause text truncation if a user applies custom text spacing via a user stylesheet. No action required unless user testing reveals issues.

### 2.2 Operable

#### 2.2.1 Keyboard Accessibility (SC 2.1.1, 2.1.2) -- PASS with Minor issues

**Evidence of good practice:**
- All interactive elements are native `<button>` or `<a>` elements (not `<div onClick>`), ensuring inherent keyboard accessibility.
- The sidebar group headers use `<button>` with `aria-expanded` for expand/collapse.
- The `useFocusTrap` hook properly handles Tab wrapping and Escape dismissal.
- Focus is restored to the previously focused element when modals close (line 56-58 of `useFocusTrap.ts`).

**Finding m-1: Sidebar tooltip in collapsed state is mouse-only.**

```tsx
{collapsed && (
  <span className="... opacity-0 pointer-events-none group-hover:opacity-100 ...">
    {item.label}
  </span>
)}
```

The collapsed sidebar shows icon tooltips only on `:hover`. Keyboard users who Tab to a collapsed sidebar link do not see the tooltip. The `title` attribute is set (`title={collapsed ? item.label : undefined}`), which provides a browser-native tooltip on focus in some browsers, but this is inconsistent.

**Impact:** Keyboard users may not know which page a sidebar icon represents when collapsed.

**Remediation:** Add `group-focus-within:opacity-100` to the tooltip span.

**Effort:** 15 minutes.

**Finding m-2: Wizard step indicators are not keyboard-navigable.**

The `StartupWizard` progress indicator shows numbered circles for each step, but they are not interactive elements. Users cannot click or keyboard-navigate to jump to a specific step. The only navigation is via Back/Continue buttons.

**Impact:** Low -- linear wizard navigation is acceptable and arguably better for cognitive accessibility. Consider this Advisory.

#### 2.2.2 Focus Indicators (SC 2.4.7, 2.4.11, 2.4.12) -- PASS

**Evidence of good practice:**

```css
*:focus-visible {
  outline: 2px solid hsl(var(--ring));
  outline-offset: 2px;
}
```

This is a global, high-visibility focus indicator applied to all interactive elements. The 2px solid outline with offset meets WCAG 2.4.7 and the enhanced WCAG 2.4.11 (Focus Not Obscured - Minimum) and 2.4.12 (Focus Not Obscured - Enhanced) requirements from WCAG 2.2.

The Button component also has `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` which provides a consistent ring-style focus indicator.

#### 2.2.3 Skip Navigation (SC 2.4.1) -- PASS

**Evidence of good practice:**

```tsx
<a href="#main-content"
   className="sr-only focus:not-sr-only focus:absolute focus:z-[60] ...">
  Skip to main content
</a>
```

The Layout component includes a skip link that targets `id="main-content"` on the `<main>` element. The skip link becomes visible on focus and is properly styled with high contrast (primary background, primary-foreground text).

**Advisory (A-3):** Consider adding a second skip link for "Skip to navigation" to allow users to jump directly to the sidebar, particularly useful for users returning to the navigation from deep within content.

#### 2.2.4 Focus Management in Modals (SC 2.4.3) -- PASS with Minor issue

**Evidence of good practice:**
- `useFocusTrap` properly:
  - Stores the previously focused element
  - Moves focus to the first focusable element on open
  - Traps Tab/Shift+Tab within the dialog
  - Handles Escape to close
  - Restores focus on close
- `IrreversibleActionModal` uses `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`.

**Finding m-3: MobileSidebar lacks focus trap.**

The MobileSidebar uses `role="dialog"` and `aria-modal="true"` but does not use the `useFocusTrap` hook. When the mobile sidebar is open, keyboard focus can escape behind the backdrop overlay. The backdrop has `onClick={onClose}` but no keyboard equivalent.

**Impact:** Keyboard users on mobile viewports can Tab behind the sidebar overlay.

**Remediation:** Apply `useFocusTrap` to the MobileSidebar component, matching the IrreversibleActionModal pattern.

**Effort:** 30 minutes.

#### 2.2.5 Touch Target Size (SC 2.5.5, 2.5.8) -- PASS

**Evidence of good practice:**

```css
@media (pointer: coarse) {
  button, a, [role='button'], [role='tab'], [role='link'],
  input[type='checkbox'], input[type='radio'], select {
    min-height: 44px;
    min-width: 44px;
  }
}
```

This media query enforces 44x44px minimum touch targets on touch devices, exceeding the WCAG 2.1 AA requirement (no explicit size criterion in 2.1, but meeting the 2.2 SC 2.5.8 Target Size Minimum of 24x24px and the enhanced 44px recommendation).

The Button component default size is `h-10` (40px) on non-touch devices, which is enlarged to 44px by the media query on touch devices.

#### 2.2.6 Motion and Animation (SC 2.3.1, 2.3.3) -- CRITICAL

**Finding C-2: No `prefers-reduced-motion` support.**

The codebase contains multiple animations:
- `animate-spin` on loading spinners
- `animate-pulse` on skeleton loaders and the overdue indicator dot
- `animate-in` with slide-in transitions for toasts
- CSS transitions on sidebar collapse, wizard step changes, and chart rendering

A search for `prefers-reduced-motion` across the entire webapp source returns **zero results**.

Users with vestibular disorders, seizure conditions, or motion sensitivities have no way to disable or reduce these animations. The `animate-pulse` on the overdue obligation dot is particularly concerning as it creates continuous motion that cannot be dismissed.

**Impact:** Users with vestibular disorders may experience nausea, dizziness, or seizures. This is a WCAG 2.3.3 (Animation from Interactions) failure and arguably a 2.3.1 (Three Flashes or Below Threshold) concern for the pulsing indicators.

**Remediation:**
```css
@media (prefers-reduced-motion: reduce) {
  *, ::before, ::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

Add this to `index.css`. Then selectively restore essential animations (like loading spinners) with reduced motion alternatives.

**Effort:** 2-3 hours for comprehensive implementation.

#### 2.2.7 Timing (SC 2.2.1, 2.2.3) -- MAJOR

**Finding M-5: Toast notifications auto-dismiss without user control.**

```tsx
const duration = toast.duration ?? 5000;
if (duration > 0) {
  setTimeout(() => removeToast(id), duration);
}
```

Success toasts auto-dismiss after 5 seconds; error toasts after 8 seconds. Users who read slowly (cognitive impairment, low vision with magnification, non-native English speakers) may not finish reading the message before it disappears. There is no mechanism to:
- Pause the timer on hover/focus
- Extend the duration
- Review dismissed toasts

**Impact:** Users with cognitive impairments or slow reading speeds miss important feedback.

**Remediation:**
1. Pause the auto-dismiss timer on mouse hover and keyboard focus.
2. Add a toast history or notification centre.
3. Increase error toast duration to 12+ seconds or make them persistent.

**Effort:** 3-4 hours.

**Finding M-6: Session expiry warning with insufficient lead time.**

```tsx
const showExpiryWarning = !isDemoMode && tokenExpiryMinutes !== null && tokenExpiryMinutes <= 5;
```

The session expiry warning appears only when 5 minutes remain. For users who process information slowly or are mid-workflow in a complex BAS form, 5 minutes may be insufficient to save work. The warning is also a passive banner with no "Extend Session" action.

**Remediation:** Show warning at 10 minutes, provide an "Extend Session" button that refreshes the token, and use an accessible `role="alert"` on the warning (currently it is a plain `<div>`).

**Effort:** 3-4 hours.

### 2.3 Understandable

#### 2.3.1 Language (SC 3.1.1) -- PASS

```html
<html lang="en">
```

The document language is correctly declared.

**Advisory (A-4):** Since this is an Australian product, `lang="en-AU"` would be more precise and help screen readers use Australian English pronunciation rules (e.g., for currency values).

#### 2.3.2 Labels and Instructions (SC 3.3.2) -- PASS

**Evidence of good practice:**
- Wizard form fields have proper `<label htmlFor>` associations (ABN, ACN fields).
- `aria-invalid` and `aria-describedby` are used for validation error states.
- Error messages use `role="alert"` for immediate screen reader announcement.
- Placeholder text supplements (does not replace) visible labels.
- Required fields are marked with `<span className="text-red-500">*</span>`.

**Finding m-4: Required field indicator uses colour only.**

The asterisk for required fields is styled with `text-red-500` without additional non-colour indication. While the asterisk character itself is a non-colour indicator, colour-blind users may not immediately associate the red with "required".

**Impact:** Low -- the asterisk is universally understood.

**Remediation:** Add `aria-label="required"` to the asterisk span, or add "(required)" as sr-only text.

**Effort:** 30 minutes.

#### 2.3.3 Error Handling (SC 3.3.1, 3.3.3) -- PASS

**Evidence of good practice:**
- `ErrorBoundary` uses `role="alert"` with `aria-live="assertive"` for immediate screen reader announcement.
- Form validation errors are associated with inputs via `aria-describedby`.
- The `ApiErrorBoundary` handles 401/session expiry separately from other errors.
- ABN/ACN validation provides specific error messages on blur.

#### 2.3.4 Consistent Navigation (SC 3.2.3) -- PASS

The sidebar navigation maintains consistent ordering across pages. The `navGroups` array defines a fixed structure that does not change between pages. Role-based filtering hides items but does not reorder the visible items.

#### 2.3.5 Input Purpose (SC 1.3.5) -- MAJOR

**Finding M-7: No `autocomplete` attributes on identity fields.**

A search for `autocomplete` across the entire webapp source returns **zero results**. The ABN, ACN, email, and BSB/account number fields in the wizard and settings pages lack `autocomplete` attributes. While these are not standard `autocomplete` tokens (ABN is Australian-specific), the email fields in login/signup should have `autocomplete="email"` and password fields should have `autocomplete="current-password"` or `autocomplete="new-password"`.

**Impact:** Users who rely on autofill (including password managers, which are assistive technology for users with cognitive impairments) get no browser assistance.

**Remediation:** Add appropriate `autocomplete` attributes to login, signup, and profile forms.

**Effort:** 1-2 hours.

### 2.4 Robust

#### 2.4.1 ARIA Usage (SC 4.1.2) -- PASS with Minor issues

**Evidence of good practice:**
- 139 ARIA attribute instances across 53 files, showing systematic usage.
- Proper `role="dialog"` with `aria-modal="true"` and `aria-labelledby` on modals.
- `aria-expanded` on sidebar group toggles.
- `aria-current="page"` on active navigation links.
- `aria-pressed` on toggle buttons (TaxSpecCard, dataset selection).
- `role="figure"` with `aria-label` on chart wrappers.
- `aria-busy` on loading states.
- Proper tablist/tab/tabpanel roles on AI page.

**Finding m-5: Navbar uses `role="banner"` on `<nav>` element.**

```tsx
<nav className="border-b bg-white" role="banner">
```

The `<nav>` element has an implicit role of `navigation`. Overriding it with `role="banner"` is semantically incorrect -- `banner` corresponds to a site-wide `<header>`. This will confuse screen readers that announce the element: "banner navigation" is contradictory.

**Impact:** Screen reader users receive misleading landmark information.

**Remediation:** Change to `<header role="banner">` wrapping the `<nav>`, or simply remove the `role="banner"` and let the `<nav>` use its implicit navigation role with an `aria-label` like "Top navigation bar".

**Effort:** 15 minutes.

**Finding m-6: Toast container lacks `aria-live` region.**

The `ToastContainer` renders toast notifications but does not use `aria-live` or `role="status"`/`role="alert"`. When a toast appears, screen readers are not notified. The toasts are injected into the DOM dynamically, but without a live region wrapper, JAWS, NVDA, and VoiceOver will not announce them.

**Impact:** Screen reader users are unaware of success/error feedback from their actions.

**Remediation:** Wrap the toast container in an `aria-live="polite"` region (or `aria-live="assertive"` for errors). Alternatively, add `role="status"` to success/info toasts and `role="alert"` to error/warning toasts.

**Effort:** 1 hour.

#### 2.4.2 Status Messages (SC 4.1.3) -- MAJOR

**Finding M-8: Loading states lack screen reader announcements.**

Many pages show loading skeletons (`animate-pulse` placeholders) without `aria-live` regions. When data finishes loading, screen readers are not notified that content has appeared. The Dashboard's "What Needs Doing" section uses `role="status"` with `aria-busy="true"` during loading, but this pattern is not consistently applied across all pages.

Pages with missing loading announcements include: Ledger, Obligations, Alerts, Evidence, Audit Log, Reconciliation.

**Impact:** Screen reader users do not know when content has finished loading.

**Remediation:** Wrap data-dependent content in `aria-live="polite"` regions or add a visually hidden status message that announces "Content loaded" when data arrives.

**Effort:** 3-4 hours.

---

## 3. Cognitive Load Analysis (COGA Guidelines)

### 3.1 Strengths

1. **Progressive disclosure:** The sidebar uses `advanced` flags to hide complex features until the wizard is completed. The `SimplifiedNavCard` in Settings allows users to opt into a reduced navigation set. This is excellent cognitive load management.

2. **Consistent layout:** The `Layout` component provides a consistent shell (navbar, sidebar, main content, footer) across all pages. Users never need to relearn navigation patterns.

3. **Clear language:** Page descriptions use plain English. The "What Needs Doing" panel on the Dashboard surfaces exactly what requires attention in prioritised order (overdue first, then alerts, then pending actions).

4. **Step-by-step wizard:** The 8-step StartupWizard breaks onboarding into manageable chunks with a visible progress bar showing `Step X of 8`.

5. **Contextual help:** The `HelpPanel` component is available on every page, providing context-sensitive guidance.

6. **Confirmation for irreversible actions:** The `IrreversibleActionModal` requires a checkbox acknowledgement before destructive actions, preventing accidental data loss.

### 3.2 Concerns

**Finding m-7: Settings page cognitive overload.**

The SettingsPage contains 10+ cards (Organisation, Profile, Data Mode, MFA, Feature Modules, Automated Ingestion, Financial Year Rules, Payments, Navigation, Theme, Application, Demo Data). On a single scrolling page, this is a high cognitive load. Users with attention disorders may struggle to locate the setting they need.

**Remediation:** Group settings into tabs or an accordion pattern. The BAS page already demonstrates a good tab-like pattern that could be reused.

**Effort:** 4-6 hours.

**Advisory (A-5): Demo data workflow could be simplified.** The two-step "select dataset, then confirm" pattern with numbered circles is clear, but the step indicator uses both colour and number styling in a way that creates visual complexity. Consider simplifying to a single "Apply" confirmation dialog.

---

## 4. Assistive Technology Compatibility Assessment

### 4.1 JAWS (Windows)

| Feature | Expected Behaviour | Assessment |
|---------|-------------------|------------|
| Page landmarks | Sidebar announced as "Main navigation", main content as "main" | PASS -- proper landmark roles |
| Skip link | "Skip to main content" link announced on Tab | PASS |
| Sidebar navigation | Links announced with labels, groups with "expanded/collapsed" | PASS |
| Charts | Data table read as alternative | PASS -- `sr-only` table |
| Modals | Focus trapped, Escape closes, title announced | PASS |
| Toasts | Dynamic notification announced | FAIL -- no `aria-live` region (M-8/m-6) |
| Loading states | "Loading" announced, "Loaded" when complete | PARTIAL -- inconsistent |
| Forms | Labels associated with inputs, errors announced | PASS |
| Navbar banner role | Announced as "banner" instead of "navigation" | FAIL -- misleading (m-5) |

### 4.2 NVDA (Windows)

Similar to JAWS assessment. NVDA handles `aria-live` regions well and would benefit from the same toast fix. NVDA's browse mode will correctly identify the `<main>`, `<nav>`, and `<aside>` landmarks. The `role="banner"` on `<nav>` will cause NVDA to announce "banner" when the user navigates by landmarks, which is incorrect.

### 4.3 VoiceOver (macOS/iOS)

| Feature | Expected Behaviour | Assessment |
|---------|-------------------|------------|
| Rotor navigation | Landmarks, headings, links, form controls accessible | PASS |
| Swipe navigation | All interactive elements reachable | PASS |
| Pinch-to-zoom | Users can enlarge content | FAIL -- `user-scalable=no` (C-1) |
| Dynamic content | Toasts, loading states announced | FAIL -- missing live regions |
| Modal focus trap | Focus contained within dialog | PASS (desktop), PARTIAL (mobile sidebar) |

### 4.4 Switch Access / Voice Control

**Switch devices:** All interactive elements are focusable via standard Tab order. The `useFocusTrap` handles modal containment. However, the collapsed sidebar tooltips are hover-only (m-1), which would be invisible to switch users.

**Voice Control (Dragon NaturallySpeaking, Voice Control on macOS):** All buttons have visible text labels or `aria-label` attributes that voice control can target. The icon-only buttons in the Navbar have `aria-label` values ("Help", "Settings", "Sign Out") that voice control users can speak. The `title` attributes provide redundancy.

**Finding:** Voice control compatibility is good overall.

---

## 5. Australian DDA Compliance Status

The Australian Disability Discrimination Act 1992 requires that services be accessible to people with disabilities, with web accessibility assessed against WCAG 2.0/2.1 under the Australian Human Rights Commission's advisory notes.

### DDA Risk Assessment

| Area | Risk Level | Rationale |
|------|-----------|-----------|
| Pinch-to-zoom restriction | **HIGH** | Directly prevents a reasonable adjustment for vision-impaired users. A complaint under s.24 (goods and services) would likely succeed. |
| Motion sensitivity | **MEDIUM** | Continuous pulsing animations without a reduce-motion option could trigger vestibular symptoms. This represents a failure to provide reasonable adjustment. |
| Colour-only information | **LOW-MEDIUM** | Charts use colour as the sole differentiator. While the data table alternative mitigates screen reader impact, sighted colour-blind users are still affected. |
| Toast notifications | **LOW** | Inaccessible toasts are a functional barrier but affect a smaller user group. |

### Recommendation

Address Critical findings (C-1, C-2) immediately to reduce DDA complaint risk. The pinch-to-zoom restriction is the highest-risk item -- it is a 30-minute fix that eliminates the most legally exposed accessibility failure.

---

## 6. Prioritised Remediation Plan

### Priority 1: Critical (fix within 1 week)

| ID | Finding | WCAG SC | Effort | Component |
|----|---------|---------|--------|-----------|
| C-1 | Remove `user-scalable=no` and `maximum-scale=1.0` from viewport meta | 1.4.4 | 30 min | `index.html` |
| C-2 | Add `prefers-reduced-motion` media query to suppress/reduce animations | 2.3.3 | 2-3 hrs | `index.css` |

### Priority 2: Major (fix within 2-4 weeks)

| ID | Finding | WCAG SC | Effort | Component |
|----|---------|---------|--------|-----------|
| m-6 | Add `aria-live` region to toast container | 4.1.3 | 1 hr | `Toast.tsx` |
| M-5 | Pause toast auto-dismiss on hover/focus | 2.2.1 | 3-4 hrs | `Toast.tsx` |
| M-6 | Improve session expiry warning (earlier, with action button) | 2.2.1 | 3-4 hrs | `Navbar.tsx`, `AuthContext` |
| m-5 | Fix `role="banner"` on `<nav>` element | 4.1.2 | 15 min | `Navbar.tsx` |
| M-1 | Add non-colour differentiators to charts (patterns/labels) | 1.4.1 | 4-6 hrs | `Dashboard.tsx`, `BasPage.tsx` |
| M-7 | Add `autocomplete` attributes to identity/auth forms | 1.3.5 | 1-2 hrs | Wizard, login, signup |
| m-3 | Add focus trap to MobileSidebar | 2.4.3 | 30 min | `Sidebar.tsx` |
| M-8 | Consistent loading state announcements across pages | 4.1.3 | 3-4 hrs | Multiple pages |

### Priority 3: Minor (fix within 1-2 months)

| ID | Finding | WCAG SC | Effort | Component |
|----|---------|---------|--------|-----------|
| m-1 | Collapsed sidebar tooltip visible on focus | 2.1.1 | 15 min | `Sidebar.tsx` |
| M-2 | Pair stat card colour with icon/text indicator | 1.4.1 | 1-2 hrs | `Dashboard.tsx` |
| M-4 | Replace disabled opacity with distinct disabled colours | 1.4.11 | 2-3 hrs | `Button.tsx` |
| m-4 | Add sr-only "(required)" text to required fields | 3.3.2 | 30 min | `StartupWizard.tsx` |
| m-7 | Group settings page into tabs/accordion | COGA | 4-6 hrs | `SettingsPage.tsx` |

### Priority 4: Advisory (address opportunistically)

| ID | Finding | Effort | Component |
|----|---------|--------|-----------|
| A-1 | Add aria-label to loading skeletons | 30 min | `Dashboard.tsx` |
| A-2 | Verify text spacing with `whitespace-nowrap` | 1 hr | `Button.tsx` |
| A-3 | Add "Skip to navigation" skip link | 30 min | `Layout.tsx` |
| A-4 | Change `lang="en"` to `lang="en-AU"` | 5 min | `index.html` |
| A-5 | Simplify demo data selection UX | 2-3 hrs | `SettingsPage.tsx` |
| A-6 | Add forced-colours/high-contrast media queries | 2-3 hrs | `index.css` |

**Total estimated remediation effort:** ~35-45 hours for full compliance.

---

## 7. What Is Done Well

The following patterns demonstrate genuine accessibility expertise and should be maintained as the codebase evolves:

1. **AccessibleChart pattern** -- Wrapping every Recharts visual with an `sr-only` data table is a best-in-class approach. Many production applications ship charts that are completely opaque to screen readers. ClearCompliance gets this right.

2. **useFocusTrap hook** -- A clean, reusable focus trap that handles Tab wrapping, Escape dismissal, and focus restoration. The implementation is correct and covers edge cases (empty focusable list, cleanup on unmount).

3. **Skip link implementation** -- The skip link is properly hidden, becomes visible on focus, has high contrast styling, and targets the correct `<main>` element. This is textbook implementation.

4. **Semantic landmark structure** -- The Layout uses `<main>`, `<nav>`, `<aside>`, and `<footer>` correctly. The sidebar has `role="navigation"` with `aria-label="Main navigation"`. This provides excellent landmark navigation for screen reader users.

5. **Touch target enforcement** -- The `pointer: coarse` media query enforcing 44px minimum touch targets is forward-thinking and exceeds WCAG 2.2 requirements.

6. **Error boundary with live region** -- The `ErrorBoundary` using `role="alert"` with `aria-live="assertive"` ensures screen readers immediately announce errors. The error message is clear and actionable ("An unexpected error occurred. Please try again or contact support").

7. **Form validation pattern** -- The Wizard's ABN/ACN fields demonstrate a complete accessible validation pattern: `aria-invalid`, `aria-describedby` linking to error messages, `role="alert"` on errors, and specific error text.

8. **Progressive disclosure for cognitive load** -- The simplified navigation mode and wizard-gated advanced features show thoughtful consideration of cognitive accessibility.

9. **Dark mode support** -- The CSS custom property system supports both light and dark themes, with the theme switcher using a proper `<fieldset>` with `<legend>` and a button group with `role="group"`.

10. **Decorative icon handling** -- Consistent use of `aria-hidden="true"` on decorative icons (85 instances) prevents screen reader clutter while maintaining visual meaning.

---

## Appendix A: Files Reviewed

| File | Path |
|------|------|
| Global styles | `/apps/webapp/src/index.css` |
| Button component | `/apps/webapp/src/components/ui/Button.tsx` |
| Accessible chart | `/apps/webapp/src/components/ui/AccessibleChart.tsx` |
| Layout | `/apps/webapp/src/components/layout/Layout.tsx` |
| Sidebar | `/apps/webapp/src/components/layout/Sidebar.tsx` |
| Navbar | `/apps/webapp/src/components/layout/Navbar.tsx` |
| Modal | `/apps/webapp/src/components/shared/IrreversibleActionModal.tsx` |
| Error boundary | `/apps/webapp/src/components/shared/ErrorBoundary.tsx` |
| Toast system | `/apps/webapp/src/components/shared/Toast.tsx` |
| Focus trap hook | `/apps/webapp/src/hooks/useFocusTrap.ts` |
| Dashboard | `/apps/webapp/src/pages/dashboard/Dashboard.tsx` |
| Settings | `/apps/webapp/src/pages/settings/SettingsPage.tsx` |
| BAS page | `/apps/webapp/src/pages/bas/BasPage.tsx` |
| Startup wizard | `/apps/webapp/src/pages/wizard/StartupWizard.tsx` |
| HTML entry | `/apps/webapp/index.html` |

## Appendix B: Codebase-Wide ARIA Statistics

| Pattern | Count | Files |
|---------|-------|-------|
| `aria-label` / `aria-labelledby` / `aria-describedby` | 139 | 53 |
| `aria-hidden="true"` | 85 | 31 |
| `role="alert"` / `role="status"` / `role="log"` | 30+ | 15 |
| `sr-only` (screen-reader-only content) | 2 | 2 |
| `role="dialog"` with `aria-modal` | 3+ | 3+ |
| `aria-expanded` | 1+ | 1+ |
| `aria-current="page"` | 2 | 1 |
| `aria-pressed` | 2+ | 2+ |
| `aria-busy` | 5+ | 3+ |
| `prefers-reduced-motion` | 0 | 0 |
| `autocomplete` | 0 | 0 |
| `forced-colors` / `-ms-high-contrast` | 0 | 0 |

---

*Assessment prepared by Accessibility & Inclusive Design Specialist, 25 February 2026.*
*Standards reference: WCAG 2.1 (W3C Recommendation, June 2018), WCAG 2.2 (W3C Recommendation, October 2023), Australian DDA 1992, COGA (W3C Working Group Note, April 2021).*
