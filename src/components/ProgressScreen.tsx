import React, { useState, useEffect, useRef as useReactRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Plus, Check, X, ChevronDown, Moon, Scale, Trash2 } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, ActiveProtocol } from "../types";

import { resolveAdherenceDay, isLogOnAdherenceDay } from "../utils/timeTracker";
import { getCurrentCalendarWeekDays, getWeeklyWeightTrend } from "../utils/calendarWeek";
import { formatScore, formatWeight } from "../utils/formatters";
import { NumericInput } from "./NumericInput";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS, INPUT_RADIUS } from "../styles/radii";
import { FONT, TYPE } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { badge } from "../styles/badges";
import { computeRecoveryData, computeAdaptiveTargetReview } from "../utils/recoveryEngine";
import { computeProgressDiagnosis } from "../utils/progressDiagnosisEngine";
import { AmbientPageGlow } from "./AmbientPageGlow";
const SUBMIT_LOCK_MS = 800;

/**
 * Bodyweight is stored canonically in KILOGRAMS everywhere (OnboardingAnswers.weight
 * is documented "in kg" and OnboardingFlow converts lbs input to kg before saving).
 * `answers.weightUnit` is a DISPLAY preference only — it must never change what is
 * written to a WeightLog, or the weight graph and projected-trend estimate silently
 * shift by 2.2x.
 */
const LBS_PER_KG = 2.20462;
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
 * Clean structural section header typography (DS v2).
 */
const SECTION_BADGE_CLASS = `${FONT.display} text-base font-bold ${TEXT.primary} tracking-tight`;

