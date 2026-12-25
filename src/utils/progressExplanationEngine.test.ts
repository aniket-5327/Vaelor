import { describe, expect, it } from "vitest";
import { computeProgressExplanation } from "./progressExplanationEngine";
import type { RecoveryData, AdaptiveTargetReviewResult } from "./recoveryEngine";
import type { PhysiqueClassification } from "./physiqueClassification";

const mockRecoveryData = (overrides: Partial<RecoveryData> = {}): RecoveryData =>
  ({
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
    avgSleepHours: 7.5,
    avgDailyCals: 2000,
    avgDailyPro: 150,
    sleepIssueType: "duration",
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

const mockClassification = (overrides: Partial<PhysiqueClassification> = {}): PhysiqueClassification => ({
  quadrant: "HighMuscleHighFat",
  confidence: 0.8,
  axes: {
    muscularity: { value: 22, threshold: 20, relative: "high", distance: 2 },
    adiposity: { value: 20, threshold: 15, relative: "high", distance: 5 },
  },
  ...overrides,
});

describe("computeProgressExplanation", () => {
  describe("Group 1 — Insufficient Data gate", () => {
    it("returns Insufficient Data when adaptiveTargetReview is not available", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData(),
        adaptiveTargetReview: mockReview({ isAvailable: false }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Insufficient Data");
      expect(res.explanation).toBe(
        "Not enough tracking data yet to identify what's driving your progress. Keep logging sleep, food, and weight consistently to unlock a clear signal."
      );
      expect(res.confidence).toBe("Low");
    });
  });

  describe("Group 2 — Recovery Bottleneck", () => {
    it("identifies sleep duration as the primary limiter when sleepScoreRaw < 75", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 74,
          nutritionScoreRaw: 80,
          consistencyScoreRaw: 80,
          avgSleepHours: 6.2,
          sleepIssueType: "duration",
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Recovery Bottleneck");
      expect(res.explanation).toBe(
        "Sleep is the primary limiter right now — averaging 6.2 hrs against a 7+ hr target, which is constraining recovery capacity."
      );
      expect(res.confidence).toBe("High");
    });

    it("identifies sleep schedule inconsistency when sleepIssueType is consistency", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 74,
          nutritionScoreRaw: 80,
          consistencyScoreRaw: 80,
          sleepIssueType: "consistency",
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Recovery Bottleneck");
      expect(res.explanation).toBe(
        "Sleep schedule inconsistency is the primary limiter right now — nightly duration is varying enough to disrupt the recovery cycles that drive adaptation."
      );
      expect(res.confidence).toBe("High");
    });

    it("boundary guard: sleepScoreRaw = 75 falls through to Strong Momentum", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 75,
          nutritionScoreRaw: 80,
          consistencyScoreRaw: 80,
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Strong Momentum");
      expect(res.explanation).toBe(
        "All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your Cut strategy. Current approach is working."
      );
      expect(res.confidence).toBe("High");
    });
  });

  describe("Group 3 — Nutrition Bottleneck", () => {
    it("identifies calorie gap when calDelta > 150", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 74,
          consistencyScoreRaw: 80,
          avgDailyCals: 2200,
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Nutrition Bottleneck");
      expect(res.explanation).toBe(
        "Calorie intake is averaging 2200 kcal against a 2000 kcal target — this gap is the main factor limiting progress this week."
      );
      expect(res.confidence).toBe("High");
    });

    it("identifies protein gap with high-muscle classification flavor", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 74,
          consistencyScoreRaw: 80,
          avgDailyCals: 2050,
          avgDailyPro: 100,
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        classification: mockClassification({
          confidence: 0.8,
          axes: {
            muscularity: { value: 22, threshold: 20, relative: "high", distance: 2 },
            adiposity: { value: 20, threshold: 15, relative: "high", distance: 5 },
          },
        }),
      });

      expect(res.primaryDriver).toBe("Nutrition Bottleneck");
      expect(res.explanation).toBe(
        "Protein intake is averaging 100g against a 150g target (≈67%) — this gap is the main factor limiting progress this week. With your current muscle mass, consistent protein is what protects that muscle during a Cut."
      );
      expect(res.confidence).toBe("High");
    });

    it("identifies protein gap with low-muscle classification flavor", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 74,
          consistencyScoreRaw: 80,
          avgDailyCals: 2050,
          avgDailyPro: 100,
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        classification: mockClassification({
          confidence: 0.8,
          axes: {
            muscularity: { value: 18, threshold: 20, relative: "low", distance: -2 },
            adiposity: { value: 20, threshold: 15, relative: "high", distance: 5 },
          },
        }),
      });

      expect(res.primaryDriver).toBe("Nutrition Bottleneck");
      expect(res.explanation).toBe(
        "Protein intake is averaging 100g against a 150g target (≈67%) — this gap is the main factor limiting progress this week. With muscle mass currently a limiting factor for your physique, hitting protein consistently matters for building toward your goal."
      );
      expect(res.confidence).toBe("High");
    });

    it("omits classification flavor when classification confidence is below 0.3", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 74,
          consistencyScoreRaw: 80,
          avgDailyCals: 2050,
          avgDailyPro: 100,
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        classification: mockClassification({ confidence: 0.29 }),
      });

      expect(res.primaryDriver).toBe("Nutrition Bottleneck");
      expect(res.explanation).toBe(
        "Protein intake is averaging 100g against a 150g target (≈67%) — this gap is the main factor limiting progress this week."
      );
      expect(res.confidence).toBe("High");
    });

    it("falls through to macro adherence explanation when calDelta <= 150 and proRatio >= 0.85", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 74,
          consistencyScoreRaw: 80,
          avgDailyCals: 2050,
          avgDailyPro: 140,
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Nutrition Bottleneck");
      expect(res.explanation).toBe(
        "Macro adherence is the main factor limiting progress this week — carb and fat targets are drifting enough to affect recovery and performance."
      );
      expect(res.confidence).toBe("High");
    });
  });

  describe("Group 4 — Weight Trend Mismatch", () => {
    it("identifies trend out of range with high-adiposity classification flavor", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          weightTrendScoreRaw: 74,
          weightTrendDirection: "up",
          weeklyWeightDelta: 0.75,
        }),
        adaptiveTargetReview: mockReview({ reasonText: "Weight gain is faster than cut target." }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        classification: mockClassification({
          confidence: 0.8,
          axes: {
            muscularity: { value: 18, threshold: 20, relative: "low", distance: -2 },
            adiposity: { value: 22, threshold: 15, relative: "high", distance: 7 },
          },
        }),
      });

      expect(res.primaryDriver).toBe("Weight Trend Mismatch");
      expect(res.explanation).toBe(
        "Weight is gaining at +0.75 kg/week while your strategy is Cut — Weight gain is faster than cut target. Given your current composition, this change is more likely fat than muscle."
      );
      expect(res.confidence).toBe("High");
    });

    it("bumps confidence when review is flagged AMBER and dataConfidence is Low", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          weightTrendScoreRaw: 85,
          confidence: "Low",
          weeklyWeightDelta: -0.5,
        }),
        adaptiveTargetReview: mockReview({ severity: "AMBER", reasonText: "Pace is slow." }),
        recommendedStrategy: "Bulk",
        targetCalories: 2500,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Weight Trend Mismatch");
      expect(res.explanation).toBe(
        "Weight is losing at -0.50 kg/week while your strategy is Bulk — Pace is slow."
      );
      expect(res.confidence).toBe("Medium");
    });
  });

  describe("Group 5 — Strong Momentum", () => {
    it("returns default Strong Momentum when no bottlenecks exist", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({ confidence: "Medium" }),
        adaptiveTargetReview: mockReview({ severity: "GREEN" }),
        recommendedStrategy: "Recomp",
        targetCalories: 2200,
        targetProteinGrams: 160,
      });

      expect(res.primaryDriver).toBe("Strong Momentum");
      expect(res.explanation).toBe(
        "All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your Recomp strategy. Current approach is working."
      );
      expect(res.confidence).toBe("High");
    });

    it("appends flavor for HighMuscleHighFat composition", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({ confidence: "Medium" }),
        adaptiveTargetReview: mockReview({ severity: undefined }),
        recommendedStrategy: "Cut",
        targetCalories: 1800,
        targetProteinGrams: 150,
        classification: mockClassification({
          confidence: 0.8,
          axes: {
            muscularity: { value: 23, threshold: 20, relative: "high", distance: 3 },
            adiposity: { value: 25, threshold: 15, relative: "high", distance: 10 },
          },
        }),
      });

      expect(res.primaryDriver).toBe("Strong Momentum");
      expect(res.explanation).toBe(
        "All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your Cut strategy. Current approach is working. Your current Cut is well-matched to your composition — there's meaningful fat to lose with muscle largely preserved."
      );
      expect(res.confidence).toBe("Medium");
    });

    it("appends flavor for LowMuscleLowFat composition", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({ confidence: "Medium" }),
        adaptiveTargetReview: mockReview({ severity: undefined }),
        recommendedStrategy: "Bulk",
        targetCalories: 2600,
        targetProteinGrams: 140,
        classification: mockClassification({
          confidence: 0.8,
          axes: {
            muscularity: { value: 17, threshold: 20, relative: "low", distance: -3 },
            adiposity: { value: 10, threshold: 15, relative: "low", distance: -5 },
          },
        }),
      });

      expect(res.primaryDriver).toBe("Strong Momentum");
      expect(res.explanation).toBe(
        "All tracked systems — recovery, nutrition, consistency, and weight trend — are aligned with your Bulk strategy. Current approach is working. Your current Bulk is well-matched to your composition — there's real room to build muscle while staying lean."
      );
      expect(res.confidence).toBe("Medium");
    });
  });

  describe("Finding 1 — zero targetProteinGrams fallback", () => {
    it("handles zero targetProteinGrams gracefully by evaluating proRatio as 1", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 74,
          consistencyScoreRaw: 80,
          avgDailyCals: 2050,
          avgDailyPro: 100,
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 0,
      });

      expect(res.primaryDriver).toBe("Nutrition Bottleneck");
      expect(res.explanation).toBe(
        "Macro adherence is the main factor limiting progress this week — carb and fat targets are drifting enough to affect recovery and performance."
      );
    });
  });

  describe("Group 6 — Training Stimulus Bottleneck", () => {
    const emptyTrainingSummary = {
      workoutsCompleted: 0,
      totalSetsPerformed: 0,
      totalRecommendedSets: 0,
      volumeAdherencePct: 0,
      exercisesLoggedCount: 0,
      muscleGroupsTrained: [],
      hasTrainingData: false,
    };

    const populatedTrainingSummary = {
      workoutsCompleted: 4,
      totalSetsPerformed: 40,
      totalRecommendedSets: 40,
      volumeAdherencePct: 100,
      exercisesLoggedCount: 5,
      muscleGroupsTrained: ["Chest", "Back"],
      hasTrainingData: true,
    };

    it("does NOT trigger Training Stimulus Bottleneck when 0 workouts are logged (missing logs = unknown data)", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 85,
          consistencyScoreRaw: 85,
          weightTrendScoreRaw: 85,
          confidence: "High",
        }),
        adaptiveTargetReview: mockReview({ severity: "GREEN" }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingSummary: emptyTrainingSummary,
      });

      // Missing workout logs must be treated as unknown, not zero workouts, and must NOT trigger a false Training Stimulus Bottleneck
      expect(res.primaryDriver).toBe("Strong Momentum");
      expect(res.confidence).toBe("High");
    });

    it("identifies Training Stimulus Bottleneck when trainingIntelligence confirms insufficient stimulus", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 85,
          consistencyScoreRaw: 85,
          weightTrendScoreRaw: 85,
          confidence: "High",
        }),
        adaptiveTargetReview: mockReview({ severity: "GREEN" }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingIntelligence: {
          hasData: true,
          stimulusAdequacy: "inadequate",
          progressionState: "stalled",
          recoveryLoadStatus: "supported",
          isBottleneckCandidate: true,
          bottleneckType: "inadequate_exposure",
          bottleneckReason: "Working set volume is inadequate to establish consistent training demand.",
          confidence: "High",
          loggedDaysCount: 3,
          intendedFrequency: 4,
          frequencyDisplay: "3/4 days logged",
          isPartialWeek: true,
          totalSetsPerformed: 4,
          avgSetsPerSession: 1.3,
          avgSetsPerExercise: 1.0,
          exercisesLoggedCount: 4,
          stimulusSummary: "Working volume is below baseline exposure thresholds.",
          volumeClassification: "too_low",
          volumeExplanation: "Total logged volume is below adaptive recommendations.",
          progressionExplanation: "Volume is flat.",
          recoveryLoadExplanation: "Recovery is strong.",
          muscleGroupStimulus: [],
          primaryStimulatedMusclesSummary: "",
          topTrainingAction: "Increase volume to 3–4 working sets.",
          confidenceReason: "Calibrated data.",
        },
      });

      expect(res.primaryDriver).toBe("Training Stimulus Bottleneck");
      expect(res.explanation).toContain("Working set volume is inadequate");
      expect(res.confidence).toBe("High");
    });

    it("identifies Training Stimulus Bottleneck when excessive volume strains recovery", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 80,
          nutritionScoreRaw: 80,
          consistencyScoreRaw: 80,
          finalScore: 58,
          confidence: "High",
        }),
        adaptiveTargetReview: mockReview({ severity: "GREEN" }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingIntelligence: {
          hasData: true,
          stimulusAdequacy: "excessive",
          progressionState: "regressing",
          recoveryLoadStatus: "excessive_load",
          isBottleneckCandidate: true,
          bottleneckType: "excessive_volume_relative_to_recovery",
          bottleneckReason: "Training volume (32 sets) is excessive relative to compromised recovery capacity.",
          confidence: "High",
          loggedDaysCount: 5,
          intendedFrequency: 5,
          frequencyDisplay: "5/5 days logged",
          isPartialWeek: false,
          totalSetsPerformed: 32,
          avgSetsPerSession: 6.4,
          avgSetsPerExercise: 3.2,
          exercisesLoggedCount: 10,
          stimulusSummary: "Training volume is outpacing recovery.",
          volumeClassification: "excessive",
          volumeExplanation: "High volume compounds fatigue.",
          progressionExplanation: "Performance regressing.",
          recoveryLoadExplanation: "Load conflicts with recovery.",
          muscleGroupStimulus: [],
          primaryStimulatedMusclesSummary: "",
          topTrainingAction: "Cap working sets at 2-3 per exercise.",
          confidenceReason: "Calibrated.",
        },
      });

      expect(res.primaryDriver).toBe("Training Stimulus Bottleneck");
      expect(res.explanation).toContain("Training volume (32 sets) is excessive");
    });

    it("does not override Insufficient Data when adaptiveTargetReview is unavailable", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 85,
        }),
        adaptiveTargetReview: mockReview({ isAvailable: false }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingSummary: emptyTrainingSummary,
      });

      expect(res.primaryDriver).toBe("Insufficient Data");
    });

    it("does not override Recovery Bottleneck when sleep is poor (< 75)", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 60,
          nutritionScoreRaw: 85,
          avgSleepHours: 5.5,
          sleepIssueType: "duration",
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingSummary: emptyTrainingSummary,
      });

      expect(res.primaryDriver).toBe("Recovery Bottleneck");
    });

    it("does not override Nutrition Bottleneck when nutrition is poor (< 75)", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 60,
          avgDailyCals: 2400,
        }),
        adaptiveTargetReview: mockReview(),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingSummary: emptyTrainingSummary,
      });

      expect(res.primaryDriver).toBe("Nutrition Bottleneck");
    });

    it("does not override Weight Trend Mismatch when review is RED", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 85,
          weightTrendScoreRaw: 60,
          weeklyWeightDelta: 0.8,
          weightTrendDirection: "up",
        }),
        adaptiveTargetReview: mockReview({ severity: "RED", reasonText: "Fat loss stalled." }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingSummary: emptyTrainingSummary,
      });

      expect(res.primaryDriver).toBe("Weight Trend Mismatch");
    });

    it("returns Strong Momentum when workouts are logged and all systems are aligned", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 85,
          consistencyScoreRaw: 85,
          weightTrendScoreRaw: 85,
        }),
        adaptiveTargetReview: mockReview({ severity: "GREEN" }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingSummary: populatedTrainingSummary,
      });

      expect(res.primaryDriver).toBe("Strong Momentum");
    });

    it("omitting trainingSummary falls through to Strong Momentum", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 85,
          consistencyScoreRaw: 85,
          weightTrendScoreRaw: 85,
        }),
        adaptiveTargetReview: mockReview({ severity: "GREEN" }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Strong Momentum");
    });
  });

  describe("Group 10 — Critical Warning Precedence and Directional Copy Integrity", () => {
    it("critical recovery warning takes precedence over Strong Momentum even with 100% scores", () => {
      const trainingSummary = {
        workoutsCompleted: 4,
        totalSetsPerformed: 40,
        totalRecommendedSets: 40,
        volumeAdherencePct: 100,
        exercisesLoggedCount: 5,
        muscleGroupsTrained: ["Chest", "Back"],
        hasTrainingData: true,
      };

      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 95,
          nutritionScoreRaw: 95,
          consistencyScoreRaw: 95,
          weightTrendScoreRaw: 95,
          warnings: [{
            title: "Severe Caloric Deficit",
            message: "Calorie intake is severely depressed below safe levels.",
            severity: "critical",
            category: "energy_intake"
          }],
        }),
        adaptiveTargetReview: mockReview({ severity: "GREEN" }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        trainingSummary,
      });

      expect(res.primaryDriver).toBe("Nutrition Bottleneck");
      expect(res.primaryDriver).not.toBe("Strong Momentum");
      expect(res.explanation).toContain("Calorie intake is severely depressed below safe levels.");
      expect(res.confidence).toBe("High");
    });

    it("Weight Trend Mismatch does not concatenate contradictory directions or calibration claims", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 85,
          nutritionScoreRaw: 85,
          weightTrendScoreRaw: 55,
          weeklyWeightDelta: 0.6,
          weightTrendDirection: "up",
        }),
        adaptiveTargetReview: mockReview({
          severity: "AMBER",
          reasonText: "Your weight is decreasing at 0.6 kg/week while recovery remains above 80%, which matches your target range."
        }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Weight Trend Mismatch");
      // Must not contain contradictory decreasing text
      expect(res.explanation).not.toContain("decreasing");
      expect(res.explanation).toContain("gaining");
      // Must not contain calibration claim
      expect(res.explanation).not.toContain("matches your target range");
    });

    it("returns Consistency Bottleneck when sub-75 consistency is the lowest factor (never Strong Momentum)", () => {
      const res = computeProgressExplanation({
        recoveryData: mockRecoveryData({
          sleepScoreRaw: 73,
          nutritionScoreRaw: 73,
          consistencyScoreRaw: 71.4,
          weightTrendScoreRaw: 100,
        }),
        adaptiveTargetReview: mockReview({ severity: "GREEN" }),
        recommendedStrategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
      });

      expect(res.primaryDriver).toBe("Consistency Bottleneck");
      expect(res.primaryDriver).not.toBe("Strong Momentum");
      expect(res.explanation).toContain("71%");
    });
  });
});
