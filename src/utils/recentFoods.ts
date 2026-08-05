/**
 * Recent Foods localStorage utilities.
 * Tracks the last 10 foods logged by the user.
 */

import { NIFood } from "../types";
import { safeSetItem } from "./storageSync";

export const RECENT_FOODS_KEY = "vaelor_recent_foods";
const RECENT_FOODS_MAX = 10;

export interface RecentFoodEntry {
  food: NIFood;
  lastQty: number;
  lastUnit: "g" | "kg" | "serving" | "piece";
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
      typeof e.food.cal === "number" &&
      typeof e.food.pro === "number" &&
      typeof e.lastQty === "number" &&
      typeof e.lastUnit === "string"
    );
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${RECENT_FOODS_KEY}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

export function saveRecentFood(food: NIFood, qty: number, unit: "g" | "kg" | "serving" | "piece") {
  try {
    const loaded = loadRecentFoods();
    if (!loaded) return;
    const existing = loaded.filter(e => e.food.name !== food.name);
    const updated: RecentFoodEntry[] = [{ food, lastQty: qty, lastUnit: unit }, ...existing].slice(0, RECENT_FOODS_MAX);
    safeSetItem(RECENT_FOODS_KEY, JSON.stringify(updated));
  } catch {
    // Non-fatal
  }
}