interface ProgressScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onAddSleepLog: (log: SleepLog) => void;
  onAddWeightLog: (log: WeightLog) => void;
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
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showSleepList, setShowSleepList] = useState(false);
  const [showWeightList, setShowWeightList] = useState(false);

  const sleepLogRef = React.useRef<HTMLDivElement>(null);
  const weightLogRef = React.useRef<HTMLDivElement>(null);
  

  const [sleepHours, setSleepHours] = useState<number | "">(8);
  const [sleepMinutes, setSleepMinutes] = useState<number | "">(0);
  const [sleepQuality, setSleepQuality] = useState<'Poor' | 'Fair' | 'Good' | 'Optimal'>('Good');

  // ── Bodyweight unit preference (display only — storage stays canonical kg) ──
  const isLbs = answers.weightUnit === "lbs";
  const weightUnitLabel = isLbs ? "lbs" : "kg";
  const toDisplayWeight = (kg: number) => (isLbs ? Math.round(kg * LBS_PER_KG * 10) / 10 : kg);
  const toCanonicalKg = (displayValue: number) =>
    isLbs ? Math.round((displayValue / LBS_PER_KG) * 10) / 10 : displayValue;
  /**
   * Local replacement for formatters.formatWeight, which unconditionally appends
   * " kg". Left untouched there because ResultsDashboard's two callers genuinely
   * display kg; only this screen needs the user's preferred unit.
   */
  const formatWeightPref = (kg: number) =>
    isLbs ? `${(kg * LBS_PER_KG).toFixed(1)} lbs` : formatWeight(kg);

  const [weightValue, setWeightValue] = useState<number | "">(
    () => toDisplayWeight(Math.round(answers.weight) || 75)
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

  // 5-minute tick — only exists to catch the 4:30 AM adherence-day rollover
  // while the screen is left open.
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 300000);
    return () => clearInterval(interval);
  }, []);

  // Escape key exit path
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showSleepModal) setShowSleepModal(false);
        else if (showWeightModal) setShowWeightModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showSleepModal, showWeightModal]);

  const handleSaveSleep = () => {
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

    onAddSleepLog({
      id: Date.now().toString(),
      totalMinutes: total,
      quality: sleepQuality,
      timestamp: Date.now()
    });
    setSleepHours(8);
    setSleepMinutes(0);
    setSleepQuality('Good');
    setShowSleepModal(false);
    releaseSubmitLock(isSavingSleepRef, setSavingSleep);
  };

  const handleSaveWeight = () => {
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

    onAddWeightLog({
      id: Date.now().toString(),
      weight: weightKg,
      timestamp: Date.now()
    });
    setShowWeightModal(false);
    releaseSubmitLock(isSavingWeightRef, setSavingWeight);
  };

  // ── Derived lists ───────────────────────────────────────────────────────────
  // Declared above the `!metrics` early return so their hooks always run, and
  // memoized so they don't re-run on every render (this component re-renders on
  // every keystroke in an open modal, and todayLogs was a full-array filter).

  /** Food logs belonging to the current adherence day (4:30 AM reset). */
  const todayLogs = React.useMemo(
    () => foodLogs.filter(log => isLogOnAdherenceDay(log, currentTime)),
    [foodLogs, currentTime]
  );

  /** Newest-first history windows — see HISTORY_PAGE_SIZE. */
  const visibleSleepHistory = React.useMemo(
    () => sleepLogs.slice().reverse().slice(0, sleepHistoryLimit),
    [sleepLogs, sleepHistoryLimit]
  );
  const visibleWeightHistory = React.useMemo(
    () => weightLogs.slice().reverse().slice(0, weightHistoryLimit),
    [weightLogs, weightHistoryLimit]
  );

  const metrics = biomechanics;

  const targetCals = metrics?.targetCalories ?? 0;
  const targetPro = metrics?.macros?.protein?.grams ?? 0;
  const targetCarbs = metrics?.macros?.carbs?.grams ?? 0;
  const targetFats = metrics?.macros?.fats?.grams ?? 0;

  const consumedCals = todayLogs.reduce((acc, log) => acc + log.calories, 0);
  const consumedPro = todayLogs.reduce((acc, log) => acc + log.protein, 0);
  const consumedCarbs = todayLogs.reduce((acc, log) => acc + log.carbs, 0);
  const consumedFats = todayLogs.reduce((acc, log) => acc + log.fats, 0);

  const remainingCals = targetCals - consumedCals;
  const calPercent = targetCals > 0 ? Math.min(100, Math.round((consumedCals / targetCals) * 100)) : 0;

  const proPercent = targetPro > 0 ? Math.min(100, Math.round((consumedPro / targetPro) * 100)) : 0;
  const carbPercent = targetCarbs > 0 ? Math.min(100, Math.round((consumedCarbs / targetCarbs) * 100)) : 0;
  const fatPercent = targetFats > 0 ? Math.min(100, Math.round((consumedFats / targetFats) * 100)) : 0;

  const isOverCals = remainingCals < 0;

  // Macro compliance color logic. diff = consumed - target: negative = under,
  // 0 = at, positive = over. Protein excess is never penalized (always green);
  // carbs have no "under target" red tier (only white/yellow); fat and protein
  // both redden past a 30g deficit, and fat additionally reddens past a 20g excess.
  const proDiff = consumedPro - targetPro;
  const proteinBarColor =
    proDiff < -30 ? COLOR.danger.solid :
    proDiff < -20 ? COLOR.warning.solid :
    proDiff < 0   ? COLOR.neutral.solid :
    COLOR.success.solid;

  const carbDiff = consumedCarbs - targetCarbs;
  const carbBarColor =
    carbDiff < -20 ? COLOR.warning.solid :
    carbDiff < 0   ? COLOR.neutral.solid :
    carbDiff === 0 ? COLOR.success.solid :
    carbDiff <= 20 ? COLOR.warning.solid :
    COLOR.danger.solid;

  const fatDiff = consumedFats - targetFats;
  const fatBarColor =
    fatDiff < -30 ? COLOR.danger.solid :
    fatDiff < -20 ? COLOR.warning.solid :
    fatDiff < 0   ? COLOR.neutral.solid :
    fatDiff === 0 ? COLOR.success.solid :
    fatDiff <= 20 ? COLOR.warning.solid :
    COLOR.danger.solid;

  const formatSleepTime = (mins: number) => {
    if (typeof mins !== 'number' || isNaN(mins)) return "0h 00m";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m < 10 ? '0' : ''}${m}m`;
  };

  const sleepGraphData = React.useMemo(() => {
    const weekDays = getCurrentCalendarWeekDays(currentTime);

    interface SleepGraphDay {
      dateStr: string;
      minutes: number;
      quality?: 'Poor' | 'Fair' | 'Good' | 'Optimal';
      dayOfWeek: string;
      isFuture: boolean;
    }
    const arr: SleepGraphDay[] = weekDays.map(d => ({
      dateStr: d.dateStr,
      minutes: 0,
      dayOfWeek: d.dayLabel,
      isFuture: d.isFuture,
    }));
    let maxMins = 0;
    let hasData = false;
    
    sleepLogs.forEach(log => {
      const logDateStr = resolveAdherenceDay(log);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.minutes += log.totalMinutes;
        if (log.quality) {
          match.quality = log.quality;
        }
      }
    });

    arr.forEach(d => {
       if (d.minutes > 0) {
          if (d.minutes > maxMins) maxMins = d.minutes;
          hasData = true;
       }
    });

    const chartMaxMins = Math.max(540, maxMins > 0 ? Math.ceil(maxMins / 60) * 60 + 60 : 480);

    return { arr, maxMins: chartMaxMins, hasData };
  }, [sleepLogs, currentTime]);

  const adherence = React.useMemo(() => {
    if (!metrics) {
      return {
        loggedMeals: false,
        loggedSleep: false,
        hitProtein: false,
        hitCalories: false,
        score: 0,
      };
    }
    const todaySleep = sleepLogs.filter(s => isLogOnAdherenceDay(s, currentTime));
    
    const loggedMeals = todayLogs.length > 0;
    const loggedSleep = todaySleep.length > 0;
    const hitProtein = consumedPro >= targetPro * 0.85; // 85% is reasonable
    const hitCalories = consumedCals > 0 && consumedCals <= targetCals * 1.1; // Cap at 10% over
    
    let score = 0;
    if (loggedMeals) score += 25;
    if (loggedSleep) score += 25;
    if (hitProtein) score += 25;
    if (hitCalories) score += 25;
    
    return { loggedMeals, loggedSleep, hitProtein, hitCalories, score };
  }, [todayLogs, sleepLogs, consumedCals, consumedPro, targetCals, targetPro, metrics]);

  const weightGraphData = React.useMemo(() => {
    const trend = getWeeklyWeightTrend(weightLogs, currentTime, 7);
    const arr = trend.buckets.map(b => ({
      weekKey: b.weekKey,
      weight: b.weight,
      dayOfWeek: b.weekLabel,
      weekLabel: b.weekLabel,
      fullLabel: b.fullLabel,
      dayRange: b.dayRange,
      isFuture: false,
      isCurrentWeek: b.isCurrentWeek,
      entriesCount: b.entriesCount,
    }));

    return {
      arr,
      minW: trend.minW,
      maxW: trend.maxW,
      hasData: trend.hasData,
      entriesThisCycle: trend.entriesThisWeek,
      entriesThisWeek: trend.entriesThisWeek,
    };
  }, [weightLogs, currentTime]);


  const calorieGraphData = React.useMemo(() => {
    const weekDays = getCurrentCalendarWeekDays(currentTime);

    interface CalorieGraphDay {
      dateStr: string;
      calories: number;
      protein: number;
      carbs: number;
      fats: number;
      displayDate: string;
      isFuture: boolean;
    }
    const arr: CalorieGraphDay[] = weekDays.map(d => ({
      dateStr: d.dateStr,
      calories: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      displayDate: d.dayLabel,
      isFuture: d.isFuture,
    }));
    let maxCals = targetCals;
    let totalSurplus = 0;
    
    foodLogs.forEach(log => {
      const logDateStr = resolveAdherenceDay(log);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.calories += log.calories;
        match.protein += log.protein;
        match.carbs += log.carbs;
        match.fats += log.fats;
      }
    });

    let activeDays = 0;
    arr.forEach(d => {
      if (d.calories > maxCals) maxCals = d.calories;
      if (d.calories > 0) {
        totalSurplus += (d.calories - targetCals);
        activeDays++;
      }
    });

    maxCals = Math.round(maxCals * 1.15); // pad the top

    return { arr, maxCals, avgSurplusDeficit: activeDays > 0 ? totalSurplus / activeDays : 0, activeDays };
  }, [foodLogs, currentTime, targetCals]);

  const projectedWeightChange = React.useMemo(() => {
    if (calorieGraphData.activeDays < 3) return "Insufficient data";
    
    const kgPerWeek = (calorieGraphData.avgSurplusDeficit * 7) / 7700;
    const absChange = formatScore(Math.abs(kgPerWeek));
    
    let text: string;
    if (Math.abs(kgPerWeek) < 0.05) {
      text = "Intake matching maintenance";
    } else if (kgPerWeek < 0) {
      text = `Theoretical: -${absChange} kg/week (Intake Deficit)`;
    } else {
      text = `Theoretical: +${absChange} kg/week (Intake Surplus)`;
    }

    if (calorieGraphData.activeDays < 7) {
      return `Preliminary theoretical estimate: ${text.replace(/^Theoretical:\s*/, "")}`;
    }
    return text;
  }, [calorieGraphData.avgSurplusDeficit, calorieGraphData.activeDays]);

  // Reuses weightGraphData's current-week bucketing (which already resolves
  // each log's stamped adherence day) instead of re-deriving the calendar
  // week boundary a second, subtly different way.
  const hasLoggedWeightThisWeek = weightGraphData.entriesThisWeek > 0;

  const hasLoggedSleepToday = React.useMemo(() => {
    return sleepLogs.some(s => isLogOnAdherenceDay(s, currentTime));
  }, [sleepLogs, currentTime]);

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
    const rateUnit = isLbs ? "lbs/wk" : "kg/wk";
    const toDisplayRate = (kgPerWeek: number) => {
      const val = isLbs ? kgPerWeek * LBS_PER_KG : kgPerWeek;
      return `${val >= 0 ? "+" : ""}${val.toFixed(2)} ${rateUnit}`;
    };

    const plannedWeeklyKg = biomechanics.weeklyRateKg ?? 0;
    const plannedPaceDisplay = toDisplayRate(plannedWeeklyKg);

    const hasTrend = recoveryData.hasReliableWeightTrend;
    const actualWeeklyKg = recoveryData.weeklyWeightDelta;
    const actualPaceDisplay = hasTrend ? toDisplayRate(actualWeeklyKg) : "--";

    switch (diagnosis) {
      case "Strong Alignment":
        return {
          badge: "On Track",
          badgeVariant: "success" as const,
          headline: "Progress Matches Your Plan",
          explanation: "Your weight trend and daily intake agree. Keep your current targets steady.",
          plannedPace: plannedPaceDisplay,
          actualPace: actualPaceDisplay,
          hasValidPace: hasTrend,
        };
      case "Trend Ahead of Plan": {
        const isBulk = biomechanics.recommendedStrategy === "Lean Bulk" || biomechanics.recommendedStrategy === "Bulk";
        const isGaining = isBulk || actualWeeklyKg > 0;
        return {
          badge: "Ahead of Plan",
          badgeVariant: "warning" as const,
          headline: isGaining ? "Gaining Faster Than Planned" : "Losing Faster Than Planned",
          explanation: isGaining
            ? "Weight is rising faster than planned. Consider trimming your daily surplus to keep gains lean."
            : "Weight is dropping faster than planned. Make sure you hit your calorie target to protect muscle.",
          plannedPace: plannedPaceDisplay,
          actualPace: actualPaceDisplay,
          hasValidPace: hasTrend,
        };
      }
      case "Intake Off Target":
        return {
          badge: "A Little Slow",
          badgeVariant: "warning" as const,
          headline: "Progress Slower Than Planned",
          explanation: "Weight is moving slower than target. Tighten up weekend food logging to stay on pace.",
          plannedPace: plannedPaceDisplay,
          actualPace: actualPaceDisplay,
          hasValidPace: hasTrend,
        };
      case "Logging Mismatch":
        return {
          badge: "Off Track",
          badgeVariant: "danger" as const,
          headline: "Intake and Scale Disagree",
          explanation: "Your logged calories don't match the scale trend. Check for unlogged snacks or drinks.",
          plannedPace: plannedPaceDisplay,
          actualPace: actualPaceDisplay,
          hasValidPace: hasTrend,
        };
      case "Insufficient Data":
      default:
        return {
          badge: "Calibrating",
          badgeVariant: "neutral" as const,
          headline: "Learning Your Rate",
          explanation: "Log at least 7 days of food and weigh-ins so Vaelor can compare your plan to reality.",
          plannedPace: plannedPaceDisplay,
          actualPace: "--",
          hasValidPace: false,
        };
    }
  }, [progressDiagnosis, isLbs, biomechanics.weeklyRateKg, biomechanics.recommendedStrategy, recoveryData]);

  const dashboardBody = React.useMemo(() => (
    <div className="relative z-10 flex flex-col space-y-8 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full pt-4">

        {/* Header */}
        <div className="space-y-1">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={`${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary} mb-2`}
          >
            Weekly Progress
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className={`${FONT.body} text-sm ${TEXT.secondary}`}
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
            <h2 className={`text-base font-bold font-display ${TEXT.primary} tracking-tight`}>
              Plan vs Reality
            </h2>
            <span className={badge(planVsRealityPresentation.badgeVariant)}>
              {planVsRealityPresentation.badge}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className={`text-xs font-medium ${TEXT.tertiary} block`}>
                Planned Pace
              </span>
              <span className={`text-xl font-bold font-display ${TEXT.primary} block mt-0.5`}>
                {planVsRealityPresentation.plannedPace}
              </span>
            </div>
            <div>
              <span className={`text-xs font-medium ${TEXT.tertiary} block`}>
                Actual Pace
              </span>
              <span className={`text-3xl font-black font-display block mt-0.5 ${
                planVsRealityPresentation.hasValidPace ? TEXT.primary : TEXT.disabled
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

        {/* Daily Performance */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className={SECTION_BADGE_CLASS}>
              Daily Performance
            </span>
          </div>

          {/* No card chrome â€” big ring + small execution points sit directly on the page */}
          <div className="flex items-center gap-5">
            <div className="relative shrink-0 flex items-center justify-center" style={{ width: 176, height: 176 }}>
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[var(--ring-ambient)] to-transparent blur-xl pointer-events-none" />
              <svg width="176" height="176" viewBox="0 0 176 176" className="overflow-visible transform -rotate-90">
                <circle cx="88" cy="88" r="84" fill="none" stroke="var(--ring-hairline)" strokeWidth="1" />
                <circle cx="88" cy="88" r="76" fill="none" stroke="var(--ring-track)" strokeWidth="8" />
                <motion.circle
                  cx="88" cy="88" r="76"
                  fill="none"
                  stroke={isOverCals ? "url(#energyOverGradient)" : "url(#energyGradient)"}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={477}
                  initial={prefersReducedMotion ? false : { strokeDashoffset: 477 }}
                  animate={{ strokeDashoffset: 477 - (calPercent / 100) * 477 }}
                  transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.85, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                  style={{ filter: isOverCals ? "drop-shadow(0px 0px 12px var(--ring-glow-danger))" : "drop-shadow(0px 0px 12px var(--ring-glow-success))" }}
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
                <span className={`${FONT.display} text-3xl font-bold tracking-tight ${TEXT.primary}`}>{consumedCals}</span>
                <span className={`${FONT.body} text-xs ${TEXT.disabled} tracking-wide mt-0.5`}>/ {targetCals} KCAL</span>
                <span className={`${FONT.body} text-[9px] font-semibold uppercase tracking-wide mt-1.5 ${isOverCals ? COLOR.danger.text : COLOR.success.text}`}>
                  {isOverCals ? `+${Math.abs(remainingCals)} over` : `${remainingCals} left`}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3 flex-1 min-w-0">
              {[
                { label: "Logged Meals", hit: adherence.loggedMeals },
                { label: "Logged Sleep", hit: adherence.loggedSleep },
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
        </motion.div>

        {/* SECTION 1.5: 7-Day Calorie Adherence */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="flex flex-col gap-4"
          role="region"
          aria-label="7-Day Calorie Adherence, 7-day visualization"
        >
          <div className="flex justify-between items-end">
            <span className={SECTION_BADGE_CLASS}>
              7-Day Calorie Adherence
            </span>
          </div>

          <div className={`${CARD_RADIUS} border ${BORDER.hairline} ${BACKGROUND.surface} p-6 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className={`h-7 mb-2 flex items-center justify-between border-b ${BORDER.hairline} pb-1.5 text-xs transition-opacity duration-200`}>
              {(() => {
                const selectedDay = calorieGraphData.arr.find(d => d.dateStr === selectedCalorieDate);
                if (selectedDay) {
                  if (selectedDay.calories > 0) {
                    const delta = selectedDay.calories - targetCals;
                    return (
                      <>
                        <div className={`flex items-center gap-1.5 text-xs ${TEXT.primary} font-medium`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-primary)] animate-pulse" />
                          <span>{selectedDay.displayDate} ({selectedDay.dateStr.slice(5)})</span>
                        </div>
                        <div className={`flex items-center gap-2 text-xs font-semibold ${TEXT.primary} tabular-nums`}>
                          <span>{selectedDay.calories.toLocaleString()} kcal</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-normal ${
                            delta > 100 
                              ? `${COLOR.danger.tint} ${COLOR.danger.text} border ${COLOR.danger.border}` 
                              : delta < -100 
                              ? `${SURFACE.default} ${TEXT.tertiary} border ${BORDER.default}` 
                              : `${COLOR.success.tint} ${COLOR.success.text} border ${COLOR.success.border}`
                          }`}>
                            {delta > 0 ? `+${delta.toLocaleString()} over` : `${Math.abs(delta).toLocaleString()} under`}
                          </span>
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <div className={`flex items-center gap-1.5 text-xs ${TEXT.tertiary}`}>
                        <span>{selectedDay.displayDate} ({selectedDay.dateStr.slice(5)})</span>
                      </div>
                      <span className={`text-[11px] ${TEXT.disabled}`}>
                        {selectedDay.isFuture ? "Future day · Awaiting data" : "No calories logged"}
                      </span>
                    </>
                  );
                }
                return (
                  <>
                    <span className={`text-[11px] ${TEXT.tertiary} tracking-wide`}>
                      Target: {targetCals.toLocaleString()} kcal / day
                    </span>
                    <span className={`text-[10px] ${TEXT.disabled} uppercase tracking-wider hidden sm:inline`}>
                      Tap bar to inspect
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
                  style={{ bottom: `${Math.min(100, (targetCals / calorieGraphData.maxCals) * 100)}%` }} 
                >
                  <div className={`absolute -top-3.5 right-0 text-right font-sans tracking-widest text-[8px] ${TEXT.tertiary}`}>
                    TARGET {targetCals}
                  </div>
                  <div className={`absolute top-0 left-0 right-0 border-t border-dashed ${BORDER.strong}`} />
                </div>

                {calorieGraphData.arr.map((day, i) => {
                   const heightPct = Math.min(100, Math.max(2, (day.calories / calorieGraphData.maxCals) * 100));
                   const isOver = day.calories > targetCals + 100;
                   const isSelected = selectedCalorieDate === day.dateStr;
                   const accessibleLabel = day.calories > 0
                     ? `${day.displayDate}, ${day.calories} kilocalories, ${day.calories > targetCals ? `${day.calories - targetCals} over target` : `${targetCals - day.calories} under target`}`
                     : day.isFuture
                     ? `${day.displayDate}, future day`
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
                       className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 rounded-sm"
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
                               isOver 
                                 ? `${COLOR.danger.solid} shadow-[0_0_15px_var(--color-danger-ring)]` 
                                 : `${COLOR.neutral.solid} shadow-[0_0_10px_var(--neutral-bar-glow)]`
                             }`}
                           >
                             <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter ${isSelected ? `font-bold ${TEXT.primary}` : ''}`}>
                               {day.calories}
                             </span>
                           </motion.div>
                        ) : day.isFuture ? (
                            <div className={`w-3 h-1 rounded-full border ${BORDER.hairline} ${SURFACE.subtle} opacity-60 transition-all ${isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''}`} />
                         ) : (
                            <div className={`w-3 h-1 rounded-full ${SURFACE.default} border ${BORDER.default} transition-all ${isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''}`} />
                         )}
                         <span className={`absolute top-full mt-2 text-[9px] font-sans uppercase transition-colors ${
                           isSelected ? `${TEXT.primary} font-bold` : day.calories > 0 ? `${TEXT.primary} font-medium` : day.isFuture ? `${TEXT.disabled} opacity-40` : TEXT.tertiary
                         }`}>
                           {day.displayDate}
                         </span>
                     </div>
                   );
                })}
              </div>
            </div>

            <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex flex-col gap-1.5`}>
              <div className="flex items-center justify-between">
                <span className={TYPE.label}>Intake-Based Theoretical Rate</span>
                <span className={`${FONT.body} tracking-wide ${projectedWeightChange === 'Insufficient data' ? `text-xs uppercase tracking-[0.08em] ${TEXT.tertiary}` : `text-xs ${TEXT.primary}`}`}>
                  {projectedWeightChange}
                </span>
              </div>
              <p className={`text-[11px] ${TEXT.tertiary} leading-relaxed`}>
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
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className={SECTION_BADGE_CLASS}>
              Macro Compliance
            </span>
          </div>
          
          <div className="flex flex-col gap-4">
            {/* Protein */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Protein</span>
                <span className="text-xs">
                  <span className={`${TEXT.primary} text-sm font-semibold`}>{formatScore(consumedPro)}g</span> <span className={TEXT.tertiary}>/ {formatScore(targetPro)}g</span>
                </span>
              </div>
              <div className={`w-full h-2 bg-[var(--surface-default)] ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                  initial={{ width: 0 }} 
                  animate={{ width: `${proPercent}%` }} 
                  transition={{ duration: 1, delay: 0.5 }}
                  className={`h-full ${RADIUS.full} ${proteinBarColor}`}
                />
              </div>
            </div>

            {/* Carbs */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Carbs</span>
                <span className="text-xs">
                  <span className={`${TEXT.primary} text-sm font-semibold`}>{formatScore(consumedCarbs)}g</span> <span className={TEXT.tertiary}>/ {formatScore(targetCarbs)}g</span>
                </span>
              </div>
              <div className={`w-full h-2 bg-[var(--surface-default)] ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${carbPercent}%` }} 
                   transition={{ duration: 1, delay: 0.6 }}
                  className={`h-full ${RADIUS.full} ${carbBarColor}`}
                />
              </div>
            </div>

            {/* Fats */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Fats</span>
                <span className="text-xs">
                  <span className={`${TEXT.primary} text-sm font-semibold`}>{formatScore(consumedFats)}g</span> <span className={TEXT.tertiary}>/ {formatScore(targetFats)}g</span>
                </span>
              </div>
              <div className={`w-full h-2 bg-[var(--surface-default)] ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${fatPercent}%` }} 
                   transition={{ duration: 1, delay: 0.7 }}
                  className={`h-full ${RADIUS.full} ${fatBarColor}`}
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
          className="flex flex-col gap-4"
          role="region"
          aria-label="Daily Sleep Log, 7-day visualization"
        >
          <div className="flex justify-between items-end">
            <span className={SECTION_BADGE_CLASS}>
              Daily Sleep Log
            </span>
            {hasLoggedSleepToday ? (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setSleepFormError(null); setShowSleepModal(true); }}
                className={`inline-flex items-center whitespace-nowrap ${RADIUS.full} border ${BORDER.hairline} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-2.5 py-1 font-sans font-medium uppercase text-xs tracking-[0.06em] ${TEXT.tertiary} transition-all active:scale-95`}
                title="Edit or add sleep record"
              >
                Sleep Logged
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setSleepFormError(null); setShowSleepModal(true); }}
                className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} flex items-center gap-1 bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-3 py-1.5 ${RADIUS.full} transition-all border ${BORDER.hairline} active:scale-95`}
              >
                <Plus className="w-3 h-3" />
                Add Record
              </button>
            )}
          </div>

          <div ref={sleepLogRef} className={`${CARD_RADIUS} border ${BORDER.hairline} ${BACKGROUND.surface} p-6 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className={`h-7 mb-2 flex items-center justify-between border-b ${BORDER.hairline} pb-1.5 text-xs transition-opacity duration-200`}>
              {(() => {
                const selectedDay = sleepGraphData.arr.find(d => d.dateStr === selectedSleepDate);
                if (selectedDay) {
                  if (selectedDay.minutes > 0) {
                    return (
                      <>
                        <div className={`flex items-center gap-1.5 text-xs ${TEXT.primary} font-medium`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                          <span>{selectedDay.dayOfWeek} ({selectedDay.dateStr.slice(5)})</span>
                        </div>
                        <div className={`flex items-center gap-2 text-xs font-semibold ${TEXT.primary} tabular-nums`}>
                          <span>{formatSleepTime(selectedDay.minutes)}</span>
                          {selectedDay.quality && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-normal ${COLOR.intelligence.tint} ${COLOR.intelligence.text} border ${COLOR.intelligence.border}`}>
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
                        <span>{selectedDay.dayOfWeek} ({selectedDay.dateStr.slice(5)})</span>
                      </div>
                      <span className={`text-[11px] ${TEXT.disabled}`}>
                        {selectedDay.isFuture ? "Future day · Awaiting data" : "No sleep logged"}
                      </span>
                    </>
                  );
                }
                return (
                  <>
                    <span className={`text-[11px] ${TEXT.tertiary} tracking-wide`}>
                      Target: 8.0h / night (480 mins)
                    </span>
                    <span className={`text-[10px] ${TEXT.disabled} uppercase tracking-wider hidden sm:inline`}>
                      Tap bar to inspect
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
                      <td>{day.minutes > 0 ? formatSleepTime(day.minutes) : day.isFuture ? 'Future day' : 'No data logged'}</td>
                      <td>8h 00m</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Target Line at 8.0h (480 mins, label anchored on right) */}
                <div
                  className="absolute left-0 right-0 z-0 pointer-events-none"
                  style={{ bottom: `${(480 / Math.max(480, sleepGraphData.maxMins)) * 100}%` }}
                >
                  <div className={`absolute -top-3.5 right-0 text-right font-sans tracking-widest text-[8px] ${TEXT.tertiary}`}>
                    TARGET 8h
                  </div>
                  <div className={`absolute top-0 left-0 right-0 border-t border-dashed ${BORDER.strong}`} />
                </div>

                {sleepGraphData.arr.map((day, i) => {
                  const maxM = Math.max(480, sleepGraphData.maxMins);
                  const heightPct = day.minutes > 0 ? Math.min(100, Math.max(4, (day.minutes / maxM) * 100)) : 0;
                  const isSelected = selectedSleepDate === day.dateStr;
                  const accessibleLabel = day.minutes > 0
                    ? `${day.dayOfWeek}, ${formatSleepTime(day.minutes)}${day.quality ? `, ${day.quality} quality` : ''}`
                    : day.isFuture
                    ? `${day.dayOfWeek}, future day`
                    : `${day.dayOfWeek}, no sleep logged`;

                  const compactSleep = day.minutes > 0
                    ? `${Math.floor(day.minutes / 60)}${day.minutes % 60 > 0 ? `h${day.minutes % 60}` : 'h'}`
                    : '';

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
                      className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 rounded-sm"
                    >
                      {day.minutes > 0 ? (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                          style={{ transformOrigin: 'bottom', height: `${heightPct}%` }}
                          className={`w-full max-w-[12px] sm:max-w-[16px] lg:max-w-[20px] rounded-t-sm transition-all duration-300 relative flex justify-center ${
                            isSelected ? 'ring-2 ring-violet-400 shadow-[0_0_15px_rgba(168,85,247,0.4)]' : 'group-hover:scale-105'
                          } ${COLOR.neutral.solid} shadow-[0_0_10px_var(--neutral-bar-glow)]`}
                        >
                          <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter ${isSelected ? `font-bold ${TEXT.primary}` : ''}`}>
                            {compactSleep}
                          </span>
                        </motion.div>
                      ) : day.isFuture ? (
                        <div className={`w-3 h-1 rounded-full border ${BORDER.hairline} ${SURFACE.subtle} opacity-60 transition-all ${isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''}`} />
                      ) : (
                        <div className={`w-3 h-1 rounded-full ${SURFACE.default} border ${BORDER.default} transition-all ${isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''}`} />
                      )}
                      <span className={`absolute top-full mt-2 text-[9px] font-sans uppercase transition-colors ${
                        isSelected ? `${TEXT.primary} font-bold` : day.minutes > 0 ? `${TEXT.primary} font-medium` : day.isFuture ? `${TEXT.disabled} opacity-40` : TEXT.disabled
                      }`}>
                        {day.dayOfWeek}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {sleepLogs.length > 0 && (
              <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex justify-center`}>
                <button
                  onClick={() => {
                    if (showSleepList) setSleepHistoryLimit(HISTORY_PAGE_SIZE);
                    setShowSleepList(!showSleepList);
                  }}
                  className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.disabled} hover:text-[var(--text-secondary)] transition-colors py-1 px-3 ${RADIUS.full} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] border ${BORDER.hairline}`}
                >
                  <span>{showSleepList ? "Hide Sleep History" : "Show Sleep History"}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showSleepList ? 'rotate-180' : ''}`} />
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
                    <div key={log.id} className={`p-4 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col gap-2 relative overflow-hidden group`}>
                      <div className="absolute inset-0 bg-gradient-to-r from-[var(--card-sheen-accent)] to-transparent pointer-events-none" />
                      <div className="flex justify-between items-center relative z-10">
                        <div className="flex items-center gap-2">
                          <Moon className={`w-4 h-4 ${COLOR.intelligence.text}`} />
                          <span className={`text-sm ${TEXT.secondary} font-light`}>{new Date(log.timestamp).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>{formatSleepTime(log.totalMinutes)}</span>
                          <button onClick={() => onDeleteSleepLog(log.id)} className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors p-2 -m-2`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-between items-center relative z-10">
                        <span className={TYPE.label}>Quality: {log.quality}</span>
                      </div>
                    </div>
                  ))}

                  {sleepLogs.length > visibleSleepHistory.length && (
                    <div className="flex flex-col items-center gap-1.5 pt-1 pb-1">
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide`}>
                        Showing {visibleSleepHistory.length} of {sleepLogs.length} records
                      </span>
                      <button
                        onClick={() => setSleepHistoryLimit((n) => n + HISTORY_PAGE_SIZE)}
                        className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors py-1.5 px-4 ${RADIUS.full} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] border ${BORDER.hairline}`}
                      >
                        Show {Math.min(HISTORY_PAGE_SIZE, sleepLogs.length - visibleSleepHistory.length)} Older
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {sleepLogs.length === 0 && (
              <div className={`p-4 mt-2 ${CARD_RADIUS} bg-[var(--surface-default)] border ${BORDER.hairline} flex flex-col items-center justify-center text-center space-y-2`}>
                <Moon className={`w-4 h-4 ${TEXT.disabled}`} />
                <p className={`text-xs ${TEXT.disabled} font-light`}>
                  No sleep records logged yet.
                </p>
              </div>
            )}
          </div>
        </motion.div>

        </div>

        {/* SECTION: Daily Weight Log */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="flex flex-col gap-4"
          role="region"
          aria-label="Weekly Weight Trend, 7-week history"
        >
          <div className="flex justify-between items-end">
            <span className={SECTION_BADGE_CLASS}>
              Weekly Weight Trend
            </span>
            {hasLoggedWeightThisWeek ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setWeightValue(toDisplayWeight(Math.round(answers.weight) || 75));
                  setWeightFormError(null);
                  setShowWeightModal(true);
                }}
                className={`inline-flex items-center whitespace-nowrap ${RADIUS.full} border ${BORDER.hairline} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-2.5 py-1 font-sans font-medium uppercase text-xs tracking-[0.06em] ${TEXT.tertiary} transition-all active:scale-95`}
                title="Edit or add weight log"
              >
                Weight Logged
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setWeightValue(toDisplayWeight(Math.round(answers.weight) || 75));
                  setWeightFormError(null);
                  setShowWeightModal(true);
                }}
                className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} flex items-center gap-1 bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-3 py-1.5 ${RADIUS.full} transition-all border ${BORDER.hairline} active:scale-95`}
              >
                <Plus className="w-3 h-3" />
                Add Record
              </button>
            )}
          </div>

          <div ref={weightLogRef} className={`${CARD_RADIUS} border ${BORDER.hairline} ${BACKGROUND.surface} p-6 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className={`h-7 mb-2 flex items-center justify-between border-b ${BORDER.hairline} pb-1.5 text-xs transition-opacity duration-200`}>
              {(() => {
                const selectedBucket = weightGraphData.arr.find(b => b.weekKey === selectedWeekKey);
                if (selectedBucket) {
                  if (selectedBucket.weight > 0) {
                    return (
                      <>
                        <div className={`flex items-center gap-1.5 text-xs ${TEXT.primary} font-medium`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--text-primary)] animate-pulse" />
                          <span>{selectedBucket.fullLabel}</span>
                          <span className={`text-[10px] ${TEXT.tertiary} font-normal hidden sm:inline`}>({selectedBucket.dayRange})</span>
                        </div>
                        <div className={`flex items-center gap-2 text-xs font-semibold ${TEXT.primary} tabular-nums`}>
                          <span>{formatWeightPref(selectedBucket.weight)}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-normal ${SURFACE.default} ${TEXT.secondary} border ${BORDER.default}`}>
                            {selectedBucket.entriesCount} {selectedBucket.entriesCount === 1 ? 'day' : 'days'}
                          </span>
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <div className={`flex items-center gap-1.5 text-xs ${TEXT.tertiary}`}>
                        <span>{selectedBucket.fullLabel}</span>
                        <span className={`text-[10px] ${TEXT.disabled} font-normal hidden sm:inline`}>({selectedBucket.dayRange})</span>
                      </div>
                      <span className={`text-[11px] ${TEXT.disabled}`}>No weight logged</span>
                    </>
                  );
                }
                return (
                  <>
                    <span className={`text-[11px] ${TEXT.tertiary} tracking-wide`}>
                      7-Week Historical Trend · Unit: {weightUnitLabel}
                    </span>
                    <span className={`text-[10px] ${TEXT.disabled} uppercase tracking-wider hidden sm:inline`}>
                      Tap bar to inspect
                    </span>
                  </>
                );
              })()}
            </div>

            {/* Screen Reader Accessible Table Fallback */}
            <div className="sr-only">
              <table>
                <caption>Weekly Weight Trend, 7-week history</caption>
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
                      <td>{bucket.fullLabel} ({bucket.dayRange})</td>
                      <td>{bucket.weight > 0 ? formatWeightPref(bucket.weight) : 'No weight logged'}</td>
                      <td>{bucket.entriesCount} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Optional Target Weight Line when target is within chart range */}
                {answers.targetWeight != null && isFinite(answers.targetWeight) && answers.targetWeight >= weightGraphData.minW && answers.targetWeight <= weightGraphData.maxW && (
                  <div
                    className="absolute left-0 right-0 z-0 pointer-events-none"
                    style={{
                      bottom: `${weightGraphData.maxW === weightGraphData.minW ? 50 : 10 + Math.max(0, Math.min(1, (answers.targetWeight - weightGraphData.minW) / (weightGraphData.maxW - weightGraphData.minW))) * 90}%`
                    }}
                  >
                    <div className={`absolute -top-3.5 right-0 text-right font-sans tracking-widest text-[8px] ${TEXT.tertiary} pr-1`}>
                      GOAL {formatWeightPref(answers.targetWeight)}
                    </div>
                    <div className={`absolute top-0 left-0 right-0 border-t border-dashed ${BORDER.strong}`} />
                  </div>
                )}

                {weightGraphData.arr.map((bucket, i) => {
                  let heightPct = 0;
                  if (bucket.weight > 0) {
                    if (weightGraphData.maxW === weightGraphData.minW) {
                      heightPct = 50;
                    } else {
                      const range = weightGraphData.maxW - weightGraphData.minW;
                      const ratio = (bucket.weight - weightGraphData.minW) / range;
                      heightPct = 10 + Math.max(0, ratio * 90);
                    }
                  }

                  const isSelected = selectedWeekKey === bucket.weekKey;
                  const accessibleLabel = bucket.weight > 0
                    ? `${bucket.fullLabel}, average ${formatWeightPref(bucket.weight)}, ${bucket.entriesCount} ${bucket.entriesCount === 1 ? 'day' : 'days'}`
                    : `${bucket.fullLabel}, no weight logged`;

                  const compactWeight = bucket.weight > 0
                    ? (isLbs ? (bucket.weight * LBS_PER_KG).toFixed(1) : bucket.weight.toFixed(1))
                    : '';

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
                      className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 rounded-sm"
                    >
                      {bucket.weight > 0 ? (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                          style={{ transformOrigin: 'bottom', height: `${heightPct}%` }}
                          className={`w-full max-w-[12px] sm:max-w-[16px] lg:max-w-[20px] rounded-t-sm transition-all duration-300 relative flex justify-center ${
                            isSelected 
                              ? 'ring-2 ring-[var(--text-primary)] shadow-[0_0_15px_var(--glow-white)]' 
                              : bucket.isCurrentWeek 
                              ? 'ring-1 ring-[var(--border-strong)] shadow-[0_0_8px_var(--glow-white)] group-hover:scale-105'
                              : 'group-hover:scale-105'
                          } ${COLOR.neutral.solid} shadow-[0_0_10px_var(--neutral-bar-glow)]`}
                        >
                          <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter ${isSelected ? `font-bold ${TEXT.primary}` : ''}`}>
                            {compactWeight}
                          </span>
                        </motion.div>
                      ) : (
                        <div className={`w-3 h-1 rounded-full ${SURFACE.default} border ${BORDER.default} transition-all ${isSelected ? 'ring-1 ring-[var(--text-tertiary)]' : ''}`} />
                      )}
                      <span className={`absolute top-full mt-2 text-[9px] font-sans uppercase transition-colors ${
                        isSelected 
                          ? `${TEXT.primary} font-bold` 
                          : bucket.isCurrentWeek 
                          ? `${TEXT.primary} font-semibold` 
                          : bucket.weight > 0 
                          ? `${TEXT.primary} font-medium` 
                          : `${TEXT.disabled} opacity-40`
                      }`}>
                        {bucket.weekLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {weightLogs.length > 0 && (
              <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex justify-center`}>
                <button
                  onClick={() => {
                    if (showWeightList) setWeightHistoryLimit(HISTORY_PAGE_SIZE);
                    setShowWeightList(!showWeightList);
                  }}
                  className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.disabled} hover:text-[var(--text-secondary)] transition-colors py-1 px-3 ${RADIUS.full} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] border ${BORDER.hairline}`}
                >
                  <span>{showWeightList ? "Hide Weight History" : "Show Weight History"}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showWeightList ? 'rotate-180' : ''}`} />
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
                    <div key={log.id} className={`p-4 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col gap-2 relative overflow-hidden group`}>
                      <div className="absolute inset-0 bg-gradient-to-r from-[var(--card-sheen-success)] to-transparent pointer-events-none" />
                      <div className="flex justify-between items-center relative z-10">
                        <div className="flex items-center gap-2">
                          <Scale className={`w-4 h-4 ${COLOR.success.text}`} />
                          <span className={`text-sm ${TEXT.secondary} font-light`}>{new Date(log.timestamp).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>{formatWeightPref(log.weight)}</span>
                          <button onClick={() => onDeleteWeightLog(log.id)} className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors p-2 -m-2`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                  {weightLogs.length > visibleWeightHistory.length && (
                    <div className="flex flex-col items-center gap-1.5 pt-1 pb-1">
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide`}>
                        Showing {visibleWeightHistory.length} of {weightLogs.length} records
                      </span>
                      <button
                        onClick={() => setWeightHistoryLimit((n) => n + HISTORY_PAGE_SIZE)}
                        className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors py-1.5 px-4 ${RADIUS.full} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] border ${BORDER.hairline}`}
                      >
                        Show {Math.min(HISTORY_PAGE_SIZE, weightLogs.length - visibleWeightHistory.length)} Older
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {weightLogs.length === 0 && (
              <div className={`p-4 mt-2 ${CARD_RADIUS} bg-[var(--surface-default)] border ${BORDER.hairline} flex flex-col items-center justify-center text-center space-y-2`}>
                <Scale className={`w-4 h-4 ${TEXT.disabled}`} />
                <p className={`text-xs ${TEXT.disabled} font-light`}>
                  No weight records logged yet.
                </p>
              </div>
            )}
          </div>
        </motion.div>

      </div>
  ), [
    answers,
    foodLogs,
    sleepLogs,
    weightLogs,
    onScroll,
    currentTime,
    showSleepList,
    showWeightList,
    todayLogs,
    visibleSleepHistory,
    visibleWeightHistory,
    hasLoggedWeightThisWeek,
    hasLoggedSleepToday,
    adherence,
    selectedCalorieDate,
    selectedSleepDate,
    selectedWeekKey,
    onDeleteWeightLog,
    onDeleteSleepLog,
    planVsRealityPresentation,
  ]);

  if (!metrics) return <div className={`flex flex-col h-full ${BACKGROUND.canvas}`} />;

  return (
    <div onScroll={onScroll} className={`flex flex-col h-full ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative overflow-y-auto w-full ${LAYOUT.screenGutter}`} style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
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
              onClick={() => setShowSleepModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 group`}
            >
              <div className={`absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-accent)] to-[var(--card-sheen-accent)] pointer-events-none ${CARD_RADIUS}`} />
              <div className={`flex justify-between items-center relative z-10 pb-4 border-b ${BORDER.hairline}`}>
                <span className={SECTION_BADGE_CLASS}>
                  Log Sleep
                </span>
                <button onClick={() => setShowSleepModal(false)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className={`text-xs ${COLOR.intelligence.text}/80 ${FONT.body} uppercase tracking-widest`}>Duration</label>
                <div className="flex gap-4">
                  <div className="flex-1 space-y-1">
                    <span className={TYPE.label}>Hours</span>
                    <NumericInput
                      min="0" max="16"
                      value={sleepHours}
                      onChange={(val) => { setSleepHours(val); setSleepFormError(null); }}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-light outline-none focus:border-[var(--color-intelligence-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className={TYPE.label}>Minutes</span>
                    <NumericInput
                      min="0" max="59"
                      value={sleepMinutes}
                      onChange={(val) => { setSleepMinutes(val); setSleepFormError(null); }}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-light outline-none focus:border-[var(--color-intelligence-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                </div>

                <label className={`${TYPE.label} mt-2`}>Quality</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Poor', 'Fair', 'Good', 'Optimal'].map(q => (
                    <button 
                      key={q}
                      onClick={() => setSleepQuality(q as any)}
                      className={`py-2 text-xs ${FONT.body} ${RADIUS.md} border transition-all ${sleepQuality === q ? `${COLOR.intelligence.tint} ${COLOR.intelligence.text} ${COLOR.intelligence.border}` : `bg-transparent ${TEXT.tertiary} ${BORDER.default} hover:${BORDER.strong}`}`}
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
                className={`w-full py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold mt-2 relative z-10 border ${COLOR.intelligence.border} disabled:opacity-40 disabled:pointer-events-none`}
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
              <div className={`absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-success)] to-[var(--card-sheen-success)] pointer-events-none ${CARD_RADIUS}`} />
              <div className={`flex justify-between items-center relative z-10 pb-4 border-b ${BORDER.hairline}`}>
                <span className={SECTION_BADGE_CLASS}>
                  Log Bodyweight
                </span>
                <button onClick={() => setShowWeightModal(false)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                {/* Label + bounds follow answers.weightUnit; handleSaveWeight converts
                    back to kg before writing, so storage stays canonical. */}
                <label className={`text-xs ${COLOR.success.text}/80 ${FONT.body} uppercase tracking-widest`}>
                  Weight ({weightUnitLabel})
                </label>
                <div className="flex gap-4">
                  <NumericInput
                    min={isLbs ? Math.ceil(MIN_WEIGHT_KG * LBS_PER_KG) : MIN_WEIGHT_KG}
                    max={isLbs ? Math.floor(MAX_WEIGHT_KG * LBS_PER_KG) : MAX_WEIGHT_KG}
                    allowDecimals={true}
                    value={weightValue}
                    onChange={(val) => { setWeightValue(val); setWeightFormError(null); }}
                    className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-light outline-none focus:border-[var(--color-success-border)] transition-all ${FONT.body}`}
                  />
                </div>
                {isLbs && typeof weightValue === "number" && isFinite(weightValue) && (
                  <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide`}>
                    Stored as {toCanonicalKg(weightValue).toFixed(1)} kg
                  </span>
                )}
              </div>

              {weightFormError && (
                <div
                  role="alert"
                  className={`relative z-10 p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} ${FONT.body}`}
                >
                  {weightFormError}
                </div>
              )}

              <button
                onClick={handleSaveWeight}
                disabled={savingWeight}
                className={`w-full py-3.5 ${COLOR.success.solid} ${COLOR.success.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold mt-2 relative z-10 border ${COLOR.success.border} disabled:opacity-40 disabled:pointer-events-none`}
              >
                {savingWeight ? "Saving…" : "Save Record"}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
