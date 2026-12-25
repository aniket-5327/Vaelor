import { beforeEach, describe, expect, it, vi } from "vitest";

const { isNativePlatformMock, searchFoodsMock, lookupBarcodeMock } = vi.hoisted(() => ({
  isNativePlatformMock: vi.fn(() => false),
  searchFoodsMock: vi.fn(),
  lookupBarcodeMock: vi.fn(),
}));

vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: isNativePlatformMock,
  },
  registerPlugin: () => ({
    searchFoods: searchFoodsMock,
    lookupBarcode: lookupBarcodeMock,
    getMeta: vi.fn(),
  }),
}));

import {
  isNativeFoodDbAvailable,
  lookupNativeBarcode,
  mapNativeRowToBarcodeEntry,
  mapNativeRowToNIFood,
  searchTier2NativeFoods,
  type NativeFoodRow,
} from "./nativeFoodDb";
import { searchFoodsAsync } from "./foodSearch";

describe("nativeFoodDb & foodSearch Tier 2 native merge", () => {
  beforeEach(() => {
    isNativePlatformMock.mockReset();
    isNativePlatformMock.mockReturnValue(false);
    searchFoodsMock.mockReset();
    lookupBarcodeMock.mockReset();
  });

  it("returns empty/null immediately on web (non-native) without invoking the plugin", async () => {
    expect(isNativeFoodDbAvailable()).toBe(false);
    expect(await searchTier2NativeFoods("paneer")).toEqual([]);
    expect(await lookupNativeBarcode("013562123032")).toBeNull();
    expect(searchFoodsMock).not.toHaveBeenCalled();
    expect(lookupBarcodeMock).not.toHaveBeenCalled();
  });

  it("maps native search rows to NIFood, clamps limit, skips short queries, and drops malformed rows", async () => {
    isNativePlatformMock.mockReturnValue(true);

    const validRow: NativeFoodRow = {
      name: "Dal parantha/paratha",
      cal: 268.2,
      pro: 6.8,
      carb: 30.0,
      fat: 13.1,
      category: "Indian",
      serving_g: 76.7,
      grams_per_piece: 76.7,
      serving_display: "1 parantha (76.7g)",
      source_id: "anuvaad_indb_2024",
    };
    const badRow = { name: "", cal: Number.NaN } as unknown as NativeFoodRow;

    searchFoodsMock.mockResolvedValueOnce({ results: [validRow, badRow] });

    expect(await searchTier2NativeFoods("a", 20)).toEqual([]);
    expect(searchFoodsMock).not.toHaveBeenCalled();

    const mapped = await searchTier2NativeFoods("dal", 999);
    expect(searchFoodsMock).toHaveBeenCalledWith({ query: "dal", limit: 50 });
    expect(mapped).toEqual([
      {
        name: "Dal parantha/paratha",
        cal: 268.2,
        pro: 6.8,
        carb: 30.0,
        fat: 13.1,
        category: "Indian",
        gramsPerServing: 76.7,
        gramsPerPiece: 76.7,
      },
    ]);

    expect(mapNativeRowToNIFood({ ...validRow, grams_per_piece: undefined })).toEqual({
      name: "Dal parantha/paratha",
      cal: 268.2,
      pro: 6.8,
      carb: 30.0,
      fat: 13.1,
      category: "Indian",
      gramsPerServing: 76.7,
    });
  });

  it("maps native barcode hits to BundledBarcodeEntry with verified source names", async () => {
    isNativePlatformMock.mockReturnValue(true);

    const brandedRow: NativeFoodRow = {
      name: "Bob's Red Mill Whey Protein Powder",
      cal: 368.4,
      pro: 73.7,
      carb: 15.8,
      fat: 5.3,
      category: "Protein",
      serving_g: 19,
      serving_display: "1/4 cup (19g)",
      barcode: "039978001238",
      source_id: "usda_branded_2026",
    };

    lookupBarcodeMock.mockResolvedValueOnce({ found: true, food: brandedRow });

    expect(await lookupNativeBarcode("bad")).toBeNull();
    expect(lookupBarcodeMock).not.toHaveBeenCalled();

    const entry = await lookupNativeBarcode("039978-001238");
    expect(lookupBarcodeMock).toHaveBeenCalledWith({ barcode: "039978001238" });
    expect(entry).toEqual({
      name: "Bob's Red Mill Whey Protein Powder",
      calories: 368.4,
      protein: 73.7,
      carbs: 15.8,
      fat: 5.3,
      servingSizeGrams: 19,
      servingSizeDisplay: "1/4 cup (19g)",
      hasServingSize: true,
      sourceName: "USDA Branded (CC0)",
    });

    lookupBarcodeMock.mockResolvedValueOnce({ found: false });
    expect(await lookupNativeBarcode("039978001238")).toBeNull();

    // Unknown source_id maps to empty sourceName so the allowlist rejects it
    expect(mapNativeRowToBarcodeEntry({ ...brandedRow, source_id: "unknown_source" })?.sourceName).toBe("");
  });

  it("gracefully returns [] / null when native plugin rejects", async () => {
    isNativePlatformMock.mockReturnValue(true);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    searchFoodsMock.mockRejectedValueOnce(new Error("SQLite boom"));
    lookupBarcodeMock.mockRejectedValueOnce(new Error("SQLite boom"));

    expect(await searchTier2NativeFoods("oats")).toEqual([]);
    expect(await lookupNativeBarcode("013562123032")).toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(2);
    warnSpy.mockRestore();
  });

  it("merges and deduplicates native Tier 2 results in searchFoodsAsync while preserving Tier 1 duplicates", async () => {
    isNativePlatformMock.mockReturnValue(true);

    searchFoodsMock.mockResolvedValueOnce({
      results: [
        {
          name: "Palak Paneer",
          cal: 999,
          pro: 1,
          carb: 1,
          fat: 1,
          category: "Indian",
          serving_g: 100,
          source_id: "anuvaad_indb_2024",
        },
        {
          name: "Paneer parantha/paratha",
          cal: 263.0,
          pro: 8.0,
          carb: 24.3,
          fat: 14.6,
          category: "Indian",
          serving_g: 85.0,
          grams_per_piece: 85.0,
          source_id: "anuvaad_indb_2024",
        },
      ],
    });

    const results = await searchFoodsAsync("paneer");
    expect(searchFoodsMock).toHaveBeenCalledWith({ query: "paneer", limit: 40 });
    expect(results.some((r) => r.name === "Paneer parantha/paratha")).toBe(true);

    const palak = results.find((r) => r.name === "Palak Paneer");
    expect(palak).toBeDefined();
    expect(palak?.cal).not.toBe(999);
  });
});
