import { Capacitor, registerPlugin } from "@capacitor/core";
import type { NIFood } from "../types";
import type { BundledBarcodeEntry } from "./niBarcodeLookup.generated";

export interface NativeFoodRow {
  name: string;
  cal: number;
  pro: number;
  carb: number;
  fat: number;
  category: string;
  serving_g: number;
  grams_per_piece?: number;
  serving_display?: string;
  barcode?: string;
  source_id: string;
}

interface FoodDbNativePlugin {
  searchFoods(options: { query: string; limit?: number }): Promise<{ results: NativeFoodRow[] }>;
  lookupBarcode(options: { barcode: string }): Promise<{ found: boolean; food?: NativeFoodRow }>;
  getMeta(): Promise<Record<string, string>>;
}

const FoodDb = registerPlugin<FoodDbNativePlugin>("FoodDb");

const SOURCE_ID_DISPLAY_NAMES: Record<string, string> = {
  usda_branded_2026: "USDA Branded (CC0)",
  canada_cnf_2026: "Health Canada CNF 2026",
  anuvaad_indb_2024: "Anuvaad INDB 2024",
};

const BARCODE_DIGITS_RE = /^\d{8,14}$/;

export function isNativeFoodDbAvailable(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function mapNativeRowToNIFood(row: NativeFoodRow | null | undefined): NIFood | null {
  if (!row || typeof row.name !== "string" || !row.name.trim()) return null;
  if (
    typeof row.cal !== "number" || !Number.isFinite(row.cal) ||
    typeof row.pro !== "number" || !Number.isFinite(row.pro) ||
    typeof row.carb !== "number" || !Number.isFinite(row.carb) ||
    typeof row.fat !== "number" || !Number.isFinite(row.fat)
  ) {
    return null;
  }

  const food: NIFood = {
    name: row.name,
    cal: row.cal,
    pro: row.pro,
    carb: row.carb,
    fat: row.fat,
    category: typeof row.category === "string" && row.category.trim() ? row.category : "General",
  };

  if (typeof row.serving_g === "number" && Number.isFinite(row.serving_g) && row.serving_g > 0) {
    food.gramsPerServing = row.serving_g;
  }
  if (
    typeof row.grams_per_piece === "number" &&
    Number.isFinite(row.grams_per_piece) &&
    row.grams_per_piece > 0
  ) {
    food.gramsPerPiece = row.grams_per_piece;
  }
  return food;
}

export function mapNativeRowToBarcodeEntry(
  row: NativeFoodRow | null | undefined
): BundledBarcodeEntry | null {
  if (!row || typeof row.name !== "string" || !row.name.trim()) return null;
  if (
    typeof row.cal !== "number" || !Number.isFinite(row.cal) ||
    typeof row.pro !== "number" || !Number.isFinite(row.pro) ||
    typeof row.carb !== "number" || !Number.isFinite(row.carb) ||
    typeof row.fat !== "number" || !Number.isFinite(row.fat)
  ) {
    return null;
  }

  const servingSizeGrams =
    typeof row.serving_g === "number" && Number.isFinite(row.serving_g) && row.serving_g > 0
      ? row.serving_g
      : 0;
  const rawDisplay = typeof row.serving_display === "string" ? row.serving_display.trim() : "";
  const servingSizeDisplay = rawDisplay || (servingSizeGrams > 0 ? `${servingSizeGrams}g` : "");
  const sourceName = SOURCE_ID_DISPLAY_NAMES[row.source_id] ?? "";

  return {
    name: row.name,
    calories: row.cal,
    protein: row.pro,
    carbs: row.carb,
    fat: row.fat,
    servingSizeGrams,
    servingSizeDisplay,
    hasServingSize: servingSizeGrams > 0 && servingSizeDisplay.length > 0,
    sourceName,
  };
}

export async function searchTier2NativeFoods(query: string, limit = 30): Promise<NIFood[]> {
  if (!isNativeFoodDbAvailable()) return [];
  const trimmed = (query || "").trim();
  if (trimmed.length < 2) return [];

  const clampedLimit = Math.max(1, Math.min(50, Math.floor(limit) || 30));
  try {
    const response = await FoodDb.searchFoods({ query: trimmed, limit: clampedLimit });
    if (!response || !Array.isArray(response.results)) return [];
    const foods: NIFood[] = [];
    for (const row of response.results) {
      const mapped = mapNativeRowToNIFood(row);
      if (mapped) foods.push(mapped);
    }
    return foods;
  } catch (err) {
    console.warn("Native Tier 2 food search failed:", err);
    return [];
  }
}

export async function lookupNativeBarcode(barcode: string): Promise<BundledBarcodeEntry | null> {
  if (!isNativeFoodDbAvailable()) return null;
  const digits = (barcode || "").replace(/\D/g, "");
  if (!BARCODE_DIGITS_RE.test(digits)) return null;

  try {
    const response = await FoodDb.lookupBarcode({ barcode: digits });
    if (!response || !response.found || !response.food) return null;
    return mapNativeRowToBarcodeEntry(response.food);
  } catch (err) {
    console.warn("Native Tier 2 barcode lookup failed:", err);
    return null;
  }
}
