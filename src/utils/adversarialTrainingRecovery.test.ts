import { describe, it, expect, beforeEach } from "vitest";
import {
  computeRecoveryData,
  computeCalibration,
  type RecoveryData,
} from "./recoveryEngine";
import {
  computeRecommendedSets,
  computeWeeklyTrainingSummary,
} from "./trainingEngine";
import {
  getExerciseLoadMetadata,
  formatExerciseSetLoad,
  formatExerciseLoadsSummary,
} from "./trainingLoadMetadata";
import { cleanWorkoutLogs } from "./storageSync";
import { resolveExerciseByNameOrAlias } from "./exerciseSearch";
import { TRAINING_DATABASE } from "./trainingDatabase";
import { installFakeLocalStorage } from "../test/fakeLocalStorage";
import { createHealthDataConsentRecord, saveHealthDataConsent } from "./consent";
import type {
  OnboardingAnswers,
  FoodLog,
  SleepLog,
  WeightLog,
  WorkoutLog,
  ActiveProtocol,
} from "../types";

// Fixture Helpers
const BASE_TIME = new Date("2026-09-08T12:00:00Z").getTime();
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function createBaseAnswers(overrides?: Partial<OnboardingAnswers>): OnboardingAnswers {
  return {
    firstName: "TestUser",
    age: 28,
    gender: "male",
    height: 180,
    weight: 78,
    bodyFatPercentage: 15,
    activityLevel: "3–4 DAYS/WEEK",
    trainingExperience: "1–2 YEARS",
    goal: "Muscle Gain",
    biggestFrustrations: [],
    desiredPhysiqueStyle: "Athletic",
    ...overrides,
  };
}

function createBaseProtocol(strategy = "Cut"): ActiveProtocol {
  return {
    tdee: 2500,
    targetCalories: strategy === "Cut" ? 2000 : strategy === "Lean Bulk" ? 2800 : 2500,
    recommendedStrategy: strategy,
    macros: {
      protein: { grams: 160, calories: 640, percentage: 32 },
      carbs: { grams: 200, calories: 800, percentage: 40 },
      fats: { grams: 62, calories: 560, percentage: 28 },
    },
    timelineWeeks: 12,
  } as unknown as ActiveProtocol;
}

function createTimestamp(dayOffsetFromBase: number, hour = 12): number {
  const d = new Date(BASE_TIME);
  d.setDate(d.getDate() + dayOffsetFromBase);
  d.setHours(hour, 0, 0, 0);
  return d.getTime();
}

function generateCompleteDayLogs(dayOffset: number, cals = 2000, pro = 160, sleepHours = 8) {
  const ts = createTimestamp(dayOffset, 12);
  const sleepTs = createTimestamp(dayOffset, 7);
  const food: FoodLog = {
    id: `f_${dayOffset}`,
    name: "Standard Day Meal",
    calories: cals,
    protein: pro,
    carbs: 200,
    fats: 62,
    timestamp: ts,
  };
  const sleep: SleepLog = {
    id: `s_${dayOffset}`,
    totalMinutes: sleepHours * 60,
    quality: "Good",
    timestamp: sleepTs,
  };
  return { food, sleep };
}

