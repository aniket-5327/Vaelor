/**
 * nutritionCalculations.ts — Canonical daily nutrition aggregation and telemetry helpers.
 *
 * Single authoritative source of truth for daily intake reduction, macro roll-ups,
 * and latest weight resolution across NutritionScreen, FoodLoggerPage, and
 * NutritionalIntelligencePage.
 */

import type { FoodLog } from "../types";
import { isLogOnAdherenceDay } from "./timeTracker";
import { computeDailyNutrientTotals } from "./nutritionCalculators";

export interface DailyNutritionTotals {
  todayMeals: FoodLog[];
  todayCalories: number;
  todayMacros: {
    protein: number;
    carbs: number;
    fats: number;
  };
}

/**
 * Filter food logs for the current adherence day (with 4:30 AM boundary support)
 * and aggregate total calories and macronutrients.
 */
export function getDailyNutritionTotals(
  foodLogs: FoodLog[] = [],
  currentTime: number = Date.now()
): DailyNutritionTotals {
  if (!foodLogs || foodLogs.length === 0) {
    return {
      todayMeals: [],
      todayCalories: 0,
      todayMacros: { protein: 0, carbs: 0, fats: 0 },
    };
  }

  const todayMeals = foodLogs
    .filter((log) => isLogOnAdherenceDay(log, currentTime))
    .sort((a, b) => b.timestamp - a.timestamp);

  const totals = computeDailyNutrientTotals(foodLogs, currentTime);

  return {
    todayMeals,
    todayCalories: Math.round(totals.calories),
    todayMacros: {
      protein: Math.round(totals.proteinGrams * 10) / 10,
      carbs: Math.round(totals.carbGrams * 10) / 10,
      fats: Math.round(totals.fatGrams * 10) / 10,
    },
  };
}
