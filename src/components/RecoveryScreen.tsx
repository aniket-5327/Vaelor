import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Moon, Activity, ShieldCheck, ChevronRight, X, Brain, Target, Info, AlertTriangle, Dumbbell } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, WorkoutLog } from "../types";
import type { ActiveProtocol } from "../types";

import { resolveAdherenceDay } from "../utils/timeTracker";
import { computeRecoveryData, computeAdaptiveTargetReview } from "../utils/recoveryEngine";
import { computeProgressExplanation } from "../utils/progressExplanationEngine";
import { computeProgressDiagnosis } from "../utils/progressDiagnosisEngine";
import { computePersonalizedTrainingIntelligence } from "../utils/trainingEngine";
import { formatPercentage } from "../utils/formatters";
import { TYPE, FONT } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";
import { ELEVATION, BACKDROP } from "../styles/elevation";
import { badge, type BadgeVariant } from "../styles/badges";
import { button } from "../styles/buttons";
import { SectionHeading } from "./SectionHeading";
import { AmbientPageGlow } from "./AmbientPageGlow";
import { MetricNumber } from "./MetricNumber";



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
  const prefersReducedMotion = useReducedMotion();
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [showTargetReviewModal, setShowTargetReviewModal] = useState(false);
  const [showIntelligenceModal, setShowIntelligenceModal] = useState(false);
  const [showTrainingModal, setShowTrainingModal] = useState(false);
  const [showWarningsInfoModal, setShowWarningsInfoModal] = useState(false);
  // Dashboard-style expand/info system for Recovery metrics.
  type FactorKey = "sleep" | "consistency" | "primaryLimiter" | "trainingReadiness" | "adaptiveTarget";
  const [expandedFactor, setExpandedFactor] = useState<FactorKey | null>(null);
  const [infoFactor, setInfoFactor] = useState<FactorKey | null>(null);
  const openFactorInfo = (key: FactorKey, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    setInfoFactor(key);
  };

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000); // UI updates every min automatically
    return () => clearInterval(interval);
  }, []);

  const metrics = biomechanics;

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
      recentSleep, recentFood, recentWeight,
      hasSleepData, hasFoodData, hasWeightData,
      weeklyWeightDelta, weightTrendDirection,
      avgSleepHours, avgDailyCals, avgDailyPro, avgDailyCarbs, avgDailyFats,
      oneWeekAgoTs, calsByDay, proByDay, sleepVariance, sleepIssueType, nightsAbove7,
    } = r;

    const loggedDays = r.loggedDays;

    const factors = [
      { name: 'sleep', score: sleepScore, label: 'sleep duration' },
      { name: 'nutrition', score: nutritionScore, label: 'nutritional adherence' },
      { name: 'consistency', score: consistencyScore, label: 'tracking consistency' },
      { name: 'weightTrend', score: weightTrendScore, label: 'weight trend alignment' }
    ];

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

    const review = computeAdaptiveTargetReview(r, strategy, targetCals, trainingIntelligence);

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
      calibrationProgressDays,
      calibrationRequiredDays,
      hasSleepData, hasFoodData, hasWeightData,
      weeklyWeightDelta,
      weightTrendDirection,
      factors,
      avgSleepHours,
      avgDailyCals,
      avgDailyPro,
      avgDailyCarbs,
      avgDailyFats,
      oneWeekAgoTs,
      calsByDay,
      proByDay,
      sleepVariance,
      sleepIssueType,
      nightsAbove7,
      review,
      progressExplanation,
      progressDiagnosis,
      trainingIntelligence,
    };
  }, [sleepLogs, foodLogs, weightLogs, workoutLogs, targetCals, targetPro, targetCarbs, targetFats, strategy, currentTime, answers.weight, answers]);

  const { review, progressExplanation, progressDiagnosis, trainingIntelligence } = recoveryData;

  // Dashboard-style detail content for the Sleep Engine + Consistency cards.
  const FACTOR_DETAILS: Record<"sleep" | "consistency", { title: string; icon: React.ReactNode; rows: { label: string; value: string }[] }> = {
    sleep: {
      title: "Sleep Detail",
      icon: <Moon className="w-4 h-4" />,
      rows: [
        { label: "Status Level", value: !recoveryData.isLocked ? formatPercentage(recoveryData.sleepScore) : "--" },
        { label: "Avg Sleep", value: recoveryData.avgSleepHours > 0 ? `${recoveryData.avgSleepHours.toFixed(1)} hrs` : "No data" },
        { label: "Nights ≥ 7 hrs", value: `${recoveryData.nightsAbove7}/7` },
        { label: "Primary Factor", value: recoveryData.sleepIssueType === "consistency" ? "Schedule consistency" : recoveryData.sleepIssueType === "duration" ? "Sleep duration" : "On target" },
      ],
    },
    consistency: {
      title: "Consistency Detail",
      icon: <ShieldCheck className="w-4 h-4" />,
      rows: [
        { label: "Status Level", value: !recoveryData.isLocked ? formatPercentage(recoveryData.consistencyScore) : "--" },
        { label: "Logged Days", value: `${recoveryData.loggedDays.size}/7` },
        { label: "Sleep Logs", value: recoveryData.hasSleepData ? "Present this week" : "Missing" },
        { label: "Nutrition Logs", value: recoveryData.hasFoodData ? "Present this week" : "Missing" },
      ],
    },
  };

  // Dynamic coach info content grounded in active user data
  interface FactorInsight {
    title: string;
    icon: React.ReactNode;
    summary: string;
    action: string;
  }

  const getDynamicInfoData = (key: FactorKey): FactorInsight => {
    switch (key) {
      case "sleep":
        return {
          title: "Sleep Readiness",
          icon: <Moon className="w-4 h-4" />,
          summary: recoveryData.isLocked
            ? "Your sleep baseline is learning while initial tracking data builds."
            : recoveryData.avgSleepHours > 0
            ? `You're averaging ${recoveryData.avgSleepHours.toFixed(1)} hrs across ${recoveryData.recentSleep.length} logged night${recoveryData.recentSleep.length !== 1 ? 's' : ''} (${recoveryData.nightsAbove7}/7 hitting 7+ hrs). ${recoveryData.sleepIssueType === "consistency" ? "Varying sleep times are holding back your recovery." : recoveryData.sleepIssueType === "duration" ? "Shorter duration is limiting your physical recovery." : "Consistent timing and solid duration are driving strong recovery."}`
            : "No sleep logged in the last 7 days. Tracking sleep gives you accurate readiness scoring.",
          action: recoveryData.sleepScore >= 75
            ? "Keep your sleep and wake schedule locked in to maintain recovery momentum."
            : "Aim for an earlier wind-down tonight to bank at least 7.5 to 8 hours.",
        };
      case "consistency":
        return {
          title: "Tracking Consistency",
          icon: <ShieldCheck className="w-4 h-4" />,
          summary: recoveryData.isLocked
            ? "Consistency is building as you track your first week."
            : `You've logged ${recoveryData.loggedDays.size} of the last 7 days (${recoveryData.consistencyScore}% consistency). Daily tracking keeps your targets accurate and responsive to real progress.`,
          action: recoveryData.consistencyScore >= 75
            ? "Keep up daily logging across meals, sleep, and workouts."
            : "Log remaining meals and tonight's sleep to keep your plan precise.",
        };
      case "primaryLimiter":
        return {
          title: "Recovery Bottleneck",
          icon: <Brain className="w-4 h-4" />,
          summary: progressExplanation.primaryDriver !== "Insufficient Data"
            ? `${progressExplanation.primaryDriver}: ${progressExplanation.explanation}`
            : "We need a few more days of consistent logs to pinpoint your main limiter.",
          action: progressDiagnosis.action || "Follow your coaching plan and log daily to keep recommendations sharp.",
        };
      case "trainingReadiness":
        return {
          title: "Training Readiness",
          icon: <Dumbbell className="w-4 h-4" />,
          summary: `${trainingIntelligence.readinessReason || "Assessing recent workout volume and recovery capacity."} You've completed ${trainingIntelligence.totalSetsPerformed} sets recently with ${trainingIntelligence.nutritionSupport ? trainingIntelligence.nutritionSupport.toLowerCase() : 'supportive'} nutrition support.`,
          action: trainingIntelligence.recommendedAction || "Follow your scheduled workout with solid form and focus.",
        };
      case "adaptiveTarget": {
        const calDelta = review.recommendedCalories - review.currentCalories;
        const deltaStr = calDelta > 0 ? `+${calDelta}` : `${calDelta}`;
        return {
          title: "Adaptive Target Review",
          icon: <Target className="w-4 h-4" />,
          summary: review.isAvailable
            ? `Your current target is ${review.currentCalories} kcal vs recommended ${review.recommendedCalories} kcal (${deltaStr} kcal). ${review.expectedImpactText}`
            : "Target review will calibrate as you log more days.",
          action: `${review.recommendationText}. ${review.reasonText}`,
        };
      }
      default:
        return {
          title: "Recovery Assessment",
          icon: <Activity className="w-4 h-4" />,
          summary: "Track your sleep and nutrition daily to unlock detailed recovery insights.",
          action: "Log today's activities to update your score.",
        };
    }
  };



  // Adaptive-review severity -> DS v2 semantic badge variant (single source of truth).
  // GREEN uses the Recovery Intelligence accent rather than a "success" green.
  const severityBadge =
    review.severity === 'GREEN' ? 'intelligence' :
    review.severity === 'AMBER' ? 'warning' :
    review.severity === 'RED' ? 'danger' : 'neutral';
  const severityLabel =
    review.severity === 'GREEN' ? 'No change needed' :
    review.severity === 'AMBER' ? 'Small adjustment recommended' :
    review.severity === 'RED' ? 'Strong adjustment recommended' :
    'Insufficient data';

  const readinessBadgeVariant: BadgeVariant =
    trainingIntelligence.readinessState === 'progress' ? 'intelligence' :
    trainingIntelligence.readinessState === 'reduce_fatigue' ? 'warning' :
    trainingIntelligence.readinessState === 'recover' ? 'danger' :
    'neutral';

  return (
    <div onScroll={onScroll} className={`flex flex-col h-full ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar relative overflow-y-auto w-full ${LAYOUT.screenGutter}`} style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
      <AmbientPageGlow variant="recovery" />
      <div className="relative z-10 flex flex-col space-y-8 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full pt-4">

        {/* Header */}
        <div className="space-y-1">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={`${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary} mb-2`}
          >
            Recovery & Readiness
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className={`${FONT.body} text-sm ${TEXT.secondary}`}
          >
            Track recovery, sleep, and training readiness.
          </motion.p>
        </div>

        {/* Recovery Intelligence intro — purple-tinted premium card, same family as Nutrition Hub / Biological Trajectory */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className={`${CARD_RADIUS} border ${COLOR.intelligence.border} ${COLOR.intelligence.tint} ${LAYOUT.cardPadding} flex items-start gap-4 relative overflow-hidden`}
        >
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-accent)] to-transparent pointer-events-none" />
          <div className={`w-11 h-11 ${RADIUS.md} bg-gradient-to-br from-[var(--color-intelligence-tint)] to-transparent border ${COLOR.intelligence.border} flex items-center justify-center shrink-0 shadow-[0_0_15px_var(--icon-badge-glow-intelligence)] relative z-10`}>
            <Activity className={`w-5 h-5 ${COLOR.intelligence.text}`} />
          </div>
          <div className="flex flex-col gap-2 min-w-0 pt-0.5 relative z-10">
            <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${TEXT.primary} font-bold drop-shadow-[0_0_8px_var(--text-glow-white)]`}>
              Recovery Insights
            </span>
            <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
              Combines your sleep, nutrition, logging consistency, and recovery trends into a clear daily readiness score, so you always know whether to push or recover.
            </p>
          </div>
        </motion.div>

        {/* Recovery Score + Warnings/Calibration: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-6 items-start">

        {/* SECTION 1: Recovery Score Hero */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex flex-col items-center justify-center py-6"
        >
          <div className="relative w-44 h-44 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[var(--ring-ambient)] to-transparent blur-xl pointer-events-none" />
            <svg width="176" height="176" viewBox="0 0 176 176" className="overflow-visible transform -rotate-90">
              <circle cx="88" cy="88" r="84" fill="none" stroke="var(--ring-hairline)" strokeWidth="1" />
              <circle cx="88" cy="88" r="76" fill="none" stroke="var(--ring-track)" strokeWidth="8" />
              <motion.circle
                cx="88" cy="88" r="76"
                fill="none"
                stroke="url(#premiumRecoveryGradient)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={477}
                initial={prefersReducedMotion ? false : { strokeDashoffset: 477 }}
                animate={{ strokeDashoffset: (!recoveryData.isLocked && !recoveryData.isStale) ? 477 - ((recoveryData.finalScore / 100) * 477) : 477 }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.85, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                style={{ filter: "drop-shadow(0px 0px 12px var(--ring-glow-intelligence))" }}
              />
              <circle cx="88" cy="88" r="68" fill="none" stroke="var(--ring-hairline-strong)" strokeWidth="1" />
              <defs>
                {/* DS v2: recovery score = intelligence (indigo) gradient */}
                <linearGradient id="premiumRecoveryGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style={{ stopColor: "var(--ring-gradient-intelligence-1)" }} />
                  <stop offset="50%" style={{ stopColor: "var(--ring-gradient-intelligence-2)" }} />
                  <stop offset="100%" style={{ stopColor: "var(--ring-gradient-intelligence-3)" }} />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <MetricNumber
                value={(!recoveryData.isLocked && !recoveryData.isStale) ? Math.round(recoveryData.finalScore) : null}
                size="ring"
                fallback="--"
              />
            </div>
          </div>
          <div className="mt-4 flex flex-col items-center gap-3 max-w-xs mx-auto text-center">
            <SectionHeading asTitle variant="recovery">
              Recovery Score
            </SectionHeading>
            <span className={`${TYPE.body.secondary} text-center`}>
              {(!recoveryData.isLocked && recoveryData.isStale)
                ? "Your logging has paused, so this score is on hold. Log sleep and meals again to refresh it."
                : "Measures sleep quality, nutrition, logging consistency, and daily readiness."}
            </span>
          </div>
        </motion.div>

        <div className="flex flex-col gap-6">

        {/* SECTION 2: Calibration State (shown while locked) — warning tokens */}
        {recoveryData.isLocked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col gap-3"
          >
            {/* Main calibration card */}
            <div className={`${LAYOUT.cardPadding} ${CARD_RADIUS} border ${COLOR.warning.border} ${COLOR.warning.tint} flex flex-col gap-4 relative overflow-hidden`}>
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--warning-card-sheen)] to-transparent pointer-events-none" />

              {/* Header row */}
              <div className="flex items-center justify-between relative z-10">
                <div className={`inline-flex items-center gap-2 px-2.5 py-1 ${RADIUS.full} ${COLOR.warning.tint} border ${COLOR.warning.border}`}>
                  <div className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.warning.solid} animate-pulse`} />
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${COLOR.warning.text} font-semibold`}>Learning Your Baseline</span>
                </div>
                <span className={TYPE.body.secondary}>
                  {recoveryData.calibrationProgressDays}/7 days logged
                </span>
              </div>

              {/* Day counter */}
              <div className="flex flex-col gap-1 relative z-10">
                <span className={`${FONT.display} text-2xl font-semibold ${TEXT.primary} tracking-tight`}>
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
              <div className="grid grid-cols-7 gap-1.5 w-full relative z-10">
                {Array.from({ length: 7 }).map((_, i) => {
                  const isFilled = i < recoveryData.calibrationProgressDays;
                  return (
                    <div
                      key={i}
                      className={`h-1.5 ${RADIUS.full} transition-[background-color,border-color] duration-300 ease-out ${
                        isFilled
                          ? "bg-[var(--color-warning)]"
                          : `${SURFACE.default} border ${BORDER.hairline}`
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Data collection counts */}
            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  label: 'Sleep',
                  value: new Set(recoveryData.recentSleep.map(s => resolveAdherenceDay(s))).size,
                  icon: <Moon className="w-3.5 h-3.5" />
                },
                {
                  label: 'Nutrition',
                  value: recoveryData.calsByDay.size,
                  icon: <Activity className="w-3.5 h-3.5" />
                },
                {
                  label: 'Weight',
                  value: new Set(recoveryData.recentWeight.map(w => resolveAdherenceDay(w))).size,
                  icon: <ShieldCheck className="w-3.5 h-3.5" />
                }
              ].map((item, i) => (
                <div key={i} className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1 items-center text-center`}>
                  <div className={TEXT.disabled}>{item.icon}</div>
                  <span className={TYPE.heading.section}>{item.value}</span>
                  <div className="flex flex-col items-center">
                    <span className={TYPE.body.secondary}>{item.label}</span>
                    <span className={`${TEXT.tertiary} text-[10px]`}>days</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Early Insights — shown only once some data exists */}
            {recoveryData.hasData && (recoveryData.hasSleepData || recoveryData.hasFoodData) && (
              <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} flex flex-col gap-3`}>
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
            <div className={`px-4 py-3 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle}`}>
              <p className={`${TYPE.body.secondary} leading-relaxed`}>
                7 days of combined sleep and nutrition logs build your personal recovery baseline. Keep tracking — insights become sharper with every entry.
              </p>
            </div>
          </motion.div>
        )}

        {/* SECTION: Active Physiological Warnings — recovery-theme, structured cards */}
        {!recoveryData.isLocked && recoveryData.warnings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <SectionHeading asTitle variant="recovery">
                Active Recovery Warnings
              </SectionHeading>
              <button
                type="button"
                aria-label="What data powers these warnings?"
                onClick={() => setShowWarningsInfoModal(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 ${RADIUS.full} ${SURFACE.subtle} border ${BORDER.hairline} ${TEXT.tertiary} hover:${TEXT.primary} transition-all text-xs ${FONT.body}`}
              >
                <Info className="w-3.5 h-3.5" />
                <span>Info</span>
              </button>
            </div>
            <div className="flex flex-col gap-2.5">
              {recoveryData.warnings.map((w, idx) => {
                const isCritical = w.severity === "critical";
                return (
                  <div
                    key={idx}
                    className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${isCritical ? COLOR.danger.border : COLOR.warning.border} ${isCritical ? COLOR.danger.tint : COLOR.warning.tint} flex items-start gap-3 relative overflow-hidden`}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-accent)] to-transparent pointer-events-none" />
                    <div className={`w-7 h-7 ${RADIUS.md} ${isCritical ? COLOR.danger.tint : COLOR.warning.tint} border ${isCritical ? COLOR.danger.border : COLOR.warning.border} flex items-center justify-center shrink-0 mt-0.5 relative z-10`}>
                      <AlertTriangle className={`w-4 h-4 ${isCritical ? COLOR.danger.text : COLOR.warning.text}`} />
                    </div>
                    <div className="flex flex-col gap-0.5 relative z-10 flex-1 min-w-0">
                      <span className={`${FONT.body} text-xs font-semibold uppercase tracking-wider truncate block ${isCritical ? COLOR.danger.text : COLOR.warning.text}`}>
                        {w.title || (isCritical ? "Critical Alert" : "Adherence Drift")}
                      </span>
                      <p className={`${FONT.body} text-xs ${TEXT.secondary} leading-relaxed mt-0.5`}>
                        {w.message}
                      </p>
                      {w.action && (
                        <div className={`mt-2 pt-2 border-t ${isCritical ? COLOR.danger.border : COLOR.warning.border} flex items-start gap-1.5`}>
                          <span className={`text-[10px] font-bold tracking-wider uppercase ${isCritical ? COLOR.danger.text : COLOR.warning.text} shrink-0 mt-0.5`}>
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
            </div>
          </motion.div>
        )}

        {/* Sleep Engine + Consistency — dashboard-card-sized, sits beside the
            circle (this column) instead of stretching full-width below;
            capped from tablet up so cards stay compact instead of scaling
            with the much wider desktop column. */}
        <div className="grid grid-cols-2 gap-3 @[768px]:max-w-xs">
          {([
            { key: "sleep" as FactorKey, label: "Sleep", sublabel: "Quality", score: recoveryData.sleepScore, icon: <Moon className={`w-4 h-4 ${TEXT.primary} shrink-0`} /> },
            { key: "consistency" as FactorKey, label: "Consistency", sublabel: "Adherence", score: recoveryData.consistencyScore, icon: <ShieldCheck className={`w-4 h-4 ${TEXT.primary} shrink-0`} /> }
          ]).map((factor) => (
            <button
              key={factor.key}
              type="button"
              onClick={() => setExpandedFactor(factor.key)}
              className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-[transform,background-color,border-color] duration-150 ease-out relative group text-left w-full active:scale-[0.99] p-3.5`}
            >
              <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tr from-[var(--card-sheen)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
              <div className="relative z-10 flex items-center gap-1.5">
                {factor.icon}
                <span className={`${TYPE.label} whitespace-nowrap block`}>{factor.label}</span>
              </div>
              <div className="relative z-10 space-y-1 mt-2">
                <span className="block">
                  <MetricNumber
                    value={!recoveryData.isLocked ? Math.round(factor.score) : null}
                    unit="%"
                    size="card"
                    fallback="--"
                  />
                </span>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>{factor.sublabel}</span>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={`What is ${factor.label}?`}
                    onClick={(e) => openFactorInfo(factor.key, e)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openFactorInfo(factor.key, e); }}
                    className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                  >
                    <Info className="w-3.5 h-3.5 shrink-0" />
                  </span>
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
          {/* Recovery Insights — unified heading for Primary Limiter & Adaptive Target */}
          <div className="mt-2">
            <SectionHeading asTitle variant="recovery">
              Recovery Insights
            </SectionHeading>
          </div>

          {/* Primary Limiter — single entry point for Progress Explanation, Calorie↔Weight, & Training Intelligence */}
          {!recoveryData.isLocked && (
            <button
              onClick={() => setShowIntelligenceModal(true)}
              className={`w-full ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${SURFACE.subtle} ${BORDER.hairline} transition-all duration-300 flex items-center gap-4 text-left hover:${BORDER.default} hover:${SURFACE.default} active:scale-[0.99]`}
            >
              <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
                <Brain className={`w-5 h-5 ${COLOR.intelligence.text}`} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className={`${FONT.body} text-sm ${TEXT.primary}`}>Primary Limiter</span>
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label="What is Primary Limiter?"
                      onClick={(e) => openFactorInfo("primaryLimiter", e)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openFactorInfo("primaryLimiter", e); }}
                      className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} transition-all`}
                    >
                      <Info className="w-3.5 h-3.5 shrink-0" />
                    </span>
                  </div>
                  <span className={`text-[11px] font-medium ${COLOR.intelligence.text} ${SURFACE.default} border ${BORDER.hairline} px-2 py-0.5 ${RADIUS.full} shrink-0`}>
                    {progressExplanation.primaryDriver}
                  </span>
                </div>
                <span className={TYPE.body.secondary}>Systemic bottleneck identification &amp; progress diagnosis</span>
              </div>
              <ChevronRight className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />
            </button>
          )}

          {/* Training & Readiness — opens Training & Readiness modal */}
          <button
            onClick={() => setShowTrainingModal(true)}
            className={`w-full ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${SURFACE.subtle} ${BORDER.hairline} transition-all duration-300 flex items-center gap-4 text-left hover:${BORDER.default} hover:${SURFACE.default} active:scale-[0.99]`}
          >
            <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
              <Dumbbell className={`w-5 h-5 ${COLOR.intelligence.text}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className={`${FONT.body} text-sm ${TEXT.primary}`}>Training &amp; Readiness</span>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="What is Training &amp; Readiness?"
                    onClick={(e) => openFactorInfo("trainingReadiness", e)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openFactorInfo("trainingReadiness", e); }}
                    className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} transition-all`}
                  >
                    <Info className="w-3.5 h-3.5 shrink-0" />
                  </span>
                </div>
                <span className={badge(readinessBadgeVariant)}>
                  {trainingIntelligence.readinessLabel ?? 'Calibrate'}
                </span>
              </div>
              <span className={TYPE.body.secondary}>
                {trainingIntelligence.headline ?? 'Awaiting workout logs to assess training readiness'}
              </span>
            </div>
            <ChevronRight className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />
          </button>

          {/* Adaptive Target — opens Adaptive Target Review modal */}
          <button
            onClick={() => setShowTargetReviewModal(true)}
            className={`w-full ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${SURFACE.subtle} ${BORDER.hairline} transition-all duration-300 flex items-center gap-4 text-left hover:${BORDER.default} hover:${SURFACE.default} active:scale-[0.99]`}
          >
            <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
              <Target className={`w-5 h-5 ${COLOR.intelligence.text}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className={`${FONT.body} text-sm ${TEXT.primary}`}>Adaptive Target</span>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="What is Adaptive Target?"
                    onClick={(e) => openFactorInfo("adaptiveTarget", e)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openFactorInfo("adaptiveTarget", e); }}
                    className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} transition-all`}
                  >
                    <Info className="w-3.5 h-3.5 shrink-0" />
                  </span>
                </div>
                <span className={badge(severityBadge)}>
                  {review.severity}
                </span>
              </div>
              <span className={TYPE.body.secondary}>{severityLabel}</span>
            </div>
            <ChevronRight className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />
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
                  <div className={`w-5 h-5 ${RADIUS.full} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center`}>
                    <Brain className={`w-3 h-3 ${COLOR.intelligence.text}`} />
                  </div>
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>
                    Recovery Bottleneck
                  </span>
                </div>
                <button
                  onClick={() => setShowIntelligenceModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-5 flex-1 overflow-y-auto space-y-6 no-scrollbar">

                {/* Section 1 — Primary Limiter (Phase 5A) */}
                <div className="space-y-2">
                  <h3 className={TYPE.label}>Primary Limiter</h3>
                  <h2 className={`${TYPE.heading.section} leading-snug`}>{progressExplanation.primaryDriver}</h2>
                  <p className={`${TYPE.body.secondary} leading-relaxed`}>{progressExplanation.explanation}</p>
                </div>

                {/* Section 2 — Calorie ↔ Weight Analysis (Phase 5B) */}
                <div className={`space-y-3 border-t ${BORDER.hairline} pt-5`}>
                  <div className="flex items-center justify-between">
                    <h3 className={TYPE.label}>Calorie ↔ Weight Analysis</h3>
                  </div>
                  <h2 className={`${TYPE.heading.section} leading-snug`}>{progressDiagnosis.diagnosis}</h2>
                  <p className={`${FONT.body} font-normal text-xs leading-relaxed ${TEXT.primary}`}>
                    {progressDiagnosis.what} {progressDiagnosis.why}
                  </p>
                  <div className={`p-3.5 ${BACKGROUND.raised} border ${BORDER.hairline} ${RADIUS.md} space-y-2`}>
                    <div className="flex items-start gap-1.5">
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${TEXT.tertiary} shrink-0 mt-0.5`}>Context:</span>
                      <span className={`${FONT.body} text-xs ${TEXT.secondary} leading-relaxed`}>{progressDiagnosis.signal}</span>
                    </div>
                    {progressDiagnosis.action && (
                      <div className={`flex items-start gap-1.5 pt-2 border-t ${BORDER.hairline}`}>
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${COLOR.intelligence.text} shrink-0 mt-0.5`}>Action:</span>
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
                  <div className={`w-5 h-5 ${RADIUS.full} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center`}>
                    <Dumbbell className={`w-3 h-3 ${COLOR.intelligence.text}`} />
                  </div>
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>
                    Training &amp; Readiness
                  </span>
                </div>
                <button
                  onClick={() => setShowTrainingModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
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
                <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex flex-col gap-1.5`}>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${COLOR.intelligence.text}`}>
                      Training Focus
                    </span>
                  </div>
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
                  <div className="grid grid-cols-1 @[480px]:grid-cols-2 gap-2.5">
                    {/* Training Demand */}
                    <div className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1`}>
                      <span className={`${TEXT.tertiary} text-[10px] font-bold uppercase tracking-wider`}>Training Demand</span>
                      <div className="flex items-center justify-between">
                        <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary} capitalize`}>
                          {trainingIntelligence.trainingDemandLevel ?? 'Unknown'}
                        </span>
                        <span className={`${TEXT.tertiary} text-[11px]`}>
                          {trainingIntelligence.totalSetsPerformed} sets ({trainingIntelligence.avgSetsPerSession}/session)
                        </span>
                      </div>
                      <p className={`${TEXT.secondary} text-[11px] leading-relaxed mt-0.5`}>
                        {trainingIntelligence.trainingDemandInterpretation ?? trainingIntelligence.volumeExplanation}
                      </p>
                    </div>

                    {/* Progression Trend */}
                    <div className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1`}>
                      <span className={`${TEXT.tertiary} text-[10px] font-bold uppercase tracking-wider`}>Progression Trend</span>
                      <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary} capitalize`}>
                        {(!trainingIntelligence.progressionType || trainingIntelligence.progressionType === 'flat' || trainingIntelligence.progressionType === 'inconclusive')
                          ? 'Flat / Inconclusive'
                          : trainingIntelligence.progressionType.replace('_', ' ')}
                      </span>
                      <p className={`${TEXT.secondary} text-[11px] leading-relaxed mt-0.5`}>
                        {trainingIntelligence.progressionInterpretation ?? trainingIntelligence.progressionExplanation}
                      </p>
                    </div>

                    {/* Nutrition Support */}
                    <div className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1`}>
                      <span className={`${TEXT.tertiary} text-[10px] font-bold uppercase tracking-wider`}>Nutrition Support</span>
                      <span className={`${FONT.body} text-xs font-semibold capitalize ${
                        trainingIntelligence.nutritionSupport === 'adequate' ? COLOR.intelligence.text :
                        trainingIntelligence.nutritionSupport === 'inadequate' ? COLOR.warning.text : TEXT.tertiary
                      }`}>
                        {trainingIntelligence.nutritionSupport ?? 'Unknown'}
                      </span>
                      <p className={`${TEXT.secondary} text-[11px] leading-relaxed mt-0.5`}>
                        {trainingIntelligence.nutritionSupportInterpretation ?? 'Nutrition logging coverage is being evaluated.'}
                      </p>
                    </div>

                    {/* Cadence & Decision Confidence */}
                    <div className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-1`}>
                      <span className={`${TEXT.tertiary} text-[10px] font-bold uppercase tracking-wider`}>Observed Cadence</span>
                      <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary}`}>
                        {trainingIntelligence.cadenceEvidence ?? trainingIntelligence.frequencyDisplay}
                      </span>
                      <p className={`${TEXT.secondary} text-[11px] leading-relaxed mt-0.5`}>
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
                  <div className={`w-5 h-5 ${RADIUS.full} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center`}>
                    <Activity className={`w-3 h-3 ${COLOR.intelligence.text}`} />
                  </div>
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>
                    Adaptive Target Review
                  </span>
                </div>
                <button
                  onClick={() => setShowTargetReviewModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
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
                      review.recommendedCalories !== review.currentCalories ? COLOR.success.text : TEXT.primary
                    }`}>
                      {review.recommendationText}
                    </span>
                    {review.recommendedCalories !== review.currentCalories && (
                      <span className={TYPE.body.secondary}>
                        Adjust from {review.currentCalories} kcal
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
                    <div className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                      <span className={`${COLOR.intelligence.text} font-medium`}>✓</span>
                      <span>{review.evidenceWeightTrend}</span>
                    </div>
                    <div className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                      <span className={`${COLOR.intelligence.text} font-medium`}>✓</span>
                      <span>{review.evidenceCalorieAdherence}</span>
                    </div>
                    <div className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                      <span className={`${COLOR.intelligence.text} font-medium`}>✓</span>
                      <span>{review.evidenceRecoveryScore}</span>
                    </div>
                    <div className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                      <span className={`${COLOR.intelligence.text} font-medium`}>✓</span>
                      <span>{review.evidenceLoggedDays}</span>
                    </div>
                    <div className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                      <span className={`${COLOR.intelligence.text} font-medium`}>✓</span>
                      <span>{review.evidenceTrainingLoad}</span>
                    </div>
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

              {/* Action Button at bottom of modal */}
              <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                <button
                  onClick={() => setShowTargetReviewModal(false)}
                  className={`${button('secondary')} w-full`}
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
                  <div className={`w-5 h-5 ${RADIUS.full} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center`}>
                    <Info className={`w-3 h-3 ${COLOR.intelligence.text}`} />
                  </div>
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>
                    Active Recovery Warnings
                  </span>
                </div>
                <button
                  onClick={() => setShowWarningsInfoModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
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
                    Current Status
                  </span>
                  <p className={`${TYPE.body.base} leading-relaxed`}>
                    {!recoveryData.hasData
                      ? "Insufficient logging history to evaluate recovery markers. Log sleep and food for at least 3 days to calibrate alerts."
                      : recoveryData.warnings.length === 0
                      ? "No active recovery alerts. Monitored markers are currently tracking within expected ranges."
                      : `You currently have ${recoveryData.warnings.length} active alert(s). Review each card for specific recommended actions.`}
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
                <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
                  {FACTOR_DETAILS[expandedFactor].icon}
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>
                    {FACTOR_DETAILS[expandedFactor].title}
                  </span>
                </div>
                <button
                  onClick={() => setExpandedFactor(null)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 flex-1 overflow-y-auto no-scrollbar">
                <div className="grid grid-cols-2 gap-3">
                  {FACTOR_DETAILS[expandedFactor].rows.map((row) => (
                    <div key={row.label} className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                      <span className={TYPE.label}>{row.label}</span>
                      <span className={`block mt-1 ${TYPE.body.emphasis}`}>{row.value}</span>
                    </div>
                  ))}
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

      {/* Dynamic 5-Question Factor Info Modal (Sleep, Consistency, Primary Limiter, Adaptive Target) */}
      <AnimatePresence>
        {infoFactor && (() => {
          const dynamicData = getDynamicInfoData(infoFactor);
          return (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                onClick={() => setInfoFactor(null)}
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
                  <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
                    {dynamicData.icon}
                    <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>
                      {dynamicData.title}
                    </span>
                  </div>
                  <button
                    onClick={() => setInfoFactor(null)}
                    className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 flex-1 overflow-y-auto space-y-4 no-scrollbar">
                  <div className="space-y-1.5">
                    <span className={`${FONT.body} text-xs font-semibold ${COLOR.intelligence.text}`}>
                      What Vaelor Sees
                    </span>
                    <p className={`${TYPE.body.base} leading-relaxed`}>
                      {dynamicData.summary}
                    </p>
                  </div>
                  <div className={`space-y-1.5 border-t ${BORDER.hairline} pt-4`}>
                    <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary}`}>
                      Next Step
                    </span>
                    <p className={`${TYPE.body.secondary} leading-relaxed`}>
                      {dynamicData.action}
                    </p>
                  </div>
                </div>

                <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                  <button
                    onClick={() => setInfoFactor(null)}
                    className={`${button('secondary')} w-full`}
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
