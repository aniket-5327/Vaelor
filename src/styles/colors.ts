/**
 * Vaelor Design System v2 — Color Tokens
 *
 * Single source of truth for color. Screens consume these tokens; they must
 * never hard-code raw color literals. Values are Tailwind utility class strings
 * (for direct use in className) alongside raw hex (for reference / canvas / SVG).
 *
 * Hue policy — 4 functional + 1 premium:
 *   emerald → success / brand / recovery-positive
 *   indigo  → intelligence / analytics / data-viz / links
 *   amber   → warning
 *   red     → danger
 *   gold    → premium (Vaelor Plus surfaces only)
 *
 * Every other hue (sky, blue, cyan, purple, violet, fuchsia, pink, orange,
 * rose, teal, yellow, lime) is NON-SYSTEM — map via LEGACY_COLOR_MAP.
 *
 * Phase 1: definitions only. No screen consumes these yet, so adding this file
 * changes no rendered output.
 */

// ── Raw palette (reference values; e.g. SVG gradients, canvas, charts) ────────
export const PALETTE = {
  emerald: { base: "#10B981", bright: "#34D399" },
  indigo:  { base: "#6366F1", bright: "#818CF8" },
  amber:   { base: "#F59E0B", bright: "#FBBF24" },
  red:     { base: "#EF4444", bright: "#F87171" },
  gold:    { base: "#E6B450", bright: "#F0C97A" },
  zinc: {
    50: "#FAFAFA", 200: "#E4E4E7", 300: "#D4D4D8", 400: "#A1A1AA",
    500: "#71717A", 700: "#3F3F46", 800: "#27272A", 900: "#18181B", 950: "#09090B",
  },
  bg: { canvas: "#050505", surface: "#0A0A0B", raised: "#111113" },
} as const;

// ── Background elevation (3 steps) ────────────────────────────────────────────
export const BACKGROUND = {
  canvas:  "bg-[#050505]", // app base
  surface: "bg-[#0A0A0B]", // cards, panels
  raised:  "bg-[#111113]", // modals, dock, popovers
  // Translucent variants for blurred chrome (top bar, floating dock).
  canvasBlur: "bg-[#050505]/80",
  raisedBlur: "bg-[#111113]/80",
} as const;

// ── Translucent surfaces (cards layered over a busy canvas) ───────────────────
export const SURFACE = {
  subtle:  "bg-white/[0.02]",
  default: "bg-white/[0.04]",
} as const;

// ── Borders ───────────────────────────────────────────────────────────────────
export const BORDER = {
  hairline: "border-white/5",  // ~spec 6%; nearest native step + matches dominant existing usage
  default:  "border-white/10", // inputs, dividers, interactive edges
  strong:   "border-white/20", // hover / active / focus
} as const;

// ── Text ────────────────────────────────────────────────────────────────────
export const TEXT = {
  primary:   "text-white",    // #FFFFFF — headings, key values
  secondary: "text-zinc-300", // #D4D4D8 — subheadings
  tertiary:  "text-zinc-400", // #A1A1AA — captions, labels
  disabled:  "text-zinc-500", // #71717A — placeholders
} as const;

// ── Semantic / accent colors ──────────────────────────────────────────────────
// Each token exposes only the treatments a screen actually needs. All entries are
// full Tailwind class literals so the scanner can statically detect them.
export const COLOR = {
  success: {
    text: "text-emerald-400", solid: "bg-emerald-500", solidHover: "hover:bg-emerald-400",
    tint: "bg-emerald-500/10", border: "border-emerald-500/20", ring: "ring-emerald-500/40", hex: PALETTE.emerald,
  },
  warning: {
    text: "text-amber-400", textMuted: "text-amber-400/70", solid: "bg-amber-500", solidHover: "hover:bg-amber-400",
    tint: "bg-amber-500/10", border: "border-amber-500/20", ring: "ring-amber-500/40", hex: PALETTE.amber,
  },
  danger: {
    text: "text-red-400", solid: "bg-red-500", solidHover: "hover:bg-red-400",
    tint: "bg-red-500/10", border: "border-red-500/20", ring: "ring-red-500/40", hex: PALETTE.red,
  },
  intelligence: {
    text: "text-indigo-400", solid: "bg-indigo-500", solidHover: "hover:bg-indigo-400",
    tint: "bg-indigo-500/10", border: "border-indigo-500/20", ring: "ring-indigo-500/40", hex: PALETTE.indigo,
  },
  premium: {
    text: "text-[#E6B450]", solid: "bg-[#E6B450]", solidHover: "hover:bg-[#F0C97A]",
    tint: "bg-[#E6B450]/10", border: "border-[#E6B450]/20", ring: "ring-[#E6B450]/40", hex: PALETTE.gold,
  },
} as const;

export type SemanticColor = keyof typeof COLOR;

// ── Migration helper: non-system hue → semantic token ─────────────────────────
// Used by the screen migration to rewrite stray accent colors deterministically.
export const LEGACY_COLOR_MAP: Record<string, SemanticColor> = {
  sky: "intelligence", blue: "intelligence", cyan: "intelligence",
  purple: "intelligence", violet: "intelligence", fuchsia: "intelligence", pink: "intelligence",
  teal: "success", green: "success", lime: "success",
  orange: "warning", yellow: "warning",
  rose: "danger",
};
