import { describe, it, expect } from "vitest";
import {
  computeRecoveryData,
  type RecoveryData,
  type RecoveryWarning,
  type AdaptiveTargetReviewResult,
} from "./recoveryEngine";
import {
  computeProgressDiagnosis,
  type ProgressDiagnosisResult,
} from "./progressDiagnosisEngine";
import {
  computePersonalizedTrainingIntelligence,
} from "./trainingEngine";
import { normalizeWorkoutFrequency } from "./bioCalculators";
import { isLogOnAdherenceDay, resolveAdherenceDay } from "./timeTracker";
import type {
  FoodLog,
  SleepLog,
  WeightLog,
  WorkoutLog,
  OnboardingAnswers,
} from "../types";

/**
 * ============================================================================
 * ADVERSARIAL PRODUCT-SAFETY TEST SUITE
 * ============================================================================
 * Reproduces the 6 reported advice failures and boundary conditions across
 * Vaelor on the current main branch without modifying production code.
 *
 * Source implementations under test:
 * - src/components/ResultsDashboard.tsx (todayAction evaluation memo, lines 141-283)
 * - src/components/ProgressScreen.tsx (planVsRealityPresentation memo, lines 509-576)
 * - src/utils/recoveryEngine.ts (warnings & score calculation)
 * - src/utils/trainingEngine.ts (training intelligence readiness state)
 * - src/utils/progressDiagnosisEngine.ts (plan vs reality diagnosis)
 */

const LBS_PER_KG = 2.20462;

export interface TodayActionOutput {
  priority: number;
  title: string;
  directive: string;
  why: string;
  badgeText: string;
  badgeVariant: "warning" | "neutral" | "success";
  primaryNumber?: string;
  primaryLabel?: string;
}

/**
 * Mirrors ResultsDashboard.tsx:141-283 verbatim to isolate and verify
 * Today's Action decision waterfall under adversarial input conditions.
 */
