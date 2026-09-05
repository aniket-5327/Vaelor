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
import { FoodLog, OnboardingAnswers, SleepLog } from "../types";
import { computeRecoveryData } from "./recoveryEngine";
import { getAdherenceDateStr } from "./timeTracker";
import { computeRecommendedSets } from "./trainingEngine";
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
});
