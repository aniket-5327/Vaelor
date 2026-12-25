/**
 * Pure Y-axis domain, tick, and coordinate helpers for ProgressScreen charts
 * (Weekly Weight Trend and Daily Sleep Log).
 *
 * Guarantees bar heights match Y-axis gridlines and reference lines strictly
 * without flex compression or artificial minimum-height distortion.
 */

export const WEIGHT_CHART_WEEKS = 6;
export const SLEEP_CHART_DAYS = 7;

const WEIGHT_MIN_SPAN_KG = 4;
const WEIGHT_MIN_SPAN_LBS = 8;
const WEIGHT_NICE_STEPS = [0.5, 1, 2, 3, 4, 5, 10, 15, 20, 25, 50];
const WEIGHT_TICK_INTERVALS = 3; // 4 evenly spaced ticks

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface ChartTick {
  value: number;
  pct: number;
  label: string;
}

export type GoalLineStatus = "none" | "in_range" | "above" | "below";

export interface WeightChartScale {
  hasData: boolean;
  yMin: number;
  yMax: number;
  step: number;
  ticks: ChartTick[];
  goalStatus: GoalLineStatus;
  goalPct: number | null;
}

export interface SleepChartScale {
  yMin: 0;
  yMax: 10 | 12;
  targetHours: 7;
  targetPct: number;
  ticks: ChartTick[];
}

function roundClean(value: number): number {
  return Math.round(value * 100) / 100;
}

function clampPct(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.max(0, Math.min(100, pct));
}

function formatTickValue(value: number): string {
  const rounded = roundClean(value);
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

/**
 * Formats a calendar week start date ("YYYY-MM-DD" or Date) as a uniform
 * single-line short date ("MMM d", e.g., "Nov 16", "Dec 21").
 */
export function formatShortWeekDate(startDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (match) {
    const monthIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return `${SHORT_MONTHS[monthIdx]} ${day}`;
    }
  }
  return startDate;
}

/**
 * Formats sleep duration in minutes into a compact single-line hour readout
 * for floating bar labels (e.g., 480 -> "8h", 450 -> "7.5h", 390 -> "6.5h").
 */
export function formatCompactSleepHours(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0h";
  const roundedTenths = Math.round((minutes / 60) * 10) / 10;
  return Number.isInteger(roundedTenths) ? `${roundedTenths}h` : `${roundedTenths.toFixed(1)}h`;
}

/**
 * Computes exact bar height percentage strictly relative to `[yMin, yMax]`.
 */
export function computeValuePct(value: number, yMin: number, yMax: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(yMin) || !Number.isFinite(yMax) || yMax <= yMin) {
    return 0;
  }
  return clampPct(((value - yMin) / (yMax - yMin)) * 100);
}

/**
 * Computes a rounded `[yMin, yMax]` domain with 4 evenly spaced nice ticks
 * for the Weekly Weight Trend chart (all inputs in the active display unit).
 *
 * - Enforces a minimum span of 4 kg / 8 lbs so small fluctuations stay proportionate.
 * - Includes padding so logged bars sit strictly above 0% and below 100%.
 * - Includes `goalWeight` inside the domain only when it sits within a reasonable
 *   band of the logged window; otherwise reports `"above"` / `"below"` so the UI
 *   can show a clamped indicator without crushing the bars.
 */
