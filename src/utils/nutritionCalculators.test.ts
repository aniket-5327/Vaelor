import { describe, it, expect } from "vitest";
import {
  computeDailyNutrientTotals,
  computeCalorieTargetStatus,
  computeProjectedWeightChange,
  isProteinOnTarget,
  getDailyNutritionTotals,
} from "./nutritionCalculators";
import { FoodLog } from "../types";

describe("computeDailyNutrientTotals", () => {
  it("returns zero totals when foodLogs is empty or undefined", () => {
    expect(computeDailyNutrientTotals(undefined, Date.now())).toEqual({
      calories: 0,
      proteinGrams: 0,
      carbGrams: 0,
      fatGrams: 0,
      entryCount: 0,
    });

    expect(computeDailyNutrientTotals([], Date.now())).toEqual({
      calories: 0,
      proteinGrams: 0,
      carbGrams: 0,
      fatGrams: 0,
      entryCount: 0,
    });
  });

  it("aggregates all food logs on the same adherence day", () => {
    // Reference timestamp: 12:00 PM (Noon)
    const baseTime = new Date("2026-05-15T12:00:00Z").getTime();

    const logs: FoodLog[] = [
      {
        id: "log-1",
        name: "Oatmeal",
        calories: 350,
        protein: 15,
        carbs: 60,
        fats: 6,
        timestamp: baseTime - 2 * 3600 * 1000, // 10:00 AM
      },
      {
        id: "log-2",
        name: "Chicken Salad",
        calories: 550,
        protein: 45,
        carbs: 20,
        fats: 25,
        timestamp: baseTime + 2 * 3600 * 1000, // 2:00 PM
      },
    ];

    const totals = computeDailyNutrientTotals(logs, baseTime);
    expect(totals).toEqual({
      calories: 900,
      proteinGrams: 60,
      carbGrams: 80,
      fatGrams: 31,
      entryCount: 2,
    });
  });

  it("excludes logs on adjacent adherence days", () => {
    const baseTime = new Date("2026-05-15T12:00:00Z").getTime();

    const logs: FoodLog[] = [
      {
        id: "log-today",
        name: "Today Snack",
        calories: 200,
        protein: 10,
        carbs: 25,
        fats: 5,
        timestamp: baseTime,
      },
      {
        id: "log-yesterday",
        name: "Yesterday Dinner",
        calories: 800,
        protein: 50,
        carbs: 70,
        fats: 30,
        timestamp: baseTime - 24 * 3600 * 1000, // Exactly 24 hours earlier
      },
      {
        id: "log-tomorrow",
        name: "Tomorrow Breakfast",
        calories: 400,
        protein: 20,
        carbs: 45,
        fats: 10,
        timestamp: baseTime + 24 * 3600 * 1000, // Exactly 24 hours later
      },
    ];

    const totals = computeDailyNutrientTotals(logs, baseTime);
    expect(totals.entryCount).toBe(1);
    expect(totals.calories).toBe(200);
    expect(totals.proteinGrams).toBe(10);
  });

  it("coalesces NaN, non-finite, and negative nutrient numbers to 0", () => {
    const baseTime = Date.now();
    const logs: FoodLog[] = [
      {
        id: "log-corrupt",
        name: "Corrupt Item",
        calories: -50,
        protein: 20,
        carbs: Infinity,
        fats: -5,
        timestamp: baseTime,
      },
    ];

    const totals = computeDailyNutrientTotals(logs, baseTime);
    expect(totals.calories).toBe(0);
    expect(totals.proteinGrams).toBe(20);
    expect(totals.carbGrams).toBe(0);
    expect(totals.fatGrams).toBe(0);
    expect(totals.entryCount).toBe(1);
  });
});

describe("computeCalorieTargetStatus", () => {
  it("classifies 0, invalid, and non-positive targets as empty", () => {
    expect(computeCalorieTargetStatus(0, 2000)).toBe("empty");
    expect(computeCalorieTargetStatus(-100, 2000)).toBe("empty");
    expect(computeCalorieTargetStatus(1500, 0)).toBe("empty");
    expect(computeCalorieTargetStatus(1500, -2000)).toBe("empty");
    expect(computeCalorieTargetStatus(NaN, 2000)).toBe("empty");
  });

  it("classifies tiny intake (10 kcal) and < 90% as under, never on_target", () => {
    expect(computeCalorieTargetStatus(10, 2500)).toBe("under");
    expect(computeCalorieTargetStatus(1799, 2000)).toBe("under");
  });

  it("classifies 90%-110% inclusive as on_target", () => {
    expect(computeCalorieTargetStatus(1800, 2000)).toBe("on_target");
    expect(computeCalorieTargetStatus(2000, 2000)).toBe("on_target");
    expect(computeCalorieTargetStatus(2100, 2000)).toBe("on_target");
    expect(computeCalorieTargetStatus(2200, 2000)).toBe("on_target");
  });

  it("classifies > 110% as over", () => {
    expect(computeCalorieTargetStatus(2201, 2000)).toBe("over");
    expect(computeCalorieTargetStatus(3000, 2000)).toBe("over");
  });
});

