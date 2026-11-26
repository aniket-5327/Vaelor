import { describe, it, expect } from "vitest";
import {
  BARCODE_CACHE_SCHEMA_VERSION,
  isValidBarcodeFormat,
  isProductInRange,
  isValidBarcodeCacheProduct,
  sanitizeBarcodeCacheDoc,
  isBarcodeCacheStale,
  type BarcodeCacheProduct,
  type BarcodeCacheDoc,
} from "./barcodeCache";
import type { Timestamp } from "firebase/firestore";

describe("barcodeCache.ts", () => {
  describe("isValidBarcodeFormat", () => {
    it("accepts valid EAN-8, EAN-13, and EAN-14 numeric barcodes", () => {
      expect(isValidBarcodeFormat("12345678")).toBe(true); // 8 digits
      expect(isValidBarcodeFormat("1234567890123")).toBe(true); // 13 digits
      expect(isValidBarcodeFormat("12345678901234")).toBe(true); // 14 digits
    });

    it("rejects invalid lengths or non-numeric strings", () => {
      expect(isValidBarcodeFormat("")).toBe(false);
      expect(isValidBarcodeFormat("1234567")).toBe(false); // 7 digits (too short)
      expect(isValidBarcodeFormat("123456789012345")).toBe(false); // 15 digits (too long)
      expect(isValidBarcodeFormat("12345678a")).toBe(false); // contains letters
      expect(isValidBarcodeFormat("1234-5678")).toBe(false); // contains hyphen
    });
  });

  describe("isProductInRange & isValidBarcodeCacheProduct", () => {
    const validProduct: BarcodeCacheProduct = {
      name: "Protein Shake",
      calories: 400,
      protein: 30,
      carbs: 20,
      fat: 10,
      servingSizeGrams: 500,
      servingSizeDisplay: "500 ml",
      hasCalories: true,
      hasProtein: true,
      hasCarbs: true,
      hasFat: true,
      hasServingSize: true,
      nutritionUnavailable: false,
    };

    it("evaluates calories boundary (cap = 950, aligned with offParser)", () => {
      expect(isProductInRange({ ...validProduct, calories: 900 })).toBe(true);
      expect(isProductInRange({ ...validProduct, calories: 920 })).toBe(true);
      expect(isProductInRange({ ...validProduct, calories: 950 })).toBe(true);
      expect(isProductInRange({ ...validProduct, calories: 951 })).toBe(false);
      expect(isProductInRange({ ...validProduct, calories: -1 })).toBe(false);
    });

    it("evaluates protein, carbs, fat macro boundaries (cap = 101g each, aligned with offParser)", () => {
      expect(isProductInRange({ ...validProduct, protein: 100 })).toBe(true);
      expect(isProductInRange({ ...validProduct, protein: 101 })).toBe(true);
      expect(isProductInRange({ ...validProduct, protein: 102 })).toBe(false);

      expect(isProductInRange({ ...validProduct, carbs: 100 })).toBe(true);
      expect(isProductInRange({ ...validProduct, carbs: 101 })).toBe(true);
      expect(isProductInRange({ ...validProduct, carbs: 102 })).toBe(false);

      expect(isProductInRange({ ...validProduct, fat: 100 })).toBe(true);
      expect(isProductInRange({ ...validProduct, fat: 101 })).toBe(true);
      expect(isProductInRange({ ...validProduct, fat: 102 })).toBe(false);
    });

    it("accepts 920–950 kcal high-fat products (e.g. ghee) on write gate and rejects > 950 kcal", () => {
      const ghee = {
        ...validProduct,
        name: "Amul Pure Ghee",
        calories: 920,
        protein: 0,
        carbs: 0,
        fat: 100,
      };
      expect(isValidBarcodeCacheProduct(ghee)).toBe(true);
      expect(isValidBarcodeCacheProduct({ ...ghee, calories: 950, fat: 101 })).toBe(true);
      expect(isValidBarcodeCacheProduct({ ...ghee, calories: 951 })).toBe(false);
    });

    it("isValidBarcodeCacheProduct checks name length and validity (cap = 200)", () => {
      expect(isValidBarcodeCacheProduct(validProduct)).toBe(true);

      // Name non-string / missing
      expect(isValidBarcodeCacheProduct(null as any)).toBe(false);
      expect(isValidBarcodeCacheProduct({ ...validProduct, name: 123 as any })).toBe(false);
      expect(isValidBarcodeCacheProduct({ ...validProduct, name: "" })).toBe(false);
      expect(isValidBarcodeCacheProduct({ ...validProduct, name: "   " })).toBe(false);

      // Name boundary at 200 chars vs 201 chars
      const name200 = "a".repeat(200);
      const name201 = "a".repeat(201);
      expect(isValidBarcodeCacheProduct({ ...validProduct, name: name200 })).toBe(true);
      expect(isValidBarcodeCacheProduct({ ...validProduct, name: name201 })).toBe(false);
    });

    it("isValidBarcodeCacheProduct checks serving size display length (cap = 64) and grams (cap = 10000)", () => {
      const display64 = "b".repeat(64);
      const display65 = "b".repeat(65);
      expect(isValidBarcodeCacheProduct({ ...validProduct, servingSizeDisplay: display64 })).toBe(true);
      expect(isValidBarcodeCacheProduct({ ...validProduct, servingSizeDisplay: display65 })).toBe(false);
      expect(isValidBarcodeCacheProduct({ ...validProduct, servingSizeDisplay: 123 as any })).toBe(false);

      expect(isValidBarcodeCacheProduct({ ...validProduct, servingSizeGrams: 10000 })).toBe(true);
      expect(isValidBarcodeCacheProduct({ ...validProduct, servingSizeGrams: 10001 })).toBe(false);
      expect(isValidBarcodeCacheProduct({ ...validProduct, servingSizeGrams: -1 })).toBe(false);
    });
  });

  describe("sanitizeBarcodeCacheDoc", () => {
    const rawValidDoc = {
      barcode: "12345678",
      name: "   Greek Yogurt   ",
      calories: 120,
      protein: 15,
      carbs: 6,
      fat: 2,
      servingSizeGrams: 170,
      servingSizeDisplay: "170g",
      hasCalories: true,
      hasProtein: true,
      hasCarbs: true,
      hasFat: true,
      hasServingSize: true,
      nutritionUnavailable: false,
      schemaVersion: BARCODE_CACHE_SCHEMA_VERSION,
      source: "off",
      offStatus: 1,
      createdAt: { toMillis: () => 1000000 },
      updatedAt: { toMillis: () => 1000000 },
      lastVerifiedAt: { toMillis: () => 1000000 },
      verifiedCount: 5,
    };

    it("sanitizes a fully valid document correctly", () => {
      const sanitized = sanitizeBarcodeCacheDoc(rawValidDoc, "12345678");
      expect(sanitized).not.toBeNull();
      expect(sanitized?.name).toBe("Greek Yogurt");
      expect(sanitized?.barcode).toBe("12345678");
      expect(sanitized?.calories).toBe(120);
      expect(sanitized?.hasServingSize).toBe(true);
    });

    it("accepts 950 kcal / 101g macro documents on cache read and rejects > 950 kcal / > 101g", () => {
      const atCap = sanitizeBarcodeCacheDoc(
        { ...rawValidDoc, name: "Pure Ghee", calories: 950, protein: 0, carbs: 0, fat: 101 },
        "12345678"
      );
      expect(atCap).not.toBeNull();
      expect(atCap?.calories).toBe(950);
      expect(atCap?.fat).toBe(101);

      expect(
        sanitizeBarcodeCacheDoc({ ...rawValidDoc, calories: 951, protein: 0, carbs: 0, fat: 100 }, "12345678")
      ).toBeNull();
      expect(
        sanitizeBarcodeCacheDoc({ ...rawValidDoc, calories: 900, protein: 0, carbs: 0, fat: 102 }, "12345678")
      ).toBeNull();
    });

    it("returns null for non-object, missing name, or poisoned name (object as name)", () => {
      expect(sanitizeBarcodeCacheDoc(null, "12345678")).toBeNull();
      expect(sanitizeBarcodeCacheDoc(undefined, "12345678")).toBeNull();
      expect(sanitizeBarcodeCacheDoc("not an object", "12345678")).toBeNull();
      expect(sanitizeBarcodeCacheDoc({ ...rawValidDoc, name: null }, "12345678")).toBeNull();
      expect(sanitizeBarcodeCacheDoc({ ...rawValidDoc, name: {} }, "12345678")).toBeNull(); // Poisoned name
      expect(sanitizeBarcodeCacheDoc({ ...rawValidDoc, name: "" }, "12345678")).toBeNull();
    });

    it("returns null when macros are out of range or malformed", () => {
      expect(sanitizeBarcodeCacheDoc({ ...rawValidDoc, calories: 951 }, "12345678")).toBeNull();
      expect(sanitizeBarcodeCacheDoc({ ...rawValidDoc, protein: "15" }, "12345678")).toBeNull(); // string macro
      expect(sanitizeBarcodeCacheDoc({ ...rawValidDoc, fat: -1 }, "12345678")).toBeNull();
    });

    it("falls back to STALE_SENTINEL_TIMESTAMP for corrupt/missing timestamps without throwing", () => {
      const corruptDoc = {
        ...rawValidDoc,
        createdAt: "invalid date",
        updatedAt: null,
        lastVerifiedAt: { notToMillis: 123 }, // fake object without toMillis
      };
      const sanitized = sanitizeBarcodeCacheDoc(corruptDoc, "12345678");
      expect(sanitized).not.toBeNull();
      expect(sanitized?.createdAt.toMillis()).toBe(0);
      expect(sanitized?.updatedAt.toMillis()).toBe(0);
      expect(sanitized?.lastVerifiedAt.toMillis()).toBe(0);
    });
  });

  describe("isBarcodeCacheStale", () => {
    const makeDoc = (overrides: Partial<BarcodeCacheDoc> = {}): BarcodeCacheDoc => ({
      barcode: "12345678",
      name: "Test Food",
      calories: 200,
      protein: 10,
      carbs: 20,
      fat: 5,
      servingSizeGrams: 100,
      servingSizeDisplay: "100g",
      hasCalories: true,
      hasProtein: true,
      hasCarbs: true,
      hasFat: true,
      hasServingSize: true,
      nutritionUnavailable: false,
      schemaVersion: BARCODE_CACHE_SCHEMA_VERSION,
      source: "off",
      offStatus: 1,
      createdAt: { toMillis: () => Date.now() } as Timestamp,
      updatedAt: { toMillis: () => Date.now() } as Timestamp,
      lastVerifiedAt: { toMillis: () => Date.now() } as Timestamp,
      verifiedCount: 1,
      ...overrides,
    });

    it("PRIORITY: returns true for legacy schemaVersion 1 entries regardless of age", () => {
      const recentSchema1Entry = makeDoc({
        schemaVersion: 1,
        lastVerifiedAt: { toMillis: () => Date.now() } as Timestamp, // verified right now!
      });
      expect(isBarcodeCacheStale(recentSchema1Entry)).toBe(true);
    });

    it("checks 90-day TTL boundary for complete entries", () => {
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;

      // 89 days old (inside 90-day TTL)
      const complete89Days = makeDoc({
        lastVerifiedAt: { toMillis: () => now - 89 * dayMs } as Timestamp,
      });
      expect(isBarcodeCacheStale(complete89Days)).toBe(false);

      // Exactly 90 days old (at 90-day boundary)
      const complete90Days = makeDoc({
        lastVerifiedAt: { toMillis: () => now - 90 * dayMs } as Timestamp,
      });
      expect(isBarcodeCacheStale(complete90Days, now)).toBe(false);

      // 90 days + 1 ms old (outside 90-day TTL)
      const complete90DaysPlus1 = makeDoc({
        lastVerifiedAt: { toMillis: () => now - (90 * dayMs + 1) } as Timestamp,
      });
      expect(isBarcodeCacheStale(complete90DaysPlus1, now)).toBe(true);
    });

    it("checks 14-day TTL boundary for incomplete entries", () => {
      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;

      // Incomplete (missing carbs flag)
      const incomplete13Days = makeDoc({
        hasCarbs: false,
        lastVerifiedAt: { toMillis: () => now - 13 * dayMs } as Timestamp,
      });
      expect(isBarcodeCacheStale(incomplete13Days, now)).toBe(false);

      // Exactly 14 days old (at 14-day boundary)
      const incomplete14Days = makeDoc({
        hasCarbs: false,
        lastVerifiedAt: { toMillis: () => now - 14 * dayMs } as Timestamp,
      });
      expect(isBarcodeCacheStale(incomplete14Days, now)).toBe(false);

      // 14 days + 1 ms old (outside 14-day TTL)
      const incomplete14DaysPlus1 = makeDoc({
        hasCarbs: false,
        lastVerifiedAt: { toMillis: () => now - (14 * dayMs + 1) } as Timestamp,
      });
      expect(isBarcodeCacheStale(incomplete14DaysPlus1)).toBe(true);
    });
  });
});
