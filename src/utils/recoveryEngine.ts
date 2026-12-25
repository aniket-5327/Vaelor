/**
 * recoveryEngine â€” shared recovery/adherence scoring core.
 *
 * Extracted from RecoveryScreen.tsx (recoveryData + topActions, lines ~44-755)
 * and WeeklyReportScreen.tsx (recoveryData + topActions, lines ~66-620), which
 * contained byte-identical scoring formulas and threshold logic.
 *
 * computeRecoveryData() is the verified-identical 4-factor scoring engine
 * (Sleep 35% / Nutrition 30% / Consistency 20% / Weight Trend 15%), confidence
 * gating, calibration/lock detection, and warning generation.
 *
 * computeTopActionFacts() is the verified-identical pattern-detection and
 * impact-ranking logic for "top actions". It returns structured facts only â€”
 * each screen renders its own title/context/action copy from these facts,
 * since the two screens' copy text differs (RecoveryScreen's is more verbose).
 */

import { FoodLog, SleepLog, WeightLog } from "../types";
import { getAdherenceDate, resolveAdherenceDay, calendarDaysBetween, shiftCalendarDays } from "./timeTracker";
import { isHealthConsentActive } from "./consent";
import { formatWeightRate } from "./formatters";
import type { PersonalizedTrainingIntelligence } from "./trainingEngine";

export interface RecoveryDataInputs {
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  currentTime: number;
  targetCals: number;
  targetPro: number;
  targetCarbs: number;
  targetFats: number;
  strategy: string;
  /** answers.weight — used as a single-point baseline when only one weight log exists */
  bodyweightFallback?: number;
  /** Optional available days in the week for tenure fairness (defaults to 7) */
  availableDaysCount?: number;
  /**
   * Consistency scoring mode:
   * - 'cross_domain' (default): Requires both food and sleep logs on an adherence day (rolling 168h recovery model).
   * - 'domain_aware': Evaluates active domains (single-domain for food-only/sleep-only; cross-domain for dual).
   */
  consistencyMode?: 'cross_domain' | 'domain_aware';
}

export type WarningCategory = 'sleep' | 'energy_intake' | 'protein_sufficiency' | 'weight_trajectory' | 'data_confidence';

export interface RecoveryWarning {
  message: string;
  severity: 'critical' | 'moderate';
  category?: WarningCategory;
  title?: string;
  action?: string;
}

export interface RecoveryData {
  sleepScore: number;
  nutritionScore: number;
  consistencyScore: number;
  weightTrendScore: number;
  /** Exact numerator and basis used by consistencyScore (cross-domain or domain-aware). */
  consistencyDaysCount?: number;
  consistencyBasisLabel?: string;
  /**
   * Unrounded scores. The screens' status-copy logic compares scores against
   * `< 75`; rounding before that comparison would flip boundary cases (e.g.
   * 74.6 â†’ 75). These preserve exact pre-refactor behavior for copy thresholds.
   */
  sleepScoreRaw: number;
  nutritionScoreRaw: number;
  consistencyScoreRaw: number;
  weightTrendScoreRaw: number;
  finalScore: number;
  /** 'High' | 'Medium' | 'Low' — confidence model output */
  confidence: string;
  /** Task 27 decoupled domain confidence levels */
  foodConfidence: 'Low' | 'Medium' | 'High';
  sleepConfidence: 'Low' | 'Medium' | 'High';
  hasData: boolean;
  isLocked: boolean;
  /** Calibration state — see computeCalibration (single source of truth). */
  calibrationComplete: boolean;
  calibrationProgressDays: number;
  calibrationRequiredDays: number;
  hasSleepData: boolean;
  hasFoodData: boolean;
  hasWeightData: boolean;
  recentSleep: SleepLog[];
  recentFood: FoodLog[];
  recentWeight: WeightLog[];
  loggedDays: Set<string>;
  warnings: RecoveryWarning[];
  weeklyWeightDelta: number;
  weightTrendDirection: 'up' | 'down' | 'stable' | 'none';
  /**
   * Observed weekly change as a SIGNED % of bodyweight
   * (weeklyWeightDelta / latest weigh-in × 100). 0 when there is no reliable trend
   * or no usable bodyweight basis.
   *
   * This — not `weightTrendDirection` — is the canonical band-side signal. The
   * direction field only carries the SIGN of weeklyWeightDelta, so for a Cut (whose
   * entire expected band is negative) "losing too fast" and "losing far too slowly"
   * both report 'down'. Consumers deciding ahead-of-plan vs behind-plan must compare
   * `ratePct` against `expMinPct`/`expMaxPct`.
   */
  ratePct: number;
  /** Lower (most negative) edge of the strategy-expected weekly change band, signed
   *  % of bodyweight. Strategy-derived, so always populated even without a trend. */
  expMinPct: number;
  /** Upper edge of the strategy-expected weekly change band, signed % of bodyweight. */
  expMaxPct: number;
  /** True only when a trend was computed from >= 3 distinct days spanning >= 4 days.
   *  When false, weeklyWeightDelta / weightTrendDirection must NOT be presented as a
   *  real trend, and no recommendation may be driven from them. */
  hasReliableWeightTrend: boolean;
  /** True only when sleep or nutrition data exists in the rolling 7-day window. */
  hasScoreableFactor?: boolean;
  /** True when nothing has been logged (any type) for > 14 days, so the score reflects
   *  stale data and should be surfaced as "insufficient recent data". */
  isStale: boolean;
  /** Total deduplicated warnings before top-3 truncation. */
  totalWarningsCount?: number;
  /** Number of warnings hidden by the top-3 cap. */
  hiddenWarningsCount?: number;
  avgSleepHours: number;
  avgDailyCals: number;
  avgDailyPro: number;
  avgDailyCarbs: number;
  avgDailyFats: number;
  oneWeekAgoTs: number;
  calsByDay: Map<string, number>;
  proByDay: Map<string, number>;
  carbsByDay: Map<string, number>;
  fatsByDay: Map<string, number>;
  sleepByDay: Map<string, number>;
  sleepVariance: number;
  sleepIssueType: 'consistency' | 'duration' | 'none';
  nightsAbove7: number;
  loggedDays28Count: number;
}

/** Days of consecutive full logging required to complete calibration. */
export const CALIBRATION_REQUIRED_DAYS = 7;

/** Canonical user-facing explanation of baseline calibration & pace-trend unlock rules. */
export const CALIBRATION_UNLOCK_COPY =
  "Log both sleep and food for 7 consecutive days; weigh in 3+ days across 4+ days for pace trends.";

/**
 * Weekly weight-change cutoffs as a SIGNED % OF BODYWEIGHT, shared by
 * computeTopActionFacts and computeAdaptiveTargetReview.
 *
 * These replace flat kg/week cutoffs, which were unfair across body sizes and
 * disagreed with this file's own canonical weight-trend classification (already
 * %-based, see computeRecoveryData). Under the old flat rules a 150 kg cutter losing a
 * textbook 0.9 kg/week — 0.6 %/week, scored 100/'stable' by the canonical logic — still
 * tripped the `< -0.8 kg` "losing too fast" branch and was told to eat more, while a
 * 45 kg cutter losing a genuinely excessive 1.1 %/week (-0.5 kg) never tripped it at all.
 *
 * Values are the previous kg cutoffs divided by a ~78 kg reference bodyweight, so a
 * typical 75–80 kg user sees no behavior change:
 *   0.10 kg/wk ÷ 78 kg = 0.13  %/wk
 *   0.05 kg/wk ÷ 78 kg = 0.065 %/wk
 *   0.50 kg/wk ÷ 78 kg = 0.64  %/wk
 *   0.80 kg/wk ÷ 78 kg = 1.03  %/wk
 *
 * They are compared against RecoveryData.ratePct, which uses the identical bodyweight
 * basis as the canonical classification (latest daily-averaged weigh-in) and is
 * already guarded against a 0/absent basis, so the two can never disagree.
 */
const RATE_PCT_STALL = 0.13;       // was |Δ| <= 0.10 kg/wk
const RATE_PCT_CUT_GAIN = 0.13;    // was Δ > 0.10 kg/wk
const RATE_PCT_CUT_FAST = -1.0;    // aligned to Cut expMinPct (-1.0%/wk)
const RATE_PCT_BULK_LOSS = -0.13;  // was Δ < -0.10 kg/wk
const RATE_PCT_BULK_SLOW = 0.10;   // aligned to Lean Bulk expMinPct (0.10%/wk)
const RATE_PCT_BULK_FAST = 0.50;   // aligned to Lean Bulk expMaxPct (0.50%/wk)

export type RecoveryPresentationStatus =
  | 'needs_data'
  | 'calibrating'
  | 'stale'
  | 'optimal'
  | 'moderate'
  | 'strained';

export interface RecoveryPresentationState {
  status: RecoveryPresentationStatus;
  label: string;
  badgeVariant: 'success' | 'warning' | 'danger' | 'neutral';
  displayScore: string;
  numericValue: string;
  unit: string;
  subtext: string;
  ringStroke: string;
  ringGlow: string;
  topBarClass: string;
  bleedClass: string;
}

/**
 * Single source of truth for presenting Recovery / Readiness status across
 * RecoveryScreen and ResultsDashboard.
 */
