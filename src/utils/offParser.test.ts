/**
 * offParser — the barcode-scan bug this repo shipped on 2026-08-05.
 *
 * THE INCIDENT: OpenFoodFacts sometimes returns a missing nutrition field as
 * `""` or `null` instead of omitting it. `Number("")` and `Number(null)` are
 * both `0`, and `isNaN(0)` is `false` — so the old parser read an absent
 * field as a present, valid zero. A scan wrote that "0 0 0" to the shared
 * Firestore cache; every later scan of the same barcode, by any user, served
 * the corrupted entry straight from cache.
 *
 * Group 1 below is that bug, pinned exactly as OFF actually sends it. Every
 * other group covers the surrounding logic (energy-unit conversion, serving
 * size parsing, the plausibility gate) because none of it had a test either.
 */

import { describe, expect, it } from "vitest";
import { cleanServingDisplay, isNutritionPlausible, parseOFFProduct } from "./offParser";

describe("Group 1 — the incident: empty/null fields must not become a present zero", () => {
  it("OFF sending every field as an empty string parses as fully unavailable", () => {
    const result = parseOFFProduct({
      status: 1,
      product: {
        product_name: "Empty String Bug",
        nutriments: {
          "energy-kcal_100g": "",
          "proteins_100g": "",
          "carbohydrates_100g": "",
          "fat_100g": "",
        },
      },
    }, 1);

    expect(result?.hasCalories).toBe(false);
    expect(result?.hasProtein).toBe(false);
    expect(result?.hasCarbs).toBe(false);
    expect(result?.hasFat).toBe(false);
    expect(result?.nutritionUnavailable).toBe(true);
    // Values are 0, but that must never be read without checking hasX first —
    // the invariant this whole module exists to protect.
    expect(result?.calories).toBe(0);
  });

  it("OFF sending every field as null behaves identically to empty string", () => {
    const result = parseOFFProduct({
      status: 1,
      product: {
        product_name: "Null Bug",
        nutriments: {
          "energy-kcal_100g": null,
          "proteins_100g": null,
          "carbohydrates_100g": null,
          "fat_100g": null,
        },
      },
    }, 1);

    expect(result?.hasCalories).toBe(false);
    expect(result?.hasProtein).toBe(false);
    expect(result?.hasCarbs).toBe(false);
    expect(result?.hasFat).toBe(false);
    expect(result?.nutritionUnavailable).toBe(true);
  });

  it("a GENUINE zero (0g fat on a diet soda) still parses as present — this is the trap", () => {
    // The fix must reject "" and null without also rejecting a real 0. This is
    // the test that would have caught a sloppy fix like `if (!value) return false`.
    const result = parseOFFProduct({
      status: 1,
      product: {
        product_name: "Diet Soda",
        nutriments: {
          "energy-kcal_100g": 0,
          "proteins_100g": 0,
          "carbohydrates_100g": 0,
          "fat_100g": 0,
        },
      },
    }, 1);

    expect(result?.hasCalories).toBe(true);
    expect(result?.hasProtein).toBe(true);
    expect(result?.hasCarbs).toBe(true);
    expect(result?.hasFat).toBe(true);
    expect(result?.nutritionUnavailable).toBe(false);
    expect(result?.calories).toBe(0);
  });
});

describe("Group 2 — a normal, fully-populated product", () => {
  it("parses calories, macros, brand-folded name and serving size together", () => {
    const result = parseOFFProduct({
      status: 1,
      product: {
        product_name: "Cola",
        brands: "Acme",
        nutriments: {
          "energy-kcal_100g": 42,
          "proteins_100g": 0,
          "carbohydrates_100g": 10.6,
          "fat_100g": 0,
        },
        serving_size: "330 ml",
      },
    }, 1);

    expect(result).toEqual({
      name: "Acme - Cola",
      calories: 42,
      protein: 0,
      carbs: 10.6,
      fat: 0,
      servingSizeGrams: 330,
      servingSizeDisplay: "330 ml",
      hasCalories: true,
      hasProtein: true,
      hasCarbs: true,
      hasFat: true,
      hasServingSize: true,
      nutritionUnavailable: false,
      schemaVersion: 1,
    });
  });
});

