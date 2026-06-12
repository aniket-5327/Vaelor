/**
 * Vaelor Design System v2 — Elevation & Shadow Tokens
 *
 * Inline cards are flat (hairline border only). Shadow is reserved for the
 * raised layer (modals, the floating dock, popovers). Phase 1: definitions only.
 */

export const ELEVATION = {
  flat:   "",                                               // inline cards — border only, no shadow
  raised: "shadow-[0_8px_32px_rgba(0,0,0,0.6)]",            // modals, dock, popovers
  glow:   "shadow-[0_0_50px_-10px_rgba(255,255,255,0.02)]", // subtle ambient — use sparingly
} as const;

export const BACKDROP = {
  blur:      "backdrop-blur-md",
  blurHeavy: "backdrop-blur-2xl",
} as const;

export type ElevationToken = keyof typeof ELEVATION;