export function computeWeightChartScale(
  weightsInDisplayUnit: number[],
  goalWeightDisplay: number | null | undefined,
  unit: "kg" | "lbs"
): WeightChartScale {
  const validWeights = weightsInDisplayUnit.filter((w) => Number.isFinite(w) && w > 0);
  if (validWeights.length === 0) {
    return {
      hasData: false,
      yMin: 0,
      yMax: 0,
      step: 0,
      ticks: [],
      goalStatus: "none",
      goalPct: null,
    };
  }

  const minLogged = Math.min(...validWeights);
  const maxLogged = Math.max(...validWeights);
  const loggedSpread = Math.max(0, maxLogged - minLogged);
  const minSpan = unit === "lbs" ? WEIGHT_MIN_SPAN_LBS : WEIGHT_MIN_SPAN_KG;
  const baseSpan = Math.max(minSpan, loggedSpread);

  const hasValidGoal =
    typeof goalWeightDisplay === "number" &&
    Number.isFinite(goalWeightDisplay) &&
    goalWeightDisplay > 0;

  const maxGoalBand = baseSpan * 1.5;
  let includeGoalInDomain = false;
  if (hasValidGoal) {
    const distanceOutside =
      goalWeightDisplay < minLogged
        ? minLogged - goalWeightDisplay
        : goalWeightDisplay > maxLogged
        ? goalWeightDisplay - maxLogged
        : 0;
    includeGoalInDomain = distanceOutside <= maxGoalBand;
  }

  const rawMin = includeGoalInDomain && hasValidGoal ? Math.min(minLogged, goalWeightDisplay) : minLogged;
  const rawMax = includeGoalInDomain && hasValidGoal ? Math.max(maxLogged, goalWeightDisplay) : maxLogged;
  const rawSpread = Math.max(0, rawMax - rawMin);

  // Margin ensures every logged bar renders visibly above 0% with label headroom below 100%.
  const margin = Math.max(unit === "lbs" ? 0.6 : 0.3, rawSpread * 0.12);
  const paddedMin = rawMin - margin;
  const paddedMax = rawMax + margin;
  const requiredSpan = Math.max(minSpan, paddedMax - paddedMin);

  let chosenStep = Math.ceil(requiredSpan / WEIGHT_TICK_INTERVALS / 10) * 10;
  let chosenMin = Math.floor(paddedMin / chosenStep) * chosenStep;

  for (const candidateStep of WEIGHT_NICE_STEPS) {
    const candidateSpan = candidateStep * WEIGHT_TICK_INTERVALS;
    if (candidateSpan < requiredSpan - 1e-9) continue;

    // Anchor on step multiples while keeping [paddedMin, paddedMax] strictly inside.
    const center = (rawMin + rawMax) / 2;
    let candidateMin = Math.floor((center - candidateSpan / 2) / candidateStep) * candidateStep;
    if (candidateMin > paddedMin) {
      candidateMin = Math.floor(paddedMin / candidateStep) * candidateStep;
    }
    if (candidateMin + candidateSpan < paddedMax) {
      const shiftedUp = candidateMin + candidateStep;
      if (shiftedUp <= paddedMin + 1e-9 && shiftedUp + candidateSpan >= paddedMax - 1e-9) {
        candidateMin = shiftedUp;
      } else {
        continue;
      }
    }

    chosenStep = candidateStep;
    chosenMin = roundClean(candidateMin);
    break;
  }

  const yMin = roundClean(chosenMin);
  const yMax = roundClean(chosenMin + chosenStep * WEIGHT_TICK_INTERVALS);

  const ticks: ChartTick[] = [];
  for (let i = 0; i <= WEIGHT_TICK_INTERVALS; i++) {
    const value = roundClean(yMin + i * chosenStep);
    ticks.push({
      value,
      pct: (i / WEIGHT_TICK_INTERVALS) * 100,
      label: formatTickValue(value),
    });
  }

  let goalStatus: GoalLineStatus = "none";
  let goalPct: number | null = null;
  if (hasValidGoal) {
    if (goalWeightDisplay >= yMin && goalWeightDisplay <= yMax) {
      goalStatus = "in_range";
      goalPct = computeValuePct(goalWeightDisplay, yMin, yMax);
    } else if (goalWeightDisplay > yMax) {
      goalStatus = "above";
    } else {
      goalStatus = "below";
    }
  }

  return {
    hasData: true,
    yMin,
    yMax,
    step: chosenStep,
    ticks,
    goalStatus,
    goalPct,
  };
}

/**
 * Computes the fixed 0-based Daily Sleep Log scale:
 * - Default: 0h–10h with ticks [0h, 4h, 7h, 10h]
 * - Expanded: 0h–12h with ticks [0h, 4h, 8h, 12h] when any visible day exceeds 10h
 * The dashed 7h minimum line always lands at exact (7 / yMax) * 100%.
 */
export function computeSleepChartScale(maxLoggedHours: number): SleepChartScale {
  const expanded = Number.isFinite(maxLoggedHours) && maxLoggedHours > 10;
  const yMax: 10 | 12 = expanded ? 12 : 10;
  const tickValues = expanded ? [0, 4, 8, 12] : [0, 4, 7, 10];
  const targetHours = 7 as const;

  return {
    yMin: 0,
    yMax,
    targetHours,
    targetPct: (targetHours / yMax) * 100,
    ticks: tickValues.map((value) => ({
      value,
      pct: (value / yMax) * 100,
      label: `${value}h`,
    })),
  };
}
