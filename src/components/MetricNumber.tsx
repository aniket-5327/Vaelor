import { useEffect, useRef } from "react";
import { motion, useReducedMotion, useMotionValue, useTransform, animate } from "motion/react";
import { FONT, MetricToken } from "../styles/typography";

export interface MetricNumberProps {
  /** Numeric value, formatted string (e.g. "82.5", "-0.4 kg/wk"), or null/undefined */
  value: number | string | null | undefined;
  /** Optional unit string (e.g. "%", "kcal", "kg", "sets"). Always rendered in system UI font. */
  unit?: string;
  /** Size token corresponding to TYPE.metric or standard scale */
  size?: MetricToken | "sm" | "md" | "lg";
  /** Whether to animate count-up transition on mount/update (only applied to pure numeric values) */
  animated?: boolean;
  /** Format with one decimal place */
  isDecimal?: boolean;
  /** Specific decimal count (overrides isDecimal if provided) */
  decimals?: number;
  /** Optional prefix sign/text (e.g. "+", "-") rendered in system UI font */
  prefix?: string;
  /** Fallback string when value is null, undefined, or empty (defaults to "--") rendered in sans-serif */
  fallback?: string;
  /** Custom wrapper class */
  className?: string;
  /** Custom unit styling class */
  unitClassName?: string;
  /** Custom sign/prefix styling class */
  signClassName?: string;
  /** Accessible label */
  ariaLabel?: string;
}

const SIZE_CLASSES: Record<MetricToken | "sm" | "md" | "lg", { number: string; unit: string; sign: string }> = {
  hero: {
    number: "text-4xl sm:text-5xl @[480px]:text-6xl",
    unit: "text-base sm:text-lg font-bold text-[var(--text-secondary)]",
    sign: "text-2xl sm:text-3xl @[480px]:text-4xl font-semibold text-[var(--text-secondary)]",
  },
  card: {
    number: "text-3xl md:text-4xl",
    unit: "text-xs uppercase font-semibold tracking-wide text-[var(--text-tertiary)]",
    sign: "text-xl md:text-2xl font-semibold text-[var(--text-secondary)]",
  },
  ring: {
    number: "text-4xl sm:text-5xl",
    unit: "text-xs uppercase tracking-wide text-[var(--text-disabled)]",
    sign: "text-2xl sm:text-3xl font-semibold text-[var(--text-secondary)]",
  },
  lg: {
    number: "text-2xl sm:text-3xl",
    unit: "text-xs uppercase font-semibold text-[var(--text-tertiary)]",
    sign: "text-lg sm:text-xl font-semibold text-[var(--text-secondary)]",
  },
  md: {
    number: "text-xl sm:text-2xl",
    unit: "text-[11px] uppercase font-semibold text-[var(--text-tertiary)]",
    sign: "text-base sm:text-lg font-semibold text-[var(--text-secondary)]",
  },
  sm: {
    number: "text-lg sm:text-xl",
    unit: "text-[10px] uppercase font-semibold text-[var(--text-tertiary)]",
    sign: "text-sm sm:text-base font-semibold text-[var(--text-secondary)]",
  },
};

/**
 * Animated number display that uses EDO display font for digits while
 * preserving layout stability and preventing horizontal jitter.
 */
