import type { Timestamp } from "firebase/firestore";

// Bumping this invalidates every local and shared cache entry on the next scan
// (below), so this one-line bump is the existing, designed mechanism for
// exactly this situation: every schema-1 entry becomes a miss on next scan and
// is re-fetched fresh through the corrected parser. Do not lower this back to
// 1 — that would silently un-invalidate every poisoned document again.
export const BARCODE_CACHE_SCHEMA_VERSION = 2;

// Nutrition values that pass through to the shared cache, independent of provenance.
export interface BarcodeCacheProduct {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSizeGrams: number;
  servingSizeDisplay: string;
  hasCalories: boolean;
  hasProtein: boolean;
  hasCarbs: boolean;
  hasFat: boolean;
  hasServingSize: boolean;
  nutritionUnavailable: boolean;
}

export interface BarcodeCacheDoc extends BarcodeCacheProduct {
  barcode: string;
  schemaVersion: number;
  source: "off" | "user_correction";
  offStatus: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastVerifiedAt: Timestamp;
  verifiedCount: number;
}

const BARCODE_FORMAT_REGEX = /^[0-9]{8,14}$/;
const BARCODE_CACHE_MAX_CALORIES = 900;
const BARCODE_CACHE_MAX_MACRO_GRAMS = 100;
// `name` is rendered directly as a React child on the scan screen. Real OFF
// product names top out around 100 characters; anything longer is corruption or
// a deliberate attempt to wreck the UI for every user who scans that barcode.
const BARCODE_CACHE_MAX_NAME_LENGTH = 200;
const BARCODE_CACHE_MAX_SERVING_DISPLAY_LENGTH = 64;
// Serving sizes are grams. 0 is legitimate (means "unknown", paired with
// hasServingSize=false); 10 kg is far past any single packaged product.
const BARCODE_CACHE_MAX_SERVING_GRAMS = 10000;

// EAN-8/EAN-13/UPC-A barcodes only — anything else (e.g. a QR code payload)
// is never read from or written to the shared cache.
export function isValidBarcodeFormat(barcode: string): boolean {
  return BARCODE_FORMAT_REGEX.test(barcode);
}

/**
 * `typeof x === "number"` is the load-bearing half here. The previous bare
 * `x >= 0 && x <= MAX` comparisons happily accepted a STRING ("5" >= 0 is true
 * after coercion) — so a poisoned cache document carrying string macros passed
 * the range check and flowed straight into arithmetic on the scan screen.
 */
function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

// Sanity bounds so a single malformed OFF entry can't poison the shared cache for every user.
export function isProductInRange(product: BarcodeCacheProduct): boolean {
  return (
    isFiniteInRange(product?.calories, 0, BARCODE_CACHE_MAX_CALORIES) &&
    isFiniteInRange(product?.protein, 0, BARCODE_CACHE_MAX_MACRO_GRAMS) &&
    isFiniteInRange(product?.carbs, 0, BARCODE_CACHE_MAX_MACRO_GRAMS) &&
    isFiniteInRange(product?.fat, 0, BARCODE_CACHE_MAX_MACRO_GRAMS)
  );
}

/**
 * Full write-gate for the SHARED, cross-user cache: range bounds (above) PLUS
 * the type/length checks that keep this app from ever contributing a document
 * that would break somebody else's scan screen. Anything failing this is simply
 * not written — the scan still succeeds for the local user from the live OFF
 * response, it just doesn't get shared.
 */
export function isValidBarcodeCacheProduct(product: BarcodeCacheProduct): boolean {
  if (!product || typeof product !== "object") return false;
  if (typeof product.name !== "string") return false;

  const name = product.name.trim();
  if (name.length === 0 || name.length > BARCODE_CACHE_MAX_NAME_LENGTH) return false;

  if (typeof product.servingSizeDisplay !== "string") return false;
  if (product.servingSizeDisplay.length > BARCODE_CACHE_MAX_SERVING_DISPLAY_LENGTH) return false;
  if (!isFiniteInRange(product.servingSizeGrams, 0, BARCODE_CACHE_MAX_SERVING_GRAMS)) return false;

  return isProductInRange(product);
}

function isTimestampLike(value: unknown): value is Timestamp {
  return !!value && typeof (value as Timestamp)?.toMillis === "function";
}

// Substitute for a missing/malformed timestamp field. Reads as epoch 0, which
// isBarcodeCacheStale treats as "always stale" — so a doc with a mangled
// lastVerifiedAt gets re-fetched from OFF and rewritten rather than trusted.
// Also stops `entry.lastVerifiedAt.toMillis()` from throwing when the field was
// poisoned into a non-Timestamp object that merely *has* a `toMillis` key.
const STALE_SENTINEL_TIMESTAMP = { toMillis: () => 0 } as unknown as Timestamp;

