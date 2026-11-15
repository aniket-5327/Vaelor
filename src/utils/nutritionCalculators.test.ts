import { describe, it, expect } from "vitest";
import { computeDailyNutrientTotals } from "./nutritionCalculators";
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
