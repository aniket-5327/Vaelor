import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate, useLocation } from "react-router-dom";
import { Moon, Activity, ShieldCheck, FileText, ChevronRight, X, Brain, Target, Info, AlertTriangle, Dumbbell } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, WorkoutLog } from "../types";
import type { ActiveProtocol } from "../types";

import { resolveAdherenceDay } from "../utils/timeTracker";
import { computeRecoveryData, computeAdaptiveTargetReview } from "../utils/recoveryEngine";
import { computeProgressExplanation } from "../utils/progressExplanationEngine";
import { computeProgressDiagnosis } from "../utils/progressDiagnosisEngine";
import { computeWeeklyTrainingSummary } from "../utils/trainingEngine";
import { formatPercentage, formatScore } from "../utils/formatters";
import { TYPE, FONT } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";
import { ELEVATION, BACKDROP } from "../styles/elevation";
import { badge } from "../styles/badges";
import { button } from "../styles/buttons";



interface RecoveryScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  workoutLogs?: WorkoutLog[];
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  biomechanics: ActiveProtocol;
  onOpenWeeklyReport?: () => void;
}

export function RecoveryScreen({ answers, foodLogs, sleepLogs, weightLogs, workoutLogs = [], onScroll, biomechanics, onOpenWeeklyReport }: RecoveryScreenProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isPreview = location.pathname.startsWith('/preview');

  const [currentTime, setCurrentTime] = useState(Date.now());
  const [showTargetReviewModal, setShowTargetReviewModal] = useState(false);
  const [showIntelligenceModal, setShowIntelligenceModal] = useState(false);
  const [showWarningsInfoModal, setShowWarningsInfoModal] = useState(false);
  const [showTrainingVolumeModal, setShowTrainingVolumeModal] = useState(false);
  // Dashboard-style expand/info system for the Sleep Engine + Consistency cards.
  // Extends the same pattern already used on ResultsDashboard's metric cards
  // (card tap → detail modal; small info icon → plain-English explanation)
  // rather than inventing a new interaction model.
  type FactorKey = "sleep" | "consistency";
  const [expandedFactor, setExpandedFactor] = useState<FactorKey | null>(null);
  const [infoFactor, setInfoFactor] = useState<FactorKey | null>(null);
  const openFactorInfo = (key: FactorKey, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    setInfoFactor(key);
  };

  type TrainingVolumeInfoKey = "setsPerformed" | "recommendedVolume" | "volumeAdherence" | "workoutsCompleted" | "muscleGroups";
  const [trainingVolumeInfoMetric, setTrainingVolumeInfoMetric] = useState<TrainingVolumeInfoKey | null>(null);
  const openTrainingVolumeInfo = (key: TrainingVolumeInfoKey, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    setTrainingVolumeInfoMetric(key);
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

    const review = computeAdaptiveTargetReview(r, strategy, targetCals);
    const trainingSummary = computeWeeklyTrainingSummary(workoutLogs, oneWeekAgoTs, currentTime);

    const progressExplanation = computeProgressExplanation({
      recoveryData: r,
      adaptiveTargetReview: review,
      recommendedStrategy: strategy,
      targetCalories: targetCals,
      targetProteinGrams: targetPro,
      classification: metrics.classification,
      trainingSummary,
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
      trainingSummary
    };
  }, [sleepLogs, foodLogs, weightLogs, workoutLogs, targetCals, targetPro, targetCarbs, targetFats, strategy, currentTime, answers.weight]);

  const { review, progressExplanation, progressDiagnosis, trainingSummary } = recoveryData;

  // Dashboard-style detail/info content for the Sleep Engine + Consistency cards.
  // Every value below reads directly from recoveryEngine output — no invented fields.
  const FACTOR_DETAILS: Record<FactorKey, { title: string; icon: React.ReactNode; rows: { label: string; value: string }[] }> = {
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

  const FACTOR_INFO: Record<FactorKey, { title: string; points: string[] }> = {
    sleep: {
      title: "What is Sleep?",
      points: [
        "Scores your average nightly sleep duration over the last 7 days.",
        "8+ hours scores highest; each tier below that reduces the score.",
        "Unlogged nights count as zero hours, so consistent logging matters as much as sleep itself.",
        "Sleep carries the single largest weight (35%) in your overall Recovery Score.",
      ],
    },
    consistency: {
      title: "What is Consistency?",
      points: [
        "Measures how many of the last 7 days have both a sleep log and a food log.",
        "Every fully-logged day raises the score; missing days lower it.",
        "High consistency gives Vaelor enough data to trust your other recovery scores.",
        "Consistency contributes 20% of your overall Recovery Score.",
      ],
    },
  };

  const TRAINING_VOLUME_INFO: Record<TrainingVolumeInfoKey, { title: string; points: string[] }> = {
    setsPerformed: {
      title: "What are Sets Performed?",
      points: [
        "The total number of exercise sets completed across all logged workouts in the last 7 days.",
        "Calculated from your logged workout records in the rolling weekly window.",
        "Higher set totals reflect greater completed training volume.",
      ],
    },
    recommendedVolume: {
      title: "What is Recommended Sets?",
      points: [
        "The sum of set recommendations for your logged exercises over the last 7 days.",
        "Prescribed per exercise based on your training experience, primary goal, activity level, and recent lift history.",
        "Adjusts downward when your Recovery Score is low to protect recovery capacity.",
      ],
    },
    volumeAdherence: {
      title: "What is Volume Adherence?",
      points: [
        "The percentage of recommended sets completed across your logged workout sessions in the last 7 days.",
        "Calculated only after logging workouts on at least 3 distinct adherence days.",
        "Tracks whether your completed volume matches the recommendations calculated for your exercises.",
      ],
    },
    workoutsCompleted: {
      title: "What are Workouts Completed?",
      points: [
        "The count of distinct calendar adherence days with at least one logged workout.",
        "Uses Vaelor's 04:00 AM day boundary to group sessions accurately.",
        "Multiple workouts logged on the same day count as one training day.",
      ],
    },
    muscleGroups: {
      title: "What are Muscle Groups Stimulated?",
      points: [
        "Anatomical muscle groups targeted by exercises logged during the last 7 days.",
        "Mapped directly from Vaelor's curated training exercise catalog.",
        "Displays the range of muscle groups stimulated across your sessions.",
      ],
    },
  };

  // Warning info modal copy — reflects the engine's real, verified behavior
  // (continuous rolling 7-day recompute), not a fictional refresh cycle.
  const WARNING_DATA_SOURCES = [
    "Sleep logs — nightly duration over the last 7 days",
    "Nutrition logs — daily calories, protein, carbs, and fats vs. your targets",
    "Weight logs — week-over-week rate of change",
    "Logging consistency — how many of the last 7 days have any data at all",
  ];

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

  return (
    <div onScroll={onScroll} className={`flex flex-col h-full ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar relative overflow-y-auto w-full ${LAYOUT.screenGutter}`} style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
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
              Combines your sleep quality, nutritional adherence, logging consistency, and physiological trends into a single readiness signal, so you always know whether to push or recover.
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
                initial={{ strokeDashoffset: 477 }}
                animate={{ strokeDashoffset: (!recoveryData.isLocked && !recoveryData.isStale) ? 477 - ((recoveryData.finalScore / 100) * 477) : 477 }}
                transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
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
              <span className={`${FONT.display} text-5xl font-bold tracking-tight ${TEXT.primary}`}>{(!recoveryData.isLocked && !recoveryData.isStale) ? formatScore(recoveryData.finalScore) : '--'}</span>
            </div>
          </div>
          <div className="mt-4 flex flex-col items-center gap-3 max-w-xs mx-auto text-center">
            <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
              Recovery Score
            </span>
            <span className={`${TYPE.body.secondary} text-center`}>
              {(!recoveryData.isLocked && recoveryData.isStale)
                ? "Your logging has paused, so this score is on hold. Log sleep and meals again to refresh it."
                : "Measures recovery quality, nutritional adherence, consistency, and physiological preparedness."}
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
                <div className={`inline-flex items-center gap-2 px-2 py-1 ${RADIUS.full} ${COLOR.warning.tint} border ${COLOR.warning.border}`}>
                  <div className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.warning.solid} animate-pulse`} />
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${COLOR.warning.text} font-semibold`}>Setting Up</span>
                </div>
                <span className={TYPE.body.secondary}>
                  {Math.round((recoveryData.calibrationProgressDays / recoveryData.calibrationRequiredDays) * 100)}% complete
                </span>
              </div>

              {/* Day counter */}
              <div className="flex flex-col gap-1 relative z-10">
                <span className={`${FONT.display} text-2xl font-semibold ${TEXT.primary} tracking-tight`}>
                  Day {recoveryData.calibrationProgressDays} of {recoveryData.calibrationRequiredDays}
                </span>
                <span className={TYPE.body.secondary}>
                  {recoveryData.calibrationRequiredDays - recoveryData.calibrationProgressDays > 0
                    ? `Full analysis unlocks in ${recoveryData.calibrationRequiredDays - recoveryData.calibrationProgressDays} more day${recoveryData.calibrationRequiredDays - recoveryData.calibrationProgressDays !== 1 ? 's' : ''} of tracking`
                    : 'Finalising recovery analysis…'}
                </span>
              </div>

              {/* Progress bar */}
              <div className={`h-1.5 w-full ${RADIUS.full} ${SURFACE.default} overflow-hidden relative z-10`}>
                <motion.div
                  className={`h-full ${RADIUS.full} bg-gradient-to-r from-[var(--progress-fill-warning-from)] to-[var(--progress-fill-warning-to)]`}
                  initial={{ width: 0 }}
                  animate={{ width: `${(recoveryData.calibrationProgressDays / recoveryData.calibrationRequiredDays) * 100}%` }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.4 }}
                />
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
                7 days of combined sleep and nutrition logs are required to generate your first Recovery Readiness score. Keep tracking — insights improve with every entry.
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
              <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
                Active Physiological Warnings
              </span>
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
              className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-all duration-500 relative group text-left w-full active:scale-[0.99] p-3.5`}
            >
              <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tr from-[var(--card-sheen)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
              <div className="relative z-10 flex items-center gap-1.5">
                {factor.icon}
                <span className={`${TYPE.label} whitespace-nowrap block`}>{factor.label}</span>
              </div>
              <div className="relative z-10 space-y-1 mt-2">
                <span className={`text-3xl md:text-4xl font-semibold tracking-tight ${FONT.display} ${TEXT.primary} block`}>
                  {!recoveryData.isLocked ? formatPercentage(factor.score) : '--'}
                </span>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>{factor.sublabel}</span>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={`What is ${factor.label}?`}
                    onClick={(e) => openFactorInfo(factor.key, e)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openFactorInfo(factor.key, e); }}
                    className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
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
          {/* Recovery Insights — unified heading for Primary Limiter, Adaptive Target, Weekly Report */}
          <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)] self-start mt-2`}>
            Recovery Insights
          </span>

          {/* Training Volume — contextual weekly training demand and volume adherence */}
          <button
            type="button"
            onClick={() => setShowTrainingVolumeModal(true)}
            className={`w-full ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${SURFACE.subtle} ${BORDER.hairline} transition-all duration-300 flex items-center gap-4 text-left hover:${BORDER.default} hover:${SURFACE.default} active:scale-[0.99]`}
          >
            <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
              <Dumbbell className={`w-5 h-5 ${COLOR.intelligence.text}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={`${FONT.body} text-sm ${TEXT.primary}`}>Training Volume</span>
                {trainingSummary.hasTrainingData && (
                  trainingSummary.isEligible ? (
                    <span className={`${FONT.body} text-xs font-medium ${COLOR.intelligence.text} shrink-0`}>
                      {trainingSummary.volumeAdherencePct}% adherence
                    </span>
                  ) : (
                    <span className={`text-[11px] font-medium ${TEXT.tertiary} ${SURFACE.default} border ${BORDER.hairline} px-2 py-0.5 ${RADIUS.full} shrink-0`}>
                      Calibrating · {trainingSummary.workoutsCompleted}/3 days
                    </span>
                  )
                )}
              </div>
              <span className={TYPE.body.secondary}>
                {trainingSummary.hasTrainingData
                  ? (trainingSummary.isEligible
                      ? `${trainingSummary.totalSetsPerformed} / ${trainingSummary.totalRecommendedSets > 0 ? trainingSummary.totalRecommendedSets : '—'} sets · ${trainingSummary.workoutsCompleted} workout${trainingSummary.workoutsCompleted !== 1 ? 's' : ''}${trainingSummary.muscleGroupsTrained.length > 0 ? ` · ${trainingSummary.muscleGroupsTrained.slice(0, 3).join(', ')}` : ''}`
                      : `${trainingSummary.totalSetsPerformed} set${trainingSummary.totalSetsPerformed !== 1 ? 's' : ''} logged · Log 3 distinct days to unlock adherence`)
                  : '0 sets logged this week · Tap for volume breakdown'}
              </span>
            </div>
            <ChevronRight className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />
          </button>

          {/* Primary Limiter — single entry point for Progress Explanation (5A) + Calorie↔Weight Diagnosis (5B) */}
          {!recoveryData.isLocked && (
            <button
              onClick={() => setShowIntelligenceModal(true)}
              className={`w-full ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${SURFACE.subtle} ${BORDER.hairline} transition-all duration-300 flex items-center gap-4 text-left hover:${BORDER.default} hover:${SURFACE.default} active:scale-[0.99]`}
            >
              <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
                <Brain className={`w-5 h-5 ${COLOR.intelligence.text}`} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className={`${FONT.body} text-sm ${TEXT.primary}`}>Primary Limiter</span>
                <span className={TYPE.body.secondary}>Calorie–weight assessment &amp; coaching insight</span>
              </div>
              <ChevronRight className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />
            </button>
          )}

          {/* Adaptive Target — opens the existing Adaptive Target Review modal (logic unchanged) */}
          <button
            onClick={() => setShowTargetReviewModal(true)}
            className={`w-full ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${SURFACE.subtle} ${BORDER.hairline} transition-all duration-300 flex items-center gap-4 text-left hover:${BORDER.default} hover:${SURFACE.default} active:scale-[0.99]`}
          >
            <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
              <Target className={`w-5 h-5 ${COLOR.intelligence.text}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <span className={`${FONT.body} text-sm ${TEXT.primary}`}>Adaptive Target</span>
              <span className={TYPE.body.secondary}>{severityLabel}</span>
            </div>
            <ChevronRight className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />
          </button>

          {/* Weekly Report — merged into the same Recovery Insights section (logic unchanged) */}
          <button
            disabled={recoveryData.isLocked}
            onClick={() => onOpenWeeklyReport?.()}
            className={`w-full ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border transition-all duration-300 flex items-center gap-4 text-left ${
              recoveryData.isLocked
                ? `${SURFACE.subtle} ${BORDER.hairline} opacity-40 cursor-not-allowed`
                : `${SURFACE.subtle} ${BORDER.hairline} hover:${BORDER.default} hover:${SURFACE.default} active:scale-[0.99]`
            }`}
          >
            <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
              <FileText className={`w-5 h-5 ${recoveryData.isLocked ? TEXT.disabled : COLOR.intelligence.text}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1">
              <span className={`${FONT.body} text-sm ${TEXT.primary}`}>Weekly Report</span>
              <span className={TYPE.body.secondary}>
                {recoveryData.isLocked ? "Unlocks after 7 days of tracking" : "Coach-style retrospective summary"}
              </span>
            </div>
            {!recoveryData.isLocked && <ChevronRight className={`w-4 h-4 ${TEXT.disabled}`} />}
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
                    Recovery Insights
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
                  <h3 className={TYPE.label}>Calorie ↔ Weight Analysis</h3>
                  <h2 className={`${TYPE.heading.section} leading-snug`}>{progressDiagnosis.diagnosis}</h2>
                  <div className="space-y-3">
                    <div className="flex flex-col gap-0.5">
                      <span className={TYPE.label}>What</span>
                      <p className={`${FONT.body} font-normal text-xs leading-[1.5] ${TEXT.primary}`}>{progressDiagnosis.what}</p>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className={TYPE.label}>Why</span>
                      <p className={`${FONT.body} font-normal text-xs leading-[1.5] ${TEXT.primary}`}>{progressDiagnosis.why}</p>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className={TYPE.label}>Signal</span>
                      <p className={`${FONT.body} font-normal text-xs leading-[1.5] ${TEXT.primary}`}>{progressDiagnosis.signal}</p>
                    </div>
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

                {/* Why Vaelor Thinks This (Real Evidence) */}
                <div className="space-y-3">
                  <h3 className={TYPE.label}>
                    Why Vaelor Thinks This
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
                  </div>
                </div>

                {/* Verdict Explanation / Coaching Insight */}
                <div className={`space-y-2 ${FONT.body} text-xs ${TEXT.secondary} leading-relaxed`}>
                  <span className={`block ${TYPE.label}`}>
                    Coaching Assessment
                  </span>
                  <p>{review.reasonText}</p>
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
                    Active Physiological Warnings
                  </span>
                </div>
                <button
                  onClick={() => setShowWarningsInfoModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 flex-1 overflow-y-auto space-y-6 no-scrollbar">
                <div className="space-y-2">
                  <h3 className={TYPE.label}>What data is used</h3>
                  <ul className="space-y-2.5">
                    {WARNING_DATA_SOURCES.map((source, idx) => (
                      <li key={idx} className={`flex gap-2.5 ${TYPE.body.base}`}>
                        <span className={`shrink-0 ${TEXT.tertiary}`}>•</span>
                        <span>{source}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className={`space-y-2 border-t ${BORDER.hairline} pt-5`}>
                  <h3 className={TYPE.label}>Refresh schedule</h3>
                  <p className={`${TYPE.body.base} leading-relaxed`}>
                    Warnings recompute continuously from your last 7 days of logs — refreshing automatically the moment you add a new entry, and at least once a minute while the app is open. There's nothing to reset manually; a warning clears itself as soon as the underlying data no longer supports it.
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

      {/* Training Volume Breakdown / Calibration Modal */}
      <AnimatePresence>
        {showTrainingVolumeModal && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setShowTrainingVolumeModal(false)}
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
                    {trainingSummary.isEligible ? "Training Volume Breakdown" : "Training Volume Calibration"}
                  </span>
                </div>
                <button
                  onClick={() => setShowTrainingVolumeModal(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-5 flex-1 overflow-y-auto space-y-6 no-scrollbar">
                {!trainingSummary.isEligible ? (
                  <>
                    {/* In-Progress Calibration Section */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className={TYPE.label}>Calibration Progress</span>
                        <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>
                          Day {Math.min(3, trainingSummary.workoutsCompleted)} of 3
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3].map((day) => {
                          const isDone = trainingSummary.workoutsCompleted >= day;
                          return (
                            <div
                              key={day}
                              className={`flex-1 py-2.5 px-3 ${RADIUS.md} border text-center text-xs font-medium transition-colors ${
                                isDone
                                  ? `${COLOR.intelligence.tint} border ${COLOR.intelligence.border} ${COLOR.intelligence.text}`
                                  : `${SURFACE.default} border ${BORDER.hairline} ${TEXT.disabled}`
                              }`}
                            >
                              {isDone ? `✓ Day ${day}` : `Day ${day}`}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Current Progress Summary */}
                    {trainingSummary.totalSetsPerformed > 0 && (
                      <div className={`p-3.5 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline} flex items-center justify-between`}>
                        <span className={`text-xs ${TEXT.tertiary}`}>Sets Logged So Far</span>
                        <span className={`${FONT.display} text-base font-bold ${TEXT.primary} tabular-nums`}>
                          {trainingSummary.totalSetsPerformed} sets ({trainingSummary.workoutsCompleted} workout{trainingSummary.workoutsCompleted !== 1 ? 's' : ''})
                        </span>
                      </div>
                    )}

                    {/* Calibration Explanation */}
                    <div className={`space-y-2 border-t ${BORDER.hairline} pt-4`}>
                      <h3 className={TYPE.label}>Calibration Requirement</h3>
                      <p className={`${TYPE.body.secondary} leading-relaxed`}>
                        Training Volume tracks your completed sets against your prescribed exercise targets. To ensure reliable weekly adherence, at least 3 distinct workout days are required in the rolling 7-day window.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Volume Summary Grid */}
                    <div className="space-y-2">
                      <h3 className={TYPE.label}>Weekly Volume Summary</h3>
                      <div className="grid grid-cols-2 gap-3">
                        <div className={`p-3.5 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline} flex flex-col gap-1 relative`}>
                          <div className="flex items-center justify-between">
                            <span className={`text-xs ${TEXT.tertiary}`}>Sets Performed</span>
                            <button
                              type="button"
                              onClick={(e) => openTrainingVolumeInfo("setsPerformed", e)}
                              className={`p-1 -mr-1 -mt-1 ${RADIUS.full} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                              aria-label="Info on Sets Performed"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className={`${FONT.display} text-lg font-bold ${TEXT.primary} tabular-nums`}>
                            {trainingSummary.totalSetsPerformed}
                          </span>
                        </div>
                        <div className={`p-3.5 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline} flex flex-col gap-1 relative`}>
                          <div className="flex items-center justify-between">
                            <span className={`text-xs ${TEXT.tertiary}`}>Recommended Sets</span>
                            <button
                              type="button"
                              onClick={(e) => openTrainingVolumeInfo("recommendedVolume", e)}
                              className={`p-1 -mr-1 -mt-1 ${RADIUS.full} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                              aria-label="Info on Recommended Sets"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className={`${FONT.display} text-lg font-bold ${TEXT.primary} tabular-nums`}>
                            {trainingSummary.totalRecommendedSets > 0 ? trainingSummary.totalRecommendedSets : '—'}
                          </span>
                        </div>
                        <div className={`p-3.5 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline} flex flex-col gap-1 relative`}>
                          <div className="flex items-center justify-between">
                            <span className={`text-xs ${TEXT.tertiary}`}>Volume Adherence</span>
                            <button
                              type="button"
                              onClick={(e) => openTrainingVolumeInfo("volumeAdherence", e)}
                              className={`p-1 -mr-1 -mt-1 ${RADIUS.full} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                              aria-label="Info on Volume Adherence"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className={`${FONT.display} text-lg font-bold ${COLOR.intelligence.text} tabular-nums`}>
                            {trainingSummary.volumeAdherencePct}%
                          </span>
                        </div>
                        <div className={`p-3.5 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline} flex flex-col gap-1 relative`}>
                          <div className="flex items-center justify-between">
                            <span className={`text-xs ${TEXT.tertiary}`}>Workouts Completed</span>
                            <button
                              type="button"
                              onClick={(e) => openTrainingVolumeInfo("workoutsCompleted", e)}
                              className={`p-1 -mr-1 -mt-1 ${RADIUS.full} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                              aria-label="Info on Workouts Completed"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <span className={`${FONT.display} text-lg font-bold ${TEXT.primary} tabular-nums`}>
                            {trainingSummary.workoutsCompleted}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Muscle Groups Trained */}
                    <div className={`space-y-2 border-t ${BORDER.hairline} pt-5`}>
                      <div className="flex items-center justify-between">
                        <h3 className={TYPE.label}>Muscle Groups Stimulated</h3>
                        <button
                          type="button"
                          onClick={(e) => openTrainingVolumeInfo("muscleGroups", e)}
                          className={`p-1 ${RADIUS.full} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                          aria-label="Info on Muscle Groups Stimulated"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {trainingSummary.muscleGroupsTrained.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {trainingSummary.muscleGroupsTrained.map((mg) => (
                            <span
                              key={mg}
                              className={`inline-flex items-center px-2.5 py-1 ${RADIUS.full} ${SURFACE.default} border ${BORDER.hairline} text-xs font-medium ${TEXT.secondary}`}
                            >
                              {mg}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className={`${TYPE.body.secondary} italic`}>
                          No workout logs recorded in the rolling 7-day window.
                        </p>
                      )}
                    </div>

                    {/* Contextual Intelligence Note */}
                    <div className={`space-y-2 border-t ${BORDER.hairline} pt-5`}>
                      <h3 className={TYPE.label}>Recovery Intelligence Context</h3>
                      <p className={`${TYPE.body.secondary} leading-relaxed`}>
                        Weekly training volume tracks sets completed against your target volume. Training volume provides contextual fatigue and stimulus intelligence and does not penalize your core Recovery Score calculation.
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Action Buttons */}
              <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                <button
                  onClick={() => {
                    setShowTrainingVolumeModal(false);
                    navigate(isPreview ? '/preview-training' : '/training');
                  }}
                  className={`${button('primary')} flex-1 text-xs uppercase tracking-widest`}
                >
                  Open Training Tab
                </button>
                <button
                  onClick={() => setShowTrainingVolumeModal(false)}
                  className={`${button('secondary')} flex-1`}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Training Volume Info Modal */}
      <AnimatePresence>
        {trainingVolumeInfoMetric && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setTrainingVolumeInfoMetric(null)}
              className={`fixed inset-0 ${BACKDROP.scrim} z-[120]`}
            />
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed z-[130] bottom-0 left-0 right-0 max-h-[85vh] m-3 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col ${FONT.body} overflow-hidden`}
            >
              <div className={`shrink-0 ${BACKGROUND.surface} pt-4 px-5 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10`}>
                <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
                  <Dumbbell className="w-4 h-4" />
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>
                    {TRAINING_VOLUME_INFO[trainingVolumeInfoMetric].title}
                  </span>
                </div>
                <button
                  onClick={() => setTrainingVolumeInfoMetric(null)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 relative z-20">
                <ul className="space-y-2.5">
                  {TRAINING_VOLUME_INFO[trainingVolumeInfoMetric].points.map((point, idx) => (
                    <li key={idx} className={`flex gap-2.5 ${TYPE.body.base}`}>
                      <span className={`shrink-0 ${TEXT.tertiary}`}>•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={`p-4 shrink-0 ${BACKGROUND.surface} border-t ${BORDER.hairline} flex gap-3`}>
                <button
                  onClick={() => setTrainingVolumeInfoMetric(null)}
                  className={`${button('secondary')} w-full`}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Sleep Engine / Consistency — detail modal (Part 5, Dashboard-style expand) */}
      <AnimatePresence>
        {expandedFactor && (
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

      {/* Sleep Engine / Consistency — info modal (Part 5, Dashboard-style info) */}
      <AnimatePresence>
        {infoFactor && (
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
                  {FACTOR_DETAILS[infoFactor].icon}
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>
                    {FACTOR_INFO[infoFactor].title}
                  </span>
                </div>
                <button
                  onClick={() => setInfoFactor(null)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 relative z-20">
                <ul className="space-y-2.5">
                  {FACTOR_INFO[infoFactor].points.map((point, idx) => (
                    <li key={idx} className={`flex gap-2.5 ${TYPE.body.base}`}>
                      <span className={`shrink-0 ${TEXT.tertiary}`}>•</span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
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
        )}
      </AnimatePresence>
    </div>
  );
}
