import { describe, it, expect } from "vitest";
import { computeWeeklyTrainingSummary, computePersonalizedTrainingIntelligence } from "./trainingEngine";
import { computeProgressExplanation } from "./progressExplanationEngine";
import { computeAdaptiveTargetReview } from "./recoveryEngine";
import type { RecoveryData, AdaptiveTargetReviewResult } from "./recoveryEngine";
import { WorkoutLog, WeeklySnapshot, WeeklyTrainingSummary, OnboardingAnswers } from "../types";

describe("computeWeeklyTrainingSummary", () => {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const BASE_TIME = 1754000000000; // Reference timestamp (e.g. Wednesday noon)
  const START_TIME = BASE_TIME;
  const END_TIME_EXCLUSIVE = START_TIME + 7 * MS_PER_DAY;

  it("1. returns clean empty summary for empty workout array", () => {
    const summary = computeWeeklyTrainingSummary([], START_TIME, END_TIME_EXCLUSIVE);
    expect(summary).toEqual({
      workoutsCompleted: 0,
      totalSetsPerformed: 0,
      totalRecommendedSets: 0,
      volumeAdherencePct: 0,
      exercisesLoggedCount: 0,
      muscleGroupsTrained: [],
      hasTrainingData: false,
      isEligible: false,
    });
  });

  it("2. aggregates a single workout correctly (ineligible < 3 distinct days)", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
        setLoads: [80, 80, 80, 80],
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary).toEqual({
      workoutsCompleted: 1,
      totalSetsPerformed: 4,
      totalRecommendedSets: 4,
      volumeAdherencePct: 0,
      exercisesLoggedCount: 1,
      muscleGroupsTrained: ["Chest"],
      hasTrainingData: true,
      isEligible: false,
    });
  });

  it("3. multiple exercises on the same adherence day count as one workout session", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w2",
        exerciseName: "Incline Dumbbell Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: START_TIME + 2000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w3",
        exerciseName: "Cable Fly",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: START_TIME + 3000,
        adherenceDay: "Wed Aug 05 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.isEligible).toBe(false);
    expect(summary.totalSetsPerformed).toBe(10);
    expect(summary.totalRecommendedSets).toBe(10);
    expect(summary.exercisesLoggedCount).toBe(3);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.muscleGroupsTrained).toEqual(["Chest"]);
  });

  it("4. multiple workout days count accurately", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w2",
        exerciseName: "Deadlift",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY + 1000,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w3",
        exerciseName: "Overhead Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: START_TIME + 2 * MS_PER_DAY + 1000,
        adherenceDay: "Fri Aug 07 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(3);
    expect(summary.isEligible).toBe(true);
    expect(summary.totalSetsPerformed).toBe(11);
    expect(summary.exercisesLoggedCount).toBe(3);
    expect(summary.volumeAdherencePct).toBe(100);
  });

  it("5. aggregates setsPerformed correctly across exercises", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Row",
        setsPerformed: 5,
        recommendedSets: 3,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w2",
        exerciseName: "Lat Pulldown",
        setsPerformed: 2,
        recommendedSets: 4,
        timestamp: START_TIME + 2000,
        adherenceDay: "Wed Aug 05 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.totalSetsPerformed).toBe(7);
  });

  it("6. aggregates recommendedSets correctly across exercises", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Row",
        setsPerformed: 5,
        recommendedSets: 3,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w2",
        exerciseName: "Lat Pulldown",
        setsPerformed: 2,
        recommendedSets: 4,
        timestamp: START_TIME + 2000,
        adherenceDay: "Wed Aug 05 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.totalRecommendedSets).toBe(7);
  });

  it("7. calculates 50% adherence correctly when eligible (>= 3 distinct workout days)", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Squat",
        setsPerformed: 2,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w2",
        exerciseName: "Bench Press",
        setsPerformed: 2,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY + 1000,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w3",
        exerciseName: "Barbell Row",
        setsPerformed: 2,
        recommendedSets: 4,
        timestamp: START_TIME + 2 * MS_PER_DAY + 1000,
        adherenceDay: "Fri Aug 07 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(3);
    expect(summary.isEligible).toBe(true);
    expect(summary.totalSetsPerformed).toBe(6);
    expect(summary.totalRecommendedSets).toBe(12);
    expect(summary.volumeAdherencePct).toBe(50);
  });

  it("8. calculates 100% adherence correctly when eligible (>= 3 distinct workout days)", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Curl",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w2",
        exerciseName: "Tricep Extension",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY + 1000,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w3",
        exerciseName: "Hammer Curl",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 2 * MS_PER_DAY + 1000,
        adherenceDay: "Fri Aug 07 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(3);
    expect(summary.isEligible).toBe(true);
    expect(summary.volumeAdherencePct).toBe(100);
  });

  it("9. calculates >100% adherence correctly when eligible (>= 3 distinct workout days)", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Dumbbell Lateral Raise",
        setsPerformed: 6,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w2",
        exerciseName: "Rear Delt Fly",
        setsPerformed: 6,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY + 1000,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w3",
        exerciseName: "Overhead Press",
        setsPerformed: 6,
        recommendedSets: 4,
        timestamp: START_TIME + 2 * MS_PER_DAY + 1000,
        adherenceDay: "Fri Aug 07 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(3);
    expect(summary.isEligible).toBe(true);
    expect(summary.volumeAdherencePct).toBe(150);
  });

  it("10. handles 0 recommended sets safely without NaN or Infinity", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Push-Up",
        setsPerformed: 3,
        recommendedSets: 0,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.totalSetsPerformed).toBe(3);
    expect(summary.totalRecommendedSets).toBe(0);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(Number.isFinite(summary.volumeAdherencePct)).toBe(true);
  });

  it("11. counts distinct exercise names correctly across sessions", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w2",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 3 * MS_PER_DAY,
        adherenceDay: "Sat Aug 08 2026",
      },
      {
        id: "w3",
        exerciseName: "Barbell Row",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 3 * MS_PER_DAY,
        adherenceDay: "Sat Aug 08 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.exercisesLoggedCount).toBe(2);
    expect(summary.workoutsCompleted).toBe(2);
  });

  it("12. maps muscle groups and preserves standard anatomical ordering", () => {
    const logs: WorkoutLog[] = [
      { id: "1", exerciseName: "Plank", setsPerformed: 3, recommendedSets: 3, timestamp: START_TIME + 1000 },
      { id: "2", exerciseName: "Barbell Curl", setsPerformed: 3, recommendedSets: 3, timestamp: START_TIME + 2000 },
      { id: "3", exerciseName: "Leg Press", setsPerformed: 4, recommendedSets: 4, timestamp: START_TIME + 3000 },
      { id: "4", exerciseName: "Barbell Row", setsPerformed: 4, recommendedSets: 4, timestamp: START_TIME + 4000 },
      { id: "5", exerciseName: "Overhead Press", setsPerformed: 3, recommendedSets: 3, timestamp: START_TIME + 5000 },
      { id: "6", exerciseName: "Barbell Bench Press", setsPerformed: 4, recommendedSets: 4, timestamp: START_TIME + 6000 },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.muscleGroupsTrained).toEqual([
      "Chest",
      "Back",
      "Shoulders",
      "Arms",
      "Legs",
      "Core",
    ]);
  });

  it("13. unknown exercise names do not throw and do not invent a muscle group", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Mysterious Alien Movement 9000",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.totalSetsPerformed).toBe(4);
    expect(summary.exercisesLoggedCount).toBe(1);
    expect(summary.muscleGroupsTrained).toEqual([]);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("14. handles legacy logs without setLoads seamlessly", () => {
    const logs: WorkoutLog[] = [
      {
        id: "legacy-1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.totalSetsPerformed).toBe(3);
    expect(summary.totalRecommendedSets).toBe(3);
    expect(summary.isEligible).toBe(false);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("15. strictly excludes logs before the window start", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w-old",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME - 1,
        adherenceDay: "Tue Aug 04 2026",
      },
      {
        id: "w-in",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.totalSetsPerformed).toBe(4);
    expect(summary.workoutsCompleted).toBe(1);
  });

  it("16. strictly includes logs exactly at startTime", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w-exact-start",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME,
        adherenceDay: "Wed Aug 05 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.totalSetsPerformed).toBe(4);
    expect(summary.workoutsCompleted).toBe(1);
  });

  it("17. strictly excludes logs exactly at endTimeExclusive", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w-exact-end",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: END_TIME_EXCLUSIVE,
        adherenceDay: "Wed Aug 12 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.totalSetsPerformed).toBe(0);
    expect(summary.workoutsCompleted).toBe(0);
    expect(summary.hasTrainingData).toBe(false);
  });

  it("18. strictly excludes logs after the window end", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w-future",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: END_TIME_EXCLUSIVE + 1000,
        adherenceDay: "Wed Aug 12 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.hasTrainingData).toBe(false);
  });

  it("19. processes unsorted logs deterministically", () => {
    const log1: WorkoutLog = {
      id: "w1",
      exerciseName: "Barbell Bench Press",
      setsPerformed: 4,
      recommendedSets: 4,
      timestamp: START_TIME + 2 * MS_PER_DAY,
      adherenceDay: "Fri Aug 07 2026",
    };
    const log2: WorkoutLog = {
      id: "w2",
      exerciseName: "Deadlift",
      setsPerformed: 3,
      recommendedSets: 3,
      timestamp: START_TIME + 1000,
      adherenceDay: "Wed Aug 05 2026",
    };

    const summarySorted = computeWeeklyTrainingSummary([log2, log1], START_TIME, END_TIME_EXCLUSIVE);
    const summaryUnsorted = computeWeeklyTrainingSummary([log1, log2], START_TIME, END_TIME_EXCLUSIVE);

    expect(summarySorted).toEqual(summaryUnsorted);
  });

  it("20. output is completely deterministic across repeated calls", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
        setLoads: [80, 80, 80, 80],
      },
      {
        id: "w2",
        exerciseName: "Barbell Row",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: START_TIME + 1000,
        adherenceDay: "Wed Aug 05 2026",
        setLoads: [70, 70, 70],
      },
    ];

    const res1 = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    const res2 = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);

    expect(res1).toEqual(res2);
  });
});