function AnimatedValue({
  target,
  decimals,
  sizeClass,
}: {
  target: number;
  decimals: number;
  sizeClass: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const motionVal = useMotionValue(prefersReducedMotion ? target : 0);
  const decimalsRef = useRef(decimals);
  decimalsRef.current = decimals;

  const formatted = useTransform(motionVal, (latest) => {
    if (decimalsRef.current > 0) {
      return latest.toFixed(decimalsRef.current);
    }
    return Math.round(latest).toLocaleString();
  });

  useEffect(() => {
    if (prefersReducedMotion) {
      motionVal.set(target);
      return;
    }
    const controls = animate(motionVal, target, {
      duration: 0.65,
      ease: [0.16, 1, 0.3, 1],
    });
    return controls.stop;
  }, [target, prefersReducedMotion, motionVal]);

  return (
    <motion.span
      className={`${sizeClass} font-metric font-normal text-[var(--text-primary)] leading-none select-none [text-shadow:var(--metric-depth-shadow)] tabular-nums`}
    >
      {formatted}
    </motion.span>
  );
}

export function MetricNumber({
  value,
  unit,
  size = "card",
  animated = false,
  isDecimal = false,
  decimals,
  prefix,
  fallback = "--",
  className = "",
  unitClassName = "",
  signClassName = "",
  ariaLabel,
}: MetricNumberProps) {
  // Empty / null / undefined / NaN / non-finite / fallback states: Render fallback strictly in standard UI font (never EDO)
  if (
    value === null ||
    value === undefined ||
    value === "" ||
    value === "--" ||
    value === "N/A" ||
    value === "-" ||
    (typeof value === "number" && !Number.isFinite(value))
  ) {
    return (
      <span
        className={`inline-flex items-baseline ${FONT.body} text-[var(--text-disabled)] font-normal leading-none select-none ${className}`}
        aria-label={ariaLabel || "No data"}
      >
        <span className={SIZE_CLASSES[size].number}>{fallback}</span>
      </span>
    );
  }

  const effectiveDecimals = decimals !== undefined ? decimals : isDecimal ? 1 : 0;
  const sizeConfig = SIZE_CLASSES[size];

  // If pure number and animated requested:
  if (typeof value === "number" && animated) {
    const isNegative = value < 0;
    const absValue = Math.abs(value);
    const resolvedSign = prefix ? prefix : isNegative ? "−" : undefined;

    return (
      <span
        className={`inline-flex items-baseline gap-1 leading-none whitespace-nowrap ${className}`}
        aria-label={ariaLabel || `${resolvedSign || ""}${value}${unit ? ` ${unit}` : ""}`}
      >
        {resolvedSign && (
          <span className={`font-sans leading-none select-none self-center ${sizeConfig.sign} ${signClassName}`}>
            {resolvedSign}
          </span>
        )}
        <AnimatedValue target={absValue} decimals={effectiveDecimals} sizeClass={sizeConfig.number} />
        {unit && (
          <span className={`font-sans font-semibold leading-none select-none ${sizeConfig.unit} ${unitClassName}`}>
            {unit}
          </span>
        )}
      </span>
    );
  }

  // Parse string or static number into sign, numeric string, and trailing unit
  let strVal = typeof value === "number" ? (effectiveDecimals > 0 ? value.toFixed(effectiveDecimals) : Math.round(value).toLocaleString()) : String(value).trim();
  let explicitSign = prefix;
  let explicitUnit = unit;

  // Auto-parse sign if not supplied via prefix
  if (!explicitSign) {
    if (strVal.startsWith("+")) {
      explicitSign = "+";
      strVal = strVal.slice(1).trim();
    } else if (strVal.startsWith("-") || strVal.startsWith("−")) {
      explicitSign = "−";
      strVal = strVal.slice(1).trim();
    }
  } else {
    // If explicit prefix supplied, strip any redundant leading sign from strVal so signs never duplicate or enter EDO
    if (strVal.startsWith("+") || strVal.startsWith("-") || strVal.startsWith("−")) {
      strVal = strVal.slice(1).trim();
    }
  }

  // Auto-extract trailing unit and ensure only digits are rendered in EDO
  const match = strVal.match(/^([0-9.,]+)\s*([a-zA-Z/%]+.*)$/);
  if (match) {
    strVal = match[1];
    if (!explicitUnit) {
      explicitUnit = match[2];
    }
  }

  return (
    <span
      className={`inline-flex items-baseline gap-1 leading-none whitespace-nowrap ${className}`}
      aria-label={ariaLabel || `${explicitSign || ""}${strVal}${explicitUnit ? ` ${explicitUnit}` : ""}`}
    >
      {explicitSign && (
        <span className={`font-sans leading-none select-none self-center ${sizeConfig.sign} ${signClassName}`}>
          {explicitSign}
        </span>
      )}
      <span
        className={`${sizeConfig.number} font-metric font-normal text-[var(--text-primary)] leading-none select-none [text-shadow:var(--metric-depth-shadow)] tabular-nums`}
      >
        {strVal}
      </span>
      {explicitUnit && (
        <span className={`font-sans font-semibold leading-none select-none ${sizeConfig.unit} ${unitClassName}`}>
          {explicitUnit}
        </span>
      )}
    </span>
  );
}