describe("computeProjectedWeightChange", () => {
  it("requires >= 5 full days (>= 40% of target) and ignores partial snack days", () => {
    // 4 full days + 3 partial snack days (< 40% of 2000 = 800)
    const result = computeProjectedWeightChange(
      [2000, 2000, 2000, 2000, 200, 300, 0],
      2500,
      2000,
      "kg"
    );
    expect(result.fullDays).toBe(4);
    expect(result.kgPerWeek).toBeNull();
    expect(result.text).toBe("Log 5+ full days for weekly pace");
  });

  it("subtracts TDEE (not targetCals) so hitting a Cut target reports a deficit", () => {
    // TDEE = 2500, Cut target = 2000 -> eating 2000 every day = -500 kcal/day = -0.45 kg/week
    const result = computeProjectedWeightChange(
      [2000, 2000, 2000, 2000, 2000, 2000, 2000],
      2500,
      2000,
      "kg"
    );
    expect(result.fullDays).toBe(7);
    expect(result.avgSurplusDeficit).toBe(-500);
    expect(result.text).toBe("Theoretical: -0.45 kg/week (Intake Deficit)");
  });

  it("formats preliminary estimates for 5-6 full days and converts to lbs/week", () => {
    // 5 days at 2000 vs 2500 TDEE -> -0.4545 kg/wk -> -1.00 lbs/week
    const result = computeProjectedWeightChange(
      [2000, 2000, 2000, 2000, 2000, 0, 0],
      2500,
      2000,
      "lbs"
    );
    expect(result.fullDays).toBe(5);
    expect(result.text).toBe("Preliminary estimate: -1.00 lbs/week (Intake Deficit)");
  });

  it("reports maintenance when intake matches TDEE within ±0.05 kg/week", () => {
    const result = computeProjectedWeightChange(
      [2500, 2490, 2510, 2500, 2505, 2495, 2500],
      2500,
      2000,
      "kg"
    );
    expect(result.text).toBe("Intake matching maintenance");
  });
});

describe("isProteinOnTarget", () => {
  it("returns false for 0, 89%, non-positive target, and non-finite inputs", () => {
    expect(isProteinOnTarget(0, 160)).toBe(false);
    expect(isProteinOnTarget(142.4, 160)).toBe(false); // 89%
    expect(isProteinOnTarget(160, 0)).toBe(false);
    expect(isProteinOnTarget(160, -100)).toBe(false);
    expect(isProteinOnTarget(NaN, 160)).toBe(false);
  });

  it("returns true at 90% and 100%+ of target", () => {
    expect(isProteinOnTarget(144, 160)).toBe(true); // exact 90%
    expect(isProteinOnTarget(160, 160)).toBe(true); // 100%
    expect(isProteinOnTarget(190, 160)).toBe(true); // > 100%
  });
});

describe("getDailyNutritionTotals", () => {
  it("returns empty defaults for missing or empty logs", () => {
    expect(getDailyNutritionTotals([], Date.now())).toEqual({
      todayMeals: [],
      todayCalories: 0,
      todayMacros: { protein: 0, carbs: 0, fats: 0 },
    });
  });

  it("sorts today's meals newest-first and rounds calories to integer and macros to 0.1g", () => {
    const baseTime = new Date("2026-05-15T12:00:00Z").getTime();
    const logs: FoodLog[] = [
      { id: "older", name: "Oats", calories: 300.4, protein: 10.14, carbs: 50.25, fats: 5.06, timestamp: baseTime - 3600 * 1000 },
      { id: "newer", name: "Chicken", calories: 450.3, protein: 40.24, carbs: 10.12, fats: 12.11, timestamp: baseTime + 60 * 1000 },
    ];

    const res = getDailyNutritionTotals(logs, baseTime);
    expect(res.todayMeals.map((m) => m.id)).toEqual(["newer", "older"]);
    expect(res.todayCalories).toBe(751);
    expect(res.todayMacros).toEqual({ protein: 50.4, carbs: 60.4, fats: 17.2 });
  });
});
