/**
 * Vaelor Typography System
 *
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │ DS v2 (CANONICAL) — use the `FONT` + `TYPE` tokens below for all new work │
 * │ and during screen migration. Four roles: Heading · Subheading · Body ·    │
 * │ Label. Outfit = primary headings only, Inter = all UI/body, JetBrains     │
 * │ Mono = DebugConsole only.                                                 │
 * └─────────────────────────────────────────────────────────────────────────┘
 *
 * The original `TYPOGRAPHY` / `UI_ELEMENTS` / `getResponsiveLabel` exports are
 * RETAINED unchanged for backward compatibility (still imported by Recovery,
 * Dashboard, Profile screens). They are DEPRECATED — do not use in new code;
 * the migration replaces them with the `TYPE` tokens. Keeping them means this
 * file changes no current rendered output.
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

// ============================================================================
// DEPRECATED — retained verbatim for backward compatibility (do not use in new code)
// ============================================================================
export const TYPOGRAPHY = {
  // LEVEL 1 — HEADINGS
  heading: {
    base: "font-sans font-semibold text-white tracking-tight",
    screenTitle: "font-sans font-semibold text-white tracking-tight text-lg",
    cardTitle: "font-sans font-semibold text-white tracking-tight",
    sectionTitle: "font-sans font-semibold text-white tracking-tight",
    userName: "font-sans font-semibold text-white tracking-tight",
  },

  // LEVEL 2 — SECTION LABELS
  label: {
    base: "text-[10px] uppercase font-medium tracking-[0.15em] text-zinc-400",
    emphasized: "text-[10px] uppercase font-semibold tracking-[0.15em] text-zinc-300",
    success: "text-[10px] uppercase font-medium tracking-[0.15em] text-emerald-400",
    warning: "text-[10px] uppercase font-medium tracking-[0.15em] text-yellow-500",
    error: "text-[10px] uppercase font-medium tracking-[0.15em] text-red-400",
  },

  // LEVEL 3 — CONTENT
  content: {
    base: "text-sm font-normal text-zinc-200",
    large: "text-base font-normal text-zinc-200",
    small: "text-xs font-normal text-zinc-300",
    muted: "text-xs font-normal text-zinc-400",
    emphasis: "text-sm font-normal text-white",
  },

  // SPECIAL CASES — Only for actual code/IDs/technical info
  code: {
    base: "font-mono text-[10px] text-zinc-400",
  },
};

// ============================================================================
// QUICK REFERENCE FOR COMMON UI ELEMENTS (DEPRECATED)
// ============================================================================
export const UI_ELEMENTS = {
  drawerHeader: "font-sans font-semibold text-white tracking-tight",
  drawerSubheader: "text-[10px] uppercase font-medium tracking-[0.15em] text-zinc-400",
  formLabel: "text-[10px] uppercase font-medium tracking-[0.15em] text-zinc-400",
  input: "bg-zinc-900 border border-white/5 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-white/20 transition-colors font-normal",
  buttonText: "text-xs uppercase tracking-[0.15em] font-semibold",
  buttonTextSmall: "text-[10px] uppercase tracking-[0.15em] font-semibold",
  cardTitle: "font-sans font-semibold text-white tracking-tight",
  statusLabel: "text-[10px] uppercase font-medium tracking-[0.15em]",
  errorMessage: "text-xs font-normal text-red-400",
};

// ============================================================================
// HELPER FUNCTION FOR RESPONSIVE TYPOGRAPHY (DEPRECATED)
// ============================================================================
export function getResponsiveLabel() {
  return "text-[9px] sm:text-[10px] uppercase font-medium tracking-[0.15em] text-zinc-400";
}
