/**
 * WeeklyReportScreen — Weekly Intelligence Report
 *
 * Coach-style retrospective: "How did my week go and what do I focus on next week?"
 * Distinct from RecoveryScreen which answers: "How am I doing right now?"
 *
 * Scoring calculations (recoveryData + topActions useMemos) are verbatim-copied
 * from RecoveryScreen — pending extraction to src/utils/recoveryEngine.ts.
 * See duplication audit in commit message.
 */

import React, { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { FileText, ChevronRight, Copy, Check } from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";
import { getAdherenceDate, getAdherenceDateStr } from "../utils/timeTracker";

interface WeeklyReportScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  biomechanics: any;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

function getWeekDateRange(): string {
  const today = new Date();
  const day = today.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(today);
  mon.setDate(today.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${fmt(mon)} – ${fmt(sun)}`;
}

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
  // RECOVERY ENGINE — verbatim from RecoveryScreen
  // Source: RecoveryScreen.tsx lines 43–536
  // Pending extraction to src/utils/recoveryEngine.ts
  // ============================================================
  const recoveryData = useMemo(() => {
    const validSleepLogs = sleepLogs.filter(s => s.timestamp <= currentTime);
    const validFoodLogs = foodLogs.filter(f => f.timestamp <= currentTime);
    const validWeightLogs = weightLogs.filter(w => w.timestamp <= currentTime);

    const activeSleepDates = new Set(validSleepLogs.map(s => getAdherenceDateStr(s.timestamp)));
    const activeFoodDates = new Set(validFoodLogs.map(f => getAdherenceDateStr(f.timestamp)));

    const todayD = getAdherenceDate(currentTime);
    todayD.setHours(0, 0, 0, 0);
    const msPerDay = 24 * 60 * 60 * 1000;

    const limit28Days = currentTime - 28 * 24 * 60 * 60 * 1000;
    const hasSleepIn28 = validSleepLogs.some(s => s.timestamp > limit28Days);
    const hasFoodIn28 = validFoodLogs.some(f => f.timestamp > limit28Days);
    const isInactive = !hasSleepIn28 && !hasFoodIn28;

    let isLocked = true;
    let calibrationDays = 0;

    const activeDatesSorted = Array.from(new Set([
      ...validSleepLogs.map(s => getAdherenceDateStr(s.timestamp)),
      ...validFoodLogs.map(f => getAdherenceDateStr(f.timestamp))
    ]))
      .map(dStr => new Date(dStr))
      .sort((a, b) => a.getTime() - b.getTime());

    if (!isInactive && activeDatesSorted.length > 0) {
      let epochStartIndex = 0;
      for (let i = 1; i < activeDatesSorted.length; i++) {
        const gapDays = (activeDatesSorted[i].getTime() - activeDatesSorted[i - 1].getTime()) / msPerDay;
        if (gapDays >= 28) epochStartIndex = i;
      }

      const fullyLoggedDates = activeDatesSorted
        .slice(epochStartIndex)
        .filter(d => {
          const dStr = d.toDateString();
          return activeSleepDates.has(dStr) && activeFoodDates.has(dStr);
        });

      let maxConsecutive = 0;
      let consecutive = 0;
      let prevTime = 0;

      for (let i = 0; i < fullyLoggedDates.length; i++) {
        const currTime = fullyLoggedDates[i].getTime();
        if (i === 0) {
          consecutive = 1;
        } else {
          const diffDays = Math.round((currTime - prevTime) / msPerDay);
          if (diffDays === 1) consecutive++;
          else if (diffDays > 1) consecutive = 1;
        }
        if (consecutive > maxConsecutive) maxConsecutive = consecutive;
        prevTime = currTime;
      }

      isLocked = maxConsecutive < 7;

      for (let d = 0; d < 7; d++) {
        const day = new Date(todayD);
        day.setDate(day.getDate() - d);
        const dayStr = day.toDateString();
        if (activeSleepDates.has(dayStr) || activeFoodDates.has(dayStr)) calibrationDays++;
      }
    }

    const oneWeekAgoTs = currentTime - 7 * msPerDay;
    const recentSleep = validSleepLogs.filter(s => s.timestamp > oneWeekAgoTs);
    const recentFood = validFoodLogs.filter(f => f.timestamp > oneWeekAgoTs);
    const recentWeight = validWeightLogs.filter(w => w.timestamp > oneWeekAgoTs);

    const hasSleepData = validSleepLogs.some(s => s.timestamp > oneWeekAgoTs);
    const hasFoodData = validFoodLogs.some(f => f.timestamp > oneWeekAgoTs);
    const hasWeightData = validWeightLogs.some(w => w.timestamp > oneWeekAgoTs);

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

    const sleepDaysCount = sleepByDay.size;
    const foodDaysCount = calsByDay.size;
    let confidence = "High";
    if (sleepDaysCount < 3 || foodDaysCount < 3) confidence = "Low";
    else if (sleepDaysCount < 5 || foodDaysCount < 5) confidence = "Medium";

    // Sleep Score (35%)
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
      sleepScore = Math.min(100, total / 7);
      avgSleepHours = (totalMins / sleepDayValues.length) / 60;
    }

    const sleepDayMins = Array.from(sleepByDay.values());
    const sleepVariance = sleepDayMins.length >= 2
      ? (Math.max(...sleepDayMins) - Math.min(...sleepDayMins)) / 60
      : 0;
    const sleepIssueType: "consistency" | "duration" | "none" =
      sleepScore >= 75 ? "none"
      : sleepVariance > 1.5 ? "consistency"
      : "duration";

    // Nutrition Score (30%)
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

        const calsDiff = Math.abs(dCals - targetCals);
        const calsScore = calsDiff <= 100 ? 100 : calsDiff <= 200 ? 75 : calsDiff <= 400 ? 40 : 10;
        const proScore = dPro >= targetPro ? 100 : dPro >= targetPro - 15 ? 85 : dPro >= targetPro - 30 ? 50 : 20;
        const carbsDiff = Math.abs(dCarbs - targetCarbs);
        const carbsScore = carbsDiff <= 10 ? 100 : carbsDiff <= 20 ? 70 : carbsDiff <= 30 ? 40 : 15;
        const fatsDiff = Math.abs(dFats - targetFats);
        const fatsScore = fatsDiff <= 10 ? 100 : fatsDiff <= 15 ? 70 : fatsDiff <= 20 ? 40 : 15;
        totalNS += calsScore * 0.40 + proScore * 0.30 + carbsScore * 0.15 + fatsScore * 0.15;
      });

      nutritionScore = Math.min(100, totalNS / 7);
      avgDailyCals = totalCals / foodDayKeys.length;
      avgDailyPro = totalPro / foodDayKeys.length;
      avgDailyCarbs = totalCarbs / foodDayKeys.length;
      avgDailyFats = totalFats / foodDayKeys.length;
    }

    // Consistency Score (20%)
    let daysWithBothLogs = 0;
    for (let d = 0; d < 7; d++) {
      const day = new Date(todayD);
      day.setDate(day.getDate() - d);
      const dayStr = day.toDateString();
      if (activeSleepDates.has(dayStr) && activeFoodDates.has(dayStr)) daysWithBothLogs++;
    }
    const consistencyScore = (daysWithBothLogs / 7) * 100;

    // Weight Trend Score (15%)
    let weightTrendScore = 50;
    let weightTrendDirection: "up" | "down" | "stable" | "none" = "none";
    let weeklyWeightDelta = 0;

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
      timestamp: data.timestamp,
    }));

    if (uniqueDayWeights.length >= 2) {
      const sorted = [...uniqueDayWeights].sort((a, b) => a.timestamp - b.timestamp);
      const earliest = sorted[0];
      const latest = sorted[sorted.length - 1];
      const daysBetween = Math.max(1, (latest.timestamp - earliest.timestamp) / msPerDay);
      weeklyWeightDelta = ((latest.weight - earliest.weight) / daysBetween) * 7;

      let expMin = -0.2, expMax = 0.2;
      if (strategy === "Cut") { expMin = -0.7; expMax = -0.2; }
      else if (strategy === "Lean Bulk") { expMin = 0.1; expMax = 0.4; }

      if (weeklyWeightDelta >= expMin && weeklyWeightDelta <= expMax) {
        weightTrendScore = 100;
        weightTrendDirection = "stable";
      } else {
        const dist = weeklyWeightDelta < expMin
          ? Math.abs(weeklyWeightDelta - expMin)
          : Math.abs(weeklyWeightDelta - expMax);
        weightTrendScore = dist <= 0.3 ? 70 : 40;
        weightTrendDirection = weeklyWeightDelta > 0 ? "up" : "down";
      }
    } else if (uniqueDayWeights.length === 1 && answers.weight) {
      weeklyWeightDelta = uniqueDayWeights[0].weight - answers.weight;
      let expMin = -0.2, expMax = 0.2;
      if (strategy === "Cut") { expMin = -0.7; expMax = -0.2; }
      else if (strategy === "Lean Bulk") { expMin = 0.1; expMax = 0.4; }

      if (weeklyWeightDelta >= expMin && weeklyWeightDelta <= expMax) {
        weightTrendScore = 100;
        weightTrendDirection = "stable";
      } else {
        const dist = weeklyWeightDelta < expMin
          ? Math.abs(weeklyWeightDelta - expMin)
          : Math.abs(weeklyWeightDelta - expMax);
        weightTrendScore = dist <= 0.3 ? 70 : 40;
        weightTrendDirection = weeklyWeightDelta > 0 ? "up" : "down";
      }
    }

    // Final Score
    const baseScore = Math.round(
      sleepScore * 0.35 +
      nutritionScore * 0.30 +
      consistencyScore * 0.20 +
      weightTrendScore * 0.15
    );
    const finalScore = Math.min(100, Math.max(0, baseScore));

    // Warning Engine
    const warnings: { message: string; severity: "critical" | "moderate" }[] = [];

    if (confidence === "Low") {
      warnings.push({ message: "Low Data Confidence: Less than 3 days of sleep or food logs recorded in the last week. Recovery score may not fully reflect current physiological state.", severity: "moderate" });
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
      warnings.push({ message: `Protein critically low: deficit exceeds 30 g on ${lowProteinDays} days this week.`, severity: "critical" });
    }
    if (carbsDeviateDays >= 3) {
      warnings.push({ message: `Carb intake off target by 20 g+ on ${carbsDeviateDays} days this week.`, severity: "moderate" });
    }
    if (fatsDeviateDays >= 3) {
      warnings.push({ message: `Fat intake off target by 20 g+ on ${fatsDeviateDays} days this week.`, severity: "moderate" });
    }
    if (calorieDeviateDays >= 3) {
      warnings.push({ message: `Sustained calorie drift: intake off target by > 150 kcal on ${calorieDeviateDays} days.`, severity: "critical" });
    }

    if (uniqueDayWeights.length >= 2 || (uniqueDayWeights.length === 1 && answers.weight)) {
      if (strategy === "Cut" && weeklyWeightDelta > 0.1) {
        warnings.push({ message: `Excessive weight gain (+${weeklyWeightDelta.toFixed(1)} kg/wk) on a Cut strategy.`, severity: "critical" });
      } else if (strategy === "Cut" && weeklyWeightDelta < -0.8) {
        warnings.push({ message: `Excessive weight loss (${weeklyWeightDelta.toFixed(1)} kg/wk) on a Cut strategy.`, severity: "critical" });
      } else if (strategy === "Lean Bulk" && weeklyWeightDelta < -0.1) {
        warnings.push({ message: `Excessive weight loss (${weeklyWeightDelta.toFixed(1)} kg/wk) on a Lean Bulk strategy.`, severity: "critical" });
      } else if (strategy === "Lean Bulk" && weeklyWeightDelta > 0.5) {
        warnings.push({ message: `Excessive weight gain (+${weeklyWeightDelta.toFixed(1)} kg/wk) on a Lean Bulk strategy.`, severity: "critical" });
      }
    }

    // Status copy (retained for cnsStatus/cnsSub — used in score breakdown)
    let cnsStatus = "Calculating...";
    let cnsSub = "Need more tracking data.";
    let cnsColor = "text-zinc-400";

    const loggedDays = new Set([...Array.from(sleepByDay.keys()), ...foodDayKeys]);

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
      calibrationDays,
      hasSleepData, hasFoodData, hasWeightData,
      weeklyWeightDelta, weightTrendDirection,
      avgSleepHours, avgDailyCals, avgDailyPro, avgDailyCarbs, avgDailyFats,
      calsByDay, proByDay, carbsByDay, fatsByDay,
      sleepByDay, sleepVariance, sleepIssueType,
    };
  }, [sleepLogs, foodLogs, weightLogs, targetCals, targetPro, targetCarbs, targetFats, strategy, currentTime, answers.weight]);

  // ============================================================
  // TOP ACTIONS — verbatim from RecoveryScreen
  // Source: RecoveryScreen.tsx lines 543–754
  // Pending extraction to src/utils/recoveryEngine.ts
  // ============================================================
  const topActions = useMemo(() => {
    if (recoveryData.isLocked || !recoveryData.hasData) return [];

    const items: { title: string; context: string; action: string; impact: number }[] = [];

    const avgArr = (arr: number[]) =>
      arr.length > 0 ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;

    const dayCategory = (dateStr: string): "weekday" | "weekend" => {
      const d = new Date(dateStr);
      return d.getDay() === 0 || d.getDay() === 6 ? "weekend" : "weekday";
    };

    const proteinByFood = new Map<string, number>();
    recoveryData.recentFood.forEach(f => {
      if (f.protein >= 8) proteinByFood.set(f.name, (proteinByFood.get(f.name) || 0) + f.protein);
    });
    const topProteinFoods = Array.from(proteinByFood.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name]) => name);

    const proKeys: string[] = Array.from(recoveryData.proByDay.keys());
    const calKeys: string[] = Array.from(recoveryData.calsByDay.keys());

    // 1. Protein
    if (recoveryData.avgDailyPro > 0 && recoveryData.avgDailyPro < targetPro) {
      const deficit = targetPro - recoveryData.avgDailyPro;
      if (deficit > 5) {
        const lowProDays = proKeys.filter(d => (recoveryData.proByDay.get(d) || 0) < targetPro - 10);
        const lowProAlsoLowCal = lowProDays.filter(d => (recoveryData.calsByDay.get(d) || 0) < targetCals - 100);
        const isLowIntakePattern = lowProDays.length > 0 && lowProAlsoLowCal.length / lowProDays.length >= 0.6;

        const wkdayProVals = proKeys.filter(d => dayCategory(d) === "weekday").map(d => recoveryData.proByDay.get(d) || 0);
        const wkendProVals = proKeys.filter(d => dayCategory(d) === "weekend").map(d => recoveryData.proByDay.get(d) || 0);
        const wkdayProAvg = avgArr(wkdayProVals);
        const wkendProAvg = avgArr(wkendProVals);
        const isWeekendDrop = wkendProVals.length > 0 && wkendProAvg < wkdayProAvg - 15;

        const foodHint = topProteinFoods.length >= 2
          ? `${topProteinFoods[0]} or ${topProteinFoods[1]}`
          : topProteinFoods[0] || null;

        let title: string, context: string, action: string;

        if (isLowIntakePattern) {
          title = "Protein Drops on Lower-Intake Days";
          context = `Protein fell short on ${lowProDays.length} of ${proKeys.length} tracked days — mostly on days when total calories were also low. When eating volume drops, protein tends to fall furthest.`;
          action = foodHint
            ? `On any lighter day, log ${foodHint} first. Anchoring protein before other foods prevents the gap from compounding silently.`
            : `On lighter eating days, prioritise your highest-protein meal first to lock in protein before calories fill elsewhere.`;
        } else if (isWeekendDrop) {
          title = "Weekend Protein Dropoff";
          context = `Protein averages ~${Math.round(wkdayProAvg)}g on weekdays but drops to ~${Math.round(wkendProAvg)}g on weekends — a ${Math.round(wkdayProAvg - wkendProAvg)}g gap compounding your weekly shortfall.`;
          action = foodHint
            ? `This weekend, plan one meal around ${foodHint}. It alone would close most of the weekend gap before it carries into the recovery score.`
            : `Plan one structured protein meal this weekend. Unstructured days are where protein targets slip most.`;
        } else {
          title = "Consistent Protein Shortfall";
          context = `Averaging ${Math.round(recoveryData.avgDailyPro)}g daily against a ${Math.round(targetPro)}g target — a ${Math.round(deficit)}g gap across all ${proKeys.length} tracked days this week.`;
          action = foodHint
            ? `Add a serving of ${foodHint} to one meal today. Based on your recent logs, this single addition would close most of today's protein gap.`
            : `Prioritise a protein-first meal approach today. Daily gaps of this size are the hardest to recover from across a week.`;
        }

        items.push({ title, context, action, impact: deficit * 1.5 });
      }
    }

    // 2. Calorie Deficit / Surplus
    if (recoveryData.avgDailyCals > 0) {
      const calDiff = targetCals - recoveryData.avgDailyCals;
      if (calDiff > 50) {
        const wkdayCalVals = calKeys.filter(d => dayCategory(d) === "weekday").map(d => recoveryData.calsByDay.get(d) || 0);
        const wkendCalVals = calKeys.filter(d => dayCategory(d) === "weekend").map(d => recoveryData.calsByDay.get(d) || 0);
        const wkdayCalAvg = avgArr(wkdayCalVals);
        const wkendCalAvg = avgArr(wkendCalVals);
        const wkdayDeficitFrac = wkdayCalVals.length > 0 ? wkdayCalVals.filter(v => v < targetCals - 100).length / wkdayCalVals.length : 0;
        const wkendDeficitFrac = wkendCalVals.length > 0 ? wkendCalVals.filter(v => v < targetCals - 100).length / wkendCalVals.length : 0;
        const isWeekdayHeavy = wkendCalVals.length > 0 && wkdayDeficitFrac > 0.5 && wkendDeficitFrac < 0.4;
        const isWeekendHeavy = wkdayCalVals.length > 0 && wkendDeficitFrac > 0.5 && wkdayDeficitFrac < 0.4;

        let title: string, context: string, action: string;

        if (isWeekdayHeavy) {
          title = "Calorie Gap on Weekdays";
          context = `Calories average ${Math.round(wkdayCalAvg)} kcal on weekdays vs ${Math.round(wkendCalAvg)} kcal on weekends. The ${Math.round(calDiff)} kcal shortfall is concentrated in the weekday pattern.`;
          action = `Add a consistent mid-morning or afternoon snack on work days. A small, repeatable addition closes the gap without disrupting meal structure.`;
        } else if (isWeekendHeavy) {
          title = "Calorie Drop on Weekends";
          context = `Weekend intake averages ${Math.round(wkendCalAvg)} kcal — ${Math.round(targetCals - wkendCalAvg)} kcal below target. Weekdays are closer to plan at ${Math.round(wkdayCalAvg)} kcal.`;
          action = `Plan one additional structured meal on weekend days. Logging meals in advance on weekends prevents the pattern from repeating.`;
        } else {
          title = `${Math.round(calDiff)} kcal Daily Shortfall`;
          context = `Averaging ${Math.round(recoveryData.avgDailyCals)} kcal against a ${Math.round(targetCals)} kcal target across ${calKeys.length} tracked days.`;
          action = `Slightly increase portions at your most frequent logged meal. A ${Math.round(calDiff / 2)}–${Math.round(calDiff)} kcal addition distributed across two meals is the cleanest fix.`;
        }

        items.push({ title, context, action, impact: calDiff * 0.15 });
      } else if (calDiff < -50) {
        const surplus = Math.abs(calDiff);
        items.push({
          title: `${Math.round(surplus)} kcal Daily Surplus`,
          context: `Averaging ${Math.round(recoveryData.avgDailyCals)} kcal against a ${Math.round(targetCals)} kcal target — a ${Math.round(surplus)} kcal surplus across tracked days.`,
          action: `Review the portion size at your most calorie-dense logged meal. A reduction of ${Math.round(surplus * 0.6)}–${Math.round(surplus)} kcal at one sitting is usually enough to realign.`,
          impact: surplus * 0.15,
        });
      }
    }

    // 3. Sleep
    if (recoveryData.avgSleepHours > 0 && recoveryData.avgSleepHours < 7) {
      const sleepDeficit = 7 - recoveryData.avgSleepHours;
      const avgHrsFmt = `${Math.floor(recoveryData.avgSleepHours)}h ${Math.round((recoveryData.avgSleepHours % 1) * 60)}m`;
      let title: string, context: string, action: string;

      if (recoveryData.sleepIssueType === "consistency") {
        title = "Inconsistent Sleep Schedule";
        context = `Sleep duration swings ~${(Math.round(recoveryData.sleepVariance * 10) / 10).toFixed(1)} hrs between nights this week. Variable bedtimes disrupt the slow-wave and REM cycles that drive muscle repair and CNS recovery.`;
        action = `Set one fixed wake-up time and hold it for 7 days regardless of bedtime. Consistent wake times reset circadian rhythm faster than any other single sleep intervention.`;
      } else {
        title = "Sleep Below Recovery Threshold";
        context = `Averaging ${avgHrsFmt} nightly — ${Math.floor(sleepDeficit)}h ${Math.round((sleepDeficit % 1) * 60)}m below the 7-hour recovery minimum. Sleep is the highest-weighted factor in the recovery score at 35%.`;
        action = `Move bedtime ${Math.round(sleepDeficit * 60)} minutes earlier tonight and maintain it for 3 consecutive nights. Brief, consistent extensions compound faster than a single long recovery night.`;
      }

      items.push({ title, context, action, impact: sleepDeficit * 45 });
    }

    // 4. Weight Trend Divergence
    if (recoveryData.weeklyWeightDelta !== 0) {
      if (strategy === "Cut" && recoveryData.weeklyWeightDelta > 0.1) {
        items.push({
          title: "Weight Trending Up on a Cut",
          context: `Weight moved +${recoveryData.weeklyWeightDelta.toFixed(1)} kg this week against a Cut target of −0.2 to −0.7 kg/wk.`,
          action: `Audit the largest calorie meal in your recent logs. Reducing one high-calorie addition today is usually enough to flip the weekly balance back to deficit.`,
          impact: Math.abs(recoveryData.weeklyWeightDelta - (-0.4)) * 30,
        });
      } else if (strategy === "Cut" && recoveryData.weeklyWeightDelta < -0.8) {
        items.push({
          title: "Dropping Weight Too Fast",
          context: `Losing ${Math.abs(recoveryData.weeklyWeightDelta).toFixed(1)} kg/wk on a Cut — above the −0.7 kg safe ceiling.`,
          action: `Add 200–250 kcal to today's intake distributed across two meals. Slowing the rate protects lean tissue.`,
          impact: Math.abs(recoveryData.weeklyWeightDelta - (-0.4)) * 30,
        });
      } else if (strategy === "Lean Bulk" && recoveryData.weeklyWeightDelta < -0.1) {
        items.push({
          title: "Weight Dropping on a Bulk",
          context: `Weight trended −${Math.abs(recoveryData.weeklyWeightDelta).toFixed(1)} kg this week while targeting a +0.1 to +0.4 kg/wk Lean Bulk.`,
          action: `Add 200–300 kcal to the meal closest to training today. Closing the energy gap is the highest-priority recovery action this week.`,
          impact: Math.abs(recoveryData.weeklyWeightDelta - 0.25) * 30,
        });
      } else if (strategy === "Lean Bulk" && recoveryData.weeklyWeightDelta > 0.5) {
        items.push({
          title: "Gaining Faster Than Planned",
          context: `+${recoveryData.weeklyWeightDelta.toFixed(1)} kg this week exceeds the +0.4 kg/wk Lean Bulk ceiling.`,
          action: `Reduce your highest-calorie logged meal by 150–200 kcal for the next 3–4 days and re-evaluate the trend before making larger adjustments.`,
          impact: Math.abs(recoveryData.weeklyWeightDelta - 0.25) * 30,
        });
      }
    }

    // 5. Consistency
    if (recoveryData.consistencyScore < 75) {
      const missingDays = 7 - Math.round(recoveryData.consistencyScore / 100 * 7);
      const todayBase = new Date();
      todayBase.setHours(0, 0, 0, 0);
      const missingDayNames: string[] = [];
      for (let d = 0; d < 7; d++) {
        const day = new Date(todayBase);
        day.setDate(day.getDate() - d);
        if (!recoveryData.loggedDays.has(day.toDateString())) {
          missingDayNames.push(day.toLocaleDateString("en-US", { weekday: "short" }));
        }
      }
      items.push({
        title: "Recovery Data Gaps",
        context: `${missingDays} of the last 7 days ${missingDays === 1 ? "has" : "have"} missing sleep or food logs${missingDayNames.length > 0 ? ` (${missingDayNames.slice(0, 3).join(", ")})` : ""}. Incomplete days lower the score directly via the 20% consistency weighting.`,
        action: `Log tonight's sleep and today's meals, even if approximate. Partial entries are meaningfully better than no data for calibrating your readiness score.`,
        impact: (100 - recoveryData.consistencyScore) * 0.20,
      });
    }

    items.sort((a, b) => b.impact - a.impact);
    const limit = proKeys.length < 3 && calKeys.length < 3 ? 1 : 3;
    return items.slice(0, limit);
  }, [recoveryData, targetCals, targetPro, targetCarbs, targetFats, strategy]);

  // ============================================================
  // REPORT-SPECIFIC DERIVED DATA
  // ============================================================
  const weekDateRange = useMemo(() => getWeekDateRange(), []);

  const dataConfidencePct = useMemo(() => {
    const todayD = getAdherenceDate(currentTime);
    todayD.setHours(0, 0, 0, 0);
    const sleepDates = new Set(
      sleepLogs.filter(s => s.timestamp <= currentTime).map(s => getAdherenceDateStr(s.timestamp))
    );
    const foodDates = new Set(
      foodLogs.filter(f => f.timestamp <= currentTime).map(f => getAdherenceDateStr(f.timestamp))
    );
    let fullyLoggedDays = 0;
    for (let d = 0; d < 7; d++) {
      const day = new Date(todayD);
      day.setDate(day.getDate() - d);
      const dayStr = day.toDateString();
      if (sleepDates.has(dayStr) && foodDates.has(dayStr)) fullyLoggedDays++;
    }
    return Math.min(100, Math.round((fullyLoggedDays / 7) * 100));
  }, [sleepLogs, foodLogs, currentTime]);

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
      weekDateRange,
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
            <span className="text-sm font-light text-zinc-500">{weekDateRange}</span>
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
                    {recoveryData.calibrationDays}/7 days
                  </span>
                </div>
                <div className="h-0.5 w-full rounded-full bg-white/[0.05] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500/60 to-amber-400"
                    initial={{ width: 0 }}
                    animate={{ width: `${(recoveryData.calibrationDays / 7) * 100}%` }}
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
