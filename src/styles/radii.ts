/**
 * Vaelor Design System v2 — Radius Tokens
 *
 * Four steps only. Phase 1: definitions only.
 *   sm  8px  → chips, inputs
 *   md  12px → compact cards, buttons
 *   lg  16px → default card
 *   full     → pills, avatars
 */

export const RADIUS = {
  sm:   "rounded-lg",   // 8px
  md:   "rounded-xl",   // 12px
  lg:   "rounded-2xl",  // 16px
  full: "rounded-full",
} as const;

// ── Semantic radii ─────────────────────────────────────────────────────────────
export const CARD_RADIUS         = RADIUS.lg;   // 16
export const INPUT_RADIUS        = RADIUS.md;   // 12
