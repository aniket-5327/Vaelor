/**
 * WeeklyReportScreen — Weekly Intelligence Report
 *
 * Coach-style retrospective: "How did my week go and what do I focus on next week?"
 * Distinct from RecoveryScreen which answers: "How am I doing right now?"
 *
 * Scoring (recoveryData) and top-action detection (topActions) are delegated to
 * the shared engine in src/utils/recoveryEngine.ts. This screen layers its own
 * (intentionally more concise) status + card copy on top of the shared facts.
 */

import React, { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { FileText, Copy, Check } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";
import { getAdherenceDate, getAdherenceDateStr } from "../utils/timeTracker";
import { computeRecoveryData, computeCalibration, computeTopActionFacts, TopActionFact } from "../utils/recoveryEngine";

/** A rendered top-action card: title + supporting context + recommended action + impact rank. */
interface TopAction {
  title: string;
  context: string;
  action: string;
  impact: number;
}

// ============================================================
// FACT → COPY MAPPER (WeeklyReportScreen voice — the more concise variant)
// Detection/thresholds/impact/ordering live in recoveryEngine.computeTopActionFacts().
// This maps each structured fact to WeeklyReportScreen's exact card copy — unchanged.
// ============================================================
function factToAction(fact: TopActionFact): TopAction {
  switch (fact.type) {
    case 'protein': {
      const foodHint = fact.foodHint;
      let title: string, context: string, action: string;
      if (fact.pattern === 'lowIntake') {
        title = "Protein Drops on Lower-Intake Days";
        context = `Protein fell short on ${fact.lowProDaysCount} of ${fact.trackedProDays} tracked days — mostly on days when total calories were also low. When eating volume drops, protein tends to fall furthest.`;
        action = foodHint
          ? `On any lighter day, log ${foodHint} first. Anchoring protein before other foods prevents the gap from compounding silently.`
          : `On lighter eating days, prioritise your highest-protein meal first to lock in protein before calories fill elsewhere.`;
      } else if (fact.pattern === 'weekendDrop') {
        title = "Weekend Protein Dropoff";
        context = `Protein averages ~${Math.round(fact.wkdayProAvg)}g on weekdays but drops to ~${Math.round(fact.wkendProAvg)}g on weekends — a ${Math.round(fact.wkdayProAvg - fact.wkendProAvg)}g gap compounding your weekly shortfall.`;
        action = foodHint
          ? `This weekend, plan one meal around ${foodHint}. It alone would close most of the weekend gap before it carries into the recovery score.`
          : `Plan one structured protein meal this weekend. Unstructured days are where protein targets slip most.`;
      } else {
        title = "Consistent Protein Shortfall";
        context = `Averaging ${Math.round(fact.avgDailyPro)}g daily against a ${Math.round(fact.targetPro)}g target — a ${Math.round(fact.deficit)}g gap across all ${fact.trackedProDays} tracked days this week.`;
        action = foodHint
          ? `Add a serving of ${foodHint} to one meal today. Based on your recent logs, this single addition would close most of today's protein gap.`
          : `Prioritise a protein-first meal approach today. Daily gaps of this size are the hardest to recover from across a week.`;
      }
      return { title, context, action, impact: fact.impact };
    }
    case 'calorieDeficit': {
      let title: string, context: string, action: string;
      if (fact.pattern === 'weekdayHeavy') {
        title = "Calorie Gap on Weekdays";
        context = `Calories average ${Math.round(fact.wkdayCalAvg)} kcal on weekdays vs ${Math.round(fact.wkendCalAvg)} kcal on weekends. The ${Math.round(fact.calDiff)} kcal shortfall is concentrated in the weekday pattern.`;
        action = `Add a consistent mid-morning or afternoon snack on work days. A small, repeatable addition closes the gap without disrupting meal structure.`;
      } else if (fact.pattern === 'weekendHeavy') {
        title = "Calorie Drop on Weekends";
        context = `Weekend intake averages ${Math.round(fact.wkendCalAvg)} kcal — ${Math.round(fact.targetCals - fact.wkendCalAvg)} kcal below target. Weekdays are closer to plan at ${Math.round(fact.wkdayCalAvg)} kcal.`;
        action = `Plan one additional structured meal on weekend days. Logging meals in advance on weekends prevents the pattern from repeating.`;
      } else {
        title = `${Math.round(fact.calDiff)} kcal Daily Shortfall`;
        context = `Averaging ${Math.round(fact.avgDailyCals)} kcal against a ${Math.round(fact.targetCals)} kcal target across ${fact.trackedCalDays} tracked days.`;
        action = `Slightly increase portions at your most frequent logged meal. A ${Math.round(fact.calDiff / 2)}–${Math.round(fact.calDiff)} kcal addition distributed across two meals is the cleanest fix.`;
      }
      return { title, context, action, impact: fact.impact };
    }
    case 'calorieSurplus':
      return {
        title: `${Math.round(fact.surplus)} kcal Daily Surplus`,
        context: `Averaging ${Math.round(fact.avgDailyCals)} kcal against a ${Math.round(fact.targetCals)} kcal target — a ${Math.round(fact.surplus)} kcal surplus across tracked days.`,
        action: `Review the portion size at your most calorie-dense logged meal. A reduction of ${Math.round(fact.surplus * 0.6)}–${Math.round(fact.surplus)} kcal at one sitting is usually enough to realign.`,
        impact: fact.impact,
      };
    case 'sleep': {
      const avgHrsFmt = `${Math.floor(fact.avgSleepHours)}h ${Math.round((fact.avgSleepHours % 1) * 60)}m`;
      if (fact.pattern === 'consistency') {
        return {
          title: "Inconsistent Sleep Schedule",
          context: `Sleep duration swings ~${(Math.round(fact.sleepVariance * 10) / 10).toFixed(1)} hrs between nights this week. Variable bedtimes disrupt the slow-wave and REM cycles that drive muscle repair and CNS recovery.`,
          action: `Set one fixed wake-up time and hold it for 7 days regardless of bedtime. Consistent wake times reset circadian rhythm faster than any other single sleep intervention.`,
          impact: fact.impact,
        };
      }
      return {
        title: "Sleep Below Recovery Threshold",
        context: `Averaging ${avgHrsFmt} nightly — ${Math.floor(fact.sleepDeficit)}h ${Math.round((fact.sleepDeficit % 1) * 60)}m below the 7-hour recovery minimum. Sleep is the highest-weighted factor in the recovery score at 35%.`,
        action: `Move bedtime ${Math.round(fact.sleepDeficit * 60)} minutes earlier tonight and maintain it for 3 consecutive nights. Brief, consistent extensions compound faster than a single long recovery night.`,
        impact: fact.impact,
      };
    }
    case 'weightTrend': {
      const wd = fact.weeklyWeightDelta;
      if (fact.pattern === 'cutGain') {
        return {
          title: "Weight Trending Up on a Cut",
          context: `Weight moved +${wd.toFixed(1)} kg this week against a Cut target of −0.2 to −0.7 kg/wk.`,
          action: `Audit the largest calorie meal in your recent logs. Reducing one high-calorie addition today is usually enough to flip the weekly balance back to deficit.`,
          impact: fact.impact,
        };
      }
      if (fact.pattern === 'cutLossFast') {
        return {
          title: "Dropping Weight Too Fast",
          context: `Losing ${Math.abs(wd).toFixed(1)} kg/wk on a Cut — above the −0.7 kg safe ceiling.`,
          action: `Add 200–250 kcal to today's intake distributed across two meals. Slowing the rate protects lean tissue.`,
          impact: fact.impact,
        };
      }
      if (fact.pattern === 'bulkLoss') {
        return {
          title: "Weight Dropping on a Bulk",
          context: `Weight trended −${Math.abs(wd).toFixed(1)} kg this week while targeting a +0.1 to +0.4 kg/wk Lean Bulk.`,
          action: `Add 200–300 kcal to the meal closest to training today. Closing the energy gap is the highest-priority recovery action this week.`,
          impact: fact.impact,
        };
      }
      return {
        title: "Gaining Faster Than Planned",
        context: `+${wd.toFixed(1)} kg this week exceeds the +0.4 kg/wk Lean Bulk ceiling.`,
        action: `Reduce your highest-calorie logged meal by 150–200 kcal for the next 3–4 days and re-evaluate the trend before making larger adjustments.`,
        impact: fact.impact,
      };
    }
    case 'consistency':
      return {
        title: "Recovery Data Gaps",
        context: `${fact.missingDays} of the last 7 days ${fact.missingDays === 1 ? "has" : "have"} missing sleep or food logs${fact.missingDayNames.length > 0 ? ` (${fact.missingDayNames.slice(0, 3).join(", ")})` : ""}. Incomplete days lower the score directly via the 20% consistency weighting.`,
        action: `Log tonight's sleep and today's meals, even if approximate. Partial entries are meaningfully better than no data for calibrating your readiness score.`,
        impact: fact.impact,
      };
  }
}

interface WeeklyReportScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  biomechanics: any;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export function WeeklyReportScreen({
  answers,
  foodLogs,
  sleepLogs,
  weightLogs,
  biomechanics,
  onScroll,
}: WeeklyReportScreenProps) {
  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const targetCals = biomechanics.targetCalories;
  const targetPro = biomechanics.macros.protein.grams;
  const targetCarbs = biomechanics.macros.carbs.grams;
  const targetFats = biomechanics.macros.fats.grams;
  const strategy: string = biomechanics.recommendedStrategy;

  // ============================================================
  // USER-RELATIVE JOURNEY WEEKS
  // Weeks are numbered from the user's earliest tracked log (Day 1-7 = Week 1,
  // Day 8-14 = Week 2, …) — never calendar weeks. This makes the header weekday-
  // independent and guarantees a future calendar date can never appear.
  // weekStartTime / weekEndTimeExclusive are real timestamps derived from
  // adherence-day boundaries (each adherence day runs 4:30 AM -> 4:30 AM).
  // Logs are filtered directly to this window for the report's analytics —
  // no fake/future "currentTime" is passed to the recovery engine.
  // Calibration is computed separately from full history (see recoveryData
  // below) so it is unaffected by this windowing.
  // ============================================================
  const journey = useMemo(() => {
    const msPerDay = 24 * 60 * 60 * 1000;
    const adherenceOffsetMs = 4.5 * 60 * 60 * 1000; // adherence day boundary = 4:30 AM local

    // Day 1 = earliest tracked timestamp across food, sleep, and weight.
    let earliest = Infinity;
    for (const f of foodLogs) if (f.timestamp < earliest) earliest = f.timestamp;
    for (const s of sleepLogs) if (s.timestamp < earliest) earliest = s.timestamp;
    for (const w of weightLogs) if (w.timestamp < earliest) earliest = w.timestamp;
    const hasHistory = earliest !== Infinity;

    // Work in adherence-day space so boundaries match the rest of the engine.
    const startDay = getAdherenceDate(hasHistory ? earliest : currentTime);
    startDay.setHours(0, 0, 0, 0);
    const todayDay = getAdherenceDate(currentTime);
    todayDay.setHours(0, 0, 0, 0);

    const daysSinceStart = Math.max(
      1,
      Math.round((todayDay.getTime() - startDay.getTime()) / msPerDay) + 1
    );
    const weekNumber = Math.ceil(daysSinceStart / 7);
    const weekStartDay = (weekNumber - 1) * 7 + 1;
    const weekEndDay = weekNumber * 7;
    const currentDay = daysSinceStart;
    const isComplete = currentDay >= weekEndDay;
    // In-progress weeks show up to today; complete weeks show the full 7-day block.
    const displayEndDay = isComplete ? weekEndDay : currentDay;

    // Explicit journey-week window, as real timestamps: [weekStartTime, weekEndTimeExclusive).
    const startDayTime = startDay.getTime();
    const weekStartTime = startDayTime + (weekStartDay - 1) * msPerDay + adherenceOffsetMs;
    const weekEndTimeExclusive = startDayTime + weekEndDay * msPerDay + adherenceOffsetMs;

    const label = `Week ${weekNumber}${isComplete ? " Complete" : " (In Progress)"}`;
    const dayRange = `Days ${weekStartDay}-${displayEndDay}`;

    return {
      weekNumber, weekStartDay, weekEndDay, currentDay, daysSinceStart,
      isComplete, displayEndDay, startDayTime, weekStartTime, weekEndTimeExclusive, label, dayRange,
    };
  }, [foodLogs, sleepLogs, weightLogs, currentTime]);

  // Logs that fall within the current journey week's window — this is the
  // exact data set the weekly report analyzes (requirement: "only analyze
  // logs that fall within that specific user-relative week").
  const journeyFoodLogs = useMemo(
    () => foodLogs.filter(f => f.timestamp >= journey.weekStartTime && f.timestamp < journey.weekEndTimeExclusive),
    [foodLogs, journey.weekStartTime, journey.weekEndTimeExclusive]
  );
  const journeySleepLogs = useMemo(
    () => sleepLogs.filter(s => s.timestamp >= journey.weekStartTime && s.timestamp < journey.weekEndTimeExclusive),
    [sleepLogs, journey.weekStartTime, journey.weekEndTimeExclusive]
  );
  const journeyWeightLogs = useMemo(
    () => weightLogs.filter(w => w.timestamp >= journey.weekStartTime && w.timestamp < journey.weekEndTimeExclusive),
    [weightLogs, journey.weekStartTime, journey.weekEndTimeExclusive]
  );

  // ============================================================
  // RECOVERY ENGINE — scoring delegated to recoveryEngine.computeRecoveryData.
  // This screen layers its own (concise) status copy on top of the shared data.
  // ============================================================
  const recoveryData = useMemo(() => {
    // Scoring, calibration, weight-trend, confidence, and warning generation are
    // delegated to the shared engine (single source of truth — see
    // src/utils/recoveryEngine.ts). WeeklyReportScreen layers its own
    // (intentionally simpler) status copy on top, exactly as before.
    const r = computeRecoveryData({
      // Analytics window = exactly the current journey week's logs (pre-filtered
      // above), not a rolling 7-day window or a fake future "currentTime".
      foodLogs: journeyFoodLogs, sleepLogs: journeySleepLogs, weightLogs: journeyWeightLogs,
      currentTime: Math.min(journey.weekEndTimeExclusive, currentTime),
      targetCals, targetPro, targetCarbs, targetFats, strategy,
      bodyweightFallback: answers.weight,
    });

    // Calibration is a full-history, real-time concept (single source of truth —
    // see recoveryEngine.computeCalibration) and must NOT be derived from the
    // journey-week-filtered logs above, which would make it look "uncalibrated"
    // for users on Week 2+.
    const calibration = computeCalibration(foodLogs, sleepLogs, currentTime);
    const isLocked = calibration.isLocked;
    const calibrationProgressDays = calibration.calibrationProgressDays;
    const calibrationRequiredDays = calibration.calibrationRequiredDays;

    // Unrounded scores preserve the original `< 75` copy thresholds exactly.
    const sleepScore = r.sleepScoreRaw;
    const nutritionScore = r.nutritionScoreRaw;
    const consistencyScore = r.consistencyScoreRaw;
    const weightTrendScore = r.weightTrendScoreRaw;
    const {
      finalScore, warnings,
      recentSleep, recentFood, recentWeight,
      hasSleepData, hasFoodData, hasWeightData,
      weeklyWeightDelta, weightTrendDirection,
      avgSleepHours, avgDailyCals, avgDailyPro, avgDailyCarbs, avgDailyFats,
      calsByDay, proByDay, carbsByDay, fatsByDay, sleepByDay,
      sleepVariance, sleepIssueType,
    } = r;

    // Status copy (retained for cnsStatus/cnsSub — used in score breakdown)
    let cnsStatus = "Calculating...";
    let cnsSub = "Need more tracking data.";
    let cnsColor = "text-zinc-400";

    const loggedDays = r.loggedDays;

    if (loggedDays.size > 0) {
      if (finalScore >= 80) {
        cnsStatus = "High Readiness";
        cnsSub = "Recovery optimal. Body and nervous system primed for training.";
        cnsColor = "text-emerald-400";
      } else {
        const causes: string[] = [];
        if (sleepScore < 75) causes.push(`sleep averaging ${avgSleepHours.toFixed(1)} hrs nightly`);
        if (nutritionScore < 75) {
          if (avgDailyCals > 0 && Math.abs(avgDailyCals - targetCals) > 150) {
            causes.push(`calories off target by ${Math.round(Math.abs(avgDailyCals - targetCals))} kcal`);
          } else {
            causes.push("macro target deviations");
          }
        }
        if (consistencyScore < 75) causes.push(`tracking consistency at ${Math.round(consistencyScore)}%`);
        const causeText = causes.length > 0 ? causes.join(", ") : "minor recovery deviations";

        if (finalScore >= 60) {
          cnsStatus = "Moderate Readiness";
          cnsSub = `Recovery limited by ${causeText}.`;
          cnsColor = "text-white";
        } else if (finalScore >= 40) {
          cnsStatus = "Low Readiness";
          cnsSub = `Recovery compromised due to ${causeText}.`;
          cnsColor = "text-amber-400";
        } else {
          cnsStatus = "Critical Fatigue";
          cnsSub = `System recovery severely impaired by ${causeText}.`;
          cnsColor = "text-red-400";
        }
      }
    }

    return {
      sleepScore: Math.round(sleepScore),
      nutritionScore: Math.round(nutritionScore),
      consistencyScore: Math.round(consistencyScore),
      weightTrendScore: Math.round(weightTrendScore),
      finalScore,
      cnsStatus, cnsSub, cnsColor,
      hasData: loggedDays.size > 0,
      isLocked,
      recentFood, recentSleep, recentWeight,
      loggedDays,
      warnings,
      calibrationProgressDays,
      calibrationRequiredDays,
      hasSleepData, hasFoodData, hasWeightData,
      weeklyWeightDelta, weightTrendDirection,
      avgSleepHours, avgDailyCals, avgDailyPro, avgDailyCarbs, avgDailyFats,
      calsByDay, proByDay, carbsByDay, fatsByDay,
      sleepByDay, sleepVariance, sleepIssueType,
    };
  }, [journeyFoodLogs, journeySleepLogs, journeyWeightLogs, foodLogs, sleepLogs, currentTime, journey.weekEndTimeExclusive, targetCals, targetPro, targetCarbs, targetFats, strategy, answers.weight]);

  // ============================================================
  // TOP ACTIONS — detection, thresholds, impact ranking, and the top-N limit are
  // computed by the shared engine (recoveryEngine.computeTopActionFacts). This
  // screen only maps each structured fact to its own card copy via factToAction.
  // ============================================================
  const topActions = useMemo(() => {
    return computeTopActionFacts({ recoveryData, targetCals, targetPro, strategy }).map(factToAction);
  }, [recoveryData, targetCals, targetPro, targetCarbs, targetFats, strategy]);

  // ============================================================
  // REPORT-SPECIFIC DERIVED DATA
  // ============================================================
  const dataConfidencePct = useMemo(() => {
    const msPerDay = 24 * 60 * 60 * 1000;
    const sleepDates = new Set(journeySleepLogs.map(s => getAdherenceDateStr(s.timestamp)));
    const foodDates = new Set(journeyFoodLogs.map(f => getAdherenceDateStr(f.timestamp)));
    let fullyLoggedDays = 0;
    for (let dayNum = journey.weekStartDay; dayNum <= journey.weekEndDay; dayNum++) {
      const dayStr = new Date(journey.startDayTime + (dayNum - 1) * msPerDay).toDateString();
      if (sleepDates.has(dayStr) && foodDates.has(dayStr)) fullyLoggedDays++;
    }
    return Math.min(100, Math.round((fullyLoggedDays / 7) * 100));
  }, [journeySleepLogs, journeyFoodLogs, journey.weekStartDay, journey.weekEndDay, journey.startDayTime]);

  const calAdherenceDays = useMemo(() => {
    let count = 0;
    recoveryData.calsByDay.forEach(cals => {
      if (Math.abs(cals - targetCals) / targetCals <= 0.10) count++;
    });
    return count;
  }, [recoveryData.calsByDay, targetCals]);

  const proAdherenceDays = useMemo(() => {
    let count = 0;
    recoveryData.proByDay.forEach(pro => {
      if (pro >= targetPro - 15) count++;
    });
    return count;
  }, [recoveryData.proByDay, targetPro]);

  const calDelta = Math.round(recoveryData.avgDailyCals - targetCals);
  const proDelta = Math.round(recoveryData.avgDailyPro - targetPro);

  // "Week In One Sentence" + coach paragraph — generated from existing data, no AI or API
  const weeklyNarrative = useMemo(() => {
    if (!recoveryData.hasData) return null;

    const {
      finalScore, sleepScore, nutritionScore, consistencyScore,
      avgSleepHours, hasSleepData, hasFoodData, weeklyWeightDelta,
      sleepByDay, calsByDay, recentWeight, isLocked,
    } = recoveryData;

    // ── One-sentence headline ──
    let oneSentence: string;
    if (isLocked) {
      oneSentence = "Not enough data yet — keep tracking to generate your weekly report.";
    } else if (!hasSleepData && !hasFoodData) {
      oneSentence = "No data recorded this week.";
    } else {
      const activeSources = [
        hasSleepData ? { name: "sleep", score: sleepScore } : null,
        hasFoodData ? { name: "nutrition", score: nutritionScore } : null,
        { name: "consistency", score: consistencyScore },
      ].filter(Boolean) as { name: string; score: number }[];
      const worst = activeSources.reduce((a, b) => a.score < b.score ? a : b);

      if (finalScore >= 80) {
        if (proAdherenceDays >= 5 && calAdherenceDays >= 5) {
          oneSentence = "Strong week. Recovery remained high and protein adherence stayed consistent.";
        } else if (worst.score >= 75) {
          oneSentence = "Strong week with high readiness across all recovery factors.";
        } else if (worst.name === "sleep" && avgSleepHours > 0) {
          oneSentence = `Strong week overall. Sleep averaged ${avgSleepHours.toFixed(1)} hrs but recovery held up through solid nutrition.`;
        } else {
          oneSentence = "Strong week with high readiness across most recovery factors.";
        }
      } else if (finalScore >= 60) {
        if (worst.name === "sleep" && avgSleepHours > 0 && avgSleepHours < 7) {
          oneSentence = nutritionScore >= 70
            ? "Sleep consistency limited recovery despite solid nutrition execution."
            : `Sleep averaged ${avgSleepHours.toFixed(1)} hrs this week — below the recovery threshold.`;
        } else if (worst.name === "nutrition") {
          oneSentence = proAdherenceDays < 4 && hasFoodData
            ? "Protein adherence was the primary bottleneck this week."
            : "Nutrition consistency fell short of target, limiting recovery potential this week.";
        } else if (worst.name === "consistency") {
          oneSentence = "Incomplete tracking days made it harder to measure recovery accurately this week.";
        } else {
          oneSentence = "Moderate week — one or more recovery factors fell short of target.";
        }
      } else {
        if (worst.name === "sleep") {
          oneSentence = `Sleep was significantly below threshold this week, limiting recovery to ${finalScore}/100.`;
        } else if (worst.name === "nutrition") {
          oneSentence = `Nutrition adherence broke down across multiple factors, limiting recovery to ${finalScore}/100.`;
        } else {
          oneSentence = `Recovery was significantly impaired this week, scoring ${finalScore}/100.`;
        }
      }
    }

    // ── Coach paragraph ──
    let coachParagraph = "";
    if (!isLocked) {
      const parts: string[] = [];

      parts.push(`Your readiness scored ${finalScore}/100 this week on your ${strategy} strategy.`);

      if (hasSleepData && avgSleepHours > 0) {
        const nights = sleepByDay.size;
        const nightLabel = `${nights} tracked night${nights !== 1 ? "s" : ""}`;
        if (avgSleepHours >= 7.5) {
          parts.push(`Sleep averaged ${avgSleepHours.toFixed(1)} hours across ${nightLabel}, well above the recovery threshold.`);
        } else if (avgSleepHours >= 7) {
          parts.push(`Sleep averaged ${avgSleepHours.toFixed(1)} hours across ${nightLabel}, clearing the 7-hour minimum.`);
        } else {
          parts.push(`Sleep averaged ${avgSleepHours.toFixed(1)} hours across ${nightLabel} — ${(7 - avgSleepHours).toFixed(1)} hours short of the recovery minimum.`);
        }
      }

      if (hasFoodData && calsByDay.size > 0) {
        const td = calsByDay.size;
        const actualProGap = Math.abs(Math.round(recoveryData.avgDailyPro - targetPro));
        if (proAdherenceDays >= 5) {
          parts.push(`Protein target was hit on ${proAdherenceDays} of ${td} tracked days, keeping muscle support consistent.`);
        } else if (proAdherenceDays > 0) {
          parts.push(`Protein target was hit on ${proAdherenceDays} of ${td} tracked days — an average shortfall of ${actualProGap > 0 ? `${actualProGap}g daily` : "less than 15g daily"}.`);
        } else {
          parts.push(`Protein target was missed on all ${td} tracked days, with an average daily shortfall of ${actualProGap}g.`);
        }

        if (Math.abs(calDelta) <= 100) {
          parts.push(`Calorie intake stayed within ${Math.abs(calDelta)} kcal of target on average.`);
        } else if (calDelta < 0) {
          parts.push(`Calories averaged ${Math.abs(calDelta)} kcal below target across tracked days.`);
        } else {
          parts.push(`Calories averaged ${calDelta} kcal above target across tracked days.`);
        }
      }

      if (weeklyWeightDelta !== 0 && recentWeight.length > 0) {
        const dir = weeklyWeightDelta > 0 ? "+" : "";
        let weightCtx = "";
        if (strategy === "Cut") {
          if (weeklyWeightDelta >= -0.7 && weeklyWeightDelta <= -0.2) weightCtx = ", on track for your Cut strategy";
          else if (weeklyWeightDelta > -0.2) weightCtx = ", above the target Cut rate";
          else weightCtx = ", below the safe Cut floor";
        } else if (strategy === "Lean Bulk") {
          if (weeklyWeightDelta >= 0.1 && weeklyWeightDelta <= 0.4) weightCtx = ", on track for your Lean Bulk";
          else if (weeklyWeightDelta < 0.1) weightCtx = ", below the target Bulk rate";
          else weightCtx = ", above the safe Bulk ceiling";
        }
        parts.push(`Weight moved ${dir}${weeklyWeightDelta.toFixed(1)} kg this week${weightCtx}.`);
      }

      if (recoveryData.hasSleepData || recoveryData.hasFoodData) {
        if (dataConfidencePct >= 70) {
          parts.push(`Data quality was high at ${dataConfidencePct}% weekly coverage.`);
        } else if (dataConfidencePct >= 40) {
          parts.push(`${dataConfidencePct}% of days had complete logs — more consistent tracking will sharpen these insights.`);
        } else if (dataConfidencePct > 0) {
          parts.push(`Only ${dataConfidencePct}% of days were fully logged, limiting the accuracy of this report.`);
        }
      }

      coachParagraph = parts.join(" ");
    }

    return { oneSentence, coachParagraph };
  }, [recoveryData, proAdherenceDays, calAdherenceDays, dataConfidencePct, strategy, calDelta, targetPro]);

  // Factor data for "Why This Week Scored What It Did" section
  const factors = [
    {
      label: "Sleep",
      score: recoveryData.sleepScore,
      sub: recoveryData.avgSleepHours > 0 ? `${recoveryData.avgSleepHours.toFixed(1)} hrs avg` : "No data",
      barColor: "bg-indigo-500/60",
      textColor: "text-indigo-400",
    },
    {
      label: "Nutrition",
      score: recoveryData.nutritionScore,
      sub: recoveryData.avgDailyCals > 0 ? `${Math.round(recoveryData.avgDailyCals)} kcal avg` : "No data",
      barColor: "bg-amber-500/60",
      textColor: "text-amber-400",
    },
    {
      label: "Consistency",
      score: recoveryData.consistencyScore,
      sub: `${recoveryData.calsByDay.size}/7 days logged`,
      barColor: "bg-emerald-500/60",
      textColor: "text-emerald-400",
    },
    {
      label: "Weight Trend",
      score: recoveryData.weightTrendScore,
      sub: recoveryData.weeklyWeightDelta !== 0
        ? `${recoveryData.weeklyWeightDelta > 0 ? "+" : ""}${recoveryData.weeklyWeightDelta.toFixed(1)} kg/wk`
        : "No data",
      barColor: "bg-sky-500/60",
      textColor: "text-sky-400",
    },
  ];

  // Share Report state
  const [copied, setCopied] = useState(false);

  function generateReportText(): string {
    const lines: string[] = [
      "VAELOR WEEKLY REPORT",
      `${journey.label} · ${journey.dayRange}`,
      "",
      `Readiness: ${recoveryData.hasData && !recoveryData.isLocked ? `${recoveryData.finalScore}/100` : "Calibrating"}`,
      "",
    ];

    if (recoveryData.hasFoodData) {
      lines.push("Nutrition");
      lines.push(`• Calories on target: ${calAdherenceDays}/7 days`);
      lines.push(`• Protein on target: ${proAdherenceDays}/7 days`);
      if (recoveryData.avgDailyCals > 0) lines.push(`• Avg calories: ${Math.round(recoveryData.avgDailyCals)} kcal/day`);
      if (recoveryData.avgDailyPro > 0) lines.push(`• Avg protein: ${Math.round(recoveryData.avgDailyPro)}g/day`);
      lines.push("");
    }

    if (recoveryData.hasSleepData && recoveryData.avgSleepHours > 0) {
      lines.push("Sleep");
      lines.push(`• Average: ${recoveryData.avgSleepHours.toFixed(1)} hrs/night`);
      lines.push("");
    }

    if (recoveryData.warnings.length > 0) {
      lines.push("Issues");
      recoveryData.warnings.forEach(w => lines.push(`• ${w.message}`));
      lines.push("");
    }

    if (topActions.length > 0) {
      lines.push("Primary Focus");
      lines.push(`• ${topActions[0].title} — ${topActions[0].action}`);
    }

    return lines.join("\n");
  }

  function handleCopy() {
    navigator.clipboard.writeText(generateReportText()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div
      className="w-full h-full overflow-y-auto bg-[#050505] font-sans"
      onScroll={onScroll}
      style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
    >
      <div className="px-5 flex flex-col gap-5 max-w-lg mx-auto">

        {/* ── SECTION 1: Week Header ── */}
        <div style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}>
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="text-3xl font-light tracking-tight text-white mb-2"
          >
            Weekly Report
          </motion.h1>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
            className="flex items-center justify-between"
          >
            <div className="flex flex-col">
              <span className="text-sm font-medium text-zinc-300">{journey.label}</span>
              <span className="text-xs font-light text-zinc-500">{journey.dayRange}</span>
            </div>
            <span
              className={`text-[10px] font-mono uppercase tracking-[0.15em] px-2 py-1 rounded-full border ${
                dataConfidencePct >= 70
                  ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/[0.05]"
                  : dataConfidencePct >= 40
                  ? "text-amber-400 border-amber-500/20 bg-amber-500/[0.05]"
                  : "text-zinc-500 border-white/[0.06] bg-white/[0.02]"
              }`}
            >
              {dataConfidencePct}% data
            </span>
          </motion.div>
        </div>

        {/* ── Empty state ── */}
        {!recoveryData.hasData && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-5 py-12 flex flex-col items-center gap-3 text-center"
          >
            <span className="text-sm text-zinc-500 font-light">No data for this week yet.</span>
            <span className="text-xs text-zinc-600 font-light leading-relaxed max-w-[200px]">
              Log food, sleep, and weight to generate your weekly report.
            </span>
          </motion.div>
        )}

        {/* ── SECTION 2: Week In Review — one-sentence hero ── */}
        {weeklyNarrative && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE, delay: 0.12 }}
            className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-5 py-6 flex flex-col gap-3"
          >
            <p className="text-[10px] uppercase font-mono tracking-[0.2em] text-zinc-600">
              Week in Review
            </p>
            <p className="text-xl font-light text-white leading-snug tracking-tight">
              {weeklyNarrative.oneSentence}
            </p>

            {/* Calibration progress bar — inside hero when locked */}
            {recoveryData.isLocked && (
              <div className="pt-1 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-600 font-mono">Calibrating</span>
                  <span className="text-[10px] text-zinc-600 font-mono">
                    {recoveryData.calibrationProgressDays}/{recoveryData.calibrationRequiredDays} days
                  </span>
                </div>
                <div className="h-0.5 w-full rounded-full bg-white/[0.05] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500/60 to-amber-400"
                    initial={{ width: 0 }}
                    animate={{ width: `${(recoveryData.calibrationProgressDays / recoveryData.calibrationRequiredDays) * 100}%` }}
                    transition={{ duration: 1.2, ease: EASE, delay: 0.3 }}
                  />
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ── SECTION 3: Weekly Story — coach paragraph ── */}
        {weeklyNarrative && !recoveryData.isLocked && weeklyNarrative.coachParagraph && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.2 }}
            className="flex flex-col gap-2"
          >
            <p className="text-[10px] uppercase font-mono tracking-[0.2em] text-zinc-600">
              This Week
            </p>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-5 py-5">
              <p className="text-sm font-light text-zinc-300 leading-[1.7]">
                {weeklyNarrative.coachParagraph}
              </p>
            </div>
          </motion.div>
        )}

        {/* ── SECTION 4: Nutrition Summary ── */}
        {recoveryData.hasFoodData && !recoveryData.isLocked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.28 }}
            className="flex flex-col gap-2"
          >
            <p className="text-[10px] uppercase font-mono tracking-[0.2em] text-zinc-600">
              Nutrition
            </p>
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-5 py-4 flex flex-col gap-4">

              {/* Calories row */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-zinc-500 font-light">Avg Calories</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-white font-light tabular-nums">
                      {Math.round(recoveryData.avgDailyCals)} kcal
                    </span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                        Math.abs(calDelta) <= 100
                          ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/[0.05]"
                          : "text-amber-400 border-amber-500/20 bg-amber-500/[0.05]"
                      }`}
                    >
                      {calDelta > 0 ? "+" : ""}{calDelta}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-zinc-600 font-mono">
                  <span>Target {Math.round(targetCals)} kcal</span>
                  <span>{calAdherenceDays}/7 days on target</span>
                </div>
              </div>

              <div className="h-px bg-white/[0.04]" />

              {/* Protein row */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-zinc-500 font-light">Avg Protein</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-white font-light tabular-nums">
                      {Math.round(recoveryData.avgDailyPro)}g
                    </span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                        proDelta >= -15
                          ? "text-emerald-400 border-emerald-500/20 bg-emerald-500/[0.05]"
                          : "text-red-400 border-red-500/20 bg-red-500/[0.05]"
                      }`}
                    >
                      {proDelta > 0 ? "+" : ""}{proDelta}g
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-zinc-600 font-mono">
                  <span>Target {Math.round(targetPro)}g</span>
                  <span>{proAdherenceDays}/7 days on target</span>
                </div>
              </div>

              {/* Carbs + Fats secondary */}
              {(recoveryData.avgDailyCarbs > 0 || recoveryData.avgDailyFats > 0) && (
                <>
                  <div className="h-px bg-white/[0.04]" />
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-zinc-600 font-mono">Avg Carbs</span>
                      <span className="text-xs text-zinc-400 font-light tabular-nums">
                        {Math.round(recoveryData.avgDailyCarbs)}g
                        <span className="text-zinc-600"> / {Math.round(targetCarbs)}g</span>
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-zinc-600 font-mono">Avg Fats</span>
                      <span className="text-xs text-zinc-400 font-light tabular-nums">
                        {Math.round(recoveryData.avgDailyFats)}g
                        <span className="text-zinc-600"> / {Math.round(targetFats)}g</span>
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}

        {/* ── SECTION 5: Issues This Week ── */}
        {!recoveryData.isLocked && recoveryData.warnings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.34 }}
            className="flex flex-col gap-2"
          >
            <p className="text-[10px] uppercase font-mono tracking-[0.2em] text-zinc-600">
              Issues This Week
            </p>
            <div className="flex flex-col gap-1.5">
              {recoveryData.warnings.map((w, i) => (
                <div
                  key={i}
                  className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${
                    w.severity === "critical"
                      ? "border-red-500/15 bg-red-500/[0.03]"
                      : "border-amber-500/15 bg-amber-500/[0.03]"
                  }`}
                >
                  <div
                    className={`w-1 h-1 rounded-full shrink-0 mt-[5px] ${
                      w.severity === "critical" ? "bg-red-400" : "bg-amber-400"
                    }`}
                  />
                  <span
                    className={`text-xs font-light leading-relaxed ${
                      w.severity === "critical" ? "text-red-300/90" : "text-amber-300/90"
                    }`}
                  >
                    {w.message}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ── SECTION 6: Why This Week Scored What It Did (demoted 4-factor grid) ── */}
        {recoveryData.hasData && !recoveryData.isLocked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.40 }}
            className="flex flex-col gap-2"
          >
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase font-mono tracking-[0.2em] text-zinc-600">
                Why This Week Scored What It Did
              </p>
              <span className="text-xs font-mono text-zinc-600 tabular-nums">
                {recoveryData.finalScore}/100
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {factors.map(factor => (
                <div
                  key={factor.label}
                  className="rounded-xl bg-white/[0.02] border border-white/[0.05] px-4 py-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono tracking-[0.12em] text-zinc-600 uppercase">
                      {factor.label}
                    </span>
                    <span className={`text-sm font-light ${factor.textColor}`}>
                      {Math.round(factor.score)}
                    </span>
                  </div>
                  <div className="h-px w-full rounded-full bg-white/[0.04] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${factor.barColor}`}
                      style={{ width: `${factor.score}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-zinc-600 font-light">{factor.sub}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ── SECTION 7: Primary Focus Next Week (single card, no list) ── */}
        {topActions.length > 0 && !recoveryData.isLocked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.46 }}
            className="flex flex-col gap-2"
          >
            <p className="text-[10px] uppercase font-mono tracking-[0.2em] text-zinc-600">
              Primary Focus Next Week
            </p>
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-5 py-5 flex flex-col gap-3">
              <span className="text-base font-light text-white leading-snug">
                {topActions[0].title}
              </span>
              <span className="text-[12px] text-zinc-500 font-light leading-relaxed">
                {topActions[0].context}
              </span>
              <div className="h-px bg-white/[0.04]" />
              <span className="text-[12px] text-zinc-300 font-light leading-relaxed">
                {topActions[0].action}
              </span>
            </div>
          </motion.div>
        )}

        {/* ── SECTION 8: Share Report ── */}
        {recoveryData.hasData && !recoveryData.isLocked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.52 }}
            className="flex flex-col gap-2 pb-2"
          >
            <p className="text-[10px] uppercase font-mono tracking-[0.2em] text-zinc-600">
              Share
            </p>
            <button
              onClick={handleCopy}
              className="w-full flex items-center gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.10] active:scale-[0.985] transition-all duration-150 px-5 py-4 text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.07] flex items-center justify-center shrink-0">
                {copied
                  ? <Check className="w-4 h-4 text-emerald-400" />
                  : <Copy className="w-4 h-4 text-zinc-500" />
                }
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className={`text-[13px] font-light leading-snug transition-colors duration-200 ${copied ? "text-emerald-400" : "text-white"}`}>
                  {copied ? "Copied to clipboard" : "Copy Report"}
                </span>
                <span className="text-[11px] text-zinc-600 font-light">
                  Plain text — paste into a message to your coach
                </span>
              </div>
              {!copied && <FileText className="w-4 h-4 text-zinc-600 shrink-0" />}
            </button>
          </motion.div>
        )}

      </div>
    </div>
  );
}
