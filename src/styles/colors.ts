/**
 * Vaelor Design System v2 — Color Tokens
 *
 * Single source of truth for color. Screens consume these tokens; they must
 * never hard-code raw color literals. Every value below resolves through a
 * CSS custom property defined in src/index.css (`:root` = dark, `:root[data-theme="light"]`
 * = light) so a single theme switch re-themes every consumer with zero
 * component-level changes. Dark-mode values are byte-identical in rendered
 * pixels to the pre-theme-system hardcoded tokens — this file only changed
 * *how* the color is expressed (a CSS var instead of a literal), never what
 * it resolves to for dark.
 *
 * Hue policy — 5 functional + 1 premium:
 *   emerald → success / brand / recovery-positive
 *   indigo  → intelligence / analytics / data-viz / links
 *   amber   → warning
 *   red     → danger
 *   sky     → info (Training page identity)
 *   gold    → premium (Vaelor Plus surfaces only)
 *
 * Every other hue (blue, cyan, purple, violet, fuchsia, pink, orange,
 * rose, teal, yellow, lime) is NON-SYSTEM — map via LEGACY_COLOR_MAP.
 */

// ── Raw palette (reference values; e.g. SVG gradients, canvas, charts) ────────
// Dark-mode reference only — light-mode equivalents live in styles/theme.ts's
// per-screen SVG gradient helpers, since a plain hex can't carry theme state.
export const PALETTE = {
  emerald: { base: "#10B981", bright: "#34D399" },
  indigo:  { base: "#6366F1", bright: "#818CF8" },
  amber:   { base: "#F59E0B", bright: "#FBBF24" },
  red:     { base: "#EF4444", bright: "#F87171" },
  sky:     { base: "#38BDF8", bright: "#7DD3FC" },
  gold:    { base: "#E6B450", bright: "#F0C97A" },
  zinc: {
    50: "#FAFAFA", 200: "#E4E4E7", 300: "#D4D4D8", 400: "#A1A1AA",
    500: "#71717A", 700: "#3F3F46", 800: "#27272A", 900: "#18181B", 950: "#09090B",
  },
  bg: { canvas: "#0D0D0D", surface: "#141414", raised: "#1B1B1B" },
} as const;

// ── Background elevation (3 steps) ────────────────────────────────────────────
export const BACKGROUND = {
  canvas:  "bg-[var(--bg-canvas)]",
  surface: "bg-[var(--bg-surface)]",
  raised:  "bg-[var(--bg-raised)]",
  canvasBlur: "bg-[var(--bg-canvas-blur)]",
  raisedBlur: "bg-[var(--bg-raised-blur)]",
} as const;

// ── Translucent surfaces (cards layered over a busy canvas) ───────────────────
// Dark keeps the exact white-opacity steps; light gets its own calibration
// (see audit — the same opacity read on white is imperceptible).
export const SURFACE = {
  subtle:  "bg-[var(--surface-subtle)]",
  default: "bg-[var(--surface-default)]",
  /** Hover/active state for subtle/default surfaces — consolidates the
   *  undeclared bg-white/10, /[0.06], /[0.08] literals found across every
   *  screen in the light-mode audit into one calibrated step. */
  hover:   "bg-[var(--surface-hover)]",
} as const;

// ── Borders ───────────────────────────────────────────────────────────────────
export const BORDER = {
  hairline: "border-[var(--border-hairline)]",
  default:  "border-[var(--border-default)]",
  strong:   "border-[var(--border-strong)]",
} as const;

// ── Text ────────────────────────────────────────────────────────────────────
export const TEXT = {
  primary:   "text-[var(--text-primary)]",
  secondary: "text-[var(--text-secondary)]",
  tertiary:  "text-[var(--text-tertiary)]",
  disabled:  "text-[var(--text-disabled)]",
} as const;

// ── Semantic / accent colors ──────────────────────────────────────────────────
// Each token exposes only the treatments a screen actually needs. tint/border/ring
// are pre-composed color-mix() results (defined in index.css) rather than a
// Tailwind opacity modifier over an arbitrary var() — guarantees an identical
// alpha-blended pixel independent of Tailwind's JIT var-color detection.
export const COLOR = {
  success: {
    text: "text-[var(--color-success-text)]", solid: "bg-[var(--color-success)]", solidHover: "hover:bg-[var(--color-success-hover)]",
    tint: "bg-[var(--color-success-tint)]", border: "border-[var(--color-success-border)]", ring: "ring-[var(--color-success-ring)]", hex: PALETTE.emerald,
  },
  warning: {
    text: "text-[var(--color-warning-text)]", textMuted: "text-[var(--color-warning-text-muted)]", solid: "bg-[var(--color-warning)]", solidHover: "hover:bg-[var(--color-warning-hover)]",
    tint: "bg-[var(--color-warning-tint)]", border: "border-[var(--color-warning-border)]", ring: "ring-[var(--color-warning-ring)]", hex: PALETTE.amber,
  },
  danger: {
    text: "text-[var(--color-danger-text)]", solid: "bg-[var(--color-danger)]", solidHover: "hover:bg-[var(--color-danger-hover)]",
    tint: "bg-[var(--color-danger-tint)]", border: "border-[var(--color-danger-border)]", ring: "ring-[var(--color-danger-ring)]", hex: PALETTE.red,
  },
  intelligence: {
    text: "text-[var(--color-intelligence-text)]", solid: "bg-[var(--color-intelligence)]", solidHover: "hover:bg-[var(--color-intelligence-hover)]",
    tint: "bg-[var(--color-intelligence-tint)]", border: "border-[var(--color-intelligence-border)]", ring: "ring-[var(--color-intelligence-ring)]", hex: PALETTE.indigo,
  },
  /** Training page identity (sky blue) — distinct from intelligence/indigo
   *  (already owned by Recovery) so the two stay visually distinguishable. */
  info: {
    text: "text-[var(--color-info-text)]", solid: "bg-[var(--color-info)]", solidHover: "hover:bg-[var(--color-info-hover)]",
    tint: "bg-[var(--color-info-tint)]", border: "border-[var(--color-info-border)]", ring: "ring-[var(--color-info-ring)]", hex: PALETTE.sky,
  },
  premium: {
    text: "text-[var(--color-premium)]", solid: "bg-[var(--color-premium)]", solidHover: "hover:bg-[var(--color-premium-hover)]",
    tint: "bg-[var(--color-premium-tint)]", border: "border-[var(--color-premium-border)]", ring: "ring-[var(--color-premium-ring)]", hex: PALETTE.gold,
  },
  /** The "on target" / calm neutral fill — NEVER literal white or black.
   *  Added to fix the bg-white-on-white bug found in Progress's macro bars,
   *  Progress's calorie-adherence bars, and Weekly Report's score bars. */
  neutral: {
    text: "text-[var(--text-secondary)]", solid: "bg-[var(--color-neutral-solid)]",
    tint: "bg-[var(--border-default)]", border: "border-[var(--border-default)]",
  },
} as const;

export type SemanticColor = keyof typeof COLOR;

// ── Migration helper: non-system hue → semantic token ─────────────────────────
// Used by the screen migration to rewrite stray accent colors deterministically.
export const LEGACY_COLOR_MAP: Record<string, SemanticColor> = {
  blue: "intelligence", cyan: "intelligence",
  purple: "intelligence", violet: "intelligence", fuchsia: "intelligence", pink: "intelligence",
  teal: "success", green: "success", lime: "success",
  orange: "warning", yellow: "warning",
  rose: "danger",
};
