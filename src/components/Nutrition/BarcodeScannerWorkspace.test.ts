import { beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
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
  ALLOWED_VERIFIED_BARCODE_SOURCES,
  BarcodeScannerWorkspace,
  OFF_BARCODE_RUNTIME_CONTAINMENT,
  buildScannedSyntheticNIFood,
  calculateScannedPreview,
  executeLiveBarcodeLookup,
  getBarcodeFallbackCopy,
  getCachedProduct,
  isAllowedBundledBarcodeSource,
  isAllowedSharedBarcodeDoc,
  isBarcodeLookupUnavailable,
  lookupBundledBarcode,
  markVerifiedLocalBarcodeProduct,
  pruneBarcodeCache,
  resolveBarcodeLookup,
  setCachedProduct,
  validateLocalBarcodeHit,
} from "./BarcodeScannerWorkspace";
import { NI_BARCODE_LOOKUP } from "../../utils/niBarcodeLookup.generated";
import type { BarcodeCacheDoc } from "../../utils/barcodeCache";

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

  describe("D6: Provenance-contained barcode resolution & graceful fallback", () => {
    it("contains 0 provenance-held 890* OFF entries in NI_BARCODE_LOOKUP", () => {
      expect(OFF_BARCODE_RUNTIME_CONTAINMENT).toBe(true);
      const keys = Object.keys(NI_BARCODE_LOOKUP);
      expect(keys).toHaveLength(0);
      expect(keys.every((k) => /^890\d{10}$/.test(k))).toBe(true);
    });

    it("blocks held Indian OFF barcodes offline (Mother Dairy Malai Paneer & Pure Ghee)", () => {
      expect(lookupBundledBarcode("8901648000716")).toBeNull();
      expect(lookupBundledBarcode("8901648019725")).toBeNull();
    });

    it("returns null for missing or invalid barcodes without throwing", () => {
      expect(lookupBundledBarcode("8909999999999")).toBeNull();
      expect(lookupBundledBarcode("")).toBeNull();
      expect(lookupBundledBarcode("not-a-barcode")).toBeNull();
      expect(lookupBundledBarcode("123")).toBeNull();
    });

    it("blocks live OFF retrieval and held bundled barcodes without calling fetchLive or saveShared", async () => {
      const getLocal = vi.fn(() => null);
      const setLocal = vi.fn();
      const getShared = vi.fn(async () => {
        throw new Error("Offline: Firestore unavailable");
      });
      const fetchLive = vi.fn(async () => makeProduct({ name: "Should Not Fetch OFF" }));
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

      expect(outcome).toEqual({ status: "not_found", reason: "containment" });
      expect(fetchLive).not.toHaveBeenCalled();
      expect(saveShared).not.toHaveBeenCalled();
      expect(setLocal).not.toHaveBeenCalled();
    });

    it("blocks pre-containment or OFF localStorage entries and evicts them without deleting beta_ack", () => {
      const legacyProduct = makeProduct({ name: "Mother Dairy - Malai Paneer" });
      localStorage.setItem(
        "vaelor_barcode_8901648000716",
        JSON.stringify({ product: legacyProduct, cachedAt: Date.now() })
      );
      localStorage.setItem(
        "vaelor_barcode_4008400404127",
        JSON.stringify({ product: legacyProduct, cachedAt: Date.now(), provenance: "off" })
      );
      localStorage.setItem("vaelor_barcode_beta_ack", "1");

      expect(getCachedProduct("8901648000716")).toBeNull();
      expect(localStorage.getItem("vaelor_barcode_8901648000716")).toBeNull();

      expect(getCachedProduct("4008400404127")).toBeNull();
      expect(localStorage.getItem("vaelor_barcode_4008400404127")).toBeNull();

      // Re-seed unverified entry and confirm pruneBarcodeCache(true) purges only barcode keys
      localStorage.setItem(
        "vaelor_barcode_8901491101837",
        JSON.stringify({ product: legacyProduct, cachedAt: Date.now() })
      );
      pruneBarcodeCache(true);
      expect(localStorage.getItem("vaelor_barcode_8901491101837")).toBeNull();
      expect(localStorage.getItem("vaelor_barcode_beta_ack")).toBe("1");

      // setCachedProduct must refuse OFF writes while allowing explicit verified_non_off writes
      setCachedProduct("8901648000716", legacyProduct, "off");
      expect(localStorage.getItem("vaelor_barcode_8901648000716")).toBeNull();

      const verifiedProduct = makeProduct({ name: "Verified Non-OFF Test Food" });
      setCachedProduct("1234567890123", verifiedProduct, "verified_non_off");
      expect(getCachedProduct("1234567890123")).toEqual(verifiedProduct);
    });

    it("rejects held OFF and unverified shared Firestore barcodeCache entries and never writes them to L1", async () => {
      const offDoc = {
        barcode: "8901262150125",
        name: "Amul - Taaza Toned Milk",
        calories: 58,
        protein: 3,
        carbs: 4.7,
        fat: 3,
        servingSizeGrams: 200,
        servingSizeDisplay: "200 ml",
        hasCalories: true,
        hasProtein: true,
        hasCarbs: true,
        hasFat: true,
        hasServingSize: true,
        nutritionUnavailable: false,
        schemaVersion: 2,
        source: "off",
        offStatus: 1,
        verifiedCount: 1,
        createdAt: { toMillis: () => Date.now() },
        updatedAt: { toMillis: () => Date.now() },
        lastVerifiedAt: { toMillis: () => Date.now() },
      } as unknown as BarcodeCacheDoc;

      const userCorrectionDoc = {
        ...offDoc,
        source: "user_correction",
      } as unknown as BarcodeCacheDoc;

      expect(isAllowedSharedBarcodeDoc(offDoc)).toBe(false);
      expect(isAllowedSharedBarcodeDoc(userCorrectionDoc)).toBe(false);

      const setLocal = vi.fn();
      const fromSharedDoc = vi.fn();
      const fetchLive = vi.fn(async () => makeProduct());
      const saveShared = vi.fn(async () => {});

      for (const sharedDoc of [offDoc, userCorrectionDoc]) {
        const outcome = await resolveBarcodeLookup("8901262150125", {
          getLocal: () => null,
          setLocal,
          getShared: async () => sharedDoc,
          isSharedStale: () => false,
          fromSharedDoc,
          getBundled: lookupBundledBarcode,
          fetchLive,
          saveShared,
        });

        expect(outcome).toEqual({ status: "not_found", reason: "containment" });
      }

      expect(fromSharedDoc).not.toHaveBeenCalled();
      expect(setLocal).not.toHaveBeenCalled();
      expect(fetchLive).not.toHaveBeenCalled();
      expect(saveShared).not.toHaveBeenCalled();
    });

    it("enforces positive verified-source allowlist in isAllowedBundledBarcodeSource and rejects unapproved sources", () => {
      expect(ALLOWED_VERIFIED_BARCODE_SOURCES.has("USDA Foundation")).toBe(true);
      expect(ALLOWED_VERIFIED_BARCODE_SOURCES.has("USDA SR Legacy")).toBe(true);
      expect(ALLOWED_VERIFIED_BARCODE_SOURCES.has("USDA FNDDS")).toBe(true);

      expect(isAllowedBundledBarcodeSource("USDA Foundation")).toBe(true);
      expect(isAllowedBundledBarcodeSource("USDA SR Legacy")).toBe(true);
      expect(isAllowedBundledBarcodeSource("USDA FNDDS")).toBe(true);

      expect(isAllowedBundledBarcodeSource(undefined)).toBe(false);
      expect(isAllowedBundledBarcodeSource("")).toBe(false);
      expect(isAllowedBundledBarcodeSource("Unknown Community DB")).toBe(false);
      expect(isAllowedBundledBarcodeSource("UK CoFID 2021")).toBe(false);
      expect(isAllowedBundledBarcodeSource("Open Food Facts")).toBe(false);
      expect(isAllowedBundledBarcodeSource("Open Food Facts Bulk Stream")).toBe(false);
      expect(isAllowedBundledBarcodeSource("Vaelor Native")).toBe(false);
      expect(isAllowedBundledBarcodeSource("ICMR-NIN IFCT 2017")).toBe(false);
      expect(isAllowedBundledBarcodeSource("INDB 2024 (Anuvaad / NIN)")).toBe(false);
    });

    it("rejects unverified or implausible local hits even from injected getLocal dependencies", async () => {
      const untaggedInjected = makeProduct({ name: "Untagged Injected Hit" });
      const offTaggedInjected = { ...makeProduct({ name: "OFF Injected Hit" }), provenance: "off" as const };
      const implausibleVerified = markVerifiedLocalBarcodeProduct(
        makeProduct({ name: "Corrupt Calories Hit", calories: 4843 })
      );

      expect(validateLocalBarcodeHit(untaggedInjected)).toBeNull();
      expect(validateLocalBarcodeHit(offTaggedInjected)).toBeNull();
      expect(validateLocalBarcodeHit(implausibleVerified)).toBeNull();

      for (const localReturn of [untaggedInjected, offTaggedInjected, implausibleVerified]) {
        const outcome = await resolveBarcodeLookup("8901648000716", {
          getLocal: () => localReturn,
          setLocal: vi.fn(),
          getShared: async () => null,
          isSharedStale: () => false,
          fromSharedDoc: vi.fn(),
          getBundled: lookupBundledBarcode,
          fetchLive: vi.fn(async () => null),
          saveShared: vi.fn(async () => {}),
        });
        expect(outcome).toEqual({ status: "not_found", reason: "containment" });
      }
    });

    it("preserves L1 and verified bundled lookup priority without calling fetchLive or saveShared", async () => {
      const l1Product = markVerifiedLocalBarcodeProduct(makeProduct({ name: "Custom L1 Override" }));
      const getBundled = vi.fn(lookupBundledBarcode);
      const fetchLive = vi.fn(async () => null);
      const saveShared = vi.fn(async () => {});

      const l1Outcome = await resolveBarcodeLookup("8901648000716", {
        getLocal: () => l1Product,
        setLocal: vi.fn(),
        getShared: vi.fn(),
        isSharedStale: () => false,
        fromSharedDoc: vi.fn(),
        getBundled,
        fetchLive,
        saveShared,
      });

      expect(l1Outcome).toEqual({ status: "found", source: "l1", product: l1Product });
      expect(getBundled).not.toHaveBeenCalled();
      expect(fetchLive).not.toHaveBeenCalled();

      const verifiedBundled = makeProduct({ name: "Verified Non-OFF Bundled Item" });
      const bundledOutcome = await resolveBarcodeLookup("1234567890123", {
        getLocal: () => null,
        setLocal: vi.fn(),
        getShared: async () => null,
        isSharedStale: () => false,
        fromSharedDoc: vi.fn(),
        getBundled: () => verifiedBundled,
        fetchLive,
        saveShared,
      });

      expect(bundledOutcome).toEqual({ status: "found", source: "bundled", product: verifiedBundled });
      expect(fetchLive).not.toHaveBeenCalled();
      expect(saveShared).not.toHaveBeenCalled();
    });

    it("disables live L3 OpenFoodFacts lookup, differentiates not_found vs containment fallback copy, and verifies AbortError timeout path", async () => {
      const liveProduct = makeProduct({ name: "Live OFF Item" });
      const setLocal = vi.fn();
      const saveShared = vi.fn(async () => {});
      const fetchLive = vi.fn(async () => liveProduct);

      const containedOutcome = await resolveBarcodeLookup("4008400404127", {
        getLocal: () => null,
        setLocal,
        getShared: async () => null,
        isSharedStale: () => false,
        fromSharedDoc: vi.fn(),
        getBundled: lookupBundledBarcode,
        fetchLive,
        saveShared,
      });

      expect(containedOutcome).toEqual({ status: "not_found", reason: "containment" });
      expect(fetchLive).not.toHaveBeenCalled();
      expect(setLocal).not.toHaveBeenCalled();
      expect(saveShared).not.toHaveBeenCalled();

      // Default blocked executeLiveBarcodeLookup enforces containment unless explicit test override is passed
      expect(
        await executeLiveBarcodeLookup("4008400404127", { setLocal, fetchLive, saveShared }, () => true, false)
      ).toEqual({ status: "not_found", reason: "containment" });
      expect(fetchLive).not.toHaveBeenCalled();

      // Restored AbortError -> timeout test via isolated L3 helper
      const abortErr = new Error("Aborted");
      abortErr.name = "AbortError";
      const timeoutFetch = vi.fn(async () => {
        throw abortErr;
      });
      const timeoutOutcome = await executeLiveBarcodeLookup(
        "4008400404127",
        { setLocal, fetchLive: timeoutFetch, saveShared },
        () => true,
        true
      );
      expect(timeoutOutcome).toEqual({ status: "timeout" });

      const containmentFallback = getBarcodeFallbackCopy("containment", true);
      expect(containmentFallback.badge).toBe("Barcode Unavailable");
      expect(containmentFallback.title).toBe("No verified nutrition data");
      expect(containmentFallback.body.toLowerCase()).toContain("manually");

      const regularNotFound = getBarcodeFallbackCopy("not_found", true);
      expect(regularNotFound.badge).toBe("Product Not Found");
      expect(regularNotFound.title).toBe("Product not found");
    });

    it("renders honest paused scanner state with Search and Manual Entry actions without camera scanning when unavailable", () => {
      expect(isBarcodeLookupUnavailable()).toBe(true);
      const html = renderToStaticMarkup(
        React.createElement(BarcodeScannerWorkspace, {
          isOpen: true,
          onClose: () => {},
          onSwitchToManual: () => {},
          onAddFoodLog: () => {},
          isVaelorPlus: false,
        })
      );
      expect(html).toContain("Barcode Lookup Paused");
      expect(html).toContain("Barcode scanning unavailable");
      expect(html).toContain("Search Verified Foods");
      expect(html).toContain("Enter Manually");
      expect(html).not.toContain("vaelor-barcode-reader");
      expect(html).not.toContain("Starting camera...");
      expect(html.toLowerCase()).not.toContain("openfoodfacts");
    });
  });
});