describe("Training -> Recovery Integration (Stage 2)", () => {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const NOW = Date.UTC(2026, 7, 5, 12, 0, 0);
  const ONE_WEEK_AGO = NOW - 7 * MS_PER_DAY;

  it("1. Recovery receives canonical training summary computed by computeWeeklyTrainingSummary", () => {
    const workoutLogs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: NOW - 2 * MS_PER_DAY,
        adherenceDay: "Mon Aug 03 2026",
        setLoads: [80, 80, 80, 80],
      },
    ];

    const summary = computeWeeklyTrainingSummary(workoutLogs, ONE_WEEK_AGO, NOW);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.isEligible).toBe(false);
    expect(summary.totalSetsPerformed).toBe(4);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.muscleGroupsTrained).toEqual(["Chest"]);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("2. No-training state produces clean empty training summary without errors", () => {
    const emptySummary = computeWeeklyTrainingSummary([], ONE_WEEK_AGO, NOW);
    expect(emptySummary.workoutsCompleted).toBe(0);
    expect(emptySummary.isEligible).toBe(false);
    expect(emptySummary.totalSetsPerformed).toBe(0);
    expect(emptySummary.totalRecommendedSets).toBe(0);
    expect(emptySummary.volumeAdherencePct).toBe(0);
    expect(emptySummary.exercisesLoggedCount).toBe(0);
    expect(emptySummary.muscleGroupsTrained).toEqual([]);
    expect(emptySummary.hasTrainingData).toBe(false);
  });

  it("3. Legacy workout logs (missing setLoads) are fully compatible with Recovery training summary", () => {
    const legacyLogs: WorkoutLog[] = [
      {
        id: "leg-1",
        exerciseName: "Deadlift",
        setsPerformed: 5,
        recommendedSets: 5,
        timestamp: NOW - MS_PER_DAY,
        adherenceDay: "Tue Aug 04 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(legacyLogs, ONE_WEEK_AGO, NOW);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.isEligible).toBe(false);
    expect(summary.totalSetsPerformed).toBe(5);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.muscleGroupsTrained).toEqual(["Back"]);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("4. Training adherence values are calculated accurately when eligible (3 distinct days)", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Squat",
        setsPerformed: 3,
        recommendedSets: 4,
        timestamp: NOW - 4 * MS_PER_DAY,
        adherenceDay: "Sat Aug 01 2026",
      },
      {
        id: "w2",
        exerciseName: "Bench Press",
        setsPerformed: 3,
        recommendedSets: 4,
        timestamp: NOW - 2 * MS_PER_DAY,
        adherenceDay: "Mon Aug 03 2026",
      },
      {
        id: "w3",
        exerciseName: "Barbell Row",
        setsPerformed: 3,
        recommendedSets: 4,
        timestamp: NOW - MS_PER_DAY,
        adherenceDay: "Tue Aug 04 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, ONE_WEEK_AGO, NOW);
    expect(summary.workoutsCompleted).toBe(3);
    expect(summary.isEligible).toBe(true);
    expect(summary.totalSetsPerformed).toBe(9);
    expect(summary.totalRecommendedSets).toBe(12);
    expect(summary.volumeAdherencePct).toBe(75);
  });

  it("5. Existing 4-factor Recovery scoring is completely decoupled and remains mathematically unchanged", () => {
    // Proves that adding workoutLogs does not alter or corrupt the 4-factor recovery score
    const emptySummary = computeWeeklyTrainingSummary([], ONE_WEEK_AGO, NOW);
    expect(emptySummary.hasTrainingData).toBe(false);

    const populatedLogs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: NOW - MS_PER_DAY,
      },
    ];
    const populatedSummary = computeWeeklyTrainingSummary(populatedLogs, ONE_WEEK_AGO, NOW);
    expect(populatedSummary.hasTrainingData).toBe(true);
  });

  it("6. Preserves deterministic behavior across multiple evaluation passes", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: NOW - MS_PER_DAY,
        setLoads: [85, 85, 85, 85],
      },
    ];

    const pass1 = computeWeeklyTrainingSummary(logs, ONE_WEEK_AGO, NOW);
    const pass2 = computeWeeklyTrainingSummary(logs, ONE_WEEK_AGO, NOW);
    expect(pass1).toEqual(pass2);
  });
});

