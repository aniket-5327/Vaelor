/**
 * recoveryEngine â€” shared recovery/adherence scoring core.
 *
 * Extracted from RecoveryScreen.tsx (recoveryData + topActions, lines ~44-755)
 * and WeeklyReportScreen.tsx (recoveryData + topActions, lines ~66-620), which
 * contained byte-identical scoring formulas and threshold logic.
 *
 * computeRecoveryData() is the verified-identical 4-factor scoring engine
 * (Sleep 35% / Nutrition 30% / Consistency 20% / Weight Trend 15%), confidence
 * gating, calibration/lock detection, and warning generation.
 *
 * computeTopActionFacts() is the verified-identical pattern-detection and
 * impact-ranking logic for "top actions". It returns structured facts only â€”
 * each screen renders its own title/context/action copy from these facts,
 * since the two screens' copy text differs (RecoveryScreen's is more verbose).
 */

import { FoodLog, SleepLog, WeightLog } from "../types";
import { getAdherenceDate, getAdherenceDateStr } from "./timeTracker";

export interface RecoveryDataInputs {
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  currentTime: number;
  targetCals: number;
  targetPro: number;
  targetCarbs: number;
  targetFats: number;
  strategy: string;
  /** answers.weight â€” used as a single-point baseline when only one weight log exists */
  bodyweightFallback?: number;
}

export interface RecoveryWarning {
  message: string;
  severity: 'critical' | 'moderate';
}

export interface RecoveryData {
  sleepScore: number;
  nutritionScore: number;
  consistencyScore: number;
  weightTrendScore: number;
  /**
   * Unrounded scores. The screens' status-copy logic compares scores against
   * `< 75`; rounding before that comparison would flip boundary cases (e.g.
   * 74.6 â†’ 75). These preserve exact pre-refactor behavior for copy thresholds.
   */
  sleepScoreRaw: number;
  nutritionScoreRaw: number;
  consistencyScoreRaw: number;
  weightTrendScoreRaw: number;
  finalScore: number;
  /** 'High' | 'Medium' | 'Low' â€” confidence model output */
  confidence: string;
  hasData: boolean;
  isLocked: boolean;
  calibrationDays: number;
  hasSleepData: boolean;
  hasFoodData: boolean;
  hasWeightData: boolean;
  recentSleep: SleepLog[];
  recentFood: FoodLog[];
  recentWeight: WeightLog[];
  loggedDays: Set<string>;
  warnings: RecoveryWarning[];
  weeklyWeightDelta: number;
  weightTrendDirection: 'up' | 'down' | 'stable' | 'none';
  avgSleepHours: number;
  avgDailyCals: number;
  avgDailyPro: number;
  avgDailyCarbs: number;
  avgDailyFats: number;
  oneWeekAgoTs: number;
  calsByDay: Map<string, number>;
  proByDay: Map<string, number>;
  carbsByDay: Map<string, number>;
  fatsByDay: Map<string, number>;
  sleepByDay: Map<string, number>;
  sleepVariance: number;
  sleepIssueType: 'consistency' | 'duration' | 'none';
  nightsAbove7: number;
}

export function computeRecoveryData({
  foodLogs,
  sleepLogs,
  weightLogs,
  currentTime,
  targetCals,
  targetPro,
  targetCarbs,
  targetFats,
  strategy,
  bodyweightFallback,
}: RecoveryDataInputs): RecoveryData {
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
    void epochStart; // retained for parity with original (unused, kept for traceability)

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

      // Calories Score (40% weight): target Â±100 is 100, Â±200 is 75, Â±400 is 40, else 10
      const calsDiff = Math.abs(dCals - targetCals);
      const calsScore = calsDiff <= 100 ? 100 : calsDiff <= 200 ? 75 : calsDiff <= 400 ? 40 : 10;

      // Protein Score (30% weight): >= target is 100, >= target - 15 is 85, >= target - 30 is 50, else 20
      const proScore = dPro >= targetPro ? 100 : dPro >= targetPro - 15 ? 85 : dPro >= targetPro - 30 ? 50 : 20;

      // Carbs Score (15% weight): Â±10 is 100, Â±20 is 70, Â±30 is 40, else 15
      const carbsDiff = Math.abs(dCarbs - targetCarbs);
      const carbsScore = carbsDiff <= 10 ? 100 : carbsDiff <= 20 ? 70 : carbsDiff <= 30 ? 40 : 15;

      // Fats Score (15% weight): Â±10 is 100, Â±15 is 70, Â±20 is 40, else 15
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
  } else if (uniqueDayWeights.length === 1 && bodyweightFallback) {
    weeklyWeightDelta = uniqueDayWeights[0].weight - bodyweightFallback;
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
  // severity: 'critical' â†’ red (meaningful recovery impact), 'moderate' â†’ amber (adherence drift)
  const warnings: RecoveryWarning[] = [];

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

  if (uniqueDayWeights.length >= 2 || (uniqueDayWeights.length === 1 && bodyweightFallback)) {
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

  const loggedDays = new Set([...Array.from(sleepByDay.keys()), ...foodDayKeys]);

  let nightsAbove7 = 0;
  recentSleep.forEach(s => { if (s.totalMinutes >= 420) nightsAbove7++; });

  return {
    sleepScore: Math.round(sleepScore),
    nutritionScore: Math.round(nutritionScore),
    consistencyScore: Math.round(consistencyScore),
    weightTrendScore: Math.round(weightTrendScore),
    sleepScoreRaw: sleepScore,
    nutritionScoreRaw: nutritionScore,
    consistencyScoreRaw: consistencyScore,
    weightTrendScoreRaw: weightTrendScore,
    confidence,
    finalScore,
    hasData: loggedDays.size > 0,
    isLocked,
    calibrationDays,
    hasSleepData, hasFoodData, hasWeightData,
    recentSleep, recentFood, recentWeight, loggedDays,
    warnings,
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
    carbsByDay,
    fatsByDay,
    sleepByDay,
    sleepVariance,
    sleepIssueType,
    nightsAbove7,
  };
}
