/**
 * Vaelor Design System v2 — Spacing Scale
 *
 * Base-4 grid. NO half-steps (no x.5 → 2px/6px/10px/14px) and no arbitrary px.
 * Phase 1: definitions only.
 */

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