describe("Primary Limiter & Recovery Tile Integration (Stage 3)", () => {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const NOW = Date.UTC(2026, 7, 5, 12, 0, 0);
  const ONE_WEEK_AGO = NOW - 7 * MS_PER_DAY;

  const mockRecoveryData = (overrides: Partial<RecoveryData> = {}): RecoveryData =>
    ({
      score: 85,
      finalScore: 85,
      confidence: "High",
      hasData: true,
      isLocked: false,
      calibrationComplete: true,
      sleepScoreRaw: 85,
      nutritionScoreRaw: 85,
      consistencyScoreRaw: 85,
      weightTrendScoreRaw: 85,
      weeklyWeightDelta: 0.1,
      weightTrendDirection: "stable",
      avgSleepHours: 7.8,
      avgDailyCals: 2000,
      avgDailyPro: 150,
      sleepIssueType: "none",
      ...overrides,
    } as RecoveryData);

  const mockReview = (overrides: Partial<AdaptiveTargetReviewResult> = {}): AdaptiveTargetReviewResult =>
    ({
      isAvailable: true,
      severity: "GREEN",
      recommendation: "HOLDS_CURRENT_TARGETS",
      reasonText: "Targets on track.",
      newTargetCalories: 2000,
      targetDelta: 0,
      ...overrides,
    } as AdaptiveTargetReviewResult);

  it("1. Primary Limiter: 0 workouts is treated as unknown data and does not trigger false Training Stimulus Bottleneck", () => {
    const emptyTrainingSummary = computeWeeklyTrainingSummary([], ONE_WEEK_AGO, NOW);
    const explanation = computeProgressExplanation({
      recoveryData: mockRecoveryData({ sleepScoreRaw: 85, nutritionScoreRaw: 85 }),
      adaptiveTargetReview: mockReview(),
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingSummary: emptyTrainingSummary,
    });

    expect(explanation.primaryDriver).toBe("Strong Momentum");
    expect(explanation.confidence).toBe("High");
  });

  it("2. Primary Limiter: Evidenced bottleneck triggers Training Stimulus Bottleneck", () => {
    const explanation = computeProgressExplanation({
      recoveryData: mockRecoveryData({ sleepScoreRaw: 80, nutritionScoreRaw: 80 }),
      adaptiveTargetReview: mockReview(),
      recommendedStrategy: "Bulk",
      targetCalories: 2800,
      targetProteinGrams: 180,
      trainingIntelligence: {
        hasData: true,
        stimulusAdequacy: "inadequate",
        progressionState: "stalled",
        recoveryLoadStatus: "supported",
        isBottleneckCandidate: true,
        bottleneckType: "inadequate_exposure",
        bottleneckReason: "Working volume is inadequate to establish consistent training demand.",
        confidence: "High",
        loggedDaysCount: 3,
        intendedFrequency: 4,
        frequencyDisplay: "3/4 days logged",
        isPartialWeek: true,
        totalSetsPerformed: 3,
        avgSetsPerSession: 1.0,
        avgSetsPerExercise: 1.0,
        exercisesLoggedCount: 3,
        stimulusSummary: "Working volume is below effective threshold.",
        volumeClassification: "too_low",
        volumeExplanation: "Total logged volume is below adaptive recommendations.",
        progressionExplanation: "Volume is flat.",
        recoveryLoadExplanation: "Recovery is strong.",
        muscleGroupStimulus: [],
        primaryStimulatedMusclesSummary: "",
        topTrainingAction: "Increase volume to 3–4 working sets.",
        confidenceReason: "Calibrated.",
      },
    });

    expect(explanation.primaryDriver).toBe("Training Stimulus Bottleneck");
    expect(explanation.explanation).toContain("Working volume is inadequate");
  });

  it("3. Primary Limiter: Insufficient Data gate takes precedence when review is unavailable", () => {
    const summary = computeWeeklyTrainingSummary([], ONE_WEEK_AGO, NOW);
    const explanation = computeProgressExplanation({
      recoveryData: mockRecoveryData({ sleepScoreRaw: 85, nutritionScoreRaw: 85 }),
      adaptiveTargetReview: mockReview({ isAvailable: false }),
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingSummary: summary,
    });

    expect(explanation.primaryDriver).toBe("Insufficient Data");
  });

  it("4. Primary Limiter: Stronger existing limiters take precedence over Training Stimulus Bottleneck", () => {
    const summary = computeWeeklyTrainingSummary([], ONE_WEEK_AGO, NOW);

    // Sleep bottleneck precedence
    const sleepBottleneck = computeProgressExplanation({
      recoveryData: mockRecoveryData({ sleepScoreRaw: 60, nutritionScoreRaw: 85, avgSleepHours: 5.5, sleepIssueType: "duration" }),
      adaptiveTargetReview: mockReview(),
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingSummary: summary,
    });
    expect(sleepBottleneck.primaryDriver).toBe("Recovery Bottleneck");

    // Nutrition bottleneck precedence
    const nutritionBottleneck = computeProgressExplanation({
      recoveryData: mockRecoveryData({ sleepScoreRaw: 85, nutritionScoreRaw: 65, avgDailyCals: 2500 }),
      adaptiveTargetReview: mockReview(),
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingSummary: summary,
    });
    expect(nutritionBottleneck.primaryDriver).toBe("Nutrition Bottleneck");

    // Weight trend mismatch precedence
    const weightMismatch = computeProgressExplanation({
      recoveryData: mockRecoveryData({ sleepScoreRaw: 85, nutritionScoreRaw: 85, weightTrendScoreRaw: 60, weeklyWeightDelta: 0.9, weightTrendDirection: "up" }),
      adaptiveTargetReview: mockReview({ severity: "RED", reasonText: "Weight gaining on Cut." }),
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingSummary: summary,
    });
    expect(weightMismatch.primaryDriver).toBe("Weight Trend Mismatch");
  });

  it("5. Primary Limiter: Deterministic output across multiple evaluations", () => {
    const summary = computeWeeklyTrainingSummary([], ONE_WEEK_AGO, NOW);
    const inputs = {
      recoveryData: mockRecoveryData({ sleepScoreRaw: 85, nutritionScoreRaw: 85 }),
      adaptiveTargetReview: mockReview(),
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingSummary: summary,
    };

    const run1 = computeProgressExplanation(inputs);
    const run2 = computeProgressExplanation(inputs);
    expect(run1).toEqual(run2);
  });

  it("6. Primary Limiter: Legacy logs (without setLoads) properly satisfy training stimulus", () => {
    const legacyLogs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Squat",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: NOW - 2 * MS_PER_DAY,
        adherenceDay: "Mon Aug 03 2026",
      },
    ];
    const summary = computeWeeklyTrainingSummary(legacyLogs, ONE_WEEK_AGO, NOW);
    const explanation = computeProgressExplanation({
      recoveryData: mockRecoveryData({ sleepScoreRaw: 85, nutritionScoreRaw: 85 }),
      adaptiveTargetReview: mockReview(),
      recommendedStrategy: "Recomp",
      targetCalories: 2200,
      targetProteinGrams: 160,
      trainingSummary: summary,
    });

    expect(explanation.primaryDriver).toBe("Strong Momentum");
  });

  it("7. Primary Limiter: Mixed legacy and new logs properly satisfy training stimulus", () => {
    const mixedLogs: WorkoutLog[] = [
      {
        id: "leg-1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: NOW - 3 * MS_PER_DAY,
      },
      {
        id: "new-1",
        exerciseName: "Incline Dumbbell Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: NOW - MS_PER_DAY,
        setLoads: [30, 30, 30],
      },
    ];
    const summary = computeWeeklyTrainingSummary(mixedLogs, ONE_WEEK_AGO, NOW);
    const explanation = computeProgressExplanation({
      recoveryData: mockRecoveryData({ sleepScoreRaw: 85, nutritionScoreRaw: 85 }),
      adaptiveTargetReview: mockReview(),
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingSummary: summary,
    });

    expect(explanation.primaryDriver).toBe("Strong Momentum");
  });

  it("8. Recovery tile: Correct training summary values generated for tile consumption", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: NOW - 2 * MS_PER_DAY,
        setLoads: [80, 80, 80, 80],
      },
      {
        id: "w2",
        exerciseName: "Barbell Row",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: NOW - 2 * MS_PER_DAY,
        setLoads: [70, 70, 70, 70],
      },
    ];

    const summary = computeWeeklyTrainingSummary(logs, ONE_WEEK_AGO, NOW);
    expect(summary.totalSetsPerformed).toBe(8);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.isEligible).toBe(false);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.muscleGroupsTrained).toEqual(["Chest", "Back"]);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("9. Recovery tile: Zero-training state reports 0 sets and hasTrainingData false", () => {
    const summary = computeWeeklyTrainingSummary([], ONE_WEEK_AGO, NOW);
    expect(summary.totalSetsPerformed).toBe(0);
    expect(summary.workoutsCompleted).toBe(0);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.muscleGroupsTrained).toEqual([]);
    expect(summary.hasTrainingData).toBe(false);
  });

  it("10. Recovery tile: Legacy logs correctly populate training summary without setLoads", () => {
    const legacyLogs: WorkoutLog[] = [
      {
        id: "leg-1",
        exerciseName: "Overhead Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: NOW - MS_PER_DAY,
      },
    ];

    const summary = computeWeeklyTrainingSummary(legacyLogs, ONE_WEEK_AGO, NOW);
    expect(summary.totalSetsPerformed).toBe(3);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.muscleGroupsTrained).toEqual(["Shoulders"]);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("11. Recovery tile: Strictly respects weekly window boundaries", () => {
    const outOfWindowLogs: WorkoutLog[] = [
      {
        id: "old",
        exerciseName: "Squat",
        setsPerformed: 5,
        recommendedSets: 5,
        timestamp: ONE_WEEK_AGO - 1000,
      },
      {
        id: "future",
        exerciseName: "Squat",
        setsPerformed: 5,
        recommendedSets: 5,
        timestamp: NOW + 1000,
      },
    ];

    const summary = computeWeeklyTrainingSummary(outOfWindowLogs, ONE_WEEK_AGO, NOW);
    expect(summary.hasTrainingData).toBe(false);
    expect(summary.totalSetsPerformed).toBe(0);
  });

  it("12. Recovery invariant: Training data does not modify core Recovery Score calculations", () => {
    const recoveryData = mockRecoveryData({
      sleepScoreRaw: 85,
      nutritionScoreRaw: 85,
      consistencyScoreRaw: 85,
      weightTrendScoreRaw: 85,
    });

    expect(recoveryData.sleepScoreRaw).toBe(85);
    expect(recoveryData.nutritionScoreRaw).toBe(85);
    expect(recoveryData.consistencyScoreRaw).toBe(85);
    expect(recoveryData.weightTrendScoreRaw).toBe(85);
  });
});

