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
