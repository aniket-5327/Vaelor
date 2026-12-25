import React, { useMemo, useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Moon, Activity, ShieldCheck, ChevronRight, X, Brain, Target, Info, AlertTriangle, AlertCircle, Minus, Check, Dumbbell } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, WorkoutLog } from "../types";
import type { ActiveProtocol } from "../types";

import { resolveAdherenceDay } from "../utils/timeTracker";
import {
  computeRecoveryData,
  computeAdaptiveTargetReview,
  getRecoveryPresentationState,
  CALIBRATION_UNLOCK_COPY,
} from "../utils/recoveryEngine";
import { computeProgressExplanation } from "../utils/progressExplanationEngine";
import { computeProgressDiagnosis } from "../utils/progressDiagnosisEngine";
import { computePersonalizedTrainingIntelligence } from "../utils/trainingEngine";
import { formatPercentage } from "../utils/formatters";
import { TYPE, FONT, NUMERIC } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";
import { ELEVATION, BACKDROP } from "../styles/elevation";
import { badge, type BadgeVariant } from "../styles/badges";
import { button } from "../styles/buttons";
import { SectionHeading } from "./SectionHeading";
import { AmbientPageGlow } from "./AmbientPageGlow";

const CARD_HEADING = `${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary}`;



interface RecoveryScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  workoutLogs?: WorkoutLog[];
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  biomechanics: ActiveProtocol;
}

