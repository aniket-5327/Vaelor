import { beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeLocalStorage } from "../../test/fakeLocalStorage";
import type { OFFProduct } from "../../utils/offParser";
import { calcNI } from "../../utils/niHelpers";
import { loadRecentFoods, saveRecentFood } from "../../utils/recentFoods";

vi.mock("../../utils/firebase", () => ({
  BARCODE_CACHE_SCHEMA_VERSION: 2,
  getBarcodeCacheEntry: vi.fn(),
  saveBarcodeCacheEntry: vi.fn(),
  isBarcodeCacheStale: vi.fn(),
  auth: { currentUser: null },
}));

import {
  buildScannedSyntheticNIFood,
  calculateScannedPreview,
  lookupBundledBarcode,
  resolveBarcodeLookup,
} from "./BarcodeScannerWorkspace";
import { NI_BARCODE_LOOKUP } from "../../utils/niBarcodeLookup.generated";

function makeProduct(overrides: Partial<OFFProduct> = {}): OFFProduct {
  return {
    name: "Bikaji Rasgulla",
    calories: 186,
    protein: 2.0,
    carbs: 44.0,
    fat: 0.2,
    servingSizeGrams: 50,
    servingSizeDisplay: "1 piece (50g)",
    hasCalories: true,
    hasProtein: true,
    hasCarbs: true,
    hasFat: true,
    hasServingSize: true,
    nutritionUnavailable: false,
    schemaVersion: 2,
    ...overrides,
  };
}

beforeEach(() => {
  installFakeLocalStorage();
});