export function getRecoveryPresentationState(
  recoveryData: Partial<RecoveryData> | null | undefined
): RecoveryPresentationState {
  const neutralBar = 'bg-[var(--border-strong)]';
  const neutralBleed = 'from-[var(--surface-hover)] to-transparent';

  if (
    !recoveryData ||
    (!recoveryData.hasData && !recoveryData.isStale) ||
    (recoveryData.calibrationProgressDays === 0 &&
      !recoveryData.hasSleepData &&
      !recoveryData.hasFoodData &&
      !recoveryData.isStale)
  ) {
    return {
      status: 'needs_data',
      label: 'Needs Data',
      badgeVariant: 'neutral',
      displayScore: '--',
      numericValue: '--',
      unit: '',
      subtext: 'Log sleep & food',
      ringStroke: 'var(--ring-track)',
      ringGlow: 'none',
      topBarClass: neutralBar,
      bleedClass: neutralBleed,
    };
  }

  if (recoveryData.isStale) {
    return {
      status: 'stale',
      label: 'Paused',
      badgeVariant: 'neutral',
      displayScore: '--',
      numericValue: '--',
      unit: '',
      subtext: 'Paused (>14d)',
      ringStroke: 'var(--ring-track)',
      ringGlow: 'none',
      topBarClass: neutralBar,
      bleedClass: neutralBleed,
    };
  }

  if (recoveryData.isLocked) {
    const progress = recoveryData.calibrationProgressDays ?? 0;
    const required = recoveryData.calibrationRequiredDays ?? CALIBRATION_REQUIRED_DAYS;
    return {
      status: 'calibrating',
      label: 'Calibrating',
      badgeVariant: 'warning',
      displayScore: `${progress}/${required}`,
      numericValue: `${progress}/${required}`,
      unit: 'Days',
      subtext: 'Building baseline',
      ringStroke: 'url(#premiumRecoveryGradient)',
      ringGlow: 'drop-shadow(0px 0px 12px var(--ring-glow-intelligence))',
      topBarClass: 'bg-[var(--color-warning-border)] shadow-[0_2px_10px_var(--color-warning-border)]',
      bleedClass: 'from-[var(--color-warning-tint)] to-transparent',
    };
  }

  if (
    recoveryData.hasScoreableFactor === false ||
    typeof recoveryData.finalScore !== 'number' ||
    isNaN(recoveryData.finalScore)
  ) {
    return {
      status: 'needs_data',
      label: 'Needs Data',
      badgeVariant: 'neutral',
      displayScore: '--',
      numericValue: '--',
      unit: '',
      subtext: 'Log sleep & food',
      ringStroke: 'var(--ring-track)',
      ringGlow: 'none',
      topBarClass: neutralBar,
      bleedClass: neutralBleed,
    };
  }

  const score = Math.round(recoveryData.finalScore);
  if (score >= 70) {
    return {
      status: 'optimal',
      label: 'Optimal',
      badgeVariant: 'success',
      displayScore: `${score}%`,
      numericValue: `${score}`,
      unit: '%',
      subtext: 'Recovery score',
      ringStroke: 'var(--color-success)',
      ringGlow: 'drop-shadow(0px 0px 12px var(--ring-glow-success))',
      topBarClass: 'bg-[var(--color-success-border)] shadow-[0_2px_10px_var(--color-success-border)]',
      bleedClass: 'from-[var(--color-success-tint)] to-transparent',
    };
  }

  if (score >= 50) {
    return {
      status: 'moderate',
      label: 'Moderate',
      badgeVariant: 'warning',
      displayScore: `${score}%`,
      numericValue: `${score}`,
      unit: '%',
      subtext: 'Recovery score',
      ringStroke: 'var(--color-warning)',
      ringGlow: 'none',
      topBarClass: 'bg-[var(--color-warning-border)] shadow-[0_2px_10px_var(--color-warning-border)]',
      bleedClass: 'from-[var(--color-warning-tint)] to-transparent',
    };
  }

  return {
    status: 'strained',
    label: 'Strained',
    badgeVariant: 'danger',
    displayScore: `${score}%`,
    numericValue: `${score}`,
    unit: '%',
    subtext: 'Recovery score',
    ringStroke: 'var(--color-danger)',
    ringGlow: 'drop-shadow(0px 0px 12px var(--ring-glow-danger))',
    topBarClass: 'bg-[var(--color-danger-border)] shadow-[0_2px_10px_var(--color-danger-border)]',
    bleedClass: 'from-[var(--color-danger-tint)] to-transparent',
  };
}

/**
 * Single source of truth for calibration state.
 *
 * Both the unlock decision and the progress number are derived from the SAME
 * rule: the longest run of consecutive *fully-logged* days (sleep AND food on
 * the same adherence day) within the current activity epoch. Because progress
 * and unlock share one quantity (`maxConsecutive`), a surface can never show
 * 7 of 7 required baseline days while still locked.
 *
 * Calibration is permanent once reached — `maxConsecutive` only ever grows
 * within an epoch — so an isolated missed day after completion never sends a
 * user back into calibration. It resets only when the existing 28-day
 * inactivity logic starts a new epoch.
 *
 * Consumed by RecoveryScreen, WeeklyReportScreen, and ResultsDashboard so all
 * three surfaces always agree.
 */
export interface CalibrationState {
  calibrationComplete: boolean;
  /** Progress toward calibrationRequiredDays, using the exact rule that unlocks. */
  calibrationProgressDays: number;
  calibrationRequiredDays: number;
  /** Back-compat alias: true while calibration is incomplete (legacy `isLocked`). */
  isLocked: boolean;
}

export function computeCalibration(
  foodLogs: FoodLog[],
  sleepLogs: SleepLog[],
  currentTime: number
): CalibrationState {
  // Ignore future-dated logs (epoch-hijack / clock-skew guard).
  const validSleepLogs = sleepLogs.filter(s => s.timestamp <= currentTime);
  const validFoodLogs = foodLogs.filter(f => f.timestamp <= currentTime);

  const activeSleepDates = new Set(validSleepLogs.map(s => resolveAdherenceDay(s)));
  const activeFoodDates = new Set(validFoodLogs.map(f => resolveAdherenceDay(f)));

  // 28-day inactivity check (weight logs intentionally excluded; DST-safe calendar shift).
  const limit28Days = shiftCalendarDays(currentTime, -28);
  const hasSleepIn28 = validSleepLogs.some(s => s.timestamp > limit28Days);
  const hasFoodIn28 = validFoodLogs.some(f => f.timestamp > limit28Days);
  const isInactive = !hasSleepIn28 && !hasFoodIn28;

  // Unique active days (sleep OR food), ascending.
  const activeDatesSorted = Array.from(new Set([
    ...validSleepLogs.map(s => resolveAdherenceDay(s)),
    ...validFoodLogs.map(f => resolveAdherenceDay(f))
  ]))
    .map(dStr => new Date(dStr))
    .sort((a, b) => a.getTime() - b.getTime());

  let maxConsecutive = 0;

  if (!isInactive && activeDatesSorted.length > 0) {
    // Current epoch begins after the most recent gap of >= 28 calendar days (DST-safe).
    let epochStartIndex = 0;
    for (let i = 1; i < activeDatesSorted.length; i++) {
      const gapDays = calendarDaysBetween(activeDatesSorted[i - 1], activeDatesSorted[i]);
      if (gapDays >= 28) {
        epochStartIndex = i;
      }
    }

    // Fully-logged days in the current epoch (both sleep AND food).
    const fullyLoggedDates = activeDatesSorted
      .slice(epochStartIndex)
      .filter(d => {
        const dStr = d.toDateString();
        return activeSleepDates.has(dStr) && activeFoodDates.has(dStr);
      });

    // Longest consecutive streak of fully-logged days in the current epoch.
    let consecutive = 0;
    let prevTime = 0;
    for (let i = 0; i < fullyLoggedDates.length; i++) {
      const currTime = fullyLoggedDates[i].getTime();
      if (i === 0) {
        consecutive = 1;
      } else {
        const diffDays = calendarDaysBetween(prevTime, currTime);
        if (diffDays === 1) consecutive++;
        else if (diffDays > 1) consecutive = 1;
      }
      if (consecutive > maxConsecutive) maxConsecutive = consecutive;
      prevTime = currTime;
    }
  }

  const calibrationComplete = maxConsecutive >= CALIBRATION_REQUIRED_DAYS;

  return {
    calibrationComplete,
    calibrationProgressDays: Math.min(maxConsecutive, CALIBRATION_REQUIRED_DAYS),
    calibrationRequiredDays: CALIBRATION_REQUIRED_DAYS,
    isLocked: !calibrationComplete,
  };
}

