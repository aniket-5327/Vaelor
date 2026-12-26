import React, { useState, useEffect, useRef as useReactRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Plus, Check, X, ChevronDown, ChevronLeft, ChevronRight, Moon, Scale, Trash2 } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, ActiveProtocol } from "../types";

import { resolveAdherenceDay, isLogOnAdherenceDay } from "../utils/timeTracker";
import { getCalendarWeekBounds, getTrailingAdherenceDays, aggregateSleepLogsByDay, getWeeklyWeightTrend } from "../utils/calendarWeek";
import {
  WEIGHT_CHART_WEEKS,
  SLEEP_CHART_DAYS,
  formatShortWeekDate,
  formatCompactSleepHours,
  computeValuePct,
  computeWeightChartScale,
  computeSleepChartScale,
} from "../utils/progressChartScale";
import {
  LBS_PER_KG,
  formatScore,
  formatWeightWithUnit,
  formatWeightRate,
  formatPlannedPace,
} from "../utils/formatters";
import {
  computeDailyNutrientTotals,
  computeCalorieTargetStatus,
  computeProjectedWeightChange,
  isProteinOnTarget,
} from "../utils/nutritionCalculators";
import { NumericInput } from "./NumericInput";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS, INPUT_RADIUS } from "../styles/radii";
import { FONT, TYPE, NUMERIC } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { badge } from "../styles/badges";
import { button } from "../styles/buttons";
import {
  computeRecoveryData,
  computeAdaptiveTargetReview,
  CALIBRATION_UNLOCK_COPY,
} from "../utils/recoveryEngine";
import { computeProgressDiagnosis } from "../utils/progressDiagnosisEngine";
import { AmbientPageGlow } from "./AmbientPageGlow";
import { SectionHeading } from "./SectionHeading";
import { useBackHandler } from "../utils/backButtonRegistry";
const SUBMIT_LOCK_MS = 800;

/**
 * Bodyweight is stored canonically in KILOGRAMS everywhere (OnboardingAnswers.weight
 * is documented "in kg" and OnboardingFlow converts lbs input to kg before saving).
 * `answers.weightUnit` is a DISPLAY preference only — it must never change what is
 * written to a WeightLog, or the weight graph and projected-trend estimate silently
 * shift by 2.2x.
 */
const MIN_WEIGHT_KG = 20;
const MAX_WEIGHT_KG = 500;

/** Sleep duration bounds in minutes — mirrors cleanSleepLogs in utils/storageSync. */
const MIN_SLEEP_MINUTES = 30;
const MAX_SLEEP_MINUTES = 960;

/**
 * How many history rows render at once, with a "show more" step of the same size.
 * These lists live inside a `height: "auto"` Framer Motion animation that has to
 * measure the fully-rendered list before it can animate, so an uncapped two-year
 * history mounted 700+ nodes and stalled the expand.
 */
const HISTORY_PAGE_SIZE = 50;

/**
 * Card eyebrow style matching Dashboard's ResultsDashboard.tsx CARD_HEADING.
 */
const CARD_HEADING = `${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary}`;

interface ProgressScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onAddSleepLog: (log: SleepLog) => Promise<boolean>;
  onAddWeightLog: (log: WeightLog) => Promise<boolean>;
  onDeleteWeightLog: (id: string) => void;
  onDeleteSleepLog: (id: string) => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  biomechanics: ActiveProtocol;
}

