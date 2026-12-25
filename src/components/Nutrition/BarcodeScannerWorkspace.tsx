/**
 * BarcodeScannerWorkspace.tsx — Canonical barcode scanning engine and resolver.
 *
 * Extracted from ProgressScreen.tsx to establish one authoritative barcode
 * scanner implementation across Vaelor.
 *
 * Capabilities:
 * - Dynamic lazy import of `html5-qrcode` keeping startup critical path light
 * - Hardware BarcodeDetector preference with automatic ZXing fallback
 * - Restricted retail symbologies (EAN-13, EAN-8, UPC-A, UPC-E)
 * - Custom aspect-ratio viewfinder qrbox and continuous autofocus
 * - Native background-pause via `@capacitor/app`
 * - L1 local storage cache + L2 shared Firestore cache with schema versioning
 * - OpenFoodFacts fetch with 8-second hard timeout abort controller
 * - Nutrition plausibility validation via `parseOFFProduct`
 * - Scanned product configuration card with unit/serving adjuster
 * - Free-tier usage metering via `tryConsumeUsage("barcodeScan")`
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import type { Html5Qrcode } from "html5-qrcode";
import type { FoodLog, NIFood } from "../../types";
import { OFFProduct, parseOFFProduct, isNutritionPlausible, cleanServingDisplay } from "../../utils/offParser";
import { isValidBarcodeFormat } from "../../utils/barcodeCache";
import { NI_BARCODE_LOOKUP, type BundledBarcodeEntry } from "../../utils/niBarcodeLookup.generated";
import { isNativeFoodDbAvailable, lookupNativeBarcode } from "../../utils/nativeFoodDb";
import { formatScore } from "../../utils/formatters";
import { saveRecentFood } from "../../utils/recentFoods";
import {
  BARCODE_CACHE_SCHEMA_VERSION,
  BarcodeCacheDoc,
  getBarcodeCacheEntry,
  saveBarcodeCacheEntry,
  isBarcodeCacheStale,
  auth
} from "../../utils/firebase";
import {
  getScannerVisibility,
  configureScannerVideoElement,
  attachVideoReadiness,
} from "../../utils/scannerReadiness";
import { safeSetItem, MAX_LOG_CALORIES, MAX_LOG_MACRO_GRAMS } from "../../utils/storageSync";
import { tryConsumeUsage, getCachedUsage, isLimitReached } from "../../utils/usageLimits";
import { UsageLimitSheet } from "../UsageLimitSheet";
import { COLOR, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, CARD_RADIUS, INPUT_RADIUS } from "../../styles/radii";
import { FONT, TYPE } from "../../styles/typography";

const BARCODE_LS_PREFIX = "vaelor_barcode_";
const BARCODE_LOCAL_RECORD_REGEX = /^vaelor_barcode_[0-9]{8,14}$/;
const LOCAL_TTL_COMPLETE_MS = 90 * 24 * 60 * 60 * 1000;
const LOCAL_TTL_INCOMPLETE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Runtime provenance containment flag for Open Food Facts / unverified barcode data.
 * While enabled:
 * - Live Open Food Facts API lookups (L3) are disabled.
 * - Pre-containment localStorage entries lacking verified non-OFF provenance are ignored & evicted.
 * - Shared Firestore barcodeCache entries originating from OFF or unverified sources are never served.
 */
export const OFF_BARCODE_RUNTIME_CONTAINMENT = true;

/**
 * Positive allowlist of independently verified non-OFF nutrition sources permitted in bundled barcodes.
 */
export const ALLOWED_VERIFIED_BARCODE_SOURCES = new Set<string>([
  "USDA Foundation",
  "USDA SR Legacy",
  "USDA FNDDS",
  "USDA Branded (CC0)",
]);

export type BarcodeProvenance = "verified_non_off" | "off";

interface BarcodeCacheEnvelope {
  product: OFFProduct;
  cachedAt: number;
  provenance?: BarcodeProvenance;
}

export type ScannedUnit = "g" | "ml" | "serving" | "piece";

export function isBarcodeLookupUnavailable(): boolean {
  return (
    OFF_BARCODE_RUNTIME_CONTAINMENT &&
    Object.keys(NI_BARCODE_LOOKUP).length === 0 &&
    !isNativeFoodDbAvailable()
  );
}

export function isAllowedBundledBarcodeSource(sourceName?: string): boolean {
  if (!sourceName) return false;
  return ALLOWED_VERIFIED_BARCODE_SOURCES.has(sourceName);
}

export function isAllowedSharedBarcodeDoc(entry: BarcodeCacheDoc | null | undefined): entry is BarcodeCacheDoc {
  if (!entry) return false;
  if (!OFF_BARCODE_RUNTIME_CONTAINMENT) return true;
  // Shared Firestore barcodeCache currently holds OFF / unverified client entries only.
  return (entry.source as string) === "verified_non_off";
}

const VERIFIED_LOCAL_PRODUCTS = new WeakSet<OFFProduct>();

export function markVerifiedLocalBarcodeProduct(product: OFFProduct): OFFProduct {
  VERIFIED_LOCAL_PRODUCTS.add(product);
  return product;
}

export function validateLocalBarcodeHit(
  raw: (OFFProduct & { provenance?: BarcodeProvenance }) | null | undefined
): OFFProduct | null {
  if (!raw || typeof raw !== "object") return null;
  if (raw.provenance === "off") return null;
  if (
    OFF_BARCODE_RUNTIME_CONTAINMENT &&
    raw.provenance !== "verified_non_off" &&
    !VERIFIED_LOCAL_PRODUCTS.has(raw)
  ) {
    return null;
  }
  if (typeof raw.name !== "string" || !raw.name.trim()) return null;
  if (raw.schemaVersion !== BARCODE_CACHE_SCHEMA_VERSION) return null;
  if (
    typeof raw.calories !== "number" ||
    typeof raw.protein !== "number" ||
    typeof raw.carbs !== "number" ||
    typeof raw.fat !== "number"
  ) {
    return null;
  }
  if (
    !isNutritionPlausible({
      calories: raw.calories,
      protein: raw.protein,
      carbs: raw.carbs,
      fat: raw.fat,
      hasCalories: raw.hasCalories,
      hasProtein: raw.hasProtein,
      hasCarbs: raw.hasCarbs,
      hasFat: raw.hasFat,
    })
  ) {
    return null;
  }
  if ("provenance" in raw) {
    const { provenance: _, ...cleanProduct } = raw;
    return cleanProduct;
  }
  return raw;
}

