import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, animate, AnimatePresence, useMotionValue, useTransform, useReducedMotion } from "motion/react";
import {
  Dumbbell, Activity, Flame, Scale, Target,
  Sliders, ChevronDown, CheckCircle, X, ArrowRight, Info,
  Calendar, ChevronRight
} from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, WorkoutLog, type ActiveProtocol, type WorkoutFrequencyDays } from "../types";
import { generatePhysiqueReportFallback, runPhysiqueCore, normalizeWorkoutFrequency, CADENCE_CAPTIONS } from "../utils/bioCalculators";
import { parseTimelineWeeks } from "../utils/protocolRiskEngine";
import { describePhysiqueQuadrant } from "../utils/physiqueNarratives";
import { formatWeight, formatPercentage } from "../utils/formatters";
import { isLogOnAdherenceDay, resolveAdherenceDay } from "../utils/timeTracker";
import { computeRecoveryData } from "../utils/recoveryEngine";
import { TYPE, FONT } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { badge } from "../styles/badges";
import { SectionHeading } from "./SectionHeading";
import { LAYOUT } from "../styles/spacing";
import { ELEVATION, BACKDROP } from "../styles/elevation";

/**
 * Goals the Physique Simulator currently offers — the four values in
 * PhysiqueGoal. Accounts onboarded before "Aesthetic Physique" was retired still
 * carry that value on their saved profile (it's valid data; bioCalculators.ts has
 * an explicit fallback branch for it), so it matches none of these and the
 * selector used to render with NOTHING selected. See LEGACY handling below.
 */
const SANDBOX_GOALS = ["Fat Loss", "Muscle Gain", "Recomp", "Athletic Performance"] as const;

const STANDARD_TIMELINES = [
  { weeks: 4, label: "4 Weeks", subtitle: "Rapid sprint · Higher deficit/surplus" },
  { weeks: 8, label: "8 Weeks", subtitle: "Focused phase · Balanced rate of change" },
  { weeks: 12, label: "12 Weeks", subtitle: "Standard phase · Recommended baseline" },
  { weeks: 16, label: "16 Weeks", subtitle: "Sustainable phase · Steady rate of change" },
  { weeks: 24, label: "24 Weeks", subtitle: "Extended phase · Long-term body transformation" },
  { weeks: 52, label: "52 Weeks", subtitle: "Annual progression · Complete body transformation" },
] as const;

const AnimatedCounter = ({ value, isDecimal = false }: { value: number, isDecimal?: boolean }) => {
  const prefersReducedMotion = useReducedMotion();
  const motionValue = useMotionValue(value);
  const rounded = useTransform(motionValue, (latest) =>
    isDecimal ? latest.toFixed(1) : Math.round(latest).toString()
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      motionValue.set(value);
      return;
    }
    const controls = animate(motionValue, value, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
    });
    return controls.stop;
  }, [value, motionValue, prefersReducedMotion]);

  if (prefersReducedMotion) {
    return <span>{isDecimal ? value.toFixed(1) : Math.round(value).toString()}</span>;
  }

  return <motion.span>{rounded}</motion.span>;
};

interface ResultsDashboardProps {
  initialAnswers: OnboardingAnswers;
  onReset: () => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
  biomechanics: ActiveProtocol;
  foodLogs?: FoodLog[];
  sleepLogs?: SleepLog[];
  weightLogs?: WeightLog[];
  workoutLogs?: WorkoutLog[];
}

