/**
 * Vaelor Typography System
 *
 * Three-level hierarchy for consistent visual language across all screens.
 * Use these primitives instead of scattering Tailwind classes.
 */

// ============================================================
// LEVEL 1 — HEADINGS
// Purpose: Screen titles, card titles, section titles, major UI labels
// ============================================================
export const TYPOGRAPHY = {
  // LEVEL 1 — HEADINGS
  heading: {
    base: "font-sans font-semibold text-white tracking-tight",
    // Variants for different heading contexts
    screenTitle: "font-sans font-semibold text-white tracking-tight text-lg",
    cardTitle: "font-sans font-semibold text-white tracking-tight",
    sectionTitle: "font-sans font-semibold text-white tracking-tight",
    userName: "font-sans font-semibold text-white tracking-tight",
  },

  // LEVEL 2 — SECTION LABELS
  // Purpose: Metadata labels, category markers, status indicators
  label: {
    base: "text-[10px] uppercase font-medium tracking-[0.15em] text-zinc-400",
    // Variant for labels that need more emphasis (like status badges)
    emphasized: "text-[10px] uppercase font-semibold tracking-[0.15em] text-zinc-300",
    // Variant for labels with semantic color
    success: "text-[10px] uppercase font-medium tracking-[0.15em] text-emerald-400",
    warning: "text-[10px] uppercase font-medium tracking-[0.15em] text-yellow-500",
    error: "text-[10px] uppercase font-medium tracking-[0.15em] text-red-400",
  },

  // LEVEL 3 — CONTENT
  // Purpose: Descriptions, status text, values, explanations
  content: {
    base: "text-sm font-normal text-zinc-200",
    // Variant for slightly larger content (e.g., status values)
    large: "text-base font-normal text-zinc-200",
    // Variant for slightly smaller supporting text
    small: "text-xs font-normal text-zinc-300",
    // Variant for muted/secondary content
    muted: "text-xs font-normal text-zinc-400",
    // Variant for high-contrast important content
    emphasis: "text-sm font-normal text-white",
  },

  // SPECIAL CASES — Only for actual code/IDs/technical info
  code: {
    base: "font-mono text-[10px] text-zinc-400",
  },
};

// ============================================================
// QUICK REFERENCE FOR COMMON UI ELEMENTS
// ============================================================
export const UI_ELEMENTS = {
  // Drawer/Panel headers
  drawerHeader: "font-sans font-semibold text-white tracking-tight",
  drawerSubheader: "text-[10px] uppercase font-medium tracking-[0.15em] text-zinc-400",

  // Form labels
  formLabel: "text-[10px] uppercase font-medium tracking-[0.15em] text-zinc-400",

  // Input/Select
  input: "bg-zinc-900 border border-white/5 rounded-xl p-3 text-white text-sm focus:outline-none focus:border-white/20 transition-colors font-normal",

  // Buttons
  buttonText: "text-xs uppercase tracking-[0.15em] font-semibold",
  buttonTextSmall: "text-[10px] uppercase tracking-[0.15em] font-semibold",

  // Card titles
  cardTitle: "font-sans font-semibold text-white tracking-tight",

  // Status badges
  statusLabel: "text-[10px] uppercase font-medium tracking-[0.15em]",

  // Error messages
  errorMessage: "text-xs font-normal text-red-400",
};

// ============================================================
// HELPER FUNCTION FOR RESPONSIVE TYPOGRAPHY
// ============================================================
export function getResponsiveLabel() {
  // For labels that should be slightly larger on sm+ screens
  return "text-[9px] sm:text-[10px] uppercase font-medium tracking-[0.15em] text-zinc-400";
}

// ============================================================
// DEPRECATED PATTERNS TO AVOID
// ============================================================
// DO NOT USE:
// - font-mono for normal UI text (only for actual code)
// - tracking-widest (use tracking-[0.15em])
// - tracking-[0.25em] (use tracking-[0.15em])
// - tracking-[0.3em] (use tracking-[0.15em])
// - tracking-[0.2em] (standardize to tracking-[0.15em])
// - Mixed font sizes without purpose
// - Military/dashboard terminal styling
