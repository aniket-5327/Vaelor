/**
 * Vaelor Design System v2 — Button Hierarchy
 *
 * Five tiers, four sizes. One Primary per view. Variant strings are written as
 * full class literals (so the Tailwind scanner detects every state, including
 * `hover:` and `focus-visible:`); the comments note which color token each
 * realizes. Phase 1: definitions only — no screen uses these yet.
 */
import { RADIUS } from "./radii";

export const BUTTON_BASE =
  `inline-flex items-center justify-center font-semibold ${RADIUS.md} transition-all ` +
  `active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20 ` +
  `disabled:opacity-40 disabled:pointer-events-none`;

export const BUTTON_SIZE = {
  lg:   "h-[52px] px-6 text-sm", // 52px — hero CTA
  md:   "h-11 px-5 text-sm",     // 44px — default, min tap target
  sm:   "h-9 px-4 text-xs",      // 36px — compact/inline
  icon: "h-11 w-11",             // 44px square
} as const;
export type ButtonSize = keyof typeof BUTTON_SIZE;

export const BUTTON_VARIANT = {
  primary:   "bg-emerald-500 hover:bg-emerald-400 text-white",                         // color.success
  secondary: "bg-[#0A0A0B] border border-white/10 hover:border-white/20 text-white",   // surface + border
  ghost:     "bg-transparent text-zinc-300 hover:bg-white/5",                          // low-emphasis
  danger:    "bg-transparent text-red-400 border border-red-500/20 hover:bg-red-500/10", // color.danger
  premium:   "bg-[#E6B450] hover:bg-[#F0C97A] text-[#050505]",                         // color.premium
} as const;
export type ButtonVariant = keyof typeof BUTTON_VARIANT;

/** Compose a full button class, e.g. button("primary", "lg"). */
export function button(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return `${BUTTON_BASE} ${BUTTON_SIZE[size]} ${BUTTON_VARIANT[variant]}`;
}