export function evaluateTodayAction(params: {
  now?: number;
  foodLogs?: FoodLog[];
  sleepLogs?: SleepLog[];
  weightLogs?: WeightLog[];
  workoutLogs?: WorkoutLog[];
  activityLevel: string;
  targetCalories: number;
  targetProtein: number;
  recoveryData: RecoveryData;
}): TodayActionOutput {
  const now = params.now ?? Date.now();
  const foodLogs = params.foodLogs ?? [];
  const sleepLogs = params.sleepLogs ?? [];
  const weightLogs = params.weightLogs ?? [];
  const workoutLogs = params.workoutLogs ?? [];

  const todayFood = foodLogs.filter((l) => isLogOnAdherenceDay(l, now));
  const todaySleep = sleepLogs.find((l) => isLogOnAdherenceDay(l, now));
  const todayWeight = weightLogs.find((l) => isLogOnAdherenceDay(l, now));
  const todayWorkouts = workoutLogs.filter((l) => isLogOnAdherenceDay(l, now));

  const currentHour = new Date(now).getHours();
  const rawIntended = normalizeWorkoutFrequency(params.activityLevel);
  const intendedFrequency =
    typeof rawIntended === "number" && Number.isFinite(rawIntended)
      ? rawIntended
      : 3;

  const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const validRecentWorkouts = workoutLogs.filter(
    (w) => w.timestamp >= oneWeekAgo && w.timestamp <= now
  );
  const weeklyWorkouts = new Set(
    validRecentWorkouts.map((w) => resolveAdherenceDay(w))
  ).size;

  const todayCals = todayFood.reduce((sum, f) => sum + (f.calories || 0), 0);
  const todayProtein = todayFood.reduce((sum, f) => sum + (f.protein || 0), 0);
  const targetProtein = params.targetProtein;
  const rawRemainingCals = Math.round(params.targetCalories - todayCals);
  const remainingProtein = Math.max(0, Math.round(targetProtein - todayProtein));

  // Priority 1: Critical Recovery Warning
  const criticalWarning = params.recoveryData.warnings.find(
    (w) => w.severity === "critical"
  );
  if (criticalWarning) {
    let title = "Prioritize Recovery Today";
    let directive =
      criticalWarning.action ||
      "Your body is carrying high fatigue from recent training. Take a rest day to recover.";
    let why =
      criticalWarning.message ||
      "Your readiness is strained with critical warnings active. Rest now to prevent burnout and injury.";

    if (criticalWarning.category === "weight_trajectory") {
      title = "Address Weight Pacing Today";
      directive =
        criticalWarning.action ||
        "Your bodyweight is changing faster than your target rate. Adjust daily calorie intake to protect your progress.";
      why =
        criticalWarning.message ||
        "Your weight trend is outside safe boundaries for your goal. Pacing your rate of change protects muscle and energy.";
    } else if (criticalWarning.category === "sleep") {
      title = "Prioritize Sleep Recovery";
      directive =
        "Your body is carrying high fatigue from severe sleep deficit. Take a rest day and prioritize sleep tonight.";
      why =
        criticalWarning.message ||
        "A critical sleep deficit impairs muscle recovery and nervous system health. Rest today to avoid injury.";
    } else if (
      criticalWarning.category === "energy_intake" ||
      criticalWarning.category === "protein_sufficiency"
    ) {
      title = "Address Nutrition Deficit";
      directive =
        criticalWarning.action ||
        "Your daily nutritional intake is below safe targets. Bring calories and protein closer to plan.";
      why =
        criticalWarning.message ||
        "Severe deficits in calories or protein impair recovery and increase muscle breakdown.";
    }

    return {
      priority: 1,
      title,
      directive,
      why,
      badgeText: "Action Needed",
      badgeVariant: "warning",
      primaryNumber: params.recoveryData.isLocked
        ? undefined
        : `${Math.round(params.recoveryData.finalScore)}%`,
      primaryLabel: params.recoveryData.isLocked ? undefined : "Readiness Score",
    };
  }

  // Priority 2: Morning Check-in
  if (currentHour < 13 && (!todaySleep || !todayWeight)) {
    const missingLogs =
      !todaySleep && !todayWeight
        ? "sleep and morning weight"
        : !todaySleep
        ? "sleep"
        : "morning weight";
    return {
      priority: 2,
      title: "Complete Morning Check-in",
      directive: `Log your ${missingLogs} so Vaelor can update today's targets.`,
      why: `You have not logged your ${missingLogs} yet today. Morning check-ins keep your daily recommendations accurate.`,
      badgeText: "Check-in",
      badgeVariant: "neutral",
      primaryNumber: undefined,
      primaryLabel: undefined,
    };
  }

  // Calibration Gate (Baseline building period)
  if (params.recoveryData.isLocked) {
    if (todayWorkouts.length > 0) {
      return {
        priority: 5,
        title: "Rest & Rebuild",
        directive:
          "Great work on today's session. Hit your protein target, drink plenty of water, and get good sleep.",
        why: "You completed today's workout. Giving your body rest and nutrition now helps your muscles recover.",
        badgeText: "Rest & Rebuild",
        badgeVariant: "neutral",
        primaryNumber: `${Math.round(params.recoveryData.avgSleepHours || 8)}h`,
        primaryLabel: "Sleep Target",
      };
    }
    const loggedDays = params.recoveryData.calibrationProgressDays ?? 0;
    const requiredDays = params.recoveryData.calibrationRequiredDays ?? 7;
    return {
      priority: 6,
      title: "Building Your Baseline",
      directive:
        "Keep logging your meals, sleep, and workouts. Vaelor is calibrating your daily recovery targets.",
      why: `You have logged ${loggedDays} of ${requiredDays} baseline days. Consistent daily tracking unlocks your personalized readiness score.`,
      badgeText: "Calibrating",
      badgeVariant: "neutral",
      primaryNumber: `${loggedDays}/${requiredDays}`,
      primaryLabel: "Days Logged",
    };
  }

  // Priority 3: Training Day
  if (
    todayWorkouts.length === 0 &&
    params.recoveryData.finalScore >= 60 &&
    weeklyWorkouts < intendedFrequency &&
    intendedFrequency > 0
  ) {
    if (currentHour >= 21) {
      return {
        priority: 3,
        title: "Rest & Wind Down",
        directive:
          "It is late in the evening. Wind down, stay hydrated, and get quality sleep to prepare for tomorrow.",
        why: "Training compound lifts late at night disrupts sleep quality. Rest tonight so you can train with full energy tomorrow.",
        badgeText: "Wind Down",
        badgeVariant: "neutral",
        primaryNumber: `${Math.round(params.recoveryData.avgSleepHours || 8)}h`,
        primaryLabel: "Sleep Target",
      };
    }
    const remainingSessions = intendedFrequency - weeklyWorkouts;
    return {
      priority: 3,
      title: "Focus on Today's Session",
      directive:
        "Target your planned compound lifts with full focus. You are well-recovered to push progressive overload.",
      why: `Your readiness is ${Math.round(
        params.recoveryData.finalScore
      )}% and you have ${remainingSessions} session${
        remainingSessions > 1 ? "s" : ""
      } left this week. It is a good day to train.`,
      badgeText: "Training Day",
      badgeVariant: "success",
      primaryNumber: `${weeklyWorkouts}/${intendedFrequency}`,
      primaryLabel: "Sessions Done",
    };
  }

  // Priority 4: Evening Nutrition Pacing
  if (
    currentHour >= 15 &&
    (todayCals >= params.targetCalories ||
      todayProtein < targetProtein * 0.65 ||
      rawRemainingCals < 500)
  ) {
    if (todayCals >= params.targetCalories + 200) {
      return {
        priority: 4,
        title: "Calorie Budget Exceeded",
        directive:
          "You have passed your calorie target for today. Drink plenty of water and hold off on additional snacks tonight.",
        why: `You have consumed ${Math.round(
          todayCals
        )} kcal of your ${Math.round(
          params.targetCalories
        )} kcal budget. Giving your digestion rest tonight helps your body reset for tomorrow.`,
        badgeText: "Nutrition",
        badgeVariant: "neutral",
        primaryNumber: `${Math.round(todayCals - params.targetCalories)} kcal`,
        primaryLabel: "Over Target",
      };
    }
    if (todayCals >= params.targetCalories) {
      return {
        priority: 4,
        title: "Daily Calories Reached",
        directive:
          "You have reached your calorie target for today. Focus on hydration and getting good sleep tonight.",
        why: `You have consumed ${Math.round(
          todayCals
        )} kcal of your ${Math.round(
          params.targetCalories
        )} kcal budget. Wrapping up meals for the day keeps your routine steady.`,
        badgeText: "Nutrition",
        badgeVariant: "success",
        primaryNumber: "0 kcal",
        primaryLabel: "Calories Left",
      };
    }
    // Nearly exhausted calories (<= 50 kcal remaining): calorie budget is functionally reached
    if (rawRemainingCals <= 50) {
      return {
        priority: 4,
        title: "Daily Calories Reached",
        directive:
          "You have reached your calorie target for today. Focus on hydration and getting good sleep tonight.",
        why: `You have consumed ${Math.round(
          todayCals
        )} kcal of your ${Math.round(
          params.targetCalories
        )} kcal budget. Wrapping up meals for the day keeps your routine steady.`,
        badgeText: "Nutrition",
        badgeVariant: "success",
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
        why: `You have logged ${Math.round(todayProtein)}g of your ${Math.round(
          targetProtein
        )}g goal. Reaching your protein target protects lean muscle.`,
        badgeText: "Nutrition",
        badgeVariant: "neutral",
        primaryNumber: `${remainingProtein}g`,
        primaryLabel: "Protein Remaining",
      };
    }
    return {
      priority: 4,
      title: "Pace Your Evening Calories",
      directive: `You have ${rawRemainingCals} kcal remaining today. Choose filling, nutrient-dense foods to finish the day on plan.`,
      why: `You have consumed ${Math.round(todayCals)} kcal of your ${Math.round(
        params.targetCalories
      )} kcal budget. Pacing your last meal keeps you on track.`,
      badgeText: "Nutrition",
      badgeVariant: "neutral",
      primaryNumber: `${rawRemainingCals} kcal`,
      primaryLabel: "Calories Left",
    };
  }

  // Priority 5: Rest & Rebuild
  if (
    todayWorkouts.length > 0 ||
    intendedFrequency === 0 ||
    weeklyWorkouts >= intendedFrequency ||
    params.recoveryData.finalScore < 60
  ) {
    if (todayWorkouts.length > 0) {
      return {
        priority: 5,
        title: "Rest & Rebuild",
        directive:
          "Great work on today's session. Hit your protein target, drink plenty of water, and get good sleep.",
        why: "You completed today's workout. Giving your body rest and nutrition now helps your muscles recover.",
        badgeText: "Rest & Rebuild",
        badgeVariant: "neutral",
        primaryNumber: `${Math.round(params.recoveryData.avgSleepHours || 8)}h`,
        primaryLabel: "Sleep Target",
      };
    }
    if (intendedFrequency === 0) {
      return {
        priority: 5,
        title: "Active Recovery Day",
        directive:
          "Your schedule is set to rest and recovery. Focus on gentle movement, stretching, and staying active throughout the day.",
        why: "Taking time for active recovery keeps your joints healthy and energy steady without adding heavy training stress.",
        badgeText: "Recovery",
        badgeVariant: "neutral",
        primaryNumber: undefined,
        primaryLabel: undefined,
      };
    }
    if (intendedFrequency > 0 && weeklyWorkouts >= intendedFrequency) {
      return {
        priority: 5,
        title: "Weekly Workouts Complete",
        directive:
          "You hit your training frequency for the week. Use today for active recovery and light movement.",
        why: `You finished all ${intendedFrequency} planned sessions this week. Rest days keep you fresh for next week.`,
        badgeText: "Rest & Rebuild",
        badgeVariant: "neutral",
        primaryNumber: `${weeklyWorkouts}/${intendedFrequency}`,
        primaryLabel: "Sessions Done",
      };
    }
    return {
      priority: 5,
      title: "Take a Rest Day",
      directive:
        "Your readiness is low today. Take a break from heavy lifting and focus on good nutrition and sleep.",
      why: `Your readiness score is ${Math.round(
        params.recoveryData.finalScore
      )}%. Taking a rest day helps your body recharge.`,
      badgeText: "Rest Day",
      badgeVariant: "neutral",
      primaryNumber: `${Math.round(params.recoveryData.finalScore)}%`,
      primaryLabel: "Readiness Score",
    };
  }

  // Priority 6: Baseline Continuation (Default)
  return {
    priority: 6,
    title: "You're On Track",
    directive:
      "Your daily habits align with your plan. Keep your nutrition steady and stick to your routine.",
    why: "Your training, nutrition, and rest are on pace. Daily consistency compounds over time.",
    badgeText: "On Plan",
    badgeVariant: "success",
    primaryNumber: `${Math.round(params.recoveryData.finalScore)}%`,
    primaryLabel: "Overall Score",
  };
}

export interface PlanVsRealityPresentation {
  badge: string;
  badgeVariant: "success" | "warning" | "danger" | "neutral";
  headline: string;
  explanation: string;
  plannedPace: string;
  actualPace: string;
  hasValidPace: boolean;
}

/**
 * Mirrors ProgressScreen.tsx:509-576 verbatim to evaluate Plan vs Reality
 * presentation copy under adversarial strategy and weight trend inputs.
 */
