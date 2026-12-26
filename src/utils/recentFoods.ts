/**
 * Recent Foods localStorage utilities.
 * Tracks the last 10 foods logged by the user.
 */

import { NIFood } from "../types";
import { safeSetItem } from "./storageSync";

export type RecentFoodUnit = "g" | "ml" | "kg" | "serving" | "piece";

export const RECENT_FOODS_KEY = "vaelor_recent_foods";
const RECENT_FOODS_MAX = 10;
const ALLOWED_RECENT_UNITS = new Set<string>(["g", "ml", "kg", "serving", "piece"]);

const isFiniteNonNegative = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

export interface RecentFoodEntry {
  food: NIFood;
  lastQty: number;
  lastUnit: RecentFoodUnit;
}

export function loadRecentFoods(): RecentFoodEntry[] | null {
  try {
    const raw = localStorage.getItem(RECENT_FOODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e: any) =>
      e && e.food &&
      typeof e.food.name === "string" &&
      e.food.name.trim().length > 0 &&
      isFiniteNonNegative(e.food.cal) &&
      isFiniteNonNegative(e.food.pro) &&
      isFiniteNonNegative(e.food.carb) &&
      isFiniteNonNegative(e.food.fat) &&
      typeof e.lastQty === "number" &&
      Number.isFinite(e.lastQty) &&
      e.lastQty > 0 &&
      typeof e.lastUnit === "string" &&
      ALLOWED_RECENT_UNITS.has(e.lastUnit)
    );
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${RECENT_FOODS_KEY}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

export function saveRecentFood(
  food: NIFood,
  qty: number,
  unit: RecentFoodUnit
): boolean {
  if (!Number.isFinite(qty) || qty <= 0 || !ALLOWED_RECENT_UNITS.has(unit)) {
    return false;
  }
  try {
    const loaded = loadRecentFoods();
    if (!loaded) return false;
    const existing = loaded.filter(e => e.food.name !== food.name);
    const updated: RecentFoodEntry[] = [{ food, lastQty: qty, lastUnit: unit }, ...existing].slice(0, RECENT_FOODS_MAX);
    return safeSetItem(RECENT_FOODS_KEY, JSON.stringify(updated));
  } catch {
    return false;
  }
}
