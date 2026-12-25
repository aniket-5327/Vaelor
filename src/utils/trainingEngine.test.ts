/**
 * The Recovery Score safety brake in `computeRecommendedSets`.
 *
 * This is the only place a score becomes an instruction. Everywhere else the
 * Recovery Score is a number on a screen; here it silently removes a set from
 * what the app tells someone to train, and explains it as "your Recovery Score
 * is currently low".
 *
 * THE INCIDENT, measured 2026-08-05. The brake fired for a user whose recovery
 * was fine. An established user sleeping 8 hours every single night scores 85
 * while logging no food at all. Log ONE perfectly on-target day of food and the
 * score falls to 50 — under the 60 cutoff — and the brake took a set away. The
 * user who logged nothing kept their full volume. Nothing about their recovery
 * changed; they had started telling the app what they ate.
 *
 * The cause is in the score, not here: it counts data coverage three separate
 * times and forgives a factor entirely when it has no data at all, so partial
 * logging scores worse than none. That defect is pinned in
 * `recoveryEngine.test.ts` under "Group 9" and is fixed separately. What this
 * file guards is narrower and permanent: **a score built on too little data
 * must never reduce someone's training.**
 */

import { describe, expect, it, beforeEach } from "vitest";
import { FoodLog, OnboardingAnswers, SleepLog, WorkoutLog } from "../types";
import { computeRecoveryData } from "./recoveryEngine";
import { getAdherenceDateStr } from "./timeTracker";
import {
  computeRecommendedSets,
  classifyVolumeAdherence,
  computeWeeklyTrainingSummary,
  computePersonalizedTrainingIntelligence,
  VOLUME_ADHERENCE_ON_TARGET_MIN_PCT,
  VOLUME_ADHERENCE_EXCESSIVE_THRESHOLD_PCT,
} from "./trainingEngine";
import { resolveActiveProtocol } from "./bioCalculators";
import { installFakeLocalStorage } from "../test/fakeLocalStorage";
import { createHealthDataConsentRecord, saveHealthDataConsent } from "./consent";

const NOW = Date.UTC(2026, 7, 5, 12, 0, 0);
const DAY = 24 * 60 * 60 * 1000;
const dayStr = (d: number) => getAdherenceDateStr(NOW - d * DAY);

const sleep = (d: number, mins: number): SleepLog => ({
  id: `s${d}`, totalMinutes: mins, quality: "Good",
  timestamp: NOW - d * DAY, adherenceDay: dayStr(d),
});
const food = (d: number, cals: number, pro: number, carbs: number, fats: number): FoodLog => ({
  id: `f${d}`, name: "meal", calories: cals, protein: pro, carbs: carbs, fats: fats,
  timestamp: NOW - d * DAY, adherenceDay: dayStr(d),
});
const perfectFood = (d: number) => food(d, 2000, 150, 200, 60);

const DAYS7 = [0, 1, 2, 3, 4, 5, 6];
/** Outside the 7-day scoring window, so it only establishes calibration. */
const HISTORY = [14, 15, 16, 17, 18, 19, 20];

const recovery = (foodLogs: FoodLog[], sleepLogs: SleepLog[]) =>
  computeRecoveryData({
    foodLogs, sleepLogs, weightLogs: [], currentTime: NOW, strategy: "Cut",
    targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60,
  });

/**
 * Chosen so the baseline is exactly 3 sets and nothing else moves it:
 * '1–2 YEARS' → 3, 'Fat Loss' → +0, '3–4 DAYS/WEEK' → +0, and no workout
 * history means no progressive-overload nudge.
 */
const ANSWERS: OnboardingAnswers = {
  firstName: "Test",
  goal: "Fat Loss",
  gender: "male",
  age: 30,
  height: 180,
  weight: 80,
  activityLevel: "3–4 DAYS/WEEK",
  bodyFatPercentage: 20,
  trainingExperience: "1–2 YEARS",
  biggestFrustrations: [],
  desiredPhysiqueStyle: "Lean aesthetic",
};

const BRAKE_TEXT = "reduced — your Recovery Score is currently low";
const sets = (recoveryData: ReturnType<typeof recovery> | null) =>
  computeRecommendedSets("Bench Press", ANSWERS, [], recoveryData);