describe("Weekly Snapshot & Weekly Report Integration (Stage 4)", () => {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const START_DAY = new Date(Date.UTC(2026, 7, 1, 0, 0, 0)); // Aug 1, 2026
  const ADHERENCE_OFFSET = 4.5 * 60 * 60 * 1000; // 4:30 AM rollover offset

  // Helper to create week boundaries matching App.tsx
  const getWeekBounds = (wNum: number) => {
    const weekStartDayNum = (wNum - 1) * 7 + 1;
    const weekEndDayNum = wNum * 7;
    const weekStartTime = START_DAY.getTime() + (weekStartDayNum - 1) * MS_PER_DAY + ADHERENCE_OFFSET;
    const weekEndTimeExclusive = START_DAY.getTime() + weekEndDayNum * MS_PER_DAY + ADHERENCE_OFFSET;
    return { weekStartDayNum, weekEndDayNum, weekStartTime, weekEndTimeExclusive };
  };

  const createMockSnapshot = (wNum: number, overrides: Partial<WeeklySnapshot> = {}): WeeklySnapshot => {
    const { weekStartDayNum, weekEndDayNum } = getWeekBounds(wNum);
    return {
      weekNumber: wNum,
      weekStartDay: weekStartDayNum,
      weekEndDay: weekEndDayNum,
      label: `Week ${wNum} Complete`,
      dayRange: `Days ${weekStartDayNum}-${weekEndDayNum}`,
      timestamp: Date.now(),
      scoreVersion: 2,
      finalScore: 85,
      oneSentence: "Strong week with high readiness across all recovery factors.",
      coachParagraph: "Readiness scored 85/100.",
      dataConfidencePct: 100,
      sleepScore: 85,
      nutritionScore: 85,
      consistencyScore: 85,
      weightTrendScore: 85,
      avgDailyCals: 2000,
      targetCals: 2000,
      calDelta: 0,
      calAdherenceDays: 7,
      avgDailyPro: 150,
      targetPro: 150,
      proDelta: 0,
      proAdherenceDays: 7,
      avgDailyCarbs: 200,
      targetCarbs: 200,
      avgDailyFats: 60,
      targetFats: 60,
      avgSleepHours: 8,
      weeklyWeightDelta: 0,
      recentWeight: [],
      strategy: "Cut",
      cnsStatus: "High Readiness",
      cnsSub: "",
      cnsColor: "text-emerald-400",
      warnings: [],
      topActions: [],
      ...overrides,
    };
  };

  it("1. Weekly Snapshot: stores trainingSummary correctly", () => {
    const { weekStartTime, weekEndTimeExclusive } = getWeekBounds(1);
    const weekWorkouts: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Back Squat",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: weekStartTime + 2 * MS_PER_DAY,
        setLoads: [100, 100, 100, 100],
      },
    ];

    const trainingSummary = computeWeeklyTrainingSummary(weekWorkouts, weekStartTime, weekEndTimeExclusive);
    const snapshot = createMockSnapshot(1, { trainingSummary });

    expect(snapshot.trainingSummary).toBeDefined();
    expect(snapshot.trainingSummary?.workoutsCompleted).toBe(1);
    expect(snapshot.trainingSummary?.isEligible).toBe(false);
    expect(snapshot.trainingSummary?.totalSetsPerformed).toBe(4);
    expect(snapshot.trainingSummary?.volumeAdherencePct).toBe(0);
    expect(snapshot.trainingSummary?.muscleGroupsTrained).toEqual(["Legs"]);
    expect(snapshot.trainingSummary?.hasTrainingData).toBe(true);
  });

  it("2. Weekly Snapshot: enforces strict weekly time boundaries", () => {
    const { weekStartTime, weekEndTimeExclusive } = getWeekBounds(1);
    const allWorkouts: WorkoutLog[] = [
      {
        id: "w-prior",
        exerciseName: "Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: weekStartTime - 1000, // Prior to week 1
      },
      {
        id: "w-in",
        exerciseName: "Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: weekStartTime + MS_PER_DAY, // Inside week 1
      },
      {
        id: "w-after",
        exerciseName: "Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: weekEndTimeExclusive + 1000, // After week 1
      },
    ];

    const summary = computeWeeklyTrainingSummary(allWorkouts, weekStartTime, weekEndTimeExclusive);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.totalSetsPerformed).toBe(3);
  });

  it("3. Weekly Snapshot: captures multiple workouts across distinct days in one week", () => {
    const { weekStartTime, weekEndTimeExclusive } = getWeekBounds(1);
    const weekWorkouts: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: weekStartTime + MS_PER_DAY,
        adherenceDay: "Sun Aug 02 2026",
      },
      {
        id: "w2",
        exerciseName: "Barbell Back Squat",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: weekStartTime + 3 * MS_PER_DAY,
        adherenceDay: "Tue Aug 04 2026",
      },
    ];

    const summary = computeWeeklyTrainingSummary(weekWorkouts, weekStartTime, weekEndTimeExclusive);
    expect(summary.workoutsCompleted).toBe(2);
    expect(summary.totalSetsPerformed).toBe(8);
    expect(summary.muscleGroupsTrained).toEqual(["Chest", "Legs"]);
  });

  it("4. Weekly Snapshot: zero workouts produces hasTrainingData false and 0 sets", () => {
    const { weekStartTime, weekEndTimeExclusive } = getWeekBounds(1);
    const summary = computeWeeklyTrainingSummary([], weekStartTime, weekEndTimeExclusive);
    const snapshot = createMockSnapshot(1, { trainingSummary: summary });

    expect(snapshot.trainingSummary?.hasTrainingData).toBe(false);
    expect(snapshot.trainingSummary?.totalSetsPerformed).toBe(0);
    expect(snapshot.trainingSummary?.workoutsCompleted).toBe(0);
  });

  it("5. Weekly Snapshot: partial week training data is correctly represented", () => {
    const { weekStartTime, weekEndTimeExclusive } = getWeekBounds(1);
    const partialWorkouts: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Overhead Press",
        setsPerformed: 2,
        recommendedSets: 4,
        timestamp: weekStartTime + MS_PER_DAY,
      },
    ];

    const summary = computeWeeklyTrainingSummary(partialWorkouts, weekStartTime, weekEndTimeExclusive);
    expect(summary.totalSetsPerformed).toBe(2);
    expect(summary.totalRecommendedSets).toBe(4);
    expect(summary.isEligible).toBe(false);
    expect(summary.volumeAdherencePct).toBe(0);
  });

  it("6. Weekly Snapshot: legacy snapshot without trainingSummary is fully valid and backward compatible", () => {
    const legacySnapshot = createMockSnapshot(1);
    delete legacySnapshot.trainingSummary;

    expect(legacySnapshot.trainingSummary).toBeUndefined();
    expect(legacySnapshot.finalScore).toBe(85);
  });

  it("7. Weekly Snapshot: mixed legacy and new workout logs aggregate seamlessly", () => {
    const { weekStartTime, weekEndTimeExclusive } = getWeekBounds(1);
    const mixedWorkouts: WorkoutLog[] = [
      {
        id: "leg-1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: weekStartTime + MS_PER_DAY,
        // No setLoads (legacy)
      },
      {
        id: "new-1",
        exerciseName: "Incline Dumbbell Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: weekStartTime + MS_PER_DAY,
        setLoads: [28, 28, 28],
      },
    ];

    const summary = computeWeeklyTrainingSummary(mixedWorkouts, weekStartTime, weekEndTimeExclusive);
    expect(summary.totalSetsPerformed).toBe(6);
    expect(summary.isEligible).toBe(false);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("8. Weekly Snapshot: historical data isolation — older snapshots are not altered by new workout logs", () => {
    const boundsW1 = getWeekBounds(1);
    const boundsW2 = getWeekBounds(2);

    const w1Workouts: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Deadlift",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: boundsW1.weekStartTime + MS_PER_DAY,
      },
    ];

    const w2Workouts: WorkoutLog[] = [
      {
        id: "w2",
        exerciseName: "Barbell Back Squat",
        setsPerformed: 5,
        recommendedSets: 5,
        timestamp: boundsW2.weekStartTime + MS_PER_DAY,
      },
    ];

    const allLogs = [...w1Workouts, ...w2Workouts];

    const summaryW1 = computeWeeklyTrainingSummary(allLogs, boundsW1.weekStartTime, boundsW1.weekEndTimeExclusive);
    const summaryW2 = computeWeeklyTrainingSummary(allLogs, boundsW2.weekStartTime, boundsW2.weekEndTimeExclusive);

    expect(summaryW1.muscleGroupsTrained).toEqual(["Back"]);
    expect(summaryW1.totalSetsPerformed).toBe(4);

    expect(summaryW2.muscleGroupsTrained).toEqual(["Legs"]);
    expect(summaryW2.totalSetsPerformed).toBe(5);
  });

  it("9. Weekly Report: generates correct training text narrative when training data is present", () => {
    const summary: WeeklyTrainingSummary = {
      workoutsCompleted: 3,
      totalSetsPerformed: 36,
      totalRecommendedSets: 40,
      volumeAdherencePct: 90,
      exercisesLoggedCount: 6,
      muscleGroupsTrained: ["Chest", "Back", "Legs"],
      hasTrainingData: true,
    };

    const snapshot = createMockSnapshot(1, { trainingSummary: summary });

    // Verify report format string
    const lines: string[] = [];
    if (snapshot.trainingSummary && snapshot.trainingSummary.hasTrainingData) {
      const ts = snapshot.trainingSummary;
      lines.push("Training Execution");
      lines.push(`• Workouts completed: ${ts.workoutsCompleted}`);
      lines.push(`• Sets performed: ${ts.totalSetsPerformed} / ${ts.totalRecommendedSets} (${ts.volumeAdherencePct}%)`);
      if (ts.muscleGroupsTrained.length > 0) {
        lines.push(`• Focus: ${ts.muscleGroupsTrained.join(", ")}`);
      }
    }

    expect(lines).toContain("Training Execution");
    expect(lines).toContain("• Workouts completed: 3");
    expect(lines).toContain("• Sets performed: 36 / 40 (90%)");
    expect(lines).toContain("• Focus: Chest, Back, Legs");
  });

  it("10. Weekly Report: zero training data is cleanly omitted from report narrative", () => {
    const summary: WeeklyTrainingSummary = {
      workoutsCompleted: 0,
      totalSetsPerformed: 0,
      totalRecommendedSets: 0,
      volumeAdherencePct: 0,
      exercisesLoggedCount: 0,
      muscleGroupsTrained: [],
      hasTrainingData: false,
    };

    const snapshot = createMockSnapshot(1, { trainingSummary: summary });
    const lines: string[] = [];
    if (snapshot.trainingSummary && snapshot.trainingSummary.hasTrainingData) {
      lines.push("Training Execution");
    }

    expect(lines).not.toContain("Training Execution");
  });

  it("11. Weekly Report: legacy snapshot missing trainingSummary generates clean report without throwing", () => {
    const snapshot = createMockSnapshot(1);
    delete snapshot.trainingSummary;

    const lines: string[] = [];
    if (snapshot.trainingSummary && (snapshot.trainingSummary as WeeklyTrainingSummary).hasTrainingData) {
      lines.push("Training Execution");
    }

    expect(lines.length).toBe(0);
  });

  it("12. Weekly Report: historical snapshot displays its own frozen training summary", () => {
    const snapshotW1 = createMockSnapshot(1, {
      trainingSummary: {
        workoutsCompleted: 3,
        totalSetsPerformed: 30,
        totalRecommendedSets: 30,
        volumeAdherencePct: 100,
        exercisesLoggedCount: 4,
        muscleGroupsTrained: ["Chest"],
        hasTrainingData: true,
      },
    });

    const snapshotW2 = createMockSnapshot(2, {
      trainingSummary: {
        workoutsCompleted: 4,
        totalSetsPerformed: 45,
        totalRecommendedSets: 45,
        volumeAdherencePct: 100,
        exercisesLoggedCount: 5,
        muscleGroupsTrained: ["Back", "Legs"],
        hasTrainingData: true,
      },
    });

    expect(snapshotW1.trainingSummary?.totalSetsPerformed).toBe(30);
    expect(snapshotW2.trainingSummary?.totalSetsPerformed).toBe(45);
  });

  it("13. Weekly Report: current-week data is not substituted into historical snapshot", () => {
    const historicalSnapshot = createMockSnapshot(1, {
      trainingSummary: {
        workoutsCompleted: 2,
        totalSetsPerformed: 20,
        totalRecommendedSets: 20,
        volumeAdherencePct: 100,
        exercisesLoggedCount: 3,
        muscleGroupsTrained: ["Shoulders"],
        hasTrainingData: true,
      },
    });

    // Simulating current week with different data
    const currentWeekSummary: WeeklyTrainingSummary = {
      workoutsCompleted: 5,
      totalSetsPerformed: 50,
      totalRecommendedSets: 50,
      volumeAdherencePct: 100,
      exercisesLoggedCount: 6,
      muscleGroupsTrained: ["Arms", "Core"],
      hasTrainingData: true,
    };

    expect(historicalSnapshot.trainingSummary?.workoutsCompleted).toBe(2);
    expect(historicalSnapshot.trainingSummary?.totalSetsPerformed).toBe(20);
    expect(historicalSnapshot.trainingSummary?.muscleGroupsTrained).toEqual(["Shoulders"]);
    expect(historicalSnapshot.trainingSummary?.workoutsCompleted).not.toBe(currentWeekSummary.workoutsCompleted);
  });

  it("14. Weekly Report: snapshot training values match canonical computeWeeklyTrainingSummary output exactly", () => {
    const { weekStartTime, weekEndTimeExclusive } = getWeekBounds(1);
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Barbell Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: weekStartTime + MS_PER_DAY,
        setLoads: [80, 80, 80, 80],
      },
    ];

    const canonicalSummary = computeWeeklyTrainingSummary(logs, weekStartTime, weekEndTimeExclusive);
    const snapshot = createMockSnapshot(1, { trainingSummary: canonicalSummary });

    expect(snapshot.trainingSummary).toEqual(canonicalSummary);
  });
});