export function ProgressScreen({
  answers,
  foodLogs,
  sleepLogs,
  weightLogs,
  onAddSleepLog,
  onAddWeightLog,
  onDeleteWeightLog,
  onDeleteSleepLog,
  onScroll,
  biomechanics,
}: ProgressScreenProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = import.meta.env.DEV && location.pathname.startsWith('/preview-') ? '/preview-' : '/';

  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showSleepList, setShowSleepList] = useState(false);
  const [showWeightList, setShowWeightList] = useState(false);
  const [confirmDeleteSleepId, setConfirmDeleteSleepId] = useState<string | null>(null);
  const [confirmDeleteWeightId, setConfirmDeleteWeightId] = useState<string | null>(null);

  const sleepLogRef = React.useRef<HTMLDivElement>(null);
  const weightLogRef = React.useRef<HTMLDivElement>(null);
  

  const [sleepHours, setSleepHours] = useState<number | "">(8);
  const [sleepMinutes, setSleepMinutes] = useState<number | "">(0);
  const [sleepQuality, setSleepQuality] = useState<'Poor' | 'Fair' | 'Good' | 'Optimal'>('Good');

  // ── Bodyweight unit preference (display only — storage stays canonical kg) ──
  const weightUnit: "kg" | "lbs" = answers.weightUnit === "lbs" ? "lbs" : "kg";
  const isLbs = weightUnit === "lbs";
  const weightUnitLabel = weightUnit;
  const toDisplayWeight = (kg: number) => (isLbs ? Math.round(kg * LBS_PER_KG * 10) / 10 : Math.round(kg * 10) / 10);
  const toCanonicalKg = (displayValue: number) =>
    isLbs ? Math.round((displayValue / LBS_PER_KG) * 1000) / 1000 : displayValue;
  const formatWeightPref = (kg: number) => formatWeightWithUnit(kg, weightUnit);

  const getLatestLoggedWeightKg = () => {
    const latestValid = [...weightLogs]
      .filter((w) => w && typeof w.weight === "number" && Number.isFinite(w.weight) && w.weight > 0)
      .sort((a, b) => b.timestamp - a.timestamp)[0];
    if (latestValid) return latestValid.weight;
    return answers.weight > 0 ? answers.weight : 75;
  };

  const [weightValue, setWeightValue] = useState<number | "">(
    () => toDisplayWeight(getLatestLoggedWeightKg())
  );

  // ── Inline validation messages (previously: silent close / silent bad save) ──
  const [sleepFormError, setSleepFormError] = useState<string | null>(null);
  const [weightFormError, setWeightFormError] = useState<string | null>(null);

  // ── History pagination (see HISTORY_PAGE_SIZE) ──
  const [sleepHistoryLimit, setSleepHistoryLimit] = useState(HISTORY_PAGE_SIZE);
  const [weightHistoryLimit, setWeightHistoryLimit] = useState(HISTORY_PAGE_SIZE);

  const prefersReducedMotion = useReducedMotion();

  // ── Graph Inspection states ────────────────────────────────────────────────
  const [selectedCalorieDate, setSelectedCalorieDate] = useState<string | null>(null);
  const [selectedSleepDate, setSelectedSleepDate] = useState<string | null>(null);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string | null>(null);
  const [weightWindowOffset, setWeightWindowOffset] = useState<number>(0);

  // ── Double-submit locks ──────────────────────────────────────────────────────
  const isSavingSleepRef = useReactRef(false);
  const [savingSleep, setSavingSleep] = useState(false);
  const isSavingWeightRef = useReactRef(false);
  const [savingWeight, setSavingWeight] = useState(false);

  // Every in-flight lock-release timer, so unmount can't leave one dangling.
  const submitLockTimersRef = useReactRef<ReturnType<typeof setTimeout>[]>([]);
  const releaseSubmitLock = (
    lockRef: { current: boolean },
    setFlag: (v: boolean) => void
  ) => {
    const timer = setTimeout(() => {
      lockRef.current = false;
      setFlag(false);
      const idx = submitLockTimersRef.current.indexOf(timer);
      if (idx !== -1) submitLockTimersRef.current.splice(idx, 1);
    }, SUBMIT_LOCK_MS);
    submitLockTimersRef.current.push(timer);
  };
  useEffect(() => {
    const timers = submitLockTimersRef.current;
    return () => { timers.forEach(clearTimeout); };
  }, []);

  const [currentTime, setCurrentTime] = useState(Date.now());

  // 1-minute tick — catches the 4:30 AM adherence-day rollover while left open.
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  useBackHandler(showSleepModal, () => {
    if (!isSavingSleepRef.current) setShowSleepModal(false);
  });
  useBackHandler(showWeightModal, () => setShowWeightModal(false));

  // Escape key exit path
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showSleepModal) {
          if (!isSavingSleepRef.current) setShowSleepModal(false);
        } else if (showWeightModal) setShowWeightModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showSleepModal, showWeightModal, isSavingSleepRef]);

  const handleSaveSleep = async () => {
    if (isSavingSleepRef.current) return;

    const hours = typeof sleepHours === "number" ? sleepHours : 0;
    const minutes = typeof sleepMinutes === "number" ? sleepMinutes : 0;
    const total = (hours * 60) + minutes;
    // Previously this closed the modal and discarded the entry in silence, so a
    // mistyped duration read as "the app ate my log". Surface it instead.
    if (!isFinite(total) || total < MIN_SLEEP_MINUTES || total > MAX_SLEEP_MINUTES) {
      setSleepFormError(
        `Sleep duration must be between ${MIN_SLEEP_MINUTES} minutes and ${MAX_SLEEP_MINUTES / 60} hours.`
      );
      return;
    }

    isSavingSleepRef.current = true;
    setSavingSleep(true);
    setSleepFormError(null);

    const now = Date.now();
    setCurrentTime(now);

    try {
      const saved = await onAddSleepLog({
        id: `${now}_${Math.random().toString(36).slice(2, 6)}`,
        totalMinutes: total,
        quality: sleepQuality,
        timestamp: now
      });
      if (!saved) {
        setSleepFormError(
          "Could not save sleep log. Check health data consent in Profile ▸ Settings and device storage, then try again."
        );
        return;
      }
      setSleepHours(8);
      setSleepMinutes(0);
      setSleepQuality('Good');
      setShowSleepModal(false);
    } catch {
      setSleepFormError("Could not save sleep log. Please try again.");
    } finally {
      releaseSubmitLock(isSavingSleepRef, setSavingSleep);
    }
  };

  const handleSaveWeight = async () => {
    if (isSavingWeightRef.current) return;

    if (weightValue === "" || typeof weightValue !== "number" || !isFinite(weightValue)) {
      setWeightFormError("Enter your bodyweight before saving.");
      return;
    }

    // The field is entered/displayed in the user's preferred unit; the log is
    // always written in kg. Range-check the canonical value so a lbs figure can't
    // pass a kg-shaped bounds test (154 lbs used to sail through the 20-500 check
    // and land in the graph as 154 kg).
    const weightKg = toCanonicalKg(weightValue);
    if (weightKg < MIN_WEIGHT_KG || weightKg > MAX_WEIGHT_KG) {
      const lo = isLbs ? Math.ceil(MIN_WEIGHT_KG * LBS_PER_KG) : MIN_WEIGHT_KG;
      const hi = isLbs ? Math.floor(MAX_WEIGHT_KG * LBS_PER_KG) : MAX_WEIGHT_KG;
      setWeightFormError(`Weight must be between ${lo} and ${hi} ${weightUnitLabel}.`);
      return;
    }

    isSavingWeightRef.current = true;
    setSavingWeight(true);
    setWeightFormError(null);

    const now = Date.now();
    setCurrentTime(now);

    try {
      const saved = await onAddWeightLog({
        id: now.toString(),
        weight: weightKg,
        timestamp: now
      });
      if (!saved) {
        setWeightFormError(
          "Could not save your weigh-in. Check health data consent in Profile ▸ Settings and device storage, then try again."
        );
        return;
      }
      setWeightWindowOffset(0);
      setSelectedWeekKey(getCalendarWeekBounds(now).weekKey);
      setShowWeightModal(false);
    } catch {
      setWeightFormError("Could not save your weigh-in. Please try again.");
    } finally {
      releaseSubmitLock(isSavingWeightRef, setSavingWeight);
    }
  };

  // ── Derived lists ───────────────────────────────────────────────────────────
  // Declared above the `!metrics` early return so their hooks always run, and
  // memoized so they don't re-run on every render (this component re-renders on
  // every keystroke in an open modal, and todayLogs was a full-array filter).

  /** Aggregate nutrients for the current adherence day via canonical helper (4:30 AM reset). */
  const todayNutrients = React.useMemo(
    () => computeDailyNutrientTotals(foodLogs, currentTime),
    [foodLogs, currentTime]
  );

  /** Newest-first history windows sorted explicitly by timestamp descending. */
  const visibleSleepHistory = React.useMemo(
    () => [...sleepLogs].sort((a, b) => b.timestamp - a.timestamp).slice(0, sleepHistoryLimit),
    [sleepLogs, sleepHistoryLimit]
  );
  const visibleWeightHistory = React.useMemo(
    () => [...weightLogs].sort((a, b) => b.timestamp - a.timestamp).slice(0, weightHistoryLimit),
    [weightLogs, weightHistoryLimit]
  );

  const metrics = biomechanics;

  const targetCals = metrics?.targetCalories ?? 0;
  const targetPro = metrics?.macros?.protein?.grams ?? 0;
  const targetCarbs = metrics?.macros?.carbs?.grams ?? 0;
  const targetFats = metrics?.macros?.fats?.grams ?? 0;

  const consumedCals = todayNutrients.calories;
  const consumedPro = todayNutrients.proteinGrams;
  const consumedCarbs = todayNutrients.carbGrams;
  const consumedFats = todayNutrients.fatGrams;

  const roundedConsumedCals = Math.round(consumedCals);
  const roundedTargetCals = Math.round(targetCals);
  const remainingCals = roundedTargetCals - roundedConsumedCals;
  const calPercent = targetCals > 0 ? Math.min(100, Math.round((consumedCals / targetCals) * 100)) : 0;

  const proPercent = targetPro > 0 ? Math.min(100, Math.round((consumedPro / targetPro) * 100)) : 0;
  const carbPercent = targetCarbs > 0 ? Math.min(100, Math.round((consumedCarbs / targetCarbs) * 100)) : 0;
  const fatPercent = targetFats > 0 ? Math.min(100, Math.round((consumedFats / targetFats) * 100)) : 0;

  const calorieStatus = computeCalorieTargetStatus(consumedCals, targetCals);
  const isOverCals = calorieStatus === "over";
  const calorieHeroBadgeVariant =
    calorieStatus === "over" ? "danger" :
    calorieStatus === "on_target" ? "success" :
    "neutral";
  const calorieHeroBadgeText =
    calorieStatus === "empty" ? "No logs yet" :
    remainingCals === 0 ? "On target" :
    remainingCals < 0 ? `+${Math.abs(remainingCals).toLocaleString()} over` :
    `${remainingCals.toLocaleString()} left`;

  // Percentage-based macro compliance (muted neutral when 0g logged):
  // - Protein: green >= 90%, amber 80%-89%, red < 80%
  // - Carbs & Fats: green within +/-10%, amber 10%-20% off, red > 20% off
  const formatMacroDelta = (consumed: number, target: number) => {
    if (consumed <= 0 || target <= 0) return "—";
    const diff = Math.round(consumed - target);
    if (diff === 0) return "On target";
    return diff > 0 ? `+${diff}g` : `${diff}g`;
  };

  const getProteinStatusStyle = (consumed: number, target: number) => {
    if (consumed <= 0 || target <= 0) return { bar: COLOR.neutral.solid, text: TEXT.disabled };
    const ratio = consumed / target;
    if (ratio >= 0.9) return { bar: COLOR.success.solid, text: COLOR.success.text };
    if (ratio >= 0.8) return { bar: COLOR.warning.solid, text: COLOR.warning.text };
    return { bar: COLOR.danger.solid, text: COLOR.danger.text };
  };

  const getSymmetricMacroStatusStyle = (consumed: number, target: number) => {
    if (consumed <= 0 || target <= 0) return { bar: COLOR.neutral.solid, text: TEXT.disabled };
    const offRatio = Math.abs(consumed - target) / target;
    if (offRatio <= 0.1) return { bar: COLOR.success.solid, text: COLOR.success.text };
    if (offRatio <= 0.2) return { bar: COLOR.warning.solid, text: COLOR.warning.text };
    return { bar: COLOR.danger.solid, text: COLOR.danger.text };
  };

  const proteinStyle = getProteinStatusStyle(consumedPro, targetPro);
  const carbStyle = getSymmetricMacroStatusStyle(consumedCarbs, targetCarbs);
  const fatStyle = getSymmetricMacroStatusStyle(consumedFats, targetFats);

  const formatSleepTime = (mins: number) => {
    if (typeof mins !== 'number' || isNaN(mins)) return "0h 00m";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m < 10 ? '0' : ''}${m}m`;
  };

  const sleepGraphData = React.useMemo(() => {
    const trailingDays = getTrailingAdherenceDays(currentTime, SLEEP_CHART_DAYS);
    const aggregated = aggregateSleepLogsByDay(sleepLogs, trailingDays);
    const maxLoggedHours = aggregated.arr.reduce((max, d) => Math.max(max, d.minutes / 60), 0);
    const scale = computeSleepChartScale(maxLoggedHours);
    return { ...aggregated, scale };
  }, [sleepLogs, currentTime]);

  const adherence = React.useMemo(() => {
    if (!metrics) {
      return {
        loggedMeals: false,
        loggedSleep: false,
        hitProtein: false,
        hitCalories: false,
      };
    }
    const todaySleep = sleepLogs.filter(s => isLogOnAdherenceDay(s, currentTime));
    
    const loggedMeals = todayNutrients.entryCount > 0;
    const loggedSleep = todaySleep.length > 0;
    const hitProtein = isProteinOnTarget(consumedPro, targetPro);
    const hitCalories = calorieStatus === "on_target";
    
    return { loggedMeals, loggedSleep, hitProtein, hitCalories };
  }, [todayNutrients.entryCount, sleepLogs, currentTime, consumedPro, targetPro, calorieStatus, metrics]);

  const maxWeightWindowOffset = React.useMemo(() => {
    const validTimestamps = weightLogs
      .filter((w) => w && typeof w.weight === "number" && Number.isFinite(w.weight) && w.weight > 0 && Number.isFinite(w.timestamp))
      .map((w) => w.timestamp);
    if (validTimestamps.length === 0) return 0;

    const earliestMonday = getCalendarWeekBounds(Math.min(...validTimestamps)).mondayDate;
    const currentMonday = getCalendarWeekBounds(currentTime).mondayDate;
    const totalWeeks = Math.max(1, Math.round((currentMonday.getTime() - earliestMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)) + 1);
    return Math.max(0, totalWeeks - WEIGHT_CHART_WEEKS);
  }, [weightLogs, currentTime]);

  const effectiveWeightWindowOffset = Math.min(weightWindowOffset, maxWeightWindowOffset);

  const weightGraphData = React.useMemo(() => {
    const currentBounds = getCalendarWeekBounds(currentTime);
    const anchorTs =
      effectiveWeightWindowOffset === 0
        ? currentTime
        : new Date(
            currentBounds.mondayDate.getFullYear(),
            currentBounds.mondayDate.getMonth(),
            currentBounds.mondayDate.getDate() - effectiveWeightWindowOffset * 7,
            12, 0, 0, 0
          ).getTime();

    const trend = getWeeklyWeightTrend(weightLogs, anchorTs, WEIGHT_CHART_WEEKS);
    const arr = trend.buckets.map((b) => ({
      weekKey: b.weekKey,
      weight: b.weight,
      displayWeight: b.weight > 0 ? (isLbs ? b.weight * LBS_PER_KG : b.weight) : 0,
      dayOfWeek: formatShortWeekDate(b.startDate),
      weekLabel: formatShortWeekDate(b.startDate),
      displayLabel: b.displayLabel,
      fullLabel: b.fullLabel,
      dayRange: b.dayRange,
      isFuture: false,
      isCurrentWeek: b.weekKey === currentBounds.weekKey,
      entriesCount: b.entriesCount,
    }));

    const loggedDisplayWeights = arr.filter((b) => b.displayWeight > 0).map((b) => b.displayWeight);
    const goalDisplay =
      biomechanics?.targetWeight != null && Number.isFinite(biomechanics.targetWeight) && biomechanics.targetWeight > 0
        ? (isLbs ? biomechanics.targetWeight * LBS_PER_KG : biomechanics.targetWeight)
        : null;
    const scale = computeWeightChartScale(loggedDisplayWeights, goalDisplay, weightUnit);

    const entriesThisWeek =
      effectiveWeightWindowOffset === 0
        ? trend.entriesThisWeek
        : getWeeklyWeightTrend(weightLogs, currentTime, 1).entriesThisWeek;

    const firstStart = trend.buckets[0]?.startDate ?? "";
    const lastEndDate = trend.buckets[trend.buckets.length - 1]
      ? new Date(trend.buckets[trend.buckets.length - 1].endTimestampExclusive - 24 * 60 * 60 * 1000)
      : null;
    const lastEndStr = lastEndDate
      ? formatShortWeekDate(
          `${lastEndDate.getFullYear()}-${String(lastEndDate.getMonth() + 1).padStart(2, "0")}-${String(lastEndDate.getDate()).padStart(2, "0")}`
        )
      : "";
    const windowRangeLabel = firstStart && lastEndStr ? `${formatShortWeekDate(firstStart)} – ${lastEndStr}` : "";

    return {
      arr,
      scale,
      goalDisplay,
      hasData: trend.hasData,
      entriesThisCycle: entriesThisWeek,
      entriesThisWeek,
      windowRangeLabel,
    };
  }, [weightLogs, currentTime, effectiveWeightWindowOffset, isLbs, weightUnit, biomechanics?.targetWeight]);

  const weightPlanBadge = React.useMemo(() => {
    const strategy = biomechanics?.recommendedStrategy;
    const rawWeeks = biomechanics?.timelineWeeks;
    const hasFiniteTimeline =
      (strategy === "Cut" || strategy === "Lean Bulk") &&
      typeof rawWeeks === "number" &&
      Number.isFinite(rawWeeks) &&
      rawWeeks > 0;

    if (!hasFiniteTimeline) {
      return { label: `Last ${WEIGHT_CHART_WEEKS} Weeks`, interactive: false };
    }

    const totalWeeks = Math.max(1, Math.round(rawWeeks));
    const validTimestamps = weightLogs
      .filter((w) => w && typeof w.weight === "number" && Number.isFinite(w.weight) && w.weight > 0 && Number.isFinite(w.timestamp))
      .map((w) => w.timestamp);

    if (validTimestamps.length === 0) {
      return { label: `${totalWeeks}-wk plan`, interactive: true };
    }

    const earliestMonday = getCalendarWeekBounds(Math.min(...validTimestamps)).mondayDate;
    const currentMonday = getCalendarWeekBounds(currentTime).mondayDate;
    const elapsedWeeks = Math.max(0, Math.round((currentMonday.getTime() - earliestMonday.getTime()) / (7 * 24 * 60 * 60 * 1000))) + 1;
    const clampedWeek = Math.min(totalWeeks, Math.max(1, elapsedWeeks));

    return { label: `Week ${clampedWeek} of ${totalWeeks}`, interactive: true };
  }, [biomechanics?.recommendedStrategy, biomechanics?.timelineWeeks, weightLogs, currentTime]);


  const calorieGraphData = React.useMemo(() => {
    const trailingDays = getTrailingAdherenceDays(currentTime, 7);

    interface CalorieGraphDay {
      dateStr: string;
      calories: number;
      protein: number;
      carbs: number;
      fats: number;
      displayDate: string;
      isFuture: boolean;
    }
    const arr: CalorieGraphDay[] = trailingDays.map(d => ({
      dateStr: d.dateStr,
      calories: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      displayDate: d.dayLabel,
      isFuture: d.isFuture,
    }));
    let maxCals = targetCals;

    foodLogs.forEach(log => {
      const logDateStr = resolveAdherenceDay(log);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.calories += Number.isFinite(log.calories) ? Math.max(0, log.calories) : 0;
        match.protein += Number.isFinite(log.protein) ? Math.max(0, log.protein) : 0;
        match.carbs += Number.isFinite(log.carbs) ? Math.max(0, log.carbs) : 0;
        match.fats += Number.isFinite(log.fats) ? Math.max(0, log.fats) : 0;
      }
    });

    arr.forEach(d => {
      d.calories = Math.round(d.calories);
      if (d.calories > maxCals) maxCals = d.calories;
    });

    maxCals = Math.round(maxCals * 1.15); // pad the top

    return { arr, maxCals };
  }, [foodLogs, currentTime, targetCals]);

  const projectedWeightChange = React.useMemo(() => {
    return computeProjectedWeightChange(
      calorieGraphData.arr.map(d => d.calories),
      metrics?.tdee ?? 0,
      targetCals,
      weightUnit
    ).text;
  }, [calorieGraphData.arr, metrics?.tdee, targetCals, weightUnit]);

  // Reuses weightGraphData's current-week bucketing (which resolves stamped adherenceDay).
  const currentWeekWeighIns = weightGraphData.entriesThisWeek;

  // Plan vs Reality Evaluation (Contract Section 5)
  const recoveryData = React.useMemo(() => {
    return computeRecoveryData({
      foodLogs,
      sleepLogs,
      weightLogs,
      currentTime,
      targetCals,
      targetPro: biomechanics.macros.protein.grams,
      targetCarbs: biomechanics.macros.carbs.grams,
      targetFats: biomechanics.macros.fats.grams,
      strategy: biomechanics.recommendedStrategy,
      bodyweightFallback: answers.weight,
    });
  }, [foodLogs, sleepLogs, weightLogs, currentTime, targetCals, biomechanics, answers.weight]);

  const adaptiveTargetReview = React.useMemo(() => {
    return computeAdaptiveTargetReview(recoveryData, biomechanics.recommendedStrategy, targetCals);
  }, [recoveryData, biomechanics.recommendedStrategy, targetCals]);

  const progressDiagnosis = React.useMemo(() => {
    return computeProgressDiagnosis({
      recoveryData,
      adaptiveTargetReview,
      recommendedStrategy: biomechanics.recommendedStrategy,
      targetCalories: targetCals,
      targetProteinGrams: biomechanics.macros.protein.grams,
      classification: biomechanics.classification,
    });
  }, [recoveryData, adaptiveTargetReview, biomechanics, targetCals]);

  const planVsRealityPresentation = React.useMemo(() => {
    const { diagnosis } = progressDiagnosis;
    const plannedPaceDisplay = formatPlannedPace(biomechanics, weightUnit);

    const hasTrend = recoveryData.hasReliableWeightTrend;
    const actualWeeklyKg = recoveryData.weeklyWeightDelta;
    const actualPaceDisplay = hasTrend ? formatWeightRate(actualWeeklyKg, weightUnit, "wk") : "--";

    const isCut = biomechanics.recommendedStrategy === "Cut";
    const isLeanBulk = biomechanics.recommendedStrategy === "Lean Bulk";
    const hasCriticalEnergyWarning = recoveryData.warnings.some(
      (w) => w.severity === "critical" && w.category === "energy_intake"
    );
    const calGap = recoveryData.avgDailyCals - targetCals;
    const weighInDaysCount = new Set(
      recoveryData.recentWeight.map((w) => resolveAdherenceDay(w))
    ).size;

    switch (diagnosis) {
      case "Strong Alignment":
        return {
          badge: "On Track",
          badgeVariant: "success" as const,
          explanation: "Your weight trend and daily intake agree. Keep your current targets steady.",
          plannedPace: plannedPaceDisplay,
          actualPace: actualPaceDisplay,
          hasValidPace: hasTrend,
        };
      case "Trend Ahead of Plan": {
        const explanation = isCut
          ? "Weight is dropping faster than planned — early in a cut this is often water and glycogen. Hold current targets while the trend settles, and review Adaptive Target in Recovery before changing calories."
          : isLeanBulk
          ? "Weight is rising faster than planned, which can include extra water or fat. Hold current targets until the trend settles, and review Adaptive Target in Recovery before adjusting calories."
          : "Weight is shifting faster than planned. Hold current targets while the trend settles, and review Recovery if the pace persists.";
        return {
          badge: "Ahead of Plan",
          badgeVariant: "warning" as const,
          explanation,
          plannedPace: plannedPaceDisplay,
          actualPace: actualPaceDisplay,
          hasValidPace: hasTrend,
        };
      }
      case "Intake Off Target": {
        const isUnder = calGap < 0;
        let explanation: string;
        if (hasCriticalEnergyWarning && isUnder) {
          explanation = "Logged intake is critically below your calorie target. Raise daily intake closer to target to protect lean muscle and recovery.";
        } else if (isCut) {
          explanation = isUnder
            ? "Logged intake is running under your Cut target and the scale reflects that larger deficit. Bring calories back up toward target."
            : "Logged intake is running above your Cut target and accounts for the slower scale drop. Bring calories back down toward target.";
        } else if (isLeanBulk) {
          explanation = isUnder
            ? "Logged intake is below your Lean Bulk target, explaining the slower gain. Increase daily calories toward target to restore your surplus."
            : "Logged intake is above your Lean Bulk target, explaining the faster gain. Bring daily calories closer to target to keep gains lean.";
        } else {
          explanation = isUnder
            ? "Logged intake is below your maintenance target, explaining the downward drift. Bring calories back toward target."
            : "Logged intake is above your maintenance target, explaining the upward drift. Bring calories back toward target.";
        }
        return {
          badge: hasCriticalEnergyWarning ? "Critical Deficit" : "Intake Off Target",
          badgeVariant: (hasCriticalEnergyWarning ? "danger" : "warning") as "danger" | "warning",
          explanation,
          plannedPace: plannedPaceDisplay,
          actualPace: actualPaceDisplay,
          hasValidPace: hasTrend,
        };
      }
      case "Logging Mismatch": {
        const explanation = isCut
          ? "Logged intake predicts fat loss, but the scale isn't matching. Check for unlogged snacks, oils, drinks, or underestimated portions."
          : isLeanBulk
          ? "Logged intake predicts a surplus, but the scale is stalling. Check for overestimated portions or higher daily burn."
          : "Logged intake near target doesn't match the scale drift. Verify portion accuracy and check Recovery's Adaptive Target review.";
        return {
          badge: "Off Track",
          badgeVariant: "danger" as const,
          explanation,
          plannedPace: plannedPaceDisplay,
          actualPace: actualPaceDisplay,
          hasValidPace: hasTrend,
        };
      }
      case "Insufficient Data":
      default:
        return {
          badge: "Calibrating",
          badgeVariant: "neutral" as const,
          explanation: `${CALIBRATION_UNLOCK_COPY} (${recoveryData.calibrationProgressDays}/${recoveryData.calibrationRequiredDays} consecutive sleep + food days · ${Math.min(weighInDaysCount, 3)}/3 weigh-ins)`,
          plannedPace: plannedPaceDisplay,
          actualPace: "--",
          hasValidPace: false,
        };
    }
  }, [progressDiagnosis, weightUnit, biomechanics, recoveryData, targetCals]);

  const dashboardBody = (
    <div
      className={`${LAYOUT.screenGutter} space-y-6 relative z-10`}
      style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
    >

        {/* Header */}
        <div className="pt-2 pb-1 pr-12">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={`${TYPE.heading.title} sm:text-3xl`}
          >
            Weekly Progress
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className={`${TYPE.body.secondary} mt-1.5`}
          >
            Track weekly adherence, weight trends, and rate of progress.
          </motion.p>
        </div>

        {/* Plan vs Reality Card (Contract Section 5) */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 space-y-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className={CARD_HEADING}>
              Plan vs Reality
            </h2>
            <span className={`${badge(planVsRealityPresentation.badgeVariant)} shrink-0`}>
              {planVsRealityPresentation.badge}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <span className={`${TYPE.label} block`}>
                Planned Pace
              </span>
              <span className={`${NUMERIC.compact} block mt-1`}>
                {planVsRealityPresentation.plannedPace}
              </span>
            </div>
            <div className="min-w-0">
              <span className={`${TYPE.label} block`}>
                Actual Pace
              </span>
              <span className={`${NUMERIC.hero} block mt-1 ${
                planVsRealityPresentation.hasValidPace ? "" : "!text-[var(--text-disabled)]"
              }`}>
                {planVsRealityPresentation.actualPace}
              </span>
            </div>
          </div>

          <div className={`pt-3 border-t ${BORDER.hairline}`}>
            <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
              {planVsRealityPresentation.explanation}
            </p>
          </div>
        </motion.div>

        {/* Daily Performance + 7-Day Adherence: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-6">

        {/* Daily Performance Hero Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 sm:p-6 space-y-5 relative overflow-hidden`}
        >
          {/* Subtle top-edge accent bar */}
          <div
            className={`absolute inset-x-0 top-0 h-[2px] pointer-events-none z-20 transition-colors duration-500 ${
              calorieStatus === "over"
                ? "bg-[var(--color-danger-border)] shadow-[0_2px_10px_var(--color-danger-border)]"
                : calorieStatus === "on_target"
                ? "bg-[var(--color-success-border)] shadow-[0_2px_10px_var(--color-success-border)]"
                : "bg-[var(--border-strong)]"
            }`}
          />
          {/* Subtle downward gradient bleed from top edge */}
          <div
            className={`absolute inset-x-0 top-0 h-28 pointer-events-none z-10 opacity-35 transition-opacity duration-500 bg-gradient-to-b ${
              calorieStatus === "over"
                ? "from-[var(--color-danger-tint)] to-transparent"
                : calorieStatus === "on_target"
                ? "from-[var(--color-success-tint)] to-transparent"
                : "from-[var(--surface-hover)] to-transparent"
            }`}
          />

          <div className="relative z-10 space-y-4">
            <div className="flex justify-between items-center gap-2">
              <span className={CARD_HEADING}>
                Daily Performance
              </span>
              <span className={`${badge(calorieHeroBadgeVariant)} shrink-0 tabular-nums`}>
                {calorieHeroBadgeText}
              </span>
            </div>

            <div className="flex items-center gap-5">
              <div className="relative shrink-0 flex items-center justify-center" style={{ width: 176, height: 176 }}>
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[var(--ring-ambient)] to-transparent blur-xl pointer-events-none" />
                <svg width="176" height="176" viewBox="0 0 176 176" className="overflow-visible transform -rotate-90">
                  <circle cx="88" cy="88" r="84" fill="none" stroke="var(--ring-hairline)" strokeWidth="1" />
                  <circle cx="88" cy="88" r="76" fill="none" stroke="var(--ring-track)" strokeWidth="8" />
                  <motion.circle
                    cx="88" cy="88" r="76"
                    fill="none"
                    stroke={
                      calorieStatus === "over"
                        ? "url(#energyOverGradient)"
                        : calorieStatus === "on_target"
                        ? "url(#energyGradient)"
                        : "var(--text-primary)"
                    }
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={477}
                    initial={prefersReducedMotion ? false : { strokeDashoffset: 477 }}
                    animate={{ strokeDashoffset: 477 - (calPercent / 100) * 477 }}
                    transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.85, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                    style={{
                      filter:
                        calorieStatus === "over"
                          ? "drop-shadow(0px 0px 12px var(--ring-glow-danger))"
                          : calorieStatus === "on_target"
                          ? "drop-shadow(0px 0px 12px var(--ring-glow-success))"
                          : "none",
                    }}
                  />
                  <circle cx="88" cy="88" r="68" fill="none" stroke="var(--ring-hairline-strong)" strokeWidth="1" />
                  <defs>
                    <linearGradient id="energyGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" style={{ stopColor: "var(--ring-gradient-success-1)" }} />
                      <stop offset="50%" style={{ stopColor: "var(--ring-gradient-success-2)" }} />
                      <stop offset="100%" style={{ stopColor: "var(--ring-gradient-success-3)" }} />
                    </linearGradient>
                    <linearGradient id="energyOverGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" style={{ stopColor: "var(--ring-gradient-danger-1)" }} />
                      <stop offset="50%" style={{ stopColor: "var(--ring-gradient-danger-2)" }} />
                      <stop offset="100%" style={{ stopColor: "var(--ring-gradient-danger-3)" }} />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={`${NUMERIC.secondary} !font-bold`}>{roundedConsumedCals.toLocaleString()}</span>
                  <span className={`${FONT.body} text-xs ${TEXT.tertiary} tracking-wide mt-0.5 tabular-nums`}>/ {roundedTargetCals.toLocaleString()} KCAL</span>
                </div>
              </div>

              <div className="flex flex-col gap-3 flex-1 min-w-0">
                {[
                  { label: "Logged Meals", hit: adherence.loggedMeals },
                  { label: "Logged Sleep", hit: adherence.loggedSleep },
                  { label: "Hit Protein", hit: adherence.hitProtein },
                  { label: "Calorie Target", hit: adherence.hitCalories }
                ].map((habit, i) => (
                  <div key={i} className="flex items-center gap-2 min-w-0">
                    <div className={`w-5 h-5 ${RADIUS.full} flex items-center justify-center shrink-0 border ${habit.hit ? `${COLOR.success.tint} ${COLOR.success.border}` : `bg-transparent ${BORDER.strong}`}`}>
                      {habit.hit && <Check className={`w-2.5 h-2.5 ${COLOR.success.text}`} />}
                    </div>
                    <span className={`${FONT.body} text-xs uppercase tracking-wide leading-tight ${habit.hit ? TEXT.secondary : TEXT.disabled}`}>{habit.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`pt-3 border-t ${BORDER.hairline} flex items-center justify-between gap-2`}>
              <span className={`text-xs ${TEXT.tertiary}`}>
                {isOverCals ? "Above ±10% calorie target band" : calorieStatus === "on_target" ? "Within ±10% calorie target band" : "Goal band: 90–110% of target"}
              </span>
              <button
                type="button"
                onClick={() => navigate(`${basePath}nutrition/food-logger`)}
                className={`${button("secondary", "sm")} gap-1 uppercase tracking-[0.06em] whitespace-nowrap shrink-0`}
                aria-label="Log Meal"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Meal
              </button>
            </div>
          </div>
        </motion.div>

        {/* SECTION 1.5: 7-Day Calorie Adherence */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="flex flex-col gap-3"
          role="region"
          aria-label="7-Day Calorie Adherence, 7-day visualization"
        >
          <div className="flex justify-between items-end">
            <SectionHeading asTitle variant="neutral">
              7-Day Calorie Adherence
            </SectionHeading>
          </div>

          <div className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className={`h-7 mb-2 flex items-center justify-between border-b ${BORDER.hairline} pb-1.5 text-xs transition-opacity duration-200`}>
              {(() => {
                const selectedDay = calorieGraphData.arr.find(d => d.dateStr === selectedCalorieDate);
                if (selectedDay) {
                  if (selectedDay.calories > 0) {
                    const delta = Math.round(selectedDay.calories - targetCals);
                    const dayStatus = computeCalorieTargetStatus(selectedDay.calories, targetCals);
                    const dayBadgeVariant = dayStatus === "over" ? "danger" : dayStatus === "on_target" ? "success" : "neutral";
                    const dayDeltaText = delta === 0 ? "On target" : delta > 0 ? `+${delta.toLocaleString()} over` : `${Math.abs(delta).toLocaleString()} under`;
                    return (
                      <>
                        <div className={`flex items-center gap-1.5 text-xs ${TEXT.primary} font-medium`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-primary)] animate-pulse" />
                          <span>{selectedDay.displayDate} ({selectedDay.dateStr.slice(4, 10)})</span>
                        </div>
                        <div className={`flex items-center gap-2 text-xs font-semibold ${TEXT.primary} tabular-nums`}>
                          <span>{selectedDay.calories.toLocaleString()} kcal</span>
                          <span className={badge(dayBadgeVariant)}>
                            {dayDeltaText}
                          </span>
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <div className={`flex items-center gap-1.5 text-xs ${TEXT.tertiary}`}>
                        <span>{selectedDay.displayDate} ({selectedDay.dateStr.slice(4, 10)})</span>
                      </div>
                      <span className={`text-xs ${TEXT.disabled}`}>
                        No calories logged
                      </span>
                    </>
                  );
                }
                return (
                  <>
                    <span className={`text-xs ${TEXT.tertiary} tracking-wide tabular-nums`}>
                      Target: {roundedTargetCals.toLocaleString()} kcal / day
                    </span>
                    <span className={`text-[11px] ${TEXT.disabled} uppercase tracking-[0.06em]`}>
                      Tap bar
                    </span>
                  </>
                );
              })()}
            </div>

            {/* Screen Reader Accessible Table Fallback */}
            <div className="sr-only">
              <table>
                <caption>7-Day Calorie Adherence</caption>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Intake</th>
                    <th scope="col">Target</th>
                  </tr>
                </thead>
                <tbody>
                  {calorieGraphData.arr.map((day) => (
                    <tr key={day.dateStr}>
                      <td>{day.displayDate} ({day.dateStr})</td>
                      <td>{day.calories > 0 ? `${day.calories} kcal` : day.isFuture ? 'Future day' : 'No data logged'}</td>
                      <td>{targetCals} kcal</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              {/* Chart Coordinate Container */}
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Target Line (properly aligned relative to bars, label anchored on right) */}
                <div 
                  className="absolute left-0 right-0 z-0 pointer-events-none"
                  style={{ bottom: `${calorieGraphData.maxCals > 0 ? Math.min(100, (targetCals / calorieGraphData.maxCals) * 100) : 0}%` }} 
                >
                  <div className={`absolute -top-3.5 right-0 text-right font-sans tracking-widest text-[8px] tabular-nums ${TEXT.tertiary}`}>
                    TARGET {roundedTargetCals}
                  </div>
                  <div className={`absolute top-0 left-0 right-0 border-t border-dashed ${BORDER.strong}`} />
                </div>

                {calorieGraphData.arr.map((day, i) => {
                   const heightPct = Math.min(100, Math.max(2, (day.calories / (calorieGraphData.maxCals || 1)) * 100));
                   const dayStatus = computeCalorieTargetStatus(day.calories, targetCals);
                   const roundedDiff = Math.round(day.calories - targetCals);
                   const isSelected = selectedCalorieDate === day.dateStr;
                   const accessibleLabel = day.calories > 0
                     ? `${day.displayDate}, ${day.calories} kilocalories, ${roundedDiff === 0 ? "on target" : roundedDiff > 0 ? `${roundedDiff} over target` : `${Math.abs(roundedDiff)} under target`}`
                     : `${day.displayDate}, no data logged`;

                   return (
                     <div 
                       key={day.dateStr}
                       role="button"
                       tabIndex={0}
                       aria-label={accessibleLabel}
                       aria-pressed={isSelected}
                       onClick={() => setSelectedCalorieDate(prev => prev === day.dateStr ? null : day.dateStr)}
                       onKeyDown={(e) => {
                         if (e.key === 'Enter' || e.key === ' ') {
                           e.preventDefault();
                           setSelectedCalorieDate(prev => prev === day.dateStr ? null : day.dateStr);
                         }
                       }}
                       className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)] rounded-sm"
                     >
                        {day.calories > 0 ? (
                           <motion.div
                             initial={prefersReducedMotion ? false : { scaleY: 0 }}
                             animate={{ scaleY: 1 }}
                             transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                             style={{ transformOrigin: 'bottom', height: `${heightPct}%` }}
                             className={`w-full max-w-[12px] sm:max-w-[16px] lg:max-w-[20px] rounded-t-sm transition-all duration-300 relative flex justify-center ${
                               isSelected ? 'ring-2 ring-[var(--text-primary)] shadow-[0_0_15px_var(--glow-white)]' : 'group-hover:scale-105'
                             } ${
                               dayStatus === "over"
                                 ? `${COLOR.danger.solid} shadow-[0_0_15px_var(--color-danger-ring)]`
                                 : dayStatus === "on_target"
                                 ? `${COLOR.success.solid} shadow-[0_0_12px_var(--ring-glow-success)]`
                                 : `${COLOR.neutral.solid} shadow-[0_0_10px_var(--neutral-bar-glow)]`
                             }`}
                           >
                             <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter tabular-nums ${isSelected ? `font-bold ${TEXT.primary}` : ''}`}>
                               {day.calories}
                             </span>
                           </motion.div>
                        ) : day.isFuture ? (
                            <div className={`w-3 h-1 rounded-full border ${BORDER.hairline} ${SURFACE.subtle} opacity-60 transition-all ${isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''}`} />
                         ) : (
                            <div className={`w-3 h-1 rounded-full ${SURFACE.default} border ${BORDER.default} transition-all ${isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''}`} />
                         )}
                         <span className={`absolute top-full mt-2 text-[9px] font-sans uppercase transition-colors ${
                           isSelected ? `${TEXT.primary} font-bold` : day.calories > 0 ? `${TEXT.primary} font-medium` : day.isFuture ? TEXT.disabled : TEXT.tertiary
                         }`}>
                           {day.displayDate}
                         </span>
                     </div>
                   );
                })}
              </div>
            </div>

            <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex flex-col gap-1.5`}>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className={TYPE.label}>Intake-Based Theoretical Rate</span>
                <span className={`${FONT.body} tracking-wide tabular-nums ${projectedWeightChange.startsWith('Log 5+') ? `text-xs ${TEXT.tertiary}` : `text-xs ${TEXT.primary}`}`}>
                  {projectedWeightChange}
                </span>
              </div>
              <p className={TYPE.body.secondary}>
                Theoretical rate based strictly on logged calorie balance. Actual scale weight fluctuates independently due to fluid retention, sodium balance, glycogen storage, and digestive transit time.
              </p>
            </div>
          </div>
        </motion.div>

        </div>

        {/* Macro Compliance + Logs: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-6 items-start">

        {/* SECTION 2: Daily Macro Tracker */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="flex flex-col gap-3"
        >
          <div className="flex justify-between items-end">
            <SectionHeading asTitle variant="neutral">
              Macro Compliance
            </SectionHeading>
          </div>
          
          <div className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5 flex flex-col gap-4`}>
            {/* Protein */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans gap-2">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Protein</span>
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span className={proteinStyle.text}>{formatMacroDelta(consumedPro, targetPro)}</span>
                  <span>
                    <span className={`${TEXT.primary} text-sm font-semibold`}>{formatScore(consumedPro)}g</span> <span className={TEXT.tertiary}>/ {formatScore(targetPro)}g</span>
                  </span>
                </div>
              </div>
              <div className={`w-full h-2.5 ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                  initial={{ width: 0 }} 
                  animate={{ width: `${proPercent}%` }} 
                  transition={{ duration: 1, delay: 0.5 }}
                  className={`h-full ${RADIUS.full} ${proteinStyle.bar}`}
                />
              </div>
            </div>

            {/* Carbs */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans gap-2">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Carbs</span>
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span className={carbStyle.text}>{formatMacroDelta(consumedCarbs, targetCarbs)}</span>
                  <span>
                    <span className={`${TEXT.primary} text-sm font-semibold`}>{formatScore(consumedCarbs)}g</span> <span className={TEXT.tertiary}>/ {formatScore(targetCarbs)}g</span>
                  </span>
                </div>
              </div>
              <div className={`w-full h-2.5 ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${carbPercent}%` }} 
                   transition={{ duration: 1, delay: 0.6 }}
                  className={`h-full ${RADIUS.full} ${carbStyle.bar}`}
                />
              </div>
            </div>

            {/* Fats */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans gap-2">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Fats</span>
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span className={fatStyle.text}>{formatMacroDelta(consumedFats, targetFats)}</span>
                  <span>
                    <span className={`${TEXT.primary} text-sm font-semibold`}>{formatScore(consumedFats)}g</span> <span className={TEXT.tertiary}>/ {formatScore(targetFats)}g</span>
                  </span>
                </div>
              </div>
              <div className={`w-full h-2.5 ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${fatPercent}%` }} 
                   transition={{ duration: 1, delay: 0.7 }}
                  className={`h-full ${RADIUS.full} ${fatStyle.bar}`}
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* SECTION: Daily Sleep Log */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-col gap-3"
          role="region"
          aria-label="Daily Sleep Log, 7-day visualization"
        >
          <div className="flex justify-between items-center gap-2">
            <SectionHeading asTitle variant="neutral">
              Daily Sleep Log
            </SectionHeading>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setSleepFormError(null); setShowSleepModal(true); }}
              className={`${button("secondary", "sm")} gap-1 uppercase tracking-[0.06em] whitespace-nowrap shrink-0`}
              title="Add sleep record"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Log
            </button>
          </div>

          <div ref={sleepLogRef} className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className={`h-7 mb-2 flex items-center justify-between border-b ${BORDER.hairline} pb-1.5 text-xs transition-opacity duration-200`}>
              {(() => {
                const selectedDay = sleepGraphData.arr.find(d => d.dateStr === selectedSleepDate);
                if (selectedDay) {
                  if (selectedDay.minutes > 0) {
                    return (
                      <>
                        <div className={`flex items-center gap-1.5 text-xs ${TEXT.primary} font-medium`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-primary)] animate-pulse" />
                          <span>{selectedDay.dayOfWeek} ({selectedDay.dateStr.slice(4, 10)})</span>
                        </div>
                        <div className={`flex items-center gap-2 text-xs font-semibold ${TEXT.primary} tabular-nums`}>
                          <span>{formatSleepTime(selectedDay.minutes)}</span>
                          {selectedDay.quality && (
                            <span className={badge(
                              selectedDay.quality === 'Optimal' || selectedDay.quality === 'Good'
                                ? 'success'
                                : selectedDay.quality === 'Fair'
                                ? 'warning'
                                : 'danger'
                            )}>
                              {selectedDay.quality}
                            </span>
                          )}
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <div className={`flex items-center gap-1.5 text-xs ${TEXT.tertiary}`}>
                        <span>{selectedDay.dayOfWeek} ({selectedDay.dateStr.slice(4, 10)})</span>
                      </div>
                      <span className={`text-xs ${TEXT.disabled}`}>
                        No sleep logged
                      </span>
                    </>
                  );
                }
                return (
                  <>
                    <span className={`text-xs ${TEXT.tertiary} tracking-wide tabular-nums`}>
                      Optimal: 7–9h / night (≥ 7h target)
                    </span>
                    <span className={`text-[11px] ${TEXT.disabled} uppercase tracking-[0.06em]`}>
                      Tap bar
                    </span>
                  </>
                );
              })()}
            </div>

            {/* Screen Reader Accessible Table Fallback */}
            <div className="sr-only">
              <table>
                <caption>Daily Sleep Log, 7-day visualization</caption>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Sleep Duration</th>
                    <th scope="col">Target</th>
                  </tr>
                </thead>
                <tbody>
                  {sleepGraphData.arr.map((day) => (
                    <tr key={day.dateStr}>
                      <td>{day.dayOfWeek} ({day.dateStr})</td>
                      <td>{day.minutes > 0 ? formatSleepTime(day.minutes) : 'No data logged'}</td>
                      <td>7–9h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-2 pb-1">
              <div className="flex justify-end items-center gap-1.5 mb-3" aria-hidden="true">
                <span className="w-3 border-t border-dashed border-[var(--color-success-border)]" />
                <span className={`text-[10px] font-sans font-medium tabular-nums ${COLOR.success.text}`}>
                  7h min target
                </span>
              </div>

              <div className="flex items-stretch gap-2">
                {/* Y-axis tick rail — exact same height as the plot container */}
                <div className="relative w-7 h-[176px] shrink-0 select-none pointer-events-none" aria-hidden="true">
                  {sleepGraphData.scale.ticks.map((tick) => (
                    <span
                      key={tick.value}
                      style={{ bottom: `${tick.pct}%` }}
                      className={`absolute right-0 text-[10px] font-sans leading-none tabular-nums translate-y-1/2 ${TEXT.disabled}`}
                    >
                      {tick.label}
                    </span>
                  ))}
                </div>

                {/* Single shared fixed-height inner plot container */}
                <div className="relative flex-1 h-[176px]">
                  {/* Horizontal gridlines at exact Y-axis tick positions */}
                  {sleepGraphData.scale.ticks.map((tick) => (
                    <div
                      key={tick.value}
                      style={{ bottom: `${tick.pct}%` }}
                      className={`absolute inset-x-0 pointer-events-none z-0 border-t ${
                        tick.value === 0 ? BORDER.default : BORDER.hairline
                      }`}
                    />
                  ))}

                  {/* 7h minimum target dashed reference line at exact (7 / yMax) * 100% */}
                  <div
                    className="absolute inset-x-0 z-[5] pointer-events-none border-t border-dashed border-[var(--color-success-border)]"
                    style={{ bottom: `${sleepGraphData.scale.targetPct}%` }}
                  />

                  {/* 7 daily bar slots — bars anchored bottom-0 with zero flex compression */}
                  <div className="absolute inset-0 grid grid-cols-7 z-10">
                    {sleepGraphData.arr.map((day, i) => {
                      const hours = day.minutes / 60;
                      const heightPct = day.minutes > 0 ? computeValuePct(hours, sleepGraphData.scale.yMin, sleepGraphData.scale.yMax) : 0;
                      const isSelected = selectedSleepDate === day.dateStr;
                      const accessibleLabel = day.minutes > 0
                        ? `${day.dayOfWeek}, ${formatSleepTime(day.minutes)}${day.quality ? `, ${day.quality} quality` : ''}`
                        : day.isFuture
                        ? `${day.dayOfWeek}, future day`
                        : `${day.dayOfWeek}, no sleep logged`;
                      const compactSleep = day.minutes > 0 ? formatCompactSleepHours(day.minutes) : '';

                      return (
                        <div
                          key={day.dateStr}
                          role="button"
                          tabIndex={0}
                          aria-label={accessibleLabel}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedSleepDate(prev => prev === day.dateStr ? null : day.dateStr)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedSleepDate(prev => prev === day.dateStr ? null : day.dateStr);
                            }
                          }}
                          className="relative h-full group cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)] rounded-sm"
                        >
                          {day.minutes > 0 ? (
                            <>
                              <span
                                style={{ bottom: `calc(${heightPct}% + 4px)` }}
                                className={`absolute left-1/2 -translate-x-1/2 text-[10px] font-sans leading-none whitespace-nowrap tabular-nums pointer-events-none ${
                                  isSelected ? `font-bold ${TEXT.primary}` : TEXT.secondary
                                }`}
                              >
                                {compactSleep}
                              </span>
                              <motion.div
                                initial={prefersReducedMotion ? false : { scaleY: 0 }}
                                animate={{ scaleY: 1 }}
                                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                                style={{ transformOrigin: 'bottom', height: `${heightPct}%` }}
                                className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[26px] rounded-t-md transition-all duration-200 ${
                                  isSelected
                                    ? 'ring-2 ring-[var(--text-primary)] shadow-[0_0_12px_var(--glow-white)]'
                                    : 'group-hover:brightness-110'
                                } ${COLOR.neutral.solid}`}
                              />
                            </>
                          ) : (
                            <div
                              className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-[2px] rounded-full transition-colors ${
                                day.isFuture ? "bg-[var(--border-default)]" : "bg-[var(--border-strong)]"
                              } ${isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''}`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* X-axis 3-letter weekday labels aligned directly under the 7 columns */}
              <div className="flex items-start gap-2 mt-2">
                <div className="w-7 shrink-0" aria-hidden="true" />
                <div className="flex-1 grid grid-cols-7">
                  {sleepGraphData.arr.map((day, idx) => {
                    const isSelected = selectedSleepDate === day.dateStr;
                    const isToday = idx === sleepGraphData.arr.length - 1;
                    return (
                      <div key={day.dateStr} className="flex flex-col items-center">
                        <span
                          className={`text-[10px] font-sans whitespace-nowrap leading-none transition-colors ${
                            isSelected || isToday
                              ? `${TEXT.primary} font-semibold`
                              : day.minutes > 0
                              ? `${TEXT.secondary} font-medium`
                              : day.isFuture
                              ? TEXT.disabled
                              : TEXT.tertiary
                          }`}
                        >
                          {day.dayOfWeek}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {sleepLogs.length > 0 && (
              <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex justify-center`}>
                <button
                  onClick={() => {
                    if (showSleepList) {
                      setSleepHistoryLimit(HISTORY_PAGE_SIZE);
                      setConfirmDeleteSleepId(null);
                    }
                    setShowSleepList(!showSleepList);
                  }}
                  className={`flex items-center justify-center gap-1.5 w-full p-3 ${RADIUS.md} ${SURFACE.hover} border ${BORDER.default} hover:border-[var(--border-strong)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] text-xs font-semibold ${TEXT.primary} transition-colors duration-150`}
                >
                  <span>{showSleepList ? "Hide Sleep History" : "Show Sleep History"}</span>
                  <ChevronDown className={`w-4 h-4 ${COLOR.success.text} transition-transform duration-200 ${showSleepList ? 'rotate-180' : ''}`} />
                </button>
              </div>
            )}

            <AnimatePresence>
              {showSleepList && sleepLogs.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="overflow-hidden flex flex-col gap-2 mt-4"
                >
                  {visibleSleepHistory.map((log) => (
                    <div key={log.id} className={`p-4 ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-2`}>
                      <div className="flex justify-between items-center gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Moon className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
                          <span className={`text-sm ${TEXT.primary} font-medium truncate tabular-nums`}>
                            {new Date(log.timestamp).toLocaleDateString()} · {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-xs ${TEXT.tertiary} ${FONT.body} tabular-nums`}>{formatSleepTime(log.totalMinutes)}</span>
                          {confirmDeleteSleepId === log.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSleepId(null)}
                                className={`text-[11px] px-2 py-1 ${RADIUS.sm} border ${BORDER.default} ${TEXT.secondary} hover:text-[var(--text-primary)]`}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSleepLog(log.id);
                                  setConfirmDeleteSleepId(null);
                                }}
                                className={`text-[11px] px-2 py-1 ${RADIUS.sm} ${COLOR.danger.tint} border ${COLOR.danger.border} ${COLOR.danger.text} font-semibold`}
                              >
                                Delete
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label="Delete sleep log"
                              onClick={() => setConfirmDeleteSleepId(log.id)}
                              className={`${TEXT.disabled} hover:text-[var(--color-danger-text)] transition-colors p-2 -m-2`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className={TYPE.label}>Quality: {log.quality}</span>
                      </div>
                    </div>
                  ))}

                  {sleepLogs.length > visibleSleepHistory.length && (
                    <div className="flex flex-col items-center gap-1.5 pt-1 pb-1">
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide tabular-nums`}>
                        Showing {visibleSleepHistory.length} of {sleepLogs.length} records
                      </span>
                      <button
                        onClick={() => setSleepHistoryLimit((n) => n + HISTORY_PAGE_SIZE)}
                        className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} font-semibold transition-colors py-1.5 px-4 ${RADIUS.md} ${SURFACE.hover} border ${BORDER.default} hover:border-[var(--border-strong)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`}
                      >
                        Show {Math.min(HISTORY_PAGE_SIZE, sleepLogs.length - visibleSleepHistory.length)} Older
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {sleepLogs.length === 0 && (
              <p className={`mt-2 pt-3 border-t ${BORDER.hairline} text-center ${TYPE.body.secondary}`}>
                No sleep logged yet — tap Add Log to start your 7-day baseline.
              </p>
            )}
          </div>
        </motion.div>

        </div>

        {/* SECTION: Daily Weight Log */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="flex flex-col gap-3"
          role="region"
          aria-label={`Weekly Weight Trend, ${WEIGHT_CHART_WEEKS}-week window`}
        >
          <div className="flex justify-between items-center gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <SectionHeading asTitle variant="neutral">
                Weekly Weight Trend
              </SectionHeading>
              {weightPlanBadge.interactive ? (
                <button
                  type="button"
                  onClick={() => navigate(`${basePath}dashboard`)}
                  aria-label={`${weightPlanBadge.label}. Tap to adjust timeline on Dashboard`}
                  className={`${badge("neutral")} cursor-pointer hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap tabular-nums`}
                >
                  {weightPlanBadge.label}
                </button>
              ) : (
                <span className={`${badge("neutral")} whitespace-nowrap tabular-nums`}>
                  {weightPlanBadge.label}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setWeightValue(toDisplayWeight(getLatestLoggedWeightKg()));
                setWeightFormError(null);
                setShowWeightModal(true);
              }}
              className={`${button("secondary", "sm")} gap-1 uppercase tracking-[0.06em] whitespace-nowrap shrink-0`}
              title="Add weight record"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Log
            </button>
          </div>
          {currentWeekWeighIns > 0 && currentWeekWeighIns < 3 && (
            <p className={`text-xs ${TEXT.tertiary} -mt-1.5 tabular-nums`}>
              {currentWeekWeighIns} {currentWeekWeighIns === 1 ? "day" : "days"} logged this week · log 3+ for trend (same-day entries are averaged)
            </p>
          )}

          <div ref={weightLogRef} className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className={`h-7 mb-2 flex items-center justify-between gap-2 border-b ${BORDER.hairline} pb-1.5 text-xs transition-opacity duration-200`}>
              {(() => {
                const selectedBucket = weightGraphData.arr.find(b => b.weekKey === selectedWeekKey);
                if (selectedBucket) {
                  if (selectedBucket.weight > 0) {
                    return (
                      <>
                        <div className={`flex items-center gap-1.5 text-xs ${TEXT.primary} font-medium min-w-0`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-primary)] animate-pulse shrink-0" />
                          <span className="whitespace-nowrap shrink-0">{selectedBucket.displayLabel}</span>
                          <span className={`text-[11px] ${TEXT.tertiary} font-normal truncate`}>({selectedBucket.dayRange})</span>
                        </div>
                        <div className={`flex items-center gap-2 text-xs font-semibold ${TEXT.primary} tabular-nums shrink-0`}>
                          <span>{formatWeightPref(selectedBucket.weight)}</span>
                          <span className={badge("neutral")}>
                            {selectedBucket.entriesCount} {selectedBucket.entriesCount === 1 ? 'day' : 'days'}
                          </span>
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <div className={`flex items-center gap-1.5 text-xs ${TEXT.tertiary} min-w-0`}>
                        <span className="whitespace-nowrap shrink-0">{selectedBucket.displayLabel}</span>
                        <span className={`text-[11px] ${TEXT.disabled} font-normal truncate`}>({selectedBucket.dayRange})</span>
                      </div>
                      <span className={`text-xs ${TEXT.disabled} shrink-0 whitespace-nowrap`}>No weight logged</span>
                    </>
                  );
                }
                return (
                  <>
                    <span className={`text-xs ${TEXT.tertiary} tracking-wide tabular-nums truncate min-w-0 flex-1 pr-2`}>
                      {WEIGHT_CHART_WEEKS}-Week Trend · {weightUnitLabel}
                      {maxWeightWindowOffset > 0 && weightGraphData.windowRangeLabel ? ` · ${weightGraphData.windowRangeLabel}` : ""}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {maxWeightWindowOffset > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWeekKey(null);
                              setWeightWindowOffset((prev) => Math.min(maxWeightWindowOffset, prev + WEIGHT_CHART_WEEKS));
                            }}
                            disabled={effectiveWeightWindowOffset >= maxWeightWindowOffset}
                            aria-label="Previous 6 weeks"
                            className={`w-6 h-6 ${RADIUS.sm} border ${BORDER.default} flex items-center justify-center ${TEXT.secondary} hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-30 disabled:pointer-events-none transition-colors`}
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWeekKey(null);
                              setWeightWindowOffset((prev) => Math.max(0, prev - WEIGHT_CHART_WEEKS));
                            }}
                            disabled={effectiveWeightWindowOffset <= 0}
                            aria-label="Next 6 weeks"
                            className={`w-6 h-6 ${RADIUS.sm} border ${BORDER.default} flex items-center justify-center ${TEXT.secondary} hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-30 disabled:pointer-events-none transition-colors`}
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {maxWeightWindowOffset === 0 && (
                        <span className={`text-[11px] ${TEXT.disabled} uppercase tracking-[0.06em]`}>
                          Tap bar
                        </span>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Screen Reader Accessible Table Fallback */}
            <div className="sr-only">
              <table>
                <caption>Weekly Weight Trend, {WEIGHT_CHART_WEEKS}-week window</caption>
                <thead>
                  <tr>
                    <th scope="col">Week</th>
                    <th scope="col">Average Weight</th>
                    <th scope="col">Entries</th>
                  </tr>
                </thead>
                <tbody>
                  {weightGraphData.arr.map((bucket) => (
                    <tr key={bucket.weekKey}>
                      <td>{bucket.displayLabel} ({bucket.dayRange})</td>
                      <td>{bucket.weight > 0 ? formatWeightPref(bucket.weight) : 'No weight logged'}</td>
                      <td>{bucket.entriesCount} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-2 pb-1">
              {biomechanics.targetWeight != null && weightGraphData.scale.goalStatus !== "none" && (
                <div className="flex justify-end items-center gap-1.5 mb-3">
                  {weightGraphData.scale.goalStatus === "in_range" ? (
                    <>
                      <span className={`w-3 border-t border-dashed ${BORDER.strong}`} aria-hidden="true" />
                      <span className={`text-[10px] font-sans font-medium tabular-nums ${TEXT.tertiary}`}>
                        Goal {formatWeightPref(biomechanics.targetWeight)}
                      </span>
                    </>
                  ) : weightGraphData.scale.goalStatus === "above" ? (
                    <span className={`text-[10px] font-sans font-medium tabular-nums ${TEXT.tertiary} px-2 py-0.5 ${RADIUS.full} border ${BORDER.default} ${SURFACE.subtle}`}>
                      ↑ Goal {formatWeightPref(biomechanics.targetWeight)}
                    </span>
                  ) : null}
                </div>
              )}
              {(biomechanics.targetWeight == null ||
                weightGraphData.scale.goalStatus === "none" ||
                weightGraphData.scale.goalStatus === "below") && (
                <div className="h-3" aria-hidden="true" />
              )}

              <div className="flex items-stretch gap-2">
                {/* Y-axis tick rail — 4 evenly spaced nice ticks */}
                {weightGraphData.scale.hasData && (
                  <div className="relative w-9 h-[176px] shrink-0 select-none pointer-events-none" aria-hidden="true">
                    {weightGraphData.scale.ticks.map((tick) => (
                      <span
                        key={tick.value}
                        style={{ bottom: `${tick.pct}%` }}
                        className={`absolute right-0 text-[10px] font-sans leading-none tabular-nums translate-y-1/2 ${TEXT.disabled}`}
                      >
                        {tick.label}
                      </span>
                    ))}
                  </div>
                )}

                {/* Single shared fixed-height inner plot container */}
                <div className="relative flex-1 h-[176px]">
                  {/* Subtle horizontal gridlines at every Y-axis tick */}
                  {weightGraphData.scale.hasData ? (
                    weightGraphData.scale.ticks.map((tick) => (
                      <div
                        key={tick.value}
                        style={{ bottom: `${tick.pct}%` }}
                        className={`absolute inset-x-0 pointer-events-none z-0 border-t ${
                          tick.pct === 0 ? BORDER.default : BORDER.hairline
                        }`}
                      />
                    ))
                  ) : (
                    <div className={`absolute inset-x-0 bottom-0 pointer-events-none z-0 border-t ${BORDER.default}`} />
                  )}

                  {/* Dashed goal line when within the chart domain */}
                  {weightGraphData.scale.goalStatus === "in_range" &&
                    weightGraphData.scale.goalPct !== null && (
                      <div
                        className={`absolute inset-x-0 z-[5] pointer-events-none border-t border-dashed ${BORDER.strong}`}
                        style={{ bottom: `${weightGraphData.scale.goalPct}%` }}
                      />
                    )}

                  {/* 6 weekly bar slots — bars anchored bottom-0 with strict domain height */}
                  <div className="absolute inset-0 grid grid-cols-6 z-10">
                    {weightGraphData.arr.map((bucket, i) => {
                      const heightPct =
                        bucket.displayWeight > 0 && weightGraphData.scale.hasData
                          ? computeValuePct(bucket.displayWeight, weightGraphData.scale.yMin, weightGraphData.scale.yMax)
                          : 0;
                      const isSelected = selectedWeekKey === bucket.weekKey;
                      const accessibleLabel = bucket.weight > 0
                        ? `${bucket.displayLabel} (${bucket.dayRange}), average ${formatWeightPref(bucket.weight)}, ${bucket.entriesCount} ${bucket.entriesCount === 1 ? 'day' : 'days'}`
                        : `${bucket.displayLabel} (${bucket.dayRange}), no weight logged`;
                      const compactWeight = bucket.displayWeight > 0 ? bucket.displayWeight.toFixed(1) : '';

                      return (
                        <div
                          key={bucket.weekKey}
                          role="button"
                          tabIndex={0}
                          aria-label={accessibleLabel}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedWeekKey(prev => prev === bucket.weekKey ? null : bucket.weekKey)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedWeekKey(prev => prev === bucket.weekKey ? null : bucket.weekKey);
                            }
                          }}
                          className="relative h-full group cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)] rounded-sm"
                        >
                          {bucket.weight > 0 ? (
                            <>
                              <span
                                style={{ bottom: `calc(${heightPct}% + 4px)` }}
                                className={`absolute left-1/2 -translate-x-1/2 text-[10px] font-sans leading-none whitespace-nowrap tabular-nums pointer-events-none ${
                                  isSelected ? `font-bold ${TEXT.primary}` : TEXT.secondary
                                }`}
                              >
                                {compactWeight}
                              </span>
                              <motion.div
                                initial={prefersReducedMotion ? false : { scaleY: 0 }}
                                animate={{ scaleY: 1 }}
                                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                                style={{ transformOrigin: 'bottom', height: `${heightPct}%` }}
                                className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[28px] rounded-t-md transition-all duration-200 ${
                                  isSelected
                                    ? 'ring-2 ring-[var(--text-primary)] shadow-[0_0_12px_var(--glow-white)]'
                                    : bucket.isCurrentWeek
                                    ? 'ring-1 ring-[var(--border-strong)] group-hover:brightness-110'
                                    : 'group-hover:brightness-110'
                                } ${COLOR.neutral.solid}`}
                              />
                            </>
                          ) : (
                            <div
                              className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-[2px] rounded-full bg-[var(--border-strong)] ${
                                isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''
                              }`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* X-axis uniform short date labels (MMM d) aligned directly under the 6 bars */}
              <div className="flex items-start gap-2 mt-2">
                {weightGraphData.scale.hasData && <div className="w-9 shrink-0" aria-hidden="true" />}
                <div className="flex-1 grid grid-cols-6">
                  {weightGraphData.arr.map((bucket) => {
                    const isSelected = selectedWeekKey === bucket.weekKey;
                    return (
                      <div key={bucket.weekKey} className="flex flex-col items-center gap-1">
                        <span
                          className={`text-[10px] font-sans whitespace-nowrap tabular-nums leading-none transition-colors ${
                            isSelected || bucket.isCurrentWeek
                              ? `${TEXT.primary} font-semibold`
                              : bucket.weight > 0
                              ? `${TEXT.secondary} font-medium`
                              : TEXT.disabled
                          }`}
                        >
                          {bucket.weekLabel}
                        </span>
                        {bucket.isCurrentWeek && (
                          <span className="w-1 h-1 rounded-full bg-[var(--text-primary)]" aria-hidden="true" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {weightGraphData.scale.goalStatus === "below" && biomechanics.targetWeight != null && (
                <div className="flex justify-end mt-2">
                  <span className={`text-[10px] font-sans font-medium tabular-nums ${TEXT.tertiary} px-2 py-0.5 ${RADIUS.full} border ${BORDER.default} ${SURFACE.subtle}`}>
                    ↓ Goal {formatWeightPref(biomechanics.targetWeight)}
                  </span>
                </div>
              )}
            </div>

            {weightLogs.length > 0 && (
              <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex justify-center`}>
                <button
                  onClick={() => {
                    if (showWeightList) {
                      setWeightHistoryLimit(HISTORY_PAGE_SIZE);
                      setConfirmDeleteWeightId(null);
                    }
                    setShowWeightList(!showWeightList);
                  }}
                  className={`flex items-center justify-center gap-1.5 w-full p-3 ${RADIUS.md} ${SURFACE.hover} border ${BORDER.default} hover:border-[var(--border-strong)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] text-xs font-semibold ${TEXT.primary} transition-colors duration-150`}
                >
                  <span>{showWeightList ? "Hide Weight History" : "Show Weight History"}</span>
                  <ChevronDown className={`w-4 h-4 ${COLOR.success.text} transition-transform duration-200 ${showWeightList ? 'rotate-180' : ''}`} />
                </button>
              </div>
            )}

            <AnimatePresence>
              {showWeightList && weightLogs.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="overflow-hidden flex flex-col gap-2 mt-4"
                >
                  {visibleWeightHistory.map((log) => (
                    <div key={log.id} className={`p-4 ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-2`}>
                      <div className="flex justify-between items-center gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Scale className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
                          <span className={`text-sm ${TEXT.primary} font-medium truncate tabular-nums`}>
                            {new Date(log.timestamp).toLocaleDateString()} · {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-xs ${TEXT.tertiary} ${FONT.body} tabular-nums`}>{formatWeightPref(log.weight)}</span>
                          {confirmDeleteWeightId === log.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteWeightId(null)}
                                className={`text-[11px] px-2 py-1 ${RADIUS.sm} border ${BORDER.default} ${TEXT.secondary} hover:text-[var(--text-primary)]`}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteWeightLog(log.id);
                                  setConfirmDeleteWeightId(null);
                                }}
                                className={`text-[11px] px-2 py-1 ${RADIUS.sm} ${COLOR.danger.tint} border ${COLOR.danger.border} ${COLOR.danger.text} font-semibold`}
                              >
                                Delete
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label="Delete weight log"
                              onClick={() => setConfirmDeleteWeightId(log.id)}
                              className={`${TEXT.disabled} hover:text-[var(--color-danger-text)] transition-colors p-2 -m-2`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {weightLogs.length > visibleWeightHistory.length && (
                    <div className="flex flex-col items-center gap-1.5 pt-1 pb-1">
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide tabular-nums`}>
                        Showing {visibleWeightHistory.length} of {weightLogs.length} records
                      </span>
                      <button
                        onClick={() => setWeightHistoryLimit((n) => n + HISTORY_PAGE_SIZE)}
                        className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} font-semibold transition-colors py-1.5 px-4 ${RADIUS.md} ${SURFACE.hover} border ${BORDER.default} hover:border-[var(--border-strong)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`}
                      >
                        Show {Math.min(HISTORY_PAGE_SIZE, weightLogs.length - visibleWeightHistory.length)} Older
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {weightLogs.length === 0 && (
              <p className={`mt-2 pt-3 border-t ${BORDER.hairline} text-center ${TYPE.body.secondary}`}>
                No weigh-ins yet — log 3+ weigh-ins across 4+ days to unlock your weekly pace.
              </p>
            )}
          </div>
        </motion.div>

      </div>
  );

  if (!metrics) return <div className={`flex flex-col h-full ${BACKGROUND.canvas}`} />;

  return (
    <div onScroll={onScroll} className={`@container flex flex-col w-full h-full ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative overflow-y-auto`}>
      <AmbientPageGlow variant="progress" />
      <div className="relative z-10">
        {dashboardBody}
      </div>

      <AnimatePresence>
        {showSleepModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => { if (!isSavingSleepRef.current) setShowSleepModal(false); }}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 group`}
            >
              <div className={`flex justify-between items-center relative z-10 pb-4 border-b ${BORDER.hairline}`}>
                <SectionHeading asTitle variant="neutral">
                  Log Sleep
                </SectionHeading>
                <button type="button" disabled={savingSleep} onClick={() => { if (!isSavingSleepRef.current) setShowSleepModal(false); }} className={`${TEXT.disabled} hover:text-[var(--text-primary)] transition-colors p-3 disabled:opacity-40`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className={CARD_HEADING}>Duration</label>
                <div className="flex gap-4">
                  <div className="flex-1 space-y-1">
                    <span className={TYPE.label}>Hours</span>
                    <NumericInput
                      min="0" max="16"
                      value={sleepHours}
                      onChange={(val) => {
                        setSleepHours(val);
                        if (val === 16 && typeof sleepMinutes === "number" && sleepMinutes > 0) {
                          setSleepMinutes(0);
                        }
                        setSleepFormError(null);
                      }}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-normal tabular-nums outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className={TYPE.label}>Minutes</span>
                    <NumericInput
                      min="0" max={sleepHours === 16 ? "0" : "59"}
                      value={sleepMinutes}
                      onChange={(val) => { setSleepMinutes(val); setSleepFormError(null); }}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-normal tabular-nums outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                </div>

                <label className={`${TYPE.label} mt-2`}>Quality</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Poor', 'Fair', 'Good', 'Optimal'].map(q => (
                    <button 
                      key={q}
                      onClick={() => setSleepQuality(q as any)}
                      className={`py-2 text-xs ${FONT.body} ${RADIUS.md} border transition-all ${sleepQuality === q ? `${COLOR.intelligence.tint} ${COLOR.intelligence.text} ${COLOR.intelligence.border}` : `bg-transparent ${TEXT.tertiary} ${BORDER.default} hover:border-[var(--border-strong)]`}`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {sleepFormError && (
                <div
                  role="alert"
                  className={`relative z-10 p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} ${FONT.body}`}
                >
                  {sleepFormError}
                </div>
              )}

              <button
                onClick={handleSaveSleep}
                disabled={savingSleep}
                className={`w-full ${button("primary", "lg")} uppercase tracking-widest mt-2 relative z-10`}
              >
                {savingSleep ? "Saving…" : "Save Record"}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Weight Modal */}
      <AnimatePresence>
        {showWeightModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => setShowWeightModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 group`}
            >
              <div className={`flex justify-between items-center relative z-10 pb-4 border-b ${BORDER.hairline}`}>
                <SectionHeading asTitle variant="neutral">
                  Log Bodyweight
                </SectionHeading>
                <button type="button" onClick={() => setShowWeightModal(false)} className={`${TEXT.disabled} hover:text-[var(--text-primary)] transition-colors p-3`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSaveWeight();
                }}
                className="flex flex-col gap-6 relative z-10"
              >
                <div className="flex flex-col gap-4">
                  {/* Label + bounds follow answers.weightUnit; handleSaveWeight converts
                      back to kg before writing, so storage stays canonical. */}
                  <label className={CARD_HEADING}>
                    Weight ({weightUnitLabel})
                  </label>
                  <div className="flex gap-4">
                    <NumericInput
                      min={isLbs ? Math.ceil(MIN_WEIGHT_KG * LBS_PER_KG) : MIN_WEIGHT_KG}
                      max={isLbs ? Math.floor(MAX_WEIGHT_KG * LBS_PER_KG) : MAX_WEIGHT_KG}
                      allowDecimals={true}
                      value={weightValue}
                      onChange={(val) => { setWeightValue(val); setWeightFormError(null); }}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-normal tabular-nums outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                  {isLbs && typeof weightValue === "number" && isFinite(weightValue) && (
                    <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide tabular-nums`}>
                      Stored as {toCanonicalKg(weightValue).toFixed(1)} kg
                    </span>
                  )}
                </div>

                {weightFormError && (
                  <div
                    role="alert"
                    className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} ${FONT.body}`}
                  >
                    {weightFormError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingWeight}
                  className={`w-full ${button("primary", "lg")} uppercase tracking-widest mt-2`}
                >
                  {savingWeight ? "Saving…" : "Save Record"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
