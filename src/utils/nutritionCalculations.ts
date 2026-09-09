/**
 * nutritionCalculations.ts — Canonical daily nutrition aggregation and telemetry helpers.
 *
 * Single authoritative source of truth for daily intake reduction, macro roll-ups,
 * and latest weight resolution across NutritionScreen, FoodLoggerPage, and
 * NutritionalIntelligencePage.
 */

import type { FoodLog, WeightLog } from "../types";
import { isLogOnAdherenceDay } from "./timeTracker";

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

  let todayCalories = 0;
  let protein = 0;
  let carbs = 0;
  let fats = 0;

  for (const meal of todayMeals) {
    todayCalories += meal.calories;
    protein += meal.protein;
    carbs += meal.carbs;
    fats += meal.fats;
  }

  return {
    todayMeals,
    todayCalories: Math.round(todayCalories),
    todayMacros: {
      protein: Math.round(protein * 10) / 10,
      carbs: Math.round(carbs * 10) / 10,
      fats: Math.round(fats * 10) / 10,
    },
  };
}

/**
 * Resolves the user's latest recorded bodyweight in kg.
 * Order of precedence:
 *  1. Most recent valid entry in weightLogs (timestamp <= currentTime)
 *  2. Onboarding/profile fallback weight from answers
 *  3. null if neither exists or is invalid (avoids inventing arbitrary weight)
 */
export function resolveLatestWeightKg(
  weightLogs?: WeightLog[],
  fallbackWeightKg?: number,
  currentTime: number = Date.now()
): number | null {
  if (weightLogs && weightLogs.length > 0) {
    const valid = weightLogs.filter(
      (w) => typeof w.weight === "number" && w.weight > 0 && w.timestamp <= currentTime
    );
    if (valid.length > 0) {
      valid.sort((a, b) => b.timestamp - a.timestamp);
      return valid[0].weight;
    }
  }

  if (typeof fallbackWeightKg === "number" && fallbackWeightKg > 0) {
    return fallbackWeightKg;
  }

  return null;
}