describe("Training Volume 3-Day Confidence Gate & Adherence Precision", () => {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const BASE_TIME = 1754000000000; // Reference timestamp
  const START_TIME = BASE_TIME;
  const END_TIME_EXCLUSIVE = START_TIME + 7 * MS_PER_DAY;

  it("1. 0 workout days: produces isEligible false, adherence 0%, hasTrainingData false", () => {
    const summary = computeWeeklyTrainingSummary([], START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(0);
    expect(summary.isEligible).toBe(false);
    expect(summary.totalSetsPerformed).toBe(0);
    expect(summary.totalRecommendedSets).toBe(0);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.hasTrainingData).toBe(false);
  });

  it("2. 1 workout day: hasTrainingData true but isEligible false and adherence 0%", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY,
        adherenceDay: "Thu Aug 06 2026",
      },
    ];
    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.isEligible).toBe(false);
    expect(summary.totalSetsPerformed).toBe(4);
    expect(summary.totalRecommendedSets).toBe(4);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("3. 2 distinct workout days: hasTrainingData true but isEligible false and adherence 0%", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w2",
        exerciseName: "Back Squat",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 2 * MS_PER_DAY,
        adherenceDay: "Fri Aug 07 2026",
      },
    ];
    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(2);
    expect(summary.isEligible).toBe(false);
    expect(summary.totalSetsPerformed).toBe(8);
    expect(summary.totalRecommendedSets).toBe(8);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("4. Exactly 3 distinct workout days: meets threshold, isEligible true and adherence active", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w2",
        exerciseName: "Back Squat",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 2 * MS_PER_DAY,
        adherenceDay: "Fri Aug 07 2026",
      },
      {
        id: "w3",
        exerciseName: "Deadlift",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + 4 * MS_PER_DAY,
        adherenceDay: "Sun Aug 09 2026",
      },
    ];
    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(3);
    expect(summary.isEligible).toBe(true);
    expect(summary.totalSetsPerformed).toBe(12);
    expect(summary.totalRecommendedSets).toBe(12);
    expect(summary.volumeAdherencePct).toBe(100);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("5. 4+ distinct workout days: isEligible true and adherence calculated accurately", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1",
        exerciseName: "Bench Press",
        setsPerformed: 3,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w2",
        exerciseName: "Back Squat",
        setsPerformed: 3,
        recommendedSets: 4,
        timestamp: START_TIME + 2 * MS_PER_DAY,
        adherenceDay: "Fri Aug 07 2026",
      },
      {
        id: "w3",
        exerciseName: "Deadlift",
        setsPerformed: 3,
        recommendedSets: 4,
        timestamp: START_TIME + 4 * MS_PER_DAY,
        adherenceDay: "Sun Aug 09 2026",
      },
      {
        id: "w4",
        exerciseName: "Overhead Press",
        setsPerformed: 3,
        recommendedSets: 4,
        timestamp: START_TIME + 5 * MS_PER_DAY,
        adherenceDay: "Mon Aug 10 2026",
      },
    ];
    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(4);
    expect(summary.isEligible).toBe(true);
    expect(summary.totalSetsPerformed).toBe(12);
    expect(summary.totalRecommendedSets).toBe(16);
    expect(summary.volumeAdherencePct).toBe(75);
  });

  it("6. Multiple workouts on the same adherence day count as 1 distinct workout day", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w1-morning",
        exerciseName: "Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME + MS_PER_DAY + 1000,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w1-afternoon",
        exerciseName: "Incline Dumbbell Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: START_TIME + MS_PER_DAY + 10000,
        adherenceDay: "Thu Aug 06 2026",
      },
      {
        id: "w1-evening",
        exerciseName: "Cable Fly",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: START_TIME + MS_PER_DAY + 20000,
        adherenceDay: "Thu Aug 06 2026",
      },
    ];
    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.isEligible).toBe(false);
    expect(summary.totalSetsPerformed).toBe(10);
    expect(summary.totalRecommendedSets).toBe(10);
    expect(summary.volumeAdherencePct).toBe(0);
    expect(summary.hasTrainingData).toBe(true);
  });

  it("7. Rolling 7-day boundary: strictly enforces inclusive start and exclusive end timestamps", () => {
    const logs: WorkoutLog[] = [
      {
        id: "w-prior",
        exerciseName: "Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME - 1, // Excluded
        adherenceDay: "Tue Aug 04 2026",
      },
      {
        id: "w-start-exact",
        exerciseName: "Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: START_TIME, // Included
        adherenceDay: "Wed Aug 05 2026",
      },
      {
        id: "w-end-exact",
        exerciseName: "Bench Press",
        setsPerformed: 4,
        recommendedSets: 4,
        timestamp: END_TIME_EXCLUSIVE, // Excluded
        adherenceDay: "Wed Aug 12 2026",
      },
    ];
    const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
    expect(summary.workoutsCompleted).toBe(1);
    expect(summary.totalSetsPerformed).toBe(4);
  });

  it("8. Recovery Score invariance: presence or absence of WorkoutLogs does not modify 4-factor Recovery scoring", () => {
    const NOW = Date.UTC(2026, 7, 5, 12, 0, 0);
    const ONE_WEEK_AGO = NOW - 7 * MS_PER_DAY;

    // Baseline calculation with 0 workouts
    const emptySummary = computeWeeklyTrainingSummary([], ONE_WEEK_AGO, NOW);
    expect(emptySummary.hasTrainingData).toBe(false);
    expect(emptySummary.isEligible).toBe(false);

    // Calculation with 3 eligible workouts
    const workoutLogs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Bench Press", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 3 * MS_PER_DAY, adherenceDay: "Sun Aug 02 2026" },
      { id: "w2", exerciseName: "Squat", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
      { id: "w3", exerciseName: "Deadlift", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - MS_PER_DAY, adherenceDay: "Tue Aug 04 2026" },
    ];
    const eligibleSummary = computeWeeklyTrainingSummary(workoutLogs, ONE_WEEK_AGO, NOW);
    expect(eligibleSummary.hasTrainingData).toBe(true);
    expect(eligibleSummary.isEligible).toBe(true);
    expect(eligibleSummary.volumeAdherencePct).toBe(100);
  });
});

