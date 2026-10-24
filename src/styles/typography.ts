/**
 * Vaelor Typography System (DS v2 Canonical)
 *
 * Use the FONT + TYPE tokens below for all typography.
 * Minimum readable font size for user-facing UI is 12px (text-xs).
 *
 * Font family roles:
 * - Outfit (font-heading)   → Primary headings and hero metrics only.
 * - Inter (font-sans)       → All standard UI, labels, and body text.
 * - JetBrains Mono (font-mono) → DebugConsole and developer utilities only.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * SANCTIONED DESIGN SYSTEM EXCEPTIONS
 * ─────────────────────────────────────────────────────────────────────────────
 * The following occurrences are officially sanctioned exceptions to DS v2 rules:
 *
 * 1. DebugConsole (src/components/DebugConsole.tsx)
 *    - Uses `font-mono` and sub-12px font sizes (`text-[8px]`, `text-[9px]`, `text-[10px]`).
 *    - Rationale: Developer-only diagnostic overlay. Not visible to end users in production.
 *
 * 2. ProgressScreen Chart Labels (src/components/ProgressScreen.tsx)
 *    - Uses sub-12px font sizes (`text-[8px]` and `text-[9px]`).
 *    - Rationale: High-density data visualization labels, tooltips, and axis rail labels
 *      where a minimum size of 12px would cause label truncation or overlap.
 *
 * 3. LuxuryDeviceShell Bezel (src/components/LuxuryDeviceShell.tsx)
 *    - Uses non-system radius `rounded-[50px]`.
 *    - Rationale: Simulates realistic hardware bezel curve. No design system token
 *      exists or is appropriate for this specific device mockup component.
 *
 * 4. Badge component (src/styles/badges.ts)
 *    - Uses `text-[11px]` for the badge()/statusDot() pill text.
 *    - Rationale: badges/pills are an internationally-recognized small-label UI
 *      convention; this exception applies ONLY to elements built via the
 *      `badge()`/`statusDot()` helpers, not to arbitrary hand-rolled sub-12px
 *      text elsewhere.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// ============================================================================
// DS v2 — CANONICAL TOKENS
// ============================================================================

/** Font-family utilities. `display` = Outfit, `body` = Inter, `mono` = debug only. */
export const FONT = {
  display: "font-heading", // Outfit — primary headings + hero metrics
  body:    "font-sans",    // Inter  — all UI and body text
  mono:    "font-mono",    // JetBrains Mono — DebugConsole only
} as const;

/**
 * Four text roles. Sizes: 44 / 24 / 20 / 16 / 14 / 12 (minimum 12px).
 * Weights: 400 / 500 / 600 / 700. Tracking: tight (Outfit), 0 (Inter), 0.08em (labels).
 *
 * Color is theme-aware: every role emits a CSS-variable-backed class (resolved in
 * src/index.css — `:root` = dark, `:root[data-theme="light"]` = light) instead of a
 * literal Tailwind color. Dark-mode values are byte-identical to the prior literals
 * (--text-primary #FFFFFF ← text-white, --text-tertiary #A1A1AA ← text-zinc-400,
 * --text-body #E4E4E7 ← text-zinc-200); light-mode values flip to dark ink so headings,
 * card titles, hero metrics, and body copy stay legible on the light canvas.
 */
export const TYPE = {
  heading: {
    // Hero metrics — recovery score, calorie totals (big numbers only).
    display: "font-heading font-bold text-[var(--text-primary)] tracking-tight text-[44px] leading-none",
    // Screen titles + major section titles.
    title:   "font-heading font-semibold text-[var(--text-primary)] tracking-tight text-2xl leading-[1.1]",
    // Minor section headers.
    section: "font-heading font-semibold text-[var(--text-primary)] tracking-tight text-xl leading-[1.15]",
  },
  // Card titles, insight titles, recovery-section titles.
  subheading: "font-sans font-semibold text-[var(--text-primary)] text-base leading-[1.3]",
  body: {
    // Explanations, narratives, reports — anything >10 words.
    base:      "font-sans font-normal text-[var(--text-body)] text-sm leading-[1.55]",
    emphasis:  "font-sans font-medium text-[var(--text-primary)] text-sm leading-[1.55]",
    // Captions, meta, supporting text.
    secondary: "font-sans font-normal text-[var(--text-tertiary)] text-xs leading-[1.5]",
  },
  // Eyebrows, category markers, status labels, form labels.
  label: "font-sans font-medium uppercase text-[var(--text-tertiary)] text-xs tracking-[0.08em] leading-[1.2]",
} as const;

export type HeadingToken = keyof typeof TYPE.heading;
export type BodyToken = keyof typeof TYPE.body;

/**
 * DS v2 — Canonical Numerical Typography System
 *
 * Distinct roles for dominant, secondary, compact, inline, unit, and denominator
 * numbers. Guarantees constant-width tabular figures (`tabular-nums`) to prevent
 * layout jitter during animations, counter ticks, and state transitions.
 */
export const NUMERIC = {
  // Dominant hero metric (Today's calories, major recovery score)
  hero: "font-heading font-bold text-4xl sm:text-5xl text-[var(--text-primary)] tracking-tight leading-none tabular-nums",

  // Secondary prominent readouts (Macronutrient grams, weekly pace, prominent modal values)
  secondary: "font-heading font-semibold text-2xl sm:text-3xl text-[var(--text-primary)] tracking-tight leading-tight tabular-nums",

  // Compact card metrics (Bento diagnostics, supporting metric trio: TDEE, FFMI, BMI, %, count)
  compact: "font-heading font-semibold text-xl sm:text-2xl text-[var(--text-primary)] tracking-tight leading-none tabular-nums",

  // Embedded numbers in body text, sentences, or badges (stands out via weight + contrast, not color alone)
  inline: "font-sans font-bold text-[var(--text-primary)] tabular-nums",

  // Units (kcal, g, %, kg, kg/wk) — visually secondary, muted contrast, baseline-aligned
  unit: "font-sans text-xs sm:text-sm font-medium text-[var(--text-tertiary)] tracking-normal ml-1 select-none inline-block align-baseline",

  // Denominators (/ 2,400 kcal, / 4 sessions) — intermediate contrast between value and unit
  denominator: "font-sans text-sm sm:text-base font-medium text-[var(--text-secondary)] tracking-tight ml-1",
} as const;

export type NumericToken = keyof typeof NUMERIC;