describe("Group 3 — malformed input never throws", () => {
  it("status !== 1 (OFF 'product not found') returns null", () => {
    expect(parseOFFProduct({ status: 0 }, 1)).toBeNull();
  });

  it("null input returns null", () => {
    expect(parseOFFProduct(null, 1)).toBeNull();
  });

  it("an empty object returns null", () => {
    expect(parseOFFProduct({}, 1)).toBeNull();
  });
});

describe("Group 4 — the energy field priority chain and unit conversion", () => {
  it("energy-kcal_100g wins over the generic energy_100g field when both are present", () => {
    const result = parseOFFProduct({
      status: 1,
      product: {
        product_name: "Priority Test",
        nutriments: { "energy-kcal_100g": 100, "energy_100g": 999, "energy_unit": "kcal" },
      },
    }, 1);
    expect(result?.calories).toBe(100);
  });

  it("generic energy_100g with no unit defaults to kJ (OFF's default) and converts", () => {
    // 1000 kJ / 4.184 = 239.005... -> rounds to 239.
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "KJ Test", nutriments: { "energy_100g": 1000 } },
    }, 1);
    expect(result?.calories).toBe(239);
  });

  it("generic energy_100g with energy_unit: kcal is read as kcal, not divided", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "Kcal-unit Test", nutriments: { "energy_100g": 239, "energy_unit": "kcal" } },
    }, 1);
    expect(result?.calories).toBe(239);
  });

  it("the energy-kj_100g fallback field also converts to kcal", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "KJ field Test", nutriments: { "energy-kj_100g": 1000 } },
    }, 1);
    expect(result?.calories).toBe(239);
  });
});

describe("Group 5 — the plausibility gate rejects corrupt data, not just missing data", () => {
  it("real incident: cocoa listed at 4843 kcal/100g is rejected outright", () => {
    const result = parseOFFProduct({
      status: 1,
      product: {
        product_name: "Corrupt Cocoa",
        nutriments: {
          "energy-kcal_100g": 4843,
          "proteins_100g": 20,
          "carbohydrates_100g": 30,
          "fat_100g": 10,
        },
      },
    }, 1);
    expect(result?.nutritionUnavailable).toBe(true);
    expect(result?.hasCalories).toBe(false);
    expect(result?.calories).toBe(0);
  });

  it("real incident: whey isolate claiming 300g protein per 100g is rejected outright", () => {
    const result = parseOFFProduct({
      status: 1,
      product: {
        product_name: "Corrupt Whey",
        nutriments: { "energy-kcal_100g": 400, "proteins_100g": 300 },
      },
    }, 1);
    expect(result?.nutritionUnavailable).toBe(true);
    expect(result?.hasProtein).toBe(false);
  });

  describe("isNutritionPlausible boundaries — the energy floor and ceiling are inclusive", () => {
    // floor = (9*fat + 4*protein) * 0.8, calories rejected only when STRICTLY below it.
    it("calories exactly at the floor pass", () => {
      const floor = (9 * 10 + 4 * 10) * 0.8; // 112
      expect(isNutritionPlausible({
        calories: floor, protein: 10, carbs: 0, fat: 10,
        hasCalories: true, hasProtein: true, hasCarbs: false, hasFat: true,
      })).toBe(true);
    });

    it("one kcal below the floor is rejected", () => {
      const floor = (9 * 10 + 4 * 10) * 0.8;
      expect(isNutritionPlausible({
        calories: floor - 1, protein: 10, carbs: 0, fat: 10,
        hasCalories: true, hasProtein: true, hasCarbs: false, hasFat: true,
      })).toBe(false);
    });

    // ceiling = (4*pro + 4*carb + 9*fat) * 3, rejected only when STRICTLY above it.
    it("calories exactly at the ceiling pass", () => {
      const ceiling = (4 * 10 + 4 * 10 + 9 * 10) * 3; // 510
      expect(isNutritionPlausible({
        calories: ceiling, protein: 10, carbs: 10, fat: 10,
        hasCalories: true, hasProtein: true, hasCarbs: true, hasFat: true,
      })).toBe(true);
    });

    it("one kcal above the ceiling is rejected", () => {
      const ceiling = (4 * 10 + 4 * 10 + 9 * 10) * 3;
      expect(isNutritionPlausible({
        calories: ceiling + 1, protein: 10, carbs: 10, fat: 10,
        hasCalories: true, hasProtein: true, hasCarbs: true, hasFat: true,
      })).toBe(false);
    });

    it("a negative present value is always rejected, regardless of magnitude", () => {
      expect(isNutritionPlausible({
        calories: -5, protein: 0, carbs: 0, fat: 0,
        hasCalories: true, hasProtein: false, hasCarbs: false, hasFat: false,
      })).toBe(false);
    });
  });
});

