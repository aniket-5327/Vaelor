/**
 * Nutritional Intelligence helper functions.
 * Pure calculation utilities — no React, no state.
 */

import { NIFood } from "../types";

// g and kg are universal — piece and serving use food-specific values
const UNIT_SCALE_FALLBACK: Record<string, number> = {
  g: 1,
  kg: 1000,
  serving: 150, // fallback only — food.gramsPerServing takes priority
  piece: 100,   // fallback only — food.gramsPerPiece takes priority
};

export function resolveGrams(food: NIFood, qty: number, unit: string): number {
  if (unit === "g")       return qty;
  if (unit === "kg")      return qty * 1000;
  if (unit === "piece")   return qty * (food.gramsPerPiece   ?? 100);
  if (unit === "serving") return qty * (food.gramsPerServing ?? 150);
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