/**
 * Validate and normalize a raw barcodeCache document before it can reach the UI.
 *
 * This collection is SHARED across every user and (until the matching
 * firestore.rules validation is deployed) writable by any authenticated client,
 * so a read is an untrusted-input boundary, not a typed fetch. The specific
 * failure this guards against: `name` poisoned to a non-primitive is passed
 * straight through by ProgressScreen's fromBarcodeCacheDoc into JSX, and React
 * throws on rendering an object as a child — crashing the scan screen for EVERY
 * user who scans that barcode until the entry ages out of the TTL.
 *
 * Fatal problems (bad/oversized name, non-numeric or out-of-range macros) return
 * `null`, which the caller surfaces as a plain cache MISS. That is deliberately
 * self-healing: a miss triggers the live OpenFoodFacts lookup, which
 * write-throughs a clean document over the poisoned one. Non-essential fields
 * (serving size, provenance flags) are coerced to safe defaults instead, so one
 * junk field doesn't throw away otherwise-usable nutrition data.
 */
export function sanitizeBarcodeCacheDoc(raw: unknown, barcode: string): BarcodeCacheDoc | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;

  if (typeof d.name !== "string") return null;
  const name = d.name.trim();
  if (name.length === 0 || name.length > BARCODE_CACHE_MAX_NAME_LENGTH) return null;

  if (
    !isFiniteInRange(d.calories, 0, BARCODE_CACHE_MAX_CALORIES) ||
    !isFiniteInRange(d.protein, 0, BARCODE_CACHE_MAX_MACRO_GRAMS) ||
    !isFiniteInRange(d.carbs, 0, BARCODE_CACHE_MAX_MACRO_GRAMS) ||
    !isFiniteInRange(d.fat, 0, BARCODE_CACHE_MAX_MACRO_GRAMS)
  ) {
    return null;
  }

  const servingSizeGrams = isFiniteInRange(d.servingSizeGrams, 0, BARCODE_CACHE_MAX_SERVING_GRAMS)
    ? d.servingSizeGrams
    : 0;
  const servingSizeDisplay =
    typeof d.servingSizeDisplay === "string" && d.servingSizeDisplay.length <= BARCODE_CACHE_MAX_SERVING_DISPLAY_LENGTH
      ? d.servingSizeDisplay
      : "";

  return {
    // The doc id we looked up is authoritative; never trust the body's copy.
    barcode,
    name,
    calories: d.calories,
    protein: d.protein,
    carbs: d.carbs,
    fat: d.fat,
    servingSizeGrams,
    servingSizeDisplay,
    hasCalories: d.hasCalories === true,
    hasProtein: d.hasProtein === true,
    hasCarbs: d.hasCarbs === true,
    hasFat: d.hasFat === true,
    // Only claim a serving size when one actually survived validation.
    hasServingSize: d.hasServingSize === true && servingSizeGrams > 0 && servingSizeDisplay.length > 0,
    nutritionUnavailable: d.nutritionUnavailable === true,
    // -1 can never equal BARCODE_CACHE_SCHEMA_VERSION, so a non-numeric
    // schemaVersion is treated as stale and re-fetched.
    schemaVersion: typeof d.schemaVersion === "number" ? d.schemaVersion : -1,
    source: d.source === "user_correction" ? "user_correction" : "off",
    offStatus: typeof d.offStatus === "number" ? d.offStatus : 0,
    createdAt: isTimestampLike(d.createdAt) ? d.createdAt : STALE_SENTINEL_TIMESTAMP,
    updatedAt: isTimestampLike(d.updatedAt) ? d.updatedAt : STALE_SENTINEL_TIMESTAMP,
    lastVerifiedAt: isTimestampLike(d.lastVerifiedAt) ? d.lastVerifiedAt : STALE_SENTINEL_TIMESTAMP,
    verifiedCount: typeof d.verifiedCount === "number" ? d.verifiedCount : 0,
  };
}

// Complete entries are trusted for 90 days; partial/unavailable entries are
// re-checked against OFF after 14 days in case the community fills the gaps.
// Any schemaVersion mismatch is treated as stale immediately.
export function isBarcodeCacheStale(entry: BarcodeCacheDoc, currentTime: number = Date.now()): boolean {
  if (entry.schemaVersion !== BARCODE_CACHE_SCHEMA_VERSION) return true;

  const lastVerifiedMs = entry.lastVerifiedAt?.toMillis ? entry.lastVerifiedAt.toMillis() : 0;
  const isComplete = entry.hasCalories && entry.hasProtein && entry.hasCarbs && entry.hasFat;
  const ttlMs = (isComplete ? 90 : 14) * 24 * 60 * 60 * 1000;

  return currentTime - lastVerifiedMs > ttlMs;
}
