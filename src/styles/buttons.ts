/**
 * Vaelor Design System v2 — Button Hierarchy
 *
 * Five tiers, four sizes. One Primary per view. Composed from the same
 * COLOR/TEXT/BACKGROUND/BORDER tokens every other surface uses (colors.ts),
 * so a theme switch re-themes every button with zero changes here — dark
 * mode's rendered values are unchanged from before the theme system existed.
 */
import { RADIUS } from "./radii";
import { COLOR, TEXT, BACKGROUND, BORDER } from "./colors";

export const BUTTON_BASE =
  `inline-flex items-center justify-center font-semibold ${RADIUS.md} transition-[transform,background-color,border-color,opacity] duration-150 ease-out ` +
  `active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ` +
  `disabled:opacity-40 disabled:pointer-events-none`;

export const BUTTON_SIZE = {
  lg:   "h-[52px] px-6 text-sm", // 52px — hero CTA
  md:   "h-11 px-5 text-sm",     // 44px — default, min tap target
  sm:   "h-9 px-4 text-xs",      // 36px — compact/inline
  icon: "h-11 w-11",             // 44px square
} as const;
export type ButtonSize = keyof typeof BUTTON_SIZE;

export const BUTTON_VARIANT = {
  // Theme-aware on-primary ink: dark zinc (#09090B) on emerald-500 (#10B981)
  // in dark mode (7.84:1; hover #34D399 = 10.35:1) and white on emerald-700
  // (#047857) in light mode (5.48:1; hover #065F46 = 7.68:1).
  primary:   `${COLOR.success.solid} ${COLOR.success.solidHover} text-[var(--text-on-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_8px_rgba(16,185,129,0.22)]`,
  secondary: `${BACKGROUND.raised} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:border-[var(--border-strong)] ${TEXT.primary} shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`,
  ghost:     `bg-transparent ${TEXT.secondary} hover:bg-[var(--surface-default)]`,
  danger:    `bg-transparent ${COLOR.danger.text} border ${COLOR.danger.border} hover:${COLOR.danger.tint}`,
  // Premium's fill flips from light gold (dark mode) to deep bronze (light
  // mode) — the on-color ink needs to flip with it, so it's a dedicated
  // theme-aware var rather than a fixed literal.
  premium:   `${COLOR.premium.solid} ${COLOR.premium.solidHover} text-[var(--color-premium-ink)]`,
} as const;
export type ButtonVariant = keyof typeof BUTTON_VARIANT;

/** Compose a full button class, e.g. button("primary", "lg"). */
export function button(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return `${BUTTON_BASE} ${BUTTON_SIZE[size]} ${BUTTON_VARIANT[variant]}`;
}