export function computeRecoveryData({
  foodLogs,
  sleepLogs,
  weightLogs,
  currentTime,
  targetCals,
  targetPro,
  targetCarbs,
  targetFats,
  strategy,
  bodyweightFallback,
  availableDaysCount,
  consistencyMode = 'cross_domain',
}: RecoveryDataInputs): RecoveryData {
  if (!isHealthConsentActive()) {
    return {
      sleepScore: 0,
      nutritionScore: 0,
      consistencyScore: 0,
      weightTrendScore: 0,
      consistencyDaysCount: 0,
      consistencyBasisLabel: "food + sleep",
      sleepScoreRaw: 0,
      nutritionScoreRaw: 0,
      consistencyScoreRaw: 0,
      weightTrendScoreRaw: 0,
      confidence: "insufficient",
      foodConfidence: "Low",
      sleepConfidence: "Low",
      finalScore: 0,
      hasData: false,
      isLocked: true,
      calibrationComplete: false,
      calibrationProgressDays: 0,
      calibrationRequiredDays: 7,
      hasSleepData: false,
      hasFoodData: false,
      hasWeightData: false,
      recentSleep: [],
      recentFood: [],
      recentWeight: [],
      loggedDays: new Set<string>(),
      warnings: [],
      weeklyWeightDelta: 0,
      weightTrendDirection: "stable",
      ratePct: 0,
      expMinPct: 0,
      expMaxPct: 0,
      hasReliableWeightTrend: false,
      hasScoreableFactor: false,
      isStale: false,
      totalWarningsCount: 0,
      hiddenWarningsCount: 0,
      avgSleepHours: 0,
      avgDailyCals: 0,
      avgDailyPro: 0,
      avgDailyCarbs: 0,
      avgDailyFats: 0,
      oneWeekAgoTs: shiftCalendarDays(currentTime, -7),
      calsByDay: new Map(),
      proByDay: new Map(),
      carbsByDay: new Map(),
      fatsByDay: new Map(),
      sleepByDay: new Map(),
      sleepVariance: 0,
      sleepIssueType: "none",
      nightsAbove7: 0,
      loggedDays28Count: 0,
    };
  }

  // Filter out future-dated logs to prevent epoch hijacking and scoring distortions
  const validSleepLogs = sleepLogs.filter(s => s.timestamp <= currentTime);
  const validFoodLogs = foodLogs.filter(f => f.timestamp <= currentTime);
  const validWeightLogs = weightLogs.filter(w => w.timestamp <= currentTime);

  const activeSleepDates = new Set(validSleepLogs.map(s => resolveAdherenceDay(s)));
  const activeFoodDates = new Set(validFoodLogs.map(f => resolveAdherenceDay(f)));

  const todayD = getAdherenceDate(currentTime);
  todayD.setHours(0, 0, 0, 0);
  const msPerDay = 24 * 60 * 60 * 1000;

  // --- 28-day window boundary (DST-safe calendar shift, reused below) ---
  const limit28Days = shiftCalendarDays(currentTime, -28);

  // --- Calibration: single source of truth (see computeCalibration) ---
  // Unlock + progress are both derived from the same rule and shared verbatim
  // with the Dashboard and Weekly Report, so every surface agrees.
  const calibration = computeCalibration(foodLogs, sleepLogs, currentTime);
  const isLocked = calibration.isLocked;

  // 7-day rolling window (DST-safe calendar shift)
  const oneWeekAgoTs = shiftCalendarDays(currentTime, -7);
  const recentSleep = validSleepLogs.filter(s => s.timestamp > oneWeekAgoTs);
  const recentFood = validFoodLogs.filter(f => f.timestamp > oneWeekAgoTs);
  const recentWeight = validWeightLogs.filter(w => w.timestamp > oneWeekAgoTs);

  const hasSleepData = validSleepLogs.some(s => s.timestamp > oneWeekAgoTs);
  const hasFoodData = validFoodLogs.some(f => f.timestamp > oneWeekAgoTs);
  const hasWeightData = validWeightLogs.some(w => w.timestamp > oneWeekAgoTs);

  // Staleness: days since the most recent log of ANY type. Once logging lapses for
  // > 14 days the trailing-7-day window is empty and the score is computed off
  // near-zero data, so callers should present it as "insufficient recent data" rather
  // than a confident (usually alarmingly low) number — even though calibration, once
  // earned, stays unlocked until the 28-day epoch reset.
  const mostRecentLogTs = Math.max(
    0,
    ...validSleepLogs.map(s => s.timestamp),
    ...validFoodLogs.map(f => f.timestamp),
    ...validWeightLogs.map(w => w.timestamp)
  );
  // Brand-new users with zero logs (mostRecentLogTs === 0) are NOT stale — they are "needs_data".
  const isStale = mostRecentLogTs > 0 && (currentTime - mostRecentLogTs) / msPerDay > 14;

  // Group by adherence day
  const sleepByDay = new Map<string, number>();
  recentSleep.forEach(s => {
    const d = resolveAdherenceDay(s);
    sleepByDay.set(d, (sleepByDay.get(d) || 0) + s.totalMinutes);
  });

  const calsByDay = new Map<string, number>();
  const proByDay = new Map<string, number>();
  const carbsByDay = new Map<string, number>();
  const fatsByDay = new Map<string, number>();
  recentFood.forEach(f => {
    const d = resolveAdherenceDay(f);
    calsByDay.set(d, (calsByDay.get(d) || 0) + f.calories);
    proByDay.set(d, (proByDay.get(d) || 0) + f.protein);
    carbsByDay.set(d, (carbsByDay.get(d) || 0) + f.carbs);
    fatsByDay.set(d, (fatsByDay.get(d) || 0) + f.fats);
  });

  // ===== CONFIDENCE MODEL =====
  const sleepDaysCount = sleepByDay.size;
  const foodDaysCount = calsByDay.size;

  const sleepConfidence: 'Low' | 'Medium' | 'High' = sleepDaysCount < 3 ? 'Low' : (sleepDaysCount < 5 ? 'Medium' : 'High');
  const foodConfidence: 'Low' | 'Medium' | 'High' = foodDaysCount < 3 ? 'Low' : (foodDaysCount < 5 ? 'Medium' : 'High');

  let confidence = 'High';
  if (sleepConfidence === 'Low' || foodConfidence === 'Low') {
    confidence = 'Low';
  } else if (sleepConfidence === 'Medium' || foodConfidence === 'Medium') {
    confidence = 'Medium';
  }

  // ===== SLEEP SCORE (5-tier, 35% weight) =====
  let sleepScore = 0;
  let avgSleepHours = 0;
  const sleepDayValues = Array.from(sleepByDay.values());
  if (sleepDayValues.length > 0) {
    let total = 0;
    let totalMins = 0;
    sleepDayValues.forEach(mins => {
      totalMins += mins;
      const hrs = mins / 60;
      if (hrs >= 8) total += 100;
      else if (hrs >= 7) total += 85;
      else if (hrs >= 6) total += 60;
      else if (hrs >= 5) total += 30;
      else total += 10;
    });
    // Measures quality on logged days; coverage is consistencyScore's job, and 1-day gaming is bounded by calibration.
    sleepScore = Math.min(100, total / sleepDayValues.length);
    avgSleepHours = (totalMins / sleepDayValues.length) / 60;
  }

  // ===== SLEEP VARIANCE & ISSUE TYPE =====
  // Distinguishes pure duration deficit from high-variability schedule
  const sleepDayMins = Array.from(sleepByDay.values());
  const sleepVariance = sleepDayMins.length >= 2
    ? (Math.max(...sleepDayMins) - Math.min(...sleepDayMins)) / 60
    : 0;
  const sleepIssueType: 'consistency' | 'duration' | 'none' =
    sleepScore >= 75 ? 'none'
    : sleepVariance >= 1.5 ? 'consistency'
    : 'duration';

  // ===== NUTRITION SCORE (composite, 30% weight) =====
  // Calories 40%, Protein 30%, Carbs 15%, Fats 15%
  let nutritionScore = 0;
  let avgDailyCals = 0;
  let avgDailyPro = 0;
  let avgDailyCarbs = 0;
  let avgDailyFats = 0;
  const foodDayKeys = Array.from(calsByDay.keys());

  if (foodDayKeys.length > 0) {
    let totalNS = 0;
    let totalCals = 0;
    let totalPro = 0;
    let totalCarbs = 0;
    let totalFats = 0;

    foodDayKeys.forEach(day => {
      const dCals = calsByDay.get(day) || 0;
      const dPro = proByDay.get(day) || 0;
      const dCarbs = carbsByDay.get(day) || 0;
      const dFats = fatsByDay.get(day) || 0;

      totalCals += dCals;
      totalPro += dPro;
      totalCarbs += dCarbs;
      totalFats += dFats;

      // Calories Score (40% weight): within 4% of target is 100, 8% is 75, 16% is 40, else 10.
      // %-of-target rather than a flat kcal band — a fixed ±100/200/400 kcal window
      // penalized a small-target user (e.g. a 1400 kcal cut) far harder than a
      // large-target one (e.g. a 3500 kcal bulk) for the same relative deviation.
      const calsDiffPct = targetCals > 0 ? (Math.abs(dCals - targetCals) / targetCals) * 100 : 0;
      const calsScore = calsDiffPct <= 4 ? 100 : calsDiffPct <= 8 ? 75 : calsDiffPct <= 16 ? 40 : 10;

      // Protein Score (30% weight): >= target is 100, >= target - 10% is 85, >= target - 20% is 50, else 20
      const proDeficitPct = targetPro > 0 ? ((targetPro - dPro) / targetPro) * 100 : 0;
      const proScore = dPro >= targetPro ? 100 : proDeficitPct <= 10 ? 85 : proDeficitPct <= 20 ? 50 : 20;

      // Carbs Score (15% weight): within 4% of target is 100, 8% is 70, 12% is 40, else 15
      const carbsDiffPct = targetCarbs > 0 ? (Math.abs(dCarbs - targetCarbs) / targetCarbs) * 100 : 0;
      const carbsScore = carbsDiffPct <= 4 ? 100 : carbsDiffPct <= 8 ? 70 : carbsDiffPct <= 12 ? 40 : 15;

      // Fats Score (15% weight): within 12% of target is 100, 18% is 70, 24% is 40, else 15
      const fatsDiffPct = targetFats > 0 ? (Math.abs(dFats - targetFats) / targetFats) * 100 : 0;
      const fatsScore = fatsDiffPct <= 12 ? 100 : fatsDiffPct <= 18 ? 70 : fatsDiffPct <= 24 ? 40 : 15;

      totalNS += calsScore * 0.40 + proScore * 0.30 + carbsScore * 0.15 + fatsScore * 0.15;
    });

    // Measures quality on logged days; coverage is consistencyScore's job, and 1-day gaming is bounded by calibration.
    nutritionScore = Math.min(100, totalNS / foodDayKeys.length);
    avgDailyCals = totalCals / foodDayKeys.length;
    avgDailyPro = totalPro / foodDayKeys.length;
    avgDailyCarbs = totalCarbs / foodDayKeys.length;
    avgDailyFats = totalFats / foodDayKeys.length;
  }

  // ===== CONSISTENCY SCORE (20% weight) =====
  // For tenure fairness on partial weeks, denominator normalizes to available tenure days.
  // When consistencyMode === 'domain_aware':
  // - Dual-domain tracking evaluates cross-domain consistency (both logs / denom).
  // - Single-domain tracking evaluates active domain consistency without penalizing for unmeasured domains.
  // When consistencyMode === 'cross_domain' (default rolling 168h model):
  // - Requires both food and sleep logs on each adherence day.
  const consistencyDenominator = Math.max(1, Math.min(7, availableDaysCount ?? 7));
  let daysWithActiveLogs = 0;
  let consistencyBasisLabel: string;

  if (consistencyMode === 'domain_aware') {
    const minEvidenceDays = Math.min(3, consistencyDenominator);
    const hasSufficientFood = foodDayKeys.length >= minEvidenceDays;
    const hasSufficientSleep = sleepByDay.size >= minEvidenceDays;

    if (hasSufficientFood && hasSufficientSleep) {
      // Dual-domain tracking: both domains have sufficient evidence to evaluate cross-domain habit
      consistencyBasisLabel = 'food + sleep';
      for (let d = 0; d < 7; d++) {
        const day = new Date(todayD);
        day.setDate(day.getDate() - d);
        const dayStr = day.toDateString();
        if (activeSleepDates.has(dayStr) && activeFoodDates.has(dayStr)) {
          daysWithActiveLogs++;
        }
      }
    } else if (hasSufficientFood) {
      // Primary nutrition tracking: sparse/incidental sleep logs do not drag down consistency
      consistencyBasisLabel = 'food';
      daysWithActiveLogs = foodDayKeys.length;
    } else if (hasSufficientSleep) {
      // Primary sleep tracking: sparse/incidental food logs do not drag down consistency
      consistencyBasisLabel = 'sleep';
      daysWithActiveLogs = sleepByDay.size;
    } else {
      // Sparse tracking in both domains: evaluate unique active logged days without false cross-domain zeroing
      consistencyBasisLabel = 'active';
      const activeDaysSet = new Set([...foodDayKeys, ...Array.from(sleepByDay.keys())]);
      daysWithActiveLogs = activeDaysSet.size;
    }
  } else {
    consistencyBasisLabel = 'food + sleep';
    for (let d = 0; d < 7; d++) {
      const day = new Date(todayD);
      day.setDate(day.getDate() - d);
      const dayStr = day.toDateString();
      if (activeSleepDates.has(dayStr) && activeFoodDates.has(dayStr)) {
        daysWithActiveLogs++;
      }
    }
  }

  const consistencyScore = Math.min(100, (daysWithActiveLogs / consistencyDenominator) * 100);

  // ===== WEIGHT TREND SCORE (15% weight) =====
  let weightTrendScore = 50; // neutral default when no data
  let weightTrendDirection: 'up' | 'down' | 'stable' | 'none' = 'none';
  let weeklyWeightDelta = 0;
  let currentWeight = 0;

  // Expected weekly change as a signed % of bodyweight, so the bands stay calibrated
  // across the whole bodyweight range (matches the warning engine's %-based check).
  // Declared up front (they depend only on `strategy`) so they can be returned even
  // when no reliable trend exists, giving consumers the band edges to compare
  // `ratePct` against instead of re-deriving band side from a lossy sign.
  let expMinPct = -0.25, expMaxPct = 0.25; // Maintain / Recomp
  if (strategy === 'Cut') { expMinPct = -1.0; expMaxPct = -0.3; }
  else if (strategy === 'Lean Bulk' || strategy === 'Bulk') { expMinPct = 0.1; expMaxPct = 0.5; }
  let ratePct = 0;

  // Group weight logs by calendar adherence day to prevent intraday fluctuation distortion
  const weightByDay = new Map<string, { total: number; count: number; timestamp: number }>();
  recentWeight.forEach(w => {
    const d = resolveAdherenceDay(w);
    const existing = weightByDay.get(d);
    if (existing) {
      existing.total += w.weight;
      existing.count += 1;
      existing.timestamp = Math.max(existing.timestamp, w.timestamp);
    } else {
      weightByDay.set(d, { total: w.weight, count: 1, timestamp: w.timestamp });
    }
  });

  const uniqueDayWeights = Array.from(weightByDay.values())
    .map(data => ({ weight: data.total / data.count, timestamp: data.timestamp }))
    .sort((a, b) => a.timestamp - b.timestamp);

  // Latest weigh-in — used for display / warning reference regardless of trend reliability.
  if (uniqueDayWeights.length > 0) {
    currentWeight = uniqueDayWeights[uniqueDayWeights.length - 1].weight;
  }

  let hasReliableWeightTrend = false;

  // A trend is computed ONLY from >= 3 distinct logged days spanning >= 4 calendar days.
  // Fewer points, or a shorter span, cannot separate a real trend from normal daily
  // water/glycogen noise (±1–2 kg), so we report no trend rather than a false-precision
  // one. The previous single-weigh-in-vs-onboarding-weight shortcut is intentionally
  // removed: the onboarding weight is undated and often weeks/months stale, so it can't
  // serve as a "this week" endpoint (it produced wildly wrong kg/week figures).
  const MIN_TREND_POINTS = 3;
  const MIN_TREND_SPAN_DAYS = 4;
  if (uniqueDayWeights.length >= MIN_TREND_POINTS) {
    const first = uniqueDayWeights[0];
    const last = uniqueDayWeights[uniqueDayWeights.length - 1];
    const spanDays = calendarDaysBetween(
      getAdherenceDate(first.timestamp),
      getAdherenceDate(last.timestamp)
    );

    if (spanDays >= MIN_TREND_SPAN_DAYS) {
      hasReliableWeightTrend = true;

      // Least-squares slope (kg/day) over (dayOffset, weight), annualized to kg/week —
      // robust to a single noisy weigh-in, unlike a raw first-vs-last two-point slope.
      // Note: OLS linear regression estimates overall linear mass drift; it attenuates
      // single-day noise but does not remove all biological fluid fluctuations.
      const xs = uniqueDayWeights.map(p => (p.timestamp - first.timestamp) / msPerDay);
      const ys = uniqueDayWeights.map(p => p.weight);
      const n = xs.length;
      const meanX = xs.reduce((a, b) => a + b, 0) / n;
      const meanY = ys.reduce((a, b) => a + b, 0) / n;
      let num = 0, den = 0;
      for (let i = 0; i < n; i++) {
        num += (xs[i] - meanX) * (ys[i] - meanY);
        den += (xs[i] - meanX) ** 2;
      }
      const slopePerDay = den > 0 ? num / den : 0;
      weeklyWeightDelta = slopePerDay * 7;

      // Guarded against a 0/absent bodyweight basis — ratePct stays 0, which the
      // Maintain band treats as "stable" (the pre-existing degradation path).
      ratePct = currentWeight > 0 ? (weeklyWeightDelta / currentWeight) * 100 : 0;
      if (ratePct >= expMinPct && ratePct <= expMaxPct) {
        weightTrendScore = 100;
        weightTrendDirection = 'stable';
      } else {
        const distPct = ratePct < expMinPct ? (expMinPct - ratePct) : (ratePct - expMaxPct);
        weightTrendScore = distPct <= 0.3 ? 70 : 40;
        weightTrendDirection = weeklyWeightDelta > 0 ? 'up' : (weeklyWeightDelta < 0 ? 'down' : 'stable');
      }
    }
  }

  // ===== FINAL SCORE =====
  // Only factors that ACTUALLY HAVE DATA participate; their weights are then
  // renormalized to sum to 1.0. Sleep/nutrition/consistency all score 0 when nothing
  // was logged, so including them meant users were penalized for data they simply had
  // not entered yet: a user with flawless sleep logging and no food history scored
  // 100*0.35 + 0*0.30 + 0*0.20 + 50*0.15 = 43. With every factor present the weights
  // are unchanged (35/30/20/15), so fully-logging users' scores do not shift.
  //
  // weightTrend always participates: its no-data value is a deliberate NEUTRAL 50, not
  // a zero penalty, so excluding it would be the distorting choice.
  const hasSleepFactorData = sleepByDay.size > 0;
  const hasNutritionFactorData = foodDayKeys.length > 0;
  // Consistency is the coverage factor (days with both logs / 7), so 0 of 7 days is a
  // true measurement, not a re-penalty. It participates whenever either log type exists.
  const hasConsistencyFactorData = hasSleepFactorData || hasNutritionFactorData;

  const scoredFactors: Array<{ score: number; weight: number }> = [];
  if (hasSleepFactorData) scoredFactors.push({ score: sleepScore, weight: 0.35 });
  if (hasNutritionFactorData) scoredFactors.push({ score: nutritionScore, weight: 0.30 });
  if (hasConsistencyFactorData) scoredFactors.push({ score: consistencyScore, weight: 0.20 });
  scoredFactors.push({ score: weightTrendScore, weight: 0.15 });

  const hasScoreableFactor = hasSleepFactorData || hasNutritionFactorData;
  const totalFactorWeight = scoredFactors.reduce((sum, f) => sum + f.weight, 0);
  // Return 0 (never an artificial 8 from the neutral weight placeholder) when no
  // sleep or nutrition data exists in the rolling 7-day window.
  const baseScore =
    hasScoreableFactor && totalFactorWeight > 0
      ? Math.round(scoredFactors.reduce((sum, f) => sum + f.score * f.weight, 0) / totalFactorWeight)
      : 0;
  const finalScore = Math.min(100, Math.max(0, baseScore));

  // ===== WARNING ENGINE =====
  // Red-team audited evidence-grounded, goal-contextualized warning pipeline.
  const warnings: RecoveryWarning[] = [];

  // Rule 1: Low Confidence Guard (Task 27 Decoupled Domain Confidence)
  // Surfaced independently per domain so sparse logging in one area (e.g. food) does not suppress valid warnings in another (e.g. sleep).
  if (sleepConfidence === 'Low' && foodConfidence === 'Low') {
    warnings.push({
      category: 'data_confidence',
      title: 'Low Data Confidence',
      severity: 'moderate',
      message: "Low Data Confidence: Less than 3 days of sleep or food logs recorded in the last week. Recovery score may not fully reflect current physiological state.",
      action: "Log at least 3 days of food and sleep to unlock calibrated recovery scoring and physiological alerts."
    });
  } else if (sleepConfidence === 'Low') {
    warnings.push({
      category: 'data_confidence',
      title: 'Low Sleep Data Confidence',
      severity: 'moderate',
      message: "Low Sleep Data Confidence: Less than 3 days of sleep logs recorded in the last week. Sleep recovery warnings are suppressed.",
      action: "Log at least 3 nights of sleep this week to enable sleep recovery analysis."
    });
  } else if (foodConfidence === 'Low') {
    warnings.push({
      category: 'data_confidence',
      title: 'Low Food Data Confidence',
      severity: 'moderate',
      message: "Low Food Data Confidence: Less than 3 days of food logs recorded in the last week. Nutrition recovery warnings are suppressed.",
      action: "Log at least 3 days of meals this week to enable nutrition recovery analysis."
    });
  }

  // Rule 2: Sleep & CNS Recovery (Gated strictly by sleepConfidence)
  if (sleepConfidence !== 'Low' && sleepDayValues.length >= 2) {
    if (avgSleepHours < 5.5 || sleepScore < 40) {
      warnings.push({
        category: 'sleep',
        title: 'Critical Sleep Deficit',
        severity: 'critical',
        message: `Averaging ${avgSleepHours.toFixed(1)} hrs sleep/night across ${sleepDayValues.length} nights logged (target 7.0–9.0 hrs). Recovery readiness is very low.`,
        action: "Prioritize sleep opportunity tonight to bring your nightly average toward the 7.0–9.0 hour target."
      });
    } else if (avgSleepHours < 6.5) {
      warnings.push({
        category: 'sleep',
        title: 'Suboptimal Sleep Duration',
        severity: 'moderate',
        message: `Averaging ${avgSleepHours.toFixed(1)} hrs sleep/night across ${sleepDayValues.length} nights logged (target 7.0–9.0 hrs).`,
        action: "Increase nightly sleep duration toward your 7.0–9.0 hour baseline target."
      });
    } else if (sleepIssueType === 'consistency' && sleepDayValues.length >= 4) {
      const sleepDayMinsArr = Array.from(sleepByDay.values());
      const sleepRangeHours = sleepDayMinsArr.length >= 2
        ? (Math.max(...sleepDayMinsArr) - Math.min(...sleepDayMinsArr)) / 60
        : 0;
      if (sleepRangeHours >= 1.5) {
        warnings.push({
          category: 'sleep',
          title: 'Duration Consistency',
          severity: 'moderate',
          message: `Nightly sleep duration varied across a ${sleepRangeHours.toFixed(1)}h range across ${sleepDayValues.length} logged nights, which can disrupt recovery.`,
          action: "Keep nightly sleep duration steadier across the week to reduce duration variability."
        });
      }
    }
  }

  // Rule 3 & 4: Energy Intake & Protein Sufficiency (Gated strictly by foodConfidence)
  if (foodConfidence !== 'Low' && foodDayKeys.length >= 3) {
    let partialLoggingDays = 0;
    let lowProteinDays = 0;
    let calorieDeviateDays = 0;

    const bodyweight = bodyweightFallback && bodyweightFallback > 0 ? bodyweightFallback : (currentWeight > 0 ? currentWeight : 70);

    foodDayKeys.forEach(day => {
      const cals = calsByDay.get(day) || 0;
      const pro = proByDay.get(day) || 0;

      if (cals > 0 && cals < targetCals * 0.40) partialLoggingDays++;
      // Day-level proportional protein deficit check (Task 27)
      // Evaluates BOTH personal target deficit AND physiological intake sufficiency (1.6 g/kg).
      // An intake of >= 1.6 g/kg/day satisfies physiological requirement (Morton et al. 2018),
      // so a personalized high target (e.g. 2.2 g/kg) shortfall above 1.6 g/kg does NOT count as a physiological deficit.
      if (pro < targetPro * 0.85 && pro / bodyweight < 1.6) lowProteinDays++;
      // Day-level proportional calorie deviation check (Rule 4)
      if (Math.abs(cals - targetCals) > targetCals * 0.10) calorieDeviateDays++;
    });

    if (partialLoggingDays >= 3) {
      warnings.push({
        category: 'data_confidence',
        title: 'Incomplete Food Logging',
        severity: 'moderate',
        message: `Incomplete food entries detected on ${partialLoggingDays} days. Daily intake totals may reflect missing logged meals rather than an actual physiological calorie deficit.`,
        action: "Record all daily meals and snacks to prevent incomplete entries from distorting intake averages."
      });
    }

    const isCut = strategy === 'Cut';
    const isBulk = strategy === 'Lean Bulk' || strategy === 'Bulk';
    const isMaintenance = strategy === 'Maintenance' || strategy === 'Maintain' || strategy === 'Recomp' || !strategy;

    const proPerKg = avgDailyPro / bodyweight;
    const avgCalsRound = Math.round(avgDailyCals);
    const targetCalsRound = Math.round(targetCals);
    const calDiff = Math.abs(avgCalsRound - targetCalsRound);
    const calDirStr = avgDailyCals < targetCals ? 'below target' : 'above target';
    const avgProRound = Math.round(avgDailyPro);
    const targetProRound = Math.round(targetPro);
    const proDiff = Math.abs(avgProRound - targetProRound);
    const proDirStr = avgDailyPro < targetPro ? 'below target' : 'above target';

    // Corroborated Converging Signal on Cut (Severe deficit + low protein + rapid weight loss)
    const hasRapidWeightLossOnCut = isCut && hasReliableWeightTrend && currentWeight > 0 && weeklyWeightDelta < 0 && (Math.abs(weeklyWeightDelta) / currentWeight) * 100 > 1.4;

    if (partialLoggingDays < 3 && isCut && (avgDailyCals < targetCals * 0.65 || (avgDailyCals < targetCals - 500 && hasRapidWeightLossOnCut)) && lowProteinDays >= 3 && foodDayKeys.length >= 4) {
      warnings.push({
        category: 'energy_intake',
        title: 'Low Caloric & Protein Intake',
        severity: 'critical',
        message: `Averaging ${avgCalsRound} kcal/day against a ${targetCalsRound} kcal target (${calDiff} kcal ${calDirStr}) and ${avgProRound}g protein/day (${proPerKg.toFixed(2)} g/kg) across ${foodDayKeys.length} logged days. Severe deficit during a Cut risks muscle mass loss.`,
        action: `Increase daily intake closer to your targets (${targetCalsRound} kcal and ${targetProRound}g protein) to protect lean muscle mass.`
      });
    } else {
      // Protein Sufficiency Warning (Rule 3)
      if (lowProteinDays >= 3) {
        const severity: RecoveryWarning['severity'] = proPerKg < 1.2 ? 'critical' : (isCut ? 'critical' : 'moderate');
        warnings.push({
          category: 'protein_sufficiency',
          title: 'Protein Deficit Risk',
          severity,
          message: `Averaging ${avgProRound}g protein/day (${proPerKg.toFixed(2)} g/kg) against a ${targetProRound}g target (${proDiff}g ${proDirStr}) across ${foodDayKeys.length} logged days. Below baseline target for recovery support.`,
          action: `Increase daily protein intake toward your ${targetProRound}g target to support muscle recovery.`
        });
      }

      // Calorie Strategy Context Warnings (Rule 4)
      if (isCut) {
        if (partialLoggingDays < 3 && avgDailyCals < targetCals * 0.65 && foodDayKeys.length >= 4) {
          warnings.push({
            category: 'energy_intake',
            title: 'Severe Caloric Intake Deficit',
            severity: 'critical',
            message: `Averaging ${avgCalsRound} kcal/day against a ${targetCalsRound} kcal target (${calDiff} kcal below target) across ${foodDayKeys.length} logged days. Intake is severely below safety threshold for Cut strategy.`,
            action: `Raise daily calorie intake toward your ${targetCalsRound} kcal target to keep the deficit within safe boundaries.`
          });
        } else if (avgDailyCals > targetCals * 1.10 && foodDayKeys.length >= 4) {
          warnings.push({
            category: 'energy_intake',
            title: 'Unintended Calorie Surplus',
            severity: 'moderate',
            message: `Averaging ${avgCalsRound} kcal/day against a ${targetCalsRound} kcal target (${calDiff} kcal above target) across ${foodDayKeys.length} logged days.`,
            action: `Moderate daily intake toward your ${targetCalsRound} kcal Cut target to resume planned fat loss.`
          });
        }
      } else if (isBulk) {
        if (partialLoggingDays < 3 && avgDailyCals < targetCals * 0.90 && foodDayKeys.length >= 4) {
          warnings.push({
            category: 'energy_intake',
            title: 'Unintended Calorie Deficit',
            severity: 'moderate',
            message: `Averaging ${avgCalsRound} kcal/day against a ${targetCalsRound} kcal target (${calDiff} kcal below target) across ${foodDayKeys.length} logged days. Intake is below the surplus required for Lean Bulk weight gain pacing.`,
            action: `Increase daily intake to meet your ${targetCalsRound} kcal target and sustain the surplus needed for weight gain.`
          });
        } else if (avgDailyCals > targetCals * 1.20 && foodDayKeys.length >= 4) {
          warnings.push({
            category: 'energy_intake',
            title: 'Excessive Calorie Surplus',
            severity: 'moderate',
            message: `Averaging ${avgCalsRound} kcal/day against a ${targetCalsRound} kcal target (${calDiff} kcal above target) across ${foodDayKeys.length} logged days.`,
            action: `Bring daily calories closer to your ${targetCalsRound} kcal target to avoid gaining faster than planned.`
          });
        }
      } else if (isMaintenance) {
        const avgDiffPct = Math.abs(avgDailyCals - targetCals) / targetCals;
        if (calorieDeviateDays >= 3 && avgDiffPct >= 0.15 && foodDayKeys.length >= 4) {
          const severity: RecoveryWarning['severity'] = avgDiffPct >= 0.25 ? 'critical' : 'moderate';
          warnings.push({
            category: 'energy_intake',
            title: 'Sustained Calorie Drift',
            severity,
            message: `Averaging ${avgCalsRound} kcal/day against a ${targetCalsRound} kcal target (${calDiff} kcal ${calDirStr}) across ${foodDayKeys.length} logged days.`,
            action: `Stabilize daily intake around your ${targetCalsRound} kcal maintenance baseline to preserve energy balance.`
          });
        }
      }
    }
  }

  // Rule 4: Strategy-Aware Weight Trajectory (Finding 7)
  if (hasReliableWeightTrend && currentWeight > 0) {
    const weeklyWeightRatePct = (Math.abs(weeklyWeightDelta) / currentWeight) * 100;
    const isCut = strategy === 'Cut';
    const isBulk = strategy === 'Lean Bulk' || strategy === 'Bulk';
    const isMaintenance = strategy === 'Maintenance' || strategy === 'Maintain' || strategy === 'Recomp' || !strategy;

    const kgStr = `${weeklyWeightDelta > 0 ? '+' : ''}${weeklyWeightDelta.toFixed(1)} kg/week`;
    const pctStr = `${weeklyWeightRatePct.toFixed(1)}% bodyweight/week`;

    if (isCut) {
      if (weeklyWeightDelta < 0 && weeklyWeightRatePct > 1.0) {
        const severity: RecoveryWarning['severity'] = weeklyWeightRatePct >= 1.25 ? 'critical' : 'moderate';
        warnings.push({
          category: 'weight_trajectory',
          title: severity === 'critical' ? 'Excessive Fat-Loss Rate' : 'Elevated Fat-Loss Rate',
          severity,
          message: severity === 'critical'
            ? `Weight is changing at an excessive rate (${kgStr}, ${pctStr}).`
            : `Weight is changing at an elevated rate (${kgStr}, ${pctStr}).`,
          action: "Moderate your rate of loss by bringing daily intake closer to target, or review Adaptive Target recommendations below."
        });
      } else if (weeklyWeightDelta > 0.4) {
        warnings.push({
          category: 'weight_trajectory',
          title: 'Weight Loss Stagnation',
          severity: 'moderate',
          message: `Weight is trending upward (+${weeklyWeightDelta.toFixed(1)} kg/week, ${pctStr}) during a Cut strategy.`,
          action: "Confirm logging accuracy across meals and check your Adaptive Target review for recommended adjustments."
        });
      }
    } else if (isBulk) {
      if (weeklyWeightDelta > 0 && weeklyWeightRatePct > 1.0) {
        warnings.push({
          category: 'weight_trajectory',
          title: 'Rapid Weight Gain Rate',
          severity: 'critical',
          message: `Weight is rising at +${weeklyWeightDelta.toFixed(1)} kg/week (${pctStr}), faster than the target rate for your Lean Bulk strategy.`,
          action: "Moderate intake pace toward your target calories to keep weight gain within the planned rate."
        });
      } else if (weeklyWeightDelta < -0.4) {
        warnings.push({
          category: 'weight_trajectory',
          title: 'Unintended Weight Loss',
          severity: 'moderate',
          message: `Weight is falling (${kgStr}, ${pctStr}) during a Lean Bulk strategy.`,
          action: "Increase daily intake toward target to halt weight loss and restore your planned surplus."
        });
      }
    } else if (isMaintenance) {
      if (weeklyWeightRatePct >= 1.0) {
        warnings.push({
          category: 'weight_trajectory',
          title: 'Weight Instability',
          severity: 'moderate',
          message: `Weight is changing at ${kgStr} (${pctStr}) during ${strategy === 'Recomp' ? 'Recomp' : 'Maintenance'}.`,
          action: "Align daily intake with your maintenance target to stabilize scale weight fluctuations."
        });
      }
    }
  }

  // Deduplication & Deterministic Severity Priority Sorting (Finding 11)
  const categoryMap = new Map<string, RecoveryWarning>();
  warnings.forEach(w => {
    const catKey = `${w.category || 'data_confidence'}:${w.title || ''}`;
    const existing = categoryMap.get(catKey);
    if (!existing) {
      categoryMap.set(catKey, w);
    } else if (existing.severity !== 'critical' && w.severity === 'critical') {
      categoryMap.set(catKey, w);
    }
  });

  const deduplicatedWarnings = Array.from(categoryMap.values());
  deduplicatedWarnings.sort((a, b) => {
    if (a.severity === 'critical' && b.severity !== 'critical') return -1;
    if (a.severity !== 'critical' && b.severity === 'critical') return 1;
    return 0;
  });

  const totalWarningsCount = deduplicatedWarnings.length;
  const prioritizedWarnings = deduplicatedWarnings.slice(0, 3);
  const hiddenWarningsCount = Math.max(0, totalWarningsCount - prioritizedWarnings.length);

  const loggedDays = new Set([...Array.from(sleepByDay.keys()), ...foodDayKeys]);

  let nightsAbove7 = 0;
  sleepByDay.forEach((mins) => { if (mins >= 420) nightsAbove7++; });
  nightsAbove7 = Math.min(7, nightsAbove7);

  // Count unique logged days in the last 28 days (food or sleep)
  const foodDays28 = new Set(validFoodLogs.filter(f => f.timestamp > limit28Days).map(f => resolveAdherenceDay(f)));
  const sleepDays28 = new Set(validSleepLogs.filter(s => s.timestamp > limit28Days).map(s => resolveAdherenceDay(s)));
  const loggedDays28 = new Set([...Array.from(foodDays28.keys()), ...Array.from(sleepDays28.keys())]);
  const loggedDays28Count = loggedDays28.size;

  return {
    sleepScore: Math.round(sleepScore),
    nutritionScore: Math.round(nutritionScore),
    consistencyScore: Math.round(consistencyScore),
    weightTrendScore: Math.round(weightTrendScore),
    consistencyDaysCount: daysWithActiveLogs,
    consistencyBasisLabel,
    sleepScoreRaw: sleepScore,
    nutritionScoreRaw: nutritionScore,
    consistencyScoreRaw: consistencyScore,
    weightTrendScoreRaw: weightTrendScore,
    confidence,
    foodConfidence,
    sleepConfidence,
    finalScore,
    hasData: loggedDays.size > 0,
    isLocked,
    calibrationComplete: calibration.calibrationComplete,
    calibrationProgressDays: calibration.calibrationProgressDays,
    calibrationRequiredDays: calibration.calibrationRequiredDays,
    hasSleepData, hasFoodData, hasWeightData,
    recentSleep, recentFood, recentWeight, loggedDays,
    warnings: prioritizedWarnings,
    weeklyWeightDelta,
    weightTrendDirection,
    ratePct,
    expMinPct,
    expMaxPct,
    hasReliableWeightTrend,
    hasScoreableFactor,
    isStale,
    totalWarningsCount,
    hiddenWarningsCount,
    avgSleepHours,
    avgDailyCals,
    avgDailyPro,
    avgDailyCarbs,
    avgDailyFats,
    oneWeekAgoTs,
    calsByDay,
    proByDay,
    carbsByDay,
    fatsByDay,
    sleepByDay,
    sleepVariance,
    sleepIssueType,
    nightsAbove7,
    loggedDays28Count,
  };
}

