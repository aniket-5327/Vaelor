/**
 * Vaelor Design System v2 — Badge System
 *
 * One pill, six semantic variants, composed from the color + radius tokens
 * (single source of truth). Phase 1: definitions only — no screen uses these yet.
 *
 * Note: 11px text and py-0.5 padding are the badge component's own internal
 * spec (DS v2 §5), intentionally distinct from the 12px-min body rule and the
 * 4px layout grid. Sanctioned per typography.ts's documented exception #4 —
 * see that file for the full list of sanctioned sub-12px exceptions across
 * the app.
 */
import { COLOR, TEXT, type SemanticColor } from "./colors";
import { RADIUS } from "./radii";

export type BadgeVariant = SemanticColor | "neutral";

const NEUTRAL = {
  text: TEXT.tertiary,
  tint: "bg-[var(--surface-default)]",
  border: "border-[var(--badge-neutral-border)]",
} as const;

/** Shared pill shell. */
export const BADGE_BASE =
  `inline-flex items-center gap-1 ${RADIUS.full} px-2 py-0.5 ` +
  `text-[11px] font-medium uppercase tracking-[0.08em]`;

/** Tinted pill, e.g. badge("success") or badge("intelligence"). */
export function badge(variant: BadgeVariant): string {
  const c = variant === "neutral" ? NEUTRAL : COLOR[variant];
  return `${BADGE_BASE} ${c.tint} ${c.text} border ${c.border}`;
}

/** Live-status variant: a small filled dot + label, e.g. statusDot("warning"). */
export function statusDot(variant: BadgeVariant): string {
  const c = variant === "neutral" ? NEUTRAL : COLOR[variant];
  return `inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.08em] ${c.text}`;
}

export { sectionHeadingPill, SectionHeading, type SectionHeadingVariant } from "../components/SectionHeading";