export default function ResultsDashboard({
  initialAnswers,
  onReset: _onReset,
  onScroll,
  onUpdateAnswers,
  biomechanics,
  foodLogs = [],
  sleepLogs = [],
  weightLogs = [],
  workoutLogs = [],
}: ResultsDashboardProps) {
  // Single Source of Truth from global app state
  const metrics = biomechanics;

  const getQuadrantLabel = (quadrant: string) => {
    switch (quadrant) {
      case "LowMuscleLowFat":
        return "Lean & Developing";
      case "LowMuscleHighFat":
        return "High Fat / Low Muscle";
      case "HighMuscleLowFat":
        return "Athletic";
      case "HighMuscleHighFat":
        return "Muscular With Excess Fat";
      default:
        return quadrant;
    }
  };

  // Quadrant-driven closing note for the "Why This Plan" section of the
  // Performance Plan modal. Describes which side of the plan the user is
  // most likely to notice — does not reference answers.goal,
  // recommendedStrategy, targetCalories, timeline, experience, or frustration.
  const getPlanFocusNote = (quadrant: string) => {
    switch (quadrant) {
      case "LowMuscleLowFat":
        return "Given your current composition, the muscle-building side of this plan is where you're likely to see the most change.";
      case "LowMuscleHighFat":
        return "Given your current composition, both the fat-loss and muscle-building sides of this plan are likely to be relevant as you progress.";
      case "HighMuscleLowFat":
        return "Given your current composition, this plan is likely to feel more like refinement than a major shift in either direction.";
      case "HighMuscleHighFat":
        return "Given your current composition, the fat-loss side of this plan is where you're likely to see the most change.";
      default:
        return "";
    }
  };


  const [showSandbox, setShowSandbox] = useState(false);
  const [showRiskAdvisory, setShowRiskAdvisory] = useState(false);
  const [isWhyOpen, setIsWhyOpen] = useState(false);

  // RecoveryData calculation for Today's Action & diagnostics
  const recoveryData = React.useMemo(() => {
    return computeRecoveryData({
      foodLogs,
      sleepLogs,
      weightLogs,
      currentTime: Date.now(),
      targetCals: metrics.targetCalories,
      targetPro: metrics.macros.protein.grams,
      targetCarbs: metrics.macros.carbs.grams,
      targetFats: metrics.macros.fats.grams,
      strategy: metrics.recommendedStrategy,
      bodyweightFallback: initialAnswers.weight,
    });
  }, [foodLogs, sleepLogs, weightLogs, metrics, initialAnswers.weight]);

  // Today's Action Evaluation (Contract Section 3)
  const todayAction = React.useMemo(() => {
    const now = Date.now();
    const todayFood = (foodLogs ?? []).filter(l => isLogOnAdherenceDay(l, now));
    const todaySleep = (sleepLogs ?? []).find(l => isLogOnAdherenceDay(l, now));
    const todayWeight = (weightLogs ?? []).find(l => isLogOnAdherenceDay(l, now));
    const todayWorkouts = (workoutLogs ?? []).filter(l => isLogOnAdherenceDay(l, now));

    const currentHour = new Date(now).getHours();
    const rawIntended = normalizeWorkoutFrequency(initialAnswers.activityLevel);
    const intendedFrequency = typeof rawIntended === 'number' && Number.isFinite(rawIntended) ? rawIntended : 3;

    const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const validRecentWorkouts = (workoutLogs ?? []).filter(w => w.timestamp >= oneWeekAgo && w.timestamp <= now);
    const weeklyWorkouts = new Set(validRecentWorkouts.map(w => resolveAdherenceDay(w))).size;

    const todayCals = todayFood.reduce((sum, f) => sum + (f.calories || 0), 0);
    const todayProtein = todayFood.reduce((sum, f) => sum + (f.protein || 0), 0);
    const targetProtein = metrics.macros.protein.grams;
    const rawRemainingCals = Math.round(metrics.targetCalories - todayCals);
    const remainingProtein = Math.max(0, Math.round(targetProtein - todayProtein));

    // Priority 1: Critical Recovery Warning
    const criticalWarning = recoveryData.warnings.find(w => w.severity === 'critical');
    if (criticalWarning) {
      let title = "Prioritize Recovery Today";
      let directive = criticalWarning.action || "Your body is carrying high fatigue from recent training. Take a rest day to recover.";
      let why = criticalWarning.message || "Your readiness is strained with critical warnings active. Rest now to prevent burnout and injury.";

      if (criticalWarning.category === 'weight_trajectory') {
        title = "Address Weight Pacing Today";
        directive = criticalWarning.action || "Your bodyweight is changing faster than your target rate. Adjust daily calorie intake to protect your progress.";
        why = criticalWarning.message || "Your weight trend is outside safe boundaries for your goal. Pacing your rate of change protects muscle and energy.";
      } else if (criticalWarning.category === 'sleep') {
        title = "Prioritize Sleep Recovery";
        directive = "Your body is carrying high fatigue from severe sleep deficit. Take a rest day and prioritize sleep tonight.";
        why = criticalWarning.message || "A critical sleep deficit impairs muscle recovery and nervous system health. Rest today to avoid injury.";
      } else if (criticalWarning.category === 'energy_intake' || criticalWarning.category === 'protein_sufficiency') {
        title = "Address Nutrition Deficit";
        directive = criticalWarning.action || "Your daily nutritional intake is below safe targets. Bring calories and protein closer to plan.";
        why = criticalWarning.message || "Severe deficits in calories or protein impair recovery and increase muscle breakdown.";
      }

      return {
        priority: 1,
        title,
        directive,
        why,
        badgeText: "Action Needed",
        badgeVariant: "warning" as const,
        primaryNumber: recoveryData.isLocked ? undefined : `${Math.round(recoveryData.finalScore)}%`,
        primaryLabel: recoveryData.isLocked ? undefined : "Readiness Score",
      };
    }

    // Priority 2: Morning Check-in
    if (currentHour < 13 && (!todaySleep || !todayWeight)) {
      const missingLogs = !todaySleep && !todayWeight ? "sleep and morning weight" : !todaySleep ? "sleep" : "morning weight";
      return {
        priority: 2,
        title: "Complete Morning Check-in",
        directive: `Log your ${missingLogs} so Vaelor can update today's targets.`,
        why: `You have not logged your ${missingLogs} yet today. Morning check-ins keep your daily recommendations accurate.`,
        badgeText: "Check-in",
        badgeVariant: "neutral" as const,
        primaryNumber: undefined,
        primaryLabel: undefined,
      };
    }

    // Calibration Gate (Baseline building period)
    if (recoveryData.isLocked) {
      if (todayWorkouts.length > 0) {
        return {
          priority: 5,
          title: "Rest & Rebuild",
          directive: "Great work on today's session. Hit your protein target, drink plenty of water, and get good sleep.",
          why: "You completed today's workout. Giving your body rest and nutrition now helps your muscles recover.",
          badgeText: "Rest & Rebuild",
          badgeVariant: "neutral" as const,
          primaryNumber: `${Math.round(recoveryData.avgSleepHours || 8)}h`,
          primaryLabel: "Sleep Target",
        };
      }
      const loggedDays = recoveryData.calibrationProgressDays ?? 0;
      const requiredDays = recoveryData.calibrationRequiredDays ?? 7;
      return {
        priority: 6,
        title: "Building Your Baseline",
        directive: "Keep logging your meals, sleep, and workouts. Vaelor is calibrating your daily recovery targets.",
        why: `You have logged ${loggedDays} of ${requiredDays} baseline days. Consistent daily tracking unlocks your personalized readiness score.`,
        badgeText: "Calibrating",
        badgeVariant: "neutral" as const,
        primaryNumber: `${loggedDays}/${requiredDays}`,
        primaryLabel: "Days Logged",
      };
    }

    // Priority 3: Training Day
    if (todayWorkouts.length === 0 && recoveryData.finalScore >= 60 && weeklyWorkouts < intendedFrequency && intendedFrequency > 0) {
      if (currentHour >= 21) {
        return {
          priority: 3,
          title: "Rest & Wind Down",
          directive: "It is late in the evening. Wind down, stay hydrated, and get quality sleep to prepare for tomorrow.",
          why: "Training compound lifts late at night disrupts sleep quality. Rest tonight so you can train with full energy tomorrow.",
          badgeText: "Wind Down",
          badgeVariant: "neutral" as const,
          primaryNumber: `${Math.round(recoveryData.avgSleepHours || 8)}h`,
          primaryLabel: "Sleep Target",
        };
      }
      const remainingSessions = intendedFrequency - weeklyWorkouts;
      return {
        priority: 3,
        title: "Focus on Today's Session",
        directive: "Target your planned compound lifts with full focus. You are well-recovered to push progressive overload.",
        why: `Your readiness is ${Math.round(recoveryData.finalScore)}% and you have ${remainingSessions} session${remainingSessions > 1 ? 's' : ''} left this week. It is a good day to train.`,
        badgeText: "Training Day",
        badgeVariant: "success" as const,
        primaryNumber: `${weeklyWorkouts}/${intendedFrequency}`,
        primaryLabel: "Sessions Done",
      };
    }

    // Priority 4: Evening Nutrition Pacing
    if (currentHour >= 15 && (todayCals >= metrics.targetCalories || todayProtein < targetProtein * 0.65 || rawRemainingCals < 500)) {
      if (todayCals >= metrics.targetCalories + 200) {
        return {
          priority: 4,
          title: "Calorie Budget Exceeded",
          directive: "You have passed your calorie target for today. Drink plenty of water and hold off on additional snacks tonight.",
          why: `You have consumed ${Math.round(todayCals)} kcal of your ${Math.round(metrics.targetCalories)} kcal budget. Giving your digestion rest tonight helps your body reset for tomorrow.`,
          badgeText: "Nutrition",
          badgeVariant: "neutral" as const,
          primaryNumber: `${Math.round(todayCals - metrics.targetCalories)} kcal`,
          primaryLabel: "Over Target",
        };
      }
      if (todayCals >= metrics.targetCalories) {
        return {
          priority: 4,
          title: "Daily Calories Reached",
          directive: "You have reached your calorie target for today. Focus on hydration and getting good sleep tonight.",
          why: `You have consumed ${Math.round(todayCals)} kcal of your ${Math.round(metrics.targetCalories)} kcal budget. Wrapping up meals for the day keeps your routine steady.`,
          badgeText: "Nutrition",
          badgeVariant: "success" as const,
          primaryNumber: "0 kcal",
          primaryLabel: "Calories Left",
        };
      }
      // Nearly exhausted calories (<= 50 kcal remaining): calorie budget is functionally reached
      if (rawRemainingCals <= 50) {
        return {
          priority: 4,
          title: "Daily Calories Reached",
          directive: "You have reached your calorie target for today. Focus on hydration and getting good sleep tonight.",
          why: `You have consumed ${Math.round(todayCals)} kcal of your ${Math.round(metrics.targetCalories)} kcal budget. Wrapping up meals for the day keeps your routine steady.`,
          badgeText: "Nutrition",
          badgeVariant: "success" as const,
          primaryNumber: `${rawRemainingCals} kcal`,
          primaryLabel: "Calories Left",
        };
      }
      const isProteinBehind = todayProtein < targetProtein * 0.65;
      const hasEnoughRoomForProtein = rawRemainingCals >= remainingProtein * 4;
      if (isProteinBehind && hasEnoughRoomForProtein) {
        return {
          priority: 4,
          title: "Hit Your Protein Target",
          directive: `You need ${remainingProtein}g more protein today. Focus your remaining meals on protein-rich foods.`,
          why: `You have logged ${Math.round(todayProtein)}g of your ${Math.round(targetProtein)}g goal. Reaching your protein target protects lean muscle.`,
          badgeText: "Nutrition",
          badgeVariant: "neutral" as const,
          primaryNumber: `${remainingProtein}g`,
          primaryLabel: "Protein Remaining",
        };
      }
      return {
        priority: 4,
        title: "Pace Your Evening Calories",
        directive: `You have ${rawRemainingCals} kcal remaining today. Choose filling, nutrient-dense foods to finish the day on plan.`,
        why: `You have consumed ${Math.round(todayCals)} kcal of your ${Math.round(metrics.targetCalories)} kcal budget. Pacing your last meal keeps you on track.`,
        badgeText: "Nutrition",
        badgeVariant: "neutral" as const,
        primaryNumber: `${rawRemainingCals} kcal`,
        primaryLabel: "Calories Left",
      };
    }

    // Priority 5: Rest & Rebuild
    if (todayWorkouts.length > 0 || intendedFrequency === 0 || weeklyWorkouts >= intendedFrequency || recoveryData.finalScore < 60) {
      if (todayWorkouts.length > 0) {
        return {
          priority: 5,
          title: "Rest & Rebuild",
          directive: "Great work on today's session. Hit your protein target, drink plenty of water, and get good sleep.",
          why: "You completed today's workout. Giving your body rest and nutrition now helps your muscles recover.",
          badgeText: "Rest & Rebuild",
          badgeVariant: "neutral" as const,
          primaryNumber: `${Math.round(recoveryData.avgSleepHours || 8)}h`,
          primaryLabel: "Sleep Target",
        };
      }
      if (intendedFrequency === 0) {
        return {
          priority: 5,
          title: "Active Recovery Day",
          directive: "Your schedule is set to rest and recovery. Focus on gentle movement, stretching, and staying active throughout the day.",
          why: "Taking time for active recovery keeps your joints healthy and energy steady without adding heavy training stress.",
          badgeText: "Recovery",
          badgeVariant: "neutral" as const,
          primaryNumber: undefined,
          primaryLabel: undefined,
        };
      }
      if (intendedFrequency > 0 && weeklyWorkouts >= intendedFrequency) {
        return {
          priority: 5,
          title: "Weekly Workouts Complete",
          directive: "You hit your training frequency for the week. Use today for active recovery and light movement.",
          why: `You finished all ${intendedFrequency} planned sessions this week. Rest days keep you fresh for next week.`,
          badgeText: "Rest & Rebuild",
          badgeVariant: "neutral" as const,
          primaryNumber: `${weeklyWorkouts}/${intendedFrequency}`,
          primaryLabel: "Sessions Done",
        };
      }
      return {
        priority: 5,
        title: "Take a Rest Day",
        directive: "Your readiness is low today. Take a break from heavy lifting and focus on good nutrition and sleep.",
        why: `Your readiness score is ${Math.round(recoveryData.finalScore)}%. Taking a rest day helps your body recharge.`,
        badgeText: "Rest Day",
        badgeVariant: "neutral" as const,
        primaryNumber: `${Math.round(recoveryData.finalScore)}%`,
        primaryLabel: "Readiness Score",
      };
    }

    // Priority 6: Baseline Continuation (Default)
    return {
      priority: 6,
      title: "You're On Track",
      directive: "Your daily habits align with your plan. Keep your nutrition steady and stick to your routine.",
      why: "Your training, nutrition, and rest are on pace. Daily consistency compounds over time.",
      badgeText: "On Plan",
      badgeVariant: "success" as const,
      primaryNumber: `${Math.round(recoveryData.finalScore)}%`,
      primaryLabel: "Overall Score",
    };
  }, [foodLogs, sleepLogs, weightLogs, workoutLogs, initialAnswers.activityLevel, metrics.targetCalories, metrics.macros.protein.grams, recoveryData]);

  // Biomechanical Sandbox = an isolated simulation. Edits accumulate in a
  // local draft for instant visual feedback. Changes are committed to the real profile
  // ONLY on explicit Apply. Discarding or closing clears the draft without saving.
  const [sandboxDraft, setSandboxDraft] = useState<Partial<OnboardingAnswers> | null>(null);
  const draftAnswers: OnboardingAnswers = { ...initialAnswers, ...(sandboxDraft ?? {}) };
  const draftMetrics = React.useMemo(
    () => runPhysiqueCore({ ...initialAnswers, ...(sandboxDraft ?? {}) }),
    [initialAnswers, sandboxDraft]
  );
  // True for a profile still carrying a retired goal (e.g. "Aesthetic Physique").
  // Cast to string[] so this keeps working if PhysiqueGoal changes again.
  const hasLegacyGoal = !(SANDBOX_GOALS as readonly string[]).includes(draftAnswers.goal);
  const hasSandboxChanges = sandboxDraft !== null && Object.keys(sandboxDraft).length > 0;
  const setDraft = (patch: Partial<OnboardingAnswers>) =>
    setSandboxDraft(prev => ({ ...(prev ?? {}), ...patch }));

  const handleDiscardSandbox = () => {
    setSandboxDraft(null);
    setShowSandbox(false);
  };

  const handleApplySandbox = () => {
    if (sandboxDraft && Object.keys(sandboxDraft).length > 0) {
      onUpdateAnswers(sandboxDraft);
    }
    setSandboxDraft(null);
    setShowSandbox(false);
  };

  // While actively previewing, the metric cards / hero / macro plan / detail modals
  // read from the SIMULATED values so the sandbox visibly "connects" to the rest of
  // the dashboard — without writing anything until Apply. Falls back to the real,
  // committed values the instant there's no active draft (hasSandboxChanges false).
  // Scope note: the separate "Physique Intelligence Briefing" narrative cards further
  // below run their own pre-existing target-weight projection and intentionally stay
  // on the real profile — they're a distinct feature, not part of this simulation.
  const displayMetrics = hasSandboxChanges ? draftMetrics : metrics;
  const displayAnswers = hasSandboxChanges ? draftAnswers : initialAnswers;
  const sandboxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (showSandbox && sandboxRef.current && !sandboxRef.current.contains(event.target as Node)) {
        handleDiscardSandbox();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showSandbox]);

  const [selectedAnalysisItem, setSelectedAnalysisItem] = useState<string | null>(null);
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const massTargetMode: "suggested" | "custom" = displayMetrics.massTargetMode;

  const timelineOptions = React.useMemo(() => {
    const activeWeeks = parseTimelineWeeks(displayAnswers.targetTimeline);
    const hasActiveInStandards = STANDARD_TIMELINES.some(t => t.weeks === activeWeeks);

    if (hasActiveInStandards) {
      return STANDARD_TIMELINES;
    }

    const activeOption = {
      weeks: activeWeeks,
      label: `${activeWeeks} Weeks`,
      subtitle: "Adaptive timeline · Dynamically calculated safe pace",
    };

    return [...STANDARD_TIMELINES, activeOption].sort((a, b) => a.weeks - b.weeks);
  }, [displayAnswers.targetTimeline]);

  const handleSelectTimeline = (t: string) => {
    if (showSandbox) {
      setDraft({ targetTimeline: t });
    } else {
      onUpdateAnswers({ targetTimeline: t });
    }
    setShowTimelineModal(false);
  };

  const handleAdoptRecommendedTimeline = (weeks: number) => {
    const timelineStr = `${weeks} Weeks`;
    const adoptionPayload = {
      targetTimeline: timelineStr,
      massTargetMode: "custom" as const,
      targetWeight: displayMetrics.targetWeight,
    };
    if (showSandbox) {
      setDraft(adoptionPayload);
    } else {
      onUpdateAnswers(adoptionPayload);
    }
    setShowRiskAdvisory(false);
  };

  // Shared expand/info system for the four diagnostic cards (TDEE, Muscle, Mass
  // Index, Body Fat Range). Extends the Body Fat Range modal that already existed
  // instead of forking a new pattern per card.
  type MetricKey = "tdee" | "muscle" | "massIndex" | "bodyFat";
  const [expandedMetric, setExpandedMetric] = useState<MetricKey | null>(null);
  const [infoMetric, setInfoMetric] = useState<MetricKey | null>(null);
  const openInfo = (key: MetricKey, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    setInfoMetric(key);
  };

  // Adherence-day clock tick — catches 4:30 AM rollover while dashboard is left open
  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 300000);
    return () => clearInterval(interval);
  }, []);

  const dynamicBriefing = React.useMemo(() => {
    const simulatedAnswers = { ...displayAnswers };
    return generatePhysiqueReportFallback(simulatedAnswers, displayMetrics);
  }, [displayAnswers, displayMetrics]);

  // Today's Calorie Progress derived from canonical foodLogs and adherence day
  const todayConsumedCals = React.useMemo(() => {
    if (!foodLogs || foodLogs.length === 0) return 0;
    return foodLogs
      .filter((log) => isLogOnAdherenceDay(log, currentTime))
      .reduce((sum, log) => sum + log.calories, 0);
  }, [foodLogs, currentTime]);

  if (!metrics) {
    return (
      <div className={`flex h-full items-center justify-center ${BACKGROUND.canvas} ${FONT.body}`}>
        <span className={`${TYPE.label} animate-pulse`}>Preparing your dashboard</span>
      </div>
    );
  }

  // Map strategy values to DS v2 semantic color tokens (Cut=danger, Lean Bulk=success,
  // Recomp=intelligence, Maintain=neutral). Visual-only — strategy keys unchanged.
  const getStrategyColors = (strat: string) => {
    switch (strat) {
      case "Cut":
        return { bg: COLOR.danger.tint, border: COLOR.danger.border, glow: COLOR.danger.text, label: "Cut", variant: "danger" as const };
      case "Lean Bulk":
        return { bg: COLOR.success.tint, border: COLOR.success.border, glow: COLOR.success.text, label: "Lean Bulk", variant: "success" as const };
      case "Recomp":
        return { bg: COLOR.intelligence.tint, border: COLOR.intelligence.border, glow: COLOR.intelligence.text, label: "Recomp", variant: "intelligence" as const };
      default:
        return { bg: SURFACE.default, border: BORDER.default, glow: TEXT.tertiary, label: "Maintain", variant: "neutral" as const };
    }
  };

  // Sandbox-connected variants — used by the metric cards, hero card, detail modals,
  // and narrative cards, so tuning a variable visibly updates what the user is looking at.
  const displayClassification = displayMetrics?.classification;
  const displayColors = getStrategyColors(displayMetrics.recommendedStrategy);

  // Target BF Range — derived directly from existing calculatePhysiqueCore()
  // output (idealBodyFatRange) and onboarding answers. No new calculations.
  const idealBodyFatRange = displayMetrics.idealBodyFatRange;
  const currentBodyFat = displayAnswers.bodyFatPercentage;
  const bfDifferenceText =
    currentBodyFat > idealBodyFatRange.max
      ? `${currentBodyFat - idealBodyFatRange.max}% above target range`
      : currentBodyFat < idealBodyFatRange.min
      ? `${idealBodyFatRange.min - currentBodyFat}% below target range`
      : "Within target range";

  // Daily Adjustment — derived from existing tdee/targetCalories outputs, same
  // "difference" pattern as bfDifferenceText above. No new calculations.
  const tdeeDelta = Math.round(displayMetrics.targetCalories - displayMetrics.tdee);
  const tdeeAdjustmentText =
    tdeeDelta === 0 ? "None (Maintenance)" : tdeeDelta > 0 ? `+${tdeeDelta} kcal (Surplus)` : `${tdeeDelta} kcal (Deficit)`;

  const dailyTargetCals = Math.round(displayMetrics.targetCalories);
  const remainingCals = dailyTargetCals - todayConsumedCals;
  const caloriesRemainingText =
    remainingCals > 0
      ? `${remainingCals.toLocaleString()} left`
      : remainingCals === 0
      ? "on target"
      : `${Math.abs(remainingCals).toLocaleString()} over target`;

  // Systematic Mass Target calculations (Sandbox & Planning Readouts)
  const currWeight = displayMetrics.currentWeight;
  const currHeight = displayMetrics.height;
  const targetWeightVal = displayMetrics.targetWeight;
  const deltaWeight = displayMetrics.deltaWeight;
  const timelineWeeks = displayMetrics.timelineWeeks;
  const protocolRisk = displayMetrics.protocolRisk;

  const weeklyPaceStr = Math.abs(deltaWeight) <= 0.2
    ? "0.00 kg/wk (Maintain)"
    : `${protocolRisk.weeklyRateKg > 0 ? "+" : ""}${protocolRisk.weeklyRateKg.toFixed(2)} kg/wk`;

  const formattedWeeklyRatePct = Math.round(protocolRisk.weeklyRatePct * 100) % 10 === 0
    ? protocolRisk.weeklyRatePct.toFixed(1)
    : protocolRisk.weeklyRatePct.toFixed(2);

  // Compact presentation to eliminate mobile truncation (Instruction 10)
  const weeklyScaleDisplay =
    Math.abs(deltaWeight) <= 0.2
      ? "Maintain ±0.25 kg"
      : `${protocolRisk.weeklyRateKg > 0 ? "+" : ""}${protocolRisk.weeklyRateKg.toFixed(2)} kg/wk (${protocolRisk.weeklyRateKg > 0 ? "+" : "-"}${protocolRisk.weeklyRatePct.toFixed(1)}%)`;

  const weeklyScaleFullTitle =
    Math.abs(deltaWeight) <= 0.2
      ? "Maintenance / Recomp (±0.25 kg net)"
      : `${protocolRisk.weeklyRateKg > 0 ? "+" : ""}${protocolRisk.weeklyRateKg.toFixed(2)} kg/week (${protocolRisk.weeklyRateKg > 0 ? "+" : "-"}${protocolRisk.weeklyRatePct.toFixed(2)}% BW/week)`;

  // Safe bounds: BMI 18.5 - 32.0 and +-30% of current weight
  const hM = currHeight / 100;
  const customMinWeight = Math.max(35, Math.round(Math.max(0.70 * currWeight, 18.5 * hM * hM)));
  const customMaxWeight = Math.min(250, Math.round(Math.min(1.30 * currWeight, 32.0 * hM * hM)));

  // Plain-English explanations for the info buttons. First-time-user copy —
  // no jargon, short bullet points.
  const METRIC_INFO: Record<MetricKey, { title: string; points: string[] }> = {
    tdee: {
      title: "What is TDEE Score?",
      points: [
        "This is the number of calories your body needs each day.",
        "It includes calories burned while resting, moving, and exercising.",
        "Vaelor uses this number to build your calorie target.",
        "Understanding this number helps you manage weight gain, fat loss, or maintenance.",
      ],
    },
    muscle: {
      title: "What is FFMI Level?",
      points: [
        "This score estimates how much muscle you carry relative to your body size.",
        "Higher values generally indicate more lean muscle mass.",
        "Muscle levels influence strength, performance, and physique development.",
        "Tracking this score helps you understand long-term progress.",
      ],
    },
    massIndex: {
      title: "What is BMI Reading?",
      points: [
        "This compares your body weight with your height.",
        "It helps identify whether your weight is within a healthy range.",
        "This number does not directly measure muscle or body fat.",
        "It should be viewed together with your other body metrics.",
      ],
    },
    bodyFat: {
      title: "What is Body Fat Range?",
      points: [
        "This shows your estimated body fat percentage.",
        "Vaelor compares your current level with your goal range.",
        "Different goals require different body fat ranges.",
        "Tracking this metric helps measure physique progress over time.",
      ],
    },
  };

  const metricDetails: Record<MetricKey, { title: string; icon: React.ReactNode; rows: { label: string; value: string; size?: "lg" }[] }> = {
    tdee: {
      title: "TDEE Breakdown",
      icon: <Flame className="w-4 h-4" />,
      rows: [
        { label: "Maintenance (TDEE)", value: `${Math.round(displayMetrics.tdee)} kcal` },
        { label: "Daily Target", value: `${Math.round(displayMetrics.targetCalories)} kcal` },
        { label: "Daily Adjustment", value: tdeeAdjustmentText },
        { label: "Activity Level", value: `${normalizeWorkoutFrequency(displayAnswers.activityLevel)} DAYS/WEEK` },
      ],
    },
    muscle: {
      title: "FFMI Level Detail",
      icon: <Dumbbell className="w-4 h-4" />,
      rows: [
        { label: "FFMI", value: displayMetrics.ffmi.toFixed(1) },
        { label: "Adjusted FFMI", value: displayMetrics.adjustedFfmi.toFixed(1) },
        { label: "Category", value: displayMetrics.ffmiCategory },
        { label: "Physique Type", value: displayClassification ? getQuadrantLabel(displayClassification.quadrant) : "—" },
      ],
    },
    massIndex: {
      title: "BMI Reading Detail",
      icon: <Scale className="w-4 h-4" />,
      rows: [
        { label: "BMI", value: displayMetrics.bmi.toFixed(1) },
        { label: "Category", value: displayMetrics.bmiCategory },
        { label: "Healthy Range", value: "18.5 – 24.9" },
        { label: "Current Weight", value: formatWeight(displayAnswers.weight) },
      ],
    },
    bodyFat: {
      title: "Target Body Fat Range",
      icon: <Target className="w-4 h-4" />,
      rows: [
        { label: "Current Body Fat", value: `${currentBodyFat}%`, size: "lg" },
        { label: "Target Range", value: `${idealBodyFatRange.min}-${idealBodyFatRange.max}%`, size: "lg" },
        { label: "Difference", value: bfDifferenceText },
        { label: "Physique Style", value: displayAnswers.desiredPhysiqueStyle },
      ],
    },
  };

  const briefing = dynamicBriefing;

  const intelligenceCards = [
    {
      id: "body-analysis",
      title: "Physique Profile",
      summary: "Overview of your current physique.",
      icon: <Activity className="w-4 h-4" />,
      content: `${displayClassification ? getQuadrantLabel(displayClassification.quadrant) : "Physique Profile"}\n\n${displayClassification ? describePhysiqueQuadrant(displayClassification) : ""}`,
    },
    {
      id: "blueprint",
      title: "Performance Plan",
      summary: "Your current starting point and potential.",
      icon: <Scale className="w-4 h-4" />,
      content: displayClassification
        ? (() => {
            const activeStrat = displayMetrics.recommendedStrategy;
            const isMismatch =
              (activeStrat === "Cut" && displayAnswers.goal !== "Fat Loss") ||
              (activeStrat === "Lean Bulk" && displayAnswers.goal !== "Muscle Gain") ||
              (activeStrat === "Maintain" && displayAnswers.goal !== "Athletic Performance") ||
              (activeStrat === "Recomp" && displayAnswers.goal !== "Recomp");

            const planTitle = isMismatch ? displayColors.label : displayAnswers.goal;
            const planReason = isMismatch
              ? `your active plan is set to ${displayColors.label}`
              : `you're working toward ${displayAnswers.goal}`;

            return `${planTitle}\n\n${describePhysiqueQuadrant(displayClassification)}\n\nWhy This Plan\n\nBecause ${planReason}, your plan is set to ${displayColors.label} at ${displayMetrics.targetCalories} kcal/day. ${getPlanFocusNote(displayClassification.quadrant)}`;
          })()
        : briefing.biologicalContext,
    },
    {
      id: "strategy",
      title: "Training Strategy",
      summary: "Strategic recommendations and training direction.",
      icon: <CheckCircle className="w-4 h-4" />,
      content: briefing.scienceBasedRecommendations?.map((rec: string) => `• ${rec}`).join("\n\n") || "Creating your exact training and nutrition plan...",
    }
  ];

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "Good morning";
    if (hour >= 12 && hour < 17) return "Good afternoon";
    return "Good evening";
  };

  // Metric detail modal — structured label/value sections, generalized from the
  // Body Fat Range modal so TDEE, Muscle, and Mass Index reuse the same system.
  const metricDetailModalContent = (
    <AnimatePresence>
      {expandedMetric && (
        <motion.div
          key="metric-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setExpandedMetric(null)}
          className={`fixed inset-0 z-[100] ${BACKDROP.scrim} transition-opacity`}
          style={{ pointerEvents: "auto" }}
        />
      )}
      {expandedMetric && (
        <motion.div
          key="metric-modal-content"
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col pt-2`}
          style={{ pointerEvents: "auto" }}
        >
          <div className={`absolute inset-0 bg-gradient-to-t from-[var(--modal-sheen)] to-transparent pointer-events-none ${CARD_RADIUS}`} />
          <div className={`shrink-0 ${BACKGROUND.surface} px-5 pt-4 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
            <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
              {metricDetails[expandedMetric].icon}
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                {metricDetails[expandedMetric].title}
              </h3>
            </div>
            <button
              onClick={() => setExpandedMetric(null)}
              className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20">
            <div className="grid grid-cols-2 gap-3">
              {metricDetails[expandedMetric].rows.map((row) => (
                <div key={row.label} className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                  <span className={TYPE.label}>{row.label}</span>
                  <span className={`block mt-1 ${row.size === "lg" ? `text-2xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}` : TYPE.body.emphasis}`}>
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            {expandedMetric === "bodyFat" && (
              <div className={`mt-4 pt-4 border-t ${BORDER.hairline} space-y-3`}>
                <div className={`flex justify-between items-center ${FONT.body} text-xs`}>
                  <span className={`${TEXT.secondary} font-medium tracking-wide uppercase`}>Adjust Current Body Fat</span>
                  <span className={`${TEXT.primary} font-semibold font-mono text-sm`}>{formatPercentage(currentBodyFat)}</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="45"
                  step="1"
                  value={currentBodyFat}
                  onChange={(e) => setDraft({ bodyFatPercentage: parseInt(e.target.value, 10) })}
                  className={`w-full h-1.5 ${RADIUS.sm} outline-none appearance-none ${SURFACE.default} border ${BORDER.hairline}`}
                  style={{ accentColor: "var(--slider-accent)" }}
                  aria-label="Adjust Current Body Fat"
                />
                <div className={`flex justify-between text-[11px] font-sans ${TEXT.disabled}`}>
                  <span>5% (Lean)</span>
                  <span>25%</span>
                  <span>45% (High)</span>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Info modal — plain-English explanation sheet shared by all four diagnostic
  // cards. Same bottom-sheet shell as the detail modal above, single paragraph.
  const metricInfoModalContent = (
    <AnimatePresence>
      {infoMetric && (
        <motion.div
          key="info-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setInfoMetric(null)}
          className={`fixed inset-0 z-[100] ${BACKDROP.scrim} transition-opacity`}
          style={{ pointerEvents: "auto" }}
        />
      )}
      {infoMetric && (
        <motion.div
          key="info-modal-content"
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={`fixed z-[110] bottom-0 left-0 right-0 m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col pt-2`}
          style={{ pointerEvents: "auto" }}
        >
          <div className={`absolute inset-0 bg-gradient-to-t from-[var(--modal-sheen)] to-transparent pointer-events-none ${CARD_RADIUS}`} />
          <div className={`shrink-0 ${BACKGROUND.surface} px-5 pt-4 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
            <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
              {metricDetails[infoMetric].icon}
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                {METRIC_INFO[infoMetric].title}
              </h3>
            </div>
            <button
              onClick={() => setInfoMetric(null)}
              className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 relative z-20">
            <ul className="space-y-2.5">
              {METRIC_INFO[infoMetric].points.map((point, idx) => (
                <li key={idx} className={`flex gap-2.5 ${TYPE.body.base}`}>
                  <span className={`shrink-0 ${TEXT.tertiary}`}>•</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Target Timeline selector modal — interactive bottom sheet offering 4 active options.
  const timelineModalContent = (
    <AnimatePresence>
      {showTimelineModal && (
        <motion.div
          key="timeline-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setShowTimelineModal(false)}
          className={`fixed inset-0 z-[100] ${BACKDROP.scrim} transition-opacity`}
          style={{ pointerEvents: "auto" }}
        />
      )}
      {showTimelineModal && (
        <motion.div
          key="timeline-modal-content"
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col pt-2`}
          style={{ pointerEvents: "auto" }}
        >
          <div className={`absolute inset-0 bg-gradient-to-t from-[var(--modal-sheen)] to-transparent pointer-events-none ${CARD_RADIUS}`} />
          <div className={`shrink-0 ${BACKGROUND.surface} px-5 pt-4 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
            <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
              <Calendar className="w-4 h-4" />
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                Select Target Timeline
              </h3>
            </div>
            <button
              onClick={() => setShowTimelineModal(false)}
              className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
              aria-label="Close timeline selector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20 space-y-2.5">
            {timelineOptions.map((opt) => {
              const activeWeeks = parseTimelineWeeks(displayAnswers.targetTimeline);
              const isSelected = displayAnswers.targetTimeline === opt.label || activeWeeks === opt.weeks;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleSelectTimeline(opt.label)}
                  className={`w-full p-4 ${RADIUS.md} border text-left flex items-center justify-between transition-all ${
                    isSelected
                      ? `${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary}`
                      : `${SURFACE.subtle} border ${BORDER.hairline} hover:bg-[var(--surface-hover)] hover:${BORDER.strong}`
                  }`}
                >
                  <div className="space-y-0.5">
                    <span className={`${FONT.display} text-base font-semibold ${TEXT.primary} block`}>
                      {opt.label}
                    </span>
                    <span className={`${FONT.body} text-xs ${TEXT.secondary} block`}>
                      {opt.subtitle}
                    </span>
                  </div>
                  {isSelected && (
                    <span className={badge("intelligence")}>Active</span>
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Selected-analysis-item modal — bottom sheet for the three Physique
  // Breakdown cards (Physique Profile, Performance Plan, Training Strategy).
  // Defined once here (same pattern as metricDetailModalContent /
  // metricInfoModalContent above) and rendered through whichever of the
  // createPortal/fallback branches applies, instead of being duplicated
  // verbatim in both.
  const selectedAnalysisModalContent = (
    <AnimatePresence>
      {selectedAnalysisItem && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setSelectedAnalysisItem(null)}
          className={`fixed inset-0 z-[100] ${BACKDROP.scrim} transition-opacity`}
          style={{ pointerEvents: "auto" }}
        />
      )}
      {selectedAnalysisItem && (
        <motion.div
          key="modal-content"
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col pt-2`}
          style={{ pointerEvents: "auto" }}
        >
          <div className={`absolute inset-0 bg-gradient-to-t from-[var(--modal-sheen)] to-transparent pointer-events-none ${CARD_RADIUS}`} />
          <div className={`shrink-0 ${BACKGROUND.surface} px-5 pt-4 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
            <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
              {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.icon}
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.title}
              </h3>
            </div>
            <button
              onClick={() => setSelectedAnalysisItem(null)}
              className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20">
            <div className={`${TYPE.body.base} space-y-4`}>
               <div className="opacity-100 relative z-20">
                  {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.content.split('\n').map((paragraph: string, idx: number) => {
                      if ((selectedAnalysisItem === "body-analysis" && idx === 0) ||
                          (selectedAnalysisItem === "blueprint" && (idx === 0 || paragraph === "Why This Plan"))) {
                        return (
                          <h2 key={idx} className={`text-xl md:text-2xl font-bold ${TEXT.primary} mb-6 tracking-tight block`}>
                            {paragraph}
                          </h2>
                        );
                      }
                      return (
                        <p key={idx} className={`${TYPE.body.base} mb-4`}>
                          {paragraph}
                        </p>
                      );
                  })}
               </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div id="results-dashboard-container" onScroll={onScroll} className={`flex flex-col h-full ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative overflow-y-auto`}>

      {/* Background Ambient Moving Gradients */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] ambient-blob-1 opacity-50" />
      </div>

      <div className={`${LAYOUT.screenGutter} space-y-6 relative z-10`} style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>

        {/* Personalized Greeting */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="pt-2 pb-2"
        >
          <h1 className={`${TYPE.heading.title} sm:text-3xl`}>
            {getGreeting()}{initialAnswers.firstName ? `, ${initialAnswers.firstName}` : ''}.
          </h1>
          <p className={`${FONT.body} text-sm ${TEXT.tertiary} mt-2`}>
            Your live training and recovery plan.
          </p>
        </motion.div>

        {/* Today's Action Hero Directive (Contract Section 3) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 space-y-3 relative overflow-hidden`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-400 uppercase tracking-wider">
              Today's Focus
            </span>
            <span className={badge(todayAction.badgeVariant)}>
              {todayAction.badgeText}
            </span>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-bold font-display text-white tracking-tight">
              {todayAction.title}
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed mt-1">
              {todayAction.directive}
            </p>
          </div>

          {/* Inline Why? Expander */}
          <div>
            <button
              type="button"
              onClick={() => setIsWhyOpen(prev => !prev)}
              aria-expanded={isWhyOpen}
              aria-controls="today-action-why"
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition-colors py-1 focus:outline-none"
            >
              <span>Why?</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isWhyOpen ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence>
              {isWhyOpen && (
                <motion.div
                  id="today-action-why"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="overflow-hidden mt-1.5"
                >
                  <div className="text-xs text-zinc-300 bg-zinc-900/60 border border-zinc-800/80 rounded-xl p-3 leading-relaxed">
                    {todayAction.why}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {todayAction.primaryNumber && (
            <div className="pt-3 border-t border-zinc-800/60 flex items-baseline justify-between">
              <span className="text-xs text-zinc-400 font-medium">
                {todayAction.primaryLabel}
              </span>
              <span className="text-2xl font-bold font-display text-white">
                {todayAction.primaryNumber}
              </span>
            </div>
          )}
        </motion.div>

        {/* Plan + Overview: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 @[1280px]:grid-cols-5 gap-6">

        {/* HERO BLOCK: CORE PHY-STRATEGY */}
        <div className={`@[1280px]:col-span-2 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} overflow-hidden relative`}>
          {/* Subtle protocol risk top-edge glow */}
          <div
            className={`absolute inset-x-0 top-0 h-[2px] pointer-events-none z-20 transition-colors duration-500 ${
              protocolRisk.status === "unsafe"
                ? "bg-[var(--color-danger-border)] shadow-[0_2px_10px_var(--color-danger-border)]"
                : protocolRisk.status === "aggressive"
                ? "bg-[var(--color-warning-border)] shadow-[0_2px_10px_var(--color-warning-border)]"
                : "bg-[var(--color-success-border)] shadow-[0_2px_10px_var(--color-success-border)]"
            }`}
          />
          {/* Subtle downward gradient bleed from top edge */}
          <div
            className={`absolute inset-x-0 top-0 h-28 pointer-events-none z-10 opacity-25 transition-opacity duration-500 bg-gradient-to-b ${
              protocolRisk.status === "unsafe"
                ? "from-[var(--color-danger-tint)] to-transparent"
                : protocolRisk.status === "aggressive"
                ? "from-[var(--color-warning-tint)] to-transparent"
                : "from-[var(--color-success-tint)] to-transparent"
            }`}
          />

          <div className={`${LAYOUT.screenGutter} relative z-10 space-y-4`}>

            <div className="flex justify-between items-start gap-2">
              <span className={`${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary} shrink-0`}>Nutrition Targets</span>
              <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                {protocolRisk.status === "unsafe" ? (
                  <span className={`${badge("danger")} whitespace-nowrap shrink-0 font-semibold`}>
                    Unsafe Pace
                  </span>
                ) : protocolRisk.status === "aggressive" ? (
                  <span className={`${badge("warning")} whitespace-nowrap shrink-0 font-semibold`}>
                    Aggressive Pace
                  </span>
                ) : null}
                {protocolRisk.isFloorClamped && (
                  <span className={`${badge("warning")} whitespace-nowrap shrink-0 font-semibold`}>
                    Floor-Restricted
                  </span>
                )}
                {protocolRisk.isCeilingClamped && (
                  <span className={`${badge("warning")} whitespace-nowrap shrink-0 font-semibold`}>
                    Ceiling-Restricted
                  </span>
                )}
                <span className={`${badge(displayColors.variant)} whitespace-nowrap shrink-0`}>
                  {displayColors.label}
                </span>
              </div>
            </div>

            <div>
              <span className={TYPE.label}>Daily Calorie Target</span>
              <h1 className={`${FONT.display} text-4xl font-bold tracking-tight ${TEXT.primary} mt-1`}>
                <AnimatedCounter value={displayMetrics.targetCalories} /> <span className={`${TYPE.label}`}>kcal/day</span>
              </h1>
              <div className="flex items-center gap-2 mt-2">
                <span className={`w-1.5 h-1.5 ${RADIUS.full} ${protocolRisk.isFloorClamped || protocolRisk.isCeilingClamped ? COLOR.warning.solid : COLOR.success.solid} shrink-0`} />
                <span className={`text-xs ${protocolRisk.isFloorClamped || protocolRisk.isCeilingClamped ? COLOR.warning.text : COLOR.success.text} font-medium tracking-wide`}>
                  {todayConsumedCals.toLocaleString()} / {dailyTargetCals.toLocaleString()} kcal · {caloriesRemainingText}
                </span>
              </div>
            </div>

            <div className={`grid grid-cols-2 gap-4 border-t ${BORDER.hairline} pt-3`}>
              <div className="min-w-0">
                <span className={`${TYPE.label} whitespace-nowrap`}>Weekly Scale</span>
                <span className={`${TYPE.body.emphasis} block mt-1 truncate`} title={weeklyScaleFullTitle} aria-label={weeklyScaleFullTitle}>
                  {weeklyScaleDisplay}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTimelineModal(true)}
                className="min-w-0 text-left group transition-all"
                aria-label="Change target timeline"
              >
                <div className="flex items-center gap-1">
                  <span className={`${TYPE.label} whitespace-nowrap group-hover:${TEXT.primary} transition-colors`}>Target Timeline</span>
                  <ChevronRight className={`w-3.5 h-3.5 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-transform group-hover:translate-x-0.5`} />
                </div>
                <span className={`${TYPE.body.emphasis} block mt-1 text-left`}>
                  {displayAnswers.targetTimeline || "12 Weeks"}
                </span>
              </button>
            </div>

            {/* Compact Tappable Protocol Risk Warning / Advisory */}
            {(protocolRisk.status !== "optimal" || protocolRisk.isCeilingClamped) && (
              <div className={`pt-3 border-t ${BORDER.hairline}`}>
                <button
                  type="button"
                  onClick={() => setShowRiskAdvisory(prev => !prev)}
                  className={`w-full text-left p-2.5 ${RADIUS.sm} transition-colors ${
                    protocolRisk.status === "unsafe"
                      ? "bg-[var(--color-danger-tint)]/60 hover:bg-[var(--color-danger-tint)] border border-[var(--color-danger-border)]/40"
                      : "bg-[var(--color-warning-tint)]/60 hover:bg-[var(--color-warning-tint)] border border-[var(--color-warning-border)]/40"
                  }`}
                  aria-expanded={showRiskAdvisory}
                  aria-label="Safety pace advisory"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-2 h-2 ${RADIUS.full} shrink-0 ${protocolRisk.status === "unsafe" ? COLOR.danger.solid : COLOR.warning.solid}`} />
                      <span className={`text-xs font-bold uppercase tracking-wider ${protocolRisk.status === "unsafe" ? COLOR.danger.text : COLOR.warning.text}`}>
                        {protocolRisk.isFloorClamped
                          ? "CALORIE FLOOR"
                          : protocolRisk.isCeilingClamped
                          ? "CALORIE CEILING"
                          : protocolRisk.status === "unsafe"
                          ? "UNSAFE PACE"
                          : "AGGRESSIVE PACE"}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <span className={`text-[11px] font-medium ${TEXT.tertiary}`}>
                        {showRiskAdvisory ? "Close" : "Details"}
                      </span>
                      <ChevronRight className={`w-3.5 h-3.5 ${TEXT.tertiary} transition-transform duration-200 ${showRiskAdvisory ? "rotate-90" : ""}`} />
                    </div>
                  </div>

                  <div className={`text-[11px] ${TEXT.secondary} mt-1 pl-3.5 leading-snug`}>
                    {protocolRisk.isFloorClamped ? (
                      <><strong className={TEXT.primary}>1,200 kcal/day</strong> minimum floor</>
                    ) : protocolRisk.isCeilingClamped ? (
                      <><strong className={TEXT.primary}>4,500 kcal/day</strong> maximum ceiling</>
                    ) : protocolRisk.status === "unsafe" ? (
                      <><strong className={TEXT.primary}>{formattedWeeklyRatePct}%/week</strong> is too fast · ~{protocolRisk.recommendedProtocol.timelineWeeks} wks recommended</>
                    ) : (
                      <><strong className={TEXT.primary}>{formattedWeeklyRatePct}%/week</strong> exceeds 0.75% · ~{protocolRisk.recommendedProtocol.timelineWeeks} wks recommended</>
                    )}
                  </div>
                </button>

                <AnimatePresence>
                  {showRiskAdvisory && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden mt-2"
                    >
                      <div className={`p-4 ${RADIUS.md} ${BACKGROUND.raised} border ${BORDER.default} text-xs space-y-3`}>
                        <div className="flex items-start gap-2">
                          <span className={`w-2 h-2 mt-1 ${RADIUS.full} shrink-0 ${protocolRisk.status === "unsafe" ? COLOR.danger.solid : COLOR.warning.solid}`} />
                          <div>
                            <div className={`font-semibold ${TEXT.primary} text-sm`}>
                              {protocolRisk.status === "unsafe" ? "Unsafe Pace Advisory" : "Pacing Advisory"}
                            </div>
                            <p className={`${TEXT.secondary} text-xs mt-1 leading-relaxed`}>
                              {protocolRisk.isFloorClamped
                                ? "Your target pace requires dropping below the 1,200 kcal/day minimum safety floor. Vaelor set your intake at 1,200 kcal/day to protect muscle mass."
                                : protocolRisk.isCeilingClamped
                                ? "Your target surplus exceeds the 4,500 kcal/day ceiling. Vaelor capped intake to keep nutrition manageable and healthy."
                                : `Your target timeline requires changing weight at ${formattedWeeklyRatePct}% per week, which is faster than recommended. Vaelor suggests ~${protocolRisk.recommendedProtocol.timelineWeeks} weeks to reach your goal safely.`}
                            </p>
                          </div>
                        </div>

                        {protocolRisk.recommendedProtocol.timelineWeeks > timelineWeeks && (
                          <div className="pt-2 border-t border-zinc-800/60">
                            <button
                              type="button"
                              onClick={() => handleAdoptRecommendedTimeline(protocolRisk.recommendedProtocol.timelineWeeks)}
                              className={`w-full py-2 px-3 ${RADIUS.sm} bg-[var(--surface-hover)] hover:bg-[var(--surface-active)] border border-[var(--border-strong)] text-xs font-semibold ${TEXT.primary} transition-colors flex items-center justify-center gap-1.5`}
                            >
                              Adopt ~{protocolRisk.recommendedProtocol.timelineWeeks}-Week Safe Timeline
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* BENTO GRID: DIAGNOSTICS */}
        <div className="@[1280px]:col-span-3 space-y-2">
          {hasSandboxChanges && (
            <div className={badge("warning")}>
              <span className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.warning.solid} animate-pulse`} />
              Previewing simulated plan
            </div>
          )}
          <div className="grid grid-cols-2 @[1280px]:grid-cols-4 gap-3">

          {/* TDEE */}
          <motion.button
            type="button"
            onClick={() => setExpandedMetric("tdee")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-[transform,background-color,border-color] duration-150 ease-out relative group text-left w-full active:scale-[0.99] p-3.5`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tr from-[var(--card-sheen)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className="relative z-10 flex items-center gap-1.5">
              <Flame className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
              <span className={`${TYPE.label} whitespace-nowrap block`}>TDEE Score</span>
            </div>
            <div className="relative z-10 space-y-1 mt-2">
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary} block`}><AnimatedCounter value={displayMetrics.tdee} /></span>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>Maintenance</span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="What is TDEE Score?"
                  onClick={(e) => openInfo("tdee", e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openInfo("tdee", e); }}
                  className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </motion.button>

          {/* FFMI Level */}
          <motion.button
            type="button"
            onClick={() => setExpandedMetric("muscle")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-[transform,background-color,border-color] duration-150 ease-out relative group text-left w-full active:scale-[0.99] p-3.5`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-br from-[var(--card-sheen-accent)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className="relative z-10 flex items-center gap-1.5">
              <Dumbbell className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
              <span className={`${TYPE.label} whitespace-nowrap block`}>FFMI Level</span>
            </div>
            <div className="relative z-10 space-y-1 mt-2">
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary} block`}><AnimatedCounter value={displayMetrics.ffmi} isDecimal /></span>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>
                  {displayMetrics.ffmiCategory}
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="What is FFMI Level?"
                  onClick={(e) => openInfo("muscle", e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openInfo("muscle", e); }}
                  className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </motion.button>

          {/* BMI Diagnostic */}
          <motion.button
            type="button"
            onClick={() => setExpandedMetric("massIndex")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-[transform,background-color,border-color] duration-150 ease-out relative group text-left w-full active:scale-[0.99] p-3.5`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-bl from-[var(--card-sheen-accent)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className="relative z-10 flex items-center gap-1.5">
              <Scale className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
              <span className={`${TYPE.label} whitespace-nowrap block`}>BMI Reading</span>
            </div>
            <div className="relative z-10 space-y-1 mt-2">
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary} block`}><AnimatedCounter value={displayMetrics.bmi} isDecimal /></span>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>
                  {displayMetrics.bmiCategory}
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="What is BMI Reading?"
                  onClick={(e) => openInfo("massIndex", e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openInfo("massIndex", e); }}
                  className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </motion.button>

          {/* Target BF Range */}
          <motion.button
            type="button"
            onClick={() => setExpandedMetric("bodyFat")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-[transform,background-color,border-color] duration-150 ease-out relative group text-left w-full active:scale-[0.99] p-3.5`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tl from-[var(--card-sheen)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className="relative z-10 flex items-center gap-1.5">
              <Target className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
              <span className={`${TYPE.label} whitespace-nowrap block`}>Body Fat Range</span>
            </div>
            <div className="relative z-10 space-y-1 mt-2">
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary} block`}>
                {currentBodyFat}%
              </span>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>
                  Target {idealBodyFatRange.min}-{idealBodyFatRange.max}%
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="What is Body Fat Range?"
                  onClick={(e) => openInfo("bodyFat", e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openInfo("bodyFat", e); }}
                  className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </motion.button>

          </div>
        </div>

        </div>

        {/* SANDBOX SECTION: THE INTERACTIVE TUNING PANEL */}
        <div ref={sandboxRef} className={`border ${BORDER.hairline} ${CARD_RADIUS} overflow-hidden ${SURFACE.default} shadow-[inset_0_1px_var(--card-sheen)] relative group`}>
          <button
            onClick={() => {
              if (showSandbox) {
                handleDiscardSandbox();
              } else {
                setShowSandbox(true);
              }
            }}
            className={`w-full flex justify-between items-center p-4 text-left ${SURFACE.default} hover:${SURFACE.hover} transition-colors duration-200 relative z-10`}
          >
            <div className="flex items-center gap-2">
              <Sliders className={`w-4 h-4 ${TEXT.primary}`} />
              <div className="space-y-1">
                <span className={`${FONT.body} text-xs uppercase font-semibold tracking-[0.08em] ${TEXT.primary}`}>Physique Projection</span>
                <p className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Tune variables to preview projected targets</p>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 ${TEXT.primary} transition-transform duration-200 ${showSandbox ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
          {showSandbox && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <div className={`${LAYOUT.cardPaddingCompact} border-t ${BORDER.hairline} space-y-5 ${SURFACE.default} relative z-10`}>

              {/* Sandbox Workout Frequency */}
              {(() => {
                const canonicalDays = normalizeWorkoutFrequency(draftAnswers.activityLevel);
                return (
                  <div className="space-y-2 pt-1">
                    <div className="flex justify-between items-center">
                      <span className={`${TYPE.label} block`}>WORKOUT FREQUENCY</span>
                      <span className={`${FONT.mono} text-xs font-bold text-[var(--text-primary)]`}>
                        {canonicalDays} DAYS/WEEK
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <input
                        type="range"
                        min="0"
                        max="7"
                        step="1"
                        value={canonicalDays}
                        onChange={(e) => setDraft({ activityLevel: parseInt(e.target.value, 10) as WorkoutFrequencyDays })}
                        className={`w-full h-1.5 ${RADIUS.sm} outline-none appearance-none ${SURFACE.default} border ${BORDER.hairline} cursor-pointer`}
                        style={{ accentColor: "var(--slider-accent)" }}
                        aria-label="Workout frequency in days per week"
                        aria-valuemin={0}
                        aria-valuemax={7}
                        aria-valuenow={canonicalDays}
                        aria-valuetext={`${canonicalDays} DAYS/WEEK`}
                      />
                      <div className={`flex justify-between text-[11px] font-sans ${TEXT.disabled}`}>
                        <span>0</span>
                        <span>1</span>
                        <span>2</span>
                        <span>3</span>
                        <span>4</span>
                        <span>5</span>
                        <span>6</span>
                        <span>7</span>
                      </div>
                    </div>
                    <p className={`${TYPE.body.secondary} text-[11px] leading-relaxed`}>
                      {CADENCE_CAPTIONS[canonicalDays]}
                    </p>
                  </div>
                );
              })()}

              {/* Sandbox Goal — the four currently-offered goals, plus a read-only chip
                  for a retired goal still saved on the profile, so the user's actual
                  selection is always visible instead of nothing appearing selected. */}
              <div className="space-y-1 pt-1">
                <span className={`${TYPE.label} block mb-2`}>GOAL</span>
                <div className={`grid grid-cols-2 gap-2 ${FONT.body} text-xs`}>
                  {SANDBOX_GOALS.map((vl) => (
                    <button
                      key={vl}
                      onClick={() => setDraft({ goal: vl })}
                      className={`p-2 ${RADIUS.md} border text-center transition-all ${
                        draftAnswers.goal === vl
                          ? `${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary} font-bold`
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-strong)] text-[var(--sandbox-chip-text)] font-semibold hover:border-[var(--sandbox-chip-hover-border)] hover:text-[var(--sandbox-chip-hover-text)]"
                      }`}
                    >
                      {vl}
                    </button>
                  ))}
                  {hasLegacyGoal && (
                    // Shown as selected (it IS the saved value) but not re-selectable.
                    // Nothing is rewritten until the user picks a current goal above —
                    // their saved profile is never silently migrated underneath them.
                    <div
                      aria-disabled="true"
                      className={`p-2 ${RADIUS.md} border text-center ${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary} font-bold`}
                    >
                      {draftAnswers.goal} (legacy)
                    </div>
                  )}
                </div>
                {hasLegacyGoal && (
                  <p className={`${TYPE.body.secondary} pt-2`}>
                    This goal is no longer offered. Pick one above to update it — your plan keeps
                    working until you do.
                  </p>
                )}
              </div>

              {/* Sandbox Training Experience */}
              <div className="space-y-1 pt-1">
                <span className={`${TYPE.label} block mb-2`}>TRAINING EXPERIENCE</span>
                <div className={`grid grid-cols-2 gap-2 ${FONT.body} text-xs`}>
                  {["0–1 YEARS", "1–2 YEARS", "2–3 YEARS", "3+ YEARS"].map((exp) => (
                    <button
                      key={exp}
                      onClick={() => setDraft({ trainingExperience: exp as any })}
                      className={`p-2 ${RADIUS.md} border text-center transition-all ${
                        draftAnswers.trainingExperience === exp
                          ? `${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary} font-bold`
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-strong)] text-[var(--sandbox-chip-text)] font-semibold hover:border-[var(--sandbox-chip-hover-border)] hover:text-[var(--sandbox-chip-hover-text)]"
                      }`}
                    >
                      {exp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sandbox Systematic Mass Target */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className={`${TYPE.label} block`}>SYSTEMATIC MASS TARGET</span>
                  <div className={`flex items-center ${RADIUS.full} border ${BORDER.hairline} ${SURFACE.subtle} p-0.5`}>
                    <button
                      type="button"
                      onClick={() => setDraft({ massTargetMode: "suggested" })}
                      className={`px-2.5 py-0.5 ${RADIUS.full} text-[11px] font-medium uppercase tracking-wider transition-all ${
                        massTargetMode === "suggested"
                          ? `${SURFACE.hover} ${BORDER.default} ${TEXT.primary} font-bold shadow-sm`
                          : `${TEXT.tertiary} hover:${TEXT.primary}`
                      }`}
                    >
                      Suggested
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft({ massTargetMode: "custom" })}
                      className={`px-2.5 py-0.5 ${RADIUS.full} text-[11px] font-medium uppercase tracking-wider transition-all ${
                        massTargetMode === "custom"
                          ? `${SURFACE.hover} ${BORDER.default} ${TEXT.primary} font-bold shadow-sm`
                          : `${TEXT.tertiary} hover:${TEXT.primary}`
                      }`}
                    >
                      Customize
                    </button>
                  </div>
                </div>

                <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} space-y-3`}>
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className={`${FONT.display} text-2xl font-bold ${TEXT.primary} tracking-tight`}>
                        {formatWeight(targetWeightVal)}
                      </span>
                      <span className={`text-xs ${TEXT.secondary} ml-2`}>
                        ({deltaWeight > 0 ? `+${deltaWeight.toFixed(1)}` : deltaWeight < 0 ? deltaWeight.toFixed(1) : "0"} kg net)
                      </span>
                    </div>
                    <span className={`${FONT.mono} text-xs font-semibold ${
                      protocolRisk.status === "unsafe"
                        ? COLOR.danger.text
                        : protocolRisk.status === "aggressive"
                        ? COLOR.warning.text
                        : Math.abs(deltaWeight) <= 0.2
                        ? TEXT.tertiary
                        : COLOR.success.text
                    }`}>
                      {weeklyPaceStr}
                    </span>
                  </div>

                  {massTargetMode === "custom" && (
                    <div className="space-y-1.5 pt-1">
                      <input
                        type="range"
                        min={customMinWeight}
                        max={customMaxWeight}
                        step="0.5"
                        value={targetWeightVal}
                        onChange={(e) => setDraft({ targetWeight: parseFloat(e.target.value) })}
                        className={`w-full h-1.5 ${RADIUS.sm} outline-none appearance-none ${SURFACE.default} border ${BORDER.hairline}`}
                        style={{ accentColor: "var(--slider-accent)" }}
                        aria-label="Customize Target Bodyweight"
                      />
                      <div className={`flex justify-between text-[11px] font-sans ${TEXT.disabled}`}>
                        <span>{customMinWeight} kg</span>
                        <span>Safe BMI: 18.5 – 32.0</span>
                        <span>{customMaxWeight} kg</span>
                      </div>
                    </div>
                  )}

                  {massTargetMode === "suggested" && (
                    <p className={`${TYPE.body.secondary} text-[11px] leading-relaxed`}>
                      {draftAnswers.goal === "Fat Loss" ? (
                        <>Suggested target for <strong className={TEXT.primary}>{draftAnswers.gender === "female" ? "20%" : "12%"}</strong> body fat over <strong className={TEXT.primary}>{draftAnswers.targetTimeline || "12 Weeks"}</strong> (max <strong className={TEXT.primary}>0.75%/week</strong>).</>
                      ) : draftAnswers.goal === "Muscle Gain" ? (
                        <>Hypertrophy progression for <strong className={TEXT.primary}>{draftAnswers.trainingExperience || "0–1 YEARS"}</strong> experience over <strong className={TEXT.primary}>{draftAnswers.targetTimeline || "12 Weeks"}</strong>.</>
                      ) : (
                        "Recomposition targets current body mass while reducing body fat percentage."
                      )}
                    </p>
                  )}
                </div>
              </div>

              {/* Sandbox Actions: Discard & Apply */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={handleDiscardSandbox}
                  className={`px-4 py-2 ${RADIUS.md} border ${BORDER.default} ${SURFACE.default} hover:${SURFACE.hover} ${TEXT.secondary} hover:${TEXT.primary} text-xs font-semibold uppercase tracking-wider transition-colors`}
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleApplySandbox}
                  disabled={!hasSandboxChanges}
                  className={`px-5 py-2 ${RADIUS.md} ${
                    hasSandboxChanges
                      ? `${COLOR.success.solid} ${COLOR.success.solidHover} text-white font-bold shadow-sm hover:opacity-95`
                      : `${SURFACE.subtle} ${TEXT.disabled} cursor-not-allowed border ${BORDER.hairline}`
                  } text-xs uppercase tracking-wider transition-all`}
                >
                  Apply Changes
                </button>
              </div>

              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* NUTRITION PLAN */}
        <div className="space-y-4">
          <div className="flex justify-between items-end">
            <SectionHeading asTitle variant="nutrition">
              Nutrition Plan
            </SectionHeading>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className={`${LAYOUT.cardPadding} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} space-y-4 edge-illumination relative group`}
          >
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-br from-[var(--card-sheen-accent)] to-[var(--card-sheen-accent-strong)] opacity-0 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none`} />
            <div className="flex flex-wrap items-baseline justify-between gap-2 relative z-10">
              <span className={TYPE.subheading}>Daily Macronutrients</span>
              <span className={`${TYPE.body.secondary} text-xs`}>Target Protein: {displayMetrics.proteinRecommendation}g</span>
            </div>

            {/* Stacked Macronutrient Percentage Indicator Bar */}
            <div className={`h-3 w-full ${SURFACE.default} ${RADIUS.full} overflow-hidden flex`}>
              <div
                className="bg-[var(--macro-protein)] h-full transition-all duration-300"
                style={{ width: `${displayMetrics.macros.protein.percentage}%` }}
                title={`Protein: ${displayMetrics.macros.protein.percentage}%`}
              />
              <div
                className="bg-[var(--macro-carbs)] h-full transition-all duration-300"
                style={{ width: `${displayMetrics.macros.carbs.percentage}%` }}
                title={`Carbohydrates: ${displayMetrics.macros.carbs.percentage}%`}
              />
              <div
                className="bg-[var(--macro-fats)] h-full transition-all duration-300"
                style={{ width: `${displayMetrics.macros.fats.percentage}%` }}
                title={`Fats: ${displayMetrics.macros.fats.percentage}%`}
              />
            </div>

            {/* Detailed Breakdown Legend */}
            <div className="grid grid-cols-3 gap-2 mt-2">

              {/* Protein */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-[var(--macro-protein)]`} />
                  <span className={TYPE.label}>Protein</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={displayMetrics.macros.protein.grams} />g</div>
                <div className={`${TYPE.body.secondary} text-[11px] tabular-nums truncate`}><AnimatedCounter value={displayMetrics.macros.protein.percentage} />% • <AnimatedCounter value={displayMetrics.macros.protein.calories} /> kcal</div>
              </div>

              {/* Carbs */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-[var(--macro-carbs)]`} />
                  <span className={TYPE.label}>Carbs</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={displayMetrics.macros.carbs.grams} />g</div>
                <div className={`${TYPE.body.secondary} text-[11px] tabular-nums truncate`}><AnimatedCounter value={displayMetrics.macros.carbs.percentage} />% • <AnimatedCounter value={displayMetrics.macros.carbs.calories} /> kcal</div>
              </div>

              {/* Fats */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-[var(--macro-fats)]`} />
                  <span className={TYPE.label}>Fats</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={displayMetrics.macros.fats.grams} />g</div>
                <div className={`${TYPE.body.secondary} text-[11px] tabular-nums truncate`}><AnimatedCounter value={displayMetrics.macros.fats.percentage} />% • <AnimatedCounter value={displayMetrics.macros.fats.calories} /> kcal</div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* BODY COMPOSITION (CARDS) */}
        <div className="space-y-4">
          <div className="flex justify-between items-end">
            <SectionHeading asTitle variant="neutral">
              Body Composition
            </SectionHeading>
          </div>

          <div className="flex flex-col gap-2 relative z-20">
            {intelligenceCards.map((card, index) => (
              <motion.button
                key={card.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: 0.6 + index * 0.07 }}
                onClick={() => setSelectedAnalysisItem(card.id)}
                className={`flex items-center gap-4 w-full h-20 ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} ${CARD_RADIUS} p-4 text-left active:scale-[0.985] transition-all duration-150 relative group`}
              >
                <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-r from-[var(--card-sheen)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`} />

                {/* Icon badge */}
                <div className={`w-10 h-10 ${RADIUS.md} bg-[var(--surface-hover)] border ${BORDER.default} flex items-center justify-center shrink-0 ${TEXT.primary} relative z-10`}>
                  {React.cloneElement(card.icon as React.ReactElement<any>, { className: `w-5 h-5 ${TEXT.primary}` })}
                </div>

                {/* Text */}
                <div className="flex flex-col gap-0.5 flex-1 min-w-0 relative z-10">
                  <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>
                    {card.title}
                  </span>
                  <span className={`text-xs ${TEXT.tertiary} leading-snug`}>
                    {card.summary}
                  </span>
                </div>

                {/* Arrow */}
                <ArrowRight className={`w-4 h-4 ${TEXT.tertiary} shrink-0 relative z-10 group-hover:translate-x-0.5 transition-transform duration-150`} />
              </motion.button>
            ))}
          </div>
        </div>

      </div>

      {/* Floating Modal / Bottom Sheet Popup */}
      {document.getElementById("vaelor-modal-root")
        ? createPortal(selectedAnalysisModalContent, document.getElementById("vaelor-modal-root")!)
        : selectedAnalysisModalContent}

      {/* Metric Detail + Info Modals */}
      {document.getElementById("vaelor-modal-root")
        ? createPortal(metricDetailModalContent, document.getElementById("vaelor-modal-root")!)
        : metricDetailModalContent}
      {document.getElementById("vaelor-modal-root")
        ? createPortal(metricInfoModalContent, document.getElementById("vaelor-modal-root")!)
        : metricInfoModalContent}
      {document.getElementById("vaelor-modal-root")
        ? createPortal(timelineModalContent, document.getElementById("vaelor-modal-root")!)
        : timelineModalContent}
    </div>
  );
}
