import { describe, it, expect, beforeEach } from "vitest";
import { FoodLog, SleepLog, WeightLog } from "../types";
import { getAdherenceDateStr } from "./timeTracker";
import { computeCalibration, computeRecoveryData, computeTopActionFacts, computeAdaptiveTargetReview, getRecoveryPresentationState } from "./recoveryEngine";
import { installFakeLocalStorage } from "../test/fakeLocalStorage";
import { createHealthDataConsentRecord, saveHealthDataConsent } from "./consent";

const NOW = Date.UTC(2026, 7, 5, 12, 0, 0);   // midday — clear of the 4:30 AM rollover
const DAY = 24 * 60 * 60 * 1000;
const dayStr = (d: number) => getAdherenceDateStr(NOW - d * DAY);

/** `d` is days ago: 0 = today, 6 = six days ago. */
const sleep = (d: number, mins: number): SleepLog => ({
  id: `s${d}`, totalMinutes: mins, quality: "Good",
  timestamp: NOW - d * DAY, adherenceDay: dayStr(d),
});
const food = (d: number, cals: number, pro: number, carbs: number, fats: number): FoodLog => ({
  id: `f${d}`, name: "meal", calories: cals, protein: pro, carbs: carbs, fats: fats,
  timestamp: NOW - d * DAY, adherenceDay: dayStr(d),
});
const weigh = (d: number, kg: number): WeightLog => ({
  id: `w${d}`, weight: kg, timestamp: NOW - d * DAY, adherenceDay: dayStr(d),
});

const TARGETS = { targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60 };
const run = (foodLogs: FoodLog[], sleepLogs: SleepLog[], weightLogs: WeightLog[], strategy = "Cut") =>
  computeRecoveryData({ foodLogs, sleepLogs, weightLogs, currentTime: NOW, strategy, ...TARGETS });

/** A day that is perfectly on target for every macro. */
const perfectFood = (d: number) => food(d, 2000, 150, 200, 60);
const DAYS7 = [0, 1, 2, 3, 4, 5, 6];