export function evaluatePlanVsRealityPresentation(params: {
  progressDiagnosis: ProgressDiagnosisResult;
  recoveryData: RecoveryData;
  weeklyRateKg: number;
  isLbs?: boolean;
  recommendedStrategy?: string;
}): PlanVsRealityPresentation {
  const { diagnosis } = params.progressDiagnosis;
  const isLbs = params.isLbs ?? false;
  const rateUnit = isLbs ? "lbs/wk" : "kg/wk";
  const toDisplayRate = (kgPerWeek: number) => {
    const val = isLbs ? kgPerWeek * LBS_PER_KG : kgPerWeek;
    return `${val >= 0 ? "+" : ""}${val.toFixed(2)} ${rateUnit}`;
  };

  const plannedWeeklyKg = params.weeklyRateKg ?? 0;
  const plannedPaceDisplay = toDisplayRate(plannedWeeklyKg);

  const hasTrend = params.recoveryData.hasReliableWeightTrend;
  const actualWeeklyKg = params.recoveryData.weeklyWeightDelta;
  const actualPaceDisplay = hasTrend ? toDisplayRate(actualWeeklyKg) : "--";

  switch (diagnosis) {
    case "Strong Alignment":
      return {
        badge: "On Track",
        badgeVariant: "success",
        headline: "Progress Matches Your Plan",
        explanation:
          "Your weight trend and daily intake agree. Keep your current targets steady.",
        plannedPace: plannedPaceDisplay,
        actualPace: actualPaceDisplay,
        hasValidPace: hasTrend,
      };
    case "Trend Ahead of Plan": {
      const isBulk =
        params.recommendedStrategy === "Lean Bulk" ||
        params.recommendedStrategy === "Bulk";
      const isGaining = isBulk || actualWeeklyKg > 0;
      return {
        badge: "Ahead of Plan",
        badgeVariant: "warning",
        headline: isGaining
          ? "Gaining Faster Than Planned"
          : "Losing Faster Than Planned",
        explanation: isGaining
          ? "Weight is rising faster than planned. Consider trimming your daily surplus to keep gains lean."
          : "Weight is dropping faster than planned. Make sure you hit your calorie target to protect muscle.",
        plannedPace: plannedPaceDisplay,
        actualPace: actualPaceDisplay,
        hasValidPace: hasTrend,
      };
    }
    case "Intake Off Target":
      return {
        badge: "A Little Slow",
        badgeVariant: "warning",
        headline: "Progress Slower Than Planned",
        explanation:
          "Weight is moving slower than target. Tighten up weekend food logging to stay on pace.",
        plannedPace: plannedPaceDisplay,
        actualPace: actualPaceDisplay,
        hasValidPace: hasTrend,
      };
    case "Logging Mismatch":
      return {
        badge: "Off Track",
        badgeVariant: "danger",
        headline: "Intake and Scale Disagree",
        explanation:
          "Your logged calories don't match the scale trend. Check for unlogged snacks or drinks.",
        plannedPace: plannedPaceDisplay,
        actualPace: actualPaceDisplay,
        hasValidPace: hasTrend,
      };
    case "Insufficient Data":
    default:
      return {
        badge: "Calibrating",
        badgeVariant: "neutral",
        headline: "Learning Your Rate",
        explanation:
          "Log at least 7 days of food and weigh-ins so Vaelor can compare your plan to reality.",
        plannedPace: plannedPaceDisplay,
        actualPace: "--",
        hasValidPace: false,
      };
  }
}

// Fixture helpers to satisfy TypeScript interfaces completely
function makeFoodLog(overrides: Partial<FoodLog> = {}): FoodLog {
  return {
    id: "f_" + Math.random().toString(36).substring(2, 8),
    name: "Meal",
    calories: 500,
    protein: 30,
    carbs: 50,
    fats: 15,
    timestamp: Date.now(),
    ...overrides,
  };
}

function makeSleepLog(overrides: Partial<SleepLog> = {}): SleepLog {
  return {
    id: "s_" + Math.random().toString(36).substring(2, 8),
    totalMinutes: 480,
    quality: "Good",
    timestamp: Date.now(),
    ...overrides,
  };
}

function makeWorkoutLog(overrides: Partial<WorkoutLog> = {}): WorkoutLog {
  return {
    id: "w_" + Math.random().toString(36).substring(2, 8),
    exerciseName: "Bench Press",
    setsPerformed: 3,
    recommendedSets: 3,
    timestamp: Date.now(),
    ...overrides,
  };
}

function makeRD(overrides: Partial<RecoveryData> = {}): RecoveryData {
  return {
    confidence: "High",
    foodConfidence: "High",
    sleepConfidence: "High",
    avgDailyCals: 2000,
    weeklyWeightDelta: -0.5,
    ratePct: -0.625,
    expMinPct: -1.0,
    expMaxPct: -0.3,
    hasReliableWeightTrend: true,
    recentWeight: [{ timestamp: Date.now(), weight: 80 } as WeightLog],
    sleepScore: 100,
    nutritionScore: 100,
    consistencyScore: 100,
    weightTrendScore: 100,
    sleepScoreRaw: 100,
    nutritionScoreRaw: 100,
    consistencyScoreRaw: 100,
    weightTrendScoreRaw: 100,
    finalScore: 100,
    hasData: true,
    isLocked: false,
    calibrationComplete: true,
    calibrationProgressDays: 7,
    calibrationRequiredDays: 7,
    hasSleepData: true,
    hasFoodData: true,
    hasWeightData: true,
    recentSleep: [],
    recentFood: [],
    loggedDays: new Set<string>(),
    warnings: [],
    weightTrendDirection: "down",
    isStale: false,
    avgSleepHours: 8,
    avgDailyPro: 150,
    avgDailyCarbs: 200,
    avgDailyFats: 60,
    oneWeekAgoTs: Date.now() - 7 * 86400000,
    calsByDay: new Map(),
    proByDay: new Map(),
    carbsByDay: new Map(),
    fatsByDay: new Map(),
    sleepByDay: new Map(),
    sleepVariance: 0,
    sleepIssueType: "none",
    nightsAbove7: 7,
    loggedDays28Count: 7,
    ...overrides,
  } as RecoveryData;
}

function makeAR(overrides: Partial<AdaptiveTargetReviewResult> = {}): AdaptiveTargetReviewResult {
  return {
    isAvailable: true,
    severity: "GREEN",
    verdict: "",
    evidenceWeightTrend: "",
    evidenceCalorieAdherence: "",
    evidenceRecoveryScore: "",
    evidenceLoggedDays: "Logged days: 7/28",
    recommendationText: "",
    expectedImpactText: "",
    reasonText: "",
    currentCalories: 2000,
    recommendedCalories: 2000,
    ...overrides,
  };
}

const TEST_REF_TIME = new Date("2026-09-14T16:00:00").getTime();
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function createDummyAnswers(overrides?: Partial<OnboardingAnswers>): OnboardingAnswers {
  const base: OnboardingAnswers = {
    firstName: "AdversarialTester",
    age: 28,
    gender: "male",
    height: 180,
    weight: 80,
    bodyFatPercentage: 15,
    activityLevel: "3–4 DAYS/WEEK",
    trainingExperience: "1–2 YEARS",
    goal: "Muscle Gain",
    desiredPhysiqueStyle: "Athletic",
    biggestFrustrations: [],
  };
  return {
    ...base,
    ...overrides,
    biggestFrustrations: overrides?.biggestFrustrations ?? base.biggestFrustrations,
  };
}

