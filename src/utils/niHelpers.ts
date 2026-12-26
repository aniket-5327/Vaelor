/**
 * Nutritional Intelligence helper functions.
 * Pure calculation utilities — no React, no state.
 */

import { NIFood } from "../types";

// g and kg are universal — piece and serving use food-specific values
const UNIT_SCALE_FALLBACK: Record<string, number> = {
  g: 1,
  ml: 1,
  kg: 1000,
  serving: 150, // fallback only — food.gramsPerServing takes priority
  piece: 100,   // fallback only — food.gramsPerPiece takes priority
};

export function resolveGrams(food: NIFood, qty: number, unit: string): number {
  if (unit === "g" || unit === "ml") return qty;
  if (unit === "kg")      return qty * 1000;
  if (unit === "piece")   return qty * (food.gramsPerPiece   ?? 100);
  if (unit === "serving") {
    if (food.gramsPerServing != null && food.gramsPerServing > 0) {
      return qty * food.gramsPerServing;
    }
    // Safe category-aware fallbacks for missing gramsPerServing
    if (food.category === "Fats & Nuts" || food.category === "Fats") {
      return qty * 15; // 15g serving for fats/oils/nuts
    }
    if (food.category === "Beverages" || food.category === "Drinks") {
      return qty * 240; // 240g serving for beverages
    }
    return qty * 150; // standard 150g fallback for general meals
  }
  return qty * (UNIT_SCALE_FALLBACK[unit] ?? 1);
}

export function calcNI(food: NIFood, qty: number, unit: string) {
  const grams = resolveGrams(food, qty, unit);
  const scale = grams / 100;
  return {
    calories: Math.round(food.cal  * scale),
    protein:  Math.round(food.pro  * scale * 10) / 10,
    carbs:    Math.round(food.carb * scale * 10) / 10,
    fat:      Math.round(food.fat  * scale * 10) / 10,
    grams:    Math.round(grams),
  };
}