export function getBarcodeFallbackCopy(
  reason?: "containment" | "not_found",
  containmentActive: boolean = OFF_BARCODE_RUNTIME_CONTAINMENT
): {
  badge: string;
  title: string;
  body: string;
} {
  if (reason === "containment" || (reason === undefined && containmentActive)) {
    return {
      badge: "Barcode Unavailable",
      title: "No verified nutrition data",
      body: "Verified barcode nutrition isn't available for this item right now. You can search verified foods or enter nutrition details manually.",
    };
  }
  return {
    badge: "Product Not Found",
    title: "Product not found",
    body: "We couldn't retrieve this item from the verified barcode database.",
  };
}

export function calculateScannedPreview(
  scannedProduct: OFFProduct | null,
  scannedQty: number | string,
  scannedUnit: ScannedUnit
): { calories: number; protein: number; carbs: number; fat: number } | null {
  if (!scannedProduct) return null;
  const qty = typeof scannedQty === "string" ? parseFloat(scannedQty) : scannedQty;
  if (!qty || isNaN(qty) || qty <= 0) {
    return { calories: 0, protein: 0, carbs: 0, fat: 0 };
  }

  let multiplier = 1;
  if (scannedUnit === "g" || scannedUnit === "ml") {
    multiplier = qty / 100;
  } else if (scannedUnit === "serving") {
    if (scannedProduct.hasServingSize && scannedProduct.servingSizeGrams > 0) {
      multiplier = (qty * scannedProduct.servingSizeGrams) / 100;
    } else {
      multiplier = qty;
    }
  } else if (scannedUnit === "piece") {
    const resolvedPieceGrams =
      scannedProduct.servingSizeGrams > 0 ? scannedProduct.servingSizeGrams : 100;
    multiplier = (qty * resolvedPieceGrams) / 100;
  }

  return {
    calories: Math.round(scannedProduct.calories * multiplier),
    protein: Math.round(scannedProduct.protein * multiplier * 10) / 10,
    carbs: Math.round(scannedProduct.carbs * multiplier * 10) / 10,
    fat: Math.round(scannedProduct.fat * multiplier * 10) / 10,
  };
}

export function buildScannedSyntheticNIFood(scannedProduct: OFFProduct): NIFood {
  const servingGrams =
    scannedProduct.servingSizeGrams > 0 ? scannedProduct.servingSizeGrams : undefined;
  return {
    name: scannedProduct.name,
    cal: Math.round(scannedProduct.calories),
    pro: scannedProduct.protein,
    carb: scannedProduct.carbs,
    fat: scannedProduct.fat,
    category: "Barcode",
    gramsPerServing: servingGrams,
    gramsPerPiece: servingGrams,
  };
}

function bundledEntryToOFFProduct(entry: BundledBarcodeEntry): OFFProduct {
  return {
    name: entry.name,
    calories: entry.calories,
    protein: entry.protein,
    carbs: entry.carbs,
    fat: entry.fat,
    servingSizeGrams: entry.servingSizeGrams,
    servingSizeDisplay: entry.servingSizeDisplay,
    hasCalories: true,
    hasProtein: true,
    hasCarbs: true,
    hasFat: true,
    hasServingSize: entry.hasServingSize,
    nutritionUnavailable: false,
    schemaVersion: BARCODE_CACHE_SCHEMA_VERSION,
  };
}

export function lookupBundledBarcode(barcode: string): OFFProduct | null {
  if (!isValidBarcodeFormat(barcode)) return null;
  const entry = NI_BARCODE_LOOKUP[barcode];
  if (!entry) return null;
  if (!isAllowedBundledBarcodeSource(entry.sourceName)) return null;
  return bundledEntryToOFFProduct(entry);
}

async function lookupNativeBarcodeProduct(barcode: string): Promise<OFFProduct | null> {
  if (!isValidBarcodeFormat(barcode) || !isNativeFoodDbAvailable()) return null;
  const entry = await lookupNativeBarcode(barcode);
  if (!entry) return null;
  if (!isAllowedBundledBarcodeSource(entry.sourceName)) return null;
  return bundledEntryToOFFProduct(entry);
}

export type BarcodeLookupOutcome =
  | { status: "found"; source: "l1" | "l2" | "bundled" | "l3"; product: OFFProduct }
  | { status: "not_found"; reason?: "containment" | "not_found" }
  | { status: "timeout" }
  | { status: "cancelled" };

export interface BarcodeLookupDeps {
  getLocal: (barcode: string) => (OFFProduct & { provenance?: BarcodeProvenance }) | null;
  setLocal: (barcode: string, product: OFFProduct, provenance?: BarcodeProvenance) => void;
  getShared: (barcode: string) => Promise<BarcodeCacheDoc | null>;
  isSharedStale: (entry: BarcodeCacheDoc) => boolean;
  fromSharedDoc: (entry: BarcodeCacheDoc) => OFFProduct;
  getBundled: (barcode: string) => OFFProduct | null;
  getNative?: (barcode: string) => Promise<OFFProduct | null>;
  fetchLive: (barcode: string) => Promise<OFFProduct | null>;
  saveShared: (barcode: string, product: OFFProduct) => Promise<void>;
  isStillActive?: () => boolean;
}

/**
 * Isolated L3 live barcode retrieval helper. Guarded unconditionally by
 * `OFF_BARCODE_RUNTIME_CONTAINMENT` unless explicit `allowLiveForTest` is
 * supplied in isolated unit tests covering timeout / live-error handling.
 */
export async function executeLiveBarcodeLookup(
  barcode: string,
  deps: Pick<BarcodeLookupDeps, "setLocal" | "fetchLive" | "saveShared">,
  isActive: () => boolean = () => true,
  allowLiveForTest = false
): Promise<BarcodeLookupOutcome> {
  if (OFF_BARCODE_RUNTIME_CONTAINMENT && !allowLiveForTest) {
    return isActive() ? { status: "not_found", reason: "containment" } : { status: "cancelled" };
  }

  try {
    const parsed = await deps.fetchLive(barcode);
    if (!isActive()) return { status: "cancelled" };

    if (parsed) {
      deps.setLocal(barcode, parsed, "off");
      deps.saveShared(barcode, parsed).catch((err) => {
        console.error("Error writing shared barcode cache", err);
      });
      return { status: "found", source: "l3", product: parsed };
    }
    return { status: "not_found", reason: "not_found" };
  } catch (e) {
    if (!isActive()) return { status: "cancelled" };
    if (e instanceof Error && e.name === "AbortError") {
      return { status: "timeout" };
    }
    console.error("Error fetching product details:", e);
    return { status: "not_found", reason: "not_found" };
  }
}

