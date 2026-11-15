import { FoodLog } from "../types";
import { isLogOnAdherenceDay } from "./timeTracker";

export interface DailyNutrientTotals {
  calories: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  entryCount: number;
}

/**
 * Computes deterministic aggregate nutrient totals for food logs belonging to
 * the adherence day of the specified targetTimestamp.
 *
 * Adherence day boundaries are resolved via isLogOnAdherenceDay (canonical 4:00 AM cutoff).
 * Non-finite numbers are safely coalesced to 0.
 */
export function computeDailyNutrientTotals(
  foodLogs: FoodLog[] | undefined,
  targetTimestamp: number
): DailyNutrientTotals {
  if (!foodLogs || foodLogs.length === 0) {
    return { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0, entryCount: 0 };
  }

  return foodLogs
    .filter((log) => isLogOnAdherenceDay(log, targetTimestamp))
    .reduce(
      (acc, log) => ({
        calories: acc.calories + (Number.isFinite(log.calories) ? Math.max(0, log.calories) : 0),
        proteinGrams: acc.proteinGrams + (Number.isFinite(log.protein) ? Math.max(0, log.protein) : 0),
        carbGrams: acc.carbGrams + (Number.isFinite(log.carbs) ? Math.max(0, log.carbs) : 0),
        fatGrams: acc.fatGrams + (Number.isFinite(log.fats) ? Math.max(0, log.fats) : 0),
        entryCount: acc.entryCount + 1,
      }),
      { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0, entryCount: 0 }
    );
}
