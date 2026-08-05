import { describe, it, expect } from "vitest";
import { FoodLog, SleepLog, WeightLog } from "../types";
import { getAdherenceDateStr } from "./timeTracker";
import { computeCalibration, computeRecoveryData } from "./recoveryEngine";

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
      expect(result.finalScore).toBe(8);
      expect(result.confidence).toBe("Low");
      expect(result.hasData).toBe(false);
      expect(result.isStale).toBe(true);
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

      expect(result.warnings).toHaveLength(2);
      expect(result.warnings[0].message).toBe("Protein critically low: deficit exceeds 30 g on 3 days this week.");
      expect(result.warnings[0].severity).toBe("critical");
      expect(result.warnings[1].message).toBe("Sustained calorie drift: intake off target by > 150 kcal on 3 days.");
      expect(result.warnings[1].severity).toBe("critical");
      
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
});