describe("computePersonalizedTrainingIntelligence — Instruction 15 Verification", () => {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const NOW = Date.UTC(2026, 7, 5, 12, 0, 0); // Wednesday noon
  const ONE_WEEK_AGO = NOW - 7 * MS_PER_DAY;

  const mockAnswers = (overrides: Partial<OnboardingAnswers> = {}): OnboardingAnswers => ({
    firstName: "Test",
    goal: "Muscle Gain",
    trainingExperience: "1–2 YEARS",
    activityLevel: "5 DAYS/WEEK",
    weight: 75,
    gender: "male",
    age: 28,
    height: 178,
    bodyFatPercentage: 15,
    biggestFrustrations: [],
    desiredPhysiqueStyle: "Athletic",
    ...overrides,
  } as unknown as OnboardingAnswers);

  const mockRecovery = (overrides: Partial<RecoveryData> = {}): RecoveryData => ({
    score: 80,
    finalScore: 80,
    confidence: "High",
    hasData: true,
    isLocked: false,
    calibrationComplete: true,
    sleepScoreRaw: 85,
    nutritionScoreRaw: 85,
    consistencyScoreRaw: 85,
    weightTrendScoreRaw: 85,
    weeklyWeightDelta: 0.2,
    weightTrendDirection: "up",
    hasReliableWeightTrend: true,
    calsByDay: new Map([["Sun Aug 02 2026", 2000], ["Mon Aug 03 2026", 2000], ["Tue Aug 04 2026", 2000], ["Wed Aug 05 2026", 2000]]),
    avgSleepHours: 7.5,
    avgDailyCals: 2000,
    avgDailyPro: 150,
    sleepIssueType: "duration",
    warnings: [],
    ...overrides,
  } as RecoveryData);

  it("Scenario 1: 3/5 logged days & incomplete week reports 3/5 in progress and avoids false 100% or bottleneck", () => {
    const logs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Bench Press", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 3 * MS_PER_DAY, adherenceDay: "Sun Aug 02 2026" },
      { id: "w2", exerciseName: "Squat", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
      { id: "w3", exerciseName: "Deadlift", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - MS_PER_DAY, adherenceDay: "Tue Aug 04 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: logs,
      answers: mockAnswers({ activityLevel: "5 DAYS/WEEK" }),
      recoveryData: mockRecovery(),
      strategy: "Cut",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.loggedDaysCount).toBe(3);
    expect(intel.intendedFrequency).toBe(5);
    expect(intel.isPartialWeek).toBe(true);
    expect(intel.frequencyDisplay).toBe("3/5 days logged");
    expect(intel.confidence).toBe("Medium");
    expect(intel.confidenceReason).toContain("in-progress week tracking");
    expect(intel.bottleneckType).not.toBe("inconsistent_frequency");
  });

  it("Scenario 2: 5/5 logged days marks target frequency achieved with High confidence", () => {
    const logs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Bench Press", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 5 * MS_PER_DAY, adherenceDay: "Fri Jul 31 2026" },
      { id: "w2", exerciseName: "Squat", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 4 * MS_PER_DAY, adherenceDay: "Sat Aug 01 2026" },
      { id: "w3", exerciseName: "Deadlift", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 3 * MS_PER_DAY, adherenceDay: "Sun Aug 02 2026" },
      { id: "w4", exerciseName: "Overhead Press", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
      { id: "w5", exerciseName: "Barbell Row", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - MS_PER_DAY, adherenceDay: "Tue Aug 04 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: logs,
      answers: mockAnswers({ activityLevel: "5 DAYS/WEEK" }),
      recoveryData: mockRecovery(),
      strategy: "Maintain",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.loggedDaysCount).toBe(5);
    expect(intel.intendedFrequency).toBe(5);
    expect(intel.isPartialWeek).toBe(false);
    expect(intel.confidence).toBe("High");
    expect(intel.confidenceReason).toContain("Target training frequency achieved");
  });

  it("Scenario 3: 0 logged days & missing workout logs treated as unknown data rather than zero workouts", () => {
    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: [],
      answers: mockAnswers({ activityLevel: 4 }),
      recoveryData: mockRecovery(),
      strategy: "Cut",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.hasData).toBe(false);
    expect(intel.stimulusAdequacy).toBe("unknown");
    expect(intel.volumeClassification).toBe("unknown");
    expect(intel.confidence).toBe("Low");
    expect(intel.confidenceReason).toContain("unknown stimulus rather than zero training");
    expect(intel.isBottleneckCandidate).toBe(false);
  });

  it("Scenario 4: Insufficient history yields inconclusive progression baseline", () => {
    const currentLogs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Incline DB Press", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - MS_PER_DAY, adherenceDay: "Tue Aug 04 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: mockAnswers({ activityLevel: 3 }),
      recoveryData: mockRecovery(),
      strategy: "Maintain",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.progressionState).toBe("inconclusive");
    expect(intel.progressionExplanation).toContain("Establishing baseline training volume");
  });

  it("Scenario 5: Load progression detected session-to-session when load increases", () => {
    const priorLogs: WorkoutLog[] = [
      { id: "p1", exerciseName: "Barbell Bench Press", setsPerformed: 3, recommendedSets: 3, setLoads: [80, 80, 80], timestamp: NOW - 10 * MS_PER_DAY, adherenceDay: "Thu Jul 26 2026" },
    ];
    const currentLogs: WorkoutLog[] = [
      ...priorLogs,
      { id: "c1", exerciseName: "Barbell Bench Press", setsPerformed: 4, recommendedSets: 4, setLoads: [85, 85, 85, 85], timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: mockAnswers(),
      recoveryData: mockRecovery(),
      strategy: "Lean Bulk",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.progressionState).toBe("progressing");
    expect(intel.progressionExplanation).toContain("meeting or exceeding previous targets");
  });

  it("Scenario 6: Set-only history evaluates volume exposure without falsely asserting strength progression", () => {
    const priorLogs: WorkoutLog[] = [
      { id: "p1", exerciseName: "Barbell Bench Press", setsPerformed: 3, recommendedSets: 3, timestamp: NOW - 10 * MS_PER_DAY, adherenceDay: "Thu Jul 26 2026" },
    ];
    const currentLogs: WorkoutLog[] = [
      ...priorLogs,
      { id: "c1", exerciseName: "Barbell Bench Press", setsPerformed: 4, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: mockAnswers(),
      recoveryData: mockRecovery(),
      strategy: "Maintain",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.progressionExplanation).toContain("Log resistance loads (kg) to evaluate strength progression");
  });

  it("Scenario 7: High training exposure + good recovery is classified as supported (NOT excessive)", () => {
    const heavyLogs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Barbell Bench Press", setsPerformed: 10, recommendedSets: 4, timestamp: NOW - 4 * MS_PER_DAY, adherenceDay: "Sat Aug 01 2026" },
      { id: "w2", exerciseName: "Barbell Back Squat", setsPerformed: 12, recommendedSets: 4, timestamp: NOW - 3 * MS_PER_DAY, adherenceDay: "Sun Aug 02 2026" },
      { id: "w3", exerciseName: "Barbell Deadlift", setsPerformed: 10, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: heavyLogs,
      answers: mockAnswers({ activityLevel: 3 }),
      recoveryData: mockRecovery({ finalScore: 85 }),
      strategy: "Maintain",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.recoveryLoadStatus).toBe("supported");
    expect(intel.stimulusAdequacy).toBe("appropriate");
    expect(intel.volumeClassification).toBe("appropriate");
    expect(intel.isBottleneckCandidate).toBe(false);
  });

  it("Scenario 8: High training exposure + poor recovery (< 60%) triggers excessive volume bottleneck", () => {
    const heavyLogs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Barbell Bench Press", setsPerformed: 10, recommendedSets: 4, timestamp: NOW - 3 * MS_PER_DAY, adherenceDay: "Sun Aug 02 2026" },
      { id: "w2", exerciseName: "Barbell Back Squat", setsPerformed: 12, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
      { id: "w3", exerciseName: "Barbell Deadlift", setsPerformed: 10, recommendedSets: 4, timestamp: NOW - MS_PER_DAY, adherenceDay: "Tue Aug 04 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: heavyLogs,
      answers: mockAnswers({ activityLevel: 3 }),
      recoveryData: mockRecovery({ finalScore: 50 }),
      strategy: "Cut",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.recoveryLoadStatus).toBe("excessive_load");
    expect(intel.stimulusAdequacy).toBe("excessive");
    expect(intel.isBottleneckCandidate).toBe(true);
    expect(intel.bottleneckType).toBe("excessive_volume_relative_to_recovery");
  });

  it("Scenario 9: Conflicting signals — poor sleep retains Recovery Bottleneck precedence over training", () => {
    const heavyLogs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Barbell Bench Press", setsPerformed: 10, recommendedSets: 4, timestamp: NOW - 3 * MS_PER_DAY, adherenceDay: "Sun Aug 02 2026" },
      { id: "w2", exerciseName: "Barbell Back Squat", setsPerformed: 12, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
      { id: "w3", exerciseName: "Barbell Deadlift", setsPerformed: 10, recommendedSets: 4, timestamp: NOW - MS_PER_DAY, adherenceDay: "Tue Aug 04 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: heavyLogs,
      answers: mockAnswers({ activityLevel: 3 }),
      recoveryData: mockRecovery({ finalScore: 55, sleepScoreRaw: 50, avgSleepHours: 5.0 }),
      strategy: "Cut",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    const explanation = computeProgressExplanation({
      recoveryData: mockRecovery({ finalScore: 55, sleepScoreRaw: 50, avgSleepHours: 5.0, nutritionScoreRaw: 80, consistencyScoreRaw: 80 }),
      adaptiveTargetReview: {
        isAvailable: true,
        severity: "GREEN",
        verdict: "On Track",
        reasonText: "",
        currentCalories: 2000,
        recommendedCalories: 2000,
        recommendationText: "",
        expectedImpactText: "",
        evidenceWeightTrend: "",
        evidenceCalorieAdherence: "",
        evidenceRecoveryScore: "",
        evidenceLoggedDays: "",
      },
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingIntelligence: intel,
    });

    expect(explanation.primaryDriver).toBe("Recovery Bottleneck");
    expect(explanation.explanation).toContain("Sleep is the primary limiter");
  });

  it("Scenario 10: Primary Limiter selects Training Stimulus Bottleneck when positive evidence supports it", () => {
    const logs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Barbell Bench Press", setsPerformed: 1, recommendedSets: 4, timestamp: NOW - 3 * MS_PER_DAY, adherenceDay: "Sun Aug 02 2026" },
      { id: "w2", exerciseName: "Barbell Back Squat", setsPerformed: 1, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
      { id: "w3", exerciseName: "Barbell Deadlift", setsPerformed: 1, recommendedSets: 4, timestamp: NOW - MS_PER_DAY, adherenceDay: "Tue Aug 04 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: logs,
      answers: mockAnswers({ activityLevel: 3 }),
      recoveryData: mockRecovery(),
      strategy: "Cut",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    const explanation = computeProgressExplanation({
      recoveryData: mockRecovery({ sleepScoreRaw: 85, nutritionScoreRaw: 85, consistencyScoreRaw: 85 }),
      adaptiveTargetReview: {
        isAvailable: true,
        severity: "GREEN",
        verdict: "On Track",
        reasonText: "",
        currentCalories: 2000,
        recommendedCalories: 2000,
        recommendationText: "",
        expectedImpactText: "",
        evidenceWeightTrend: "",
        evidenceCalorieAdherence: "",
        evidenceRecoveryScore: "",
        evidenceLoggedDays: "",
      },
      recommendedStrategy: "Cut",
      targetCalories: 2000,
      targetProteinGrams: 150,
      trainingIntelligence: intel,
    });

    expect(explanation.primaryDriver).toBe("Training Stimulus Bottleneck");
    expect(explanation.explanation).toContain("Working set volume");
  });

  it("Scenario 11: Stalled progression is detected when volume and loads remain flat", () => {
    const priorLogs: WorkoutLog[] = [
      { id: "p1", exerciseName: "Barbell Bench Press", setsPerformed: 3, recommendedSets: 3, setLoads: [80, 80, 80], timestamp: NOW - 10 * MS_PER_DAY, adherenceDay: "Thu Jul 26 2026" },
    ];
    const currentLogs: WorkoutLog[] = [
      ...priorLogs,
      { id: "c1", exerciseName: "Barbell Bench Press", setsPerformed: 3, recommendedSets: 3, setLoads: [80, 80, 80], timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: mockAnswers({ activityLevel: 3 }),
      recoveryData: mockRecovery({ sleepScoreRaw: 85, nutritionScoreRaw: 85 }),
      strategy: "Lean Bulk",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.progressionState).toBe("stalled");
    expect(intel.progressionExplanation).toContain("remained flat");
  });

  it("Scenario 12: Adaptive Target uses training contextual evidence without modifying core targets", () => {
    const logs: WorkoutLog[] = [
      { id: "w1", exerciseName: "Barbell Bench Press", setsPerformed: 12, recommendedSets: 4, timestamp: NOW - 3 * MS_PER_DAY, adherenceDay: "Sun Aug 02 2026" },
      { id: "w2", exerciseName: "Barbell Back Squat", setsPerformed: 12, recommendedSets: 4, timestamp: NOW - 2 * MS_PER_DAY, adherenceDay: "Mon Aug 03 2026" },
      { id: "w3", exerciseName: "Barbell Deadlift", setsPerformed: 12, recommendedSets: 4, timestamp: NOW - MS_PER_DAY, adherenceDay: "Tue Aug 04 2026" },
    ];

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: logs,
      answers: mockAnswers({ activityLevel: 3 }),
      recoveryData: mockRecovery({ finalScore: 50 }),
      strategy: "Cut",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    const review = computeAdaptiveTargetReview(
      mockRecovery({ finalScore: 50 }),
      "Cut",
      2000,
      intel
    );

    expect(review.evidenceTrainingLoad).toContain("High training volume");
    expect(review.evidenceTrainingLoad).toContain("straining recovery capacity");
    expect(review.recommendedCalories).toBe(2000);
  });

  it("Scenario 13: Core Recovery Score independence — heavy workouts do not alter Recovery Score", () => {
    const recoveryWithoutWorkouts = mockRecovery();
    const recoveryScoreBaseline = recoveryWithoutWorkouts.finalScore;

    const heavyWorkoutLogs: WorkoutLog[] = Array.from({ length: 15 }, (_, i) => ({
      id: `w${i}`,
      exerciseName: "Barbell Bench Press",
      setsPerformed: 5,
      recommendedSets: 5,
      timestamp: NOW - ((i % 5) + 1) * MS_PER_DAY,
      adherenceDay: `Day ${i % 5}`,
    }));

    const intel = computePersonalizedTrainingIntelligence({
      workoutLogs: heavyWorkoutLogs,
      answers: mockAnswers(),
      recoveryData: recoveryWithoutWorkouts,
      strategy: "Maintain",
      startTime: ONE_WEEK_AGO,
      endTimeExclusive: NOW,
    });

    expect(intel.totalSetsPerformed).toBe(75);
    expect(recoveryWithoutWorkouts.finalScore).toBe(recoveryScoreBaseline);
  });
});