// ===========================================================================
// TOP ACTION FACTS — shared pattern-detection + impact-ranking engine
//
// Extracted verbatim (logic-identical) from the duplicated `topActions`
// useMemos in RecoveryScreen.tsx and WeeklyReportScreen.tsx. The two screens'
// detection, thresholds, impact math, sort, and slice limit were byte-identical;
// only their rendered copy differs. This function therefore returns structured
// FACTS only (no rendered strings) — already sorted by impact and sliced to the
// per-week limit — and each screen maps facts to its own copy.
// ===========================================================================

/** A single detected recovery action, as structured data (no rendered copy). */
export type TopActionFact =
  | {
      type: 'protein';
      pattern: 'lowIntake' | 'weekendDrop' | 'consistent';
      lowProDaysCount: number;
      trackedProDays: number;
      wkdayProAvg: number;
      wkendProAvg: number;
      avgDailyPro: number;
      targetPro: number;
      deficit: number;
      foodHint: string | null;
      impact: number;
    }
  | {
      type: 'calorieDeficit';
      pattern: 'weekdayHeavy' | 'weekendHeavy' | 'general';
      wkdayCalAvg: number;
      wkendCalAvg: number;
      calDiff: number;
      targetCals: number;
      avgDailyCals: number;
      trackedCalDays: number;
      impact: number;
    }
  | {
      type: 'calorieSurplus';
      surplus: number;
      avgDailyCals: number;
      targetCals: number;
      impact: number;
    }
  | {
      type: 'sleep';
      pattern: 'consistency' | 'duration';
      sleepVariance: number;
      avgSleepHours: number;
      sleepDeficit: number;
      impact: number;
    }
  | {
      type: 'weightTrend';
      pattern: 'cutGain' | 'cutLossFast' | 'bulkLoss' | 'bulkGainFast';
      weeklyWeightDelta: number;
      impact: number;
    }
  | {
      type: 'consistency';
      missingDays: number;
      missingDayNames: string[];
      consistencyScore: number;
      impact: number;
    };