export async function resolveBarcodeLookup(
  barcode: string,
  deps: BarcodeLookupDeps
): Promise<BarcodeLookupOutcome> {
  const isActive = deps.isStillActive ?? (() => true);

  // L1: local storage cache (must pass explicit non-OFF provenance + plausibility validation)
  const rawLocal = deps.getLocal(barcode);
  const cached = validateLocalBarcodeHit(rawLocal);
  if (cached) {
    return isActive() ? { status: "found", source: "l1", product: cached } : { status: "cancelled" };
  }

  // L2: shared Firestore cache (blocked for held OFF / unverified records under containment)
  try {
    const sharedEntry = await deps.getShared(barcode);
    if (!isActive()) return { status: "cancelled" };

    if (sharedEntry && !deps.isSharedStale(sharedEntry) && isAllowedSharedBarcodeDoc(sharedEntry)) {
      const product = deps.fromSharedDoc(sharedEntry);
      if (isNutritionPlausible(product)) {
        deps.setLocal(barcode, product, "verified_non_off");
        return { status: "found", source: "l2", product };
      }
    }
  } catch (e) {
    console.error("Error reading shared barcode cache", e);
  }

  // L2.5: offline bundled index (strictly positive-allowlisted verified sources only)
  const bundled = deps.getBundled(barcode);
  if (bundled && isNutritionPlausible(bundled)) {
    return isActive() ? { status: "found", source: "bundled", product: bundled } : { status: "cancelled" };
  }

  // L2.75: native offline Tier 2 SQLite database (verified USDA Branded CC0)
  if (deps.getNative) {
    try {
      const nativeProduct = await deps.getNative(barcode);
      if (!isActive()) return { status: "cancelled" };
      if (nativeProduct && isNutritionPlausible(nativeProduct)) {
        return { status: "found", source: "bundled", product: nativeProduct };
      }
    } catch (e) {
      console.error("Error reading native Tier 2 barcode database", e);
    }
  }

  // L3: live OpenFoodFacts API disabled while OFF provenance containment is active
  return executeLiveBarcodeLookup(barcode, deps, isActive, false);
}

const isLocalEntryStale = (product: OFFProduct, cachedAt: number): boolean => {
  const isComplete =
    product.hasCalories && product.hasProtein && product.hasCarbs && product.hasFat;
  const ttl = isComplete ? LOCAL_TTL_COMPLETE_MS : LOCAL_TTL_INCOMPLETE_MS;
  return Date.now() - cachedAt > ttl;
};

export const getCachedProduct = (
  barcode: string
): (OFFProduct & { provenance?: BarcodeProvenance }) | null => {
  if (!isValidBarcodeFormat(barcode)) return null;
  const key = `${BARCODE_LS_PREFIX}${barcode}`;
  try {
    const cached = localStorage.getItem(key);
    if (!cached) return null;
    const parsed = JSON.parse(cached) as Partial<BarcodeCacheEnvelope>;
    if (!parsed || typeof parsed.cachedAt !== "number" || !parsed.product) {
      if (OFF_BARCODE_RUNTIME_CONTAINMENT) {
        localStorage.removeItem(key);
      }
      return null;
    }
    if (OFF_BARCODE_RUNTIME_CONTAINMENT && parsed.provenance !== "verified_non_off") {
      localStorage.removeItem(key);
      return null;
    }
    const validated = validateLocalBarcodeHit({
      ...parsed.product,
      provenance: parsed.provenance,
    });
    if (!validated) {
      if (OFF_BARCODE_RUNTIME_CONTAINMENT) {
        localStorage.removeItem(key);
      }
      return null;
    }
    if (isLocalEntryStale(validated, parsed.cachedAt)) return null;
    if (parsed.provenance === "verified_non_off") {
      markVerifiedLocalBarcodeProduct(validated);
    }
    return validated;
  } catch (e) {
    console.error("Error reading barcode cache", e);
    if (OFF_BARCODE_RUNTIME_CONTAINMENT) {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore storage removal errors
      }
    }
  }
  return null;
};

export const pruneBarcodeCache = (onlyUnverified = false) => {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && BARCODE_LOCAL_RECORD_REGEX.test(key)) {
        if (!onlyUnverified) {
          keys.push(key);
        } else {
          try {
            const parsed = JSON.parse(localStorage.getItem(key) || "") as Partial<BarcodeCacheEnvelope>;
            if (parsed?.provenance !== "verified_non_off") {
              keys.push(key);
            }
          } catch {
            keys.push(key);
          }
        }
      }
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch (e) {
    console.error("Error pruning barcode cache", e);
  }
};

export const setCachedProduct = (
  barcode: string,
  product: OFFProduct,
  provenance: BarcodeProvenance = "off"
) => {
  if (OFF_BARCODE_RUNTIME_CONTAINMENT && provenance !== "verified_non_off") {
    return;
  }
  const envelope: BarcodeCacheEnvelope = { product, cachedAt: Date.now(), provenance };
  const key = `${BARCODE_LS_PREFIX}${barcode}`;
  const serialized = JSON.stringify(envelope);
  if (!safeSetItem(key, serialized)) {
    pruneBarcodeCache();
    safeSetItem(key, serialized);
  }
};

const fromBarcodeCacheDoc = (entry: BarcodeCacheDoc): OFFProduct => {
  const plausible = isNutritionPlausible({
    calories: entry.calories,
    protein: entry.protein,
    carbs: entry.carbs,
    fat: entry.fat,
    hasCalories: entry.hasCalories,
    hasProtein: entry.hasProtein,
    hasCarbs: entry.hasCarbs,
    hasFat: entry.hasFat,
  });
  if (!plausible && import.meta.env.DEV) {
    console.warn(`Rejected implausible cached nutrition for "${entry.name}"`);
  }

  return {
    name: entry.name,
    calories: plausible ? entry.calories : 0,
    protein: plausible ? entry.protein : 0,
    carbs: plausible ? entry.carbs : 0,
    fat: plausible ? entry.fat : 0,
    servingSizeGrams: entry.servingSizeGrams,
    servingSizeDisplay: entry.servingSizeDisplay,
    hasCalories: plausible && entry.hasCalories,
    hasProtein: plausible && entry.hasProtein,
    hasCarbs: plausible && entry.hasCarbs,
    hasFat: plausible && entry.hasFat,
    hasServingSize: entry.hasServingSize,
    nutritionUnavailable: !plausible || entry.nutritionUnavailable,
    schemaVersion: BARCODE_CACHE_SCHEMA_VERSION,
  };
};

interface BarcodeScannerWorkspaceProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToManual: () => void;
  onAddFoodLog: (log: FoodLog) => Promise<boolean> | void;
  isVaelorPlus: boolean;
  onNavigateToVaelorPlus?: () => void;
}

export function BarcodeScannerWorkspace({
  isOpen,
  onClose,
  onSwitchToManual,
  onAddFoodLog,
  isVaelorPlus,
  onNavigateToVaelorPlus,
}: BarcodeScannerWorkspaceProps) {
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraInitializing, setCameraInitializing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupTimedOut, setLookupTimedOut] = useState(false);
  const [productNotFound, setProductNotFound] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<"containment" | "not_found">("containment");

  const [scannedProduct, setScannedProduct] = useState<OFFProduct | null>(null);
  const [scannedQty, setScannedQty] = useState<number | string>(100);
  const [scannedUnit, setScannedUnit] = useState<"g" | "ml" | "serving" | "piece">("g");
  const [scannedError, setScannedError] = useState<string | null>(null);
  const [loggingScanned, setLoggingScanned] = useState(false);
  const [showBarcodeLimitSheet, setShowBarcodeLimitSheet] = useState(false);
  const [isQuotaExhausted, setIsQuotaExhausted] = useState(false);

  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);
  const cleanupPromiseRef = useRef<Promise<void> | null>(null);
  const activeBarcodeRef = useRef<string | null>(null);
  const lookupAbortControllerRef = useRef<AbortController | null>(null);
  const isShuttingDownRef = useRef(false);
  const isMountedRef = useRef(true);
  const scannedProductRef = useRef<OFFProduct | null>(null);
  scannedProductRef.current = scannedProduct;
  const showBarcodeLimitSheetRef = useRef(false);
  showBarcodeLimitSheetRef.current = showBarcodeLimitSheet;
  const lookupTimedOutRef = useRef(false);
  lookupTimedOutRef.current = lookupTimedOut;
  const productNotFoundRef = useRef(false);
  productNotFoundRef.current = productNotFound;
  const isLookingUpRef = useRef(false);
  isLookingUpRef.current = isLookingUp;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeBarcodeRef.current = null;
      if (lookupAbortControllerRef.current) {
        lookupAbortControllerRef.current.abort();
        lookupAbortControllerRef.current = null;
      }
    };
  }, []);

  // Check if daily barcodeScan limit is exhausted before activating camera
  useEffect(() => {
    if (!isOpen) return;
    if (OFF_BARCODE_RUNTIME_CONTAINMENT) {
      pruneBarcodeCache(true);
    }
    if (isVaelorPlus) {
      setIsQuotaExhausted(false);
      return;
    }

    const uid = auth.currentUser?.uid ?? "guest";
    const usage = getCachedUsage(uid);
    if (isLimitReached(usage, "barcodeScan")) {
      setIsQuotaExhausted(true);
      setShowBarcodeLimitSheet(true);
    } else {
      setIsQuotaExhausted(false);
    }
  }, [isOpen, isVaelorPlus]);

  const scannerVisibility = getScannerVisibility({
    isScanning: isOpen && !isQuotaExhausted,
    cameraReady,
    cameraInitializing,
    cameraError,
  });

  // Calculate preview macros based on unit and qty
  const scannedPreview = React.useMemo(
    () => calculateScannedPreview(scannedProduct, scannedQty, scannedUnit),
    [scannedProduct, scannedQty, scannedUnit]
  );

  const parsedScannedQty = typeof scannedQty === "string" ? parseFloat(scannedQty) : scannedQty;
  const scannedQtyInvalid = !Number.isFinite(parsedScannedQty) || parsedScannedQty <= 0;
  const scannedOverLimits =
    !!scannedPreview &&
    (scannedPreview.calories > MAX_LOG_CALORIES ||
      scannedPreview.protein > MAX_LOG_MACRO_GRAMS ||
      scannedPreview.carbs > MAX_LOG_MACRO_GRAMS ||
      scannedPreview.fat > MAX_LOG_MACRO_GRAMS);

  // Apply resolved product
  const applyScannedProduct = (product: OFFProduct) => {
    if (!isMountedRef.current) return;
    setScannedError(null);
    if (product.hasServingSize) {
      setScannedUnit("serving");
      setScannedQty(1);
    } else {
      setScannedUnit("g");
      setScannedQty(100);
    }
    setScannedProduct(product);

    if (!isVaelorPlus) {
      tryConsumeUsage("barcodeScan").then(({ allowed }) => {
        if (!isMountedRef.current) return;
        if (!allowed) {
          setScannedProduct(null);
          setShowBarcodeLimitSheet(true);
        }
      });
    }
  };

  const handleBarcodeScanned = async (barcode: string) => {
    activeBarcodeRef.current = barcode;
    setIsLookingUp(true);
    setLookupTimedOut(false);
    setProductNotFound(false);
    setFallbackReason(OFF_BARCODE_RUNTIME_CONTAINMENT ? "containment" : "not_found");
    setScannedProduct(null);

    const controller = new AbortController();
    lookupAbortControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const outcome = await resolveBarcodeLookup(barcode, {
        getLocal: getCachedProduct,
        setLocal: setCachedProduct,
        getShared: OFF_BARCODE_RUNTIME_CONTAINMENT ? async () => null : getBarcodeCacheEntry,
        isSharedStale: isBarcodeCacheStale,
        fromSharedDoc: fromBarcodeCacheDoc,
        getBundled: lookupBundledBarcode,
        getNative: lookupNativeBarcodeProduct,
        saveShared: OFF_BARCODE_RUNTIME_CONTAINMENT ? async () => {} : saveBarcodeCacheEntry,
        isStillActive: () => isMountedRef.current && !isShuttingDownRef.current && activeBarcodeRef.current === barcode,
        fetchLive: OFF_BARCODE_RUNTIME_CONTAINMENT
          ? async () => null
          : async (code) => {
              const response = await fetch(
                `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`,
                { signal: controller.signal }
              );
              if (!response.ok) throw new Error("Network response was not ok");
              const data = await response.json();
              return parseOFFProduct(data, BARCODE_CACHE_SCHEMA_VERSION);
            },
      });

      if (outcome.status === "found") {
        applyScannedProduct(outcome.product);
      } else if (outcome.status === "timeout") {
        setLookupTimedOut(true);
      } else if (outcome.status === "not_found") {
        setFallbackReason(outcome.reason ?? (OFF_BARCODE_RUNTIME_CONTAINMENT ? "containment" : "not_found"));
        setProductNotFound(true);
      }
    } finally {
      clearTimeout(timeoutId);
      lookupAbortControllerRef.current = null;
      if (activeBarcodeRef.current === barcode) {
        setIsLookingUp(false);
      }
    }
  };

  // Camera start & lifecycle effect (skipped entirely when verified barcode lookup is unavailable)
  useEffect(() => {
    if (!isOpen || isBarcodeLookupUnavailable()) return;

    let active = true;
    let scanner: Html5Qrcode | null = null;
    let detachReadiness: (() => void) | null = null;
    let observer: MutationObserver | null = null;

    setCameraError(null);
    setCameraInitializing(true);
    setCameraReady(false);
    isShuttingDownRef.current = false;

    const doCleanup = async (s: Html5Qrcode) => {
      if (detachReadiness) {
        detachReadiness();
        detachReadiness = null;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      const reader = document.getElementById("vaelor-barcode-reader");
      const v = reader?.querySelector("video");
      if (v) v.onpause = null;
      try {
        if ((s as unknown as { isScanning: boolean }).isScanning) {
          await s.stop();
        }
        s.clear();
      } catch (e) {
        console.error("Scanner cleanup error:", e);
      }
      if (active) {
        setCameraReady(false);
        setCameraInitializing(false);
      }
    };

    const initScanner = async () => {
      if (!isOpen) return;

      // Serialize rapid close/reopen so prior stop() finishes before a new start().
      if (cleanupPromiseRef.current) {
        await cleanupPromiseRef.current.catch(() => {});
        if (!active || isShuttingDownRef.current) return;
      }

      // Quota preflight: do not start camera if daily limit is reached
      if (!isVaelorPlus) {
        const uid = auth.currentUser?.uid ?? "guest";
        const usage = getCachedUsage(uid);
        if (isLimitReached(usage, "barcodeScan")) {
          if (active) {
            setCameraReady(false);
            setCameraInitializing(false);
          }
          return;
        }
      }

      const element = document.getElementById("vaelor-barcode-reader");
      if (!element) {
        if (active) {
          setCameraReady(false);
          setCameraInitializing(false);
          setCameraError("Scanner element not found");
        }
        return;
      }

      const handleVideoFound = (videoEl: HTMLVideoElement) => {
        configureScannerVideoElement(videoEl);
        if (!detachReadiness) {
          detachReadiness = attachVideoReadiness(videoEl, () => {
            if (active && !isShuttingDownRef.current) {
              videoEl.style.opacity = "1";
              videoEl.style.visibility = "visible";
              setCameraReady(true);
              setCameraInitializing(false);
            }
          });
        }
      };

      const existingVideo = element.querySelector("video");
      if (existingVideo) {
        handleVideoFound(existingVideo);
      }

      observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          for (const node of mutation.addedNodes) {
            if (node instanceof HTMLVideoElement) {
              handleVideoFound(node);
            } else if (node instanceof HTMLElement) {
              const nestedVideo = node.querySelector("video");
              if (nestedVideo) handleVideoFound(nestedVideo);
            }
          }
        }
      });
      observer.observe(element, { childList: true, subtree: true });

      let Html5QrcodeImpl!: typeof import("html5-qrcode").Html5Qrcode;
      let Formats!: typeof import("html5-qrcode").Html5QrcodeSupportedFormats;
      try {
        ({ Html5Qrcode: Html5QrcodeImpl, Html5QrcodeSupportedFormats: Formats } =
          await import("html5-qrcode"));
      } catch (err) {
        console.error("Failed to load scanner chunk:", err);
        if (active) {
          setCameraReady(false);
          setCameraInitializing(false);
          setCameraError("Couldn't load the scanner. Check your connection and try again.");
        }
        return;
      }

      if (!active || isShuttingDownRef.current) return;

      // Native Android camera permission preflight before hardware access
      if (Capacitor.isNativePlatform()) {
        try {
          if (navigator.permissions?.query) {
            const perm = await navigator.permissions.query({ name: "camera" as PermissionName }).catch(() => null);
            if (perm?.state === "denied") {
              if (active) {
                setCameraReady(false);
                setCameraInitializing(false);
                setCameraError("Camera permission denied or camera not found");
              }
              return;
            }
          }
        } catch {
          // Fall through to scanner.start
        }
      }

      try {
        scanner = new Html5QrcodeImpl("vaelor-barcode-reader", {
          formatsToSupport: [
            Formats.EAN_13,
            Formats.EAN_8,
            Formats.UPC_A,
            Formats.UPC_E
          ],
          useBarCodeDetectorIfSupported: true,
          verbose: false
        });
        html5QrcodeRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 15,
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const width = Math.floor(viewfinderWidth * 0.9);
              const height = Math.floor(
                Math.min(width * 0.45, viewfinderHeight * 0.7)
              );
              return { width, height };
            },
            videoConstraints: {
              facingMode: "environment",
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              advanced: [{ focusMode: "continuous" } as unknown as MediaTrackConstraintSet]
            }
          },
          async (decodedText) => {
            if (!active || isShuttingDownRef.current) return;
            active = false;
            isShuttingDownRef.current = true;
            if (detachReadiness) {
              detachReadiness();
              detachReadiness = null;
            }
            if (observer) {
              observer.disconnect();
              observer = null;
            }
            const reader = document.getElementById("vaelor-barcode-reader");
            const v = reader?.querySelector("video");
            if (v) v.onpause = null;

            handleBarcodeScanned(decodedText);
            setCameraReady(false);
            setCameraInitializing(false);
            if (scanner) {
              doCleanup(scanner).catch(() => {});
            }
            html5QrcodeRef.current = null;
          },
          () => {}
        );

        if (!active || isShuttingDownRef.current) {
          if (scanner) await doCleanup(scanner);
          return;
        }

        const postStartVideo = element.querySelector("video");
        if (postStartVideo) {
          handleVideoFound(postStartVideo);
          postStartVideo.onpause = () => {
            if (active && !isShuttingDownRef.current) {
              postStartVideo.play().catch(() => {});
            }
          };
        }
      } catch (err) {
        console.error("Failed to start camera:", err);
        if (active) {
          setCameraReady(false);
          setCameraInitializing(false);
          setCameraError("Camera permission denied or camera not found");
        }
      }
    };

    initScanner();

    return () => {
      active = false;
      isShuttingDownRef.current = true;
      activeBarcodeRef.current = null;
      if (lookupAbortControllerRef.current) {
        lookupAbortControllerRef.current.abort();
        lookupAbortControllerRef.current = null;
      }
      if (detachReadiness) {
        detachReadiness();
        detachReadiness = null;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      setCameraReady(false);
      setCameraInitializing(false);
      if (scanner) {
        const s = scanner;
        html5QrcodeRef.current = null;
        cleanupPromiseRef.current = doCleanup(s).finally(() => {
          cleanupPromiseRef.current = null;
        });
      }
    };
  }, [isOpen]);

  // Web/desktop Escape handling matching native Android layered back dismissal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showBarcodeLimitSheetRef.current) {
        setShowBarcodeLimitSheet(false);
      } else if (scannedProductRef.current) {
        setScannedProduct(null);
        setScannedError(null);
      } else if (productNotFoundRef.current) {
        setProductNotFound(false);
      } else if (lookupTimedOutRef.current) {
        setLookupTimedOut(false);
      } else if (isLookingUpRef.current) {
        lookupAbortControllerRef.current?.abort();
      } else {
        isShuttingDownRef.current = true;
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  // Native Android listeners: background pause and hardware back button
  useEffect(() => {
    if (!isOpen || !Capacitor.isNativePlatform()) return;
    let removeAppState = () => {};
    let removeBackButton = () => {};

    import("@capacitor/app")
      .then(({ App: CapApp }) => {
        CapApp.addListener("appStateChange", ({ isActive }) => {
          if (!isActive) {
            isShuttingDownRef.current = true;
            onClose();
          }
        }).then((h) => {
          removeAppState = () => h.remove();
        });

        CapApp.addListener("backButton", () => {
          // Priority 1: If UsageLimitSheet is open, dismiss it without closing the scanner workspace
          if (showBarcodeLimitSheetRef.current) {
            setShowBarcodeLimitSheet(false);
            return;
          }

          // Priority 2: If a scanned product card is currently displayed, dismiss it first
          if (scannedProductRef.current) {
            setScannedProduct(null);
            return;
          }

          // Priority 3: When neither overlay is open, close scanner workspace cleanly
          isShuttingDownRef.current = true;
          onClose();
        }).then((h) => {
          removeBackButton = () => h.remove();
        });
      })
      .catch((e) => {
        console.warn("[Vaelor] @capacitor/app listeners unavailable:", e);
      });

    return () => {
      removeAppState();
      removeBackButton();
    };
  }, [isOpen, onClose]);

  const handleLogScannedProduct = async () => {
    if (!scannedProduct || !scannedPreview || loggingScanned) return;

    if (scannedQtyInvalid) {
      setScannedError("Enter a valid quantity greater than 0.");
      return;
    }
    if (scannedOverLimits) {
      setScannedError(
        `Entry exceeds maximum supported limits (${MAX_LOG_CALORIES.toLocaleString()} kcal or ${MAX_LOG_MACRO_GRAMS.toLocaleString()} g per macro).`
      );
      return;
    }

    setLoggingScanned(true);
    setScannedError(null);

    const qty = parsedScannedQty;
    const label = `${scannedProduct.name} (${qty}${scannedUnit})`;

    const now = Date.now();
    const result = await onAddFoodLog({
      id: `${now}_${Math.random().toString(36).slice(2, 6)}`,
      name: label,
      calories: scannedPreview.calories,
      protein: scannedPreview.protein,
      carbs: scannedPreview.carbs,
      fats: scannedPreview.fat,
      timestamp: now,
    });

    setLoggingScanned(false);
    if (result === false) {
      setScannedError(
        "Could not save food entry. Check health data consent in Profile ▸ Settings, your daily logging limit, or device storage."
      );
      return;
    }

    // Save to recent foods — synthesise an NIFood-shaped entry from the
    // per-100g OFFProduct values so it can be recalled from the quick-add list.
    // "ml" maps to "g" since the scale is identical.
    const recentUnit = (scannedUnit === "ml" ? "g" : scannedUnit) as "g" | "kg" | "serving" | "piece";
    const syntheticNIFood = buildScannedSyntheticNIFood(scannedProduct);
    saveRecentFood(syntheticNIFood, qty, recentUnit);

    setScannedProduct(null);
    setScannedError(null);
    onClose();
  };

  if (isOpen && isBarcodeLookupUnavailable()) {
    return (
      <div
        data-testid="barcode-containment-unavailable"
        className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-6 flex flex-col items-center gap-4 text-center relative`}
      >
        <div className={`px-2.5 py-1 ${RADIUS.full} ${COLOR.warning.tint} border ${COLOR.warning.border}`}>
          <span className={`text-xs font-semibold uppercase tracking-wider ${COLOR.warning.text}`}>
            Barcode Lookup Paused
          </span>
        </div>
        <div className="flex flex-col gap-1.5 max-w-xs">
          <h3 className={`${FONT.display} text-base font-semibold ${TEXT.primary}`}>
            Barcode scanning unavailable
          </h3>
          <p className={`text-xs ${TEXT.secondary} leading-relaxed font-light`}>
            Packaged-food barcode lookups are temporarily paused while Indian product sources undergo licensing and accuracy verification.
          </p>
        </div>
        <div className="flex flex-col gap-2 w-full max-w-xs mt-1">
          <button
            type="button"
            onClick={onClose}
            className={`w-full min-h-[44px] py-3 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
          >
            Search Verified Foods
          </button>
          <button
            type="button"
            onClick={onSwitchToManual}
            className={`w-full min-h-[44px] py-3 bg-transparent hover:bg-[var(--surface-default)] ${TEXT.secondary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.default}`}
          >
            Enter Manually
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-6 flex flex-col items-center gap-4 text-center relative`}>
      {/* Scanner Viewport */}
      <div className={`w-full max-w-[280px] aspect-square ${CARD_RADIUS} border ${BORDER.default} overflow-hidden relative bg-[var(--recessed-panel-strong)] flex flex-col items-center justify-center`}>
        {isQuotaExhausted ? (
          <div className="p-5 text-center flex flex-col items-center gap-2.5">
            <span className={`${TYPE.label} ${COLOR.warning.text}`}>Daily Limit Reached</span>
            <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
              You have reached today's barcode scan limit. Upgrade to Vaelor Plus for unlimited scans, or enter macros manually.
            </p>
            <button
              type="button"
              onClick={onSwitchToManual}
              className={`mt-2 py-2 px-3.5 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} ${COLOR.intelligence.text} text-xs font-semibold uppercase tracking-wider hover:brightness-110 active:scale-95 transition-all`}
            >
              Log Manually
            </button>
          </div>
        ) : cameraError ? (
          <div className={`p-4 text-center text-xs ${TEXT.disabled}`}>
            {cameraError}
          </div>
        ) : (
          <>
            <div
              id="vaelor-barcode-reader"
              data-camera-ready={scannerVisibility.dataCameraReady}
              className={`w-full h-full transition-opacity duration-200 ${scannerVisibility.readerOpacityClass}`}
            />
            {scannerVisibility.showLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[var(--bg-surface)] z-10">
                <div className={`w-8 h-8 border-2 ${BORDER.default} border-t-[var(--color-warning)] ${RADIUS.full} animate-spin`} />
                <span className={`${TEXT.secondary} ${FONT.body} text-xs tracking-wider uppercase font-semibold`}>
                  Starting camera...
                </span>
              </div>
            )}
            {scannerVisibility.showLaser && (
              <div className={`absolute left-0 right-0 h-[2px] ${COLOR.danger.solid} shadow-[0_0_10px_var(--color-danger-ring)] animate-pulse top-1/2 pointer-events-none z-10`} />
            )}
          </>
        )}
      </div>

      <div className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide text-center`}>
        {isQuotaExhausted
          ? "Daily barcode scanning quota reached for free tier"
          : cameraError
          ? "The scanner can't reach your camera. You can still log this item by hand."
          : scannerVisibility.showLoading
          ? "Initializing camera preview..."
          : "Align barcode inside the frame to scan"}
      </div>

      {cameraError && !isQuotaExhausted && (
        <button
          type="button"
          onClick={onSwitchToManual}
          className={`w-full min-h-[44px] py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
        >
          Manual Entry
        </button>
      )}

      <button
        type="button"
        onClick={onSwitchToManual}
        className={`text-xs font-semibold ${COLOR.warning.text} hover:underline mt-1`}
      >
        Barcode won't scan? Enter manually →
      </button>

      {/* Looking up modal */}
      <AnimatePresence>
        {isLookingUp && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-[var(--backdrop-scrim)]" />
            <div className={`relative z-[110] w-full max-w-xs bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col items-center justify-center gap-5`}>
              <div className={`w-10 h-10 border-2 ${BORDER.default} border-t-[var(--color-intelligence)] ${RADIUS.full} animate-spin`} />
              <span className={`${TEXT.primary} ${FONT.body} text-xs tracking-wider uppercase font-semibold`}>
                Looking up product...
              </span>
              <button
                type="button"
                onClick={() => {
                  if (lookupAbortControllerRef.current) {
                    lookupAbortControllerRef.current.abort();
                  }
                }}
                className={`${TEXT.disabled} hover:${TEXT.secondary} text-xs ${FONT.body} tracking-widest uppercase transition-colors min-h-[44px] px-4`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Lookup timed out modal */}
      <AnimatePresence>
        {lookupTimedOut && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => { setLookupTimedOut(false); onClose(); }}
            />
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-5 items-center text-center`}
            >
              <div className={`w-full flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                <span className={`text-xs ${FONT.body} uppercase tracking-wider font-semibold ${COLOR.warning.text}`}>
                  Lookup Timeout
                </span>
                <button
                  type="button"
                  onClick={() => { setLookupTimedOut(false); onClose(); }}
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3 min-w-[44px] min-h-[44px] flex items-center justify-center`}
                  aria-label="Close timeout modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className={`${TEXT.primary} text-sm font-semibold tracking-wide`}>Lookup timed out</h3>
                <p className={`${TEXT.disabled} text-xs font-light leading-relaxed max-w-[200px]`}>
                  The product database took too long to respond. Try scanning again or enter details manually.
                </p>
              </div>
              <div className="flex flex-col gap-2 w-full mt-1">
                <button
                  type="button"
                  onClick={() => { setLookupTimedOut(false); onSwitchToManual(); }}
                  className={`w-full min-h-[44px] py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
                >
                  Manual Entry
                </button>
                <button
                  type="button"
                  onClick={() => { setLookupTimedOut(false); onClose(); }}
                  className={`w-full min-h-[44px] py-3.5 bg-transparent hover:bg-[var(--surface-default)] ${TEXT.tertiary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.hairline}`}
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product Not Found / Unavailable Fallback modal */}
      <AnimatePresence>
        {productNotFound && (() => {
          const fallbackCopy = getBarcodeFallbackCopy(fallbackReason);
          const isContainment = fallbackReason === "containment" || OFF_BARCODE_RUNTIME_CONTAINMENT;
          return (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-[var(--backdrop-scrim)]"
                onClick={() => { setProductNotFound(false); onClose(); }}
              />
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 15 }}
                className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 items-center text-center`}
              >
                <div className={`w-full flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                  <span className={`text-xs ${FONT.body} uppercase tracking-wider font-semibold ${isContainment ? COLOR.warning.text : COLOR.danger.text}`}>
                    {fallbackCopy.badge}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setProductNotFound(false); onClose(); }}
                    className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3 min-w-[44px] min-h-[44px] flex items-center justify-center`}
                    aria-label="Close not found modal"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex flex-col gap-1.5">
                  <h3 className={`${TEXT.primary} text-base font-bold tracking-widest uppercase`}>
                    {fallbackCopy.title}
                  </h3>
                  <p className={`${TEXT.disabled} text-xs font-light max-w-[230px] leading-relaxed`}>
                    {fallbackCopy.body}
                  </p>
                </div>
                <div className="flex flex-col gap-2 w-full mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setProductNotFound(false);
                      onSwitchToManual();
                    }}
                    className={`w-full min-h-[44px] py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
                  >
                    Manual Entry
                  </button>
                  <button
                    type="button"
                    onClick={() => { setProductNotFound(false); onClose(); }}
                    className={`w-full min-h-[44px] py-3.5 bg-transparent hover:bg-[var(--surface-default)] ${TEXT.tertiary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.hairline}`}
                  >
                    Dismiss
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Product Scanned & Resolved Modal */}
      <AnimatePresence>
        {scannedProduct && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => setScannedProduct(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 text-left`}
            >
              <div className={`flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                <span className={`text-xs ${FONT.body} uppercase tracking-wider font-semibold ${COLOR.success.text}`}>
                  Product Scanned
                </span>
                <button
                  type="button"
                  onClick={() => setScannedProduct(null)}
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0`}
                  aria-label="Close product modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <h3 className={`${TEXT.primary} text-base font-medium tracking-wide leading-tight`}>
                  {scannedProduct.name}
                </h3>
                {scannedProduct.hasServingSize ? (
                  <span className={`text-xs ${TEXT.tertiary} font-light mt-0.5`}>
                    {(() => {
                      const cleanDisplay = cleanServingDisplay(scannedProduct.servingSizeDisplay);
                      const hasGram = cleanDisplay.toLowerCase().includes("g") || cleanDisplay.toLowerCase().includes("oz") || cleanDisplay.toLowerCase().includes("ml");
                      return `Serving Size: ${cleanDisplay}${!hasGram && scannedProduct.servingSizeGrams > 0 ? ` (${scannedProduct.servingSizeGrams} g)` : ""}`;
                    })()}
                  </span>
                ) : (
                  <span className={`text-xs ${COLOR.warning.text}/80 font-light mt-0.5`}>
                    No serving size on package — values shown per 100g
                  </span>
                )}
              </div>

              {/* Nutrition grid */}
              {scannedProduct.nutritionUnavailable ? (
                <div className={`flex items-center justify-center p-6 ${COLOR.danger.tint} border ${COLOR.danger.border} ${CARD_RADIUS}`}>
                  <span className={`text-sm font-light ${COLOR.danger.text}`}>Nutrition data unavailable.</span>
                </div>
              ) : (
                <div className={`grid grid-cols-4 gap-2 ${SURFACE.subtle} border ${BORDER.hairline} ${CARD_RADIUS} p-4`}>
                  {[
                    { label: "Calories", value: scannedPreview?.calories ?? "—", unit: "kcal", color: TEXT.primary },
                    { label: "Protein", value: scannedPreview ? formatScore(scannedPreview.protein) : "—", unit: "g", color: COLOR.success.text },
                    { label: "Carbs", value: scannedPreview ? formatScore(scannedPreview.carbs) : "—", unit: "g", color: COLOR.intelligence.text },
                    { label: "Fat", value: scannedPreview ? formatScore(scannedPreview.fat) : "—", unit: "g", color: COLOR.warning.text },
                  ].map((m) => (
                    <div key={m.label} className={`flex flex-col items-center gap-0.5 bg-[var(--recessed-chip)] ${RADIUS.md} py-2 px-1`}>
                      <span className={`text-sm font-semibold leading-none ${m.color}`}>{m.value}</span>
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} uppercase mt-1`}>{m.unit}</span>
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} uppercase tracking-wider mt-0.5`}>{m.label}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Quantity & Unit Controls (stacked on narrow screens so numeric input stays wide at 360px) */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="scanned-product-qty" className={TYPE.label}>Quantity</label>
                  <input
                    id="scanned-product-qty"
                    type="number"
                    min="0.01"
                    step="any"
                    value={scannedQty}
                    aria-label="Scanned product quantity"
                    onChange={(e) => { setScannedQty(e.target.value); setScannedError(null); }}
                    className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-2.5 ${TEXT.primary} text-sm outline-none focus:border-[var(--color-warning-border)] transition-all ${FONT.body} tabular-nums`}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={TYPE.label}>Unit</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(["g", "ml", "serving", "piece"] as const).map((u) => {
                      const servingDisabled = u === "serving" && !scannedProduct.hasServingSize;
                      return (
                        <button
                          key={u}
                          type="button"
                          disabled={servingDisabled}
                          onClick={() => { setScannedUnit(u); setScannedError(null); }}
                          className={`px-2 py-2 min-h-[44px] ${RADIUS.sm} text-xs ${FONT.body} uppercase tracking-wide border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                            scannedUnit === u
                              ? `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text}`
                              : `bg-[var(--surface-default)] ${BORDER.default} ${TEXT.disabled} hover:${BORDER.strong}`
                          }`}
                        >
                          {u}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {scannedQtyInvalid && (
                <p role="alert" className={`text-xs ${COLOR.danger.text}`}>
                  Enter a quantity greater than 0.
                </p>
              )}

              {scannedOverLimits && (
                <p role="alert" className={`text-xs ${COLOR.danger.text}`}>
                  Entry exceeds maximum supported limits ({MAX_LOG_CALORIES.toLocaleString()} kcal or {MAX_LOG_MACRO_GRAMS.toLocaleString()} g per macro).
                </p>
              )}

              {scannedError && (
                <div role="alert" className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} leading-relaxed`}>
                  {scannedError}
                </div>
              )}

              <div className="flex flex-col gap-2 mt-2">
                <button
                  type="button"
                  disabled={!!scannedProduct.nutritionUnavailable || loggingScanned || scannedQtyInvalid || scannedOverLimits}
                  onClick={handleLogScannedProduct}
                  className={`w-full min-h-[44px] py-3.5 text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold disabled:opacity-40 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white`}
                >
                  {loggingScanned ? "Logging…" : "Log Item"}
                </button>
                <button
                  type="button"
                  onClick={() => setScannedProduct(null)}
                  className={`w-full min-h-[44px] py-3.5 bg-transparent hover:bg-[var(--surface-default)] ${TEXT.tertiary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.hairline}`}
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <UsageLimitSheet
        feature="barcodeScan"
        isOpen={showBarcodeLimitSheet}
        onDismiss={() => setShowBarcodeLimitSheet(false)}
        onUnlock={() => {
          setShowBarcodeLimitSheet(false);
          onNavigateToVaelorPlus?.();
        }}
      />
    </div>
  );
}