export function RecoveryScreen({ answers, foodLogs, sleepLogs, weightLogs, workoutLogs = [], onScroll, biomechanics }: RecoveryScreenProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = import.meta.env.DEV && location.pathname.startsWith('/preview-') ? '/preview-' : '/';
  const prefersReducedMotion = useReducedMotion();
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [showTargetReviewModal, setShowTargetReviewModal] = useState(false);
  const [showIntelligenceModal, setShowIntelligenceModal] = useState(false);
  const [showTrainingModal, setShowTrainingModal] = useState(false);
  const [showWarningsInfoModal, setShowWarningsInfoModal] = useState(false);
  type FactorKey = "sleep" | "consistency";
  const [expandedFactor, setExpandedFactor] = useState<FactorKey | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000); // UI updates every min automatically
    return () => clearInterval(interval);
  }, []);

  // Escape key closes any open Recovery bottom-sheet modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showIntelligenceModal) setShowIntelligenceModal(false);
      else if (showTrainingModal) setShowTrainingModal(false);
      else if (showTargetReviewModal) setShowTargetReviewModal(false);
      else if (showWarningsInfoModal) setShowWarningsInfoModal(false);
      else if (expandedFactor) setExpandedFactor(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showIntelligenceModal, showTrainingModal, showTargetReviewModal, showWarningsInfoModal, expandedFactor]);

  const metrics = biomechanics;
  const weightUnit: 'kg' | 'lbs' = answers.weightUnit === 'lbs' ? 'lbs' : 'kg';

  // FIX: Use goal-adjusted targetCalories (Dashboard source of truth), not raw TDEE.
  // TDEE is raw metabolic rate; targetCalories accounts for cut/bulk/recomp strategy.
  const targetCals = metrics.targetCalories;
  const targetPro = metrics.macros.protein.grams;
  const targetCarbs = metrics.macros.carbs.grams;
  const targetFats = metrics.macros.fats.grams;
  const strategy: string = metrics.recommendedStrategy;

  // ============================================================
  // RECOVERY DATA — Core Readiness Engine (v2)
  // 7-day calibration, 4-factor scoring, warning engine
  // ============================================================
  const recoveryData = useMemo(() => {
    // Scoring, calibration, weight-trend, confidence, and warning generation are
    // delegated to the shared engine (single source of truth — see
    // src/utils/recoveryEngine.ts). RecoveryScreen layers its own status-card
    // copy + insight + factors on top, exactly as before.
    const r = computeRecoveryData({
      foodLogs, sleepLogs, weightLogs, currentTime,
      targetCals, targetPro, targetCarbs, targetFats, strategy,
      bodyweightFallback: answers.weight,
    });

    // Unrounded scores preserve the original `< 75` copy thresholds exactly.
    const sleepScore = r.sleepScoreRaw;
    const nutritionScore = r.nutritionScoreRaw;
    const consistencyScore = r.consistencyScoreRaw;
    const weightTrendScore = r.weightTrendScoreRaw;
    const {
      finalScore, isLocked, isStale, calibrationProgressDays, calibrationRequiredDays, warnings,
      totalWarningsCount, hiddenWarningsCount, hasScoreableFactor,
      recentSleep, recentFood, recentWeight,
      hasSleepData, hasFoodData, hasWeightData,
      weeklyWeightDelta, weightTrendDirection,
      avgSleepHours, avgDailyCals, avgDailyPro, avgDailyCarbs, avgDailyFats,
      oneWeekAgoTs, calsByDay, proByDay, sleepByDay, sleepVariance, sleepIssueType, nightsAbove7,
    } = r;

    const loggedDays = r.loggedDays;

    const trainingIntelligence = computePersonalizedTrainingIntelligence({
      workoutLogs,
      answers,
      recoveryData: r,
      strategy,
      targetCalories: targetCals,
      targetProteinGrams: targetPro,
      startTime: oneWeekAgoTs,
      endTimeExclusive: currentTime,
    });

    const review = computeAdaptiveTargetReview(r, strategy, targetCals, trainingIntelligence, weightUnit);

    const progressExplanation = computeProgressExplanation({
      recoveryData: r,
      adaptiveTargetReview: review,
      recommendedStrategy: strategy,
      targetCalories: targetCals,
      targetProteinGrams: targetPro,
      classification: metrics.classification,
      trainingIntelligence,
    });

    const progressDiagnosis = computeProgressDiagnosis({
      recoveryData: r,
      adaptiveTargetReview: review,
      recommendedStrategy: strategy,
      targetCalories: targetCals,
      targetProteinGrams: targetPro,
      classification: metrics.classification,
    });

    return {
      sleepScore: Math.round(sleepScore),
      nutritionScore: Math.round(nutritionScore),
      consistencyScore: Math.round(consistencyScore),
      weightTrendScore: Math.round(weightTrendScore),
      finalScore,
      hasData: loggedDays.size > 0,
      isLocked,
      isStale,
      recentSleep, recentFood, recentWeight, loggedDays,
      warnings,
      totalWarningsCount: totalWarningsCount ?? warnings.length,
      hiddenWarningsCount: hiddenWarningsCount ?? 0,
      hasScoreableFactor: hasScoreableFactor ?? false,
      calibrationProgressDays,
      calibrationRequiredDays,
      hasSleepData, hasFoodData, hasWeightData,
      weeklyWeightDelta,
      weightTrendDirection,
      avgSleepHours,
      avgDailyCals,
      avgDailyPro,
      avgDailyCarbs,
      avgDailyFats,
      oneWeekAgoTs,
      calsByDay,
      proByDay,
      sleepByDay,
      sleepVariance,
      sleepIssueType,
      nightsAbove7,
      review,
      progressExplanation,
      progressDiagnosis,
      trainingIntelligence,
    };
  }, [sleepLogs, foodLogs, weightLogs, workoutLogs, targetCals, targetPro, targetCarbs, targetFats, strategy, currentTime, answers, metrics.classification, weightUnit]);

  const { review, progressExplanation, progressDiagnosis, trainingIntelligence } = recoveryData;
  const hasFreshScore = !recoveryData.isLocked && !recoveryData.isStale && recoveryData.hasScoreableFactor;
  const heroState = getRecoveryPresentationState(recoveryData);

  // Dashboard-style detail + coach insight folded directly into each primary bottom sheet.
  const FACTOR_DETAILS: Record<FactorKey, { title: string; icon: React.ReactNode; rows: { label: string; value: string }[]; summary: string; action: string }> = {
    sleep: {
      title: "Sleep Detail",
      icon: <Moon className="w-4 h-4" />,
      rows: [
        { label: "Status Level", value: hasFreshScore ? formatPercentage(recoveryData.sleepScore) : "--" },
        { label: "Avg Sleep", value: hasFreshScore && recoveryData.avgSleepHours > 0 ? `${recoveryData.avgSleepHours.toFixed(1)} hrs` : "No data" },
        { label: "Nights ≥ 7 hrs", value: hasFreshScore ? `${recoveryData.nightsAbove7}/7` : "--" },
        {
          label: "Primary Factor",
          value: !hasFreshScore
            ? "--"
            : recoveryData.sleepIssueType === "consistency"
            ? `Duration consistency (${recoveryData.sleepVariance.toFixed(1)}h range)`
            : recoveryData.sleepIssueType === "duration"
            ? "Sleep duration"
            : "On target",
        },
      ],
      summary: !hasFreshScore
        ? "Your sleep baseline needs fresh, unlocked tracking data before readiness scoring can evaluate duration consistency."
        : recoveryData.avgSleepHours > 0
        ? `You're averaging ${recoveryData.avgSleepHours.toFixed(1)} hrs across ${recoveryData.sleepByDay ? recoveryData.sleepByDay.size : recoveryData.recentSleep.length} logged night${(recoveryData.sleepByDay ? recoveryData.sleepByDay.size : recoveryData.recentSleep.length) !== 1 ? 's' : ''} (${recoveryData.nightsAbove7}/7 hitting 7+ hrs). ${recoveryData.sleepIssueType === "consistency" ? `Nightly duration varied by a ${recoveryData.sleepVariance.toFixed(1)}h range.` : recoveryData.sleepIssueType === "duration" ? "Shorter duration is limiting your physical recovery." : "Consistent duration is supporting strong recovery."}`
        : "No sleep logged in the last 7 days. Tracking sleep enables accurate readiness scoring.",
      action: hasFreshScore && recoveryData.sleepScore >= 75
        ? "Keep nightly sleep duration steady between 7 and 9 hours."
        : "Aim for at least 7 to 9 hours of sleep tonight to rebuild recovery momentum.",
    },
    consistency: {
      title: "Consistency Detail",
      icon: <ShieldCheck className="w-4 h-4" />,
      rows: [
        { label: "Status Level", value: hasFreshScore ? formatPercentage(recoveryData.consistencyScore) : "--" },
        { label: "Logged Days", value: hasFreshScore ? `${recoveryData.loggedDays.size}/7` : "--" },
        { label: "Sleep Logs", value: recoveryData.hasSleepData ? "Present this week" : "Missing" },
        { label: "Nutrition Logs", value: recoveryData.hasFoodData ? "Present this week" : "Missing" },
      ],
      summary: !hasFreshScore
        ? CALIBRATION_UNLOCK_COPY
        : `You've logged ${recoveryData.loggedDays.size} of the last 7 days (${recoveryData.consistencyScore}% cross-domain consistency). Daily logging keeps your targets responsive to real trends.`,
      action: hasFreshScore && recoveryData.consistencyScore >= 75
        ? "Keep up daily logging across meals, sleep, and workouts."
        : "Log both sleep and meals today to raise signal reliability.",
    },
  };

  // Adaptive-review severity -> DS v2 semantic badge variant & human-readable pill labels.
  const severityBadge: BadgeVariant =
    review.severity === 'GREEN' ? 'success' :
    review.severity === 'AMBER' ? 'warning' :
    review.severity === 'RED' ? 'danger' : 'neutral';
  const severityPill =
    review.severity === 'GREEN' ? 'On Track' :
    review.severity === 'AMBER' ? 'Adjust' :
    review.severity === 'RED' ? 'Action Needed' :
    'Calibrating';
  const severityLabel =
    review.severity === 'GREEN' ? 'No change needed' :
    review.severity === 'AMBER' ? 'Small adjustment recommended' :
    review.severity === 'RED' ? 'Strong adjustment recommended' :
    'Insufficient data';

  const readinessBadgeVariant: BadgeVariant =
    trainingIntelligence.readinessState === 'progress' ? 'success' :
    trainingIntelligence.readinessState === 'reduce_fatigue' ? 'warning' :
    trainingIntelligence.readinessState === 'recover' ? 'danger' :
    'neutral';

  const heroStatus = heroState;
  const heroProgressPct =
    heroState.status === 'optimal' || heroState.status === 'moderate' || heroState.status === 'strained'
      ? Math.min(100, Math.max(0, recoveryData.finalScore))
      : heroState.status === 'calibrating'
      ? Math.round((recoveryData.calibrationProgressDays / recoveryData.calibrationRequiredDays) * 100)
      : 0;
  const hasCalorieDelta = review.recommendedCalories !== review.currentCalories;

  const renderEvidenceIcon = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes('no trend data') || lower.includes('incomplete tracking') || lower.includes('0/28')) {
      return <Minus className={`w-3.5 h-3.5 shrink-0 ${TEXT.disabled}`} />;
    }
    if (lower.includes(': 0%')) {
      return <AlertCircle className={`w-3.5 h-3.5 shrink-0 ${COLOR.warning.text}`} />;
    }
    return <Check className={`w-3.5 h-3.5 shrink-0 ${COLOR.success.text}`} />;
  };

  return (
    <div onScroll={onScroll} className={`@container flex flex-col w-full h-full ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative overflow-y-auto`}>
      <AmbientPageGlow variant="recovery" />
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
            Recovery
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className={`${TYPE.body.secondary} mt-1.5`}
          >
            Track recovery, sleep, and training readiness.
          </motion.p>
        </div>

        {/* Recovery Score + Warnings/Calibration: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-6 items-start">

        {/* SECTION 1: Recovery Score Hero Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 sm:p-6 space-y-5 relative overflow-hidden`}
        >
          {/* Subtle top-edge status accent bar */}
          <div className={`absolute inset-x-0 top-0 h-[2px] pointer-events-none z-20 transition-colors duration-500 ${heroStatus.topBarClass}`} />
          {/* Subtle downward gradient bleed from top edge */}
          <div className={`absolute inset-x-0 top-0 h-28 pointer-events-none z-10 opacity-35 transition-opacity duration-500 bg-gradient-to-b ${heroStatus.bleedClass}`} />

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className={CARD_HEADING}>
                Recovery Score
              </span>
              <span className={`${badge(heroStatus.badgeVariant)} shrink-0`}>
                {heroStatus.label}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center py-2">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[var(--ring-ambient)] to-transparent blur-xl pointer-events-none" />
                <svg width="176" height="176" viewBox="0 0 176 176" className="overflow-visible transform -rotate-90">
                  <circle cx="88" cy="88" r="84" fill="none" stroke="var(--ring-hairline)" strokeWidth="1" />
                  <circle cx="88" cy="88" r="76" fill="none" stroke="var(--ring-track)" strokeWidth="8" />
                  <motion.circle
                    cx="88" cy="88" r="76"
                    fill="none"
                    stroke={heroStatus.ringStroke}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={477}
                    initial={prefersReducedMotion ? false : { strokeDashoffset: 477 }}
                    animate={{ strokeDashoffset: 477 - ((heroProgressPct / 100) * 477) }}
                    transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.85, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                    style={{ filter: heroStatus.ringGlow }}
                  />
                  <circle cx="88" cy="88" r="68" fill="none" stroke="var(--ring-hairline-strong)" strokeWidth="1" />
                  <defs>
                    {/* DS v2: calibration progress ring keeps indigo gradient */}
                    <linearGradient id="premiumRecoveryGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" style={{ stopColor: "var(--ring-gradient-intelligence-1)" }} />
                      <stop offset="50%" style={{ stopColor: "var(--ring-gradient-intelligence-2)" }} />
                      <stop offset="100%" style={{ stopColor: "var(--ring-gradient-intelligence-3)" }} />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={NUMERIC.hero}>
                    {heroStatus.displayScore}
                  </span>
                </div>
              </div>
              <p className={`${TYPE.body.secondary} text-center max-w-xs mx-auto mt-4`}>
                {heroStatus.status === 'stale'
                  ? "Your logging has paused for over 14 days, so this score is on hold. Log sleep and meals again to refresh it."
                  : heroStatus.status === 'needs_data'
                  ? CALIBRATION_UNLOCK_COPY
                  : "Measures sleep quality, nutrition, logging consistency, and daily readiness."}
              </p>
            </div>
          </div>
        </motion.div>

        <div className="flex flex-col gap-6">

        {/* SECTION 2: Calibration State (shown while locked) */}
        {recoveryData.isLocked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col gap-3"
          >
            {/* Main calibration card */}
            <div className={`p-5 ${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} flex flex-col gap-4 relative overflow-hidden`}>
              {/* Header row */}
              <div className="flex items-center justify-between gap-2">
                <span className={`${badge("warning")} shrink-0`}>
                  <span className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.warning.solid} animate-pulse`} />
                  Learning Your Baseline
                </span>
                <span className={`${TYPE.body.secondary} tabular-nums`}>
                  {recoveryData.calibrationProgressDays}/7 days logged
                </span>
              </div>

              {/* Day counter */}
              <div className="flex flex-col gap-1">
                <span className={NUMERIC.secondary}>
                  Day {recoveryData.calibrationProgressDays} of {recoveryData.calibrationRequiredDays}
                </span>
                <span className={TYPE.body.secondary}>
                  {recoveryData.calibrationProgressDays <= 2
                    ? "Building initial baseline. Track sleep and nutrition daily."
                    : recoveryData.calibrationProgressDays <= 4
                    ? "Baseline forming. Sleep patterns becoming clear."
                    : recoveryData.calibrationProgressDays <= 6
                    ? "Almost calibrated. Full recovery precision unlocks soon."
                    : "Baseline established."}
                </span>
              </div>

              {/* 7-Segment Progress Bar */}
              <div className="grid grid-cols-7 gap-1.5 w-full">
                {Array.from({ length: 7 }).map((_, i) => {
                  const isFilled = i < recoveryData.calibrationProgressDays;
                  return (
                    <div
                      key={i}
                      className={`h-1.5 ${RADIUS.full} transition-[background-color,border-color] duration-300 ease-out ${
                        isFilled
                          ? "bg-[var(--color-warning)]"
                          : `${SURFACE.subtle} border ${BORDER.hairline}`
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Data collection counts */}
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  label: 'Sleep',
                  value: new Set(recoveryData.recentSleep.map(s => resolveAdherenceDay(s))).size,
                  icon: <Moon className={`w-4 h-4 ${TEXT.primary}`} />
                },
                {
                  label: 'Nutrition',
                  value: recoveryData.calsByDay.size,
                  icon: <Activity className={`w-4 h-4 ${TEXT.primary}`} />
                },
                {
                  label: 'Weight',
                  value: new Set(recoveryData.recentWeight.map(w => resolveAdherenceDay(w))).size,
                  icon: <ShieldCheck className={`w-4 h-4 ${TEXT.primary}`} />
                }
              ].map((item, i) => (
                <div key={i} className={`p-4 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col gap-1.5 items-center text-center`}>
                  {item.icon}
                  <span className={NUMERIC.compact}>{item.value}</span>
                  <div className="flex flex-col items-center">
                    <span className={TYPE.body.secondary}>{item.label}</span>
                    <span className={`text-xs ${TEXT.tertiary}`}>days</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Early Insights — shown only once some data exists */}
            {recoveryData.hasData && (recoveryData.hasSleepData || recoveryData.hasFoodData) && (
              <div className={`p-4 ${CARD_RADIUS} border ${BORDER.hairline} ${SURFACE.subtle} flex flex-col gap-3`}>
                <span className={TYPE.label}>Early Insights</span>
                <div className="flex flex-col gap-2">
                  {recoveryData.hasSleepData && recoveryData.avgSleepHours > 0 && (
                    <div className="flex items-center justify-between">
                      <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Avg Sleep</span>
                      <span className={`${FONT.body} text-sm font-medium ${TEXT.primary} tabular-nums`}>
                        {recoveryData.avgSleepHours.toFixed(1)} hrs
                      </span>
                    </div>
                  )}
                  {recoveryData.hasFoodData && recoveryData.avgDailyPro > 0 && (
                    <div className="flex items-center justify-between">
                      <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Avg Protein</span>
                      <span className={`${FONT.body} text-sm font-medium ${TEXT.primary} tabular-nums`}>
                        {Math.round(recoveryData.avgDailyPro)}g
                      </span>
                    </div>
                  )}
                  {recoveryData.hasFoodData && recoveryData.avgDailyCals > 0 && (
                    <div className="flex items-center justify-between">
                      <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Avg Calories</span>
                      <span className={`${FONT.body} text-sm font-medium ${TEXT.primary} tabular-nums`}>
                        {Math.round(recoveryData.avgDailyCals)} kcal
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Explanation */}
            <div className={`p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle}`}>
              <p className={TYPE.body.secondary}>
                {CALIBRATION_UNLOCK_COPY}
              </p>
            </div>
          </motion.div>
        )}

        {/* SECTION: Active Physiological Warnings */}
        {hasFreshScore && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <SectionHeading asTitle variant="neutral">
                Active Recovery Warnings
              </SectionHeading>
              <button
                type="button"
                aria-label="What data powers these warnings?"
                onClick={() => setShowWarningsInfoModal(true)}
                className={`${button("secondary", "sm")} gap-1.5 shrink-0`}
              >
                <Info className="w-3.5 h-3.5" />
                <span>Info</span>
              </button>
            </div>
            {recoveryData.warnings.length === 0 ? (
              <div className={`p-4 ${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} flex items-center gap-2.5`}>
                <Check className={`w-4 h-4 shrink-0 ${COLOR.success.text}`} />
                <span className={TYPE.body.secondary}>
                  No active warnings — monitored markers are within expected ranges.
                </span>
              </div>
            ) : (
            <div className="flex flex-col gap-3">
              {recoveryData.warnings.map((w, idx) => {
                const isCritical = w.severity === "critical";
                return (
                  <div
                    key={idx}
                    className={`p-4 ${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} flex items-start gap-3 relative overflow-hidden`}
                  >
                    <div className={`absolute inset-x-0 top-0 h-[2px] pointer-events-none ${isCritical ? "bg-[var(--color-danger-border)]" : "bg-[var(--color-warning-border)]"}`} />
                    <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${isCritical ? COLOR.danger.text : COLOR.warning.text}`} />
                    <div className="flex flex-col gap-1 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className={`${CARD_HEADING} truncate`}>
                          {w.title || (isCritical ? "Critical Alert" : "Adherence Drift")}
                        </span>
                        <span className={badge(isCritical ? "danger" : "warning")}>
                          {isCritical ? "Critical" : "Warning"}
                        </span>
                      </div>
                      <p className={TYPE.body.secondary}>
                        {w.message}
                      </p>
                      {w.action && (
                        <div className={`mt-2 pt-2 border-t ${BORDER.hairline} flex items-start gap-1.5`}>
                          <span className={`text-xs font-semibold tracking-[0.06em] uppercase shrink-0 ${isCritical ? COLOR.danger.text : COLOR.warning.text}`}>
                            Action:
                          </span>
                          <span className={`text-xs ${TEXT.primary} leading-relaxed`}>
                            {w.action}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {recoveryData.hiddenWarningsCount > 0 && (
                <p className={`text-xs ${TEXT.tertiary} text-right tabular-nums`}>
                  +{recoveryData.hiddenWarningsCount} more warning{recoveryData.hiddenWarningsCount === 1 ? "" : "s"} hidden (showing top 3)
                </p>
              )}
            </div>
            )}
          </motion.div>
        )}

        {/* Sleep Engine + Consistency — aligned to Dashboard diagnostic cards */}
        <div className="grid grid-cols-2 gap-3 @[768px]:max-w-xs">
          {([
            { key: "sleep" as FactorKey, label: "Sleep", sublabel: "Quality", score: recoveryData.sleepScore, icon: <Moon className={`w-4 h-4 ${TEXT.primary} shrink-0`} /> },
            { key: "consistency" as FactorKey, label: "Consistency", sublabel: "Adherence", score: recoveryData.consistencyScore, icon: <ShieldCheck className={`w-4 h-4 ${TEXT.primary} shrink-0`} /> }
          ]).map((factor) => (
            <button
              key={factor.key}
              type="button"
              onClick={() => setExpandedFactor(factor.key)}
              className={`p-4 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)] transition-[transform,background-color,border-color] duration-150 ease-out relative group text-left w-full active:scale-[0.99]`}
            >
              <div className="flex items-center gap-1.5">
                {factor.icon}
                <span className={`${TYPE.label} whitespace-nowrap block`}>{factor.label}</span>
              </div>
              <div className="space-y-1 mt-2">
                <span className={`${NUMERIC.compact} block`}>
                  {hasFreshScore ? formatPercentage(factor.score) : '--'}
                </span>
                <div className="flex items-center justify-between gap-1 pt-0.5">
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>{factor.sublabel}</span>
                  <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${TEXT.tertiary}`} />
                </div>
              </div>
            </button>
          ))}
        </div>

        </div>

        </div>

        {/* SECTION 3: RECOVERY INSIGHTS (FULL WIDTH ACTION BUTTONS) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col gap-3"
        >
          <SectionHeading asTitle variant="neutral">
            Recovery Insights
          </SectionHeading>

          {/* Primary Limiter — single entry point for Progress Explanation & Calorie↔Weight */}
          {hasFreshScore && (
            <button
              onClick={() => setShowIntelligenceModal(true)}
              className={`w-full p-4 ${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} hover:bg-[var(--color-intelligence-tint)] hover:border-[var(--color-intelligence-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[transform,background-color,border-color] duration-150 flex items-center gap-3 text-left group active:scale-[0.99]`}
            >
              <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
                <Brain className={`w-4 h-4 ${COLOR.intelligence.text}`} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className={`${FONT.body} text-sm font-semibold ${TEXT.primary} truncate`}>Primary Limiter</span>
                  <span className={`${badge("neutral")} shrink-0`}>
                    {progressExplanation.primaryDriver}
                  </span>
                </div>
                <span className={TYPE.body.secondary}>Primary limiter &amp; progress analysis</span>
              </div>
              <ChevronRight className={`w-4 h-4 ${COLOR.intelligence.text} group-hover:translate-x-0.5 transition-transform shrink-0`} />
            </button>
          )}

          {/* Training & Readiness — opens Training & Readiness modal */}
          <button
            onClick={() => setShowTrainingModal(true)}
            className={`w-full p-4 ${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} hover:bg-[var(--color-intelligence-tint)] hover:border-[var(--color-intelligence-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[transform,background-color,border-color] duration-150 flex items-center gap-3 text-left group active:scale-[0.99]`}
          >
            <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
              <Dumbbell className={`w-4 h-4 ${COLOR.intelligence.text}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={`${FONT.body} text-sm font-semibold ${TEXT.primary} truncate`}>Training &amp; Readiness</span>
                <span className={`${badge(readinessBadgeVariant)} shrink-0`}>
                  {trainingIntelligence.readinessLabel ?? 'Calibrate'}
                </span>
              </div>
              <span className={TYPE.body.secondary}>
                {trainingIntelligence.headline ?? 'Awaiting workout logs to assess training readiness'}
              </span>
            </div>
            <ChevronRight className={`w-4 h-4 ${COLOR.intelligence.text} group-hover:translate-x-0.5 transition-transform shrink-0`} />
          </button>

          {/* Adaptive Target — opens Adaptive Target Review modal */}
          <button
            onClick={() => setShowTargetReviewModal(true)}
            className={`w-full p-4 ${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} hover:bg-[var(--color-intelligence-tint)] hover:border-[var(--color-intelligence-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[transform,background-color,border-color] duration-150 flex items-center gap-3 text-left group active:scale-[0.99]`}
          >
            <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
              <Target className={`w-4 h-4 ${COLOR.intelligence.text}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={`${FONT.body} text-sm font-semibold ${TEXT.primary} truncate`}>Adaptive Target</span>
                <span className={`${badge(severityBadge)} shrink-0`}>
                  {severityPill}
                </span>
              </div>
              <span className={TYPE.body.secondary}>{severityLabel}</span>
            </div>
            <ChevronRight className={`w-4 h-4 ${COLOR.intelligence.text} group-hover:translate-x-0.5 transition-transform shrink-0`} />
          </button>
        </motion.div>

      </div>

      {/* Recovery Intelligence Modal — Section 1 (Phase 5A) + Section 2 (Phase 5B) */}
      <AnimatePresence>
        {showIntelligenceModal && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setShowIntelligenceModal(false)}
              className={`fixed inset-0 ${BACKDROP.scrim} z-[100]`}
            />

            {/* Bottom-Sheet Panel */}
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-3 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col ${FONT.body} overflow-hidden`}
            >
              {/* Header */}
              <div className={`shrink-0 ${BACKGROUND.surface} pt-4 px-5 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10`}>
                <div className="flex items-center gap-2">
                  <Brain className={`w-4 h-4 ${TEXT.primary}`} />
                  <span className={CARD_HEADING}>
                    Recovery Bottleneck
                  </span>
                </div>
                <button
                  onClick={() => setShowIntelligenceModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:text-[var(--text-primary)] transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-5 flex-1 overflow-y-auto space-y-6 no-scrollbar">

                {/* Section 1 — Primary Limiter (Phase 5A) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className={TYPE.label}>Primary Limiter</h3>
                    <span className={badge(progressExplanation.confidence === 'High' ? 'success' : progressExplanation.confidence === 'Medium' ? 'warning' : 'neutral')}>
                      {progressExplanation.confidence} confidence
                    </span>
                  </div>
                  <h2 className={`${TYPE.heading.section} leading-snug`}>{progressExplanation.primaryDriver}</h2>
                  <p className={`${TYPE.body.secondary} leading-relaxed`}>{progressExplanation.explanation}</p>
                </div>

                {/* Section 2 — Calorie ↔ Weight Analysis (Phase 5B) */}
                <div className={`space-y-3 border-t ${BORDER.hairline} pt-5`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className={TYPE.label}>Calorie ↔ Weight Analysis</h3>
                    <span className={badge(progressDiagnosis.confidence === 'High' ? 'success' : progressDiagnosis.confidence === 'Medium' ? 'warning' : 'neutral')}>
                      {progressDiagnosis.confidence} confidence
                    </span>
                  </div>
                  <h2 className={`${TYPE.heading.section} leading-snug`}>{progressDiagnosis.diagnosis}</h2>
                  <p className={`${FONT.body} font-normal text-xs leading-relaxed ${TEXT.primary}`}>
                    {progressDiagnosis.what} {progressDiagnosis.why}
                  </p>
                  <div className={`p-4 ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} space-y-2`}>
                    <div className="flex items-start gap-1.5">
                      <span className={`text-xs font-semibold uppercase tracking-[0.06em] ${TEXT.tertiary} shrink-0`}>Context:</span>
                      <span className={`${FONT.body} text-xs ${TEXT.secondary} leading-relaxed`}>{progressDiagnosis.signal}</span>
                    </div>
                    {progressDiagnosis.action && (
                      <div className={`flex items-start gap-1.5 pt-2 border-t ${BORDER.hairline}`}>
                        <span className={`text-xs font-semibold uppercase tracking-[0.06em] ${COLOR.intelligence.text} shrink-0`}>Action:</span>
                        <span className={`${FONT.body} text-xs ${TEXT.primary} font-medium leading-relaxed`}>{progressDiagnosis.action}</span>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Action Button at bottom of modal */}
              <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                <button
                  onClick={() => setShowIntelligenceModal(false)}
                  className={`${button('secondary')} w-full`}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Training & Readiness Modal */}
      <AnimatePresence>
        {showTrainingModal && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setShowTrainingModal(false)}
              className={`fixed inset-0 ${BACKDROP.scrim} z-[100]`}
            />

            {/* Bottom-Sheet Panel */}
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-3 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col ${FONT.body} overflow-hidden`}
            >
              {/* Header */}
              <div className={`shrink-0 ${BACKGROUND.surface} pt-4 px-5 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10`}>
                <div className="flex items-center gap-2">
                  <Dumbbell className={`w-4 h-4 ${TEXT.primary}`} />
                  <span className={CARD_HEADING}>
                    Training &amp; Readiness
                  </span>
                </div>
                <button
                  onClick={() => setShowTrainingModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:text-[var(--text-primary)] transition-colors`}
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-5 flex-1 overflow-y-auto space-y-6 no-scrollbar">

                {/* Readiness State Hero */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className={badge(readinessBadgeVariant)}>
                      {trainingIntelligence.readinessLabel ?? 'Calibrate'}
                    </span>
                  </div>
                  <h2 className={`${TYPE.heading.section} leading-snug`}>
                    {trainingIntelligence.headline ?? 'Training & Readiness Evaluation'}
                  </h2>
                </div>

                {/* Primary Recommended Action */}
                <div className={`p-4 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.default} flex flex-col gap-1.5`}>
                  <span className={TYPE.label}>
                    Training Focus
                  </span>
                  <p className={`${FONT.body} text-xs font-semibold ${TEXT.primary} leading-relaxed`}>
                    {trainingIntelligence.recommendedAction ?? trainingIntelligence.topTrainingAction}
                  </p>
                </div>

                {/* Why Vaelor Selected It */}
                <div className={`space-y-1.5 border-t ${BORDER.hairline} pt-4`}>
                  <span className={TYPE.label}>Why Vaelor Selected This</span>
                  <p className={`${FONT.body} text-xs ${TEXT.secondary} leading-relaxed`}>
                    {trainingIntelligence.readinessReason ?? trainingIntelligence.stimulusSummary}
                  </p>
                </div>

                {/* Supporting Context Grid */}
                <div className={`space-y-2.5 border-t ${BORDER.hairline} pt-4`}>
                  <span className={TYPE.label}>Supporting Context</span>
                  <div className="grid grid-cols-1 @[480px]:grid-cols-2 gap-3">
                    {/* Training Demand */}
                    <div className={`p-4 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1`}>
                      <span className={TYPE.label}>Training Demand</span>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary} capitalize`}>
                          {trainingIntelligence.trainingDemandLevel ?? 'Unknown'}
                        </span>
                        <span className={`${TEXT.tertiary} text-xs tabular-nums`}>
                          {trainingIntelligence.totalSetsPerformed} sets ({trainingIntelligence.avgSetsPerSession}/session)
                        </span>
                      </div>
                      <p className={`${TYPE.body.secondary} mt-0.5`}>
                        {trainingIntelligence.trainingDemandInterpretation ?? trainingIntelligence.volumeExplanation}
                      </p>
                    </div>

                    {/* Progression Trend */}
                    <div className={`p-4 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1`}>
                      <span className={TYPE.label}>Progression Trend</span>
                      <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary} capitalize`}>
                        {(!trainingIntelligence.progressionType || trainingIntelligence.progressionType === 'flat' || trainingIntelligence.progressionType === 'inconclusive')
                          ? 'Flat / Inconclusive'
                          : trainingIntelligence.progressionType.replace('_', ' ')}
                      </span>
                      <p className={`${TYPE.body.secondary} mt-0.5`}>
                        {trainingIntelligence.progressionInterpretation ?? trainingIntelligence.progressionExplanation}
                      </p>
                    </div>

                    {/* Nutrition Support */}
                    <div className={`p-4 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1`}>
                      <span className={TYPE.label}>Nutrition Support</span>
                      <span className={`${FONT.body} text-xs font-semibold ${
                        trainingIntelligence.nutritionSupport === 'adequate' ? `${COLOR.success.text} capitalize` :
                        trainingIntelligence.nutritionSupport === 'inadequate' ? `${COLOR.warning.text} capitalize` : TEXT.tertiary
                      }`}>
                        {!trainingIntelligence.nutritionSupport || trainingIntelligence.nutritionSupport === 'unknown'
                          ? 'No food logs this week yet'
                          : trainingIntelligence.nutritionSupport}
                      </span>
                      <p className={`${TYPE.body.secondary} mt-0.5`}>
                        {trainingIntelligence.nutritionSupportInterpretation ?? 'Log meals this week to evaluate nutrition support.'}
                      </p>
                    </div>

                    {/* Cadence & Decision Confidence */}
                    <div className={`p-4 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={TYPE.label}>Observed Cadence</span>
                        {trainingIntelligence.decisionConfidence &&
                          trainingIntelligence.decisionConfidence !== trainingIntelligence.confidence && (
                            <span className={badge(trainingIntelligence.decisionConfidence === 'Low' ? 'warning' : 'neutral')}>
                              Decision: {trainingIntelligence.decisionConfidence}
                            </span>
                          )}
                      </div>
                      <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary}`}>
                        {trainingIntelligence.cadenceEvidence ?? trainingIntelligence.frequencyDisplay}
                      </span>
                      <p className={`${TYPE.body.secondary} mt-0.5`}>
                        {trainingIntelligence.confidenceReason}
                      </p>
                    </div>
                  </div>
                </div>

              </div>

              {/* Action Button at bottom of modal */}
              <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                <button
                  onClick={() => setShowTrainingModal(false)}
                  className={`${button('secondary')} w-full`}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTargetReviewModal && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setShowTargetReviewModal(false)}
              className={`fixed inset-0 ${BACKDROP.scrim} z-[100]`}
            />

            {/* Bottom-Sheet Panel */}
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-3 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col ${FONT.body} overflow-hidden`}
            >
              {/* Header */}
              <div className={`shrink-0 ${BACKGROUND.surface} pt-4 px-5 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10`}>
                <div className="flex items-center gap-2">
                  <Activity className={`w-4 h-4 ${TEXT.primary}`} />
                  <span className={CARD_HEADING}>
                    Adaptive Target Review
                  </span>
                </div>
                <button
                  onClick={() => setShowTargetReviewModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:text-[var(--text-primary)] transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-5 flex-1 overflow-y-auto space-y-6 no-scrollbar">

                {/* Severity Badge / Verdict */}
                <div className="flex flex-col gap-2">
                  <span className={badge(severityBadge)}>{severityLabel}</span>
                  <h2 className={`${TYPE.heading.section} leading-snug`}>
                    {review.verdict}
                  </h2>
                </div>

                {/* Caloric target recommendation & expected impact */}
                <div className={`grid grid-cols-2 gap-4 border-t ${BORDER.hairline} pt-5`}>
                  <div className="flex flex-col gap-1">
                    <span className={TYPE.label}>
                      Recommendation
                    </span>
                    <span className={`text-base font-semibold tracking-tight ${FONT.body} ${
                      hasCalorieDelta ? COLOR.success.text : TEXT.primary
                    }`}>
                      {review.recommendationText}
                    </span>
                    {hasCalorieDelta && (
                      <span className={`${TYPE.body.secondary} tabular-nums`}>
                        Adjust from {review.currentCalories} kcal ({review.recommendedCalories > review.currentCalories ? `+${review.recommendedCalories - review.currentCalories}` : review.recommendedCalories - review.currentCalories} kcal)
                      </span>
                    )}
                  </div>
                  <div className={`flex flex-col gap-1 border-l ${BORDER.hairline} pl-4`}>
                    <span className={TYPE.label}>
                      Expected Impact
                    </span>
                    <span className={`${FONT.body} text-xs font-medium ${TEXT.primary} leading-relaxed`}>
                      {review.expectedImpactText}
                    </span>
                  </div>
                </div>

                {/* Why Vaelor Recommends This (Real Evidence) */}
                <div className={`space-y-3 border-t ${BORDER.hairline} pt-5`}>
                  <h3 className={TYPE.label}>
                    Why Vaelor Recommends This
                  </h3>
                  <div className={`${BACKGROUND.raised} border ${BORDER.hairline} ${RADIUS.md} ${LAYOUT.cardPaddingCompact} space-y-2`}>
                    {[
                      review.evidenceWeightTrend,
                      review.evidenceCalorieAdherence,
                      review.evidenceRecoveryScore,
                      review.evidenceLoggedDays,
                      review.evidenceTrainingLoad,
                    ]
                      .filter((line): line is string => Boolean(line))
                      .map((line) => (
                        <div key={line} className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                          {renderEvidenceIcon(line)}
                          <span>{line}</span>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Verdict Explanation / Coaching Insight */}
                <div className={`space-y-2 ${FONT.body} text-xs ${TEXT.secondary} leading-relaxed`}>
                  <span className={`block ${TYPE.label}`}>
                    Coaching Assessment
                  </span>
                  <p>{review.reasonText}</p>
                </div>

              </div>

              {/* Action Button(s) at bottom of modal */}
              <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                {review.isAvailable && hasCalorieDelta && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowTargetReviewModal(false);
                      navigate(`${basePath}dashboard`);
                    }}
                    className={`${button('primary')} flex-1`}
                  >
                    Adjust in Dashboard
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowTargetReviewModal(false)}
                  className={`${button('secondary')} ${review.isAvailable && hasCalorieDelta ? 'shrink-0 px-5' : 'w-full'}`}
                >
                  Close Review
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Active Physiological Warnings — info modal (Part 3) */}
      <AnimatePresence>
        {showWarningsInfoModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setShowWarningsInfoModal(false)}
              className={`fixed inset-0 ${BACKDROP.scrim} z-[100]`}
            />
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-3 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col ${FONT.body} overflow-hidden`}
            >
              <div className={`shrink-0 ${BACKGROUND.surface} pt-4 px-5 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10`}>
                <div className="flex items-center gap-2">
                  <Info className={`w-4 h-4 ${TEXT.primary}`} />
                  <span className={CARD_HEADING}>
                    Active Recovery Warnings
                  </span>
                </div>
                <button
                  onClick={() => setShowWarningsInfoModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:text-[var(--text-primary)] transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 flex-1 overflow-y-auto space-y-4 no-scrollbar">
                <div className="space-y-1.5">
                  <span className={`${FONT.body} text-xs font-semibold ${COLOR.warning.text}`}>
                    About Recovery Alerts
                  </span>
                  <p className={`${TYPE.body.base} leading-relaxed`}>
                    Alerts trigger when logged sleep, intake, or bodyweight trends diverge from your targets or established recovery thresholds.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className={`${FONT.body} text-xs font-semibold ${COLOR.warning.text}`}>
                    Unlock Requirements
                  </span>
                  <p className={`${TYPE.body.base} leading-relaxed`}>
                    {CALIBRATION_UNLOCK_COPY}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className={`${FONT.body} text-xs font-semibold ${COLOR.warning.text}`}>
                    Current Status
                  </span>
                  <p className={`${TYPE.body.base} leading-relaxed tabular-nums`}>
                    {recoveryData.warnings.length === 0
                      ? "No active recovery alerts. Monitored markers are tracking within expected ranges."
                      : `Showing ${recoveryData.warnings.length} of ${recoveryData.totalWarningsCount} active alert${recoveryData.totalWarningsCount === 1 ? "" : "s"}. Review each card for specific actions.`}
                  </p>
                </div>
              </div>

              <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                <button
                  onClick={() => setShowWarningsInfoModal(false)}
                  className={`${button('secondary')} w-full`}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Sleep Engine / Consistency — detail modal (Dashboard-style expand) */}
      <AnimatePresence>
        {expandedFactor && (expandedFactor === "sleep" || expandedFactor === "consistency") && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setExpandedFactor(null)}
              className={`fixed inset-0 ${BACKDROP.scrim} z-[100]`}
            />
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-3 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col ${FONT.body} overflow-hidden`}
            >
              <div className={`shrink-0 ${BACKGROUND.surface} pt-4 px-5 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10`}>
                <div className={`flex items-center gap-2 ${TEXT.primary}`}>
                  {FACTOR_DETAILS[expandedFactor].icon}
                  <span className={CARD_HEADING}>
                    {FACTOR_DETAILS[expandedFactor].title}
                  </span>
                </div>
                <button
                  onClick={() => setExpandedFactor(null)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:text-[var(--text-primary)] transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 flex-1 overflow-y-auto space-y-4 no-scrollbar">
                <div className="grid grid-cols-2 gap-3">
                  {FACTOR_DETAILS[expandedFactor].rows.map((row) => (
                    <div key={row.label} className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                      <span className={TYPE.label}>{row.label}</span>
                      <span className={`block mt-1 tabular-nums ${TYPE.body.emphasis}`}>{row.value}</span>
                    </div>
                  ))}
                </div>
                <div className={`space-y-1.5 border-t ${BORDER.hairline} pt-4`}>
                  <span className={`${FONT.body} text-xs font-semibold ${COLOR.intelligence.text}`}>
                    What Vaelor Sees
                  </span>
                  <p className={`${TYPE.body.base} leading-relaxed`}>
                    {FACTOR_DETAILS[expandedFactor].summary}
                  </p>
                </div>
                <div className={`space-y-1.5 border-t ${BORDER.hairline} pt-4`}>
                  <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary}`}>
                    Next Step
                  </span>
                  <p className={`${TYPE.body.secondary} leading-relaxed`}>
                    {FACTOR_DETAILS[expandedFactor].action}
                  </p>
                </div>
              </div>

              <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                <button
                  onClick={() => setExpandedFactor(null)}
                  className={`${button('secondary')} w-full`}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
