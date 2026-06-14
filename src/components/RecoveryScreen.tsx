import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Moon, Activity, ShieldCheck, ChevronDown, FileText, ChevronRight, X } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";

import { getAdherenceDateStr } from "../utils/timeTracker";
import { computeRecoveryData, computeAdaptiveTargetReview } from "../utils/recoveryEngine";
import { computeProgressExplanation } from "../utils/progressExplanationEngine";
import { computeProgressDiagnosis } from "../utils/progressDiagnosisEngine";
import { formatPercentage, formatScore } from "../utils/formatters";
import { TYPE, FONT } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";
import { ELEVATION } from "../styles/elevation";
import { badge } from "../styles/badges";
import { button } from "../styles/buttons";



interface RecoveryScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  biomechanics: any;
  onOpenWeeklyReport?: () => void;
}

export function RecoveryScreen({ answers, foodLogs, sleepLogs, weightLogs, onScroll, biomechanics, onOpenWeeklyReport }: RecoveryScreenProps) {
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [isCnsExpanded, setIsCnsExpanded] = useState(false);
  const [showTargetReviewModal, setShowTargetReviewModal] = useState(false);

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
      finalScore, isLocked, calibrationProgressDays, calibrationRequiredDays, warnings,
      recentSleep, recentFood, recentWeight,
      hasSleepData, hasFoodData, hasWeightData,
      weeklyWeightDelta, weightTrendDirection,
      avgSleepHours, avgDailyCals, avgDailyPro, avgDailyCarbs, avgDailyFats,
      oneWeekAgoTs, calsByDay, proByDay, sleepVariance, sleepIssueType,
    } = r;

    // ===== DYNAMIC STATUS CARD DESCRIPTION =====
    let cnsStatus = "Calculating...";
    let cnsSub = "Need more tracking data.";
    let cnsExpanded = "Please track your sleep and nutrition to receive detailed readiness insights.";
    let cnsColor = "text-zinc-400";
    let iconColor = "text-zinc-600";

    const loggedDays = r.loggedDays;

    if (loggedDays.size > 0) {
      if (finalScore >= 80) {
        cnsStatus = "High Readiness";
        cnsSub = "Recovery optimal. Body and nervous system primed for training.";
        cnsExpanded = "All recovery factors are performing well. Sleep duration, nutrition adherence, and tracking consistency are supporting peak performance.";
        cnsColor = "text-emerald-400 font-bold";
        iconColor = "text-emerald-500";
      } else {
        const causes: string[] = [];
        if (sleepScore < 75) {
          causes.push(`sleep averaging ${avgSleepHours.toFixed(1)} hrs nightly (target: 7+ hrs)`);
        }
        if (nutritionScore < 75) {
          const nutCauses: string[] = [];
          if (avgDailyCals > 0 && Math.abs(avgDailyCals - targetCals) > 150) {
            nutCauses.push(`calories off target by ${Math.round(Math.abs(avgDailyCals - targetCals))} kcal`);
          }
          if (nutCauses.length > 0) {
            causes.push(nutCauses.join(" and "));
          } else {
            causes.push("macro target deviations");
          }
        }
        if (consistencyScore < 75) {
          causes.push(`tracking consistency at ${Math.round(consistencyScore)}%`);
        }
        if (weightTrendScore < 75 && weeklyWeightDelta !== 0) {
          if (strategy === 'Cut' && weeklyWeightDelta > 0) {
            causes.push(`weight trending up (+${weeklyWeightDelta.toFixed(1)} kg/wk) on a Cut`);
          } else if (strategy === 'Lean Bulk' && weeklyWeightDelta < 0) {
            causes.push(`weight trending down (${weeklyWeightDelta.toFixed(1)} kg/wk) on a Bulk`);
          } else if (Math.abs(weeklyWeightDelta) > 0.8) {
            causes.push(`excessive weight change rate (${weeklyWeightDelta.toFixed(1)} kg/wk)`);
          }
        }

        const causeText = causes.length > 0 ? causes.join(", ") : "minor recovery deviations";
        const sleepAdvice = sleepScore < 75
          ? sleepIssueType === 'consistency'
            ? ` Fix: commit to a consistent wake time daily and let bedtime shift back naturally over the week.`
            : ` Fix: move bedtime ${Math.round((7 - avgSleepHours) * 60)} minutes earlier and hold it for 3 consecutive nights.`
          : '';

        if (finalScore >= 60) {
          cnsStatus = "Moderate Readiness";
          cnsSub = sleepScore < 75
            ? sleepIssueType === 'consistency'
              ? `Sleep schedule is inconsistent — nightly duration variation is reducing recovery quality more than raw duration.`
              : `Sleep is the primary recovery limiter — averaging ${avgSleepHours.toFixed(1)} hrs nightly (target: 7+ hrs).`
            : `Recovery limited by ${causeText}.`;
          cnsExpanded = sleepScore < 75
            ? sleepIssueType === 'consistency'
              ? `Sleep varied by ~${(Math.round(sleepVariance * 10) / 10).toFixed(1)} hrs between nights this week. Variable bedtimes prevent the slow-wave and REM phases that drive muscle repair and CNS recovery.${sleepAdvice}`
              : `Averaging ${avgSleepHours.toFixed(1)} hrs — ${(7 - avgSleepHours).toFixed(1)} hrs below the recovery threshold. Each hour under 7 hrs compounds fatigue and blunts training adaptation over time.${sleepAdvice}`
            : `Readiness is moderate.${sleepAdvice} Focus on consistency over the next 7 days to lift your score.`;
          cnsColor = "text-white font-bold";
          iconColor = "text-indigo-500";
        } else if (finalScore >= 40) {
          cnsStatus = "Low Readiness";
          cnsSub = sleepScore < 75
            ? sleepIssueType === 'consistency'
              ? `Inconsistent sleep is significantly limiting recovery — variability is harder to recover from than a consistent short night.`
              : `Sleep deficit is reducing recovery capacity — averaging ${avgSleepHours.toFixed(1)} hrs when 7+ are required.`
            : `Recovery compromised due to ${causeText}.`;
          cnsExpanded = sleepScore < 75
            ? sleepIssueType === 'consistency'
              ? `High sleep variability (~${(Math.round(sleepVariance * 10) / 10).toFixed(1)} hrs swing this week) is disrupting hormonal recovery cycles. The body adapts better to consistently short sleep than to a chaotic schedule.${sleepAdvice}`
              : `At ${avgSleepHours.toFixed(1)} hrs avg, recovery is running at reduced capacity. Aim for 7 hrs minimum for 3 consecutive nights — even partial recovery compounds.${sleepAdvice}`
            : `Readiness is low.${sleepAdvice} Reduce training intensity and prioritise sleep and nutrition repair.`;
          cnsColor = "text-amber-400 font-bold";
          iconColor = "text-amber-500";
        } else {
          cnsStatus = "Critical fatigue";
          cnsSub = sleepScore < 75
            ? `Severe sleep deficit — ${avgSleepHours.toFixed(1)} hrs avg. Training at this readiness level risks injury and long-term adaptation loss.`
            : `System recovery severely impaired by ${causeText}.`;
          cnsExpanded = sleepScore < 75
            ? `At ${avgSleepHours.toFixed(1)} hrs, recovery systems are critically under-resourced. CNS repair, muscle protein synthesis, and hormonal balance all require sustained 7+ hr sleep windows.${sleepAdvice}`
            : `Readiness is critical.${sleepAdvice} Suspend high-intensity training and focus entirely on sleep and recovery until score improves.`;
          cnsColor = "text-red-400 font-bold";
          iconColor = "text-red-500";
        }
      }
    }

    let insight = "Track your sleep and nutrition to unlock recovery insights.";
    if (!isLocked) {
      if (finalScore >= 80) {
        insight = "All recovery systems are performing well. Maintain current habits.";
      } else if (sleepScore < nutritionScore && sleepScore < consistencyScore) {
        insight = "Sleep inconsistency is the primary factor limiting your recovery.";
      } else if (nutritionScore < sleepScore && nutritionScore < consistencyScore) {
        insight = "Calorie and macro consistency is the key to improving your recovery score.";
      } else if (consistencyScore < sleepScore && consistencyScore < nutritionScore) {
        insight = "Inconsistent tracking creates blind spots in your recovery data.";
      } else {
        insight = "Recovery is moderate. Focus on your weakest factor for the best improvement.";
      }
    }

    let nightsAbove7 = 0;
    recentSleep.forEach(s => { if (s.totalMinutes >= 420) nightsAbove7++; });

    const factors = [
      { name: 'sleep', score: sleepScore, label: 'sleep duration' },
      { name: 'nutrition', score: nutritionScore, label: 'nutritional adherence' },
      { name: 'consistency', score: consistencyScore, label: 'tracking consistency' },
      { name: 'weightTrend', score: weightTrendScore, label: 'weight trend alignment' }
    ];

    const review = computeAdaptiveTargetReview(r, strategy, targetCals);

    const progressExplanation = computeProgressExplanation({
      recoveryData: r,
      adaptiveTargetReview: review,
      recommendedStrategy: strategy,
      targetCalories: targetCals,
      targetProteinGrams: targetPro,
      classification: metrics.classification,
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
      cnsStatus, cnsSub, cnsExpanded, cnsColor, iconColor,
      insight,
      nightsAbove7,
      hasData: loggedDays.size > 0,
      isLocked,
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
      review,
      progressExplanation,
      progressDiagnosis
    };
  }, [sleepLogs, foodLogs, weightLogs, targetCals, targetPro, targetCarbs, targetFats, strategy, currentTime, answers.weight]);

  const { review, progressExplanation, progressDiagnosis } = recoveryData;

  // Adaptive-review severity -> DS v2 semantic badge variant (single source of truth).
  const severityBadge =
    review.severity === 'GREEN' ? 'success' :
    review.severity === 'AMBER' ? 'warning' :
    review.severity === 'RED' ? 'danger' : 'neutral';
  const severityLabel =
    review.severity === 'GREEN' ? 'No change needed' :
    review.severity === 'AMBER' ? 'Small adjustment recommended' :
    review.severity === 'RED' ? 'Strong adjustment recommended' :
    'Insufficient data';

  // Progress explanation confidence -> DS v2 semantic badge variant.
  const progressConfidenceBadge =
    progressExplanation.confidence === 'High' ? 'success' :
    progressExplanation.confidence === 'Medium' ? 'warning' : 'neutral';

  // Progress diagnosis confidence -> DS v2 semantic badge variant.
  const diagnosisConfidenceBadge =
    progressDiagnosis.confidence === 'High' ? 'success' :
    progressDiagnosis.confidence === 'Medium' ? 'warning' : 'neutral';

  return (
    <div onScroll={onScroll} className={`flex flex-col h-full ${BACKGROUND.canvas} text-zinc-100 no-scrollbar relative overflow-y-auto w-full ${LAYOUT.screenGutter}`} style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
      <div className="relative z-10 flex flex-col space-y-8 max-w-lg mx-auto w-full pt-4">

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

        {/* SECTION 1: Recovery Score Hero */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex flex-col items-center justify-center py-6"
        >
          <div className="relative w-44 h-44 flex items-center justify-center">
            <div className="absolute inset-4 rounded-full bg-gradient-to-b from-white/[0.01] to-transparent blur-md pointer-events-none" />
            <svg width="176" height="176" viewBox="0 0 176 176" className="transform -rotate-90">
              <circle cx="88" cy="88" r="84" fill="none" stroke="rgba(255,255,255,0.02)" strokeWidth="1" />
              <circle cx="88" cy="88" r="76" fill="none" stroke="#0d0d11" strokeWidth="8" />
              <motion.circle
                cx="88" cy="88" r="76"
                fill="none"
                stroke="url(#premiumRecoveryGradient)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={477}
                initial={{ strokeDashoffset: 477 }}
                animate={{ strokeDashoffset: !recoveryData.isLocked ? 477 - ((recoveryData.finalScore / 100) * 477) : 477 }}
                transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                style={{ filter: "drop-shadow(0px 0px 10px rgba(99,102,241,0.35))" }}
              />
              <circle cx="88" cy="88" r="68" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
              <defs>
                {/* DS v2: recovery score = intelligence (indigo) gradient */}
                <linearGradient id="premiumRecoveryGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#818CF8" />
                  <stop offset="50%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#4F46E5" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`${FONT.display} text-5xl font-bold tracking-tight ${TEXT.primary}`}>{!recoveryData.isLocked ? formatScore(recoveryData.finalScore) : '--'}</span>
            </div>
          </div>
          <div className="mt-4 flex flex-col items-center gap-3 max-w-xs mx-auto text-center">
            <div className={`inline-flex items-center px-4 py-1 ${RADIUS.full} ${SURFACE.subtle} border ${BORDER.default} shadow-[0_0_12px_rgba(255,255,255,0.02)] backdrop-blur-md`}>
              <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary} tracking-[0.08em] uppercase`}>
                System Readiness Score
              </span>
            </div>
            <span className={`${TYPE.body.secondary} text-center`}>
              Measures recovery quality, nutritional adherence, consistency, and physiological preparedness.
            </span>
          </div>
        </motion.div>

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
              <div className="absolute inset-0 bg-gradient-to-br from-amber-500/[0.04] to-transparent pointer-events-none" />

              {/* Header row */}
              <div className="flex items-center justify-between relative z-10">
                <div className={`inline-flex items-center gap-2 px-2 py-1 ${RADIUS.full} ${COLOR.warning.tint} border ${COLOR.warning.border}`}>
                  <div className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.warning.solid} animate-pulse`} />
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${COLOR.warning.text} font-semibold`}>Calibrating</span>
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
              <div className={`h-1.5 w-full ${RADIUS.full} bg-white/5 overflow-hidden relative z-10`}>
                <motion.div
                  className={`h-full ${RADIUS.full} bg-gradient-to-r from-amber-500/70 to-amber-400`}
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
                  value: new Set(recoveryData.recentSleep.map(s => getAdherenceDateStr(s.timestamp))).size,
                  icon: <Moon className="w-3.5 h-3.5" />
                },
                {
                  label: 'Nutrition',
                  value: recoveryData.calsByDay.size,
                  icon: <Activity className="w-3.5 h-3.5" />
                },
                {
                  label: 'Weight',
                  value: new Set(recoveryData.recentWeight.map(w => getAdherenceDateStr(w.timestamp))).size,
                  icon: <ShieldCheck className="w-3.5 h-3.5" />
                }
              ].map((item, i) => (
                <div key={i} className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-2 items-center`}>
                  <div className={TEXT.disabled}>{item.icon}</div>
                  <span className={TYPE.heading.section}>{item.value}</span>
                  <span className={TYPE.body.secondary}>{item.label} days</span>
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
                      <span className={`${FONT.body} text-xs ${TEXT.primary}`}>{recoveryData.avgSleepHours.toFixed(1)} hrs</span>
                    </div>
                  )}
                  {recoveryData.hasFoodData && recoveryData.avgDailyPro > 0 && (
                    <div className="flex items-center justify-between">
                      <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Avg Protein</span>
                      <span className={`${FONT.body} text-xs ${TEXT.primary}`}>{Math.round(recoveryData.avgDailyPro)}g</span>
                    </div>
                  )}
                  {recoveryData.hasFoodData && recoveryData.avgDailyCals > 0 && (
                    <div className="flex items-center justify-between">
                      <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Avg Calories</span>
                      <span className={`${FONT.body} text-xs ${TEXT.primary}`}>{Math.round(recoveryData.avgDailyCals)} kcal</span>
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

        {/* SECTION 3: CNS READINESS CARD */}
        {!recoveryData.isLocked && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className={`flex flex-col border ${BORDER.hairline} ${BACKGROUND.surface} ${CARD_RADIUS} relative overflow-hidden`}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/[0.03] to-indigo-500/[0.02] pointer-events-none" />
            <button
              onClick={() => setIsCnsExpanded(!isCnsExpanded)}
              className="p-5 flex flex-col w-full text-left relative z-10 transition-colors hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-3 mb-3 w-full">
                <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
                  <Activity className={`w-5 h-5 ${COLOR.intelligence.text}`} />
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className={TYPE.label}>Recovery Readiness</span>
                  <span className={`${FONT.body} text-base ${recoveryData.cnsColor} leading-snug mt-0.5`}>{recoveryData.cnsStatus}</span>
                </div>
                <ChevronDown className={`w-4 h-4 ${TEXT.disabled} transition-transform duration-200 ml-1 shrink-0 ${isCnsExpanded ? 'rotate-180' : ''}`} />
              </div>
              <p className={`${FONT.body} text-sm ${TEXT.secondary} leading-relaxed mt-1`}>
                {recoveryData.cnsSub}
              </p>
            </button>
            <AnimatePresence>
              {isCnsExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden relative z-10"
                >
                  <div className={`px-5 pb-5 pt-3 border-t ${COLOR.intelligence.border}`}>
                    <p className={`${TYPE.body.secondary} leading-relaxed`}>
                      {recoveryData.cnsExpanded}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* SECTION: Warning Alerts — danger semantic alert */}
        {!recoveryData.isLocked && recoveryData.warnings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} border ${COLOR.danger.border} ${COLOR.danger.tint} flex flex-col gap-2`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className={TYPE.label}>Active Physiological Warnings</span>
            </div>
            <ul className={`list-disc list-inside ${FONT.body} text-xs ${TEXT.tertiary} space-y-2`}>
              {recoveryData.warnings.map((w, idx) => (
                <li key={idx} className="leading-relaxed">
                  <span className={w.severity === 'critical' ? COLOR.danger.text : COLOR.warning.text}>{w.message}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}

        {/* SECTION 3: RECOVERY FACTORS (2x2 GRID + FULL WIDTH ACTION BUTTON) */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col gap-3"
        >
          {/* 2x2 Grid of factors */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Sleep Engine", score: recoveryData.sleepScore, icon: <Moon className="w-4 h-4 text-white" /> },
              { label: "Consistency", score: recoveryData.consistencyScore, icon: <ShieldCheck className="w-4 h-4 text-white" /> }
            ].map((factor, i) => (
              <div key={i} className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col justify-between aspect-square hover:bg-white/[0.04] hover:border-white/10 transition-all duration-500 relative group`}>
                <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tr from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
                <div className={`flex justify-between items-center ${TEXT.tertiary} relative z-10 w-full`}>
                  {factor.icon}
                  <span className={`${TYPE.label} text-right max-w-[80%] leading-tight`}>{factor.label}</span>
                </div>
                <div className="space-y-1 mt-auto pt-4 flex flex-col z-10 relative">
                  <span className={`block ${TYPE.label}`}>Status Level</span>
                  <span className={`text-3xl md:text-4xl font-semibold tracking-tight ${FONT.display} ${TEXT.primary}`}>
                    {!recoveryData.isLocked ? formatPercentage(factor.score) : '--'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Progress Explanation Card */}
          {!recoveryData.isLocked && (
            <div className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-2 relative overflow-hidden`}>
              <div className="flex items-center justify-between gap-2">
                <span className={TYPE.label}>
                  {progressExplanation.primaryDriver === 'Strong Momentum' ? 'Current Momentum' : 'Current Bottleneck'}
                </span>
                <span className={badge(progressConfidenceBadge)}>{progressExplanation.confidence} Confidence</span>
              </div>
              <span className={`${FONT.body} text-sm font-semibold ${TEXT.primary}`}>
                {progressExplanation.primaryDriver}
              </span>
              <p className={`${TYPE.body.secondary} leading-relaxed`}>
                {progressExplanation.explanation}
              </p>
            </div>
          )}

          {/* Calorie Log vs Weight Trend Diagnosis Card */}
          {!recoveryData.isLocked && (
            <div className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col gap-2 relative overflow-hidden`}>
              <div className="flex items-center justify-between gap-2">
                <span className={TYPE.label}>Calorie ↔ Weight Check</span>
                <span className={badge(diagnosisConfidenceBadge)}>{progressDiagnosis.confidence} Confidence</span>
              </div>
              <span className={`${FONT.body} text-sm font-semibold ${TEXT.primary}`}>
                {progressDiagnosis.diagnosis}
              </span>
              <p className={`${TYPE.body.secondary} leading-relaxed`}>
                {progressDiagnosis.what}
              </p>
              <p className={`${TYPE.body.secondary} leading-relaxed`}>
                {progressDiagnosis.why}
              </p>
              <div className={`mt-1 pt-2 border-t ${BORDER.hairline}`}>
                <span className={`${FONT.body} text-xs ${TEXT.tertiary} leading-relaxed`}>
                  {progressDiagnosis.signal}
                </span>
              </div>
            </div>
          )}

          {/* Adaptive Target Review Card */}
          {review.severity === 'GREEN' ? (
            /* Minimized Optimal Calorie Target Row */
            <button
              onClick={() => setShowTargetReviewModal(true)}
              className={`w-full flex items-center justify-between py-2 px-4 ${RADIUS.md} border ${COLOR.success.border} ${COLOR.success.tint} hover:bg-emerald-500/[0.06] transition-all duration-300 ${FONT.body} active:scale-[0.99]`}
            >
              <div className="flex items-center gap-2">
                <div className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.success.solid} shadow-[0_0_6px_rgba(16,185,129,0.5)] shrink-0`} />
                <span className={`text-xs ${TEXT.secondary}`}>
                  Calorie target is optimal <span className={`font-semibold ${TEXT.primary}`}>({review.currentCalories} kcal)</span>.
                </span>
              </div>
              <div className={`flex items-center gap-0.5 text-xs uppercase tracking-[0.08em] ${COLOR.success.text} font-semibold shrink-0`}>
                <span>Analysis</span>
                <ChevronRight className="w-3 h-3" />
              </div>
            </button>
          ) : review.severity === 'GRAY' ? (
            /* Progress Tracker toward Calibration */
            <button
              onClick={() => setShowTargetReviewModal(true)}
              className={`w-full text-left ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-white/[0.04] hover:border-white/10 transition-all duration-300 flex flex-col gap-3 relative group overflow-hidden ${FONT.body} active:scale-[0.99]`}
            >
              <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tr from-white/[0.01] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />

              <div className="flex justify-between items-center w-full relative z-10">
                <div className="flex items-center gap-2">
                  <div className={`w-5 h-5 ${RADIUS.full} bg-zinc-500/10 border border-zinc-500/20 flex items-center justify-center shrink-0`}>
                    <Activity className={`w-3 h-3 ${TEXT.tertiary}`} />
                  </div>
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>Calibration Progress</span>
                </div>
                <span className={`text-xs uppercase tracking-[0.08em] ${TEXT.disabled} font-medium`}>
                  {recoveryData.calsByDay.size >= 4 ? 'Weight data needed' : `${recoveryData.calsByDay.size}/4 Days Logged`}
                </span>
              </div>

              <div className="flex items-end justify-between w-full relative z-10">
                <div className="flex flex-col gap-1 w-full max-w-[80%]">
                  <span className={`text-sm font-semibold ${TEXT.secondary} leading-tight`}>Adaptive calibration in progress</span>

                  {/* Progress Bar */}
                  <div className={`w-full bg-zinc-800/50 ${RADIUS.full} h-1.5 mt-1 relative overflow-hidden border ${BORDER.hairline}`}>
                    <div
                      className={`${COLOR.intelligence.solid} h-full ${RADIUS.full} transition-all duration-500`}
                      style={{ width: `${Math.min(100, (recoveryData.calsByDay.size / 4) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className={`flex items-center gap-0.5 text-xs ${TEXT.disabled} group-hover:text-zinc-400 transition-colors shrink-0`}>
                  <span>Details</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </button>
          ) : (
            /* Full Action Recommended Card (RED or AMBER) */
            <button
              onClick={() => setShowTargetReviewModal(true)}
              className={`w-full text-left ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-white/[0.04] hover:border-white/10 transition-all duration-300 flex flex-col gap-3 relative group overflow-hidden ${FONT.body} active:scale-[0.99]`}
            >
              <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tr from-white/[0.01] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />

              <div className="flex justify-between items-center w-full relative z-10">
                <div className="flex items-center gap-2">
                  <div className={`w-5 h-5 ${RADIUS.full} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
                    <Activity className={`w-3 h-3 ${COLOR.intelligence.text}`} />
                  </div>
                  <span className={`text-xs tracking-[0.08em] uppercase font-bold ${TEXT.tertiary}`}>Adaptive Target Review</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 ${RADIUS.full} ${
                    review.severity === 'AMBER' ? `${COLOR.warning.solid} shadow-[0_0_6px_rgba(245,158,11,0.5)]` :
                    `${COLOR.danger.solid} shadow-[0_0_6px_rgba(239,68,68,0.5)]`
                  }`} />
                  <span className={`text-xs uppercase tracking-[0.08em] ${TEXT.disabled} font-medium`}>
                    Review suggested
                  </span>
                </div>
              </div>

              <div className="flex items-end justify-between w-full relative z-10">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 leading-none mb-0.5">
                    <span className={`text-sm ${TEXT.disabled} line-through`}>{review.currentCalories}</span>
                    <span className={`${TEXT.disabled} text-xs`}>➔</span>
                    <span className={`text-base font-bold ${COLOR.success.text}`}>{review.recommendedCalories} kcal</span>
                  </div>
                  <span className={`text-xs ${TEXT.tertiary} max-w-[280px]`}>
                    {review.verdict}
                  </span>
                </div>
                <div className={`flex items-center gap-0.5 text-xs ${COLOR.intelligence.text} group-hover:text-indigo-300 transition-colors shrink-0 pb-0.5`}>
                  <span>View Analysis</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </button>
          )}
        </motion.div>


        {/* SECTION 5: RECOVERY INSIGHT CARD & STREAK */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-col gap-3"
        >
          <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} border ${COLOR.intelligence.border} ${COLOR.intelligence.tint}`}>
            <p className={`${TYPE.body.base} leading-relaxed`}>
              {recoveryData.insight}
            </p>
          </div>

        </motion.div>

        {/* Weekly Report CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.55 }}
          className="flex flex-col gap-2"
        >
          <span className={TYPE.label}>Weekly Report</span>
          <button
            disabled={recoveryData.isLocked}
            onClick={() => onOpenWeeklyReport?.()}
            className={`w-full ${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} border transition-all duration-300 flex items-center gap-4 text-left ${
              recoveryData.isLocked
                ? `${SURFACE.subtle} ${BORDER.hairline} opacity-40 cursor-not-allowed`
                : `${SURFACE.subtle} ${BORDER.hairline} hover:border-white/10 hover:bg-white/[0.04] active:scale-[0.99]`
            }`}
          >
            <div className={`w-10 h-10 ${RADIUS.full} bg-white/[0.03] border ${BORDER.hairline} flex items-center justify-center shrink-0`}>
              <FileText className={`w-5 h-5 ${recoveryData.isLocked ? TEXT.disabled : TEXT.primary}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1">
              <span className={`${FONT.body} text-sm ${TEXT.primary}`}>View This Week's Report</span>
              <span className={TYPE.body.secondary}>
                {recoveryData.isLocked ? "Unlocks after 7 days of tracking" : "Coach-style retrospective summary"}
              </span>
            </div>
            {!recoveryData.isLocked && <ChevronRight className={`w-4 h-4 ${TEXT.disabled}`} />}
          </button>
        </motion.div>

      </div>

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
              className="fixed inset-0 bg-black/85 backdrop-blur-sm z-[900]"
            />

            {/* Bottom-Sheet Panel */}
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.98 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed z-[1000] bottom-0 left-0 right-0 max-h-[85vh] m-3 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col ${FONT.body} overflow-hidden`}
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
                  className={`p-2 ${RADIUS.full} bg-white/5 hover:bg-white/10 ${TEXT.tertiary} hover:text-white transition-colors`}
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
                      <span className={`${COLOR.success.text} font-medium`}>✓</span>
                      <span>{review.evidenceWeightTrend}</span>
                    </div>
                    <div className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                      <span className={`${COLOR.success.text} font-medium`}>✓</span>
                      <span>{review.evidenceCalorieAdherence}</span>
                    </div>
                    <div className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                      <span className={`${COLOR.success.text} font-medium`}>✓</span>
                      <span>{review.evidenceRecoveryScore}</span>
                    </div>
                    <div className={`flex items-center gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                      <span className={`${COLOR.success.text} font-medium`}>✓</span>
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
    </div>
  );
}
