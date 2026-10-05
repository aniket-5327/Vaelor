/**
 * SectionHeading — Global Section Heading Capsule System (DS v2)
 *
 * Every section heading that is NOT inside another card must be enclosed
 * in a capsule/pill with the respective page's color system and subtle glow.
 *
 * Variants:
 * - nutrition (amber / warning)
 * - training  (sky / info)
 * - recovery  (indigo / intelligence)
 * - progress  (emerald / success)
 * - neutral   (surface hover / neutral white)
 */

import React from "react";
import { RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { TEXT } from "../styles/colors";

export type SectionHeadingVariant =
  | "nutrition"
  | "warning"
  | "training"
  | "info"
  | "recovery"
  | "intelligence"
  | "progress"
  | "success"
  | "neutral";

const VARIANT_CLASSES: Record<SectionHeadingVariant, string> = {
  nutrition:
    "bg-[var(--color-warning-tint)] border-[var(--color-warning-border)] text-[var(--color-warning-text)] shadow-[0_0_15px_var(--icon-badge-glow-warning-soft)]",
  warning:
    "bg-[var(--color-warning-tint)] border-[var(--color-warning-border)] text-[var(--color-warning-text)] shadow-[0_0_15px_var(--icon-badge-glow-warning-soft)]",
  training:
    "bg-[var(--color-info-tint)] border-[var(--color-info-border)] text-[var(--color-info-text)] shadow-[0_0_15px_var(--icon-badge-glow-info-soft)]",
  info:
    "bg-[var(--color-info-tint)] border-[var(--color-info-border)] text-[var(--color-info-text)] shadow-[0_0_15px_var(--icon-badge-glow-info-soft)]",
  recovery:
    "bg-[var(--color-intelligence-tint)] border-[var(--color-intelligence-border)] text-[var(--color-intelligence-text)] shadow-[0_0_15px_var(--icon-badge-glow-intelligence)]",
  intelligence:
    "bg-[var(--color-intelligence-tint)] border-[var(--color-intelligence-border)] text-[var(--color-intelligence-text)] shadow-[0_0_15px_var(--icon-badge-glow-intelligence)]",
  progress:
    "bg-[var(--color-success-tint)] border-[var(--color-success-border)] text-[var(--color-success-text)] shadow-[0_0_15px_var(--icon-badge-glow-success)]",
  success:
    "bg-[var(--color-success-tint)] border-[var(--color-success-border)] text-[var(--color-success-text)] shadow-[0_0_15px_var(--icon-badge-glow-success)]",
  neutral:
    "bg-[var(--surface-hover)] border-[var(--border-default)] text-[var(--text-primary)] shadow-[0_0_15px_var(--badge-glow)]",
};

export const SECTION_HEADING_BASE =
  `inline-flex items-center gap-1.5 ${RADIUS.full} px-3.5 py-1.5 ` +
  `${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] border whitespace-nowrap shrink-0`;

/**
 * Returns class string for a section heading capsule.
 */
export function sectionHeadingPill(variant: SectionHeadingVariant = "nutrition"): string {
  return `${SECTION_HEADING_BASE} ${VARIANT_CLASSES[variant]}`;
}

export interface SectionHeadingProps {
  children: React.ReactNode;
  variant?: SectionHeadingVariant;
  className?: string;
  asTitle?: boolean;
}

export function SectionHeading({
  children,
  variant = "nutrition",
  className = "",
  asTitle = false,
}: SectionHeadingProps) {
  if (asTitle) {
    return (
      <h2 className={`${FONT.display} text-base font-bold ${TEXT.primary} tracking-tight ${className}`}>
        {children}
      </h2>
    );
  }
  return (
    <span className={`${sectionHeadingPill(variant)} ${className}`}>
      {children}
    </span>
  );
}