/**
 * Inputs for computeTopActionFacts. Accepts the (already-rounded-where-relevant)
 * recovery snapshot each screen derives from computeRecoveryData. Only the fields
 * the detection logic actually reads are required — note `consistencyScore` is
 * expected pre-rounded, exactly as both screens passed it before extraction.
 */
export interface TopActionInputs {
  recoveryData: {
    isLocked: boolean;
    hasData: boolean;
    recentFood: FoodLog[];
    proByDay: Map<string, number>;
    calsByDay: Map<string, number>;
    avgDailyPro: number;
    avgDailyCals: number;
    avgSleepHours: number;
    sleepVariance: number;
    sleepIssueType: 'consistency' | 'duration' | 'none';
    weeklyWeightDelta: number;
    /** Weekly change as a signed % of bodyweight — the basis every rate threshold
     *  below is evaluated against (see RATE_PCT_* constants). */
    ratePct: number;
    hasReliableWeightTrend: boolean;
    consistencyScore: number;
    loggedDays: Set<string>;
    oneWeekAgoTs?: number;
  };
  targetCals: number;
  targetPro: number;
  strategy: string;
}

export function computeTopActionFacts({
  recoveryData,
  targetCals,
  targetPro,
  strategy,
}: TopActionInputs): TopActionFact[] {
  if (recoveryData.isLocked || !recoveryData.hasData) return [];

  const facts: TopActionFact[] = [];

  const avgArr = (arr: number[]) =>
    arr.length > 0 ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;

  const dayCategory = (dateStr: string): 'weekday' | 'weekend' => {
    const d = new Date(dateStr);
    return d.getDay() === 0 || d.getDay() === 6 ? 'weekend' : 'weekday';
  };

  // Top protein-contributing food names the user actually logs this week
  const proteinByFood = new Map<string, number>();
  recoveryData.recentFood.forEach(f => {
    if (f.protein >= 8) {
      proteinByFood.set(f.name, (proteinByFood.get(f.name) || 0) + f.protein);
    }
  });
  const topProteinFoods = Array.from(proteinByFood.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name]) => name);

  const proKeys: string[] = Array.from(recoveryData.proByDay.keys());
  const calKeys: string[] = Array.from(recoveryData.calsByDay.keys());

  // ── 1. Protein ───────────────────────────────────────────
  if (recoveryData.avgDailyPro > 0 && recoveryData.avgDailyPro < targetPro) {
    const deficit = targetPro - recoveryData.avgDailyPro;
    if (deficit > 5) {
      const lowProDays = proKeys.filter(d => (recoveryData.proByDay.get(d) || 0) < targetPro - 10);
      const lowProAlsoLowCal = lowProDays.filter(
        d => (recoveryData.calsByDay.get(d) || 0) < targetCals - 100
      );
      const isLowIntakePattern =
        lowProDays.length > 0 &&
        lowProAlsoLowCal.length / lowProDays.length >= 0.6;

      const wkdayProVals = proKeys
        .filter(d => dayCategory(d) === 'weekday')
        .map(d => recoveryData.proByDay.get(d) || 0);
      const wkendProVals = proKeys
        .filter(d => dayCategory(d) === 'weekend')
        .map(d => recoveryData.proByDay.get(d) || 0);
      const wkdayProAvg = avgArr(wkdayProVals);
      const wkendProAvg = avgArr(wkendProVals);
      const isWeekendDrop = wkendProVals.length > 0 && wkendProAvg < wkdayProAvg - 15;

      const foodHint =
        topProteinFoods.length >= 2
          ? `${topProteinFoods[0]} or ${topProteinFoods[1]}`
          : topProteinFoods[0] || null;

      const pattern: 'lowIntake' | 'weekendDrop' | 'consistent' =
        isLowIntakePattern ? 'lowIntake' : isWeekendDrop ? 'weekendDrop' : 'consistent';

      facts.push({
        type: 'protein',
        pattern,
        lowProDaysCount: lowProDays.length,
        trackedProDays: proKeys.length,
        wkdayProAvg,
        wkendProAvg,
        avgDailyPro: recoveryData.avgDailyPro,
        targetPro,
        deficit,
        foodHint,
        impact: deficit * 1.5,
      });
    }
  }

  // ── 2. Calorie Deficit / Surplus ─────────────────────────
  if (recoveryData.avgDailyCals > 0) {
    const calDiff = targetCals - recoveryData.avgDailyCals;
    if (calDiff > 50) {
      const wkdayCalVals = calKeys
        .filter(d => dayCategory(d) === 'weekday')
        .map(d => recoveryData.calsByDay.get(d) || 0);
      const wkendCalVals = calKeys
        .filter(d => dayCategory(d) === 'weekend')
        .map(d => recoveryData.calsByDay.get(d) || 0);
      const wkdayCalAvg = avgArr(wkdayCalVals);
      const wkendCalAvg = avgArr(wkendCalVals);
      const wkdayDeficitFrac = wkdayCalVals.length > 0
        ? wkdayCalVals.filter(v => v < targetCals - 100).length / wkdayCalVals.length
        : 0;
      const wkendDeficitFrac = wkendCalVals.length > 0
        ? wkendCalVals.filter(v => v < targetCals - 100).length / wkendCalVals.length
        : 0;
      const isWeekdayHeavy = wkendCalVals.length > 0 && wkdayDeficitFrac > 0.5 && wkendDeficitFrac < 0.4;
      const isWeekendHeavy = wkdayCalVals.length > 0 && wkendDeficitFrac > 0.5 && wkdayDeficitFrac < 0.4;

      const pattern: 'weekdayHeavy' | 'weekendHeavy' | 'general' =
        isWeekdayHeavy ? 'weekdayHeavy' : isWeekendHeavy ? 'weekendHeavy' : 'general';

      facts.push({
        type: 'calorieDeficit',
        pattern,
        wkdayCalAvg,
        wkendCalAvg,
        calDiff,
        targetCals,
        avgDailyCals: recoveryData.avgDailyCals,
        trackedCalDays: calKeys.length,
        impact: calDiff * 0.15,
      });
    } else if (calDiff < -50) {
      const surplus = Math.abs(calDiff);
      facts.push({
        type: 'calorieSurplus',
        surplus,
        avgDailyCals: recoveryData.avgDailyCals,
        targetCals,
        impact: surplus * 0.15,
      });
    }
  }

  // ── 3. Sleep ─────────────────────────────────────────────
  if (recoveryData.avgSleepHours > 0 && recoveryData.avgSleepHours < 7) {
    const sleepDeficit = 7 - recoveryData.avgSleepHours;
    facts.push({
      type: 'sleep',
      pattern: recoveryData.sleepIssueType === 'consistency' ? 'consistency' : 'duration',
      sleepVariance: recoveryData.sleepVariance,
      avgSleepHours: recoveryData.avgSleepHours,
      sleepDeficit,
      impact: sleepDeficit * 45,
    });
  }

  // ── 4. Weight Trend Divergence ───────────────────────────
  // Detection is %-of-bodyweight (RATE_PCT_*), matching the canonical classification.
  // `weeklyWeightDelta` is still carried on the fact (screens render kg/week copy) and
  // still drives `impact`, which is a cross-factor ranking heuristic in the same
  // arbitrary units as the protein/sleep/calorie impacts — not a physiological cutoff.
  if (recoveryData.hasReliableWeightTrend) {
    const wd = recoveryData.weeklyWeightDelta;
    const rate = recoveryData.ratePct;
    if (strategy === 'Cut' && rate > RATE_PCT_CUT_GAIN) {
      facts.push({ type: 'weightTrend', pattern: 'cutGain', weeklyWeightDelta: wd, impact: Math.abs(wd - (-0.4)) * 30 });
    } else if (strategy === 'Cut' && rate < RATE_PCT_CUT_FAST) {
      facts.push({ type: 'weightTrend', pattern: 'cutLossFast', weeklyWeightDelta: wd, impact: Math.abs(wd - (-0.4)) * 30 });
    } else if (strategy === 'Lean Bulk' && rate < RATE_PCT_BULK_LOSS) {
      facts.push({ type: 'weightTrend', pattern: 'bulkLoss', weeklyWeightDelta: wd, impact: Math.abs(wd - 0.25) * 30 });
    } else if (strategy === 'Lean Bulk' && rate > RATE_PCT_BULK_FAST) {
      facts.push({ type: 'weightTrend', pattern: 'bulkGainFast', weeklyWeightDelta: wd, impact: Math.abs(wd - 0.25) * 30 });
    }
  }

  // ── 5. Consistency (only when significantly low) ─────────
  if (recoveryData.consistencyScore < 75) {
    const missingDays = 7 - Math.round(recoveryData.consistencyScore / 100 * 7);
    const baseTs = typeof recoveryData.oneWeekAgoTs === 'number' && Number.isFinite(recoveryData.oneWeekAgoTs)
      ? shiftCalendarDays(recoveryData.oneWeekAgoTs, 7)
      : Date.now();
    const todayBase = new Date(baseTs);
    todayBase.setHours(0, 0, 0, 0);
    const missingDayNames: string[] = [];
    for (let d = 0; d < 7; d++) {
      const day = new Date(todayBase);
      day.setDate(day.getDate() - d);
      if (!recoveryData.loggedDays.has(day.toDateString())) {
        missingDayNames.push(day.toLocaleDateString('en-US', { weekday: 'short' }));
      }
    }
    facts.push({
      type: 'consistency',
      missingDays,
      missingDayNames,
      consistencyScore: recoveryData.consistencyScore,
      impact: (100 - recoveryData.consistencyScore) * 0.20,
    });
  }

  // Sort by impact. With sparse data produce 1 high-confidence rec; otherwise top 3.
  facts.sort((a, b) => b.impact - a.impact);
  const limit = proKeys.length < 3 && calKeys.length < 3 ? 1 : 3;
  return facts.slice(0, limit);
}

