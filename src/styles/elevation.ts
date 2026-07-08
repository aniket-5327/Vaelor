/**
 * Vaelor Design System v2 — Elevation & Shadow Tokens
 *
 * Inline cards are flat (hairline border only). Shadow is reserved for the
 * raised layer (modals, the floating dock, popovers). Dark mode's shadow
 * values are unchanged from before the theme system existed; light mode gets
 * its own designed shadow tier rather than the same rgba(0,0,0,...) values —
 * see the light-mode design audit §2 for why a flat white card needs a real
 * shadow where a flat black one doesn't.
 */

export const ELEVATION = {
  flat:   "",                              // inline cards — border only, no shadow
  raised: "shadow-[var(--shadow-raised)]", // modals, dock, popovers
  glow:   "shadow-[var(--shadow-glow)]",   // subtle ambient — use sparingly
} as const;

export const BACKDROP = {
  blur:      "backdrop-blur-md",
  blurHeavy: "backdrop-blur-2xl",
  /** Modal/drawer scrim — consolidates what had drifted into 4 different
   *  hardcoded opacities (black/70, /80, /85, /90) across 4 files. */
  scrim:     "bg-[var(--backdrop-scrim)]",
} as const;

export type ElevationToken = keyof typeof ELEVATION;
