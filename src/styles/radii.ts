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

export const RADIUS_PX = { sm: 8, md: 12, lg: 16 } as const;

export type RadiusToken = keyof typeof RADIUS;

// ── Semantic radii ─────────────────────────────────────────────────────────────
export const CARD_RADIUS         = RADIUS.lg;   // 16
export const CARD_RADIUS_COMPACT = RADIUS.md;   // 12
export const BUTTON_RADIUS       = RADIUS.md;   // 12
export const INPUT_RADIUS        = RADIUS.md;   // 12
export const CHIP_RADIUS         = RADIUS.sm;   // 8
export const PILL_RADIUS         = RADIUS.full;