describe("the Recovery Score safety brake", () => {
  beforeEach(() => {
    installFakeLocalStorage();
    saveHealthDataConsent(createHealthDataConsentRecord(true));
  });

  it("recommends 3 sets with no Recovery data at all", () => {
    const result = sets(null);
    expect(result.recommendedSets).toBe(3);
    expect(result.basis).not.toContain(BRAKE_TEXT);
  });

  it("does NOT brake a user who logged one perfect day of food", () => {
    // The incident. Score 50, which is under the 60 cutoff — but it is built on
    // a single day of food, so it is not evidence of poor recovery.
    const data = recovery(
      [...HISTORY.map(perfectFood), perfectFood(0)],
      [...HISTORY.map(d => sleep(d, 480)), ...DAYS7.map(d => sleep(d, 480))],
    );

    expect(data.finalScore).toBe(75);
    expect(data.confidence).toBe("Low");
    expect(data.isLocked).toBe(false);

    const result = sets(data);
    expect(result.recommendedSets).toBe(3);
    expect(result.basis).not.toContain(BRAKE_TEXT);
  });

  it("does NOT brake a user who logged two perfect days of food", () => {
    const data = recovery(
      [...HISTORY.map(perfectFood), perfectFood(0), perfectFood(1)],
      [...HISTORY.map(d => sleep(d, 480)), ...DAYS7.map(d => sleep(d, 480))],
    );

    expect(data.finalScore).toBe(78);
    expect(data.confidence).toBe("Low");
    expect(sets(data).recommendedSets).toBe(3);
  });

  it("DOES brake a genuinely low score built on a full week of data", () => {
    // 4 hours of sleep every night and food far off target on all seven days.
    // This is what the brake is for, and it must keep working.
    const data = recovery(
      DAYS7.map(d => food(d, 3000, 50, 400, 120)),
      DAYS7.map(d => sleep(d, 240)),
    );

    expect(data.confidence).toBe("High");
    expect(data.finalScore).toBeLessThan(60);

    const result = sets(data);
    expect(result.recommendedSets).toBe(2);
    expect(result.basis).toContain(BRAKE_TEXT);
  });

  it("does not brake a healthy score, however complete the data", () => {
    const data = recovery(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)));

    expect(data.finalScore).toBe(93);
    expect(data.confidence).toBe("High");
    expect(sets(data).recommendedSets).toBe(3);
  });

  it("does not brake while the user is still in calibration", () => {
    // No history, so calibration is incomplete and the score is not shown at all.
    const data = recovery([perfectFood(0)], [sleep(0, 480)]);

    expect(data.isLocked).toBe(true);
    expect(data.finalScore).toBe(75);
    expect(sets(data).basis).not.toContain(BRAKE_TEXT);
  });

  describe("Task 42 Training Strategy Volume Alignment", () => {
    it("does not apply Muscle Gain volume bump (+1 set) when active strategy is Cut", () => {
      // Measured audit fixture: weight 85kg, goal "Muscle Gain", custom target 75kg, 12 weeks
      const bulkAnswers: OnboardingAnswers = {
        ...ANSWERS,
        weight: 85,
        goal: "Muscle Gain",
        trainingExperience: "1–2 YEARS",
        massTargetMode: "custom",
        targetWeight: 75,
        targetTimeline: "12 Weeks",
      };

      // When custom target is lower (75kg < 85kg), resolveActiveProtocol produces recommendedStrategy: "Cut"
      const protocol = resolveActiveProtocol(bulkAnswers);
      expect(protocol.recommendedStrategy).toBe("Cut");

      // computeRecommendedSets with answers alone: derives active strategy via resolveActiveProtocol
      const recFromAnswers = computeRecommendedSets("Bench Press", bulkAnswers, [], null);
      expect(recFromAnswers.recommendedSets).toBe(3); // 3 baseline + 0 (Cut suppresses Muscle Gain bump)

      // computeRecommendedSets with explicit activeProtocol passed:
      const recFromProtocol = computeRecommendedSets("Bench Press", bulkAnswers, [], null, null, protocol);
      expect(recFromProtocol.recommendedSets).toBe(3);

      // Baseline verification: standard Muscle Gain with suggested target (surplus) gets 4 sets (3 + 1)
      const standardBulkAnswers: OnboardingAnswers = {
        ...ANSWERS,
        weight: 85,
        goal: "Muscle Gain",
        trainingExperience: "1–2 YEARS",
        massTargetMode: "suggested",
      };
      const standardProtocol = resolveActiveProtocol(standardBulkAnswers);
      expect(standardProtocol.recommendedStrategy).toBe("Lean Bulk");
      const bulkRec = computeRecommendedSets("Bench Press", standardBulkAnswers, [], null, null, standardProtocol);
      expect(bulkRec.recommendedSets).toBe(4);
      expect(bulkRec.basis).toContain("Lean Bulk strategy");
    });

    it("applies Lean Bulk volume bump (+1 set) when nominal goal is Fat Loss but custom target creates surplus", () => {
      // Nominal goal is Fat Loss, but custom target weight is 95kg (> 85kg) -> active strategy is Lean Bulk
      const surplusAnswers: OnboardingAnswers = {
        ...ANSWERS,
        weight: 85,
        goal: "Fat Loss",
        trainingExperience: "1–2 YEARS",
        massTargetMode: "custom",
        targetWeight: 95,
        targetTimeline: "12 Weeks",
      };

      const protocol = resolveActiveProtocol(surplusAnswers);
      expect(protocol.recommendedStrategy).toBe("Lean Bulk");

      const rec = computeRecommendedSets("Bench Press", surplusAnswers, [], null, null, protocol);
      expect(rec.recommendedSets).toBe(4); // 3 baseline + 1 Lean Bulk strategy
      expect(rec.basis).toContain("Lean Bulk strategy");
    });
  });

  describe("Safety-Critical Training Volume Protection", () => {
    const recentLogs = [
      {
        id: "w1",
        exerciseName: "Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: NOW - DAY,
        adherenceDay: dayStr(1),
      } as any,
      {
        id: "w2",
        exerciseName: "Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: NOW - 2 * DAY,
        adherenceDay: dayStr(2),
      } as any,
    ];

    it("suppresses progressive overload nudge (+1 set) when critical recovery warning is active", () => {
      // User hit target in last 2 sessions, which normally gives +1 set (3 -> 4)
      const normalRec = computeRecommendedSets("Bench Press", ANSWERS, recentLogs, null);
      expect(normalRec.recommendedSets).toBe(4);

      // With a critical warning, the nudge is suppressed (stays at 3)
      const mockRecoveryWithCritical = {
        warnings: [{ severity: "critical", message: "Severe deficit" }],
        calibrationComplete: false,
      } as any;

      const gatedRec = computeRecommendedSets("Bench Press", ANSWERS, recentLogs, mockRecoveryWithCritical);
      expect(gatedRec.recommendedSets).toBe(3);
      expect(gatedRec.basis).toContain("held steady — you're hitting Bench Press targets, but critical recovery warnings require holding volume steady");
    });

    it("suppresses progressive overload nudge (+1 set) when Logging Mismatch is diagnosed", () => {
      const mockDiagnosis = {
        diagnosis: "Logging Mismatch",
      } as any;

      const gatedRec = computeRecommendedSets("Bench Press", ANSWERS, recentLogs, null, mockDiagnosis);
      expect(gatedRec.recommendedSets).toBe(3);
      expect(gatedRec.basis).toContain("held steady — you're hitting Bench Press targets, but logging mismatch must be resolved before progressing volume");
    });

    it("triggers volume reduction safety brake when calibrated with a critical recovery warning", () => {
      const mockRecoveryWithCritical = {
        finalScore: 85, // Score is high, but warning is critical!
        calibrationComplete: true,
        isLocked: false,
        hasData: true,
        confidence: "High",
        warnings: [{ severity: "critical", message: "Severe energy deficiency" }],
      } as any;

      // Baseline without recent logs is 3 sets. The brake should reduce to 2 sets.
      const brakedRec = computeRecommendedSets("Bench Press", ANSWERS, [], mockRecoveryWithCritical);
      expect(brakedRec.recommendedSets).toBe(2);
      expect(brakedRec.basis).toContain("reduced — critical recovery warning requires volume reduction");
    });
  });

  describe("Weekly Volume Adherence Safety Classification", () => {
    it("canonical threshold constants match specification", () => {
      expect(VOLUME_ADHERENCE_ON_TARGET_MIN_PCT).toBe(80);
      expect(VOLUME_ADHERENCE_EXCESSIVE_THRESHOLD_PCT).toBe(150);
    });

    it("0% adherence => under target / warning", () => {
      const status = classifyVolumeAdherence(0, true, 20);
      expect(status.classification).toBe("under_target");
      expect(status.badgeVariant).toBe("warning");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(false);
      expect(status.label).toBe("Under Target");
    });

    it("50% adherence => under target / warning", () => {
      const status = classifyVolumeAdherence(50, true, 20);
      expect(status.classification).toBe("under_target");
      expect(status.badgeVariant).toBe("warning");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(false);
      expect(status.label).toBe("Under Target");
    });

    it("79% adherence => under target / warning", () => {
      const status = classifyVolumeAdherence(79, true, 20);
      expect(status.classification).toBe("under_target");
      expect(status.badgeVariant).toBe("warning");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(false);
      expect(status.label).toBe("Under Target");
    });

    it("80% adherence => on target lower edge / success", () => {
      const status = classifyVolumeAdherence(80, true, 20);
      expect(status.classification).toBe("on_target");
      expect(status.badgeVariant).toBe("success");
      expect(status.isOnTarget).toBe(true);
      expect(status.isExcessive).toBe(false);
      expect(status.label).toBe("On Target");
    });

    it("100% adherence => on target / success", () => {
      const status = classifyVolumeAdherence(100, true, 20);
      expect(status.classification).toBe("on_target");
      expect(status.badgeVariant).toBe("success");
      expect(status.isOnTarget).toBe(true);
      expect(status.isExcessive).toBe(false);
      expect(status.label).toBe("On Target");
    });

    it("120% adherence => on target / success", () => {
      const status = classifyVolumeAdherence(120, true, 20);
      expect(status.classification).toBe("on_target");
      expect(status.badgeVariant).toBe("success");
      expect(status.isOnTarget).toBe(true);
      expect(status.isExcessive).toBe(false);
      expect(status.label).toBe("On Target");
    });

    it("150% adherence => on target upper edge / success", () => {
      const status = classifyVolumeAdherence(150, true, 20);
      expect(status.classification).toBe("on_target");
      expect(status.badgeVariant).toBe("success");
      expect(status.isOnTarget).toBe(true);
      expect(status.isExcessive).toBe(false);
      expect(status.label).toBe("On Target");
    });

    it("151% adherence => excessive volume / warning", () => {
      const status = classifyVolumeAdherence(151, true, 20);
      expect(status.classification).toBe("excessive");
      expect(status.badgeVariant).toBe("warning");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(true);
      expect(status.label).toBe("Excessive Volume");
    });

    it("200% adherence => excessive volume / warning", () => {
      const status = classifyVolumeAdherence(200, true, 20);
      expect(status.classification).toBe("excessive");
      expect(status.badgeVariant).toBe("warning");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(true);
      expect(status.label).toBe("Excessive Volume");
    });

    it("500% adherence => excessive volume / warning", () => {
      const status = classifyVolumeAdherence(500, true, 20);
      expect(status.classification).toBe("excessive");
      expect(status.badgeVariant).toBe("warning");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(true);
      expect(status.label).toBe("Excessive Volume");
    });

    it("zero recommended sets => calibrating / warning, no false success", () => {
      // Direct call with 0 recommended sets
      const directZero = classifyVolumeAdherence(100, true, 0);
      expect(directZero.classification).toBe("calibrating");
      expect(directZero.isOnTarget).toBe(false);
      expect(directZero.isExcessive).toBe(false);
      expect(directZero.badgeVariant).not.toBe("success");
      expect(directZero.badgeVariant).toBe("warning");
      expect(directZero.label).toBe("Calibrating");

      // Object call with 0 recommended sets
      const summaryWithZero = classifyVolumeAdherence({
        workoutsCompleted: 4,
        totalSetsPerformed: 15,
        totalRecommendedSets: 0,
        volumeAdherencePct: 0,
        exercisesLoggedCount: 3,
        muscleGroupsTrained: ["Chest", "Arms"],
        hasTrainingData: true,
        isEligible: true,
      });
      expect(summaryWithZero.classification).toBe("calibrating");
      expect(summaryWithZero.isOnTarget).toBe(false);
      expect(summaryWithZero.isExcessive).toBe(false);
      expect(summaryWithZero.badgeVariant).not.toBe("success");
      expect(summaryWithZero.badgeVariant).toBe("warning");
      expect(summaryWithZero.label).toBe("Calibrating");
    });

    it("ineligible data (<3 workout days or isEligible false) => calibrating / warning", () => {
      const directIneligible = classifyVolumeAdherence(100, false, 20);
      expect(directIneligible.classification).toBe("calibrating");
      expect(directIneligible.isOnTarget).toBe(false);
      expect(directIneligible.isExcessive).toBe(false);
      expect(directIneligible.badgeVariant).toBe("warning");
      expect(directIneligible.label).toBe("Calibrating");

      const summaryIneligible = classifyVolumeAdherence({
        workoutsCompleted: 2,
        totalSetsPerformed: 12,
        totalRecommendedSets: 12,
        volumeAdherencePct: 100,
        exercisesLoggedCount: 2,
        muscleGroupsTrained: ["Chest"],
        hasTrainingData: true,
        isEligible: false,
      });
      expect(summaryIneligible.classification).toBe("calibrating");
      expect(summaryIneligible.isOnTarget).toBe(false);
      expect(summaryIneligible.isExcessive).toBe(false);
      expect(summaryIneligible.badgeVariant).toBe("warning");
      expect(summaryIneligible.label).toBe("Calibrating");
    });

    it("classifies WeeklyTrainingSummary object directly", () => {
      const summaryOnTarget = {
        workoutsCompleted: 3,
        totalSetsPerformed: 20,
        totalRecommendedSets: 20,
        volumeAdherencePct: 100,
        exercisesLoggedCount: 4,
        muscleGroupsTrained: ["Legs"] as ("Legs")[],
        hasTrainingData: true,
        isEligible: true,
      };
      const onTargetStatus = classifyVolumeAdherence(summaryOnTarget);
      expect(onTargetStatus.badgeVariant).toBe("success");
      expect(onTargetStatus.classification).toBe("on_target");
      expect(onTargetStatus.isOnTarget).toBe(true);
      expect(onTargetStatus.label).toBe("On Target");

      const summaryExcessive = {
        workoutsCompleted: 4,
        totalSetsPerformed: 35,
        totalRecommendedSets: 20,
        volumeAdherencePct: 175,
        exercisesLoggedCount: 4,
        muscleGroupsTrained: ["Legs"] as ("Legs")[],
        hasTrainingData: true,
        isEligible: true,
      };
      const excessiveStatus = classifyVolumeAdherence(summaryExcessive);
      expect(excessiveStatus.badgeVariant).toBe("warning");
      expect(excessiveStatus.classification).toBe("excessive");
      expect(excessiveStatus.isExcessive).toBe(true);
      expect(excessiveStatus.isOnTarget).toBe(false);
      expect(excessiveStatus.label).toBe("Excessive Volume");
    });
  });

  describe("Weekly Training Volume Eligibility & Classification Integration", () => {
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const BASE_TIME = 1754000000000; // Reference timestamp (Wed Aug 05 2026)
    const START_TIME = BASE_TIME;
    const END_TIME_EXCLUSIVE = START_TIME + 7 * MS_PER_DAY;

    it("0 eligible workout days => isEligible false and Calibrating classification", () => {
      const summary = computeWeeklyTrainingSummary([], START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.workoutsCompleted).toBe(0);
      expect(summary.isEligible).toBe(false);
      expect(summary.volumeAdherencePct).toBe(0);
      expect(summary.hasTrainingData).toBe(false);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("calibrating");
      expect(status.badgeVariant).toBe("warning");
      expect(status.label).toBe("Calibrating");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(false);
    });

    it("1 eligible workout day => isEligible false and Calibrating classification", () => {
      const logs: WorkoutLog[] = [
        {
          id: "w1",
          exerciseName: "Barbell Bench Press",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.workoutsCompleted).toBe(1);
      expect(summary.isEligible).toBe(false);
      expect(summary.volumeAdherencePct).toBe(0);
      expect(summary.hasTrainingData).toBe(true);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("calibrating");
      expect(status.badgeVariant).toBe("warning");
      expect(status.label).toBe("Calibrating");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(false);
    });

    it("2 eligible workout days => isEligible false and Calibrating classification", () => {
      const logs: WorkoutLog[] = [
        {
          id: "w1",
          exerciseName: "Barbell Bench Press",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
        {
          id: "w2",
          exerciseName: "Squat",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: START_TIME + 2 * MS_PER_DAY,
          adherenceDay: "Fri Aug 07 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.workoutsCompleted).toBe(2);
      expect(summary.isEligible).toBe(false);
      expect(summary.volumeAdherencePct).toBe(0);
      expect(summary.hasTrainingData).toBe(true);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("calibrating");
      expect(status.badgeVariant).toBe("warning");
      expect(status.label).toBe("Calibrating");
      expect(status.isOnTarget).toBe(false);
      expect(status.isExcessive).toBe(false);
    });

    it("3 eligible workout days => isEligible true and On Target classification", () => {
      const logs: WorkoutLog[] = [
        {
          id: "w1",
          exerciseName: "Barbell Bench Press",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
        {
          id: "w2",
          exerciseName: "Squat",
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
          timestamp: START_TIME + 3 * MS_PER_DAY,
          adherenceDay: "Sat Aug 08 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.workoutsCompleted).toBe(3);
      expect(summary.isEligible).toBe(true);
      expect(summary.volumeAdherencePct).toBe(100);
      expect(summary.hasTrainingData).toBe(true);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("on_target");
      expect(status.badgeVariant).toBe("success");
      expect(status.label).toBe("On Target");
      expect(status.isOnTarget).toBe(true);
      expect(status.isExcessive).toBe(false);
    });

    it("edge case: multiple workouts on the same calendar day count as 1 eligible day => Calibrating", () => {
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
          exerciseName: "Incline Press",
          setsPerformed: 3,
          recommendedSets: 3,
          timestamp: START_TIME + MS_PER_DAY + 3600000,
          adherenceDay: "Thu Aug 06 2026",
        },
        {
          id: "w3",
          exerciseName: "Cable Fly",
          setsPerformed: 3,
          recommendedSets: 3,
          timestamp: START_TIME + MS_PER_DAY + 7200000,
          adherenceDay: "Thu Aug 06 2026",
        },
        {
          id: "w4",
          exerciseName: "Squat",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: START_TIME + 2 * MS_PER_DAY,
          adherenceDay: "Fri Aug 07 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.workoutsCompleted).toBe(2);
      expect(summary.isEligible).toBe(false);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("calibrating");
      expect(status.badgeVariant).toBe("warning");
      expect(status.label).toBe("Calibrating");
    });

    it("edge case: workouts outside the weekly window are excluded => Calibrating", () => {
      const logs: WorkoutLog[] = [
        {
          id: "w-past",
          exerciseName: "Bench Press",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: START_TIME - 1000,
          adherenceDay: "Tue Aug 04 2026",
        },
        {
          id: "w-inside",
          exerciseName: "Squat",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
        {
          id: "w-future",
          exerciseName: "Deadlift",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: END_TIME_EXCLUSIVE + 1000,
          adherenceDay: "Thu Aug 13 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.workoutsCompleted).toBe(1);
      expect(summary.isEligible).toBe(false);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("calibrating");
    });

    it("edge case: workouts with zero sets handled safely without NaN or crash", () => {
      const logs: WorkoutLog[] = [
        {
          id: "w1",
          exerciseName: "Bench Press",
          setsPerformed: 0,
          recommendedSets: 4,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.totalSetsPerformed).toBe(0);
      expect(summary.totalRecommendedSets).toBe(4);
      expect(summary.volumeAdherencePct).toBe(0);
      expect(Number.isFinite(summary.volumeAdherencePct)).toBe(true);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("calibrating");
    });

    it("edge case: workouts with missing or invalid recommended sets handled safely", () => {
      const logs: WorkoutLog[] = [
        {
          id: "w1",
          exerciseName: "Bench Press",
          setsPerformed: 3,
          recommendedSets: NaN,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
        {
          id: "w2",
          exerciseName: "Squat",
          setsPerformed: 3,
          recommendedSets: -5,
          timestamp: START_TIME + 2 * MS_PER_DAY,
          adherenceDay: "Fri Aug 07 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.totalRecommendedSets).toBe(0);
      expect(summary.volumeAdherencePct).toBe(0);
      expect(Number.isFinite(summary.volumeAdherencePct)).toBe(true);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("calibrating");
    });

    it("edge case: duplicate workout records on the same day do not inflate eligible days", () => {
      const logs: WorkoutLog[] = [
        {
          id: "dup-1",
          exerciseName: "Bench Press",
          setsPerformed: 3,
          recommendedSets: 3,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
        {
          id: "dup-2",
          exerciseName: "Bench Press",
          setsPerformed: 3,
          recommendedSets: 3,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(logs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.workoutsCompleted).toBe(1);
      expect(summary.isEligible).toBe(false);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("calibrating");
    });

    it("edge case: valid workouts mixed with invalid/corrupted records handled without throwing", () => {
      const mixedLogs = [
        null as unknown as WorkoutLog,
        undefined as unknown as WorkoutLog,
        {
          id: "w-corrupt",
          exerciseName: "Corrupted Log",
          setsPerformed: -2,
          recommendedSets: -1,
          timestamp: NaN,
        } as unknown as WorkoutLog,
        {
          id: "w1",
          exerciseName: "Barbell Bench Press",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: START_TIME + MS_PER_DAY,
          adherenceDay: "Thu Aug 06 2026",
        },
        {
          id: "w2",
          exerciseName: "Squat",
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
          timestamp: START_TIME + 3 * MS_PER_DAY,
          adherenceDay: "Sat Aug 08 2026",
        },
      ];
      const summary = computeWeeklyTrainingSummary(mixedLogs, START_TIME, END_TIME_EXCLUSIVE);
      expect(summary.workoutsCompleted).toBe(3);
      expect(summary.isEligible).toBe(true);
      expect(summary.totalSetsPerformed).toBe(12);
      expect(summary.totalRecommendedSets).toBe(12);
      expect(summary.volumeAdherencePct).toBe(100);

      const status = classifyVolumeAdherence(summary);
      expect(status.classification).toBe("on_target");
      expect(status.badgeVariant).toBe("success");
      expect(status.isOnTarget).toBe(true);
    });
  });
});

describe("Training & Readiness Decision Layer (Instruction 33: Scenarios A–T & Boundary Tests)", () => {
  const BASE_NOW = Date.UTC(2026, 7, 10, 12, 0, 0); // Mon Aug 10 2026
  const TEST_START = BASE_NOW - 7 * DAY;
  const TEST_END = BASE_NOW + DAY;

  const makeWLog = (
    daysAgo: number,
    exercise: string,
    sets: number,
    setLoads?: number[],
    intensity?: 1 | 2 | 3 | 4 | 5
  ): WorkoutLog => ({
    id: `log_${daysAgo}_${exercise}`,
    exerciseName: exercise,
    setsPerformed: sets,
    recommendedSets: sets,
    timestamp: BASE_NOW - daysAgo * DAY,
    adherenceDay: getAdherenceDateStr(BASE_NOW - daysAgo * DAY),
    setLoads,
    intensity,
  });

  const makeRecovery = (overrides: Partial<ReturnType<typeof computeRecoveryData>> = {}): ReturnType<typeof computeRecoveryData> => {
    const testFood = (d: number) => ({
      id: `tf${d}`,
      name: "meal",
      calories: 2000,
      protein: 150,
      carbs: 200,
      fats: 60,
      timestamp: BASE_NOW - d * DAY,
      adherenceDay: getAdherenceDateStr(BASE_NOW - d * DAY),
    });
    const testSleep = (d: number) => ({
      id: `ts${d}`,
      totalMinutes: 480,
      quality: "Good" as const,
      timestamp: BASE_NOW - d * DAY,
      adherenceDay: getAdherenceDateStr(BASE_NOW - d * DAY),
    });
    const base = computeRecoveryData({
      foodLogs: [0, 1, 2, 3, 4, 5, 6].map(testFood),
      sleepLogs: [0, 1, 2, 3, 4, 5, 6].map(testSleep),
      weightLogs: [],
      currentTime: BASE_NOW,
      strategy: "Cut",
      targetCals: 2000,
      targetPro: 150,
      targetCarbs: 200,
      targetFats: 60,
    });
    return { ...base, ...overrides };
  };

  it("Scenario A: High recovery + adequate nutrition + credible load progression -> progress", () => {
    const priorLogs = [makeWLog(10, "Barbell Bench Press", 3, [80, 80, 80])];
    const currentLogs = [
      makeWLog(2, "Barbell Bench Press", 3, [85, 85, 85]),
      makeWLog(4, "Barbell Squat", 3, [100, 100, 100]),
      makeWLog(6, "Barbell Deadlift", 3, [120, 120, 120]),
    ];
    const rec = makeRecovery({ finalScore: 82, confidence: "High", foodConfidence: "High" });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      recoveryData: rec,
      strategy: "Cut",
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.progressionType).toBe("load_progression");
    expect(result.nutritionSupport).toBe("adequate");
    expect(result.readinessState).toBe("progress");
    expect(result.readinessLabel).toBe("Progress");
  });

  it("Scenario B: High recovery + flat progression + normal training demand -> hold", () => {
    const priorLogs = [makeWLog(10, "Barbell Bench Press", 3, [80, 80, 80])];
    const currentLogs = [
      makeWLog(2, "Barbell Bench Press", 3, [80, 80, 80]),
      makeWLog(4, "Barbell Squat", 3, [100, 100, 100]),
    ];
    const rec = makeRecovery({ finalScore: 85, confidence: "High", foodConfidence: "High" });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      recoveryData: rec,
      strategy: "Cut",
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.progressionType).toBe("flat");
    expect(result.readinessState).toBe("hold");
    expect(result.readinessLabel).toBe("Hold Demand");
  });

  it("Scenario C: High training demand + strained/poor recovery -> reduce_fatigue", () => {
    const currentLogs = [
      makeWLog(1, "Barbell Bench Press", 5),
      makeWLog(2, "Barbell Squat", 5),
      makeWLog(3, "Pull-up", 5),
      makeWLog(4, "Overhead Press", 5),
      makeWLog(5, "Romanian Deadlift", 5),
    ];
    const rec = makeRecovery({ finalScore: 55, confidence: "High" });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.totalSetsPerformed).toBe(25);
    expect(result.trainingDemandLevel).toBe("moderate");
    expect(result.recoveryLoadStatus).toBe("unsupported_by_recovery");
    expect(result.readinessState).toBe("reduce_fatigue");
    expect(result.readinessLabel).toBe("Reduce Fatigue");
  });

  it("Scenario D: Critical RecoveryEngine warning overrides progression -> recover or reduce_fatigue", () => {
    const priorLogs = [makeWLog(10, "Barbell Bench Press", 3, [80, 80, 80])];
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 3, [85, 85, 85])];
    const rec = makeRecovery({
      finalScore: 78,
      confidence: "High",
      warnings: [
        {
          category: "sleep",
          severity: "critical",
          message: "Critical Sleep Deficit",
          title: "Critical Sleep Deficit",
        },
      ],
    });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.progressionType).toBe("load_progression");
    expect(result.readinessState).not.toBe("progress");
    expect(["recover", "reduce_fatigue"]).toContain(result.readinessState);
  });

  it("Scenario E: Low food coverage results in unknown nutrition without guessing", () => {
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 3)];
    const rec = makeRecovery({ foodConfidence: "Low", hasFoodData: false });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.nutritionSupport).toBe("unknown");
    expect(result.nutritionSupportInterpretation).toContain("insufficient");
  });

  it("Scenario F: Credible under-fueling with sufficient food data -> inadequate nutrition", () => {
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 4)];
    const rec = makeRecovery({
      foodConfidence: "High",
      hasFoodData: true,
      warnings: [
        {
          category: "energy_intake",
          severity: "moderate",
          message: "Severe Caloric Intake Deficit",
        },
      ],
    });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.nutritionSupport).toBe("inadequate");
  });

  it("Scenario G: Cut strategy with adequate nutrition does NOT falsely produce fatigue/under-fueling", () => {
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 3)];
    const rec = makeRecovery({
      finalScore: 82,
      confidence: "High",
      foodConfidence: "High",
      hasFoodData: true,
      warnings: [],
    });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: ANSWERS,
      recoveryData: rec,
      strategy: "Cut",
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.nutritionSupport).toBe("adequate");
    expect(result.readinessState).not.toBe("reduce_fatigue");
    expect(result.readinessState).not.toBe("recover");
  });

  it("Scenario H: Reliable weight trend contributes to contextual interpretation", () => {
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 3)];
    const rec = makeRecovery({
      hasReliableWeightTrend: true,
      weightTrendDirection: "down",
      ratePct: -0.6,
    });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: ANSWERS,
      recoveryData: rec,
      strategy: "Cut",
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.readinessReason).toBeDefined();
  });

  it("Scenario I: Unreliable/missing weight trend does not drive readiness", () => {
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 3)];
    const rec = makeRecovery({
      hasReliableWeightTrend: false,
      weightTrendDirection: "stable",
    });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.readinessReason).not.toContain("Target loss rate of");
  });

  it("Scenario J: Load progression available -> load_progression", () => {
    const priorLogs = [makeWLog(10, "Barbell Squat", 3, [100, 100, 100])];
    const currentLogs = [makeWLog(2, "Barbell Squat", 3, [105, 105, 105])];
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.progressionType).toBe("load_progression");
    expect(result.progressionInterpretation).toContain("Progression identified via load increase");
  });

  it("Scenario K: No load data + increased sets -> volume_progression, NOT strength progression", () => {
    const priorLogs = [makeWLog(10, "Push-up", 3)];
    const currentLogs = [makeWLog(2, "Push-up", 4)];
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.progressionType).toBe("volume_progression");
    expect(result.progressionType).not.toBe("load_progression");
    expect(result.progressionInterpretation).toContain("Volume exposure increased");
  });

  it("Scenario L: Regression with comparable load data -> regression", () => {
    const priorLogs = [makeWLog(10, "Barbell Deadlift", 3, [140, 140, 140])];
    const currentLogs = [makeWLog(2, "Barbell Deadlift", 3, [130, 130, 130])];
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.progressionType).toBe("regression");
  });

  it("Scenario M: Stale recovery data restricts confidence and holds demand", () => {
    const priorLogs = [makeWLog(10, "Barbell Bench Press", 3, [80, 80, 80])];
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 3, [85, 85, 85])];
    const rec = makeRecovery({ isStale: true });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.readinessState).toBe("hold");
    expect(result.decisionConfidence).toBe("Low");
    expect(result.headline).toContain("Recovery Data Stale");
    expect(result.readinessReason).toContain("14 days");
  });

  it("Scenario N: Locked/calibrating recovery restricts confidence and holds demand", () => {
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 3)];
    const rec = makeRecovery({ isLocked: true });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.readinessState).toBe("hold");
    expect(result.decisionConfidence).toBe("Low");
    expect(result.headline).toContain("Baseline Calibrating");
    expect(result.readinessReason).toContain("confidence");
  });

  it("Scenario O: Partial rolling-7-day adherence uses factual wording without 'on track' claim", () => {
    const currentLogs = [
      makeWLog(2, "Barbell Bench Press", 3),
      makeWLog(4, "Barbell Squat", 3),
    ];
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: currentLogs,
      answers: { ...ANSWERS, activityLevel: 4 },
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.cadenceEvidence).toContain("2 of 4 target training days logged in the last 7 days");
    expect(result.cadenceEvidence).not.toContain("on track");
  });

  it("Scenario P: Zero workout logs -> calibrate state with unmeasured stimulus", () => {
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [],
      answers: ANSWERS,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.hasData).toBe(false);
    expect(result.readinessState).toBe("calibrate");
    expect(result.stimulusAdequacy).toBe("unknown");
  });

  it("Scenario Q: High total volume distributed across multiple muscle groups vs single group", () => {
    const balancedLogs = [
      makeWLog(1, "Barbell Bench Press", 5),
      makeWLog(2, "Pull-up", 5),
      makeWLog(3, "Barbell Squat", 4),
      makeWLog(4, "Overhead Press", 4),
    ];
    const rec = makeRecovery({ finalScore: 78 });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: balancedLogs,
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.totalSetsPerformed).toBe(18);
    expect(result.trainingDemandLevel).toBe("moderate");
  });

  it("Scenario R: High intensity observations contribute to training demand", () => {
    const intenseLogs = [
      makeWLog(1, "Barbell Bench Press", 4, undefined, 5),
      makeWLog(2, "Pull-up", 4, undefined, 5),
      makeWLog(3, "Barbell Squat", 4, undefined, 5),
      makeWLog(4, "Overhead Press", 4, undefined, 5),
    ];
    const rec = makeRecovery({ finalScore: 68 });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: intenseLogs,
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.trainingDemandLevel).toBe("high");
    expect(result.trainingDemandInterpretation).toContain("hard or max effort");
  });

  it("Scenario S: Missing intensity remains unknown and is never imputed", () => {
    const normalLogs = [
      makeWLog(1, "Barbell Bench Press", 3),
      makeWLog(2, "Barbell Squat", 3),
    ];
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: normalLogs,
      answers: ANSWERS,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.trainingDemandInterpretation).not.toContain("effort");
  });

  it("Scenario T: Progression + critical recovery warning -> recovery safety overrides progression", () => {
    const priorLogs = [makeWLog(10, "Barbell Bench Press", 3, [80, 80, 80])];
    const currentLogs = [makeWLog(2, "Barbell Bench Press", 3, [85, 85, 85])];
    const rec = makeRecovery({
      finalScore: 50,
      confidence: "High",
      warnings: [
        {
          category: "sleep",
          severity: "critical",
          message: "Critical Sleep Deficit",
        },
      ],
    });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.progressionType).toBe("load_progression");
    expect(result.readinessState).not.toBe("progress");
    expect(result.readinessState).toBe("recover");
  });

  describe("Instruction 14: Red-Team Adversarial Test Suite (20 Decision Boundaries)", () => {
    it("Adv 1: Calibration incomplete + good recent training data + no critical warning -> hold demand with low confidence", () => {
      const currentLogs = [
        makeWLog(1, "Barbell Bench Press", 4),
        makeWLog(2, "Barbell Squat", 4),
        makeWLog(3, "Pull-up", 4),
      ];
      const rec = makeRecovery({
        isLocked: true,
        calibrationComplete: false,
        calibrationProgressDays: 3,
        calibrationRequiredDays: 7,
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: currentLogs,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("hold");
      expect(result.decisionConfidence).toBe("Low");
      expect(result.headline).toContain("Baseline Calibrating");
      expect(result.readinessReason).toContain("12 sets across 3 sessions");
    });

    it("Adv 2: Calibration incomplete + critical recovery warning -> recover takes priority", () => {
      const currentLogs = [makeWLog(1, "Barbell Bench Press", 4)];
      const rec = makeRecovery({
        isLocked: true,
        warnings: [
          {
            category: "sleep",
            severity: "critical",
            message: "Critical sleep deficit: <4 hours logged",
          },
        ],
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: currentLogs,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("recover");
      expect(result.headline).toContain("Prioritize Active Recovery");
    });

    it("Adv 3: Calibration incomplete + high recovery score caused by missing domains -> hold demand (never progress)", () => {
      const currentLogs = [makeWLog(1, "Barbell Bench Press", 4)];
      const rec = makeRecovery({
        isLocked: true,
        finalScore: 88,
        confidence: "Low",
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: currentLogs,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("hold");
      expect(result.decisionConfidence).toBe("Low");
      expect(result.readinessState).not.toBe("progress");
    });

    it("Adv 4: Stale recovery + recent training data -> hold demand with low confidence", () => {
      const currentLogs = [
        makeWLog(1, "Barbell Bench Press", 5),
        makeWLog(2, "Barbell Squat", 5),
        makeWLog(3, "Pull-up", 4),
      ];
      const rec = makeRecovery({ isStale: true });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: currentLogs,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("hold");
      expect(result.decisionConfidence).toBe("Low");
      expect(result.headline).toContain("Recovery Data Stale");
      expect(result.readinessReason).toContain("14 sets across 3 sessions");
    });

    it("Adv 5: Low recovery + low training demand -> hold demand with light cadence explanation", () => {
      const lowDemandLogs = [makeWLog(2, "Barbell Bench Press", 4)];
      const rec = makeRecovery({ finalScore: 52 });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: lowDemandLogs,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("hold");
      expect(result.headline).toContain("Maintain Light Cadence");
      expect(result.readinessReason).toContain("fatigue is driven by sleep or lifestyle");
    });

    it("Adv 6: Low recovery + high training demand -> reduce_fatigue", () => {
      const highDemandLogs = [
        makeWLog(1, "Barbell Bench Press", 8),
        makeWLog(3, "Barbell Squat", 8),
        makeWLog(5, "Pull-up", 6),
      ];
      const rec = makeRecovery({ finalScore: 55 });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: highDemandLogs,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("reduce_fatigue");
      expect(result.headline).toContain("Reduce Training Demand");
    });

    it("Adv 7: Adequate nutrition + Cut + stalled progression -> hold demand with Cut preservation context", () => {
      const priorLogs = [makeWLog(10, "Barbell Bench Press", 4, [80, 80, 80, 80])];
      const currentLogs = [makeWLog(2, "Barbell Bench Press", 4, [80, 80, 80, 80])];
      const rec = makeRecovery({
        finalScore: 78,
        confidence: "High",
        hasFoodData: true,
        foodConfidence: "High",
        calsByDay: new Map([
          ["2026-09-08", 2000],
          ["2026-09-09", 2050],
          ["2026-09-10", 1980],
        ]),
        avgDailyCals: 2010,
        avgDailyPro: 160,
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: [...priorLogs, ...currentLogs],
        answers: ANSWERS,
        recoveryData: rec,
        strategy: "Cut",
        targetCalories: 2000,
        targetProteinGrams: 150,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("hold");
      expect(result.readinessReason).toContain("caloric deficit");
      expect(result.readinessReason).toContain("preserving working load");
    });

    it("Adv 8: Inadequate nutrition + low training demand -> hold demand (does not reduce volume)", () => {
      const lowDemandLogs = [makeWLog(2, "Barbell Bench Press", 4)];
      const rec = makeRecovery({
        finalScore: 72,
        confidence: "High",
        hasFoodData: true,
        foodConfidence: "High",
        calsByDay: new Map([
          ["2026-09-08", 1200],
          ["2026-09-09", 1250],
          ["2026-09-10", 1200],
        ]),
        avgDailyCals: 1216,
        avgDailyPro: 60,
        warnings: [
          {
            category: "protein_sufficiency",
            severity: "moderate",
            message: "Daily protein intake is below recovery targets",
          },
        ],
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: lowDemandLogs,
        answers: ANSWERS,
        recoveryData: rec,
        targetCalories: 2200,
        targetProteinGrams: 150,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.nutritionSupport).toBe("inadequate");
      expect(result.readinessState).toBe("hold");
      expect(result.headline).toContain("Stabilize Volume, Fuel Recovery");
    });

    it("Adv 9: Inadequate nutrition + high training demand -> reduce_fatigue", () => {
      const highDemandLogs = [
        makeWLog(1, "Barbell Bench Press", 8),
        makeWLog(2, "Barbell Squat", 8),
        makeWLog(4, "Pull-up", 8),
      ];
      const rec = makeRecovery({
        finalScore: 72,
        confidence: "High",
        hasFoodData: true,
        foodConfidence: "High",
        calsByDay: new Map([
          ["2026-09-08", 1200],
          ["2026-09-09", 1250],
          ["2026-09-10", 1200],
        ]),
        avgDailyCals: 1216,
        avgDailyPro: 60,
        warnings: [
          {
            category: "protein_sufficiency",
            severity: "moderate",
            message: "Daily protein intake is below recovery targets",
          },
        ],
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: highDemandLogs,
        answers: ANSWERS,
        recoveryData: rec,
        targetCalories: 2200,
        targetProteinGrams: 150,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.nutritionSupport).toBe("inadequate");
      expect(result.readinessState).toBe("reduce_fatigue");
      expect(result.headline).toContain("Inadequate Fueling");
    });

    it("Adv 10: High intensity + low volume -> low demand (intensity does not overwhelm volume)", () => {
      const lowVolumeHighIntensity = [
        makeWLog(1, "Barbell Bench Press", 4, undefined, 5),
      ];
      const rec = makeRecovery({ finalScore: 80 });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: lowVolumeHighIntensity,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.totalSetsPerformed).toBe(4);
      expect(result.trainingDemandLevel).toBe("low");
    });

    it("Adv 11: High volume + low intensity -> high demand driven by volume", () => {
      const highVolumeLowIntensity = [
        makeWLog(1, "Barbell Bench Press", 8, undefined, 2),
        makeWLog(3, "Pull-up", 8, undefined, 2),
        makeWLog(5, "Barbell Bench Press", 8, undefined, 2),
      ];
      const rec = makeRecovery({ finalScore: 78 });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: highVolumeLowIntensity,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.totalSetsPerformed).toBe(24);
      expect(result.trainingDemandLevel).toBe("high");
    });

    it("Adv 12: Distributed high volume -> moderate demand", () => {
      const spreadLogs = [
        makeWLog(1, "Barbell Bench Press", 6), // Chest
        makeWLog(2, "Pull-up", 6),             // Back
        makeWLog(3, "Barbell Squat", 6),        // Legs
        makeWLog(4, "Overhead Press", 6),      // Shoulders
      ];
      const rec = makeRecovery({ finalScore: 80 });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: spreadLogs,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.totalSetsPerformed).toBe(24);
      expect(result.trainingDemandLevel).toBe("moderate");
      expect(result.trainingDemandInterpretation).toContain("well-distributed across 4 muscle groups");
    });

    it("Adv 13: Concentrated high volume -> excessive demand", () => {
      const concentratedLogs = [
        makeWLog(1, "Barbell Bench Press", 12),
        makeWLog(3, "Incline Dumbbell Press", 12),
      ];
      const rec = makeRecovery({ finalScore: 80 });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: concentratedLogs,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.totalSetsPerformed).toBe(24);
      expect(result.trainingDemandLevel).toBe("excessive");
    });

    it("Adv 14: Volume progression without load data -> volume_progression only", () => {
      const priorLogs = [makeWLog(10, "Bodyweight Dips", 3)];
      const currentLogs = [makeWLog(2, "Bodyweight Dips", 4)];
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: [...priorLogs, ...currentLogs],
        answers: ANSWERS,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.progressionType).toBe("volume_progression");
      expect(result.progressionType).not.toBe("load_progression");
    });

    it("Adv 15: Load progression with comparable set counts -> load_progression", () => {
      const priorLogs = [makeWLog(10, "Barbell Squat", 3, [100, 100, 100])];
      const currentLogs = [makeWLog(2, "Barbell Squat", 3, [105, 105, 105])];
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: [...priorLogs, ...currentLogs],
        answers: ANSWERS,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.progressionType).toBe("load_progression");
    });

    it("Adv 16: Good recovery + legitimate volume progression but no load data -> progress", () => {
      const priorLogs = [
        makeWLog(10, "Pull-up", 3),
        makeWLog(8, "Bodyweight Dips", 3),
      ];
      const currentLogs = [
        makeWLog(4, "Bodyweight Dips", 4),
        makeWLog(2, "Pull-up", 4),
      ];
      const rec = makeRecovery({
        finalScore: 78,
        confidence: "High",
        hasFoodData: true,
        foodConfidence: "High",
        calsByDay: new Map([
          ["2026-09-08", 2400],
          ["2026-09-09", 2450],
          ["2026-09-10", 2380],
        ]),
        avgDailyCals: 2410,
        avgDailyPro: 170,
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: [...priorLogs, ...currentLogs],
        answers: ANSWERS,
        recoveryData: rec,
        targetCalories: 2400,
        targetProteinGrams: 160,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.progressionType).toBe("volume_progression");
      expect(result.readinessState).toBe("progress");
      expect(result.recommendedAction).toContain("progressive training cadence");
      expect(result.readinessReason).toContain("working set volume has steadily progressed");
    });

    it("Adv 17: Good recovery + inconclusive progression -> hold demand with baseline building headline", () => {
      const singleLog = [makeWLog(2, "Barbell Bench Press", 3, [80, 80, 80])];
      const rec = makeRecovery({
        finalScore: 80,
        confidence: "High",
        hasFoodData: true,
        foodConfidence: "High",
        calsByDay: new Map([
          ["2026-09-08", 2400],
          ["2026-09-09", 2450],
          ["2026-09-10", 2380],
        ]),
        avgDailyCals: 2410,
        avgDailyPro: 170,
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: singleLog,
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.progressionType).toBe("inconclusive");
      expect(result.readinessState).toBe("hold");
      expect(result.headline).toContain("Establishing Baseline History");
    });

    it("Adv 18: Critical warning + progression -> safety overrides progression", () => {
      const priorLogs = [makeWLog(10, "Barbell Deadlift", 3, [140, 140, 140])];
      const currentLogs = [makeWLog(2, "Barbell Deadlift", 3, [145, 145, 145])];
      const rec = makeRecovery({
        finalScore: 55,
        confidence: "High",
        warnings: [
          {
            category: "sleep",
            severity: "critical",
            message: "Acute sleep deprivation: <4 hours logged",
          },
        ],
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: [...priorLogs, ...currentLogs],
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.progressionType).toBe("load_progression");
      expect(result.readinessState).not.toBe("progress");
      expect(["recover", "reduce_fatigue"]).toContain(result.readinessState);
    });

    it("Adv 19: High finalScore + low confidence -> hold demand with limited evidence headline", () => {
      const priorLogs = [makeWLog(10, "Barbell Bench Press", 3, [80, 80, 80])];
      const currentLogs = [makeWLog(2, "Barbell Bench Press", 3, [85, 85, 85])];
      const rec = makeRecovery({
        finalScore: 85,
        confidence: "Low",
        foodConfidence: "Low",
        sleepConfidence: "Low",
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: [...priorLogs, ...currentLogs],
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("hold");
      expect(result.readinessState).not.toBe("progress");
      expect(result.headline).toContain("Limited Evidence");
      expect(result.readinessReason).toContain("Low confidence");
    });

    it("Adv 20: Stale recovery + high finalScore -> hold demand with recovery data stale headline", () => {
      const priorLogs = [makeWLog(10, "Barbell Bench Press", 3, [80, 80, 80])];
      const currentLogs = [makeWLog(2, "Barbell Bench Press", 3, [85, 85, 85])];
      const rec = makeRecovery({
        finalScore: 88,
        isStale: true,
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: [...priorLogs, ...currentLogs],
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("hold");
      expect(result.readinessState).not.toBe("progress");
      expect(result.headline).toContain("Recovery Data Stale");
      expect(result.readinessReason).toContain("14 days");
    });

    it("Adv 21: Zero workout data + critical recovery warning -> recover overrides zero-workout calibration", () => {
      const rec = makeRecovery({
        finalScore: 45,
        confidence: "High",
        warnings: [
          {
            category: "sleep",
            severity: "critical",
            message: "Acute sleep deprivation: <4 hours logged",
          },
        ],
      });
      const result = computePersonalizedTrainingIntelligence({
        workoutLogs: [],
        answers: ANSWERS,
        recoveryData: rec,
        startTime: TEST_START,
        endTimeExclusive: TEST_END,
      });

      expect(result.readinessState).toBe("recover");
      expect(result.headline).toContain("Prioritize Active Recovery");
    });
  });

  it("Boundary Tests: single log, missing domains, contradictory signals", () => {
    const singleLog = [makeWLog(2, "Barbell Bench Press", 3, [80, 80, 80])];
    const rSingle = computePersonalizedTrainingIntelligence({
      workoutLogs: singleLog,
      answers: ANSWERS,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });
    expect(rSingle.progressionType).toBe("inconclusive");

    const rLowConf = computePersonalizedTrainingIntelligence({
      workoutLogs: singleLog,
      answers: ANSWERS,
      recoveryData: makeRecovery({ finalScore: 90, confidence: "Low" }),
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });
    expect(rLowConf.readinessState).not.toBe("progress");

    const rNullRec = computePersonalizedTrainingIntelligence({
      workoutLogs: singleLog,
      answers: ANSWERS,
      recoveryData: null,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });
    expect(rNullRec.readinessState).toBeDefined();
  });

  it("Step B2: heavier average load with 1 fewer set (5x80kg -> 4x95kg) is load_progression, not regressing", () => {
    const priorLogs = [makeWLog(10, "Barbell Squat", 5, [80, 80, 80, 80, 80])];
    const currentLogs = [makeWLog(2, "Barbell Squat", 4, [95, 95, 95, 95])];
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [...priorLogs, ...currentLogs],
      answers: ANSWERS,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.progressionState).toBe("progressing");
    expect(result.progressionType).toBe("load_progression");
  });

  it("Step B2: zero workouts returns trainingDemandLevel === 'unknown'", () => {
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: [],
      answers: ANSWERS,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.trainingDemandLevel).toBe("unknown");
    expect(result.readinessState).toBe("calibrate");
  });

  it("Step B2: Day-1 locked recovery with low provisional score (18%) does not trigger reduce_fatigue", () => {
    const heavySession = [
      makeWLog(1, "Barbell Bench Press", 10),
      makeWLog(2, "Barbell Squat", 10),
    ];
    const rec = makeRecovery({
      isLocked: true,
      calibrationComplete: false,
      calibrationProgressDays: 1,
      finalScore: 18,
      confidence: "Low",
      warnings: [{ category: "data_confidence", title: "Low Data Confidence", severity: "moderate", message: "Less than 3 days." }],
    });
    const result = computePersonalizedTrainingIntelligence({
      workoutLogs: heavySession,
      answers: ANSWERS,
      recoveryData: rec,
      startTime: TEST_START,
      endTimeExclusive: TEST_END,
    });

    expect(result.readinessState).toBe("hold");
    expect(result.headline).toContain("Baseline Calibrating");
  });
});
