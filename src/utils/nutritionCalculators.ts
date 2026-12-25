import { FoodLog } from "../types";
import { isLogOnAdherenceDay } from "./timeTracker";
import { formatWeightRate } from "./formatters";

export type CalorieTargetStatus = "empty" | "under" | "on_target" | "over";

/**
 * Canonical calorie target classification shared across Dashboard and Progress.
 * - empty: consumed <= 0 or target <= 0 (or non-finite)
 * - under: consumed < 90% of target
 * - on_target: 90% to 110% of target (inclusive)
 * - over: consumed > 110% of target
 */
export function computeCalorieTargetStatus(consumed: number, target: number): CalorieTargetStatus {
  if (!Number.isFinite(consumed) || !Number.isFinite(target) || consumed <= 0 || target <= 0) {
    return "empty";
  }
  if (consumed < target * 0.9) return "under";
  if (consumed <= target * 1.1) return "on_target";
  return "over";
}

export interface ProjectedWeightChangeResult {
  text: string;
  fullDays: number;
  avgSurplusDeficit: number;
  kgPerWeek: number | null;
}

/**
 * Computes intake-based theoretical weekly weight change from daily calorie totals
 * relative to maintenance TDEE (NOT targetCalories).
 * Counts only full logging days (>= 40% of targetCals) and requires >= 5 full days.
 */
export function computeProjectedWeightChange(
  dailyCalories: number[],
  tdee: number,
  targetCals: number,
  weightUnit: "kg" | "lbs" = "kg"
): ProjectedWeightChangeResult {
  if (!Number.isFinite(tdee) || tdee <= 0 || !Number.isFinite(targetCals) || targetCals <= 0) {
    return { text: "Log 5+ full days for weekly pace", fullDays: 0, avgSurplusDeficit: 0, kgPerWeek: null };
  }

  const minFullDayCalories = targetCals * 0.4;
  const fullDayValues = dailyCalories.filter(
    (cals) => Number.isFinite(cals) && cals >= minFullDayCalories
  );
  const fullDays = fullDayValues.length;

  if (fullDays < 5) {
    return { text: "Log 5+ full days for weekly pace", fullDays, avgSurplusDeficit: 0, kgPerWeek: null };
  }

  const totalSurplus = fullDayValues.reduce((acc, cals) => acc + (cals - tdee), 0);
  const avgSurplusDeficit = totalSurplus / fullDays;
  const kgPerWeek = (avgSurplusDeficit * 7) / 7700;

  let coreText: string;
  if (Math.abs(kgPerWeek) < 0.05) {
    coreText = "Intake matching maintenance";
  } else {
    const rate = formatWeightRate(kgPerWeek, weightUnit, "week");
    const label = kgPerWeek < 0 ? "Intake Deficit" : "Intake Surplus";
    coreText = `${rate} (${label})`;
  }

  const text =
    fullDays < 7
      ? `Preliminary estimate: ${coreText}`
      : Math.abs(kgPerWeek) < 0.05
      ? coreText
      : `Theoretical: ${coreText}`;

  return { text, fullDays, avgSurplusDeficit, kgPerWeek };
}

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