describe("BarcodeScannerWorkspace Batch A (D1 + D2)", () => {
  describe("D1: calculateScannedPreview piece-unit multiplier", () => {
    it("scales piece quantity by servingSizeGrams instead of treating 1 piece as 100g", () => {
      const rasgulla = makeProduct({
        calories: 186,
        protein: 2,
        carbs: 44,
        fat: 0.2,
        servingSizeGrams: 50,
      });

      expect(calculateScannedPreview(rasgulla, 1, "piece")).toEqual({
        calories: 93,
        protein: 1,
        carbs: 22,
        fat: 0.1,
      });

      expect(calculateScannedPreview(rasgulla, 2, "piece")).toEqual({
        calories: 186,
        protein: 2,
        carbs: 44,
        fat: 0.2,
      });
    });

    it("falls back to 100g per piece when servingSizeGrams is missing (0)", () => {
      const unknownPieceWeight = makeProduct({
        calories: 200,
        protein: 10,
        carbs: 20,
        fat: 8,
        servingSizeGrams: 0,
        hasServingSize: false,
      });

      expect(calculateScannedPreview(unknownPieceWeight, 1, "piece")).toEqual({
        calories: 200,
        protein: 10,
        carbs: 20,
        fat: 8,
      });
    });

    it("preserves existing gram, ml, and serving logging behavior", () => {
      const product = makeProduct({
        calories: 250,
        protein: 10,
        carbs: 30,
        fat: 10,
        servingSizeGrams: 40,
        hasServingSize: true,
      });

      expect(calculateScannedPreview(product, 100, "g")).toEqual({
        calories: 250,
        protein: 10,
        carbs: 30,
        fat: 10,
      });
      expect(calculateScannedPreview(product, 50, "ml")).toEqual({
        calories: 125,
        protein: 5,
        carbs: 15,
        fat: 5,
      });
      expect(calculateScannedPreview(product, 2, "serving")).toEqual({
        calories: 200,
        protein: 8,
        carbs: 24,
        fat: 8,
      });
    });
  });

  describe("D2: buildScannedSyntheticNIFood & recent-food recall", () => {
    it("persists gramsPerPiece through saveRecentFood/loadRecentFoods and matches initial scan on recall", () => {
      const rasgulla = makeProduct({
        name: "Bikaji Rasgulla",
        calories: 186,
        protein: 2,
        carbs: 44,
        fat: 0.2,
        servingSizeGrams: 50,
      });

      const synthetic = buildScannedSyntheticNIFood(rasgulla);
      expect(synthetic.gramsPerPiece).toBe(50);
      expect(synthetic.gramsPerServing).toBe(50);

      saveRecentFood(synthetic, 1, "piece");

      const recalled = loadRecentFoods();
      expect(recalled).toHaveLength(1);
      expect(recalled![0].food.gramsPerPiece).toBe(50);
      expect(recalled![0].lastQty).toBe(1);
      expect(recalled![0].lastUnit).toBe("piece");

      const recalledMacros = calcNI(recalled![0].food, recalled![0].lastQty, recalled![0].lastUnit);
      const initialPreview = calculateScannedPreview(rasgulla, 1, "piece");
      expect(recalledMacros).toEqual({
        ...initialPreview,
        grams: 50,
      });
    });

    it("omits gramsPerPiece when servingSizeGrams is 0 and recalls with 100g fallback", () => {
      const unknownPiece = makeProduct({
        name: "Generic Sweet",
        calories: 300,
        protein: 5,
        carbs: 50,
        fat: 9,
        servingSizeGrams: 0,
        hasServingSize: false,
      });

      const synthetic = buildScannedSyntheticNIFood(unknownPiece);
      expect(synthetic.gramsPerPiece).toBeUndefined();

      saveRecentFood(synthetic, 1, "piece");
      const recalled = loadRecentFoods();
      expect(recalled![0].food.gramsPerPiece).toBeUndefined();

      expect(calcNI(recalled![0].food, 1, "piece")).toEqual({
        calories: 300,
        protein: 5,
        carbs: 50,
        fat: 9,
        grams: 100,
      });
    });
  });

  describe("D6: Offline bundled Indian barcode lookup", () => {
    it("contains only verified 13-digit 890* Indian EAN-13 entries with no duplicates", () => {
      const keys = Object.keys(NI_BARCODE_LOOKUP);
      expect(keys.length).toBe(33);
      expect(keys.every((k) => /^890\d{10}$/.test(k))).toBe(true);
    });

    it("resolves verified Indian barcodes offline (Mother Dairy Malai Paneer & Pure Ghee)", () => {
      const paneer = lookupBundledBarcode("8901648000716");
      expect(paneer).not.toBeNull();
      expect(paneer?.name).toBe("Mother Dairy - Malai Paneer");
      expect(paneer?.calories).toBe(324);
      expect(paneer?.nutritionUnavailable).toBe(false);

      const ghee = lookupBundledBarcode("8901648019725");
      expect(ghee).not.toBeNull();
      expect(ghee?.name).toBe("Mother Dairy - Pure Ghee");
      expect(ghee?.calories).toBe(897);
    });

    it("returns null for missing or invalid barcodes without throwing", () => {
      expect(lookupBundledBarcode("8909999999999")).toBeNull();
      expect(lookupBundledBarcode("")).toBeNull();
      expect(lookupBundledBarcode("not-a-barcode")).toBeNull();
      expect(lookupBundledBarcode("123")).toBeNull();
    });

    it("resolves bundled Indian barcode when offline (L2 throws) without calling fetchLive or saveShared", async () => {
      const getLocal = vi.fn(() => null);
      const setLocal = vi.fn();
      const getShared = vi.fn(async () => {
        throw new Error("Offline: Firestore unavailable");
      });
      const fetchLive = vi.fn(async () => null);
      const saveShared = vi.fn(async () => {});

      const outcome = await resolveBarcodeLookup("8901648000716", {
        getLocal,
        setLocal,
        getShared,
        isSharedStale: () => false,
        fromSharedDoc: vi.fn(),
        getBundled: lookupBundledBarcode,
        fetchLive,
        saveShared,
      });

      expect(outcome.status).toBe("found");
      if (outcome.status === "found") {
        expect(outcome.source).toBe("bundled");
        expect(outcome.product.name).toBe("Mother Dairy - Malai Paneer");
      }
      expect(fetchLive).not.toHaveBeenCalled();
      expect(saveShared).not.toHaveBeenCalled();
      expect(setLocal).not.toHaveBeenCalled();
    });

    it("preserves L1 and L2 priority over bundled index (no duplicate overwrite)", async () => {
      const l1Product = makeProduct({ name: "Custom L1 Override" });
      const getBundled = vi.fn(lookupBundledBarcode);

      const l1Outcome = await resolveBarcodeLookup("8901648000716", {
        getLocal: () => l1Product,
        setLocal: vi.fn(),
        getShared: vi.fn(),
        isSharedStale: () => false,
        fromSharedDoc: vi.fn(),
        getBundled,
        fetchLive: vi.fn(),
        saveShared: vi.fn(),
      });

      expect(l1Outcome).toEqual({ status: "found", source: "l1", product: l1Product });
      expect(getBundled).not.toHaveBeenCalled();
    });

    it("falls back to L3 live OpenFoodFacts when barcode is not in bundled index and handles timeout/not_found", async () => {
      const liveProduct = makeProduct({ name: "Live OFF Item" });
      const setLocal = vi.fn();
      const saveShared = vi.fn(async () => {});

      const foundL3 = await resolveBarcodeLookup("4008400404127", {
        getLocal: () => null,
        setLocal,
        getShared: async () => null,
        isSharedStale: () => false,
        fromSharedDoc: vi.fn(),
        getBundled: lookupBundledBarcode,
        fetchLive: async () => liveProduct,
        saveShared,
      });

      expect(foundL3).toEqual({ status: "found", source: "l3", product: liveProduct });
      expect(setLocal).toHaveBeenCalledWith("4008400404127", liveProduct);
      expect(saveShared).toHaveBeenCalledWith("4008400404127", liveProduct);

      const timeoutOutcome = await resolveBarcodeLookup("4008400404127", {
        getLocal: () => null,
        setLocal: vi.fn(),
        getShared: async () => null,
        isSharedStale: () => false,
        fromSharedDoc: vi.fn(),
        getBundled: lookupBundledBarcode,
        fetchLive: async () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          throw err;
        },
        saveShared: vi.fn(async () => {}),
      });

      expect(timeoutOutcome).toEqual({ status: "timeout" });
    });
  });
});
