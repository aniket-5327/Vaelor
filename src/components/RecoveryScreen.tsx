import React, { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Moon, Activity, ShieldCheck, ChevronDown, X, Check, FileText, ChevronRight } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";

import { getAdherenceDate, getAdherenceDateStr } from "../utils/timeTracker";
import { formatPercentage, formatCalories, formatMacro, formatScore } from "../utils/formatters";
import { TYPOGRAPHY } from "../styles/typography";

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
  const [showRecommendations, setShowRecommendations] = useState(false);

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
    // Filter out future-dated logs to prevent epoch hijacking and scoring distortions
    const validSleepLogs = sleepLogs.filter(s => s.timestamp <= currentTime);
    const validFoodLogs = foodLogs.filter(f => f.timestamp <= currentTime);
    const validWeightLogs = weightLogs.filter(w => w.timestamp <= currentTime);

    const activeSleepDates = new Set(validSleepLogs.map(s => getAdherenceDateStr(s.timestamp)));
    const activeFoodDates = new Set(validFoodLogs.map(f => getAdherenceDateStr(f.timestamp)));

    const todayD = getAdherenceDate(currentTime);
    todayD.setHours(0, 0, 0, 0);
    const msPerDay = 24 * 60 * 60 * 1000;

    // --- 28-Day Inactivity Check (Excludes Weight Logs) ---
    const limit28Days = currentTime - 28 * 24 * 60 * 60 * 1000;
    const hasSleepIn28 = validSleepLogs.some(s => s.timestamp > limit28Days);
    const hasFoodIn28 = validFoodLogs.some(f => f.timestamp > limit28Days);
    const isInactive = !hasSleepIn28 && !hasFoodIn28;

    // --- Epoch-Based Unlock & Permanent Calibration Tracking ---
    let isLocked = true;
    let calibrationDays = 0;

    // Parse and sort unique active dates (days with sleep OR food logs) ascending
    const activeDatesSorted = Array.from(new Set([
      ...validSleepLogs.map(s => getAdherenceDateStr(s.timestamp)),
      ...validFoodLogs.map(f => getAdherenceDateStr(f.timestamp))
    ]))
      .map(dStr => new Date(dStr))
      .sort((a, b) => a.getTime() - b.getTime());

    if (!isInactive && activeDatesSorted.length > 0) {
      // Find the start of the current active epoch (demarcated by any gap >= 28 days)
      let epochStartIndex = 0;
      for (let i = 1; i < activeDatesSorted.length; i++) {
        const gapDays = (activeDatesSorted[i].getTime() - activeDatesSorted[i - 1].getTime()) / msPerDay;
        if (gapDays >= 28) {
          epochStartIndex = i;
        }
      }
      const epochStart = activeDatesSorted[epochStartIndex];

      // Find all fully logged days in the current epoch (both sleep AND food logged)
      const fullyLoggedDates = activeDatesSorted
        .slice(epochStartIndex)
        .filter(d => {
          const dStr = d.toDateString();
          return activeSleepDates.has(dStr) && activeFoodDates.has(dStr);
        });

      // Find the longest consecutive streak of fully logged days in the current epoch
      let maxConsecutive = 0;
      let consecutive = 0;
      let prevTime = 0;

      for (let i = 0; i < fullyLoggedDates.length; i++) {
        const currTime = fullyLoggedDates[i].getTime();
        if (i === 0) {
          consecutive = 1;
        } else {
          const diffDays = Math.round((currTime - prevTime) / msPerDay);
          if (diffDays === 1) {
            consecutive++;
          } else if (diffDays > 1) {
            consecutive = 1;
          }
        }
        if (consecutive > maxConsecutive) {
          maxConsecutive = consecutive;
        }
        prevTime = currTime;
      }

      isLocked = maxConsecutive < 7;

      // Count active days in the rolling 7-day window (DST-safe calendar arithmetic)
      for (let d = 0; d < 7; d++) {
        const day = new Date(todayD);
        day.setDate(day.getDate() - d);
        const dayStr = day.toDateString();
        if (activeSleepDates.has(dayStr) || activeFoodDates.has(dayStr)) {
          calibrationDays++;
        }
      }
    }

    // 7-day rolling window
    const oneWeekAgoTs = currentTime - 7 * msPerDay;
    const recentSleep = validSleepLogs.filter(s => s.timestamp > oneWeekAgoTs);
    const recentFood = validFoodLogs.filter(f => f.timestamp > oneWeekAgoTs);
    const recentWeight = validWeightLogs.filter(w => w.timestamp > oneWeekAgoTs);

    const hasSleepData = validSleepLogs.some(s => s.timestamp > oneWeekAgoTs);
    const hasFoodData = validFoodLogs.some(f => f.timestamp > oneWeekAgoTs);
    const hasWeightData = validWeightLogs.some(w => w.timestamp > oneWeekAgoTs);

    // Group by adherence day
    const sleepByDay = new Map<string, number>();
    recentSleep.forEach(s => {
      const d = getAdherenceDateStr(s.timestamp);
      sleepByDay.set(d, (sleepByDay.get(d) || 0) + s.totalMinutes);
    });

    const calsByDay = new Map<string, number>();
    const proByDay = new Map<string, number>();
    const carbsByDay = new Map<string, number>();
    const fatsByDay = new Map<string, number>();
    recentFood.forEach(f => {
      const d = getAdherenceDateStr(f.timestamp);
      calsByDay.set(d, (calsByDay.get(d) || 0) + f.calories);
      proByDay.set(d, (proByDay.get(d) || 0) + f.protein);
      carbsByDay.set(d, (carbsByDay.get(d) || 0) + f.carbs);
      fatsByDay.set(d, (fatsByDay.get(d) || 0) + f.fats);
    });

    // ===== CONFIDENCE MODEL =====
    const sleepDaysCount = sleepByDay.size;
    const foodDaysCount = calsByDay.size;
    let confidence = 'High';
    if (sleepDaysCount < 3 || foodDaysCount < 3) {
      confidence = 'Low';
    } else if (sleepDaysCount < 5 || foodDaysCount < 5) {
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
      // Divide by 7 so unlogged days penalize the score (prevents 1-day gaming).
      sleepScore = Math.min(100, total / 7);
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
      : sleepVariance > 1.5 ? 'consistency'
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

        // Calories Score (40% weight): target ±100 is 100, ±200 is 75, ±400 is 40, else 10
        const calsDiff = Math.abs(dCals - targetCals);
        const calsScore = calsDiff <= 100 ? 100 : calsDiff <= 200 ? 75 : calsDiff <= 400 ? 40 : 10;

        // Protein Score (30% weight): >= target is 100, >= target - 15 is 85, >= target - 30 is 50, else 20
        const proScore = dPro >= targetPro ? 100 : dPro >= targetPro - 15 ? 85 : dPro >= targetPro - 30 ? 50 : 20;

        // Carbs Score (15% weight): ±10 is 100, ±20 is 70, ±30 is 40, else 15
        const carbsDiff = Math.abs(dCarbs - targetCarbs);
        const carbsScore = carbsDiff <= 10 ? 100 : carbsDiff <= 20 ? 70 : carbsDiff <= 30 ? 40 : 15;

        // Fats Score (15% weight): ±10 is 100, ±15 is 70, ±20 is 40, else 15
        const fatsDiff = Math.abs(dFats - targetFats);
        const fatsScore = fatsDiff <= 10 ? 100 : fatsDiff <= 15 ? 70 : fatsDiff <= 20 ? 40 : 15;

        totalNS += calsScore * 0.40 + proScore * 0.30 + carbsScore * 0.15 + fatsScore * 0.15;
      });

      // Divide by 7 so unlogged days penalize the score (prevents 1-day gaming).
      nutritionScore = Math.min(100, totalNS / 7);
      avgDailyCals = totalCals / foodDayKeys.length;
      avgDailyPro = totalPro / foodDayKeys.length;
      avgDailyCarbs = totalCarbs / foodDayKeys.length;
      avgDailyFats = totalFats / foodDayKeys.length;
    }

    // ===== CONSISTENCY SCORE (both logs / 7, 20% weight) =====
    let daysWithBothLogs = 0;
    for (let d = 0; d < 7; d++) {
      const day = new Date(todayD);
      day.setDate(day.getDate() - d);
      const dayStr = day.toDateString();
      if (activeSleepDates.has(dayStr) && activeFoodDates.has(dayStr)) {
        daysWithBothLogs++;
      }
    }
    const consistencyScore = (daysWithBothLogs / 7) * 100;

    // ===== WEIGHT TREND SCORE (15% weight) =====
    let weightTrendScore = 50; // neutral default when no data
    let weightTrendDirection: 'up' | 'down' | 'stable' | 'none' = 'none';
    let weeklyWeightDelta = 0;

    // Group weight logs by calendar adherence day to prevent intraday fluctuation distortion
    const weightByDay = new Map<string, { total: number; count: number; timestamp: number }>();
    recentWeight.forEach(w => {
      const d = getAdherenceDateStr(w.timestamp);
      const existing = weightByDay.get(d);
      if (existing) {
        existing.total += w.weight;
        existing.count += 1;
        existing.timestamp = Math.max(existing.timestamp, w.timestamp);
      } else {
        weightByDay.set(d, { total: w.weight, count: 1, timestamp: w.timestamp });
      }
    });

    const uniqueDayWeights = Array.from(weightByDay.values()).map(data => ({
      weight: data.total / data.count,
      timestamp: data.timestamp
    }));

    if (uniqueDayWeights.length >= 2) {
      const sorted = [...uniqueDayWeights].sort((a, b) => a.timestamp - b.timestamp);
      const earliest = sorted[0];
      const latest = sorted[sorted.length - 1];
      const daysBetween = Math.max(1, (latest.timestamp - earliest.timestamp) / msPerDay);
      weeklyWeightDelta = ((latest.weight - earliest.weight) / daysBetween) * 7;

      // Expected weekly change ranges by strategy
      let expMin = -0.2, expMax = 0.2;
      if (strategy === 'Cut') { expMin = -0.7; expMax = -0.2; }
      else if (strategy === 'Lean Bulk') { expMin = 0.1; expMax = 0.4; }

      if (weeklyWeightDelta >= expMin && weeklyWeightDelta <= expMax) {
        weightTrendScore = 100;
        weightTrendDirection = 'stable';
      } else {
        const dist = weeklyWeightDelta < expMin
          ? Math.abs(weeklyWeightDelta - expMin)
          : Math.abs(weeklyWeightDelta - expMax);
        weightTrendScore = dist <= 0.3 ? 70 : 40;
        weightTrendDirection = weeklyWeightDelta > 0 ? 'up' : 'down';
      }
    } else if (uniqueDayWeights.length === 1 && answers.weight) {
      weeklyWeightDelta = uniqueDayWeights[0].weight - answers.weight;
      let expMin = -0.2, expMax = 0.2;
      if (strategy === 'Cut') { expMin = -0.7; expMax = -0.2; }
      else if (strategy === 'Lean Bulk') { expMin = 0.1; expMax = 0.4; }

      if (weeklyWeightDelta >= expMin && weeklyWeightDelta <= expMax) {
        weightTrendScore = 100;
        weightTrendDirection = 'stable';
      } else {
        const dist = weeklyWeightDelta < expMin
          ? Math.abs(weeklyWeightDelta - expMin)
          : Math.abs(weeklyWeightDelta - expMax);
        weightTrendScore = dist <= 0.3 ? 70 : 40;
        weightTrendDirection = weeklyWeightDelta > 0 ? 'up' : 'down';
      }
    }

    // ===== FINAL SCORE =====
    const baseScore = Math.round(
      sleepScore * 0.35 +
      nutritionScore * 0.30 +
      consistencyScore * 0.20 +
      weightTrendScore * 0.15
    );
    const finalScore = Math.min(100, Math.max(0, baseScore));

    // ===== WARNING ENGINE =====
    // severity: 'critical' → red (meaningful recovery impact), 'moderate' → amber (adherence drift)
    const warnings: { message: string; severity: 'critical' | 'moderate' }[] = [];

    if (confidence === 'Low') {
      warnings.push({ message: "Low Data Confidence: Less than 3 days of sleep or food logs recorded in the last week. Recovery score may not fully reflect current physiological state.", severity: 'moderate' });
    }

    let lowProteinDays = 0;
    let carbsDeviateDays = 0;
    let fatsDeviateDays = 0;
    let calorieDeviateDays = 0;

    foodDayKeys.forEach(day => {
      const pro = proByDay.get(day) || 0;
      const carb = carbsByDay.get(day) || 0;
      const fat = fatsByDay.get(day) || 0;
      const cals = calsByDay.get(day) || 0;

      if (pro < targetPro - 30) lowProteinDays++;
      if (carb < targetCarbs - 20 || carb > targetCarbs + 20) carbsDeviateDays++;
      if (fat < targetFats - 20 || fat > targetFats + 20) fatsDeviateDays++;
      if (Math.abs(cals - targetCals) > 150) calorieDeviateDays++;
    });

    if (lowProteinDays >= 3) {
      warnings.push({ message: `Protein critically low: deficit exceeds 30 g on ${lowProteinDays} days this week.`, severity: 'critical' });
    }
    if (carbsDeviateDays >= 3) {
      warnings.push({ message: `Carb intake off target by 20 g+ on ${carbsDeviateDays} days this week.`, severity: 'moderate' });
    }
    if (fatsDeviateDays >= 3) {
      warnings.push({ message: `Fat intake off target by 20 g+ on ${fatsDeviateDays} days this week.`, severity: 'moderate' });
    }
    if (calorieDeviateDays >= 3) {
      warnings.push({ message: `Sustained calorie drift: intake off target by > 150 kcal on ${calorieDeviateDays} days.`, severity: 'critical' });
    }

    if (uniqueDayWeights.length >= 2 || (uniqueDayWeights.length === 1 && answers.weight)) {
      if (strategy === 'Cut' && weeklyWeightDelta > 0.1) {
        warnings.push({ message: `Excessive weight gain (+${weeklyWeightDelta.toFixed(1)} kg/wk) on a Cut strategy.`, severity: 'critical' });
      } else if (strategy === 'Cut' && weeklyWeightDelta < -0.8) {
        warnings.push({ message: `Excessive weight loss (${weeklyWeightDelta.toFixed(1)} kg/wk) on a Cut strategy.`, severity: 'critical' });
      } else if (strategy === 'Lean Bulk' && weeklyWeightDelta < -0.1) {
        warnings.push({ message: `Excessive weight loss (${weeklyWeightDelta.toFixed(1)} kg/wk) on a Lean Bulk strategy.`, severity: 'critical' });
      } else if (strategy === 'Lean Bulk' && weeklyWeightDelta > 0.5) {
        warnings.push({ message: `Excessive weight gain (+${weeklyWeightDelta.toFixed(1)} kg/wk) on a Lean Bulk strategy.`, severity: 'critical' });
      }
    }

    // ===== DYNAMIC STATUS CARD DESCRIPTION =====
    let cnsStatus = "Calculating...";
    let cnsSub = "Need more tracking data.";
    let cnsExpanded = "Please track your sleep and nutrition to receive detailed readiness insights.";
    let cnsColor = "text-zinc-400";
    let iconColor = "text-zinc-600";

    const loggedDays = new Set([...Array.from(sleepByDay.keys()), ...foodDayKeys]);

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
            : `Readiness is moderate. Primary limiting factors: ${causeText}.${sleepAdvice} Focus on consistency over the next 7 days to lift your score.`;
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
            : `Readiness is low. Critical factors: ${causeText}.${sleepAdvice} Reduce training intensity and prioritise sleep and nutrition repair.`;
          cnsColor = "text-amber-400 font-bold";
          iconColor = "text-amber-500";
        } else {
          cnsStatus = "Critical fatigue";
          cnsSub = sleepScore < 75
            ? `Severe sleep deficit — ${avgSleepHours.toFixed(1)} hrs avg. Training at this readiness level risks injury and long-term adaptation loss.`
            : `System recovery severely impaired by ${causeText}.`;
          cnsExpanded = sleepScore < 75
            ? `At ${avgSleepHours.toFixed(1)} hrs, recovery systems are critically under-resourced. CNS repair, muscle protein synthesis, and hormonal balance all require sustained 7+ hr sleep windows.${sleepAdvice}`
            : `Readiness is critical. Severe deficits in: ${causeText}.${sleepAdvice} Suspend high-intensity training and focus entirely on sleep and recovery until score improves.`;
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
      calibrationDays,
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
      sleepIssueType
    };
  }, [sleepLogs, foodLogs, weightLogs, targetCals, targetPro, targetCarbs, targetFats, strategy, currentTime, answers.weight]);

  // ============================================================
  // TOP ACTIONS — Personalized, behavior-based recovery actions
  // Analyzes per-day patterns, food history, and weekly trends.
  // Generates fewer, higher-confidence recommendations over generic ones.
  // ============================================================
  const topActions = useMemo(() => {
    if (recoveryData.isLocked || !recoveryData.hasData) return [];

    const items: { title: string; context: string; action: string; impact: number }[] = [];

    // ── Helpers ──────────────────────────────────────────────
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
        // Pattern: did low-protein days also have low total calories?
        const lowProDays = proKeys.filter(d => (recoveryData.proByDay.get(d) || 0) < targetPro - 10);
        const lowProAlsoLowCal = lowProDays.filter(
          d => (recoveryData.calsByDay.get(d) || 0) < targetCals - 100
        );
        const isLowIntakePattern =
          lowProDays.length > 0 &&
          lowProAlsoLowCal.length / lowProDays.length >= 0.6;

        // Pattern: weekday vs weekend protein split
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

        let title: string, context: string, action: string;

        if (isLowIntakePattern) {
          title = 'Protein Drops on Lower-Intake Days';
          context = `Protein fell short on ${lowProDays.length} of ${proKeys.length} tracked days — mostly on days when total calories were also low. When eating volume drops, protein tends to fall furthest.`;
          action = foodHint
            ? `On any lighter day, log ${foodHint} first. Anchoring protein before other foods prevents the gap from compounding silently.`
            : `On lighter eating days, prioritise your highest-protein meal first to lock in protein before calories fill elsewhere.`;
        } else if (isWeekendDrop) {
          title = 'Weekend Protein Dropoff';
          context = `Protein averages ~${Math.round(wkdayProAvg)}g on weekdays but drops to ~${Math.round(wkendProAvg)}g on weekends — a ${Math.round(wkdayProAvg - wkendProAvg)}g gap compounding your weekly shortfall.`;
          action = foodHint
            ? `This weekend, plan one meal around ${foodHint}. It alone would close most of the weekend gap before it carries into the recovery score.`
            : `Plan one structured protein meal this weekend. Unstructured days are where protein targets slip most.`;
        } else {
          title = 'Consistent Protein Shortfall';
          context = `Averaging ${Math.round(recoveryData.avgDailyPro)}g daily against a ${Math.round(targetPro)}g target — a ${Math.round(deficit)}g gap across all ${proKeys.length} tracked days this week.`;
          action = foodHint
            ? `Add a serving of ${foodHint} to one meal today. Based on your recent logs, this single addition would close most of today's protein gap.`
            : `Prioritise a protein-first meal approach today. Daily gaps of this size are the hardest to recover from across a week.`;
        }

        items.push({ title, context, action, impact: deficit * 1.5 });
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

        let title: string, context: string, action: string;

        if (isWeekdayHeavy) {
          title = 'Calorie Gap on Weekdays';
          context = `Calories average ${Math.round(wkdayCalAvg)} kcal on weekdays vs ${Math.round(wkendCalAvg)} kcal on weekends. The ${Math.round(calDiff)} kcal shortfall is concentrated in the weekday pattern — likely from busier, less structured eating.`;
          action = `Add a consistent mid-morning or afternoon snack on work days. A small, repeatable addition closes the gap without disrupting meal structure.`;
        } else if (isWeekendHeavy) {
          title = 'Calorie Drop on Weekends';
          context = `Weekend intake averages ${Math.round(wkendCalAvg)} kcal — ${Math.round(targetCals - wkendCalAvg)} kcal below target. Weekdays are closer to plan at ${Math.round(wkdayCalAvg)} kcal. Unstructured days tend to mean skipped meals.`;
          action = `Plan one additional structured meal on weekend days. Logging meals in advance on weekends prevents the pattern from repeating.`;
        } else {
          title = `${Math.round(calDiff)} kcal Daily Shortfall`;
          context = `Averaging ${Math.round(recoveryData.avgDailyCals)} kcal against a ${Math.round(targetCals)} kcal target across ${calKeys.length} tracked days. A consistent deficit at this level slows recovery and reduces training adaptation over time.`;
          action = `Slightly increase portions at your most frequent logged meal. A ${Math.round(calDiff / 2)}–${Math.round(calDiff)} kcal addition distributed across two meals is the cleanest fix.`;
        }

        items.push({ title, context, action, impact: calDiff * 0.15 });
      } else if (calDiff < -50) {
        const surplus = Math.abs(calDiff);
        items.push({
          title: `${Math.round(surplus)} kcal Daily Surplus`,
          context: `Averaging ${Math.round(recoveryData.avgDailyCals)} kcal against a ${Math.round(targetCals)} kcal target — a ${Math.round(surplus)} kcal surplus across tracked days.`,
          action: `Review the portion size at your most calorie-dense logged meal. A reduction of ${Math.round(surplus * 0.6)}–${Math.round(surplus)} kcal at one sitting is usually enough to realign.`,
          impact: surplus * 0.15
        });
      }
    }

    // ── 3. Sleep ─────────────────────────────────────────────
    if (recoveryData.avgSleepHours > 0 && recoveryData.avgSleepHours < 7) {
      const sleepDeficit = 7 - recoveryData.avgSleepHours;
      const avgHrsFmt = `${Math.floor(recoveryData.avgSleepHours)}h ${Math.round((recoveryData.avgSleepHours % 1) * 60)}m`;

      let title: string, context: string, action: string;

      if (recoveryData.sleepIssueType === 'consistency') {
        title = 'Inconsistent Sleep Schedule';
        context = `Sleep duration swings ~${(Math.round(recoveryData.sleepVariance * 10) / 10).toFixed(1)} hrs between nights this week. Variable bedtimes disrupt the slow-wave and REM cycles that drive muscle repair and CNS recovery — even when total weekly hours appear acceptable.`;
        action = `Set one fixed wake-up time and hold it for 7 days regardless of bedtime. Consistent wake times reset circadian rhythm faster than any other single sleep intervention.`;
      } else {
        title = 'Sleep Below Recovery Threshold';
        context = `Averaging ${avgHrsFmt} nightly — ${Math.floor(sleepDeficit)}h ${Math.round((sleepDeficit % 1) * 60)}m below the 7-hour recovery minimum. Sleep is the highest-weighted factor in the recovery score at 35% of total readiness.`;
        action = `Move bedtime ${Math.round(sleepDeficit * 60)} minutes earlier tonight and maintain it for 3 consecutive nights. Brief, consistent extensions compound faster than a single long recovery night.`;
      }

      items.push({ title, context, action, impact: sleepDeficit * 45 });
    }

    // ── 4. Weight Trend Divergence ───────────────────────────
    if (recoveryData.weeklyWeightDelta !== 0) {
      if (strategy === 'Cut' && recoveryData.weeklyWeightDelta > 0.1) {
        items.push({
          title: 'Weight Trending Up on a Cut',
          context: `Weight moved +${recoveryData.weeklyWeightDelta.toFixed(1)} kg this week against a Cut target of −0.2 to −0.7 kg/wk. A positive weekly trend indicates calorie balance is in surplus.`,
          action: `Audit the largest calorie meal in your recent logs. Reducing one high-calorie addition today is usually enough to flip the weekly balance back to deficit.`,
          impact: Math.abs(recoveryData.weeklyWeightDelta - (-0.4)) * 30
        });
      } else if (strategy === 'Cut' && recoveryData.weeklyWeightDelta < -0.8) {
        items.push({
          title: 'Dropping Weight Too Fast',
          context: `Losing ${Math.abs(recoveryData.weeklyWeightDelta).toFixed(1)} kg/wk on a Cut — above the −0.7 kg safe ceiling. Aggressive loss rates accelerate muscle catabolism and directly suppress the recovery markers this engine tracks.`,
          action: `Add 200–250 kcal to today's intake distributed across two meals. Slowing the rate protects the lean tissue that drives long-term physique outcomes.`,
          impact: Math.abs(recoveryData.weeklyWeightDelta - (-0.4)) * 30
        });
      } else if (strategy === 'Lean Bulk' && recoveryData.weeklyWeightDelta < -0.1) {
        items.push({
          title: 'Weight Dropping on a Bulk',
          context: `Weight trended −${Math.abs(recoveryData.weeklyWeightDelta).toFixed(1)} kg this week while targeting a +0.1 to +0.4 kg/wk Lean Bulk. Negative balance at this phase directly limits hypertrophy and recovery capacity.`,
          action: `Add 200–300 kcal to the meal closest to training today. Closing the energy gap is the highest-priority recovery action this week.`,
          impact: Math.abs(recoveryData.weeklyWeightDelta - 0.25) * 30
        });
      } else if (strategy === 'Lean Bulk' && recoveryData.weeklyWeightDelta > 0.5) {
        items.push({
          title: 'Gaining Faster Than Planned',
          context: `+${recoveryData.weeklyWeightDelta.toFixed(1)} kg this week exceeds the +0.4 kg/wk Lean Bulk ceiling. Rates above this consistently increase the fat-to-muscle ratio of the gain.`,
          action: `Reduce your highest-calorie logged meal by 150–200 kcal for the next 3–4 days and re-evaluate the trend before making larger adjustments.`,
          impact: Math.abs(recoveryData.weeklyWeightDelta - 0.25) * 30
        });
      }
    }

    // ── 5. Consistency (only when significantly low) ─────────
    if (recoveryData.consistencyScore < 75) {
      const missingDays = 7 - Math.round(recoveryData.consistencyScore / 100 * 7);
      const todayBase = new Date();
      todayBase.setHours(0, 0, 0, 0);
      const missingDayNames: string[] = [];
      for (let d = 0; d < 7; d++) {
        const day = new Date(todayBase);
        day.setDate(day.getDate() - d);
        if (!recoveryData.loggedDays.has(day.toDateString())) {
          missingDayNames.push(day.toLocaleDateString('en-US', { weekday: 'short' }));
        }
      }
      items.push({
        title: 'Recovery Data Gaps',
        context: `${missingDays} of the last 7 days ${missingDays === 1 ? 'has' : 'have'} missing sleep or food logs${missingDayNames.length > 0 ? ` (${missingDayNames.slice(0, 3).join(', ')})` : ''}. Incomplete days lower the score directly via the 20% consistency weighting.`,
        action: `Log tonight's sleep and today's meals, even if approximate. Partial entries are meaningfully better than no data for calibrating your readiness score.`,
        impact: (100 - recoveryData.consistencyScore) * 0.20
      });
    }

    // Sort by impact. With sparse data produce 1 high-confidence rec; otherwise top 3.
    items.sort((a, b) => b.impact - a.impact);
    const limit = proKeys.length < 3 && calKeys.length < 3 ? 1 : 3;
    return items.slice(0, limit);
  }, [recoveryData, targetCals, targetPro, targetCarbs, targetFats, strategy]);

  const actionableMessage = useMemo(() => {
    if (recoveryData.isLocked) return "Log data to unlock recommendations";
    if (topActions.length === 0) return "Maintain optimal habits";
    return topActions[0].title;
  }, [recoveryData.isLocked, topActions]);

  useEffect(() => {
    if (topActions.length > 0 && !recoveryData.isLocked) {
      try {
        const storedStr = localStorage.getItem('vaelor_rec_history') || '[]';
        const history = JSON.parse(storedStr);
        const snapshot = JSON.stringify(topActions);
        const dateKey = new Date().toDateString();
        const exists = history.find((h: any) => h.dateKey === dateKey);

        if (!exists || exists.rec !== snapshot) {
          const filtered = history.filter((h: any) => h.dateKey !== dateKey);
          filtered.unshift({ dateKey, timestamp: Date.now(), rec: snapshot });
          localStorage.setItem('vaelor_rec_history', JSON.stringify(filtered.slice(0, 30)));
        }
      } catch(e) {}
    }
  }, [topActions, recoveryData.isLocked]);

  return (
    <div onScroll={onScroll} className="flex flex-col h-full bg-[#030305] text-zinc-100 no-scrollbar relative overflow-y-auto w-full p-6" style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
      <div className="relative z-10 flex flex-col space-y-8 max-w-lg mx-auto w-full pt-4">

        {/* Header */}
        <div className="space-y-1">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="text-3xl font-light tracking-tight text-white mb-2"
          >
            Recovery & Readiness
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="text-sm font-light text-white"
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
                style={{ filter: "drop-shadow(0px 0px 10px rgba(139,92,246,0.35))" }}
              />
              <circle cx="88" cy="88" r="68" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
              <defs>
                <linearGradient id="premiumRecoveryGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#a78bfa" />
                  <stop offset="50%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#3b82f6" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-light tracking-tighter text-white font-sans">{!recoveryData.isLocked ? formatScore(recoveryData.finalScore) : '--'}</span>
            </div>
          </div>
          <div className="mt-4 flex flex-col items-center gap-3 max-w-xs mx-auto text-center">
            <div className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-white/[0.02] border border-white/10 shadow-[0_0_12px_rgba(255,255,255,0.02)] backdrop-blur-md">
              <span className="text-[10px] font-semibold text-white tracking-widest font-sans uppercase">
                System Readiness Score
              </span>
            </div>
            <span className="text-[10px] text-white font-normal leading-relaxed">
              Measures recovery quality, nutritional adherence, consistency, and physiological preparedness.
            </span>
          </div>
        </motion.div>

        {/* SECTION 2: Calibration State (shown while locked) */}
        {recoveryData.isLocked && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col gap-3"
          >
            {/* Main calibration card */}
            <div className="p-5 rounded-2xl border border-amber-500/15 bg-amber-500/[0.03] flex flex-col gap-4 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-amber-500/[0.03] to-transparent pointer-events-none" />

              {/* Header row */}
              <div className="flex items-center justify-between relative z-10">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-[10px] uppercase font-sans tracking-[0.2em] text-amber-400 font-semibold">Calibrating</span>
                </div>
                <span className="text-[10px] text-zinc-500 font-sans">
                  {Math.round((recoveryData.calibrationDays / 7) * 100)}% complete
                </span>
              </div>

              {/* Day counter */}
              <div className="flex flex-col gap-1 relative z-10">
                <span className="text-2xl font-light text-white tracking-tight">
                  Day {recoveryData.calibrationDays} of 7
                </span>
                <span className="text-xs font-light text-zinc-400">
                  {7 - recoveryData.calibrationDays > 0
                    ? `Full analysis unlocks in ${7 - recoveryData.calibrationDays} more day${7 - recoveryData.calibrationDays !== 1 ? 's' : ''} of tracking`
                    : 'Finalising recovery analysis…'}
                </span>
              </div>

              {/* Progress bar */}
              <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden relative z-10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500/70 to-amber-400"
                  initial={{ width: 0 }}
                  animate={{ width: `${(recoveryData.calibrationDays / 7) * 100}%` }}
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
                <div key={i} className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col gap-1.5 items-center">
                  <div className="text-zinc-500">{item.icon}</div>
                  <span className="text-xl font-light text-white">{item.value}</span>
                  <span className="text-[10px] text-zinc-500 font-sans">{item.label} days</span>
                </div>
              ))}
            </div>

            {/* Early Insights — shown only once some data exists */}
            {recoveryData.hasData && (recoveryData.hasSleepData || recoveryData.hasFoodData) && (
              <div className="p-4 rounded-xl border border-white/5 bg-white/[0.02] flex flex-col gap-3">
                <span className="text-[10px] uppercase font-sans tracking-[0.15em] text-zinc-500">Early Insights</span>
                <div className="flex flex-col gap-2.5">
                  {recoveryData.hasSleepData && recoveryData.avgSleepHours > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-light text-zinc-400">Avg Sleep</span>
                      <span className="text-xs font-mono text-white">{recoveryData.avgSleepHours.toFixed(1)} hrs</span>
                    </div>
                  )}
                  {recoveryData.hasFoodData && recoveryData.avgDailyPro > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-light text-zinc-400">Avg Protein</span>
                      <span className="text-xs font-mono text-white">{Math.round(recoveryData.avgDailyPro)}g</span>
                    </div>
                  )}
                  {recoveryData.hasFoodData && recoveryData.avgDailyCals > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-light text-zinc-400">Avg Calories</span>
                      <span className="text-xs font-mono text-white">{Math.round(recoveryData.avgDailyCals)} kcal</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Explanation */}
            <div className="px-4 py-3 rounded-xl border border-white/[0.04] bg-white/[0.01]">
              <p className="text-[11px] font-light text-zinc-500 leading-relaxed">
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
            className="flex flex-col border border-white/5 bg-[#0a0a0c]/80 rounded-2xl relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/[0.03] to-purple-500/[0.02] pointer-events-none" />
            <button
              onClick={() => setIsCnsExpanded(!isCnsExpanded)}
              className="p-5 flex flex-col w-full text-left relative z-10 transition-colors hover:bg-white/[0.02]"
            >
              <div className="flex items-center gap-3 mb-2 w-full">
                <Activity className={`w-4 h-4 ${recoveryData.iconColor}`} />
                <span className={TYPOGRAPHY.label.emphasized}>Recovery Readiness</span>
                <div className="flex-1" />
                <span className={`text-sm font-normal ${recoveryData.cnsColor}`}>{recoveryData.cnsStatus}</span>
                <ChevronDown className={`w-4 h-4 text-zinc-500 transition-transform duration-200 ml-1 ${isCnsExpanded ? 'rotate-180' : ''}`} />
              </div>
              <p className="text-sm font-light text-zinc-300 leading-relaxed max-w-[90%] mt-1">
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
                  <div className="px-5 pb-5 pt-1 border-t border-white/5">
                    <p className="text-xs font-light text-zinc-400 leading-relaxed">
                      {recoveryData.cnsExpanded}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* SECTION: Warning Alerts */}
        {!recoveryData.isLocked && recoveryData.warnings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="p-4 rounded-xl border border-red-500/10 bg-red-500/[0.02] flex flex-col gap-2"
          >
            <div className="flex items-center gap-2 mb-1">
              <span className={TYPOGRAPHY.label.emphasized}>Active Physiological Warnings</span>
            </div>
            <ul className="list-disc list-inside text-xs font-light text-zinc-400 space-y-1.5">
              {recoveryData.warnings.map((w, idx) => (
                <li key={idx} className="leading-relaxed">
                  <span className={w.severity === 'critical' ? 'text-red-300' : 'text-amber-300'}>{w.message}</span>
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
          className="flex flex-col gap-3.5"
        >
          {/* 2x2 Grid of factors */}
          <div className="grid grid-cols-2 gap-3.5">
            {[
              { label: "Sleep Engine", score: recoveryData.sleepScore, icon: <Moon className="w-4 h-4 text-white" /> },
              { label: "Consistency", score: recoveryData.consistencyScore, icon: <ShieldCheck className="w-4 h-4 text-white" /> }
            ].map((factor, i) => (
              <div key={i} className="p-4 rounded-xl bg-[#0a0a0c] border border-white/5 flex flex-col justify-between aspect-square hover:bg-[#111114] hover:border-white/10 transition-all duration-500 relative group">
                <div className="absolute inset-0 rounded-xl bg-gradient-to-tr from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
                <div className="flex justify-between items-center text-zinc-400 relative z-10 w-full">
                  {factor.icon}
                  <span className={`${TYPOGRAPHY.label.base} text-right max-w-[80%] leading-tight`}>{factor.label}</span>
                </div>
                <div className="space-y-1 mt-auto pt-4 flex flex-col z-10 relative">
                  <span className={`block ${TYPOGRAPHY.label.base}`}>Status Level</span>
                  <span className="text-3xl md:text-4xl font-medium tracking-tight font-sans text-white">
                    {!recoveryData.isLocked ? formatPercentage(factor.score) : '--'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Action Plan Button (Full Width) */}
          <button
            disabled={recoveryData.isLocked}
            onClick={() => setShowRecommendations(true)}
            className={`w-full p-4 rounded-2xl border transition-all duration-300 relative overflow-hidden group flex items-center justify-between text-left ${
              recoveryData.isLocked
                ? 'bg-[#0a0a0c] border-white/5 opacity-50 cursor-not-allowed'
                : 'bg-[#0a0a0c] border-white/5 hover:border-white/10 hover:bg-[#111114]'
            }`}
          >
            <div className="flex items-center gap-4 relative z-10">
               <div className="w-10 h-10 rounded-full bg-white/[0.03] border border-white/5 flex items-center justify-center">
                  <Activity className={`w-5 h-5 ${recoveryData.isLocked ? 'text-zinc-600' : 'text-white'}`} />
               </div>
               <div className="flex flex-col gap-0.5">
                  <span className={TYPOGRAPHY.label.emphasized}>Action Plan</span>
                  <span className="text-sm font-normal text-white">
                     {recoveryData.isLocked ? "Log data to unlock recommendations" : actionableMessage}
                  </span>
               </div>
            </div>
            {!recoveryData.isLocked && (
               <ChevronDown className="w-5 h-5 text-zinc-500 group-hover:text-white transition-colors duration-200" />
            )}
          </button>
        </motion.div>


        {/* SECTION 5: RECOVERY INSIGHT CARD & STREAK */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-col gap-3"
        >
          <div className="p-4 rounded-xl border border-indigo-500/10 bg-indigo-500/[0.02]">
            <p className="text-sm font-light text-indigo-100 leading-relaxed">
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
          <span className="text-[10px] uppercase font-sans tracking-[0.15em] text-zinc-500">Weekly Report</span>
          <button
            disabled={recoveryData.isLocked}
            onClick={() => onOpenWeeklyReport?.()}
            className={`w-full p-4 rounded-2xl border transition-all duration-300 flex items-center gap-4 text-left ${
              recoveryData.isLocked
                ? 'bg-[#0a0a0c] border-white/5 opacity-40 cursor-not-allowed'
                : 'bg-[#0a0a0c] border-white/5 hover:border-white/10 hover:bg-[#111114]'
            }`}
          >
            <div className="w-10 h-10 rounded-full bg-white/[0.03] border border-white/5 flex items-center justify-center shrink-0">
              <FileText className={`w-5 h-5 ${recoveryData.isLocked ? 'text-zinc-600' : 'text-white'}`} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1">
              <span className="text-sm font-light text-white">View This Week's Report</span>
              <span className="text-xs font-light text-zinc-500">
                {recoveryData.isLocked ? "Unlocks after 7 days of tracking" : "Coach-style retrospective summary"}
              </span>
            </div>
            {!recoveryData.isLocked && <ChevronRight className="w-4 h-4 text-zinc-500" />}
          </button>
        </motion.div>

      </div>

      {/* Top Actions Bottom Sheet */}
      <AnimatePresence>
        {showRecommendations && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 sm:p-6" style={{ zIndex: 9999 }}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowRecommendations(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 40 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 40 }}
              transition={{ duration: 0.4, type: "spring", bounce: 0.2 }}
              className="relative w-full max-w-sm bg-[#0a0a0a] border border-white/10 rounded-[32px] overflow-hidden flex flex-col mt-auto sm:mt-0"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 pb-10 flex flex-col gap-6">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col gap-1">
                    <span className={TYPOGRAPHY.label.base}>Action Plan</span>
                    <h2 className={`text-2xl font-light text-white tracking-tight leading-tight`}>
                      {topActions.length > 0 ? "Top Recovery Issues" : "Recovery Optimal"}
                    </h2>
                  </div>
                  <button onClick={() => setShowRecommendations(false)} className="p-2 -mr-2 -mt-2 text-zinc-500 hover:text-white transition-colors bg-[#111] rounded-full">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {topActions.length > 0 ? (
                  <div className="flex flex-col gap-4">
                    {topActions.map((action, idx) => (
                      <div key={idx} className="p-4 bg-white/[0.03] border border-white/5 rounded-2xl flex flex-col gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                            <span className="text-[10px] font-semibold text-white">{idx + 1}</span>
                          </div>
                          <span className="text-sm font-medium text-white leading-snug">{action.title}</span>
                        </div>
                        <p className="text-xs font-light text-zinc-400 leading-relaxed">{action.context}</p>
                        <p className="text-xs font-light text-white leading-relaxed">{action.action}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-5 bg-emerald-500/[0.05] border border-emerald-500/10 rounded-2xl flex flex-col items-center gap-2 text-center">
                    <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center mb-1">
                      <Check className="w-5 h-5 text-emerald-400" />
                    </div>
                    <span className="text-sm font-medium text-emerald-200">All recovery factors are performing optimally.</span>
                    <span className="text-xs text-zinc-400 font-light">Continue maintaining your current habits for sustained results.</span>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