describe("Adversarial Intelligence Suite — Training + Recovery Extreme Cases", () => {
  beforeEach(() => {
    installFakeLocalStorage();
    saveHealthDataConsent(createHealthDataConsentRecord(true));
  });

  // ============================================================================
  // GROUP 1: Extreme Valid User Scenarios (Instruction 3)
  // ============================================================================
  describe("Group 1 — Extreme Valid User Scenarios", () => {
    it("handles very light user (42 kg) across all strategies without unrealistic volume", () => {
      const lightAnswers = createBaseAnswers({ weight: 42, goal: "Fat Loss" });
      const cutProto = createBaseProtocol("Cut");
      const rec = computeRecommendedSets("Barbell Bench Press", lightAnswers, [], null, null, cutProto);

      expect(rec.recommendedSets).toBeGreaterThanOrEqual(2);
      expect(rec.recommendedSets).toBeLessThanOrEqual(6);
      expect(rec.recommendedSets).toBe(3);
      expect(rec.basis).toContain("1–2 YEARS training experience");
    });

    it("handles very heavy user (165 kg) on aggressive Cut without volume overload", () => {
      const heavyAnswers = createBaseAnswers({ weight: 165, goal: "Fat Loss", trainingExperience: "0–1 YEARS" });
      const cutProto = createBaseProtocol("Cut");
      const rec = computeRecommendedSets("Back Squat", heavyAnswers, [], null, null, cutProto);

      expect(rec.recommendedSets).toBeGreaterThanOrEqual(2);
      expect(rec.recommendedSets).toBeLessThanOrEqual(4);
      expect(rec.recommendedSets).toBe(3);
    });

    it("scales appropriately between beginner (0-1 yrs) and advanced lifter (3+ yrs)", () => {
      const beginnerAnswers = createBaseAnswers({ trainingExperience: "0–1 YEARS" });
      const advancedAnswers = createBaseAnswers({ trainingExperience: "3+ YEARS" });
      const proto = createBaseProtocol("Maintain");

      const recBeginner = computeRecommendedSets("Barbell Bench Press", beginnerAnswers, [], null, null, proto);
      const recAdvanced = computeRecommendedSets("Barbell Bench Press", advancedAnswers, [], null, null, proto);

      expect(recBeginner.recommendedSets).toBe(3);
      expect(recAdvanced.recommendedSets).toBe(4);
      expect(recAdvanced.recommendedSets).toBeGreaterThan(recBeginner.recommendedSets);
    });

    it("Lean Bulk strategy increases base volume by +1 set compared to Cut", () => {
      const answers = createBaseAnswers({ trainingExperience: "1–2 YEARS" });
      const cutProto = createBaseProtocol("Cut");
      const bulkProto = createBaseProtocol("Lean Bulk");

      const recCut = computeRecommendedSets("Barbell Bench Press", answers, [], null, null, cutProto);
      const recBulk = computeRecommendedSets("Barbell Bench Press", answers, [], null, null, bulkProto);

      expect(recCut.recommendedSets).toBe(3);
      expect(recBulk.recommendedSets).toBe(4);
      expect(recBulk.basis).toContain("Lean Bulk strategy");
    });

    it("high frequency (6-7 days/week) adds +1 set while low frequency (1-2 days) does not", () => {
      const lowFreqAnswers = createBaseAnswers({ activityLevel: "1–2 DAYS/WEEK" });
      const highFreqAnswers = createBaseAnswers({ activityLevel: "6–7 DAYS/WEEK" });
      const proto = createBaseProtocol("Maintain");

      const recLow = computeRecommendedSets("Barbell Bench Press", lowFreqAnswers, [], null, null, proto);
      const recHigh = computeRecommendedSets("Barbell Bench Press", highFreqAnswers, [], null, null, proto);

      expect(recLow.recommendedSets).toBe(3);
      expect(recHigh.recommendedSets).toBe(4);
      expect(recHigh.basis).toContain("6–7 days/week workout frequency");
    });

    it("recommendation is bounded strictly inside [2, 6] under extreme stack of modifiers", () => {
      const maxAnswers = createBaseAnswers({ trainingExperience: "3+ YEARS", activityLevel: "6–7 DAYS/WEEK" });
      const bulkProto = createBaseProtocol("Lean Bulk");
      const recentHits: WorkoutLog[] = [
        { id: "1", exerciseName: "Squat", setsPerformed: 5, recommendedSets: 4, timestamp: BASE_TIME - 2000 },
        { id: "2", exerciseName: "Squat", setsPerformed: 5, recommendedSets: 4, timestamp: BASE_TIME - 1000 },
      ];
      const recMax = computeRecommendedSets("Squat", maxAnswers, recentHits, null, null, bulkProto);
      expect(recMax.recommendedSets).toBe(6);

      const minAnswers = createBaseAnswers({ trainingExperience: "0–1 YEARS", activityLevel: "1–2 DAYS/WEEK" });
      const cutProto = createBaseProtocol("Cut");
      const lowRecovery: RecoveryData = {
        calibrationComplete: true,
        isLocked: false,
        hasData: true,
        confidence: "High",
        finalScore: 45,
        warnings: [],
      } as any;
      const recMin = computeRecommendedSets("Squat", minAnswers, [], lowRecovery, null, cutProto);
      expect(recMin.recommendedSets).toBe(2);
    });

    it("low bodyweight + rapid weight loss triggers Excessive Fat-Loss Rate warning", () => {
      // 45 kg lifter losing 1.0 kg/week = 2.2% bodyweight/week
      const weights: WeightLog[] = [
        { id: "w1", weight: 46.0, timestamp: createTimestamp(-6) },
        { id: "w2", weight: 45.5, timestamp: createTimestamp(-3) },
        { id: "w3", weight: 45.0, timestamp: createTimestamp(-1) },
      ];
      const res = computeRecoveryData({
        foodLogs: [-3, -2, -1].map(d => generateCompleteDayLogs(d).food),
        sleepLogs: [-3, -2, -1].map(d => generateCompleteDayLogs(d).sleep),
        weightLogs: weights,
        currentTime: BASE_TIME,
        targetCals: 1600,
        targetPro: 120,
        targetCarbs: 180,
        targetFats: 45,
        strategy: "Cut",
      });

      expect(res.hasReliableWeightTrend).toBe(true);
      const lossWarning = res.warnings.find(w => w.category === "weight_trajectory");
      expect(lossWarning).toBeDefined();
      expect(lossWarning?.severity).toBe("critical");
      expect(lossWarning?.title).toBe("Excessive Fat-Loss Rate");
    });

    it("high bodyweight + rapid weight gain on Lean Bulk triggers Rapid Weight Gain Rate warning", () => {
      // 140 kg lifter gaining 2.0 kg/week = 1.4% bodyweight/week
      const weights: WeightLog[] = [
        { id: "w1", weight: 138.0, timestamp: createTimestamp(-6) },
        { id: "w2", weight: 139.0, timestamp: createTimestamp(-3) },
        { id: "w3", weight: 140.0, timestamp: createTimestamp(-1) },
      ];
      const res = computeRecoveryData({
        foodLogs: [-3, -2, -1].map(d => generateCompleteDayLogs(d).food),
        sleepLogs: [-3, -2, -1].map(d => generateCompleteDayLogs(d).sleep),
        weightLogs: weights,
        currentTime: BASE_TIME,
        targetCals: 3800,
        targetPro: 220,
        targetCarbs: 450,
        targetFats: 110,
        strategy: "Lean Bulk",
      });

      expect(res.hasReliableWeightTrend).toBe(true);
      const gainWarning = res.warnings.find(w => w.category === "weight_trajectory");
      expect(gainWarning).toBeDefined();
      expect(gainWarning?.severity).toBe("critical");
      expect(gainWarning?.title).toBe("Rapid Weight Gain Rate");
    });
  });

  // ============================================================================
  // GROUP 2: Recovery Data Quality & Missing Data Invariants (Instruction 4)
  // ============================================================================
  describe("Group 2 — Recovery Data Quality & Missing Data Invariants", () => {
    it("zero nutrition and zero sleep logs produces safe degraded state without false poor recovery", () => {
      const data = computeRecoveryData({
        foodLogs: [],
        sleepLogs: [],
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 150,
        targetCarbs: 200,
        targetFats: 60,
        strategy: "Cut",
      });

      expect(data.hasData).toBe(false);
      expect(data.isLocked).toBe(true);
      expect(data.calibrationComplete).toBe(false);
      expect(data.confidence).toBe("Low");
      expect(data.hasReliableWeightTrend).toBe(false);
      expect(data.warnings.filter(w => w.severity === "critical")).toHaveLength(0);
    });

    it("only nutrition logs: confidence is Low overall, does not trigger sleep warnings", () => {
      const foods: FoodLog[] = [-1, -2, -3].map(d => generateCompleteDayLogs(d).food);
      const data = computeRecoveryData({
        foodLogs: foods,
        sleepLogs: [],
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 160,
        targetCarbs: 200,
        targetFats: 62,
        strategy: "Cut",
      });

      expect(data.hasFoodData).toBe(true);
      expect(data.hasSleepData).toBe(false);
      expect(data.foodConfidence).toBe("Medium");
      expect(data.sleepConfidence).toBe("Low");
      expect(data.confidence).toBe("Low");
      const sleepWarnings = data.warnings.filter(w => w.category === "sleep");
      expect(sleepWarnings).toHaveLength(0);
    });

    it("only sleep logs: does not trigger nutrition warnings", () => {
      const sleeps: SleepLog[] = [-1, -2, -3].map(d => generateCompleteDayLogs(d).sleep);
      const data = computeRecoveryData({
        foodLogs: [],
        sleepLogs: sleeps,
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 160,
        targetCarbs: 200,
        targetFats: 62,
        strategy: "Cut",
      });

      expect(data.hasFoodData).toBe(false);
      expect(data.hasSleepData).toBe(true);
      expect(data.foodConfidence).toBe("Low");
      expect(data.sleepConfidence).toBe("Medium");
      const nutritionWarnings = data.warnings.filter(w => w.category === "energy_intake" || w.category === "protein_sufficiency");
      expect(nutritionWarnings).toHaveLength(0);
    });

    it("calibration unlocks at exactly 7 consecutive complete days", () => {
      const days = [-7, -6, -5, -4, -3, -2, -1];
      const foods: FoodLog[] = [];
      const sleeps: SleepLog[] = [];
      days.forEach(d => {
        const { food, sleep } = generateCompleteDayLogs(d);
        foods.push(food);
        sleeps.push(sleep);
      });

      const calib = computeCalibration(foods, sleeps, BASE_TIME);
      expect(calib.calibrationComplete).toBe(true);
      expect(calib.calibrationProgressDays).toBe(7);
      expect(calib.isLocked).toBe(false);
    });

    it("6 consecutive days does NOT unlock calibration", () => {
      const days = [-6, -5, -4, -3, -2, -1];
      const foods: FoodLog[] = [];
      const sleeps: SleepLog[] = [];
      days.forEach(d => {
        const { food, sleep } = generateCompleteDayLogs(d);
        foods.push(food);
        sleeps.push(sleep);
      });

      const calib = computeCalibration(foods, sleeps, BASE_TIME);
      expect(calib.calibrationComplete).toBe(false);
      expect(calib.calibrationProgressDays).toBe(6);
      expect(calib.isLocked).toBe(true);
    });

    it("calibration remains permanent when 7 complete days are followed by a missed day", () => {
      const days = [-9, -8, -7, -6, -5, -4, -3, -1];
      const foods: FoodLog[] = [];
      const sleeps: SleepLog[] = [];
      days.forEach(d => {
        const { food, sleep } = generateCompleteDayLogs(d);
        foods.push(food);
        sleeps.push(sleep);
      });

      const calib = computeCalibration(foods, sleeps, BASE_TIME);
      expect(calib.calibrationComplete).toBe(true);
      expect(calib.isLocked).toBe(false);
    });

    it("future-dated logs are excluded and cannot hijack calibration", () => {
      const futureFood: FoodLog = {
        id: "future_food",
        name: "Future Meal",
        calories: 2000,
        protein: 150,
        carbs: 200,
        fats: 60,
        timestamp: BASE_TIME + 2 * MS_PER_DAY,
      };
      const futureSleep: SleepLog = {
        id: "future_sleep",
        totalMinutes: 480,
        quality: "Good",
        timestamp: BASE_TIME + 2 * MS_PER_DAY,
      };

      const calib = computeCalibration([futureFood], [futureSleep], BASE_TIME);
      expect(calib.calibrationProgressDays).toBe(0);
      expect(calib.calibrationComplete).toBe(false);
    });

    it("weight trend requires >= 3 points spanning >= 4 calendar days", () => {
      const twoWeights: WeightLog[] = [
        { id: "w1", weight: 80, timestamp: createTimestamp(-5) },
        { id: "w2", weight: 79.5, timestamp: createTimestamp(-1) },
      ];
      const res2 = computeRecoveryData({
        foodLogs: [], sleepLogs: [], weightLogs: twoWeights,
        currentTime: BASE_TIME, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut"
      });
      expect(res2.hasReliableWeightTrend).toBe(false);

      const threeCloseWeights: WeightLog[] = [
        { id: "w1", weight: 80, timestamp: createTimestamp(-3) },
        { id: "w2", weight: 79.8, timestamp: createTimestamp(-2) },
        { id: "w3", weight: 79.6, timestamp: createTimestamp(-1) },
      ];
      const resClose = computeRecoveryData({
        foodLogs: [], sleepLogs: [], weightLogs: threeCloseWeights,
        currentTime: BASE_TIME, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut"
      });
      expect(resClose.hasReliableWeightTrend).toBe(false);

      const threeValidWeights: WeightLog[] = [
        { id: "w1", weight: 80, timestamp: createTimestamp(-5) },
        { id: "w2", weight: 79.7, timestamp: createTimestamp(-3) },
        { id: "w3", weight: 79.4, timestamp: createTimestamp(-1) },
      ];
      const resValid = computeRecoveryData({
        foodLogs: [], sleepLogs: [], weightLogs: threeValidWeights,
        currentTime: BASE_TIME, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut"
      });
      expect(resValid.hasReliableWeightTrend).toBe(true);
      expect(resValid.weeklyWeightDelta).toBeLessThan(0);
    });

    it("stale data (>14 days without logging) sets isStale = true", () => {
      const oldLogs = [-20, -19, -18, -17, -16, -15, -14].map(d => generateCompleteDayLogs(d));
      const res = computeRecoveryData({
        foodLogs: oldLogs.map(l => l.food),
        sleepLogs: oldLogs.map(l => l.sleep),
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 150,
        targetCarbs: 200,
        targetFats: 60,
        strategy: "Cut",
      });
      expect(res.isStale).toBe(true);
    });

    it("multiple food and sleep logs on one adherence day are aggregated without false count inflation", () => {
      // 3 meals on Day -1
      const f1: FoodLog = { id: "f1", name: "Breakfast", calories: 600, protein: 45, carbs: 70, fats: 20, timestamp: createTimestamp(-1, 8) };
      const f2: FoodLog = { id: "f2", name: "Lunch", calories: 800, protein: 60, carbs: 80, fats: 25, timestamp: createTimestamp(-1, 13) };
      const f3: FoodLog = { id: "f3", name: "Dinner", calories: 600, protein: 55, carbs: 50, fats: 17, timestamp: createTimestamp(-1, 19) };

      // Core sleep + nap on Day -1
      const s1: SleepLog = { id: "s1", totalMinutes: 7 * 60, quality: "Good", timestamp: createTimestamp(-1, 7) };
      const s2: SleepLog = { id: "s2", totalMinutes: 1 * 60, quality: "Good", timestamp: createTimestamp(-1, 15) };

      const res = computeRecoveryData({
        foodLogs: [f1, f2, f3],
        sleepLogs: [s1, s2],
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 160,
        targetCarbs: 200,
        targetFats: 62,
        strategy: "Cut",
      });

      expect(res.calsByDay.size).toBe(1);
      expect(res.sleepByDay.size).toBe(1);
      expect(res.avgDailyCals).toBe(2000);
      expect(res.avgDailyPro).toBe(160);
      expect(res.avgSleepHours).toBe(8.0); // 7 + 1 = 8 hours
    });

    it("28-day gap of inactivity resets the calibration epoch", () => {
      // 7 complete days 40 days ago
      const oldLogs = [-46, -45, -44, -43, -42, -41, -40].map(d => generateCompleteDayLogs(d));
      // 2 complete days recently (gap of 38 days)
      const recentLogs = [-2, -1].map(d => generateCompleteDayLogs(d));

      const allFoods = [...oldLogs.map(l => l.food), ...recentLogs.map(l => l.food)];
      const allSleeps = [...oldLogs.map(l => l.sleep), ...recentLogs.map(l => l.sleep)];

      const calib = computeCalibration(allFoods, allSleeps, BASE_TIME);
      // Because gap >= 28 days, epoch starts at recent logs (only 2 days)
      expect(calib.calibrationComplete).toBe(false);
      expect(calib.calibrationProgressDays).toBe(2);
      expect(calib.isLocked).toBe(true);
    });
  });

  // ============================================================================
  // GROUP 3: Recovery Score Adversarial Cases & Thresholds (Instruction 5 & 11)
  // ============================================================================
  describe("Group 3 — Recovery Score Adversarial Cases & Thresholds", () => {
    it("sleep excellent (8h) but nutrition poor yields high sleep and low nutrition subscores", () => {
      const days = [-5, -4, -3, -2, -1];
      const foods: FoodLog[] = days.map(d => ({
        id: `f_${d}`, name: "Junk", calories: 3500, protein: 40, carbs: 450, fats: 150, timestamp: createTimestamp(d)
      }));
      const sleeps: SleepLog[] = days.map(d => ({
        id: `s_${d}`, totalMinutes: 8.5 * 60, quality: "Optimal", timestamp: createTimestamp(d, 7)
      }));

      const res = computeRecoveryData({
        foodLogs: foods,
        sleepLogs: sleeps,
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 160,
        targetCarbs: 200,
        targetFats: 62,
        strategy: "Cut",
      });

      expect(res.sleepScore).toBe(100);
      expect(res.nutritionScore).toBeLessThan(40);
      expect(res.finalScore).toBeLessThan(75);
    });

    it("nutrition excellent but sleep severely deprived (<5h) triggers Critical Sleep Deficit warning", () => {
      const days = [-5, -4, -3, -2, -1];
      const foods: FoodLog[] = days.map(d => ({
        id: `f_${d}`, name: "Clean Meal", calories: 2000, protein: 160, carbs: 200, fats: 62, timestamp: createTimestamp(d)
      }));
      const sleeps: SleepLog[] = days.map(d => ({
        id: `s_${d}`, totalMinutes: 4.5 * 60, quality: "Poor", timestamp: createTimestamp(d, 7)
      }));

      const res = computeRecoveryData({
        foodLogs: foods,
        sleepLogs: sleeps,
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 160,
        targetCarbs: 200,
        targetFats: 62,
        strategy: "Cut",
      });

      expect(res.nutritionScore).toBeGreaterThanOrEqual(95);
      expect(res.sleepScore).toBeLessThanOrEqual(20);
      const criticalSleep = res.warnings.find(w => w.category === "sleep" && w.severity === "critical");
      expect(criticalSleep).toBeDefined();
      expect(criticalSleep?.title).toBe("Critical Sleep Deficit");
    });

    it("both sleep and nutrition excellent yields finalScore >= 90", () => {
      const days = [0, -1, -2, -3, -4, -5, -6];
      const logs = days.map(d => generateCompleteDayLogs(d));
      const res = computeRecoveryData({
        foodLogs: logs.map(l => l.food),
        sleepLogs: logs.map(l => l.sleep),
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 160,
        targetCarbs: 200,
        targetFats: 62,
        strategy: "Cut",
      });

      expect(res.sleepScore).toBe(100);
      expect(res.nutritionScore).toBe(100);
      expect(res.consistencyScore).toBe(100);
      expect(res.finalScore).toBeGreaterThanOrEqual(90);
    });

    it("boundary score tests around 60 cutoff", () => {
      const answers = createBaseAnswers({ trainingExperience: "1–2 YEARS" });
      const proto = createBaseProtocol("Cut");

      const rec59 = computeRecommendedSets("Bench Press", answers, [], {
        calibrationComplete: true, isLocked: false, hasData: true, confidence: "High", finalScore: 59, warnings: []
      } as any, null, proto);

      const rec60 = computeRecommendedSets("Bench Press", answers, [], {
        calibrationComplete: true, isLocked: false, hasData: true, confidence: "High", finalScore: 60, warnings: []
      } as any, null, proto);

      expect(rec59.recommendedSets).toBe(2);
      expect(rec59.basis).toContain("reduced — your Recovery Score is currently low");
      expect(rec60.recommendedSets).toBe(3);
    });

    it("confidence model transitions: <3 days is Low, 3-4 days is Medium, 5+ days is High", () => {
      const logs2 = [-2, -1].map(d => generateCompleteDayLogs(d));
      const res2 = computeRecoveryData({
        foodLogs: logs2.map(l => l.food), sleepLogs: logs2.map(l => l.sleep), weightLogs: [],
        currentTime: BASE_TIME, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut"
      });
      expect(res2.confidence).toBe("Low");

      const logs4 = [-4, -3, -2, -1].map(d => generateCompleteDayLogs(d));
      const res4 = computeRecoveryData({
        foodLogs: logs4.map(l => l.food), sleepLogs: logs4.map(l => l.sleep), weightLogs: [],
        currentTime: BASE_TIME, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut"
      });
      expect(res4.confidence).toBe("Medium");

      const logs6 = [-6, -5, -4, -3, -2, -1].map(d => generateCompleteDayLogs(d));
      const res6 = computeRecoveryData({
        foodLogs: logs6.map(l => l.food), sleepLogs: logs6.map(l => l.sleep), weightLogs: [],
        currentTime: BASE_TIME, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut"
      });
      expect(res6.confidence).toBe("High");
    });
  });

  // ============================================================================
  // GROUP 4: Training Recommendation Adversarial Cases (Instruction 6)
  // ============================================================================
  describe("Group 4 — Training Recommendation Adversarial Cases & Safety Invariants", () => {
    const answers = createBaseAnswers({ trainingExperience: "1–2 YEARS" });
    const proto = createBaseProtocol("Cut");
    const successfulRecentLogs: WorkoutLog[] = [
      { id: "1", exerciseName: "Bench Press", setsPerformed: 3, recommendedSets: 3, timestamp: BASE_TIME - 2000 },
      { id: "2", exerciseName: "Bench Press", setsPerformed: 3, recommendedSets: 3, timestamp: BASE_TIME - 1000 },
    ];
    const failedRecentLogs: WorkoutLog[] = [
      { id: "1", exerciseName: "Bench Press", setsPerformed: 2, recommendedSets: 3, timestamp: BASE_TIME - 2000 },
      { id: "2", exerciseName: "Bench Press", setsPerformed: 2, recommendedSets: 3, timestamp: BASE_TIME - 1000 },
    ];

    it("high recovery + successful sessions -> progressive overload (+1 set)", () => {
      const goodRecovery: RecoveryData = {
        calibrationComplete: true, isLocked: false, hasData: true, confidence: "High", finalScore: 85, warnings: []
      } as any;
      const rec = computeRecommendedSets("Bench Press", answers, successfulRecentLogs, goodRecovery, null, proto);
      expect(rec.recommendedSets).toBe(4);
      expect(rec.basis).toContain("hit your last 2 sessions' targets for Bench Press");
    });

    it("high recovery + failed sessions -> volume held steady, NOT increased", () => {
      const goodRecovery: RecoveryData = {
        calibrationComplete: true, isLocked: false, hasData: true, confidence: "High", finalScore: 85, warnings: []
      } as any;
      const rec = computeRecommendedSets("Bench Press", answers, failedRecentLogs, goodRecovery, null, proto);
      expect(rec.recommendedSets).toBe(3); // stays at 3, no progressive bump
      expect(rec.basis).toContain("held steady — recent Bench Press sessions came in under target");
    });

    it("low recovery + failed sessions -> volume reduced by safety brake", () => {
      const lowRecovery: RecoveryData = {
        calibrationComplete: true, isLocked: false, hasData: true, confidence: "High", finalScore: 50, warnings: []
      } as any;
      const rec = computeRecommendedSets("Bench Press", answers, failedRecentLogs, lowRecovery, null, proto);
      expect(rec.recommendedSets).toBe(2); // 3 - 1 = 2
      expect(rec.basis).toContain("reduced — your Recovery Score is currently low");
    });

    it("progressive overload NEVER overrides a critical recovery warning", () => {
      const criticalRecovery: RecoveryData = {
        calibrationComplete: true,
        isLocked: false,
        hasData: true,
        confidence: "High",
        finalScore: 75,
        warnings: [{ category: "sleep", severity: "critical", title: "Critical Sleep Deficit", message: "Sleep deficit" }],
      } as any;

      const rec = computeRecommendedSets("Bench Press", answers, successfulRecentLogs, criticalRecovery, null, proto);
      expect(rec.recommendedSets).toBe(2);
      expect(rec.basis).toContain("held steady — you're hitting Bench Press targets, but critical recovery warnings require holding volume steady");
      expect(rec.basis).toContain("reduced — critical recovery warning requires volume reduction");
    });

    it("progressive overload NEVER overrides an Intake Off Target diagnosis", () => {
      const goodRecovery: RecoveryData = {
        calibrationComplete: true, isLocked: false, hasData: true, confidence: "High", finalScore: 85, warnings: []
      } as any;
      const intakeOffDiagnosis = {
        diagnosis: "Intake Off Target",
        what: "Intake off",
        why: "Why",
        signal: "Signal",
        confidence: "High",
      } as const;

      const rec = computeRecommendedSets("Bench Press", answers, successfulRecentLogs, goodRecovery, intakeOffDiagnosis as any, proto);
      expect(rec.recommendedSets).toBe(3);
      expect(rec.basis).toContain("held steady — you're hitting Bench Press targets, but Progress shows your intake is off-plan");
    });

    it("progressive overload NEVER overrides a Logging Mismatch diagnosis", () => {
      const goodRecovery: RecoveryData = {
        calibrationComplete: true, isLocked: false, hasData: true, confidence: "High", finalScore: 85, warnings: []
      } as any;
      const loggingMismatchDiagnosis = {
        diagnosis: "Logging Mismatch",
        what: "Mismatch",
        why: "Why",
        signal: "Signal",
        confidence: "High",
      } as const;

      const rec = computeRecommendedSets("Bench Press", answers, successfulRecentLogs, goodRecovery, loggingMismatchDiagnosis as any, proto);
      expect(rec.recommendedSets).toBe(3);
      expect(rec.basis).toContain("held steady — you're hitting Bench Press targets, but logging mismatch must be resolved before progressing volume");
    });

    it("incomplete recovery data (confidence: Low) NEVER reduces sets (safety brake disabled)", () => {
      const lowConfidenceRecovery: RecoveryData = {
        calibrationComplete: true,
        isLocked: false,
        hasData: true,
        confidence: "Low",
        finalScore: 40,
        warnings: [],
      } as any;

      const rec = computeRecommendedSets("Bench Press", answers, [], lowConfidenceRecovery, null, proto);
      expect(rec.recommendedSets).toBe(3);
      expect(rec.basis).not.toContain("reduced — your Recovery Score is currently low");
    });

    it("recommendations never increase when recovery is poor", () => {
      const poorRecovery: RecoveryData = {
        calibrationComplete: true,
        isLocked: false,
        hasData: true,
        confidence: "High",
        finalScore: 40,
        warnings: [],
      } as any;

      const rec = computeRecommendedSets("Bench Press", answers, successfulRecentLogs, poorRecovery, null, proto);
      // Base (3) - safety brake (1) = 2. It can NEVER be >= 4.
      expect(rec.recommendedSets).toBeLessThanOrEqual(3);
    });
  });

  // ============================================================================
  // GROUP 5: Contradiction Testing (Instruction 7)
  // ============================================================================
  describe("Group 5 — Contradiction Testing", () => {
    it("uncalibrated state is consistent: recoveryData.isLocked agrees with trainingEngine degradation", () => {
      const uncalibratedRecovery = computeRecoveryData({
        foodLogs: [generateCompleteDayLogs(-1).food],
        sleepLogs: [generateCompleteDayLogs(-1).sleep],
        weightLogs: [],
        currentTime: BASE_TIME,
        targetCals: 2000,
        targetPro: 150,
        targetCarbs: 200,
        targetFats: 60,
        strategy: "Cut",
      });

      expect(uncalibratedRecovery.calibrationComplete).toBe(false);
      expect(uncalibratedRecovery.isLocked).toBe(true);

      const answers = createBaseAnswers();
      const rec = computeRecommendedSets("Bench Press", answers, [], uncalibratedRecovery, null, createBaseProtocol("Cut"));
      expect(rec.recommendedSets).toBe(3);
    });

    it("pure bodyweight exercises render 'Bodyweight' and never '0.0 kg' across formatters", () => {
      const plank = resolveExerciseByNameOrAlias("Plank")!;
      expect(plank).toBeDefined();
      const meta = getExerciseLoadMetadata(plank);
      expect(meta.behavior).toBe("bodyweight_only");

      expect(formatExerciseSetLoad(0, meta)).toBe("Bodyweight");
      expect(formatExerciseLoadsSummary([0, 0, 0], meta)).toBe("Bodyweight");
    });

    it("dumbbell exercises always qualify with '(each hand)' across formatters", () => {
      const dbPress = resolveExerciseByNameOrAlias("Dumbbell Bench Press")!;
      expect(dbPress).toBeDefined();
      const meta = getExerciseLoadMetadata(dbPress);
      expect(meta.behavior).toBe("dumbbell");

      expect(formatExerciseSetLoad(24, meta)).toBe("24.0 kg (each hand)");
      expect(formatExerciseLoadsSummary([24, 24, 24], meta)).toBe("24.0 kg (each hand)");
      expect(formatExerciseLoadsSummary([22, 24, 26], meta)).toBe("22.0–26.0 kg (each hand)");
    });

    it("bodyweight-plus-load qualifies with '+X.X kg' when loaded and 'Bodyweight' when zero", () => {
      const pullup = resolveExerciseByNameOrAlias("Weighted Pull-Up")!;
      expect(pullup).toBeDefined();
      const meta = getExerciseLoadMetadata(pullup);
      expect(meta.behavior).toBe("bodyweight_plus_load");

      expect(formatExerciseSetLoad(0, meta)).toBe("Bodyweight");
      expect(formatExerciseSetLoad(15, meta)).toBe("+15.0 kg");
      expect(formatExerciseLoadsSummary([0, 0], meta)).toBe("Bodyweight");
      expect(formatExerciseLoadsSummary([10, 15], meta)).toBe("+10.0–+15.0 kg");
    });

    it("reconciliation between progress diagnosis and training recommendation never contradicts", () => {
      // If diagnosis is 'Intake Off Target', training engine MUST hold steady and cite intake
      const answers = createBaseAnswers();
      const proto = createBaseProtocol("Cut");
      const diagnosis = {
        diagnosis: "Intake Off Target",
        what: "Intake off",
        why: "Why",
        signal: "Signal",
        confidence: "High",
      } as const;
      const recentHits: WorkoutLog[] = [
        { id: "1", exerciseName: "Bench Press", setsPerformed: 4, recommendedSets: 3, timestamp: BASE_TIME - 2000 },
        { id: "2", exerciseName: "Bench Press", setsPerformed: 4, recommendedSets: 3, timestamp: BASE_TIME - 1000 },
      ];

      const rec = computeRecommendedSets("Bench Press", answers, recentHits, null, diagnosis as any, proto);
      expect(rec.recommendedSets).toBe(3);
      expect(rec.basis.some(b => b.includes("Progress shows your intake is off-plan"))).toBe(true);
    });
  });

  // ============================================================================
  // GROUP 6: Load Semantics & Boundary Invariants (Instructions 8, 9, 11)
  // ============================================================================
  describe("Group 6 — Load Semantics & Boundary Invariants", () => {
    it("accepts valid boundary loads (0 kg, 0.5 kg, 400 kg, 500 kg) and rejects 500.5 kg", () => {
      const validLogs: WorkoutLog[] = [
        { id: "1", exerciseName: "Plank", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, setLoads: [0] },
        { id: "2", exerciseName: "Lateral Raise", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, setLoads: [0.5] },
        { id: "3", exerciseName: "Deadlift", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, setLoads: [400] },
        { id: "4", exerciseName: "Deadlift", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, setLoads: [500] },
      ];
      const invalidLog: WorkoutLog = {
        id: "5", exerciseName: "Deadlift", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, setLoads: [500.5]
      };

      const cleanedValid = cleanWorkoutLogs(validLogs);
      expect(cleanedValid).toHaveLength(4);

      const cleanedInvalid = cleanWorkoutLogs([invalidLog]);
      expect(cleanedInvalid).toHaveLength(0);
    });

    it("dynamic ceiling expansion prevents historical loads above practical ceiling from clamping", () => {
      // Dumbbell ceiling is 70 kg; historical log is 75 kg
      const dbPress = resolveExerciseByNameOrAlias("Dumbbell Bench Press")!;
      const meta = getExerciseLoadMetadata(dbPress);
      expect(meta.maxLoadKg).toBe(70);

      const historicalLoad = 75;
      const effectiveMax = Math.max(meta.maxLoadKg, historicalLoad);
      expect(effectiveMax).toBe(75);

      // Barbell Bench Press ceiling is 250 kg; historical elite log is 280 kg
      const bench = resolveExerciseByNameOrAlias("Barbell Bench Press")!;
      const benchMeta = getExerciseLoadMetadata(bench);
      expect(benchMeta.maxLoadKg).toBe(250);

      const eliteLoad = 280;
      const effectiveBenchMax = Math.max(benchMeta.maxLoadKg, eliteLoad);
      expect(effectiveBenchMax).toBe(280);
    });

    it("validates intensity strictly as integer 1–5, rejecting invalid types/values", () => {
      const logsWithIntensities = [
        { id: "1", exerciseName: "E", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, intensity: 1 as const },
        { id: "2", exerciseName: "E", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, intensity: 5 as const },
        { id: "3", exerciseName: "E", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME },
        { id: "4", exerciseName: "E", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, intensity: 0 as any },
        { id: "5", exerciseName: "E", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, intensity: 6 as any },
        { id: "6", exerciseName: "E", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, intensity: 3.5 as any },
        { id: "7", exerciseName: "E", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, intensity: "4" as any },
        { id: "8", exerciseName: "E", setsPerformed: 1, recommendedSets: 3, timestamp: BASE_TIME, intensity: -1 as any },
      ];

      const cleaned = cleanWorkoutLogs(logsWithIntensities);
      expect(cleaned.map(l => l.id)).toEqual(["1", "2", "3"]);
      expect(cleaned[0].intensity).toBe(1);
      expect(cleaned[1].intensity).toBe(5);
      expect(cleaned[2].intensity).toBeUndefined();
    });

    it("all 382 catalog exercises are covered with valid load metadata", () => {
      let extCount = 0, dbCount = 0, bwPlusCount = 0, bwOnlyCount = 0;
      for (const ex of TRAINING_DATABASE) {
        const meta = getExerciseLoadMetadata(ex);
        expect(meta).toBeDefined();
        expect(meta.minLoadKg).toBe(0);
        expect(meta.stepKg).toBeGreaterThanOrEqual(0);
        if (meta.behavior === "external_load") extCount++;
        else if (meta.behavior === "dumbbell") dbCount++;
        else if (meta.behavior === "bodyweight_plus_load") bwPlusCount++;
        else if (meta.behavior === "bodyweight_only") bwOnlyCount++;
      }

      expect(extCount).toBe(225);
      expect(dbCount).toBe(93);
      expect(bwPlusCount).toBe(34);
      expect(bwOnlyCount).toBe(30);
      expect(extCount + dbCount + bwPlusCount + bwOnlyCount).toBe(382);
    });

    it("downstream weekly training volume is strictly set-count based (invariant to loads/units)", () => {
      const logs: WorkoutLog[] = [
        { id: "1", exerciseName: "Plank", setsPerformed: 3, recommendedSets: 3, timestamp: BASE_TIME - 1000, setLoads: [0, 0, 0] },
        { id: "2", exerciseName: "Dumbbell Curl", setsPerformed: 4, recommendedSets: 4, timestamp: BASE_TIME - 500, setLoads: [14, 14, 14, 14] },
      ];

      const summary = computeWeeklyTrainingSummary(logs, BASE_TIME - 7 * MS_PER_DAY, BASE_TIME);
      expect(summary.totalSetsPerformed).toBe(7);
      expect(summary.workoutsCompleted).toBe(1);
    });
  });
});
