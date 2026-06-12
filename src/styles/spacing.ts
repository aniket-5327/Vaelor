/**
 * Vaelor Design System v2 — Spacing Scale
 *
 * Base-4 grid. NO half-steps (no x.5 → 2px/6px/10px/14px) and no arbitrary px.
 * Phase 1: definitions only.
 */

export const SPACE = {
  xs:    { unit: 1,  px: 4 },
  sm:    { unit: 2,  px: 8 },
  md:    { unit: 3,  px: 12 },
  base:  { unit: 4,  px: 16 },
  lg:    { unit: 5,  px: 20 },
  xl:    { unit: 6,  px: 24 },
  "2xl": { unit: 8,  px: 32 },
  "3xl": { unit: 12, px: 48 },
} as const;

export type SpaceToken = keyof typeof SPACE;

/**
 * Returns a spacing utility class on the 4px grid.
 * Example: spacing("gap", "md") -> "gap-3", spacing("px", "xl") -> "px-6".
 */
export function spacing(prefix: string, token: SpaceToken): string {
  return `${prefix}-${SPACE[token].unit}`;
}

// ── Semantic layout spacing ────────────────────────────────────────────────────
export const LAYOUT = {
  screenGutter:       "p-6",   // 24 — screen edge padding
  cardPadding:        "p-5",   // 20 — default card
  cardPaddingCompact: "p-4",   // 16 — compact card
  sectionGap:         "gap-6", // 24 — between major sections
  stackGap:           "gap-3", // 12 — related items
  stackGapTight:      "gap-2", //  8 — tight stacks
  inlineGap:          "gap-2", //  8 — icon + label
} as const;