describe("recoveryEngine", () => {
  beforeEach(() => {
    installFakeLocalStorage();
    saveHealthDataConsent(createHealthDataConsentRecord(true));
  });

  describe("Group 1 — the four factor scores and the renormalised final score", () => {
    it("7 days perfect sleep + 7 days perfect food", () => {
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), []);
      expect(result.sleepScore).toBe(100);
      expect(result.nutritionScore).toBe(100);
      expect(result.consistencyScore).toBe(100);
      expect(result.weightTrendScore).toBe(50);
      expect(result.finalScore).toBe(93);
      expect(result.confidence).toBe("High");
    });

    it("7 days perfect sleep, NO food", () => {
      const result = run([], DAYS7.map(d => sleep(d, 480)), []);
      expect(result.sleepScore).toBe(100);
      expect(result.nutritionScore).toBe(0);
      expect(result.consistencyScore).toBe(0);
      expect(result.weightTrendScore).toBe(50);
      expect(result.finalScore).toBe(61);
      expect(result.confidence).toBe("Low");
    });

    it("7 days perfect food, NO sleep", () => {
      const result = run(DAYS7.map(perfectFood), [], []);
      expect(result.sleepScore).toBe(0);
      expect(result.nutritionScore).toBe(100);
      expect(result.consistencyScore).toBe(0);
      expect(result.weightTrendScore).toBe(50);
      expect(result.finalScore).toBe(58);
      expect(result.confidence).toBe("Low");
    });

    it("nothing logged at all", () => {
      const result = run([], [], []);
      expect(result.sleepScore).toBe(0);
      expect(result.nutritionScore).toBe(0);
      expect(result.consistencyScore).toBe(0);
      expect(result.weightTrendScore).toBe(50);
      expect(result.hasScoreableFactor).toBe(false);
      expect(result.finalScore).toBe(0);
      expect(result.confidence).toBe("Low");
      expect(result.hasData).toBe(false);
      expect(result.isStale).toBe(false);
    });
  });

  describe("Group 2 — confidence tiers and the low-confidence warning", () => {
    const fixtures = [
      { n: 2, confidence: "Low", sleepRaw: 100, final: 78, warning: true },
      { n: 3, confidence: "Medium", sleepRaw: 100, final: 81, warning: false },
      { n: 4, confidence: "Medium", sleepRaw: 100, final: 84, warning: false },
      { n: 5, confidence: "High", sleepRaw: 100, final: 87, warning: false },
    ] as const;

    for (const { n, confidence, sleepRaw, final, warning } of fixtures) {
      it(`n = ${n}`, () => {
        const days = Array.from({ length: n }, (_, i) => i);
        const result = run(days.map(perfectFood), days.map(d => sleep(d, 480)), []);
        expect(result.confidence).toBe(confidence);
        expect(result.sleepScoreRaw).toBeCloseTo(sleepRaw, 4);
        expect(result.finalScore).toBe(final);
        
        const lowConfWarn = result.warnings.find(w => w.message.includes("Low Data Confidence"));
        if (warning) {
          expect(lowConfWarn).toBeDefined();
          expect(lowConfWarn?.message).toBe("Low Data Confidence: Less than 3 days of sleep or food logs recorded in the last week. Recovery score may not fully reflect current physiological state.");
          expect(lowConfWarn?.severity).toBe("moderate");
        } else {
          expect(lowConfWarn).toBeUndefined();
        }
      });
    }
  });

  describe("Group 3 — sleep tiers, at the exact minute boundaries", () => {
    const fixtures = [
      [480, 100, 100, 8],
      [479, 85, 85, 7.983333333333333],
      [420, 85, 85, 7],
      [419, 60, 60, 6.983333333333333],
      [360, 60, 60, 6],
      [359, 30, 30, 5.983333333333333],
      [300, 30, 30, 5],
      [299, 10, 10, 4.983333333333333],
    ] as const;

    for (const [minutes, raw, score, avgHrs] of fixtures) {
      it(`sleep ${minutes} minutes`, () => {
        const result = run([perfectFood(0)], [sleep(0, minutes)], []);
        expect(result.sleepScoreRaw).toBeCloseTo(raw, 4);
        expect(result.sleepScore).toBe(score);
        expect(result.avgSleepHours).toBeCloseTo(avgHrs, 4);
      });
    }
  });

  describe("Group 4 — calorie tiers, at the exact percentage boundaries", () => {
    const fixtures = [
      [2000, 100, 100],
      [2080, 100, 100],
      [2081, 90, 90],
      [2160, 90, 90],
      [2161, 76, 76],
      [2320, 76, 76],
      [2321, 64, 64],
      [2500, 64, 64],
    ] as const;

    for (const [cals, raw, score] of fixtures) {
      it(`calories ${cals}`, () => {
        const result = run([food(0, cals, 150, 200, 60)], [sleep(0, 480)], []);
        expect(result.nutritionScoreRaw).toBeCloseTo(raw, 4);
        expect(result.nutritionScore).toBe(score);
      });
    }
  });

  describe("Group 5 — weight trend", () => {
    it("A real trend", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 79.7), weigh(2, 79.4), weigh(0, 79.1)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      
      expect(result.hasReliableWeightTrend).toBe(true);
      expect(result.weeklyWeightDelta).toBeCloseTo(-1.050000000000005, 4);
      expect(result.ratePct).toBeCloseTo(-1.3274336283185906, 4);
      expect(result.weightTrendDirection).toBe("down");
      expect(result.weightTrendScore).toBe(40);
      expect(result.finalScore).toBe(91);

      const excessWarn = result.warnings.find(w => w.message.includes("excessive rate"));
      expect(excessWarn).toBeDefined();
      expect(excessWarn?.message).toBe("Weight is changing at an excessive rate (-1.1 kg/week, 1.3% bodyweight/week).");
      expect(excessWarn?.severity).toBe("critical");
    });

    it("No reliable trend (only two weigh-in days)", () => {
      const weightLogs = [weigh(6, 80), weigh(0, 79.1)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      expect(result.hasReliableWeightTrend).toBe(false);
      expect(result.weightTrendScore).toBe(50);
      expect(result.weightTrendDirection).toBe("none");
      expect(result.weeklyWeightDelta).toBe(0);
    });

    it("No reliable trend (three weigh-ins spanning 3 days)", () => {
      const weightLogs = [weigh(3, 80), weigh(2, 79.7), weigh(0, 79.1)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      expect(result.hasReliableWeightTrend).toBe(false);
      expect(result.weightTrendScore).toBe(50);
      expect(result.weightTrendDirection).toBe("none");
      expect(result.weeklyWeightDelta).toBe(0);
    });

    it("Strategy bands", () => {
      const bands = [
        ["Cut", -1, -0.3],
        ["Lean Bulk", 0.1, 0.5],
        ["Maintain", -0.25, 0.25],
        ["Recomp", -0.25, 0.25],
        ["Nonsense", -0.25, 0.25],
      ] as const;

      for (const [strategy, expMin, expMax] of bands) {
        const result = run([], [], [], strategy);
        expect(result.expMinPct).toBeCloseTo(expMin, 4);
        expect(result.expMaxPct).toBeCloseTo(expMax, 4);
      }
    });
  });

  describe("Group 6 — calibration", () => {
    const fixtures = [
      [0, false, 0, true],
      [1, false, 1, true],
      [6, false, 6, true],
      [7, true, 7, false],
      [8, true, 7, false],
    ] as const;

    for (const [n, complete, progressDays, isLocked] of fixtures) {
      it(`n = ${n}`, () => {
        const days = Array.from({ length: n }, (_, i) => i);
        const result = computeCalibration(days.map(perfectFood), days.map(d => sleep(d, 480)), NOW);
        expect(result.calibrationComplete).toBe(complete);
        expect(result.calibrationProgressDays).toBe(progressDays);
        expect(result.isLocked).toBe(isLocked);
        expect(result.calibrationRequiredDays).toBe(7);
      });
    }

    it("A gap breaks the streak", () => {
      const days = [0, 1, 2, 4, 5, 6];
      const result = computeCalibration(days.map(perfectFood), days.map(d => sleep(d, 480)), NOW);
      expect(result.calibrationComplete).toBe(false);
      expect(result.calibrationProgressDays).toBe(3);
    });

    it("Sleep alone is not a logged day", () => {
      const result = computeCalibration([], DAYS7.map(d => sleep(d, 480)), NOW);
      expect(result.calibrationProgressDays).toBe(0);
    });
  });

  describe("Group 7 — staleness boundary, and future-dated logs", () => {
    it("One food log 14 days ago, nothing else", () => {
      const result = run([food(14, 2000, 150, 200, 60)], [], []);
      expect(result.isStale).toBe(false);
    });

    it("One food log 15 days ago, nothing else", () => {
      const result = run([food(15, 2000, 150, 200, 60)], [], []);
      expect(result.isStale).toBe(true);
    });

    it("Future-dated logs are discarded", () => {
      const futureFood = food(-2, 2000, 150, 200, 60);
      const todayFood = perfectFood(0);
      const todaySleep = sleep(0, 480);
      const cal = computeCalibration([futureFood, todayFood], [todaySleep], NOW);
      expect(cal.calibrationProgressDays).toBe(1);

      const result = run([futureFood, todayFood], [todaySleep], []);
      expect(result.loggedDays28Count).toBe(1);
      expect(result.sleepScore).toBe(100);
      expect(result.nutritionScore).toBe(100);
      expect(result.finalScore).toBe(75);
    });
  });

  describe("Group 8 — the warning engine", () => {
    it("Three days of sleep and poor food", () => {
      const days = [0, 1, 2];
      const foodLogs = days.map(d => food(d, 2400, 100, 200, 60));
      const sleepLogs = days.map(d => sleep(d, 480));
      const result = run(foodLogs, sleepLogs, []);

      expect(result.warnings.length).toBeGreaterThanOrEqual(1);
      const proWarn = result.warnings.find(w => w.title === "Protein Deficit Risk");
      expect(proWarn).toBeDefined();
      expect(proWarn?.severity).toBe("critical");
      expect(proWarn?.message).toContain("100g protein/day");
      
      expect(result.nutritionScore).toBe(40);
      expect(result.sleepScore).toBe(100);
      expect(result.finalScore).toBe(63);
      expect(result.confidence).toBe("Medium");
    });
  });

  describe("Group 9 — logging more must never lower the score", () => {
    // THIS GROUP GUARDS A FIX. It used to pin the defect instead; the comment
    // was rewritten on 2026-08-05 when the fix landed, because a comment that
    // contradicts the assertions beneath it is worse than no comment.
    //
    // The user here is established: they finished calibration weeks ago, so
    // nothing is hidden behind the lock, and they sleep 8 hours every night.
    // The only thing that changes across these rows is how many days of food
    // they logged — and every one of those days is perfectly on target.
    //
    //   what it used to do        what it does now
    //   0 days of food -> 85      0 days -> 61
    //   1 day  of food -> 50      1 day  -> 75
    //   6 days of food -> 85      6 days -> 90
    //   7 days of food -> 93      7 days -> 93   (unchanged)
    //
    // Logging the first perfectly on-target day used to cost 35 points and
    // drop the user under 60, where trainingEngine.ts removed a training set
    // and told them their recovery was low. Six of seven days were needed just
    // to break even against logging nothing at all.
    //
    // The cause was that coverage was counted three times — sleepScore / 7,
    // nutritionScore / 7, and consistencyScore, which IS coverage — while the
    // renormalisation forgave a factor completely when it had NO data. So
    // logging nothing was free and logging one day was charged twice for the
    // six days not logged. Sleep and nutrition now measure quality on the days
    // that were logged; consistency carries coverage on its own.
    //
    // The property test below is the durable half: the exact numbers may move
    // again if the weights are ever retuned, but the curve must never bend
    // downwards. If it does, someone has reintroduced a reason not to log.

    /** Calibration needs 7 consecutive fully-logged days; these sit outside the 7-day window. */
    const HISTORY = [14, 15, 16, 17, 18, 19, 20];
    const establishedUser = (foodDaysThisWeek: number) => run(
      [...HISTORY.map(perfectFood), ...DAYS7.slice(0, foodDaysThisWeek).map(perfectFood)],
      [...HISTORY.map(d => sleep(d, 480)), ...DAYS7.map(d => sleep(d, 480))],
      [],
    );

    it.each([
      [0, 61],
      [1, 75],
      [2, 78],
      [3, 81],
      [4, 84],
      [5, 87],
      [6, 90],
      [7, 93],
    ])("%i perfect food days scores %i", (foodDays, expected) => {
      const result = establishedUser(foodDays);
      expect(result.isLocked).toBe(false);   // unlocked, so the user really sees this
      expect(result.finalScore).toBe(expected);
    });

    it("every additional logged day raises the score", () => {
      const scores = [0, 1, 2, 3, 4, 5, 6, 7].map(n => establishedUser(n).finalScore);
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i]).toBeGreaterThan(scores[i - 1]);
      }
    });
  });

  describe("Group 10 — computeTopActionFacts", () => {
    // TRAP 1: Weekend fixture days are 3 (Sun Aug 2 2026) and 4 (Sat Aug 1 2026)
    // TRAP 2: Do NOT assert missingDayNames (wall clock dependent)

    const facts = (recoveryData: ReturnType<typeof run>, strategy = "Cut") =>
      computeTopActionFacts({ recoveryData, targetCals: 2000, targetPro: 150, strategy });

    it("short-circuits when locked", () => {
      const result = facts(run([perfectFood(0)], [sleep(0, 480)], []));
      expect(result).toEqual([]);
    });

    it("protein patterns", () => {
      // (2000, 100) consistent
      const res1 = facts(run(DAYS7.map(d => food(d, 2000, 100, 200, 60)), DAYS7.map(d => sleep(d, 480)), []));
      const proFact1 = res1.find(f => f.type === "protein");
      expect(proFact1).toBeDefined();
      expect(proFact1).toMatchObject({
        pattern: "consistent",
        lowProDaysCount: 7,
        trackedProDays: 7,
        wkdayProAvg: 100,
        wkendProAvg: 100,
        avgDailyPro: 100,
        deficit: 50,
        foodHint: "meal",
        impact: 75,
      });

      // (1800, 100) lowIntake
      const res2 = facts(run(DAYS7.map(d => food(d, 1800, 100, 200, 60)), DAYS7.map(d => sleep(d, 480)), []));
      const proFact2 = res2.find(f => f.type === "protein");
      expect(proFact2).toBeDefined();
      expect(proFact2).toMatchObject({
        pattern: "lowIntake",
        lowProDaysCount: 7,
        trackedProDays: 7,
        wkdayProAvg: 100,
        wkendProAvg: 100,
        avgDailyPro: 100,
        deficit: 50,
        foodHint: "meal",
        impact: 75,
      });

      // 145 protein on weekdays, 100 on weekend (days 3 and 4)
      const weekendDropFood = DAYS7.map(d => (d === 3 || d === 4) ? food(d, 2000, 100, 200, 60) : food(d, 2000, 145, 200, 60));
      const res3 = facts(run(weekendDropFood, DAYS7.map(d => sleep(d, 480)), []));
      const proFact3 = res3.find(f => f.type === "protein");
      expect(proFact3).toBeDefined();
      expect(proFact3?.pattern).toBe("weekendDrop");
      expect(proFact3?.lowProDaysCount).toBe(2);
      expect(proFact3?.wkdayProAvg).toBe(145);
      expect(proFact3?.wkendProAvg).toBe(100);
      expect(proFact3?.avgDailyPro).toBeCloseTo(132.14285714285714, 4);
      expect(proFact3?.deficit).toBeCloseTo(17.85714285714286, 4);
    });

    it("calorie facts", () => {
      // (1700, 150) deficit
      const res1 = facts(run(DAYS7.map(d => food(d, 1700, 150, 200, 60)), DAYS7.map(d => sleep(d, 480)), []));
      const calFact1 = res1.find(f => f.type === "calorieDeficit");
      expect(calFact1).toBeDefined();
      expect(calFact1).toMatchObject({
        pattern: "general",
        wkdayCalAvg: 1700,
        wkendCalAvg: 1700,
        calDiff: 300,
        trackedCalDays: 7,
        impact: 45,
      });

      // (2400, 150) surplus
      const res2 = facts(run(DAYS7.map(d => food(d, 2400, 150, 200, 60)), DAYS7.map(d => sleep(d, 480)), []));
      const calFact2 = res2.find(f => f.type === "calorieSurplus");
      expect(calFact2).toBeDefined();
      expect(calFact2).toMatchObject({
        surplus: 400,
        avgDailyCals: 2400,
        impact: 60,
      });
    });

    it("sleep fact", () => {
      const res = facts(run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 360)), []));
      const sleepFact = res.find(f => f.type === "sleep");
      expect(sleepFact).toBeDefined();
      expect(sleepFact).toMatchObject({
        pattern: "duration",
        sleepVariance: 0,
        avgSleepHours: 6,
        sleepDeficit: 1,
        impact: 45,
      });
    });

    it("weight-trend facts", () => {
      // cutGain
      const weightLogsGain = [weigh(6, 79), weigh(4, 79.3), weigh(2, 79.6), weigh(0, 80)];
      const resGain = facts(run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogsGain, "Cut"));
      const wtFact1 = resGain.find(f => f.type === "weightTrend");
      expect(wtFact1).toBeDefined();
      expect(wtFact1?.pattern).toBe("cutGain");
      expect(wtFact1?.weeklyWeightDelta).toBeCloseTo(1.1549999999999991, 4);
      expect(wtFact1?.impact).toBeCloseTo(46.64999999999998, 4);

      // cutLossFast
      const weightLogsLoss = [weigh(6, 80), weigh(4, 79.4), weigh(2, 78.8), weigh(0, 78.2)];
      const resLoss = facts(run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogsLoss, "Cut"));
      const wtFact2 = resLoss.find(f => f.type === "weightTrend");
      expect(wtFact2).toBeDefined();
      expect(wtFact2?.pattern).toBe("cutLossFast");
      expect(wtFact2?.weeklyWeightDelta).toBeCloseTo(-2.1, 4);
      expect(wtFact2?.impact).toBeCloseTo(51.00000000000001, 4);
    });

    it("consistency fact", () => {
      const HISTORY = [14, 15, 16, 17, 18, 19, 20];
      const establishedData = run(
        [...HISTORY.map(perfectFood), ...DAYS7.slice(0, 3).map(perfectFood)],
        [...HISTORY.map(d => sleep(d, 480)), ...DAYS7.map(d => sleep(d, 480))],
        [],
        "Cut"
      );
      expect(establishedData.isLocked).toBe(false);
      expect(establishedData.consistencyScore).toBe(43);

      const res = facts(establishedData);
      const conFact = res.find(f => f.type === "consistency");
      expect(conFact).toBeDefined();
      expect(conFact).toMatchObject({
        type: "consistency",
        missingDays: 4,
        consistencyScore: 43,
        impact: 11.4,
      });
      // Do NOT assert missingDayNames - Trap 2
    });

    it("anchors missingDayNames to recoveryData window rather than wall clock", () => {
      const HISTORY = [14, 15, 16, 17, 18, 19, 20];
      const establishedData = run(
        [...HISTORY.map(perfectFood), ...DAYS7.slice(0, 3).map(perfectFood)],
        [...HISTORY.map(d => sleep(d, 480)), ...DAYS7.slice(0, 3).map(d => sleep(d, 480))],
        [],
        "Cut"
      );
      const res = facts(establishedData);
      const conFact = res.find(f => f.type === "consistency");
      expect(conFact).toBeDefined();
      expect(conFact?.missingDayNames).toBeDefined();
      expect(conFact?.missingDayNames).toEqual(expect.arrayContaining(["Sun", "Sat", "Fri", "Thu"]));
    });

    it("ordering and slice limit (tie-breaking is insertion order)", () => {
      // 7 days (1800, 100), sleep 480 -> protein (75), calorieDeficit (30)
      const res1 = facts(run(DAYS7.map(d => food(d, 1800, 100, 200, 60)), DAYS7.map(d => sleep(d, 480)), []));
      expect(res1.map(f => f.type)).toEqual(["protein", "calorieDeficit"]);

      // 7 days (1700, 100), sleep 360 -> protein (75), calorieDeficit (45), sleep (45)
      // Insertion order tie-break for 45: calorieDeficit pushed before sleep
      const res2 = facts(run(DAYS7.map(d => food(d, 1700, 100, 200, 60)), DAYS7.map(d => sleep(d, 360)), []));
      expect(res2.map(f => f.type)).toEqual(["protein", "calorieDeficit", "sleep"]);
    });
  });

  describe("Group 11 — computeAdaptiveTargetReview", () => {
    it("no weigh-ins at all (GRAY)", () => {
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), []);
      const review = computeAdaptiveTargetReview(recoveryData, "Cut", 2000);

      expect(review.isAvailable).toBe(false);
      expect(review.severity).toBe("GRAY");
      expect(review.verdict).toBe("Tracking data is insufficient");
      expect(review.recommendationText).toBe("Maintain 2000 kcal");
      expect(review.recommendedCalories).toBe(2000);
      expect([
        review.evidenceWeightTrend,
        review.evidenceCalorieAdherence,
        review.evidenceRecoveryScore,
        review.evidenceLoggedDays,
      ]).toEqual([
        "Weight trend: No trend data",
        "Nutrition adherence: 100%",
        "Recovery score: 93%",
        "Logged days: 7/28",
      ]);
    });

    it("80, 80, 80, 80 — Cut (RED)", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 80), weigh(2, 80), weigh(0, 80)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const review = computeAdaptiveTargetReview(recoveryData, "Cut", 2000);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("RED");
      expect(review.verdict).toBe("Fat loss has stalled");
      expect(review.recommendationText).toBe("Reduce to 1850 kcal");
      expect(review.recommendedCalories).toBe(1850);
      expect(review.evidenceWeightTrend).toBe("Weight trend: +0.00 kg/week");
      expect(review.evidenceRecoveryScore).toBe("Recovery score: 96%");
      expect(review.reasonText).toBe(
        "Your weight is stagnant at +0.00 kg/week while nutrition adherence is high (100%), indicating your current caloric floor is too close to maintenance."
      );
    });

    it("80, 79.4, 78.8, 78.2 — Cut, sleep 360 (AMBER losing fast)", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 79.4), weigh(2, 78.8), weigh(0, 78.2)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 360)), weightLogs, "Cut");
      const review = computeAdaptiveTargetReview(recoveryData, "Cut", 2000);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("AMBER");
      expect(review.verdict).toBe("Recovery suggests calories are too low");
      expect(review.recommendationText).toBe("Increase to 2150 kcal");
      expect(review.recommendedCalories).toBe(2150);
      expect(review.evidenceWeightTrend).toBe("Weight trend: -2.10 kg/week");
      expect(review.evidenceRecoveryScore).toBe("Recovery score: 77%");
    });

    it("80, 80.01, 80.02, 80.03 — Lean Bulk (AMBER bulk slow)", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 80.01), weigh(2, 80.02), weigh(0, 80.03)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Lean Bulk");
      const review = computeAdaptiveTargetReview(recoveryData, "Lean Bulk", 2000);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("AMBER");
      expect(review.verdict).toBe("Bulk progress is slower than expected");
      expect(review.recommendationText).toBe("Increase to 2150 kcal");
      expect(review.recommendedCalories).toBe(2150);
      expect(review.evidenceWeightTrend).toBe("Weight trend: +0.03 kg/week");
      expect(review.evidenceRecoveryScore).toBe("Recovery score: 96%");
    });

    it("80, 79.85, 79.7, 79.55 — Cut (GREEN)", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 79.85), weigh(2, 79.7), weigh(0, 79.55)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const review = computeAdaptiveTargetReview(recoveryData, "Cut", 2000);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("GREEN");
      expect(review.verdict).toBe("Target is correctly calibrated");
      expect(review.recommendationText).toBe("Target Appears Correct");
      expect(review.recommendedCalories).toBe(2000);
      expect([
        review.evidenceWeightTrend,
        review.evidenceCalorieAdherence,
        review.evidenceRecoveryScore,
        review.evidenceLoggedDays,
      ]).toEqual([
        "Weight trend: -0.53 kg/week",
        "Nutrition adherence: 100%",
        "Recovery score: 100%",
        "Logged days: 7/28",
      ]);
      expect(review.reasonText).toBe(
        "Your weight is decreasing at 0.53 kg/week while recovery remains above 80%, which matches your target range."
      );
    });
  });

  describe("Group 11 — Complete Recovery Warning System Redesign Architecture", () => {
    it("1. Complete healthy nutrition data -> no unnecessary warnings", () => {
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), []);
      expect(result.warnings).toHaveLength(0);
    });

    it("2. Partial food logging -> no false starvation warning", () => {
      // 6 days of logging dinner only (700 kcal / 40g pro)
      const partialLogs = DAYS7.slice(0, 6).map(d => food(d, 700, 40, 50, 20));
      const result = run(partialLogs, DAYS7.map(d => sleep(d, 480)), []);
      const starvationWarn = result.warnings.find(w => w.title === "Low Energy & Protein Availability");
      expect(starvationWarn).toBeUndefined();
      const partialWarn = result.warnings.find(w => w.title === "Incomplete Food Logging");
      expect(partialWarn).toBeDefined();
      expect(partialWarn?.category).toBe("data_confidence");
    });

    it("3. Missing food data -> appropriate confidence handling", () => {
      const result = run([], DAYS7.map(d => sleep(d, 480)), []);
      expect(result.confidence).toBe("Low");
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].category).toBe("data_confidence");
      expect(result.warnings[0].title).toBe("Low Food Data Confidence");
    });

    it("4. Genuine sustained nutrition problem -> meaningful root-cause warning", () => {
      const badFood = DAYS7.map(d => food(d, 1200, 80, 110, 30));
      const result = run(badFood, DAYS7.map(d => sleep(d, 480)), []);
      expect(result.warnings.length).toBeGreaterThan(0);
      const mergedWarn = result.warnings.find(w => w.category === "energy_intake");
      expect(mergedWarn).toBeDefined();
      expect(mergedWarn?.severity).toBe("critical");
    });

    it("5. Correlated calorie + protein deviations -> consolidated warning", () => {
      const lowEnergyFood = DAYS7.map(d => food(d, 1200, 80, 110, 30));
      const result = run(lowEnergyFood, DAYS7.map(d => sleep(d, 480)), []);
      const mergedWarn = result.warnings.find(w => w.title === "Low Caloric & Protein Intake");
      expect(mergedWarn).toBeDefined();
      expect(mergedWarn?.category).toBe("energy_intake");
    });

    it("6. Independent macro issue -> does not incorrectly merge with unrelated issues", () => {
      // Protein deficit alone (calories on target 2000 kcal, protein low 80g)
      const lowProFood = DAYS7.map(d => food(d, 2000, 80, 260, 50));
      const result = run(lowProFood, DAYS7.map(d => sleep(d, 480)), []);
      const mergedWarn = result.warnings.find(w => w.title === "Low Caloric & Protein Intake");
      expect(mergedWarn).toBeUndefined();
      const proWarn = result.warnings.find(w => w.title === "Protein Deficit Risk");
      expect(proWarn).toBeDefined();
    });

    it("7. Severe/persistent sleep problem -> appropriate warning", () => {
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 180)), []); // 3 hrs sleep
      const sleepWarn = result.warnings.find(w => w.category === "sleep");
      expect(sleepWarn).toBeDefined();
      expect(sleepWarn?.severity).toBe("critical");
      expect(sleepWarn?.title).toBe("Critical Sleep Deficit");
    });

    it("8. Isolated bad day -> does not automatically become a major physiological warning", () => {
      // 6 perfect days, 1 bad day
      const foodLogs = [...DAYS7.slice(0, 6).map(perfectFood), food(6, 1200, 70, 100, 30)];
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), []);
      const physWarns = result.warnings.filter(w => w.category === "energy_intake" || w.category === "protein_sufficiency");
      expect(physWarns).toHaveLength(0);
    });

    it("9. Persistent weight trend -> appropriate warning", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 79.7), weigh(2, 79.4), weigh(0, 79.1)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const weightWarn = result.warnings.find(w => w.category === "weight_trajectory");
      expect(weightWarn).toBeDefined();
    });

    it("10. Multiple simultaneous risks -> deterministic severity ordering", () => {
      // Severe sleep deficit (critical) + Moderate carb deviation (moderate)
      const foodLogs = DAYS7.map(d => food(d, 2000, 150, 140, 60)); // carb deviation
      const sleepLogs = DAYS7.map(d => sleep(d, 180)); // severe sleep deficit
      const result = run(foodLogs, sleepLogs, []);
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0].severity).toBe("critical");
    });

    it("11. Duplicate/correlated signals -> deduplicated", () => {
      const lowEnergyFood = DAYS7.map(d => food(d, 1200, 80, 110, 30));
      const result = run(lowEnergyFood, DAYS7.map(d => sleep(d, 480)), []);
      const categories = result.warnings.map(w => w.category);
      const uniqueCategories = new Set(categories);
      expect(categories.length).toBe(uniqueCategories.size);
    });

    it("12. Low confidence -> downstream physiological warnings are appropriately suppressed", () => {
      const result = run([food(0, 800, 50, 70, 20)], [sleep(0, 480)], []);
      expect(result.confidence).toBe("Low");
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].category).toBe("data_confidence");
    });

    it("13. Existing recovery score calculations remain unchanged", () => {
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), []);
      expect(result.sleepScore).toBe(100);
      expect(result.nutritionScore).toBe(100);
      expect(result.consistencyScore).toBe(100);
      expect(result.weightTrendScore).toBe(50);
      expect(result.finalScore).toBe(93);
    });
  });

  describe("Group 12 — Task 24 Red-Team Adversarial Matrix (32 Scenarios)", () => {
    it("1. Cut + expected calorie deficit -> no warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 1800, 150, 180, 50));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const calWarn = result.warnings.find(w => w.category === "energy_intake");
      expect(calWarn).toBeUndefined();
    });

    it("2. Cut + adequate protein + stable weight -> no warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 1800, 140, 180, 50));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      expect(result.warnings).toHaveLength(0);
    });

    it("3. Cut + severe sustained deficit + low protein -> consolidated warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 1100, 70, 110, 30));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const mergedWarn = result.warnings.find(w => w.title === "Low Caloric & Protein Intake");
      expect(mergedWarn).toBeDefined();
      expect(mergedWarn?.severity).toBe("critical");
    });

    it("4. Lean Bulk + expected surplus -> no warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 2300, 160, 250, 65));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Lean Bulk");
      const calWarn = result.warnings.find(w => w.category === "energy_intake");
      expect(calWarn).toBeUndefined();
    });

    it("5. Lean Bulk + small surplus -> no warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 2150, 155, 220, 60));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Lean Bulk");
      expect(result.warnings).toHaveLength(0);
    });

    it("6. Lean Bulk + persistent under-eating -> warning only when justified", () => {
      const foodLogs = DAYS7.map(d => food(d, 1600, 140, 170, 50));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Lean Bulk");
      const calWarn = result.warnings.find(w => w.title === "Unintended Calorie Deficit");
      expect(calWarn).toBeDefined();
      expect(calWarn?.severity).toBe("moderate");
    });

    it("7. Maintenance + ±100 kcal variation -> no warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 1900 + (d % 2 === 0 ? 100 : -100), 150, 200, 60));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Maintenance");
      expect(result.warnings).toHaveLength(0);
    });

    it("8. Maintenance + persistent meaningful deficit -> warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 1500, 140, 150, 45));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Maintenance");
      const calWarn = result.warnings.find(w => w.title === "Sustained Calorie Drift");
      expect(calWarn).toBeDefined();
    });

    it("9. One low-calorie day -> no warning", () => {
      const foodLogs = [...DAYS7.slice(0, 6).map(perfectFood), food(6, 1100, 60, 100, 30)];
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Maintenance");
      const physWarns = result.warnings.filter(w => w.category === "energy_intake" || w.category === "protein_sufficiency");
      expect(physWarns).toHaveLength(0);
    });

    it("10. Partial food logging -> no starvation warning", () => {
      const partialLogs = DAYS7.slice(0, 5).map(d => food(d, 600, 30, 40, 15));
      const result = run(partialLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const starvationWarn = result.warnings.find(w => w.title === "Low Caloric & Protein Intake");
      expect(starvationWarn).toBeUndefined();
      const partialWarn = result.warnings.find(w => w.title === "Incomplete Food Logging");
      expect(partialWarn).toBeDefined();
    });

    it("11. Zero food logs -> data confidence only", () => {
      const result = run([], DAYS7.map(d => sleep(d, 480)), []);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].category).toBe("data_confidence");
    });

    it("12. Low protein with adequate calories -> protein warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 2000, 75, 270, 55));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Maintenance");
      const proWarn = result.warnings.find(w => w.title === "Protein Deficit Risk");
      expect(proWarn).toBeDefined();
      expect(proWarn?.category).toBe("protein_sufficiency");
    });

    it("13. Normal protein expressed in g/kg -> no warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 2000, 140, 200, 60)); // 140g for 70kg = 2.0 g/kg
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Maintenance");
      const proWarn = result.warnings.find(w => w.category === "protein_sufficiency");
      expect(proWarn).toBeUndefined();
    });

    it("14. High protein -> no warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 2200, 200, 180, 60));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Maintenance");
      const proWarn = result.warnings.find(w => w.category === "protein_sufficiency");
      expect(proWarn).toBeUndefined();
    });

    it("15. One 4-hour sleep night -> no major warning", () => {
      const sleepLogs = [...DAYS7.slice(0, 6).map(d => sleep(d, 480)), sleep(6, 240)];
      const result = run(DAYS7.map(perfectFood), sleepLogs, []);
      const sleepWarn = result.warnings.find(w => w.category === "sleep");
      expect(sleepWarn).toBeUndefined();
    });

    it("16. Persistent 5-hour sleep -> warning", () => {
      const sleepLogs = DAYS7.map(d => sleep(d, 300));
      const result = run(DAYS7.map(perfectFood), sleepLogs, []);
      const sleepWarn = result.warnings.find(w => w.category === "sleep");
      expect(sleepWarn).toBeDefined();
      expect(sleepWarn?.severity).toBe("critical");
    });

    it("17. 7+ hour sleep with irregular timing -> only schedule warning if evidence supports it", () => {
      const sleepLogs = [
        sleep(0, 480), sleep(1, 600), sleep(2, 420), sleep(3, 570),
        sleep(4, 450), sleep(5, 540), sleep(6, 430),
      ];
      const result = run(DAYS7.map(perfectFood), sleepLogs, []);
      const durationWarn = result.warnings.find(w => w.title === "Critical Sleep Deficit" || w.title === "Suboptimal Sleep Duration");
      expect(durationWarn).toBeUndefined();
    });

    it("18. Insufficient sleep data -> no false sleep warning", () => {
      const result = run(DAYS7.map(perfectFood), [sleep(0, 480)], []);
      const sleepWarn = result.warnings.find(w => w.category === "sleep");
      expect(sleepWarn).toBeUndefined();
    });

    it("19. Short-term weight fluctuation -> no warning", () => {
      const weightLogs = [weigh(6, 80), weigh(5, 80.5)]; // only 2 weigh-in days
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const weightWarn = result.warnings.find(w => w.category === "weight_trajectory");
      expect(weightWarn).toBeUndefined();
    });

    it("20. Reliable rapid loss during Cut -> warning", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 79.2), weigh(2, 78.4), weigh(0, 77.6)]; // 2.8kg in 6 days
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const weightWarn = result.warnings.find(w => w.title === "Excessive Fat-Loss Rate");
      expect(weightWarn).toBeDefined();
      expect(weightWarn?.severity).toBe("critical");
    });

    it("21. Normal Cut loss -> no warning", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 79.8), weigh(2, 79.6), weigh(0, 79.4)]; // 0.6kg in 6 days (0.7% bw/wk)
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const weightWarn = result.warnings.find(w => w.category === "weight_trajectory");
      expect(weightWarn).toBeUndefined();
    });

    it("22. Rapid gain during Lean Bulk -> warning", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 80.8), weigh(2, 81.6), weigh(0, 82.4)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Lean Bulk");
      const weightWarn = result.warnings.find(w => w.title === "Rapid Weight Gain Rate");
      expect(weightWarn).toBeDefined();
      expect(weightWarn?.severity).toBe("critical");
    });

    it("23. Normal Bulk gain -> no warning", () => {
      const weightLogs = [weigh(6, 80), weigh(4, 80.1), weigh(2, 80.2), weigh(0, 80.3)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Lean Bulk");
      const weightWarn = result.warnings.find(w => w.category === "weight_trajectory");
      expect(weightWarn).toBeUndefined();
    });

    it("24. Weight trend without sufficient weigh-ins -> no warning", () => {
      const weightLogs = [weigh(6, 80), weigh(0, 75)]; // 2 weigh-ins (needs 3)
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const weightWarn = result.warnings.find(w => w.category === "weight_trajectory");
      expect(weightWarn).toBeUndefined();
    });

    it("25. Multiple correlated energy signals -> one warning", () => {
      const lowEnergyFood = DAYS7.map(d => food(d, 1100, 70, 110, 30));
      const result = run(lowEnergyFood, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const energyWarns = result.warnings.filter(w => w.category === "energy_intake");
      expect(energyWarns).toHaveLength(1);
    });

    it("26. Multiple independent signals -> separate warnings", () => {
      const lowProFood = DAYS7.map(d => food(d, 2000, 70, 270, 60)); // protein risk
      const poorSleep = DAYS7.map(d => sleep(d, 300)); // sleep risk
      const result = run(lowProFood, poorSleep, [], "Maintenance");
      const proWarn = result.warnings.find(w => w.category === "protein_sufficiency");
      const sleepWarn = result.warnings.find(w => w.category === "sleep");
      expect(proWarn).toBeDefined();
      expect(sleepWarn).toBeDefined();
    });

    it("27. Warning copy contains actual measured deviation", () => {
      const lowProFood = DAYS7.map(d => food(d, 2000, 80, 260, 50));
      const result = run(lowProFood, DAYS7.map(d => sleep(d, 480)), [], "Maintenance");
      const proWarn = result.warnings.find(w => w.title === "Protein Deficit Risk");
      expect(proWarn?.message).toContain("80g protein/day");
      expect(proWarn?.message).toContain("150g target");
    });

    it("28. No warning contains '>150', '>300', '>20g', '30g deficit', or equivalent vague threshold-only copy", () => {
      const badFood = DAYS7.map(d => food(d, 1200, 80, 110, 30));
      const poorSleep = DAYS7.map(d => sleep(d, 300));
      const result = run(badFood, poorSleep, []);
      result.warnings.forEach(w => {
        expect(w.message).not.toContain(">150");
        expect(w.message).not.toContain(">300");
        expect(w.message).not.toContain(">20g");
        expect(w.message).not.toContain("deficit exceeds 30");
      });
    });

    it("29. Critical warnings are ordered first", () => {
      const lowProFood = DAYS7.map(d => food(d, 2000, 70, 270, 60));
      const poorSleep = DAYS7.map(d => sleep(d, 300));
      const result = run(lowProFood, poorSleep, [], "Maintenance");
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings[0].severity).toBe("critical");
    });

    it("30. Maximum 3 warnings are returned", () => {
      const lowProFood = DAYS7.map(d => food(d, 1100, 60, 100, 25));
      const poorSleep = DAYS7.map(d => sleep(d, 300));
      const weightLogs = [weigh(6, 80), weigh(4, 79.2), weigh(2, 78.4), weigh(0, 77.6)];
      const result = run(lowProFood, poorSleep, weightLogs, "Cut");
      expect(result.warnings.length).toBeLessThanOrEqual(3);
    });

    it("31. Recovery score calculations remain unchanged", () => {
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), []);
      expect(result.sleepScore).toBe(100);
      expect(result.nutritionScore).toBe(100);
      expect(result.consistencyScore).toBe(100);
      expect(result.weightTrendScore).toBe(50);
      expect(result.finalScore).toBe(93);
    });

    it("32. Strategy changes alter warning interpretation correctly", () => {
      const foodLogs = DAYS7.map(d => food(d, 1600, 140, 170, 50));
      const cutResult = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const bulkResult = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Lean Bulk");

      // On Cut, 1600 kcal is a normal deficit -> no calorie warning
      expect(cutResult.warnings.find(w => w.category === "energy_intake")).toBeUndefined();

      // On Lean Bulk, 1600 kcal is under-eating -> calorie warning fires
      expect(bulkResult.warnings.find(w => w.category === "energy_intake")).toBeDefined();
    });
  });

  describe("Group 13 — Task 25 Implementation Mutation Verification Fixtures", () => {
    it("M1: norm_pro_110 protein deficit boundary (0.85 * targetPro && < 1.6 g/kg)", () => {
      // 2000 kcal, 150g pro target, 75kg BW, Cut.
      // 6 logged days: 3 days 110g pro (1.467 g/kg < 1.6 g/kg AND 110g < 127.5g), 3 days 150g pro.
      const foodLogs = [
        food(0, 2000, 110, 200, 60), food(1, 2000, 110, 200, 60), food(2, 2000, 110, 200, 60),
        food(3, 2000, 150, 200, 60), food(4, 2000, 150, 200, 60), food(5, 2000, 150, 200, 60),
      ];
      const result = computeRecoveryData({
        foodLogs, sleepLogs: DAYS7.slice(0, 6).map(d => sleep(d, 480)), weightLogs: [],
        currentTime: NOW, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut", bodyweightFallback: 75
      });

      const proWarn = result.warnings.find(w => w.title === "Protein Deficit Risk");
      expect(proWarn).toBeDefined();
      expect(proWarn?.severity).toBe("critical");
      expect(proWarn?.message).toContain("Averaging 130g protein/day (1.73 g/kg)");
    });

    it("M2: norm_cal_m2_isolated day-level calorie deviation boundary (0.10 * targetCals)", () => {
      const foodLogs = [
        food(0, 1790, 150, 200, 60), food(1, 1790, 150, 200, 60), food(2, 1790, 150, 200, 60),
        food(3, 1608, 150, 200, 60), food(4, 1608, 150, 200, 60), food(5, 1608, 150, 200, 60),
      ];
      const result = computeRecoveryData({
        foodLogs, sleepLogs: DAYS7.slice(0, 6).map(d => sleep(d, 480)), weightLogs: [],
        currentTime: NOW, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Maintenance", bodyweightFallback: 75
      });

      const calWarn = result.warnings.find(w => w.title === "Sustained Calorie Drift");
      expect(calWarn).toBeDefined();
      expect(calWarn?.severity).toBe("moderate");
      expect(calWarn?.message).toContain("Averaging 1699 kcal/day");
    });

    it("M3: small_drift_avg1010 average calorie drift boundary (0.15 * targetCals)", () => {
      const foodLogs = [
        food(0, 756, 90, 100, 30), food(1, 756, 90, 100, 30), food(2, 756, 90, 100, 30),
        food(3, 1200, 90, 100, 30), food(4, 1200, 90, 100, 30), food(5, 1200, 90, 100, 30), food(6, 1200, 90, 100, 30),
      ];
      const result = computeRecoveryData({
        foodLogs, sleepLogs: DAYS7.map(d => sleep(d, 480)), weightLogs: [],
        currentTime: NOW, targetCals: 1200, targetPro: 90, targetCarbs: 100, targetFats: 30, strategy: "Maintenance", bodyweightFallback: 50
      });

      const calWarn = result.warnings.find(w => w.title === "Sustained Calorie Drift");
      expect(calWarn).toBeDefined();
      expect(calWarn?.severity).toBe("moderate");
      expect(calWarn?.message).toContain("Averaging 1010 kcal/day");
    });
  });

  describe("Group 14 — Task 27 Implementation Regression Fixtures", () => {
    it("1. 7 food days + 1 sleep day: Nutrition evaluated, sleep warnings suppressed with Low Sleep Data Confidence", () => {
      const foodLogs = DAYS7.map(d => food(d, 1100, 60, 100, 25));
      const sleepLogs = [sleep(0, 180)]; // only 1 sleep day (3 hours sleep)
      const result = computeRecoveryData({
        foodLogs, sleepLogs, weightLogs: [],
        currentTime: NOW, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut", bodyweightFallback: 75
      });

      // Nutrition warning is evaluated cleanly
      const nutWarn = result.warnings.find(w => w.category === "energy_intake");
      expect(nutWarn).toBeDefined();

      // Sleep warning is NOT evaluated, but Low Sleep Data Confidence is emitted
      const sleepWarn = result.warnings.find(w => w.category === "sleep");
      expect(sleepWarn).toBeUndefined();
      const confWarn = result.warnings.find(w => w.title === "Low Sleep Data Confidence");
      expect(confWarn).toBeDefined();
    });

    it("2. 7 sleep days + 1 food day: Sleep evaluated, nutrition warnings suppressed with Low Food Data Confidence", () => {
      const foodLogs = [food(0, 2000, 150, 200, 60)]; // only 1 food day
      const sleepLogs = DAYS7.map(d => sleep(d, 300)); // 7 nights of 5 hours sleep
      const result = computeRecoveryData({
        foodLogs, sleepLogs, weightLogs: [],
        currentTime: NOW, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut", bodyweightFallback: 75
      });

      // Sleep warning is evaluated cleanly
      const sleepWarn = result.warnings.find(w => w.category === "sleep");
      expect(sleepWarn).toBeDefined();
      expect(sleepWarn?.title).toBe("Critical Sleep Deficit");

      // Nutrition warning is NOT evaluated, but Low Food Data Confidence is emitted
      const nutWarn = result.warnings.find(w => w.category === "energy_intake");
      expect(nutWarn).toBeUndefined();
      const confWarn = result.warnings.find(w => w.title === "Low Food Data Confidence");
      expect(confWarn).toBeDefined();
    });

    it("3. 45 kg athlete: 100g target, 84g actual (1.87 g/kg/day) produces NO physiological protein warning", () => {
      const foodLogs = DAYS7.slice(0, 5).map(d => food(d, 2000, 84, 200, 60));
      const result = computeRecoveryData({
        foodLogs, sleepLogs: DAYS7.map(d => sleep(d, 480)), weightLogs: [],
        currentTime: NOW, targetCals: 2000, targetPro: 100, targetCarbs: 200, targetFats: 60, strategy: "Maintenance", bodyweightFallback: 45
      });

      const proWarn = result.warnings.find(w => w.category === "protein_sufficiency");
      expect(proWarn).toBeUndefined();
    });

    it("4. 80 kg Cut: Exactly 1.0% bodyweight/week loss produces NO elevated fat-loss warning", () => {
      // 80 kg user, Cut. Exactly -0.8000000 kg/wk loss on 80.00kg basis = 1.0000000000% BW/wk.
      const weightLogs = [weigh(6, 80.68571428571428), weigh(4, 80.45714285714286), weigh(2, 80.22857142857143), weigh(0, 80.0)];
      const result = computeRecoveryData({
        foodLogs: DAYS7.map(perfectFood), sleepLogs: DAYS7.map(d => sleep(d, 480)), weightLogs,
        currentTime: NOW, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut", bodyweightFallback: 80
      });

      const weightWarn = result.warnings.find(w => w.category === "weight_trajectory");
      expect(weightWarn).toBeUndefined();
    });

    it("5. Protein below physiological threshold: <1.6 g/kg/day produces Protein Deficit Risk warning", () => {
      // 70 kg user, 150g target (2.14 g/kg). Eats 95g pro/day (1.36 g/kg < 1.6 g/kg AND 95g < 127.5g).
      const foodLogs = DAYS7.map(d => food(d, 2000, 95, 200, 60));
      const result = computeRecoveryData({
        foodLogs, sleepLogs: DAYS7.map(d => sleep(d, 480)), weightLogs: [],
        currentTime: NOW, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Maintenance", bodyweightFallback: 70
      });

      const proWarn = result.warnings.find(w => w.title === "Protein Deficit Risk");
      expect(proWarn).toBeDefined();
      expect(proWarn?.category).toBe("protein_sufficiency");
    });

    it("6. Protein above physiological threshold but below personalized target: 110kg user eating 1.77 g/kg (195g) on 220g target produces no physiological protein warning", () => {
      const foodLogs = DAYS7.map(d => food(d, 2500, 195, 250, 70));
      const result = computeRecoveryData({
        foodLogs, sleepLogs: DAYS7.map(d => sleep(d, 480)), weightLogs: [],
        currentTime: NOW, targetCals: 2500, targetPro: 220, targetCarbs: 250, targetFats: 70, strategy: "Maintenance", bodyweightFallback: 110
      });

      const proWarn = result.warnings.find(w => w.category === "protein_sufficiency");
      expect(proWarn).toBeUndefined();
    });

    it("7. Energy warning terminology: Returned category is energy_intake and contains no legacy energy_availability", () => {
      const lowEnergyFood = DAYS7.map(d => food(d, 1100, 70, 110, 30));
      const result = computeRecoveryData({
        foodLogs: lowEnergyFood, sleepLogs: DAYS7.map(d => sleep(d, 480)), weightLogs: [],
        currentTime: NOW, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut", bodyweightFallback: 75
      });

      const energyWarn = result.warnings.find(w => w.category === "energy_intake");
      expect(energyWarn).toBeDefined();
      expect(energyWarn?.title).toBe("Low Caloric & Protein Intake");

      const legacyWarn = result.warnings.find(w => (w.category as string) === "energy_availability");
      expect(legacyWarn).toBeUndefined();
    });
  });

  describe("Group 14 — Safety-Critical Red-Team Remediation", () => {
    it("1. Crash dieting (-1.5% BW/wk) with 100% sleep/recovery score NEVER falls through to GREEN", () => {
      // 80 kg user on Cut losing 1.2 kg/week (-1.5% BW/week)
      const weightLogs = [weigh(6, 81.2), weigh(4, 80.8), weigh(2, 80.4), weigh(0, 80.0)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const review = computeAdaptiveTargetReview(recoveryData, "Cut", 2000);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("AMBER");
      expect(review.severity).not.toBe("GREEN");
      expect(review.verdict).toBe("Recovery suggests calories are too low");
      expect(review.recommendationText).toBe("Increase to 2150 kcal");
    });

    it("2. Stalled Cut at 1,200 kcal floor is clamped to 1,200 kcal and never reduces further", () => {
      // Stalled weight at 1,200 kcal target
      const weightLogs = [weigh(6, 70), weigh(4, 70), weigh(2, 70), weigh(0, 70)];
      const foodLogs = DAYS7.map(d => food(d, 1200, 120, 100, 35));
      const recoveryData = computeRecoveryData({
        foodLogs,
        sleepLogs: DAYS7.map(d => sleep(d, 480)),
        weightLogs,
        currentTime: NOW,
        strategy: "Cut",
        targetCals: 1200,
        targetPro: 120,
        targetCarbs: 100,
        targetFats: 35,
      });
      const review = computeAdaptiveTargetReview(recoveryData, "Cut", 1200);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("AMBER");
      expect(review.verdict).toBe("Fat loss stalled at caloric floor");
      expect(review.recommendationText).toBe("Maintain 1200 kcal floor");
      expect(review.recommendedCalories).toBe(1200);
      expect(review.recommendedCalories).not.toBeLessThan(1200);
    });

    it("3. Cut with gaining weight (+0.6 kg/wk) is flagged RED and does not invert copy to decreasing", () => {
      const weightLogs = [weigh(6, 79.4), weigh(4, 79.8), weigh(2, 80.2), weigh(0, 80.0)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const review = computeAdaptiveTargetReview(recoveryData, "Cut", 2000);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("RED");
      expect(review.severity).not.toBe("GREEN");
      expect(review.verdict).toBe("Weight trending upward on a Cut");
      expect(review.recommendationText).toBe("Reduce to 1850 kcal");
      expect(review.reasonText).not.toContain("decreasing");
      expect(review.reasonText).toContain("trending upward");
    });

    it("4. Lean Bulk with excessive weight gain (+0.8 kg/wk) is flagged AMBER", () => {
      // 80 kg user gaining 0.8 kg/wk (1.0% BW/wk > 0.5% ceiling)
      const weightLogs = [weigh(6, 79.2), weigh(4, 79.7), weigh(2, 80.3), weigh(0, 80.0)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Lean Bulk");
      const review = computeAdaptiveTargetReview(recoveryData, "Lean Bulk", 2500);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("AMBER");
      expect(review.severity).not.toBe("GREEN");
      expect(review.verdict).toBe("Bulk progress is faster than expected");
      expect(review.recommendationText).toBe("Reduce to 2350 kcal");
    });

    it("5. Maintain strategy with weight drift (+1.2 kg/wk) is flagged AMBER", () => {
      const weightLogs = [weigh(6, 78.8), weigh(4, 79.6), weigh(2, 80.4), weigh(0, 80.0)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Maintain");
      const review = computeAdaptiveTargetReview(recoveryData, "Maintain", 2200);

      expect(review.isAvailable).toBe(true);
      expect(review.severity).toBe("AMBER");
      expect(review.severity).not.toBe("GREEN");
      expect(review.verdict).toBe("Weight drifting upward during Maintenance");
      expect(review.recommendationText).toBe("Reduce to 2100 kcal");
    });

    it("6. Double-minus sign bug is eliminated in weight trajectory warnings", () => {
      // Cut losing 1.2 kg/week (ratePct ~ -1.5%)
      const weightLogs = [weigh(6, 81.2), weigh(4, 80.8), weigh(2, 80.4), weigh(0, 80.0)];
      const result = computeRecoveryData({
        foodLogs: DAYS7.map(perfectFood), sleepLogs: DAYS7.map(d => sleep(d, 480)), weightLogs,
        currentTime: NOW, targetCals: 2000, targetPro: 150, targetCarbs: 200, targetFats: 60, strategy: "Cut", bodyweightFallback: 80
      });

      const weightWarn = result.warnings.find(w => w.category === "weight_trajectory");
      expect(weightWarn).toBeDefined();
      expect(weightWarn?.message).not.toContain("--");
    });

    it("7. Partial logging days (>= 3 partial days) produces GRAY insufficient data review", () => {
      // 4 full days (2000 cals), 3 partial days (150 cals)
      const foodLogs = [
        ...[0, 1, 2, 3].map(d => food(d, 2000, 150, 200, 60)),
        ...[4, 5, 6].map(d => food(d, 150, 10, 15, 5)),
      ];
      const weightLogs = [weigh(6, 80), weigh(4, 79.8), weigh(2, 79.6), weigh(0, 79.5)];
      const recoveryData = run(foodLogs, DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const review = computeAdaptiveTargetReview(recoveryData, "Cut", 2000);

      expect(review.severity).toBe("GRAY");
      expect(review.isAvailable).toBe(false);
      expect(review.verdict).toBe("Tracking data is insufficient");
      expect(review.reasonText).toContain("substantial missing meals");
    });

    it("8. Upper calorie clamp prevents recommendations above 4,500 kcal", () => {
      // Target 4450 kcal on Lean Bulk needing increase -> clamped at 4500 kcal
      const weightLogs = [weigh(6, 80), weigh(4, 80.01), weigh(2, 80.02), weigh(0, 80.03)];
      const recoveryData = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Lean Bulk");
      const review = computeAdaptiveTargetReview(recoveryData, "Lean Bulk", 4450);

      expect(review.isAvailable).toBe(true);
      expect(review.recommendedCalories).toBe(4500);
    });
  });

  describe("Group 15 — tenure fairness availableDaysCount consistency score", () => {
    it("normalizes consistency score against availableDaysCount for partial initial week (Thursday signup = 4 days)", () => {
      // 4 days of logs (days 0, 1, 2, 3)
      const days4 = [0, 1, 2, 3];
      const foodLogs = days4.map(perfectFood);
      const sleepLogs = days4.map(d => sleep(d, 480));

      const result = computeRecoveryData({
        foodLogs,
        sleepLogs,
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
        availableDaysCount: 4,
      });

      // 4 logged days out of 4 available days = 100% consistency, not 4/7 (57%)
      expect(result.consistencyScore).toBe(100);
    });

    it("normalizes consistency score against availableDaysCount for partial initial week (Friday signup = 3 days)", () => {
      // 3 days of logs (days 0, 1, 2)
      const days3 = [0, 1, 2];
      const foodLogs = days3.map(perfectFood);
      const sleepLogs = days3.map(d => sleep(d, 480));

      const result = computeRecoveryData({
        foodLogs,
        sleepLogs,
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
        availableDaysCount: 3,
      });

      // 3 logged days out of 3 available days = 100% consistency
      expect(result.consistencyScore).toBe(100);
    });

    it("calculates partial consistency proportionately (2 days out of 4 available = 50%)", () => {
      const days2 = [0, 1];
      const foodLogs = days2.map(perfectFood);
      const sleepLogs = days2.map(d => sleep(d, 480));

      const result = computeRecoveryData({
        foodLogs,
        sleepLogs,
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
        availableDaysCount: 4,
      });

      expect(result.consistencyScore).toBe(50);
    });

    it("preserves standard 7-day denominator when availableDaysCount is omitted (rolling recovery)", () => {
      const days4 = [0, 1, 2, 3];
      const foodLogs = days4.map(perfectFood);
      const sleepLogs = days4.map(d => sleep(d, 480));

      const result = computeRecoveryData({
        foodLogs,
        sleepLogs,
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
      });

      // 4 / 7 * 100 = 57.14 -> rounds to 57
      expect(result.consistencyScore).toBe(57);
    });
  });

  describe("Group 16 — Domain-aware consistency and decoupled domain confidence", () => {
    it("domain_aware: 7 days food with 0 sleep awards 100% consistency to single-domain nutrition logger", () => {
      const foodLogs = DAYS7.map(perfectFood);
      const result = computeRecoveryData({
        foodLogs,
        sleepLogs: [],
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
        consistencyMode: "domain_aware",
      });

      expect(result.consistencyScore).toBe(100);
      expect(result.foodConfidence).toBe("High");
      expect(result.sleepConfidence).toBe("Low");
    });

    it("domain_aware: 7 days sleep with 0 food awards 100% consistency to single-domain sleep logger", () => {
      const sleepLogs = DAYS7.map(d => sleep(d, 480));
      const result = computeRecoveryData({
        foodLogs: [],
        sleepLogs,
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
        consistencyMode: "domain_aware",
      });

      expect(result.consistencyScore).toBe(100);
      expect(result.foodConfidence).toBe("Low");
      expect(result.sleepConfidence).toBe("High");
    });

    it("domain_aware: partial initial week evaluates active domain against availableDaysCount", () => {
      const days3 = [0, 1, 2];
      const foodLogs = days3.map(perfectFood);
      const result = computeRecoveryData({
        foodLogs,
        sleepLogs: [],
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
        availableDaysCount: 4,
        consistencyMode: "domain_aware",
      });

      // 3 food days / 4 available days = 75% consistency
      expect(result.consistencyScore).toBe(75);
      expect(result.foodConfidence).toBe("Medium");
    });

    it("domain_aware: 7 food days + 1 incidental sleep log does NOT penalize consistency to 14% (sleep lacks sufficient evidence)", () => {
      const foodLogs = DAYS7.map(perfectFood);
      const sleepLogs = [sleep(0, 480)]; // only 1 sleep night
      const result = computeRecoveryData({
        foodLogs,
        sleepLogs,
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
        consistencyMode: "domain_aware",
      });

      // Since food >= 3 and sleep < 3, food is the primary evidence domain: 7/7 = 100%
      expect(result.consistencyScore).toBe(100);
      expect(result.foodConfidence).toBe("High");
      expect(result.sleepConfidence).toBe("Low");
    });

    it("domain_aware: dual-domain cross-domain calculation activates when both domains have >= 3 days evidence", () => {
      const foodLogs = DAYS7.map(perfectFood);
      const sleepDays = [0, 1, 2, 3]; // 4 nights of sleep
      const sleepLogs = sleepDays.map(d => sleep(d, 480));
      const result = computeRecoveryData({
        foodLogs,
        sleepLogs,
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
        consistencyMode: "domain_aware",
      });

      // Both food (7) and sleep (4) have >= 3 days evidence.
      // Days with both food & sleep = 4. Consistency = 4 / 7 * 100 = 57.14 -> 57%
      expect(result.consistencyScore).toBe(57);
      expect(result.foodConfidence).toBe("High");
      expect(result.sleepConfidence).toBe("Medium");
    });

    it("default cross_domain: preserves backward-compatible 168h dual requirement (0 consistency when sleep missing)", () => {
      const foodLogs = DAYS7.map(perfectFood);
      const result = computeRecoveryData({
        foodLogs,
        sleepLogs: [],
        weightLogs: [],
        currentTime: NOW,
        strategy: "Maintain",
        ...TARGETS,
      });

      expect(result.consistencyScore).toBe(0);
    });
  });

  describe("Group 9 — Recovery Warnings Exhaustive 19-Producer Action Coverage", () => {
    it("1. L675: Low Data Confidence (1 food, 1 sleep)", () => {
      const result = run([food(0, 2000, 150, 200, 60)], [sleep(0, 480)], []);
      const w = result.warnings.find(x => x.title === "Low Data Confidence");
      expect(w).toBeDefined();
      expect(w?.category).toBe("data_confidence");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Log at least 3 days of food and sleep to unlock calibrated recovery scoring and physiological alerts.");
    });

    it("2. L682: Low Sleep Data Confidence (7 food, 1 sleep)", () => {
      const result = run(DAYS7.map(perfectFood), [sleep(0, 480)], []);
      const w = result.warnings.find(x => x.title === "Low Sleep Data Confidence");
      expect(w).toBeDefined();
      expect(w?.category).toBe("data_confidence");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Log at least 3 nights of sleep this week to enable sleep recovery analysis.");
    });

    it("3. L689: Low Food Data Confidence (1 food, 7 sleep)", () => {
      const result = run([perfectFood(0)], DAYS7.map(d => sleep(d, 480)), []);
      const w = result.warnings.find(x => x.title === "Low Food Data Confidence");
      expect(w).toBeDefined();
      expect(w?.category).toBe("data_confidence");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Log at least 3 days of meals this week to enable nutrition recovery analysis.");
    });

    it("4. L700: Critical Sleep Deficit (< 5.5 hrs)", () => {
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 300)), []);
      const w = result.warnings.find(x => x.title === "Critical Sleep Deficit");
      expect(w).toBeDefined();
      expect(w?.category).toBe("sleep");
      expect(w?.severity).toBe("critical");
      expect(w?.action).toBe("Prioritize sleep opportunity tonight to bring your nightly average toward the 7.0–9.0 hour target.");
    });

    it("5. L707: Suboptimal Sleep Duration (5.5 - 6.5 hrs) and boundary at 6.5h", () => {
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 360)), []);
      const w = result.warnings.find(x => x.title === "Suboptimal Sleep Duration");
      expect(w).toBeDefined();
      expect(w?.category).toBe("sleep");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Increase nightly sleep duration toward your 7.0–9.0 hour baseline target.");

      // Boundary: 6.5h (390 mins) produces no duration warning
      const bResult = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 390)), []);
      expect(bResult.warnings.find(x => x.category === "sleep")).toBeUndefined();
    });

    it("6. L719: Sleep Duration Range (variability >= 1.5 hrs)", () => {
      // 4 nights: three at 5.5h (330m) + one at 10h (600m).
      // sleepScore = (30*3 + 100)/4 = 47.5 (< 75, not < 40).
      // avgSleepHours = 6.625 (>= 6.5). Variance = 4.5h (> 1.5h).
      // sleepIssueType = 'consistency', sleepDayValues.length = 4 >= 4.
      const sleepLogs = [sleep(0, 330), sleep(1, 330), sleep(2, 330), sleep(3, 600)];
      const result = computeRecoveryData({
        foodLogs: DAYS7.map(perfectFood),
        sleepLogs,
        weightLogs: [],
        currentTime: NOW,
        strategy: "Cut",
        ...TARGETS,
      });
      const w = result.warnings.find(x => x.title === "Duration Consistency");
      expect(w).toBeDefined();
      expect(w?.category).toBe("sleep");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Keep nightly sleep duration steadier across the week to reduce duration variability.");
    });

    it("7. L752: Incomplete Food Logging (3 partial logging days)", () => {
      const foodLogs = [food(0, 500, 30, 50, 15), food(1, 500, 30, 50, 15), food(2, 500, 30, 50, 15), perfectFood(3)];
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), []);
      const w = result.warnings.find(x => x.title === "Incomplete Food Logging");
      expect(w).toBeDefined();
      expect(w?.category).toBe("data_confidence");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Record all daily meals and snacks to prevent incomplete entries from distorting intake averages.");
    });

    it("8. L778: Low Caloric & Protein Intake (Cut with severe deficit & low protein)", () => {
      const foodLogs = [food(0, 1100, 60, 120, 35), food(1, 1100, 60, 120, 35), food(2, 1100, 60, 120, 35), food(3, 1100, 60, 120, 35)];
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const w = result.warnings.find(x => x.title === "Low Caloric & Protein Intake");
      expect(w).toBeDefined();
      expect(w?.category).toBe("energy_intake");
      expect(w?.severity).toBe("critical");
      expect(w?.action).toBe("Increase daily intake closer to your targets (2000 kcal and 150g protein) to protect lean muscle mass.");
    });

    it("9. L788: Protein Deficit Risk (protein low with adequate calories)", () => {
      const foodLogs = DAYS7.map(d => food(d, 2000, 70, 250, 60));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const w = result.warnings.find(x => x.title === "Protein Deficit Risk");
      expect(w).toBeDefined();
      expect(w?.category).toBe("protein_sufficiency");
      expect(w?.severity).toBe("critical");
      expect(w?.action).toBe("Increase daily protein intake toward your 150g target to support muscle recovery.");
    });

    it("10. L799: Severe Caloric Intake Deficit (Cut with cals < 65% target)", () => {
      const foodLogs = [food(0, 1100, 160, 80, 15), food(1, 1100, 160, 80, 15), food(2, 1100, 160, 80, 15), food(3, 1100, 160, 80, 15)];
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const w = result.warnings.find(x => x.title === "Severe Caloric Intake Deficit");
      expect(w).toBeDefined();
      expect(w?.category).toBe("energy_intake");
      expect(w?.severity).toBe("critical");
      expect(w?.action).toBe("Raise daily calorie intake toward your 2000 kcal target to keep the deficit within safe boundaries.");
    });

    it("11. L806: Unintended Calorie Surplus (Cut with cals > 110% target)", () => {
      const foodLogs = DAYS7.map(d => food(d, 2400, 150, 250, 80));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Cut");
      const w = result.warnings.find(x => x.title === "Unintended Calorie Surplus");
      expect(w).toBeDefined();
      expect(w?.category).toBe("energy_intake");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Moderate daily intake toward your 2000 kcal Cut target to resume planned fat loss.");
    });

    it("12. L815: Unintended Calorie Deficit (Bulk with cals < 90% target)", () => {
      const foodLogs = DAYS7.map(d => food(d, 2100, 160, 230, 60));
      const result = computeRecoveryData({
        foodLogs,
        sleepLogs: DAYS7.map(d => sleep(d, 480)),
        weightLogs: [],
        currentTime: NOW,
        strategy: "Lean Bulk",
        targetCals: 2600,
        targetPro: 160,
        targetCarbs: 300,
        targetFats: 70,
      });
      const w = result.warnings.find(x => x.title === "Unintended Calorie Deficit");
      expect(w).toBeDefined();
      expect(w?.category).toBe("energy_intake");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Increase daily intake to meet your 2600 kcal target and sustain the surplus needed for weight gain.");
    });

    it("13. L822: Excessive Calorie Surplus (Bulk with cals > 120% target)", () => {
      const foodLogs = DAYS7.map(d => food(d, 3300, 160, 350, 100));
      const result = computeRecoveryData({
        foodLogs,
        sleepLogs: DAYS7.map(d => sleep(d, 480)),
        weightLogs: [],
        currentTime: NOW,
        strategy: "Lean Bulk",
        targetCals: 2600,
        targetPro: 160,
        targetCarbs: 300,
        targetFats: 70,
      });
      const w = result.warnings.find(x => x.title === "Excessive Calorie Surplus");
      expect(w).toBeDefined();
      expect(w?.category).toBe("energy_intake");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Bring daily calories closer to your 2600 kcal target to avoid gaining faster than planned.");
    });

    it("14. L833: Sustained Calorie Drift (Maintenance with cals drifting >= 15%)", () => {
      const foodLogs = DAYS7.map(d => food(d, 2400, 150, 250, 80));
      const result = run(foodLogs, DAYS7.map(d => sleep(d, 480)), [], "Maintenance");
      const w = result.warnings.find(x => x.title === "Sustained Calorie Drift");
      expect(w).toBeDefined();
      expect(w?.category).toBe("energy_intake");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Stabilize daily intake around your 2000 kcal maintenance baseline to preserve energy balance.");
    });

    it("15. L857: Excessive Fat-Loss Rate & Elevated Fat-Loss Rate (Cut)", () => {
      // Critical (>= 1.25% BW/wk): -1.2 kg on 80kg = 1.5%
      const weightLogs = [weigh(6, 81.2), weigh(4, 80.8), weigh(2, 80.4), weigh(0, 80.0)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const w = result.warnings.find(x => x.title === "Excessive Fat-Loss Rate");
      expect(w).toBeDefined();
      expect(w?.category).toBe("weight_trajectory");
      expect(w?.severity).toBe("critical");
      expect(w?.action).toBe("Moderate your rate of loss by bringing daily intake closer to target, or review Adaptive Target recommendations below.");

      // Moderate (1.0% < rate < 1.25%): -0.75 kg on 80kg over 6 days = -0.875 kg/wk = 1.09% BW/wk
      const modWeightLogs = [weigh(6, 80.75), weigh(4, 80.5), weigh(2, 80.25), weigh(0, 80.0)];
      const modResult = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), modWeightLogs, "Cut");
      const modW = modResult.warnings.find(x => x.title === "Elevated Fat-Loss Rate");
      expect(modW).toBeDefined();
      expect(modW?.severity).toBe("moderate");
      expect(modW?.action).toBe("Moderate your rate of loss by bringing daily intake closer to target, or review Adaptive Target recommendations below.");
    });

    it("16. L866: Weight Loss Stagnation (Cut with weight delta > 0.4)", () => {
      const weightLogs = [weigh(6, 79.4), weigh(4, 79.6), weigh(2, 79.8), weigh(0, 80.0)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Cut");
      const w = result.warnings.find(x => x.title === "Weight Loss Stagnation");
      expect(w).toBeDefined();
      expect(w?.category).toBe("weight_trajectory");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Confirm logging accuracy across meals and check your Adaptive Target review for recommended adjustments.");
    });

    it("17. L875: Rapid Weight Gain Rate (Bulk with gain > 1.0% BW/wk)", () => {
      const weightLogs = [weigh(6, 79.0), weigh(4, 79.3), weigh(2, 79.6), weigh(0, 80.0)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Lean Bulk");
      const w = result.warnings.find(x => x.title === "Rapid Weight Gain Rate");
      expect(w).toBeDefined();
      expect(w?.category).toBe("weight_trajectory");
      expect(w?.severity).toBe("critical");
      expect(w?.action).toBe("Moderate intake pace toward your target calories to keep weight gain within the planned rate.");
    });

    it("18. L882: Unintended Weight Loss (Bulk with weight delta < -0.4)", () => {
      const weightLogs = [weigh(6, 80.6), weigh(4, 80.4), weigh(2, 80.2), weigh(0, 80.0)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Lean Bulk");
      const w = result.warnings.find(x => x.title === "Unintended Weight Loss");
      expect(w).toBeDefined();
      expect(w?.category).toBe("weight_trajectory");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Increase daily intake toward target to halt weight loss and restore your planned surplus.");
    });

    it("19. L891: Weight Instability (Maintenance with rate >= 1.0% BW/wk)", () => {
      const weightLogs = [weigh(6, 81.0), weigh(4, 80.6), weigh(2, 80.3), weigh(0, 80.0)];
      const result = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), weightLogs, "Maintenance");
      const w = result.warnings.find(x => x.title === "Weight Instability");
      expect(w).toBeDefined();
      expect(w?.category).toBe("weight_trajectory");
      expect(w?.severity).toBe("moderate");
      expect(w?.action).toBe("Align daily intake with your maintenance target to stabilize scale weight fluctuations.");
    });

    it("20. Empty / uncalibrated logs produce Low Data Confidence warning with hasData: false", () => {
      const emptyResult = computeRecoveryData({
        foodLogs: [],
        sleepLogs: [],
        weightLogs: [],
        currentTime: NOW,
        strategy: "Cut",
        ...TARGETS,
      });
      expect(emptyResult.warnings).toHaveLength(1);
      expect(emptyResult.warnings[0].title).toBe("Low Data Confidence");
      expect(emptyResult.warnings[0].action).toBe("Log at least 3 days of food and sleep to unlock calibrated recovery scoring and physiological alerts.");
      expect(emptyResult.hasData).toBe(false);
      expect(emptyResult.isLocked).toBe(true);
      expect(emptyResult.isStale).toBe(false);
    });
  });

  describe("Step B2 — Unscoreable guard, presentation state, closed dead zones & nightsAbove7", () => {
    it("unlocked account with only 1 recent weigh-in returns hasScoreableFactor: false and finalScore: 0", () => {
      // Earned calibration 10 days ago (still inside 28-day epoch, so unlocked)
      const oldDays = [10, 11, 12, 13, 14, 15, 16];
      const result = run(
        oldDays.map(perfectFood),
        oldDays.map(d => sleep(d, 480)),
        [weigh(0, 79.5)]
      );
      expect(result.isLocked).toBe(false);
      expect(result.isStale).toBe(false);
      expect(result.hasScoreableFactor).toBe(false);
      expect(result.finalScore).toBe(0);
    });

    it("getRecoveryPresentationState maps all 6 states consistently", () => {
      expect(
        getRecoveryPresentationState({ hasData: false, isStale: false, isLocked: true, calibrationProgressDays: 0 }).status
      ).toBe("needs_data");
      expect(
        getRecoveryPresentationState({ hasData: false, isStale: true, isLocked: false }).status
      ).toBe("stale");
      expect(
        getRecoveryPresentationState({ hasData: true, isStale: false, isLocked: true, calibrationProgressDays: 3, calibrationRequiredDays: 7 }).status
      ).toBe("calibrating");
      expect(
        getRecoveryPresentationState({ hasData: true, isStale: false, isLocked: false, hasScoreableFactor: true, finalScore: 82 }).status
      ).toBe("optimal");
      expect(
        getRecoveryPresentationState({ hasData: true, isStale: false, isLocked: false, hasScoreableFactor: true, finalScore: 60 }).status
      ).toBe("moderate");
      expect(
        getRecoveryPresentationState({ hasData: true, isStale: false, isLocked: false, hasScoreableFactor: true, finalScore: 42 }).status
      ).toBe("strained");
    });

    it("closes all 3 RATE_PCT dead zones at 100% nutrition adherence", () => {
      const base = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), [], "Cut");

      // Cut -0.20%/wk (was dead zone (-0.30, -0.13))
      const slowCut = computeAdaptiveTargetReview(
        { ...base, isLocked: false, isStale: false, hasReliableWeightTrend: true, weeklyWeightDelta: -0.16, ratePct: -0.20, expMinPct: -1.0, expMaxPct: -0.30, nutritionScore: 100, consistencyScore: 100 },
        "Cut",
        2000
      );
      expect(slowCut.verdict).toBe("Fat loss is slower than expected");
      expect(slowCut.recommendedCalories).toBe(1850);
      expect(slowCut.expectedImpactText).toContain("-0.14 kg/week");

      // Lean Bulk +0.08%/wk (was dead zone (0.065, 0.10))
      const slowBulk = computeAdaptiveTargetReview(
        { ...base, isLocked: false, isStale: false, hasReliableWeightTrend: true, weeklyWeightDelta: 0.06, ratePct: 0.08, expMinPct: 0.10, expMaxPct: 0.50, nutritionScore: 100, consistencyScore: 100 },
        "Lean Bulk",
        2500
      );
      expect(slowBulk.verdict).toBe("Bulk progress is slower than expected");
      expect(slowBulk.recommendedCalories).toBe(2650);

      // Lean Bulk +0.55%/wk (was dead zone (0.50, 0.64])
      const fastBulk = computeAdaptiveTargetReview(
        { ...base, isLocked: false, isStale: false, hasReliableWeightTrend: true, weeklyWeightDelta: 0.44, ratePct: 0.55, expMinPct: 0.10, expMaxPct: 0.50, nutritionScore: 100, consistencyScore: 100 },
        "Lean Bulk",
        2500
      );
      expect(fastBulk.verdict).toBe("Bulk progress is faster than expected");
      expect(fastBulk.recommendedCalories).toBe(2350);
    });

    it("counts nightsAbove7 across unique sleepByDay entries (never > 7/7) and unifies sleepVariance >= 1.5", () => {
      const doubleSleepDays = DAYS7.flatMap(d => [sleep(d, 450), sleep(d, 450)]);
      const resDouble = run(DAYS7.map(perfectFood), doubleSleepDays, []);
      expect(resDouble.nightsAbove7).toBe(7);

      // Exact 1.5h range: 360m (6h) and 450m (7.5h) -> sleepScore < 75, sleepVariance === 1.5 -> 'consistency'
      const boundarySleep = [sleep(0, 360), sleep(1, 450), sleep(2, 360), sleep(3, 450)];
      const resBoundary = run(DAYS7.map(perfectFood), boundarySleep, []);
      expect(resBoundary.sleepVariance).toBeCloseTo(1.5, 5);
      expect(resBoundary.sleepIssueType).toBe("consistency");
    });

    it("interpolates Recomp instead of hardcoded Maintenance in Adaptive Target", () => {
      const base = run(DAYS7.map(perfectFood), DAYS7.map(d => sleep(d, 480)), [], "Recomp");
      const recompDrift = computeAdaptiveTargetReview(
        { ...base, isLocked: false, isStale: false, hasReliableWeightTrend: true, weeklyWeightDelta: 0.4, ratePct: 0.5, expMinPct: -0.25, expMaxPct: 0.25, nutritionScore: 100, consistencyScore: 100 },
        "Recomp",
        2200,
        null,
        "lbs"
      );
      expect(recompDrift.reasonText).toContain("Recomp protocol");
      expect(recompDrift.reasonText).not.toContain("Maintenance protocol");
      expect(recompDrift.reasonText).toContain("lbs/week");
    });
  });
});