describe("Group 6 — serving size parsing", () => {
  it("parses a plain gram value", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "X", nutriments: { "energy-kcal_100g": 50 }, serving_size: "30 g" },
    }, 1);
    expect(result?.servingSizeGrams).toBe(30);
    expect(result?.hasServingSize).toBe(true);
  });

  it("converts ounces to grams", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "X", nutriments: { "energy-kcal_100g": 50 }, serving_size: "1 oz" },
    }, 1);
    expect(result?.servingSizeGrams).toBe(28); // Math.round(28.3495)
    expect(result?.hasServingSize).toBe(true);
  });

  it("preserves legitimate 100g serving_size metadata instead of erasing hasServingSize", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "Dahi Cup", nutriments: { "energy-kcal_100g": 60 }, serving_size: "100g" },
    }, 1);
    expect(result?.servingSizeGrams).toBe(100);
    expect(result?.servingSizeDisplay).toBe("100g");
    expect(result?.hasServingSize).toBe(true);
  });

  it("preserves 100g serving_quantity metadata when serving_size text is absent", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "Ghee Sachet", nutriments: { "energy-kcal_100g": 900, "fat_100g": 100 }, serving_quantity: 100 },
    }, 1);
    expect(result?.servingSizeGrams).toBe(100);
    expect(result?.servingSizeDisplay).toBe("100g");
    expect(result?.hasServingSize).toBe(true);
  });

  it("falls back to serving_quantity when serving_size text doesn't parse", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "X", nutriments: { "energy-kcal_100g": 50 }, serving_quantity: 45 },
    }, 1);
    expect(result?.servingSizeGrams).toBe(45);
    expect(result?.servingSizeDisplay).toBe("45g");
    expect(result?.hasServingSize).toBe(true);
  });

  it("defaults to 100g when no serving size is present at all", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "X", nutriments: { "energy-kcal_100g": 50 } },
    }, 1);
    expect(result?.servingSizeGrams).toBe(100);
    expect(result?.servingSizeDisplay).toBe("100g");
    expect(result?.hasServingSize).toBe(false);
  });
});

describe("Group 7 — brand folding into the product name", () => {
  it("does not duplicate the brand when it's already in the name", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "Acme Cola", brands: "Acme", nutriments: { "energy-kcal_100g": 42 } },
    }, 1);
    expect(result?.name).toBe("Acme Cola");
  });

  it("prepends the brand when the name doesn't already include it", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "Cola", brands: "Acme", nutriments: { "energy-kcal_100g": 42 } },
    }, 1);
    expect(result?.name).toBe("Acme - Cola");
  });
});

describe("Group 8 — schemaVersion is a caller-supplied parameter, not an import", () => {
  it("passes through whatever schemaVersion the caller supplies", () => {
    const result = parseOFFProduct({
      status: 1,
      product: { product_name: "X", nutriments: { "energy-kcal_100g": 42 } },
    }, 99);
    expect(result?.schemaVersion).toBe(99);
  });
});

describe("Group 9 — cleanServingDisplay sanitizes malformed/corrupted serving text", () => {
  it("strips mojibake characters like Å, Â, Ã, and replacement symbols", () => {
    expect(cleanServingDisplay("1 serving Å ~150g")).toBe("1 serving ~150g");
    expect(cleanServingDisplay("100g Â· per portion")).toBe("100g · per portion");
    expect(cleanServingDisplay("ï½\uFFFD 1 portion")).toBe("1 portion");
  });

  it("handles empty or valid serving strings gracefully", () => {
    expect(cleanServingDisplay("")).toBe("");
    expect(cleanServingDisplay("150 g")).toBe("150 g");
  });
});