export interface AdaptiveTargetReviewResult {
  isAvailable: boolean;
  severity: 'GREEN' | 'AMBER' | 'RED' | 'GRAY';
  verdict: string;
  evidenceWeightTrend: string;
  evidenceCalorieAdherence: string;
  evidenceRecoveryScore: string;
  evidenceLoggedDays: string;
  evidenceTrainingLoad?: string;
  recommendationText: string;
  expectedImpactText: string;
  reasonText: string;
  currentCalories: number;
  recommendedCalories: number;
}

export function computeAdaptiveTargetReview(
  recoveryData: RecoveryData,
  strategy: string,
  targetCals: number,
  trainingIntelligence?: PersonalizedTrainingIntelligence | null,
  weightUnit: 'kg' | 'lbs' = 'kg'
): AdaptiveTargetReviewResult {
  const loggedFoodDays = recoveryData.calsByDay.size;
  const hasReliableWeightTrend = recoveryData.hasReliableWeightTrend;
  const weeklyWeightDelta = recoveryData.weeklyWeightDelta;
  // Rate thresholds below are %-of-bodyweight (RATE_PCT_*), evaluated against the same
  // basis as the canonical weight-trend classification.
  const ratePct = recoveryData.ratePct;
  const nutritionScore = recoveryData.nutritionScore;
  const finalScore = recoveryData.finalScore;
  const loggedDays28Count = recoveryData.loggedDays28Count || 0;

  const formatRate = (kgPerWeek: number) => formatWeightRate(kgPerWeek, weightUnit, 'week');
  const formatAbsRate = (kgPerWeek: number) => formatRate(Math.abs(kgPerWeek)).replace(/^\+/, '');
  const formatPaceShift = (deltaCals: number) => formatRate((deltaCals * 7) / 7700);
  const maintainLabel = strategy && strategy !== 'Maintain' ? strategy : 'Maintenance';

  // Format the common evidence strings
  const formattedWeightDelta = hasReliableWeightTrend
    ? formatRate(weeklyWeightDelta)
    : 'No trend data';
  
  const evidenceWeightTrend = `Weight trend: ${formattedWeightDelta}`;
  const evidenceCalorieAdherence = `Nutrition adherence: ${nutritionScore}%`;
  const evidenceRecoveryScore = `Recovery score: ${finalScore}%`;
  const evidenceLoggedDays = `Logged days: ${loggedDays28Count}/28`;

  let evidenceTrainingLoad: string | undefined;
  if (trainingIntelligence) {
    if (!trainingIntelligence.hasData || trainingIntelligence.confidence === 'Low') {
      evidenceTrainingLoad = `Training demand: Incomplete tracking (${trainingIntelligence.loggedDaysCount}/${trainingIntelligence.intendedFrequency} days logged — low confidence)`;
    } else {
      const loadNote = trainingIntelligence.recoveryLoadStatus === 'excessive_load'
        ? '; High training volume straining recovery capacity'
        : '';
      evidenceTrainingLoad = `Training demand: ${trainingIntelligence.totalSetsPerformed} sets (${trainingIntelligence.loggedDaysCount}/${trainingIntelligence.intendedFrequency} days logged, ${trainingIntelligence.stimulusAdequacy} exposure${loadNote})`;
    }
  }

  // Count partial logging days (< 40% of target calories)
  let partialLoggingDays = 0;
  recoveryData.calsByDay.forEach((cals) => {
    if (cals > 0 && cals < targetCals * 0.40) {
      partialLoggingDays++;
    }
  });

  // 1. Insufficient Data check. A calorie-change recommendation cannot be made without a
  // RELIABLE weight trend (>= 3 weigh-ins over >= 4 days) — otherwise it would react to
  // noise. Also blocked when stale, locked, low-confidence, thin food logging, or high partial logging.
  if (
    recoveryData.isLocked ||
    recoveryData.isStale ||
    recoveryData.confidence === 'Low' ||
    !hasReliableWeightTrend ||
    loggedFoodDays < 4 ||
    partialLoggingDays >= 3 ||
    recoveryData.consistencyScore < 60
  ) {
    let insufficientReason = 'Tracking consistency is below the minimum threshold required to calculate metabolic shifts. Calibration requires at least 4 logged days of food and weight data without substantial missing meals.';
    if (trainingIntelligence && trainingIntelligence.confidence === 'Low') {
      insufficientReason += ' Additionally, workout tracking is incomplete, reducing confidence in weekly energy expenditure.';
    }

    return {
      isAvailable: false,
      severity: 'GRAY',
      verdict: 'Tracking data is insufficient',
      evidenceWeightTrend,
      evidenceCalorieAdherence,
      evidenceRecoveryScore,
      evidenceLoggedDays,
      evidenceTrainingLoad,
      recommendationText: `Maintain ${targetCals} kcal`,
      expectedImpactText: 'Establish a consistent logging routine.',
      reasonText: insufficientReason,
      currentCalories: targetCals,
      recommendedCalories: targetCals,
    };
  }

  // Safety clamps & rounding helper
  const MIN_SAFE_CALORIES = 1200;
  const MAX_SAFE_CALORIES = 4500;
  const roundTo50 = (val: number) => Math.round(val / 50) * 50;
  const clampCalories = (val: number) => Math.min(MAX_SAFE_CALORIES, Math.max(MIN_SAFE_CALORIES, roundTo50(val)));

  const isCut = strategy === 'Cut';
  const isBulk = strategy === 'Lean Bulk' || strategy === 'Bulk';
  const isMaintain = strategy === 'Maintain' || strategy === 'Maintenance' || strategy === 'Recomp' || !strategy;

  // 2. Cut: Losing Too Fast (Crash Dieting) — Decoupled from sleep.
  // Excessive weight loss rate (> 1.03% bodyweight/week) is physiologically hazardous
  // regardless of how well the user slept.
  if (
    isCut &&
    hasReliableWeightTrend &&
    ratePct < RATE_PCT_CUT_FAST
  ) {
    const recommendedCalories = clampCalories(targetCals + 150);
    return {
      isAvailable: true,
      severity: 'AMBER',
      verdict: 'Recovery suggests calories are too low',
      evidenceWeightTrend,
      evidenceCalorieAdherence,
      evidenceRecoveryScore,
      evidenceLoggedDays,
      evidenceTrainingLoad,
      recommendationText: `Increase to ${recommendedCalories} kcal`,
      expectedImpactText: 'Expected recovery improvement: Moderate',
      reasonText: `Your weight is decreasing rapidly at ${formatAbsRate(weeklyWeightDelta)} (${Math.abs(ratePct).toFixed(1)}% bodyweight/week), which exceeds safe fat-loss pacing and risks elevated muscle-loss risk.`,
      currentCalories: targetCals,
      recommendedCalories,
    };
  }

  // 3. Cut: Weight Trending Upward / Gaining on a Cut (at least as severe as stalling: RED)
  if (
    isCut &&
    hasReliableWeightTrend &&
    ratePct > RATE_PCT_CUT_GAIN
  ) {
    if (targetCals <= MIN_SAFE_CALORIES) {
      return {
        isAvailable: true,
        severity: 'RED',
        verdict: 'Weight trending upward on a Cut',
        evidenceWeightTrend,
        evidenceCalorieAdherence,
        evidenceRecoveryScore,
        evidenceLoggedDays,
        evidenceTrainingLoad,
        recommendationText: `Maintain ${MIN_SAFE_CALORIES} kcal floor`,
        expectedImpactText: 'Prioritize non-exercise activity and logging accuracy',
        reasonText: `Your weight is trending upward at ${formatRate(weeklyWeightDelta)} during a Cut, but your target is already at the ${MIN_SAFE_CALORIES} kcal minimum safety floor. Caloric intake cannot be safely reduced further. Verify tracking accuracy or increase daily activity.`,
        currentCalories: targetCals,
        recommendedCalories: MIN_SAFE_CALORIES,
      };
    }

    const recommendedCalories = clampCalories(targetCals - 150);
    const recommendationText = recommendedCalories === targetCals
      ? `Maintain ${MIN_SAFE_CALORIES} kcal floor`
      : `Reduce to ${recommendedCalories} kcal`;

    return {
      isAvailable: true,
      severity: 'RED',
      verdict: 'Weight trending upward on a Cut',
      evidenceWeightTrend,
      evidenceCalorieAdherence,
      evidenceRecoveryScore,
      evidenceLoggedDays,
      evidenceTrainingLoad,
      recommendationText,
      expectedImpactText: `Estimated pace shift: ${formatPaceShift(recommendedCalories - targetCals)}`,
      reasonText: `Your weight is trending upward at ${formatRate(weeklyWeightDelta)} (+${ratePct.toFixed(1)}% bodyweight/week) during a Cut strategy. Caloric targets may need tightening to re-establish fat loss.`,
      currentCalories: targetCals,
      recommendedCalories,
    };
  }

  // 4. Cut: Fat Loss Stalled or Slower Than Expected (closes (-0.30, -0.13) dead zone)
  if (
    isCut &&
    hasReliableWeightTrend &&
    ratePct > recoveryData.expMaxPct &&
    ratePct <= RATE_PCT_CUT_GAIN &&
    nutritionScore >= 75 &&
    recoveryData.consistencyScore >= 70
  ) {
    const isStalled = Math.abs(ratePct) <= RATE_PCT_STALL;
    if (trainingIntelligence?.recoveryLoadStatus === 'excessive_load') {
      return {
        isAvailable: true,
        severity: 'AMBER',
        verdict: isStalled ? 'Fat loss stalled amid high training fatigue' : 'Fat loss slowed amid high training fatigue',
        evidenceWeightTrend,
        evidenceCalorieAdherence,
        evidenceRecoveryScore,
        evidenceLoggedDays,
        evidenceTrainingLoad,
        recommendationText: `Maintain ${targetCals} kcal`,
        expectedImpactText: 'Restore recovery capacity before reducing calories',
        reasonText: `Your weight is moving at ${formatRate(weeklyWeightDelta)} while training volume is high (${trainingIntelligence.totalSetsPerformed} sets) and recovery is compromised (Recovery Score: ${finalScore}%). Do not reduce calories further; prioritize managing training fatigue and recovery before tightening intake.`,
        currentCalories: targetCals,
        recommendedCalories: targetCals,
      };
    }

    if (targetCals <= MIN_SAFE_CALORIES) {
      return {
        isAvailable: true,
        severity: 'AMBER',
        verdict: isStalled ? 'Fat loss stalled at caloric floor' : 'Fat loss slowed at caloric floor',
        evidenceWeightTrend,
        evidenceCalorieAdherence,
        evidenceRecoveryScore,
        evidenceLoggedDays,
        evidenceTrainingLoad,
        recommendationText: `Maintain ${MIN_SAFE_CALORIES} kcal floor`,
        expectedImpactText: 'Break plateau via expenditure, not further restriction',
        reasonText: `Your weight is moving at ${formatRate(weeklyWeightDelta)} while nutrition adherence is high (${nutritionScore}%), but your target is already at the ${MIN_SAFE_CALORIES} kcal minimum safety floor. Caloric intake cannot be safely reduced further. Increase non-exercise activity or conditioning to create an energy deficit.`,
        currentCalories: targetCals,
        recommendedCalories: MIN_SAFE_CALORIES,
      };
    }

    const recommendedCalories = clampCalories(targetCals - 150);
    return {
      isAvailable: true,
      severity: isStalled ? 'RED' : 'AMBER',
      verdict: isStalled ? 'Fat loss has stalled' : 'Fat loss is slower than expected',
      evidenceWeightTrend,
      evidenceCalorieAdherence,
      evidenceRecoveryScore,
      evidenceLoggedDays,
      evidenceTrainingLoad,
      recommendationText: `Reduce to ${recommendedCalories} kcal`,
      expectedImpactText: `Estimated pace shift: ${formatPaceShift(recommendedCalories - targetCals)}`,
      reasonText: isStalled
        ? `Your weight is stagnant at ${formatRate(weeklyWeightDelta)} while nutrition adherence is high (${nutritionScore}%), indicating your current caloric floor is too close to maintenance.`
        : `Your weight is moving at ${formatRate(weeklyWeightDelta)} (${Math.abs(ratePct).toFixed(1)}% bodyweight/week), slower than the Cut target band despite high nutrition adherence (${nutritionScore}%).`,
      currentCalories: targetCals,
      recommendedCalories,
    };
  }

  // 5. Bulk: Rapid Weight Gain (exceeding safe Lean Bulk ceiling: 0.50%/wk)
  if (
    isBulk &&
    hasReliableWeightTrend &&
    ratePct > RATE_PCT_BULK_FAST
  ) {
    const recommendedCalories = clampCalories(targetCals - 150);
    return {
      isAvailable: true,
      severity: 'AMBER',
      verdict: 'Bulk progress is faster than expected',
      evidenceWeightTrend,
      evidenceCalorieAdherence,
      evidenceRecoveryScore,
      evidenceLoggedDays,
      evidenceTrainingLoad,
      recommendationText: `Reduce to ${recommendedCalories} kcal`,
      expectedImpactText: `Estimated pace shift: ${formatPaceShift(recommendedCalories - targetCals)}`,
      reasonText: `Your bulking rate of ${formatRate(weeklyWeightDelta)} (+${ratePct.toFixed(1)}% bodyweight/week) exceeds the safe Lean Bulk ceiling, increasing non-lean mass accumulation risk.`,
      currentCalories: targetCals,
      recommendedCalories,
    };
  }

  // 6. Bulk: Progress is slower than expected / stalled (closes (0.065, 0.10) dead zone)
  if (
    isBulk &&
    hasReliableWeightTrend &&
    ratePct < RATE_PCT_BULK_SLOW &&
    ratePct >= RATE_PCT_BULK_LOSS &&
    nutritionScore >= 75 &&
    recoveryData.consistencyScore >= 70
  ) {
    const recommendedCalories = clampCalories(targetCals + 150);
    return {
      isAvailable: true,
      severity: 'AMBER',
      verdict: 'Bulk progress is slower than expected',
      evidenceWeightTrend,
      evidenceCalorieAdherence,
      evidenceRecoveryScore,
      evidenceLoggedDays,
      evidenceTrainingLoad,
      recommendationText: `Increase to ${recommendedCalories} kcal`,
      expectedImpactText: `Estimated pace shift: ${formatPaceShift(recommendedCalories - targetCals)}`,
      reasonText: `Your bulking rate of ${formatRate(weeklyWeightDelta)} is slower than expected despite high adherence (${nutritionScore}%) and consistent tracking.`,
      currentCalories: targetCals,
      recommendedCalories,
    };
  }

  // 7. Bulk: Losing weight on a Bulk
  if (
    isBulk &&
    hasReliableWeightTrend &&
    ratePct < RATE_PCT_BULK_LOSS
  ) {
    const recommendedCalories = clampCalories(targetCals + 150);
    return {
      isAvailable: true,
      severity: 'AMBER',
      verdict: 'Weight dropping on a Bulk',
      evidenceWeightTrend,
      evidenceCalorieAdherence,
      evidenceRecoveryScore,
      evidenceLoggedDays,
      evidenceTrainingLoad,
      recommendationText: `Increase to ${recommendedCalories} kcal`,
      expectedImpactText: `Estimated pace shift: ${formatPaceShift(recommendedCalories - targetCals)}`,
      reasonText: `Your weight is falling at ${formatRate(weeklyWeightDelta)} during a Lean Bulk strategy. An energy surplus is required to support lean mass gain.`,
      currentCalories: targetCals,
      recommendedCalories,
    };
  }

  // 8. Maintenance / Recomp: Weight drifting out of band
  if (isMaintain && hasReliableWeightTrend) {
    if (ratePct > 0.25) {
      const recommendedCalories = clampCalories(targetCals - 100);
      return {
        isAvailable: true,
        severity: 'AMBER',
        verdict: `Weight drifting upward during ${maintainLabel}`,
        evidenceWeightTrend,
        evidenceCalorieAdherence,
        evidenceRecoveryScore,
        evidenceLoggedDays,
        evidenceTrainingLoad,
        recommendationText: `Reduce to ${recommendedCalories} kcal`,
        expectedImpactText: `Estimated pace shift: ${formatPaceShift(recommendedCalories - targetCals)}`,
        reasonText: `Your weight is trending upward at ${formatRate(weeklyWeightDelta)} (+${ratePct.toFixed(1)}% bodyweight/week) during a ${maintainLabel} protocol.`,
        currentCalories: targetCals,
        recommendedCalories,
      };
    } else if (ratePct < -0.25) {
      const recommendedCalories = clampCalories(targetCals + 100);
      return {
        isAvailable: true,
        severity: 'AMBER',
        verdict: `Weight drifting downward during ${maintainLabel}`,
        evidenceWeightTrend,
        evidenceCalorieAdherence,
        evidenceRecoveryScore,
        evidenceLoggedDays,
        evidenceTrainingLoad,
        recommendationText: `Increase to ${recommendedCalories} kcal`,
        expectedImpactText: `Estimated pace shift: ${formatPaceShift(recommendedCalories - targetCals)}`,
        reasonText: `Your weight is trending downward at ${formatRate(weeklyWeightDelta)} (${ratePct.toFixed(1)}% bodyweight/week) during a ${maintainLabel} protocol.`,
        currentCalories: targetCals,
        recommendedCalories,
      };
    }
  }

  // 9. Verification for Default Fallback — GREEN requires evidence that rate is genuinely in-band!
  const isInExpectedBand = hasReliableWeightTrend && ratePct >= recoveryData.expMinPct && ratePct <= recoveryData.expMaxPct;

  if (!isInExpectedBand) {
    return {
      isAvailable: true,
      severity: 'AMBER',
      verdict: 'Adherence limiting target evaluation',
      evidenceWeightTrend,
      evidenceCalorieAdherence,
      evidenceRecoveryScore,
      evidenceLoggedDays,
      evidenceTrainingLoad,
      recommendationText: `Hold ${targetCals} kcal`,
      expectedImpactText: 'Establish consistent target adherence before adjusting calories.',
      reasonText: `Weight trend is moving at ${formattedWeightDelta}, but adherence (${nutritionScore}%) is insufficient to determine if a caloric change is needed. Hold current targets and focus on adherence.`,
      currentCalories: targetCals,
      recommendedCalories: targetCals,
    };
  }

  // Optimal progression inside canonical strategy band
  const recoveryContext = finalScore >= 80
    ? 'while recovery remains above 80%'
    : `with a recovery score of ${finalScore}%`;

  let reasonText: string;
  if (isCut && hasReliableWeightTrend) {
    reasonText = `Your weight is decreasing at ${formatAbsRate(weeklyWeightDelta)} ${recoveryContext}, which matches your target range.`;
  } else if (isBulk && hasReliableWeightTrend) {
    reasonText = `Your weight is increasing at ${formatAbsRate(weeklyWeightDelta)} ${recoveryContext}, which matches your target range.`;
  } else {
    reasonText = `Your weight trend of ${formatRate(weeklyWeightDelta)} ${recoveryContext} matches your active target range.`;
  }

  if (trainingIntelligence && trainingIntelligence.stimulusAdequacy === 'appropriate' && finalScore >= 75) {
    reasonText += ` Training demand (${trainingIntelligence.totalSetsPerformed} sets across ${trainingIntelligence.loggedDaysCount} sessions) is well-supported by your recovery capacity.`;
  }

  return {
    isAvailable: true,
    severity: 'GREEN',
    verdict: 'Target is correctly calibrated',
    evidenceWeightTrend,
    evidenceCalorieAdherence,
    evidenceRecoveryScore,
    evidenceLoggedDays,
    evidenceTrainingLoad,
    recommendationText: 'Target Appears Correct',
    expectedImpactText: 'Continued progress toward your physique goals.',
    reasonText,
    currentCalories: targetCals,
    recommendedCalories: targetCals,
  };
}

