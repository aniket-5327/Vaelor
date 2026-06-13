/**
 * Vaelor Typography System
 *
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │ DS v2 (CANONICAL) — use the `FONT` + `TYPE` tokens below for all new work │
 * │ and during screen migration. Four roles: Heading · Subheading · Body ·    │
 * │ Label. Outfit = primary headings only, Inter = all UI/body, JetBrains     │
 * │ Mono = DebugConsole only.                                                 │
 * └─────────────────────────────────────────────────────────────────────────┘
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
 */
export const TYPE = {
  heading: {
    // Hero metrics — recovery score, calorie totals (big numbers only).
    display: "font-heading font-bold text-white tracking-tight text-[44px] leading-none",
    // Screen titles + major section titles.
    title:   "font-heading font-semibold text-white tracking-tight text-2xl leading-[1.1]",
    // Minor section headers.
    section: "font-heading font-semibold text-white tracking-tight text-xl leading-[1.15]",
  },
  // Card titles, insight titles, recovery-section titles.
  subheading: "font-sans font-semibold text-white text-base leading-[1.3]",
  body: {
    // Explanations, narratives, reports — anything >10 words.
    base:      "font-sans font-normal text-zinc-200 text-sm leading-[1.55]",
    emphasis:  "font-sans font-medium text-white text-sm leading-[1.55]",
    // Captions, meta, supporting text.
    secondary: "font-sans font-normal text-zinc-400 text-xs leading-[1.5]",
  },
  // Eyebrows, category markers, status labels, form labels.
  label: "font-sans font-medium uppercase text-zinc-400 text-xs tracking-[0.08em] leading-[1.2]",
} as const;

export type HeadingToken = keyof typeof TYPE.heading;
export type BodyToken = keyof typeof TYPE.body;