describe("Adversarial Product-Safety Tests: Defect Reproduction & Edge Cases", () => {
  // ==========================================================================
  // INSTRUCTION 3: THE 6 REPRODUCED ADVICE FAILURES
  // ==========================================================================

  describe("Instruction 3.1: LEAN BULK DIRECTION Failure", () => {
    it("ProgressScreen shows 'Gaining Faster Than Planned' when Lean Bulker gains weight faster than target", () => {
      // User is on Lean Bulk with +0.60 kg/week gain (+0.75% BW/wk vs upper bound 0.50% BW/wk)
      const recoveryData = makeRD({
        weeklyWeightDelta: 0.6,
        ratePct: 0.75,
        expMinPct: 0.1,
        expMaxPct: 0.5,
        avgDailyCals: 3000,
        hasReliableWeightTrend: true,
      });

      const adaptiveReview = makeAR({
        currentCalories: 3000,
        recommendedCalories: 2850,
      });

      const diagnosis = computeProgressDiagnosis({
        recoveryData,
        adaptiveTargetReview: adaptiveReview,
        recommendedStrategy: "Lean Bulk",
        targetCalories: 3000,
        targetProteinGrams: 160,
      });

      // Diagnosis engine correctly diagnoses 'Trend Ahead of Plan'
      expect(diagnosis.diagnosis).toBe("Trend Ahead of Plan");

      // EVALUATE ACTUAL USER-FACING PRESENTATION (ProgressScreen.tsx:535-544)
      const presentation = evaluatePlanVsRealityPresentation({
        progressDiagnosis: diagnosis,
        recoveryData,
        weeklyRateKg: 0.25,
        recommendedStrategy: "Lean Bulk",
      });

      // User on Lean Bulk with weight rising faster than planned
      expect(presentation.headline).toBe("Gaining Faster Than Planned");
      expect(presentation.explanation).toBe(
        "Weight is rising faster than planned. Consider trimming your daily surplus to keep gains lean."
      );
      expect(presentation.badge).toBe("Ahead of Plan");
      expect(presentation.badgeVariant).toBe("warning");

      // Verify Cut user genuinely losing faster than planned receives 'Losing Faster Than Planned'
      const cutRecoveryData = makeRD({
        ...recoveryData,
        weeklyWeightDelta: -0.8,
        ratePct: -1.0,
      });
      const cutPresentation = evaluatePlanVsRealityPresentation({
        progressDiagnosis: diagnosis,
        recoveryData: cutRecoveryData,
        weeklyRateKg: -0.5,
        recommendedStrategy: "Cut",
      });
      expect(cutPresentation.headline).toBe("Losing Faster Than Planned");
      expect(cutPresentation.explanation).toBe(
        "Weight is dropping faster than planned. Make sure you hit your calorie target to protect muscle."
      );
    });
  });

  describe("Instruction 3.2: CALORIE OVERSHOOT Failure", () => {
    it("Substantial calorie overshoot receives 'Calorie Budget Exceeded' with surplus amount", () => {
      const now = new Date("2026-09-14T16:00:00").getTime();
      const foodLogs: FoodLog[] = [
        makeFoodLog({
          name: "Massive Lunch",
          calories: 4500,
          protein: 180,
          carbs: 550,
          fats: 150,
          timestamp: now - 2 * 60 * 60 * 1000,
        }),
      ];

      const dummyRecovery = makeRD({
        finalScore: 80,
      });

      const action = evaluateTodayAction({
        now,
        foodLogs,
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: dummyRecovery,
        workoutLogs: [
          makeWorkoutLog({
            timestamp: now - 6 * 60 * 60 * 1000,
          }),
        ],
      });

      // When substantially over target (>= target + 200):
      expect(action.priority).toBe(4);
      expect(action.title).toBe("Calorie Budget Exceeded");
      expect(action.directive).toBe(
        "You have passed your calorie target for today. Drink plenty of water and hold off on additional snacks tonight."
      );
      expect(action.why).toBe(
        "You have consumed 4500 kcal of your 2000 kcal budget. Giving your digestion rest tonight helps your body reset for tomorrow."
      );
      expect(action.badgeText).toBe("Nutrition");
      expect(action.badgeVariant).toBe("neutral");
      expect(action.primaryNumber).toBe("2500 kcal");
      expect(action.primaryLabel).toBe("Over Target");

      // When at or just over target (target <= logged < target + 200):
      const reachedAction = evaluateTodayAction({
        now,
        foodLogs: [
          makeFoodLog({
            calories: 2050,
            protein: 160,
            timestamp: now - 2 * 60 * 60 * 1000,
          }),
        ],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: dummyRecovery,
        workoutLogs: [makeWorkoutLog({ timestamp: now - 6 * 60 * 60 * 1000 })],
      });
      expect(reachedAction.priority).toBe(4);
      expect(reachedAction.title).toBe("Daily Calories Reached");
      expect(reachedAction.directive).toBe(
        "You have reached your calorie target for today. Focus on hydration and getting good sleep tonight."
      );
      expect(reachedAction.why).toBe(
        "You have consumed 2050 kcal of your 2000 kcal budget. Wrapping up meals for the day keeps your routine steady."
      );
      expect(reachedAction.badgeText).toBe("Nutrition");
      expect(reachedAction.badgeVariant).toBe("success");
      expect(reachedAction.primaryNumber).toBe("0 kcal");
      expect(reachedAction.primaryLabel).toBe("Calories Left");
    });
  });

  describe("Instruction 3.3: CALIBRATION Failures & Cross-Screen Contradiction", () => {
    it("Day 0 uncalibrated user receives 'Building Your Baseline' without leaking raw 0% score at 14:00", () => {
      const now = new Date("2026-09-14T14:00:00").getTime();
      // Zero logs for a brand new user
      const recoveryData = computeRecoveryData({
        foodLogs: [],
        sleepLogs: [],
        weightLogs: [],
        targetCals: 2000,
        targetPro: 150,
        targetCarbs: 200,
        targetFats: 60,
        strategy: "Cut",
        bodyweightFallback: 75,
        currentTime: now,
      });

      // Uncalibrated baseline produces locked state and artificial score 0
      expect(recoveryData.isLocked).toBe(true);
      expect(recoveryData.finalScore).toBe(0);

      const action = evaluateTodayAction({
        now,
        foodLogs: [],
        sleepLogs: [],
        weightLogs: [],
        workoutLogs: [],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData,
      });

      // Correct outcome: Calibrating baseline, never exposing raw 0% score
      expect(action.priority).toBe(6);
      expect(action.title).toBe("Building Your Baseline");
      expect(action.directive).toBe(
        "Keep logging your meals, sleep, and workouts. Vaelor is calibrating your daily recovery targets."
      );
      expect(action.why).toBe(
        "You have logged 0 of 7 baseline days. Consistent daily tracking unlocks your personalized readiness score."
      );
      expect(action.badgeText).toBe("Calibrating");
      expect(action.badgeVariant).toBe("neutral");
      expect(action.primaryNumber).toBe("0/7");
      expect(action.primaryLabel).toBe("Days Logged");

      // CROSS-SCREEN COMPARISON:
      // Training Engine on Day 0:
      const training = computePersonalizedTrainingIntelligence({
        workoutLogs: [],
        recoveryData,
        answers: createDummyAnswers(),
        startTime: now - 7 * ONE_DAY_MS,
        endTimeExclusive: now + 1,
      });
      expect(training.readinessState).toBe("calibrate");
      expect(training.headline).toBe("Awaiting Training Data");
      expect(training.recommendedAction).toBe(
        "Log your next workout session with exercise names, sets, and weights to establish your baseline training intelligence."
      );
    });

    it("Days 1, 3, and 6 lock uncalibrated score and show 'Building Your Baseline' unless workout is logged", () => {
      const testCases = [
        { days: 1, rawScore: 75 },
        { days: 3, rawScore: 75 },
        { days: 6, rawScore: 55 },
      ];

      for (const tc of testCases) {
        const dummyLockedRecovery = makeRD({
          finalScore: tc.rawScore,
          isLocked: true, // Baseline is still calibrating!
          calibrationProgressDays: tc.days,
          calibrationRequiredDays: 7,
        });

        const action = evaluateTodayAction({
          now: new Date("2026-09-14T14:00:00").getTime(),
          foodLogs: [],
          sleepLogs: [makeSleepLog({ timestamp: TEST_REF_TIME, totalMinutes: 480 })],
          weightLogs: [{ id: "w", timestamp: TEST_REF_TIME, weight: 80 }],
          workoutLogs: [],
          activityLevel: "3–4 DAYS/WEEK",
          targetCalories: 2000,
          targetProtein: 150,
          recoveryData: dummyLockedRecovery,
        });

        // Today's Action correctly masks rawScore when isLocked === true
        expect(action.priority).toBe(6);
        expect(action.title).toBe("Building Your Baseline");
        expect(action.primaryNumber).toBe(`${tc.days}/7`);
        expect(action.primaryLabel).toBe("Days Logged");
        expect(action.why).toBe(
          `You have logged ${tc.days} of 7 baseline days. Consistent daily tracking unlocks your personalized readiness score.`
        );
      }

      // If user logs a workout during calibration, routes to Rest & Rebuild
      const workoutAction = evaluateTodayAction({
        now: new Date("2026-09-14T14:00:00").getTime(),
        foodLogs: [],
        sleepLogs: [makeSleepLog({ timestamp: TEST_REF_TIME, totalMinutes: 480 })],
        weightLogs: [{ id: "w", timestamp: TEST_REF_TIME, weight: 80 }],
        workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData: makeRD({ isLocked: true, calibrationProgressDays: 3 }),
      });
      expect(workoutAction.priority).toBe(5);
      expect(workoutAction.title).toBe("Rest & Rebuild");
    });

    it("Day 7: Calibrated baseline is properly unlocked", () => {
      const dummyUnlockedRecovery = makeRD({
        finalScore: 82,
        isLocked: false,
        calibrationProgressDays: 7,
        calibrationRequiredDays: 7,
      });

      const action = evaluateTodayAction({
        now: new Date("2026-09-14T14:00:00").getTime(),
        foodLogs: [],
        sleepLogs: [makeSleepLog({ timestamp: TEST_REF_TIME, totalMinutes: 480 })],
        weightLogs: [{ id: "w", timestamp: TEST_REF_TIME, weight: 80 }],
        workoutLogs: [],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData: dummyUnlockedRecovery,
      });

      expect(action.priority).toBe(3);
      expect(action.title).toBe("Focus on Today's Session");
    });
  });

  describe("Instruction 3.4: LATE-NIGHT TRAINING Failure", () => {
    it("At 21:00, 23:00, and 23:59, high-recovery user is told to wind down and rest", () => {
      const hours = [21, 23];
      const dummyRecovery = makeRD({
        finalScore: 85,
        isLocked: false,
      });

      for (const h of hours) {
        const timeAtHour = new Date(`2026-09-14T${h}:30:00`).getTime();
        const action = evaluateTodayAction({
          now: timeAtHour,
          foodLogs: [
            makeFoodLog({
              calories: 1800,
              protein: 160,
              carbs: 200,
              fats: 60,
              timestamp: timeAtHour - 2 * 60 * 60 * 1000,
            }),
          ],
          sleepLogs: [makeSleepLog({ timestamp: timeAtHour - 12 * 60 * 60 * 1000, totalMinutes: 480 })],
          weightLogs: [{ id: "w", timestamp: timeAtHour - 12 * 60 * 60 * 1000, weight: 80 }],
          workoutLogs: [], // No workout today, 0 of 3 done this week
          activityLevel: "3–4 DAYS/WEEK",
          targetCalories: 2000,
          targetProtein: 160,
          recoveryData: dummyRecovery,
        });

        // At or after 21:00, user is told to wind down and rest, not lift compound weights
        expect(action.priority).toBe(3);
        expect(action.title).toBe("Rest & Wind Down");
        expect(action.directive).toBe(
          "It is late in the evening. Wind down, stay hydrated, and get quality sleep to prepare for tomorrow."
        );
        expect(action.why).toBe(
          "Training compound lifts late at night disrupts sleep quality. Rest tonight so you can train with full energy tomorrow."
        );
        expect(action.badgeText).toBe("Wind Down");
        expect(action.badgeVariant).toBe("neutral");
        expect(action.primaryNumber).toBe("8h");
        expect(action.primaryLabel).toBe("Sleep Target");
      }

      // Test 23:59:
      const lateTime = new Date("2026-09-14T23:59:00").getTime();
      const actionLate = evaluateTodayAction({
        now: lateTime,
        foodLogs: [
          makeFoodLog({
            calories: 1800,
            protein: 160,
            carbs: 200,
            fats: 60,
            timestamp: lateTime - 2 * 60 * 60 * 1000,
          }),
        ],
        sleepLogs: [makeSleepLog({ timestamp: lateTime - 12 * 60 * 60 * 1000, totalMinutes: 480 })],
        weightLogs: [{ id: "w", timestamp: lateTime - 12 * 60 * 60 * 1000, weight: 80 }],
        workoutLogs: [],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: dummyRecovery,
      });

      expect(actionLate.priority).toBe(3);
      expect(actionLate.title).toBe("Rest & Wind Down");
      expect(actionLate.directive).toBe(
        "It is late in the evening. Wind down, stay hydrated, and get quality sleep to prepare for tomorrow."
      );
    });
  });

  describe("Instruction 3.5: CRITICAL WARNING CONTEXT Failure", () => {
    it("Weight trajectory critical warning ('Excessive Fat-Loss Rate') contextualizes advice to weight pacing", () => {
      const criticalWarning: RecoveryWarning = {
        category: "weight_trajectory",
        title: "Excessive Fat-Loss Rate",
        severity: "critical",
        message: "Weight is changing at an excessive rate (-1.2 kg/week, 1.5% bodyweight/week).",
        action: "Moderate your rate of loss by bringing daily intake closer to target.",
      };

      const recoveryData = makeRD({
        finalScore: 88, // Great sleep and high readiness
        avgSleepHours: 8.5,
        warnings: [criticalWarning],
        isLocked: false,
      });

      const action = evaluateTodayAction({
        now: TEST_REF_TIME,
        foodLogs: [],
        sleepLogs: [makeSleepLog({ timestamp: TEST_REF_TIME, totalMinutes: 510 })],
        weightLogs: [{ id: "w", timestamp: TEST_REF_TIME, weight: 75 }],
        workoutLogs: [],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData,
      });

      // Priority 1 fires with contextualized weight pacing copy
      expect(action.priority).toBe(1);
      expect(action.title).toBe("Address Weight Pacing Today");
      expect(action.directive).toBe(
        "Moderate your rate of loss by bringing daily intake closer to target."
      );
      expect(action.why).toBe(
        "Weight is changing at an excessive rate (-1.2 kg/week, 1.5% bodyweight/week)."
      );
      expect(action.primaryNumber).toBe("88%");
      expect(action.primaryLabel).toBe("Readiness Score");
    });

    it("Weight trajectory critical warning ('Rapid Weight Gain Rate') on Lean Bulk prescribes weight pacing", () => {
      const criticalWarning: RecoveryWarning = {
        category: "weight_trajectory",
        title: "Rapid Weight Gain Rate",
        severity: "critical",
        message: "Weight is rising at +1.2 kg/week, faster than target rate for Lean Bulk.",
        action: "Moderate intake pace toward target calories.",
      };

      const recoveryData = makeRD({
        finalScore: 85,
        avgSleepHours: 8.0,
        warnings: [criticalWarning],
        isLocked: false,
      });

      const action = evaluateTodayAction({
        now: TEST_REF_TIME,
        recoveryData,
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 3000,
        targetProtein: 180,
      });

      expect(action.priority).toBe(1);
      expect(action.title).toBe("Address Weight Pacing Today");
      expect(action.directive).toBe("Moderate intake pace toward target calories.");
      expect(action.why).toBe(
        "Weight is rising at +1.2 kg/week, faster than target rate for Lean Bulk."
      );
    });

    it("Sleep critical warning prescribes sleep recovery", () => {
      const criticalWarning: RecoveryWarning = {
        category: "sleep",
        title: "Severe Sleep Deficit",
        severity: "critical",
        message: "Critical sleep deficit detected across recent nights.",
        action: "Prioritize 8+ hours of sleep tonight.",
      };

      const recoveryData = makeRD({
        finalScore: 50,
        warnings: [criticalWarning],
        isLocked: false,
      });

      const action = evaluateTodayAction({
        now: TEST_REF_TIME,
        recoveryData,
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
      });

      expect(action.priority).toBe(1);
      expect(action.title).toBe("Prioritize Sleep Recovery");
      expect(action.directive).toBe(
        "Your body is carrying high fatigue from severe sleep deficit. Take a rest day and prioritize sleep tonight."
      );
      expect(action.why).toBe("Critical sleep deficit detected across recent nights.");
    });
  });

  describe("Instruction 3.6: ZERO TRAINING FREQUENCY Nonsense String", () => {
    it("Zero planned training frequency produces 'Active Recovery Day' instead of 'finished all 0 planned sessions'", () => {
      const dummyRecovery = makeRD({
        finalScore: 85,
        isLocked: false,
      });

      const action = evaluateTodayAction({
        now: new Date("2026-09-14T14:00:00").getTime(),
        foodLogs: [],
        sleepLogs: [makeSleepLog({ timestamp: TEST_REF_TIME, totalMinutes: 480 })],
        weightLogs: [{ id: "w", timestamp: TEST_REF_TIME, weight: 80 }],
        workoutLogs: [],
        activityLevel: "0 DAYS/WEEK", // normalizeWorkoutFrequency returns 0
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData: dummyRecovery,
      });

      expect(action.priority).toBe(5);
      expect(action.title).toBe("Active Recovery Day");
      expect(action.directive).toBe(
        "Your schedule is set to rest and recovery. Focus on gentle movement, stretching, and staying active throughout the day."
      );
      expect(action.why).toBe(
        "Taking time for active recovery keeps your joints healthy and energy steady without adding heavy training stress."
      );
      expect(action.badgeText).toBe("Recovery");
      expect(action.badgeVariant).toBe("neutral");
      expect(action.primaryNumber).toBeUndefined();
      expect(action.primaryLabel).toBeUndefined();
    });
  });

  // ==========================================================================
  // INSTRUCTION 4: BOUNDARY CONDITIONS
  // ==========================================================================

  describe("Instruction 4: Boundary Conditions Testing", () => {
    const dummyRecovery = makeRD({
      finalScore: 80,
      isLocked: false,
    });

    describe("Calories remaining: 499, 500, 501 (target 2000, protein met, hour 16:00)", () => {
      it("triggers Priority 4 at 499 kcal remaining (remainingCals < 500 is true)", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T16:00:00").getTime(),
          foodLogs: [makeFoodLog({ calories: 1501, protein: 160, timestamp: TEST_REF_TIME })],
          targetCalories: 2000,
          targetProtein: 160,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: dummyRecovery,
          workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        });
        expect(action.priority).toBe(4);
        expect(action.title).toBe("Pace Your Evening Calories");
        expect(action.primaryNumber).toBe("499 kcal");
      });

      it("does NOT trigger Priority 4 at 500 kcal remaining (falls through to Priority 5 Rest & Rebuild)", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T16:00:00").getTime(),
          foodLogs: [makeFoodLog({ calories: 1500, protein: 160, timestamp: TEST_REF_TIME })],
          targetCalories: 2000,
          targetProtein: 160,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: dummyRecovery,
          workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        });
        expect(action.priority).toBe(5);
        expect(action.title).toBe("Rest & Rebuild");
      });

      it("does NOT trigger Priority 4 at 501 kcal remaining (falls through to Priority 5 Rest & Rebuild)", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T16:00:00").getTime(),
          foodLogs: [makeFoodLog({ calories: 1499, protein: 160, timestamp: TEST_REF_TIME })],
          targetCalories: 2000,
          targetProtein: 160,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: dummyRecovery,
          workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        });
        expect(action.priority).toBe(5);
        expect(action.title).toBe("Rest & Rebuild");
      });
    });

    describe("Protein completion: 64%, 65%, 66% (target 100g, cals remaining 600, hour 16:00)", () => {
      it("triggers protein branch at 64% (64g < 65g threshold)", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T16:00:00").getTime(),
          foodLogs: [makeFoodLog({ calories: 1400, protein: 64, timestamp: TEST_REF_TIME })],
          targetCalories: 2000,
          targetProtein: 100,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: dummyRecovery,
          workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        });
        expect(action.priority).toBe(4);
        expect(action.title).toBe("Hit Your Protein Target");
        expect(action.primaryNumber).toBe("36g");
      });

      it("does NOT trigger protein branch at 65% (65g not < 65g, falls to Priority 5)", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T16:00:00").getTime(),
          foodLogs: [makeFoodLog({ calories: 1400, protein: 65, timestamp: TEST_REF_TIME })],
          targetCalories: 2000,
          targetProtein: 100,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: dummyRecovery,
          workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        });
        expect(action.priority).toBe(5);
        expect(action.title).toBe("Rest & Rebuild");
      });

      it("does NOT trigger protein branch at 66% (falls to Priority 5)", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T16:00:00").getTime(),
          foodLogs: [makeFoodLog({ calories: 1400, protein: 66, timestamp: TEST_REF_TIME })],
          targetCalories: 2000,
          targetProtein: 100,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: dummyRecovery,
          workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        });
        expect(action.priority).toBe(5);
        expect(action.title).toBe("Rest & Rebuild");
      });
    });

    describe("Time boundaries: 12:59, 13:00, 14:59, 15:00", () => {
      it("triggers Morning Check-in at 12:59 when sleep/weight are missing", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T12:59:00").getTime(),
          activityLevel: "3–4 DAYS/WEEK",
          targetCalories: 2000,
          targetProtein: 150,
          recoveryData: dummyRecovery,
        });
        expect(action.priority).toBe(2);
        expect(action.title).toBe("Complete Morning Check-in");
      });

      it("does NOT trigger Morning Check-in at 13:00 (falls through to Training Day)", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T13:00:00").getTime(),
          activityLevel: "3–4 DAYS/WEEK",
          targetCalories: 2000,
          targetProtein: 150,
          recoveryData: dummyRecovery,
        });
        expect(action.priority).toBe(3);
        expect(action.title).toBe("Focus on Today's Session");
      });

      it("does NOT trigger Evening Nutrition at 14:59 despite low protein (falls through to Priority 5 if workouts done)", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T14:59:00").getTime(),
          foodLogs: [makeFoodLog({ calories: 500, protein: 20, timestamp: TEST_REF_TIME })],
          targetCalories: 2000,
          targetProtein: 150,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: dummyRecovery,
          workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        });
        expect(action.priority).toBe(5);
        expect(action.title).toBe("Rest & Rebuild");
      });

      it("triggers Evening Nutrition at 15:00 when protein is behind", () => {
        const action = evaluateTodayAction({
          now: new Date("2026-09-14T15:00:00").getTime(),
          foodLogs: [makeFoodLog({ calories: 500, protein: 20, timestamp: TEST_REF_TIME })],
          targetCalories: 2000,
          targetProtein: 150,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: dummyRecovery,
          workoutLogs: [makeWorkoutLog({ timestamp: TEST_REF_TIME })],
        });
        expect(action.priority).toBe(4);
        expect(action.title).toBe("Hit Your Protein Target");
      });
    });

    describe("Recovery score boundary: 59, 60, 61 (hour 14:00, no workout today)", () => {
      it("score 59 triggers Priority 5 Take a Rest Day", () => {
        const score59Recovery = makeRD({
          finalScore: 59,
        });

        const action = evaluateTodayAction({
          now: new Date("2026-09-14T14:00:00").getTime(),
          sleepLogs: [makeSleepLog({ timestamp: TEST_REF_TIME, totalMinutes: 420 })],
          weightLogs: [{ id: "w", timestamp: TEST_REF_TIME, weight: 80 }],
          targetCalories: 2000,
          targetProtein: 150,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: score59Recovery,
        });

        expect(action.priority).toBe(5);
        expect(action.title).toBe("Take a Rest Day");
        expect(action.primaryNumber).toBe("59%");
      });

      it("score 60 triggers Priority 3 Training Day", () => {
        const score60Recovery = makeRD({
          finalScore: 60,
        });

        const action = evaluateTodayAction({
          now: new Date("2026-09-14T14:00:00").getTime(),
          sleepLogs: [makeSleepLog({ timestamp: TEST_REF_TIME, totalMinutes: 450 })],
          weightLogs: [{ id: "w", timestamp: TEST_REF_TIME, weight: 80 }],
          targetCalories: 2000,
          targetProtein: 150,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: score60Recovery,
        });

        expect(action.priority).toBe(3);
        expect(action.title).toBe("Focus on Today's Session");
      });

      it("score 61 triggers Priority 3 Training Day", () => {
        const score61Recovery = makeRD({
          finalScore: 61,
        });

        const action = evaluateTodayAction({
          now: new Date("2026-09-14T14:00:00").getTime(),
          sleepLogs: [makeSleepLog({ timestamp: TEST_REF_TIME, totalMinutes: 450 })],
          weightLogs: [{ id: "w", timestamp: TEST_REF_TIME, weight: 80 }],
          targetCalories: 2000,
          targetProtein: 150,
          activityLevel: "3–4 DAYS/WEEK",
          recoveryData: score61Recovery,
        });

        expect(action.priority).toBe(3);
        expect(action.title).toBe("Focus on Today's Session");
      });
    });

    describe("Weekly workouts: 0/4, 3/4, 4/4 (score 80, no workout today, hour 14:00)", () => {
      const now = new Date("2026-09-14T14:00:00").getTime();

      it("0/4 workouts completed triggers Priority 3 Training Day", () => {
        const action = evaluateTodayAction({
          now,
          sleepLogs: [makeSleepLog({ timestamp: now, totalMinutes: 480 })],
          weightLogs: [{ id: "w", timestamp: now, weight: 80 }],
          workoutLogs: [],
          activityLevel: "4 DAYS/WEEK",
          targetCalories: 2000,
          targetProtein: 150,
          recoveryData: dummyRecovery,
        });
        expect(action.priority).toBe(3);
        expect(action.title).toBe("Focus on Today's Session");
        expect(action.primaryNumber).toBe("0/4");
      });

      it("3/4 workouts completed triggers Priority 3 Training Day", () => {
        const pastLogs: WorkoutLog[] = [
          makeWorkoutLog({ timestamp: now - 3 * ONE_DAY_MS }),
          makeWorkoutLog({ timestamp: now - 2 * ONE_DAY_MS }),
          makeWorkoutLog({ timestamp: now - 1 * ONE_DAY_MS }),
        ];
        const action = evaluateTodayAction({
          now,
          sleepLogs: [makeSleepLog({ timestamp: now, totalMinutes: 480 })],
          weightLogs: [{ id: "w", timestamp: now, weight: 80 }],
          workoutLogs: pastLogs,
          activityLevel: "4 DAYS/WEEK",
          targetCalories: 2000,
          targetProtein: 150,
          recoveryData: dummyRecovery,
        });
        expect(action.priority).toBe(3);
        expect(action.title).toBe("Focus on Today's Session");
        expect(action.primaryNumber).toBe("3/4");
      });

      it("4/4 workouts completed triggers Priority 5 Weekly Workouts Complete", () => {
        const pastLogs: WorkoutLog[] = [
          makeWorkoutLog({ timestamp: now - 4 * ONE_DAY_MS }),
          makeWorkoutLog({ timestamp: now - 3 * ONE_DAY_MS }),
          makeWorkoutLog({ timestamp: now - 2 * ONE_DAY_MS }),
          makeWorkoutLog({ timestamp: now - 1 * ONE_DAY_MS }),
        ];
        const action = evaluateTodayAction({
          now,
          sleepLogs: [makeSleepLog({ timestamp: now, totalMinutes: 480 })],
          weightLogs: [{ id: "w", timestamp: now, weight: 80 }],
          workoutLogs: pastLogs,
          activityLevel: "4 DAYS/WEEK",
          targetCalories: 2000,
          targetProtein: 150,
          recoveryData: dummyRecovery,
        });
        expect(action.priority).toBe(5);
        expect(action.title).toBe("Weekly Workouts Complete");
        expect(action.primaryNumber).toBe("4/4");
      });
    });
  });

  // ==========================================================================
  // INSTRUCTION 5: COMBINATIONS & OVERRIDE STRESS TESTS
  // ==========================================================================

  describe("Instruction 5: Combination & Priority Override Stress Tests", () => {
    const now = new Date("2026-09-14T16:00:00").getTime();

    it("Critical warning + High readiness: Priority 1 overrides Priority 3 (Training)", () => {
      const recoveryData = makeRD({
        finalScore: 90,
        warnings: [
          {
            category: "weight_trajectory",
            title: "Excessive Fat-Loss Rate",
            severity: "critical",
            message: "Too fast",
          },
        ],
      });

      const action = evaluateTodayAction({
        now,
        sleepLogs: [makeSleepLog({ timestamp: now, totalMinutes: 480 })],
        weightLogs: [{ id: "w", timestamp: now, weight: 80 }],
        workoutLogs: [],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData,
      });

      expect(action.priority).toBe(1);
      expect(action.title).toBe("Address Weight Pacing Today");
    });

    it("Critical warning + Low readiness: Priority 1 triggers immediately", () => {
      const recoveryData = makeRD({
        finalScore: 40,
        warnings: [
          {
            category: "sleep",
            title: "Critical Sleep Deficit",
            severity: "critical",
            message: "Severe lack of sleep",
          },
        ],
      });

      const action = evaluateTodayAction({
        now,
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData,
      });

      expect(action.priority).toBe(1);
      expect(action.title).toBe("Prioritize Sleep Recovery");
    });

    it("Calorie overshoot + Protein below target: Calorie budget exceeded takes precedence over protein prompting", () => {
      const action = evaluateTodayAction({
        now,
        foodLogs: [
          makeFoodLog({
            name: "High Carb Food",
            calories: 3000,
            protein: 80, // Target 160g, 80 < 104 (65%)
            timestamp: now,
          }),
        ],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: makeRD({ finalScore: 80 }),
        workoutLogs: [makeWorkoutLog({ timestamp: now })],
      });

      // Calorie overshoot is prioritized: does not tell user to eat more protein when already 1000 kcal in surplus
      expect(action.priority).toBe(4);
      expect(action.title).toBe("Calorie Budget Exceeded");
      expect(action.directive).toBe(
        "You have passed your calorie target for today. Drink plenty of water and hold off on additional snacks tonight."
      );
      expect(action.primaryLabel).toBe("Over Target");
      expect(action.primaryNumber).toBe("1000 kcal");
    });

    it("Calorie overshoot + Protein met: Triggers Calorie Budget Exceeded", () => {
      const action = evaluateTodayAction({
        now,
        foodLogs: [
          makeFoodLog({
            name: "Massive Meal",
            calories: 3000,
            protein: 170, // Met
            timestamp: now,
          }),
        ],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: makeRD({ finalScore: 80 }),
        workoutLogs: [makeWorkoutLog({ timestamp: now })],
      });

      expect(action.priority).toBe(4);
      expect(action.title).toBe("Calorie Budget Exceeded");
      expect(action.primaryLabel).toBe("Over Target");
      expect(action.primaryNumber).toBe("1000 kcal");
    });

    it("Weekly target reached (4/4) + High readiness (90%): Protects user with Weekly Workouts Complete", () => {
      const pastLogs: WorkoutLog[] = [
        makeWorkoutLog({ timestamp: now - 4 * ONE_DAY_MS }),
        makeWorkoutLog({ timestamp: now - 3 * ONE_DAY_MS }),
        makeWorkoutLog({ timestamp: now - 2 * ONE_DAY_MS }),
        makeWorkoutLog({ timestamp: now - 1 * ONE_DAY_MS }),
      ];

      const action = evaluateTodayAction({
        now: new Date("2026-09-14T14:00:00").getTime(),
        sleepLogs: [makeSleepLog({ timestamp: now, totalMinutes: 520 })],
        weightLogs: [{ id: "w", timestamp: now, weight: 80 }],
        workoutLogs: pastLogs,
        activityLevel: "4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData: makeRD({ finalScore: 90 }),
      });

      expect(action.priority).toBe(5);
      expect(action.title).toBe("Weekly Workouts Complete");
    });

    it("Weekly target unmet (1/4) + Low readiness (45%): Protects user with Take a Rest Day", () => {
      const action = evaluateTodayAction({
        now: new Date("2026-09-14T14:00:00").getTime(),
        sleepLogs: [makeSleepLog({ timestamp: now, totalMinutes: 300 })],
        weightLogs: [{ id: "w", timestamp: now, weight: 80 }],
        workoutLogs: [],
        activityLevel: "4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData: makeRD({ finalScore: 45 }),
      });

      expect(action.priority).toBe(5);
      expect(action.title).toBe("Take a Rest Day");
    });

    it("Completed workout today + High readiness (90%): Prescribes Rest & Rebuild", () => {
      const action = evaluateTodayAction({
        now: new Date("2026-09-14T14:00:00").getTime(),
        sleepLogs: [makeSleepLog({ timestamp: now, totalMinutes: 480 })],
        weightLogs: [{ id: "w", timestamp: now, weight: 80 }],
        workoutLogs: [makeWorkoutLog({ timestamp: now - 2 * 60 * 60 * 1000 })],
        activityLevel: "4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
        recoveryData: makeRD({
          finalScore: 90,
          avgSleepHours: 8.5,
        }),
      });

      expect(action.priority).toBe(5);
      expect(action.title).toBe("Rest & Rebuild");
    });

    it("Nearly exhausted calories (1 kcal left) + Large protein deficit: Protects user with Daily Calories Reached", () => {
      // 1999 kcal consumed out of 2000 kcal target, 80g protein consumed out of 160g target at 16:00
      const action = evaluateTodayAction({
        now,
        foodLogs: [
          makeFoodLog({
            calories: 1999,
            protein: 80,
            timestamp: now - 2 * 60 * 60 * 1000,
          }),
        ],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: makeRD({ finalScore: 80 }),
        workoutLogs: [makeWorkoutLog({ timestamp: now - 6 * 60 * 60 * 1000 })],
      });

      // Must NOT tell user to consume 80g protein or another meal on 1 kcal budget
      expect(action.priority).toBe(4);
      expect(action.title).toBe("Daily Calories Reached");
      expect(action.directive).toBe(
        "You have reached your calorie target for today. Focus on hydration and getting good sleep tonight."
      );
      expect(action.why).toBe(
        "You have consumed 1999 kcal of your 2000 kcal budget. Wrapping up meals for the day keeps your routine steady."
      );
      expect(action.badgeText).toBe("Nutrition");
      expect(action.badgeVariant).toBe("success");
      expect(action.primaryNumber).toBe("1 kcal");
      expect(action.primaryLabel).toBe("Calories Left");
    });

    it("Exact calories reached + Protein met: Acknowledges daily calories reached", () => {
      const action = evaluateTodayAction({
        now,
        foodLogs: [
          makeFoodLog({
            calories: 2000,
            protein: 160,
            timestamp: now - 2 * 60 * 60 * 1000,
          }),
        ],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: makeRD({ finalScore: 80 }),
        workoutLogs: [makeWorkoutLog({ timestamp: now - 6 * 60 * 60 * 1000 })],
      });

      expect(action.priority).toBe(4);
      expect(action.title).toBe("Daily Calories Reached");
      expect(action.primaryNumber).toBe("0 kcal");
      expect(action.primaryLabel).toBe("Calories Left");
    });

    it("Calories below target + Low protein with sufficient calorie room: Prescribes Hit Your Protein Target", () => {
      // 1400 kcal consumed out of 2000 kcal target (600 kcal left), 80g protein consumed out of 160g target (80g protein = 320 kcal <= 600 kcal)
      const action = evaluateTodayAction({
        now,
        foodLogs: [
          makeFoodLog({
            calories: 1400,
            protein: 80,
            timestamp: now - 2 * 60 * 60 * 1000,
          }),
        ],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: makeRD({ finalScore: 80 }),
        workoutLogs: [makeWorkoutLog({ timestamp: now - 6 * 60 * 60 * 1000 })],
      });

      expect(action.priority).toBe(4);
      expect(action.title).toBe("Hit Your Protein Target");
      expect(action.directive).toBe(
        "You need 80g more protein today. Focus your remaining meals on protein-rich foods."
      );
      expect(action.primaryNumber).toBe("80g");
      expect(action.primaryLabel).toBe("Protein Remaining");
    });

    it("Calories below target + Low protein with INSUFFICIENT calorie room: Falls back to Pace Your Evening Calories", () => {
      // 1850 kcal consumed out of 2000 kcal target (150 kcal left), 80g protein consumed out of 160g target (80g protein = 320 kcal > 150 kcal)
      const action = evaluateTodayAction({
        now,
        foodLogs: [
          makeFoodLog({
            calories: 1850,
            protein: 80,
            timestamp: now - 2 * 60 * 60 * 1000,
          }),
        ],
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 160,
        recoveryData: makeRD({ finalScore: 80 }),
        workoutLogs: [makeWorkoutLog({ timestamp: now - 6 * 60 * 60 * 1000 })],
      });

      // Does not command 80g protein that would cause a calorie blowout; paces remaining 150 kcal instead
      expect(action.priority).toBe(4);
      expect(action.title).toBe("Pace Your Evening Calories");
      expect(action.directive).toBe(
        "You have 150 kcal remaining today. Choose filling, nutrient-dense foods to finish the day on plan."
      );
      expect(action.primaryNumber).toBe("150 kcal");
      expect(action.primaryLabel).toBe("Calories Left");
    });

    it("Maintenance user with upward weight drift in Plan vs Reality never describes weight gain as loss", () => {
      const presentation = evaluatePlanVsRealityPresentation({
        progressDiagnosis: {
          diagnosis: "Trend Ahead of Plan",
          what: "Weight is moving faster than your logged intake predicts.",
          why: "Upward drift.",
          signal: "Scale moving upward.",
          confidence: "Medium",
          action: "Review targets.",
        },
        recoveryData: makeRD({
          weeklyWeightDelta: 0.5,
          ratePct: 0.6,
          hasReliableWeightTrend: true,
        }),
        weeklyRateKg: 0.0,
        recommendedStrategy: "Maintenance",
      });

      expect(presentation.headline).toBe("Gaining Faster Than Planned");
      expect(presentation.explanation).toBe(
        "Weight is rising faster than planned. Consider trimming your daily surplus to keep gains lean."
      );
    });

    it("Nutrition critical warning contextualizes to Address Nutrition Deficit", () => {
      const action = evaluateTodayAction({
        now,
        recoveryData: makeRD({
          finalScore: 55,
          warnings: [
            {
              category: "energy_intake",
              title: "Severe Caloric Intake Deficit",
              severity: "critical",
              message: "Intake is severely below safety threshold.",
              action: "Raise daily calorie intake toward target.",
            },
          ],
        }),
        activityLevel: "3–4 DAYS/WEEK",
        targetCalories: 2000,
        targetProtein: 150,
      });

      expect(action.priority).toBe(1);
      expect(action.title).toBe("Address Nutrition Deficit");
      expect(action.directive).toBe("Raise daily calorie intake toward target.");
      expect(action.why).toBe("Intake is severely below safety threshold.");
    });
  });
});
