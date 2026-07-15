import React, { useState, useEffect, useRef as useReactRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, Check, Apple, X, ChevronDown, Moon, Scale, Trash2, Zap, TrendingUp } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import type { Html5Qrcode } from "html5-qrcode";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, NIFood, SubscriptionState } from "../types";
import { calcNI } from "../utils/niHelpers";
import { RecentFoodEntry, loadRecentFoods, saveRecentFood } from "../utils/recentFoods";
import { NISearchBox } from "./NISearchBox";
import { MealTemplate, MEAL_TEMPLATES_MAX } from "../utils/templates";
import { TemplateBuilderOverlay } from "./TemplateBuilder";
import { LockedFeatureSheet } from "./LockedFeatureSheet";
import { UsageLimitSheet } from "./UsageLimitSheet";
import { isPremiumAccess } from "../utils/subscription";
import { tryConsumeUsage, getCachedUsage, isLimitReached } from "../utils/usageLimits";
import { auth } from "../utils/firebase";

import { getAdherenceDate, getAdherenceDateStr, isSameAdherenceDay } from "../utils/timeTracker";
import { formatScore, formatWeight } from "../utils/formatters";
import { NumericInput } from "./NumericInput";
import {
  BARCODE_CACHE_SCHEMA_VERSION,
  BarcodeCacheDoc,
  getBarcodeCacheEntry,
  saveBarcodeCacheEntry,
  isBarcodeCacheStale
} from "../utils/firebase";
// DS v2 tokens â€” Phases 6a/6b (dashboard body, log previews, food modal).
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS, INPUT_RADIUS } from "../styles/radii";
import { FONT, TYPE } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";

/**
 * Shared success overlay — the single source of the green-tick "logged"
 * confirmation animation. Reused by both the Nutritional Intelligence flow
 * ("Food logged", with Add Another / Done actions passed as children) and the
 * Meal Template flow ("Meal logged", auto-dismissed, no children). Rendered as an
 * absolute-inset layer inside whichever modal is open; callers own the
 * <AnimatePresence> wrapper and the visibility gate.
 */
function SuccessOverlay({ label, children }: { label: string; children?: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      style={{ willChange: "transform, opacity" }}
      className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--success-overlay-bg)]"
    >
      <div className="flex flex-col items-center justify-center gap-6 px-8 w-full">
        <div className={`w-16 h-16 ${RADIUS.full} ${COLOR.success.tint} flex items-center justify-center border ${COLOR.success.border} shadow-[0_0_30px_var(--success-icon-glow)]`}>
          <Check className={`w-8 h-8 ${COLOR.success.text}`} />
        </div>
        <span className={`${TEXT.primary} ${FONT.body} text-sm tracking-wide font-medium`}>{label}</span>
        {children}
      </div>
    </motion.div>
  );
}

/** How long the meal-template success tick is held before the modal auto-closes (ms). */
const MEAL_TEMPLATE_SUCCESS_MS = 900;

interface OFFProduct {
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
  schemaVersion: number;
}

const BARCODE_LS_PREFIX = "vaelor_barcode_";

/**
 * Local-cache TTLs, mirroring `isBarcodeCacheStale` in utils/firebase for the
 * shared Firestore cache: entries missing macros are re-checked far sooner,
 * since they're the ones most likely to have been filled in upstream since.
 */
const LOCAL_TTL_COMPLETE_MS = 90 * 24 * 60 * 60 * 1000;
const LOCAL_TTL_INCOMPLETE_MS = 14 * 24 * 60 * 60 * 1000;

interface BarcodeCacheEnvelope {
  product: OFFProduct;
  cachedAt: number;
}

const isLocalEntryStale = (product: OFFProduct, cachedAt: number): boolean => {
  const isComplete =
    product.hasCalories && product.hasProtein && product.hasCarbs && product.hasFat;
  const ttl = isComplete ? LOCAL_TTL_COMPLETE_MS : LOCAL_TTL_INCOMPLETE_MS;
  return Date.now() - cachedAt > ttl;
};

// Schema-versioned *and* time-bounded: a mismatch (including entries from before
// either field existed) is treated as a cache miss so the product is re-fetched
// fresh from the shared Firestore cache or OFF. Without the TTL a product that
// once resolved to bad macros stayed pinned to the device permanently, since
// this layer is consulted before the Firestore cache that does expire.
const getCachedProduct = (barcode: string): OFFProduct | null => {
  try {
    const cached = localStorage.getItem(`${BARCODE_LS_PREFIX}${barcode}`);
    if (!cached) return null;
    const parsed = JSON.parse(cached) as Partial<BarcodeCacheEnvelope>;
    // Pre-envelope entries have no cachedAt and can't be dated — drop them.
    if (!parsed || typeof parsed.cachedAt !== "number" || !parsed.product) return null;
    if (parsed.product.schemaVersion !== BARCODE_CACHE_SCHEMA_VERSION) return null;
    if (isLocalEntryStale(parsed.product, parsed.cachedAt)) return null;
    return parsed.product;
  } catch (e) {
    console.error("Error reading barcode cache", e);
  }
  return null;
};

/** Drop every cached barcode entry. Only used to recover from a full quota. */
const pruneBarcodeCache = () => {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(BARCODE_LS_PREFIX)) keys.push(key);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch (e) {
    console.error("Error pruning barcode cache", e);
  }
};

const setCachedProduct = (barcode: string, product: OFFProduct) => {
  const envelope: BarcodeCacheEnvelope = { product, cachedAt: Date.now() };
  try {
    localStorage.setItem(`${BARCODE_LS_PREFIX}${barcode}`, JSON.stringify(envelope));
  } catch (e) {
    // The cache grows one key per distinct product and was never evicted, so a
    // heavy scanner eventually fills the quota — at which point every future
    // write silently failed. Clear it and retry once; a cold cache is cheap.
    console.error("Error writing barcode cache", e);
    pruneBarcodeCache();
    try {
      localStorage.setItem(`${BARCODE_LS_PREFIX}${barcode}`, JSON.stringify(envelope));
    } catch {
      // Still failing — the quota is exhausted by something else. The lookup
      // path works fine without this cache, so degrade rather than throw.
    }
  }
};

// Shared Firestore cache entries carry provenance fields the local OFFProduct
// shape doesn't need â€” strip them down before using/persisting locally.
//
// Re-validated on read rather than trusted: this cache is shared across devices
// and already holds entries written before the plausibility check existed, so
// validating only at the OFF-parse boundary would let that historic bad data
// straight through to the user.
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

const KJ_PER_KCAL = 4.184;

/**
 * Resolve OFF's generic `energy` / `energy_100g` field to kcal, honouring the
 * sibling `energy_unit` rather than assuming kJ. Unknown/missing units fall back
 * to kJ, which is OFF's default denomination.
 */
const fromEnergyField = (value: any, unit: any): number => {
  const n = Number(value);
  if (isNaN(n)) return 0;
  const u = String(unit ?? "").trim().toLowerCase();
  if (u === "kcal") return Math.round(n);
  return Math.round(n / KJ_PER_KCAL);
};

// Physical limits on a per-100g basis, each carrying enough headroom for the
// rounding real labels show. Pure fat is ~900 kcal/100g and no macro can exceed
// 100g within 100g of product, but ghee legitimately reports 99.5g fat (summing
// to 100.5g) and oil converted from kJ lands a few kcal either side of 900 — so
// the bounds sit just above the physical maximum, not on it.
const MAX_KCAL_PER_100G = 950;
const MAX_MACRO_GRAMS_PER_100G = 101;
const MAX_MACRO_SUM_PER_100G = 105;

// Energy can never fall far below what fat and protein alone yield (9 and 4
// kcal/g). Fibre and polyols only ever discount *carbs*, and alcohol only ever
// adds energy, so this floor has no legitimate exception — unlike a two-sided
// Atwater check, which rejects real cream liqueurs (alcohol contributes calories
// the formula doesn't model) and real high-fibre cereals.
const ENERGY_FLOOR_FACTOR = 0.8;
// The matching upper guard is deliberately loose: it exists only to catch macros
// that plainly don't belong to their calorie figure (per-serving macros stored
// against per-100g energy). Measured against real OFF data, alcoholic products
// peak around 1.4x their Atwater estimate, so 3x flags corruption without
// touching them.
const ENERGY_CEILING_RATIO = 3;
const ENERGY_CHECK_MIN_KCAL = 50;

/**
 * Reject per-100g nutrition that cannot describe a real food. A wrong macro that
 * looks plausible is worse than a blank one — it silently corrupts the day's
 * totals — so anything failing these checks is surfaced as "unavailable" rather
 * than displayed.
 *
 * Tuned against a 135-product sample drawn from the categories most likely to
 * trip it (oils, ghee, protein isolate, cream liqueurs, beer, high-fibre
 * cereals): it rejects nothing legitimate there, while catching live entries
 * such as a cocoa listed at 4843 kcal/100g and a whey isolate claiming 300g of
 * protein per 100g.
 */
const isNutritionPlausible = (n: {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  hasCalories: boolean;
  hasProtein: boolean;
  hasCarbs: boolean;
  hasFat: boolean;
}): boolean => {
  const present = [
    [n.hasCalories, n.calories],
    [n.hasProtein, n.protein],
    [n.hasCarbs, n.carbs],
    [n.hasFat, n.fat]
  ] as const;
  for (const [has, value] of present) {
    if (has && (!isFinite(value) || value < 0)) return false;
  }

  if (n.hasCalories && n.calories > MAX_KCAL_PER_100G) return false;

  const macros = [
    [n.hasProtein, n.protein],
    [n.hasCarbs, n.carbs],
    [n.hasFat, n.fat]
  ] as const;
  for (const [has, value] of macros) {
    if (has && value > MAX_MACRO_GRAMS_PER_100G) return false;
  }

  const macroSum =
    (n.hasProtein ? n.protein : 0) +
    (n.hasCarbs ? n.carbs : 0) +
    (n.hasFat ? n.fat : 0);
  if (macroSum > MAX_MACRO_SUM_PER_100G) return false;

  // Energy floor — needs only fat and protein, so it still applies to the many
  // OFF entries that are missing a carbs figure.
  if (n.hasCalories && n.hasFat && n.hasProtein) {
    const floor = (9 * n.fat + 4 * n.protein) * ENERGY_FLOOR_FACTOR;
    if (n.calories < floor) return false;
  }

  // Energy ceiling — requires the full macro set, since a missing field would
  // understate the estimate and fire this spuriously.
  if (n.hasCalories && n.hasProtein && n.hasCarbs && n.hasFat) {
    const expected = 4 * n.protein + 4 * n.carbs + 9 * n.fat;
    if (
      expected >= ENERGY_CHECK_MIN_KCAL &&
      n.calories > expected * ENERGY_CEILING_RATIO
    ) {
      return false;
    }
  }

  return true;
};

const parseOFFProduct = (data: any): OFFProduct | null => {
  if (!data || data.status !== 1 || !data.product) return null;
  const p = data.product;
  
  let name = p.product_name_en || p.product_name || p.generic_name || "Unknown Product";
  const brand = p.brands;
  if (brand && !name.toLowerCase().includes(brand.toLowerCase())) {
    name = `${brand} - ${name}`;
  }

  const nut = p.nutriments || {};
  
  // Log and inspect raw nutriments payload
  if (import.meta.env.DEV) {
    console.log("Raw nutriments payload for " + name + ":", JSON.stringify(nut));
  }

  let calories = 0;
  if (nut["energy-kcal_100g"] !== undefined && !isNaN(Number(nut["energy-kcal_100g"]))) {
    calories = Number(nut["energy-kcal_100g"]);
  } else if (nut["energy-kcal"] !== undefined && !isNaN(Number(nut["energy-kcal"]))) {
    calories = Number(nut["energy-kcal"]);
  } else if (nut["energy_100g"] !== undefined && !isNaN(Number(nut["energy_100g"]))) {
    // The generic `energy` field carries whatever unit `energy_unit` names — it
    // is kJ on most EU entries but kcal on many US ones. Converting blind meant
    // kcal-denominated products were divided by 4.184 anyway and rendered at
    // roughly a quarter of their real calories.
    calories = fromEnergyField(nut["energy_100g"], nut["energy_unit"]);
  } else if (nut["energy"] !== undefined && !isNaN(Number(nut["energy"]))) {
    calories = fromEnergyField(nut["energy"], nut["energy_unit"]);
  } else if (nut["energy-kj_100g"] !== undefined && !isNaN(Number(nut["energy-kj_100g"]))) {
    calories = Math.round(Number(nut["energy-kj_100g"]) / KJ_PER_KCAL);
  } else if (nut["energy-kj"] !== undefined && !isNaN(Number(nut["energy-kj"]))) {
    calories = Math.round(Number(nut["energy-kj"]) / KJ_PER_KCAL);
  }

  const protein = Number(nut["proteins_100g"] ?? nut["proteins"] ?? 0) || 0;
  const carbs = Number(nut["carbohydrates_100g"] ?? nut["carbohydrates"] ?? 0) || 0;
  const fat = Number(nut["fat_100g"] ?? nut["fat"] ?? 0) || 0;

  // Track availability per field â€” OFF entries are frequently incomplete,
  // so a missing field must render as "â€”", not a fabricated 0.
  const hasCalories = nut["energy-kcal_100g"] !== undefined ||
                       nut["energy-kcal"] !== undefined ||
                       nut["energy_100g"] !== undefined ||
                       nut["energy"] !== undefined ||
                       nut["energy-kj_100g"] !== undefined ||
                       nut["energy-kj"] !== undefined;
  const hasProtein = nut["proteins_100g"] !== undefined || nut["proteins"] !== undefined;
  const hasCarbs = nut["carbohydrates_100g"] !== undefined || nut["carbohydrates"] !== undefined;
  const hasFat = nut["fat_100g"] !== undefined || nut["fat"] !== undefined;

  // Treat implausible data exactly like absent data: the UI already has a
  // trustworthy "nutrition unavailable" path, and routing corrupt entries into
  // it is safer than letting them reach the user's daily totals.
  const plausible = isNutritionPlausible({
    calories, protein, carbs, fat, hasCalories, hasProtein, hasCarbs, hasFat
  });
  if (!plausible && import.meta.env.DEV) {
    console.warn(
      `Rejected implausible OFF nutrition for "${name}":`,
      { calories, protein, carbs, fat }
    );
  }

  const nutritionUnavailable =
    !plausible || (!hasCalories && !hasProtein && !hasCarbs && !hasFat);

  let servingSizeGrams = 100;
  let servingSizeDisplay = "100g";
  let hasServingSize = false;

  if (p.serving_size) {
    servingSizeDisplay = p.serving_size;
    const unitMatch = String(p.serving_size).match(/(\d+(?:\.\d+)?)\s*(g|ml|oz|fl\.?\s?oz)/i);
    if (unitMatch) {
      const val = parseFloat(unitMatch[1]);
      const unit = unitMatch[2].toLowerCase();
      if (unit.includes("oz")) {
        servingSizeGrams = Math.round(val * 28.3495);
      } else {
        servingSizeGrams = val;
      }
      hasServingSize = true;
    } else if (p.serving_quantity && !isNaN(Number(p.serving_quantity))) {
      servingSizeGrams = Number(p.serving_quantity);
      hasServingSize = true;
    } else {
      const countMatch = String(p.serving_size).match(/^(\d+(?:\.\d+)?)$/);
      if (countMatch) {
        servingSizeGrams = parseFloat(countMatch[1]);
        hasServingSize = true;
      }
    }
  } else if (p.serving_quantity && !isNaN(Number(p.serving_quantity))) {
    servingSizeGrams = Number(p.serving_quantity);
    servingSizeDisplay = `${p.serving_quantity}g`;
    hasServingSize = true;
  }

  // OFF placeholder convention: "1 portion (100 g)", "100g", "Nutrients per 100g",
  // or serving_quantity=100 usually just means "values are per 100g", not a real
  // serving. Numerically inert (100g via "serving" == 100g via "g"), so it's safe
  // to relabel as "no serving size" rather than show a misleading "1 serving".
  if (hasServingSize && servingSizeGrams === 100) {
    hasServingSize = false;
  }

  if (!hasServingSize) {
    servingSizeGrams = 100;
    servingSizeDisplay = "100g";
  }

  // Drop the values along with their flags when the entry is implausible, so the
  // invariant "hasX === true implies X is a usable number" holds for every
  // consumer — including the local and shared caches this gets written to.
  return {
    name,
    calories: plausible ? calories : 0,
    protein: plausible ? protein : 0,
    carbs: plausible ? carbs : 0,
    fat: plausible ? fat : 0,
    servingSizeGrams,
    servingSizeDisplay,
    hasCalories: plausible && hasCalories,
    hasProtein: plausible && hasProtein,
    hasCarbs: plausible && hasCarbs,
    hasFat: plausible && hasFat,
    hasServingSize,
    nutritionUnavailable,
    schemaVersion: BARCODE_CACHE_SCHEMA_VERSION
  };
};



interface ProgressScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onAddFoodLog: (log: FoodLog) => void;
  onAddSleepLog: (log: SleepLog) => void;
  onAddWeightLog: (log: WeightLog) => void;
  onDeleteWeightLog: (id: string) => void;
  onDeleteSleepLog: (id: string) => void;
  onDeleteFoodLog: (id: string) => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  biomechanics: any;
  /** Flow requested from NutritionScreen â€” opens the matching modal on mount. */
  initialFlow?: "modal" | "manual" | "barcode" | "templates" | null;
  /** Called immediately after consuming initialFlow so the parent can clear it. */
  onFlowConsumed?: () => void;
  /** Called when a flow-launched modal closes â€” parent navigates back to /nutrition. */
  onFlowClosed?: () => void;
  /** Meal templates — owned and synced by App.tsx; this screen is UI-only. */
  templates: MealTemplate[];
  onAddTemplate: (template: MealTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  subscriptionState?: SubscriptionState | null;
  onNavigateToVaelorPlus?: () => void;
}

export function ProgressScreen({
  answers,
  foodLogs,
  sleepLogs,
  weightLogs,
  onAddFoodLog,
  onAddSleepLog,
  onAddWeightLog,
  onDeleteWeightLog,
  onDeleteSleepLog,
  onDeleteFoodLog,
  onScroll,
  biomechanics,
  initialFlow,
  onFlowConsumed,
  onFlowClosed,
  templates,
  onAddTemplate,
  onDeleteTemplate,
  subscriptionState,
  onNavigateToVaelorPlus,
}: ProgressScreenProps) {
  const isVaelorPlus = isPremiumAccess(subscriptionState);
  // Resolve initialFlow synchronously via lazy state initializers so a
  // Nutrition-requested modal/scanner is present in ProgressScreen's very
  // first paint instead of appearing a render later via an effect (which
  // caused a visible flash of the bare dashboard before the flow opened).
  // Only the free-tier usage-limit check is inherently async and stays
  // effect-driven below.
  const [showTemplatesLockedSheet, setShowTemplatesLockedSheet] = useState(() => initialFlow === "templates" && !isVaelorPlus);
  const [showBarcodeLimitSheet, setShowBarcodeLimitSheet] = useState(false);
  const [showModal, setShowModal] = useState(() => initialFlow === "modal" || initialFlow === "manual");
  // true when the food modal was opened via the "Manual Logging" card â€” hides the NI section
  const [showManualMode, setShowManualMode] = useState(() => initialFlow === "manual");
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showFoodLog, setShowFoodLog] = useState(false);
  const [showSleepLogSection, setShowSleepLogSection] = useState(false);
  const [showWeightSection, setShowWeightSection] = useState(false);
  const [showSleepList, setShowSleepList] = useState(false);

  const foodLogRef = React.useRef<HTMLDivElement>(null);
  const sleepLogRef = React.useRef<HTMLDivElement>(null);
  const weightLogRef = React.useRef<HTMLDivElement>(null);

  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState<number | "">("");
  const [protein, setProtein] = useState<number | "">("");
  const [carbs, setCarbs] = useState<number | "">("");
  const [fats, setFats] = useState<number | "">("");

  // â”€â”€ Nutritional Intelligence state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [niSelected, setNiSelected] = useState<NIFood | null>(null);
  const [niQty, setNiQty] = useState<number | string>(100);
  const [niUnit, setNiUnit] = useState<"g" | "kg" | "serving" | "piece">("g");
  const niSearchRef = useReactRef<HTMLDivElement>(null);
  const [niSearchActive, setNiSearchActive] = useState(false);
  const [niSuccessVisible, setNiSuccessVisible] = useState(false);

  // Tracks recent foods from localStorage; refreshed after each successful log
  const [recentFoods, setRecentFoods] = useState<RecentFoodEntry[]>(() => loadRecentFoods());

  // â”€â”€ Meal Templates state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // `templates` is owned by App.tsx (state + Firestore sync + migration) and
  // passed in as a prop. This screen only reads it and calls onAddTemplate /
  // onDeleteTemplate to mutate.
  const [activeTemplate, setActiveTemplate] = useState<MealTemplate | null>(null);
  const [templatePreviewVisible, setTemplatePreviewVisible] = useState(false);
  const [showTemplatesManager, setShowTemplatesManager] = useState(() => initialFlow === "templates" && isVaelorPlus);
  const [showTemplateBuilder, setShowTemplateBuilder] = useState(false);
  const [chipMenuTemplate, setChipMenuTemplate] = useState<MealTemplate | null>(null);
  const [templateToastVisible, setTemplateToastVisible] = useState(false);
  const [loggingTemplate, setLoggingTemplate] = useState(false);
  // Synchronous re-entry lock. A ref flips immediately, unlike `loggingTemplate`
  // state which only reflects the new value after a re-render — so a second
  // invocation that arrives before React commits is still rejected. The state
  // above is retained purely to drive the button's `disabled` styling.
  const isLoggingTemplateRef = useReactRef(false);
  // Drives the reused NI-style green-tick success overlay shown after a template
  // is logged (same animation as the Nutritional Intelligence "Food logged" tick).
  const [templateLoggedVisible, setTemplateLoggedVisible] = useState(false);
  const templateToastTimerRef = useReactRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup toast timer on unmount to prevent setState after unmount
  useEffect(() => {
    return () => {
      if (templateToastTimerRef.current) clearTimeout(templateToastTimerRef.current);
    };
  }, []);

  // â”€â”€ NutritionScreen deep-link: notify the parent + handle the one branch
  // that's genuinely async (free-tier barcode usage-limit check). Every other
  // branch (modal/manual/templates-plus/barcode-plus) is already resolved
  // synchronously above via lazy state initializers â€” no flash, no effect.
  useEffect(() => {
    if (!initialFlow) return;
    onFlowConsumed?.();
    if (initialFlow === "barcode" && !isVaelorPlus) {
      // Free-tier daily cap (5/day; Plus/trial unlimited). Read-only check at
      // scanner-open — block if already at the cap, but do NOT consume here.
      // Consumption happens only on a SUCCESSFUL resolution (see applyScannedProduct),
      // so failed / timed-out / not-found scans no longer burn a daily credit.
      const openUsage = getCachedUsage(auth.currentUser?.uid ?? "guest");
      if (isLimitReached(openUsage, "barcodeScan")) {
        setShowBarcodeLimitSheet(true);
      } else {
        setCameraError(null);
        setIsScanning(true);
        flowLaunchedRef.current = true;
      }
    }
  // initialFlow is intentionally the only dep â€” we act once on mount delivery
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFlow]);

  // Ref flag: set to true before loading a recent food to suppress the
  // auto-reset effects that would otherwise overwrite qty/unit.
  const loadingFromRecentRef = useReactRef(false);
  // Tracks whether the current food modal was launched via a NutritionScreen flow.
  // Consumed in closeModal()/closeBarcodeScanner()/closeTemplatesManager() to
  // navigate back to /nutrition. Seeded synchronously for every flow branch
  // that resolves in the lazy state initializers above; the async free-tier
  // barcode branch sets it itself once its usage check allows the scan.
  const flowLaunchedRef = useReactRef(
    initialFlow === "modal" ||
    initialFlow === "manual" ||
    (initialFlow === "templates" && isVaelorPlus) ||
    (initialFlow === "barcode" && isVaelorPlus)
  );

  // Automatically reset quantity when unit changes
  useEffect(() => {
    if (loadingFromRecentRef.current) return; // skip â€” loading from recent food
    if (niUnit === "g") {
      setNiQty(100);
    } else if (niUnit === "piece" || niUnit === "serving") {
      setNiQty(1);
    }
  }, [niUnit]);

  // Reset unit and quantity when selected food changes
  useEffect(() => {
    if (niSelected) {
      if (loadingFromRecentRef.current) {
        loadingFromRecentRef.current = false; // consume the flag
        return;
      }
      setNiUnit("g");
      setNiQty(100);
    }
  }, [niSelected]);

  const niPreview = React.useMemo(() => {
    if (!niSelected) return null;
    const qty = typeof niQty === "string" ? parseFloat(niQty) : niQty;
    if (!qty || isNaN(qty) || qty <= 0) return null;
    return calcNI(niSelected, qty, niUnit);
  }, [niSelected, niQty, niUnit]);

  const handleNiAdd = () => {
    if (niSuccessVisible) return;
    if (!niSelected || !niPreview) return;
    const qty = typeof niQty === "string" ? parseFloat(niQty) : niQty;
    if (!qty || isNaN(qty) || qty <= 0) return;
    const label = `${niSelected.name} (${qty}${niUnit})`;
    onAddFoodLog({
      id: Date.now().toString(),
      name: label,
      calories: niPreview.calories,
      protein: niPreview.protein,
      carbs: niPreview.carbs,
      fats: niPreview.fat,
      timestamp: Date.now()
    });
    // Persist to recent foods before resetting state
    saveRecentFood(niSelected, qty, niUnit);
    setRecentFoods(loadRecentFoods());
    setNiSuccessVisible(true);
    // No auto-close: user chooses "Add Another" or "Done"
  };

  const showTemplateToast = () => {
    if (templateToastTimerRef.current) clearTimeout(templateToastTimerRef.current);
    setTemplateToastVisible(true);
    templateToastTimerRef.current = setTimeout(() => {
      setTemplateToastVisible(false);
    }, 2200);
  };

  const handleLogTemplate = (template: MealTemplate) => {
    // Double-submit guard: first tap wins, any re-entrant tap is an immediate
    // no-op. The ref is checked/set synchronously so it holds even before React
    // re-renders; the `loggingTemplate` state only mirrors it for button styling.
    if (isLoggingTemplateRef.current || niSuccessVisible) return;
    isLoggingTemplateRef.current = true;
    setLoggingTemplate(true);
    try {
      const sharedTs = Date.now();
      template.items.forEach((item, idx) => {
        const ni = calcNI(item.food, item.qty, item.unit);
        const label = `${item.food.name} (${item.qty}${item.unit})`;
        onAddFoodLog({
          id: `${sharedTs}_${idx}`,
          name: label,
          calories: ni.calories,
          protein: ni.protein,
          carbs: ni.carbs,
          fats: ni.fat,
          timestamp: sharedTs + idx,
        });
        saveRecentFood(item.food, item.qty, item.unit);
      });
      setRecentFoods(loadRecentFoods());
      // Reuse the NI success animation: show the green tick confirmation.
      setTemplateLoggedVisible(true);
    } finally {
      // Hold the green tick briefly (the app's 0.22s motion language plus a short
      // confirmation beat), THEN close the modal — mirroring the NI "Food logged"
      // flow of tick-first, dismiss-after. The re-entry lock stays held for the
      // whole confirmation window, so a delayed ghost-click is still rejected.
      setTimeout(() => {
        setTemplateLoggedVisible(false);
        closeModal();
        showTemplateToast();
        isLoggingTemplateRef.current = false;
        setLoggingTemplate(false);
      }, MEAL_TEMPLATE_SUCCESS_MS);
    }
  };

  const resetNiState = () => {
    setNiSelected(null);
    setNiQty(100);
    setNiUnit("g");
    setNiSearchActive(false);
  };

  /**
   * Centralized modal close â€” clears all transient template and NI state so
   * the food modal always reopens in a clean base state regardless of which
   * close path the user took (backdrop click, Ã— button, "Done", log template).
   */
  const closeModal = () => {
    setShowModal(false);
    setShowManualMode(false);
    resetNiState();
    setTemplatePreviewVisible(false);
    setActiveTemplate(null);
    setChipMenuTemplate(null);
    setShowTemplatesManager(false);
    if (flowLaunchedRef.current) {
      flowLaunchedRef.current = false;
      onFlowClosed?.();
    }
  };

  /** Close the barcode scanner; navigate back to /nutrition if launched from there. */
  const closeBarcodeScanner = () => {
    setIsScanning(false);
    if (flowLaunchedRef.current) {
      flowLaunchedRef.current = false;
      onFlowClosed?.();
    }
  };

  /** Close the TemplateBuilder (optionally saving first); returns to the Templates Manager underneath. */
  const closeTemplateBuilderOverlay = (templateToSave?: MealTemplate) => {
    if (templateToSave) {
      onAddTemplate(templateToSave);  // App.tsx handles localStorage + Firestore sync
    }
    setShowTemplateBuilder(false);
  };

  /** Close the Templates Manager; navigate back to /nutrition if launched from there. */
  const closeTemplatesManager = () => {
    setShowTemplatesManager(false);
    setChipMenuTemplate(null);
    if (flowLaunchedRef.current) {
      flowLaunchedRef.current = false;
      onFlowClosed?.();
    }
  };

  // Populate form from a recent food entry without triggering the auto-reset effects
  const handleSelectRecentFood = (entry: RecentFoodEntry) => {
    loadingFromRecentRef.current = true;
    setNiSelected(entry.food);
    setNiUnit(entry.lastUnit);
    setNiQty(entry.lastQty);
  };
  

  const [sleepHours, setSleepHours] = useState<number | "">(8);
  const [sleepMinutes, setSleepMinutes] = useState<number | "">(0);
  const [sleepQuality, setSleepQuality] = useState<'Poor' | 'Fair' | 'Good' | 'Optimal'>('Good');

  const [weightValue, setWeightValue] = useState<number | "">(Math.round(answers.weight) || 75);

  // â”€â”€ Barcode Scanner state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [isScanning, setIsScanning] = useState(() => initialFlow === "barcode" && isVaelorPlus);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scannedProduct, setScannedProduct] = useState<OFFProduct | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [productNotFound, setProductNotFound] = useState(false);
  const [scannedQty, setScannedQty] = useState<number | string>(1);
  const [scannedUnit, setScannedUnit] = useState<"g" | "ml" | "serving" | "piece">("serving");
  const html5QrcodeRef = useReactRef<Html5Qrcode | null>(null);
  const activeBarcodeRef = useReactRef<string | null>(null);
  // Holds the AbortController for the current OFF fetch so Cancel can abort it immediately
  const lookupAbortControllerRef = useReactRef<AbortController | null>(null);
  const [lookupTimedOut, setLookupTimedOut] = useState(false);

  // Dynamically scale nutrition values based on entered amount.
  // Fields the source data didn't provide stay `null` so the UI renders "â€”" instead of a fabricated 0.
  const scannedPreview = React.useMemo(() => {
    if (!scannedProduct) return null;
    const parsedQty = typeof scannedQty === "string" ? parseFloat(scannedQty) : scannedQty;
    const qty = isNaN(parsedQty) || parsedQty <= 0 ? 0 : parsedQty;
    const scale = scannedUnit === "g" || scannedUnit === "ml"
      ? qty / 100
      : (qty * scannedProduct.servingSizeGrams) / 100;

    return {
      calories: scannedProduct.hasCalories ? Math.round(scannedProduct.calories * scale) : null,
      protein: scannedProduct.hasProtein ? Number((scannedProduct.protein * scale).toFixed(1)) : null,
      carbs: scannedProduct.hasCarbs ? Number((scannedProduct.carbs * scale).toFixed(1)) : null,
      fat: scannedProduct.hasFat ? Number((scannedProduct.fat * scale).toFixed(1)) : null,
      grams: Math.round(scale * 100)
    };
  }, [scannedProduct, scannedQty, scannedUnit]);

  // Reset quantity automatically when unit changes
  useEffect(() => {
    if (scannedUnit === "g" || scannedUnit === "ml") {
      setScannedQty(100);
    } else if (scannedUnit === "piece" || scannedUnit === "serving") {
      setScannedQty(1);
    }
  }, [scannedUnit]);

  // Manage scanner lifecycle with useEffect to avoid memory leaks, double instances, and race conditions
  useEffect(() => {
    let active = true;
    let scanner: Html5Qrcode | null = null;
    let cleanedUpInstance = false;

    const doCleanup = async (s: Html5Qrcode) => {
      if (cleanedUpInstance) return;
      cleanedUpInstance = true;
      try {
        if ((s as any).isScanning) {
          await s.stop();
        }
        s.clear();
      } catch (e) {
        console.error("Scanner cleanup error:", e);
      }
    };

    const initScanner = async () => {
      if (!isScanning) return;

      // Give React a frame to mount the barcode reader element in the DOM
      const element = document.getElementById("vaelor-barcode-reader");
      if (!element) {
        if (active) setCameraError("Scanner element not found");
        return;
      }

      // Lazy-load the scanner library (~485 KB min / ~111 KB gz) only when the
      // camera actually opens, keeping it off the startup critical path.
      // Chunk-load failures are handled separately from camera failures so the
      // user gets an accurate, actionable message (e.g. when offline).
      // Formats enum must come from the dynamic import too — a top-level value
      // import would pull the whole chunk back onto the startup critical path.
      let Html5QrcodeImpl!: typeof import("html5-qrcode").Html5Qrcode;
      let Formats!: typeof import("html5-qrcode").Html5QrcodeSupportedFormats;
      try {
        ({ Html5Qrcode: Html5QrcodeImpl, Html5QrcodeSupportedFormats: Formats } =
          await import("html5-qrcode"));
      } catch (err) {
        console.error("Failed to load scanner chunk:", err);
        if (active) {
          setCameraError("Couldn't load the scanner. Check your connection and try again.");
        }
        return;
      }

      // If the modal was canceled while the chunk was downloading, abort before
      // touching the camera (mirrors the post-start() cancellation guard below).
      if (!active) return;

      try {
        scanner = new Html5QrcodeImpl("vaelor-barcode-reader", {
          // Restrict to the retail symbologies food products actually carry.
          // The default is every supported format (QR, Aztec, PDF417, Data
          // Matrix, …), each decoded on the main thread on every frame — most
          // of that work can never match a food barcode.
          formatsToSupport: [
            Formats.EAN_13,
            Formats.EAN_8,
            Formats.UPC_A,
            Formats.UPC_E
          ],
          // Prefer the platform's native BarcodeDetector (hardware-accelerated
          // on Android WebView). Falls back to the bundled ZXing decoder on its
          // own when unsupported, so this is safe on every platform.
          useBarCodeDetectorIfSupported: true,
          verbose: false
        });
        html5QrcodeRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 15,
            // EAN/UPC symbols are wide and short, and html5-qrcode crops each
            // frame to this box *before* decoding. A square box therefore made
            // users back away until the full width fit, shrinking the bars below
            // the resolution needed to resolve them — the main cause of scans
            // failing on products that had scanned fine before.
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const width = Math.floor(viewfinderWidth * 0.9);
              const height = Math.floor(
                Math.min(width * 0.45, viewfinderHeight * 0.7)
              );
              return { width, height };
            },
            // Overrides the facingMode arg above (html5-qrcode prefers this when
            // valid). Requests a higher capture resolution so the bars survive
            // the crop, and asks for continuous autofocus — `advanced` entries
            // are best-effort per spec, so devices lacking focusMode just ignore
            // it rather than failing getUserMedia.
            videoConstraints: {
              facingMode: "environment",
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              // focusMode is widely implemented but absent from TS's DOM lib —
              // cast just this entry so the surrounding constraints stay checked.
              advanced: [{ focusMode: "continuous" } as unknown as MediaTrackConstraintSet]
            }
          },
          async (decodedText) => {
            if (!active) return;
            active = false;
            // Start lookup immediately so the spinner appears the same frame
            // the scanner closes â€” eliminates the visible dead-time gap.
            handleBarcodeScanned(decodedText);
            setIsScanning(false);
            // Cleanup runs in parallel; do not await so it never delays the UI.
            if (scanner) {
              doCleanup(scanner).catch(() => {});
            }
            html5QrcodeRef.current = null;
          },
          () => {}
        );

        // If the modal was canceled while start() was in progress/pending
        if (!active) {
          if (scanner) {
            await doCleanup(scanner);
          }
        }
      } catch (err) {
        console.error("Failed to start camera:", err);
        if (active) {
          setCameraError("Camera permission denied or camera not found");
        }
      }
    };

    initScanner();

    // Cleanup on unmount or when scanning ends
    return () => {
      active = false;
      if (scanner) {
        const s = scanner;
        html5QrcodeRef.current = null;
        // Run cleanup asynchronously so we don't block the React render thread
        setTimeout(() => {
          doCleanup(s);
        }, 0);
      }
    };
  }, [isScanning]);

  // Pause the camera when the app is backgrounded mid-scan. Android suspends
  // camera hardware access on background; without this, the user returns to a
  // frozen/black feed with no retry path (and the camera stays held longer than
  // needed). Flipping isScanning off triggers the lifecycle effect's cleanup
  // (scanner.stop()); the user re-opens the scanner on return. Native only —
  // requires `npx cap sync` and an on-device test.
  useEffect(() => {
    if (!isScanning || !Capacitor.isNativePlatform()) return;
    let remove = () => {};
    import("@capacitor/app")
      .then(({ App: CapApp }) => {
        CapApp.addListener("appStateChange", ({ isActive }) => {
          if (!isActive) setIsScanning(false);
        }).then((h) => { remove = () => h.remove(); });
      })
      .catch(() => {});
    return () => remove();
  }, [isScanning]);

  // Apply a scanned/cached product, defaulting the qty/unit based on whether
  // OFF gave us a real serving size â€” avoids showing 100g values as "1 serving".
  const applyScannedProduct = (product: OFFProduct) => {
    if (product.hasServingSize) {
      setScannedUnit("serving");
      setScannedQty(1);
    } else {
      setScannedUnit("g");
      setScannedQty(100);
    }
    setScannedProduct(product);

    // Free-tier: consume one barcode-scan credit here — at the point a product is
    // SUCCESSFULLY resolved and shown — rather than at scanner-open, so abandoned or
    // failed scans cost nothing. If the cap was reached in a race between open and
    // resolve, discard the result and surface the upsell instead.
    if (!isVaelorPlus) {
      tryConsumeUsage("barcodeScan").then(({ allowed }) => {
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
    setScannedProduct(null);

    // L1: per-device localStorage cache
    const cached = getCachedProduct(barcode);
    if (cached) {
      if (activeBarcodeRef.current === barcode) {
        applyScannedProduct(cached);
        setIsLookingUp(false);
      }
      return;
    }

    // L2: shared Firestore cache (no-ops if cloud sync is disabled)
    try {
      const sharedEntry = await getBarcodeCacheEntry(barcode);
      if (activeBarcodeRef.current !== barcode) return; // Stale lookup guard

      if (sharedEntry && !isBarcodeCacheStale(sharedEntry)) {
        const product = fromBarcodeCacheDoc(sharedEntry);
        setCachedProduct(barcode, product);
        applyScannedProduct(product);
        setIsLookingUp(false);
        return;
      }
    } catch (e) {
      console.error("Error reading shared barcode cache", e);
    }

    const controller = new AbortController();
    lookupAbortControllerRef.current = controller;
    // Hard 8-second timeout â€” aborts fetch and shows actionable message
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`,
        { signal: controller.signal }
      );
      if (!response.ok) throw new Error("Network response was not ok");
      const data = await response.json();

      if (activeBarcodeRef.current !== barcode) return; // Stale fetch guard

      const parsed = parseOFFProduct(data);
      if (parsed) {
        setCachedProduct(barcode, parsed);
        applyScannedProduct(parsed);
        // Write-through to the shared cache â€” fire-and-forget, validated/no-op internally.
        saveBarcodeCacheEntry(barcode, parsed).catch((err) => {
          console.error("Error writing shared barcode cache", err);
        });
      } else {
        setProductNotFound(true);
      }
    } catch (e) {
      if (activeBarcodeRef.current !== barcode) return;
      if (e instanceof Error && e.name === "AbortError") {
        // Covers both manual Cancel and 8-second hard timeout
        setLookupTimedOut(true);
      } else {
        console.error("Error fetching product details:", e);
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

  const [currentTime, setCurrentTime] = useState(Date.now());

  // 5-minute tick — only exists to catch the 4:30 AM adherence-day rollover
  // while the screen is left open. The memoized dashboard body recomputes on
  // every tick, so 60s (the previous interval) was needlessly re-rendering
  // this screen's entire JSX tree 60x/hour for a boundary that moves once a
  // day; nothing user-visible depends on minute-level freshness here.
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 300000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (foodLogRef.current && !foodLogRef.current.contains(target)) setShowFoodLog(false);
      if (sleepLogRef.current && !sleepLogRef.current.contains(target)) setShowSleepLogSection(false);
      if (weightLogRef.current && !weightLogRef.current.contains(target)) setShowWeightSection(false);

      // Close NI search dropdown is handled internally by NISearchBox
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSave = () => {
    onAddFoodLog({
      id: Date.now().toString(),
      name: mealName || "Custom Meal",
      calories: calories === "" ? 0 : calories,
      protein: protein === "" ? 0 : protein,
      carbs: carbs === "" ? 0 : carbs,
      fats: fats === "" ? 0 : fats,
      timestamp: Date.now()
    });
    setMealName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFats("");
    closeModal();
  };

  const handleSaveSleep = () => {
    const hours = typeof sleepHours === "number" ? sleepHours : 0;
    const minutes = typeof sleepMinutes === "number" ? sleepMinutes : 0;
    const total = (hours * 60) + minutes;
    if (isNaN(total) || total < 30 || total > 960) {
      // Invalid length or NaNs - just close modal and ignore
      setShowSleepModal(false);
      return;
    }
    
    onAddSleepLog({
      id: Date.now().toString(),
      totalMinutes: total,
      quality: sleepQuality,
      timestamp: Date.now()
    });
    setSleepHours(8);
    setSleepMinutes(0);
    setSleepQuality('Good');
    setShowSleepModal(false);
  };

  const handleSaveWeight = () => {
    if (weightValue === "" || isNaN(weightValue) || weightValue < 20 || weightValue > 500) {
      setShowWeightModal(false);
      return;
    }
    onAddWeightLog({
      id: Date.now().toString(),
      weight: weightValue,
      timestamp: Date.now()
    });
    setShowWeightModal(false);
  };

  const metrics = biomechanics;

  if (!metrics) return <div className={`flex flex-col h-full ${BACKGROUND.canvas}`} />;

  const targetCals = metrics.targetCalories;
  const targetPro = metrics.macros.protein.grams;
  const targetCarbs = metrics.macros.carbs.grams;
  const targetFats = metrics.macros.fats.grams;

  // Filter food logs for today only (4:30 AM reset)
  const todayLogs = foodLogs.filter(log => isSameAdherenceDay(log.timestamp, currentTime));

  const consumedCals = todayLogs.reduce((acc, log) => acc + log.calories, 0);
  const consumedPro = todayLogs.reduce((acc, log) => acc + log.protein, 0);
  const consumedCarbs = todayLogs.reduce((acc, log) => acc + log.carbs, 0);
  const consumedFats = todayLogs.reduce((acc, log) => acc + log.fats, 0);

  const remainingCals = targetCals - consumedCals;
  const calPercent = Math.min(100, Math.round((consumedCals / targetCals) * 100));

  const proPercent = Math.min(100, Math.round((consumedPro / targetPro) * 100));
  const carbPercent = Math.min(100, Math.round((consumedCarbs / targetCarbs) * 100));
  const fatPercent = Math.min(100, Math.round((consumedFats / targetFats) * 100));

  const isOverCals = remainingCals < 0;

  // Macro compliance color logic. diff = consumed - target: negative = under,
  // 0 = at, positive = over. Protein excess is never penalized (always green);
  // carbs have no "under target" red tier (only white/yellow); fat and protein
  // both redden past a 30g deficit, and fat additionally reddens past a 20g excess.
  const proDiff = consumedPro - targetPro;
  const proteinBarColor =
    proDiff < -30 ? COLOR.danger.solid :
    proDiff < -20 ? COLOR.warning.solid :
    proDiff < 0   ? COLOR.neutral.solid :
    COLOR.success.solid;

  const carbDiff = consumedCarbs - targetCarbs;
  const carbBarColor =
    carbDiff < -20 ? COLOR.warning.solid :
    carbDiff < 0   ? COLOR.neutral.solid :
    carbDiff === 0 ? COLOR.success.solid :
    carbDiff <= 20 ? COLOR.warning.solid :
    COLOR.danger.solid;

  const fatDiff = consumedFats - targetFats;
  const fatBarColor =
    fatDiff < -30 ? COLOR.danger.solid :
    fatDiff < -20 ? COLOR.warning.solid :
    fatDiff < 0   ? COLOR.neutral.solid :
    fatDiff === 0 ? COLOR.success.solid :
    fatDiff <= 20 ? COLOR.warning.solid :
    COLOR.danger.solid;

  const formatSleepTime = (mins: number) => {
    if (typeof mins !== 'number' || isNaN(mins)) return "0h 00m";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m < 10 ? '0' : ''}${m}m`;
  };

  const sleepGraphData = React.useMemo(() => {
    let firstLogTs = currentTime;
    if (sleepLogs.length > 0) {
      firstLogTs = Math.min(...sleepLogs.map(l => l.timestamp));
    }

    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);

    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    
    // Cycle starts every 7 days. If totalDays is negative (shouldn't happen), default to 0
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);

    interface SleepGraphDay {
      dateStr: string;
      minutes: number;
      dayOfWeek: string;
      isFuture: boolean;
    }
    const arr: SleepGraphDay[] = [];
    let maxMins = 0;
    let minMins = 9999;
    let hasData = false;
    
    for (let i = 0; i < 7; i++) {
      const dayD = new Date(cycleStartD.getTime());
      dayD.setDate(cycleStartD.getDate() + i);
      const targetDateStr = dayD.toDateString();
      const dayLabel = `Day ${i + 1}`;
      
      arr.push({ dateStr: targetDateStr, minutes: 0, dayOfWeek: dayLabel, isFuture: dayD.getTime() > currentD.getTime() });
    }
    
    sleepLogs.forEach(log => {
      const logDateStr = getAdherenceDateStr(log.timestamp);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.minutes += log.totalMinutes;
      }
    });

    arr.forEach(d => {
       if (d.minutes > 0) {
          if (d.minutes > maxMins) maxMins = d.minutes;
          if (d.minutes < minMins) minMins = d.minutes;
          hasData = true;
       }
    });

    if (!hasData) {
        maxMins = 480;
        minMins = 0;
    } else {
        let chartMinHours = Math.floor(minMins / 60) - 1;
        if (chartMinHours < 0) chartMinHours = 0;
        let chartMaxHours = Math.ceil(maxMins / 60) + 1;
        
        if (chartMaxHours <= chartMinHours) {
            chartMaxHours = chartMinHours + 2;
        }
        
        minMins = chartMinHours * 60;
        maxMins = chartMaxHours * 60;
    }

    return { arr, maxMins, minMins, hasData };
  }, [sleepLogs, currentTime]);

  const adherence = React.useMemo(() => {
    const todaySleep = sleepLogs.filter(s => isSameAdherenceDay(s.timestamp, currentTime));
    
    const loggedMeals = todayLogs.length > 0;
    const loggedSleep = todaySleep.length > 0;
    const hitProtein = consumedPro >= targetPro * 0.85; // 85% is reasonable
    const hitCalories = consumedCals > 0 && consumedCals <= targetCals * 1.1; // Cap at 10% over
    
    let score = 0;
    if (loggedMeals) score += 25;
    if (loggedSleep) score += 25;
    if (hitProtein) score += 25;
    if (hitCalories) score += 25;
    
    let pace = "Awaiting Data";
    let paceSub = "Log metrics to calculate physiological trajectory.";
    let paceColor: string = TEXT.tertiary;

    if (loggedMeals || loggedSleep) {
      if (score >= 75) {
        pace = "Optimal Pace";
        paceSub = hitCalories ? "Energy balance strictly aligned with physique goals." : "Protein synthesis favored, excellent execution.";
        paceColor = COLOR.success.text;
      } else if (score >= 50) {
        pace = "On Track";
        paceSub = "Consistent, prioritize missing targets for acceleration.";
        paceColor = COLOR.intelligence.text;
      } else {
        pace = "Execution Deficit";
        paceSub = "Adherence low. Recalibrate daily habits.";
        paceColor = COLOR.warning.text;
      }
    }
    
    return { loggedMeals, loggedSleep, hitProtein, hitCalories, score, pace, paceSub, paceColor };
  }, [todayLogs, sleepLogs, consumedCals, consumedPro, targetCals, targetPro]);

  const weightGraphData = React.useMemo(() => {
    // Rolling current 7-day cycle (mirrors calorieGraphData below) so the chart always
    // reflects the user's most recent week of weigh-ins. The previous implementation took
    // the first 7 unique days ever logged, which froze the chart on week 1 forever.
    let firstLogTs = currentTime;
    if (weightLogs.length > 0) {
      firstLogTs = Math.min(...weightLogs.map(l => l.timestamp));
    }
    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);
    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);
    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);

    const arr: { weight: number; dayOfWeek: string }[] = [];
    const dayStrs: string[] = [];
    for (let i = 0; i < 7; i++) {
      const dayD = new Date(cycleStartD.getTime());
      dayD.setDate(cycleStartD.getDate() + i);
      dayStrs.push(dayD.toDateString());
      arr.push({ weight: 0, dayOfWeek: `Day ${i + 1}` });
    }

    // Bucket the latest weigh-in per adherence day into its slot in the current cycle.
    [...weightLogs].sort((a, b) => a.timestamp - b.timestamp).forEach(log => {
      if (log.weight > 0) {
        const idx = dayStrs.indexOf(getAdherenceDateStr(log.timestamp));
        if (idx >= 0) arr[idx].weight = log.weight;
      }
    });

    let minW = 999;
    let maxW = 0;
    let hasData = false;
    arr.forEach(d => {
       if (d.weight > 0) {
           hasData = true;
           if (d.weight < minW) minW = d.weight;
           if (d.weight > maxW) maxW = d.weight;
       }
    });

    if (!hasData) {
        minW = 0;
        maxW = 0;
    } else {
        let chartMin = Math.floor(minW) - 1;
        let chartMax = Math.ceil(maxW) + 1;

        if (chartMax <= chartMin) {
            chartMax = chartMin + 2;
        }

        minW = chartMin;
        maxW = chartMax;
    }

    const entriesThisCycle = arr.filter(a => a.weight > 0).length;

    return { arr, minW, maxW, hasData, entriesThisCycle };
  }, [weightLogs, currentTime]);

  const calorieGraphData = React.useMemo(() => {
    let firstLogTs = currentTime;
    if (foodLogs.length > 0) {
      firstLogTs = Math.min(...foodLogs.map(l => l.timestamp));
    }

    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);

    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    
    // Cycle starts every 7 days. If totalDays is negative (shouldn't happen), default to 0
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);

    interface CalorieGraphDay {
      dateStr: string;
      calories: number;
      displayDate: string;
      isFuture: boolean;
    }
    const arr: CalorieGraphDay[] = [];
    let maxCals = targetCals;
    let totalSurplus = 0;
    
    for (let i = 0; i < 7; i++) {
      const dayD = new Date(cycleStartD.getTime());
      dayD.setDate(cycleStartD.getDate() + i);
      const targetDateStr = dayD.toDateString();
      const displayDate = `Day ${i + 1}`;
      
      arr.push({ dateStr: targetDateStr, calories: 0, displayDate, isFuture: dayD.getTime() > currentD.getTime() });
    }
    
    foodLogs.forEach(log => {
      const logDateStr = getAdherenceDateStr(log.timestamp);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.calories += log.calories;
      }
    });

    let activeDays = 0;
    arr.forEach(d => {
      if (d.calories > maxCals) maxCals = d.calories;
      if (d.calories > 0) {
        totalSurplus += (d.calories - targetCals);
        activeDays++;
      }
    });

    maxCals = Math.round(maxCals * 1.15); // pad the top

    return { arr, maxCals, avgSurplusDeficit: activeDays > 0 ? totalSurplus / activeDays : 0, activeDays };
  }, [foodLogs, currentTime, targetCals]);

  const projectedWeightChange = React.useMemo(() => {
    if (calorieGraphData.activeDays < 3) return "Insufficient data";
    
    const kgPerWeek = (calorieGraphData.avgSurplusDeficit * 7) / 7700;
    const absChange = formatScore(Math.abs(kgPerWeek));
    
    let text = "";
    if (Math.abs(kgPerWeek) < 0.05) {
      text = "Maintaining current weight";
    } else if (kgPerWeek < 0) {
      text = `Losing ~${absChange} kg/week`;
    } else {
      text = `Gaining ~${absChange} kg/week`;
    }

    if (calorieGraphData.activeDays < 7) {
      return `Preliminary estimate: ${text}`;
    }
    return text;
  }, [calorieGraphData.avgSurplusDeficit, calorieGraphData.activeDays]);

  const hasLoggedWeightThisWeek = React.useMemo(() => {
    if (weightLogs.length === 0) return false;
    
    let firstLogTs = currentTime;
    if (weightLogs.length > 0) {
      firstLogTs = Math.min(...weightLogs.map(l => l.timestamp));
    }

    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);

    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);
    
    const cycleStartTs = cycleStartD.getTime();
    
    // Check if any weight log is within the current 7-day cycle
    return weightLogs.some(l => {
      const logD = getAdherenceDate(l.timestamp);
      return logD.getTime() >= cycleStartTs;
    });
  }, [weightLogs, currentTime]);

  const hasLoggedSleepToday = React.useMemo(() => {
    return sleepLogs.some(s => isSameAdherenceDay(s.timestamp, currentTime));
  }, [sleepLogs, currentTime]);

  const dashboardBody = React.useMemo(() => (
    <div className="relative z-10 flex flex-col space-y-8 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full pt-4">

        {/* Header */}
        <div className="flex flex-col items-start gap-1">
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={`${TYPE.heading.title} sm:text-3xl mb-2`}
          >
            Daily Progress
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className={`${FONT.body} text-sm ${TEXT.tertiary} max-w-sm`}
          >
            Track your energy balance, macronutrient targets, and execution consistency.
          </motion.p>
        </div>

        {/* Biological Trajectory â€” green premium card, same family as Nutrition Hub */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className={`${CARD_RADIUS} border ${COLOR.success.border} ${COLOR.success.tint} ${LAYOUT.cardPadding} flex items-start gap-4 relative overflow-hidden`}
        >
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.03] to-transparent pointer-events-none" />
          <div className={`w-11 h-11 ${RADIUS.md} bg-gradient-to-br from-emerald-500/15 to-emerald-600/5 border ${COLOR.success.border} flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(16,185,129,0.12)] relative z-10`}>
            <TrendingUp className={`w-5 h-5 ${COLOR.success.text}`} />
          </div>
          <div className="flex flex-col gap-2 min-w-0 pt-0.5 relative z-10 flex-1">
            <div className="flex items-center justify-between flex-wrap gap-x-2 gap-y-1">
              <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] text-emerald-400/90 font-bold drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]`}>
                Biological Trajectory
              </span>
              <span className={`${FONT.body} text-xs font-medium uppercase tracking-[0.08em] ${adherence.paceColor}`}>{adherence.pace}</span>
            </div>
            <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
              {adherence.paceSub}
            </p>
          </div>
        </motion.div>

        {/* Daily Performance + 7-Day Adherence: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-6">

        {/* Daily Performance â€” heading matches sibling section headers exactly */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
              Daily Performance
            </span>
          </div>

          {/* No card chrome â€” big ring + small execution points sit directly on the page */}
          <div className="flex items-center gap-5">
            <div className="relative shrink-0" style={{ width: 176, height: 176 }}>
              <div className="absolute inset-4 rounded-full bg-gradient-to-b from-[var(--ring-ambient)] to-transparent blur-md pointer-events-none" />
              <svg width="176" height="176" viewBox="0 0 176 176" className="transform -rotate-90">
                <circle cx="88" cy="88" r="84" fill="none" stroke="var(--ring-hairline)" strokeWidth="1" />
                <circle cx="88" cy="88" r="76" fill="none" stroke="var(--ring-track)" strokeWidth="8" />
                <motion.circle
                  cx="88" cy="88" r="76"
                  fill="none"
                  stroke={isOverCals ? "url(#energyOverGradient)" : "url(#energyGradient)"}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={477}
                  initial={{ strokeDashoffset: 477 }}
                  animate={{ strokeDashoffset: 477 - (calPercent / 100) * 477 }}
                  transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                  style={{ filter: isOverCals ? "drop-shadow(0px 0px 10px var(--ring-glow-danger))" : "drop-shadow(0px 0px 10px var(--ring-glow-success))" }}
                />
                <circle cx="88" cy="88" r="68" fill="none" stroke="var(--ring-hairline-strong)" strokeWidth="1" />
                <defs>
                  <linearGradient id="energyGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style={{ stopColor: "var(--ring-gradient-success-1)" }} />
                    <stop offset="50%" style={{ stopColor: "var(--ring-gradient-success-2)" }} />
                    <stop offset="100%" style={{ stopColor: "var(--ring-gradient-success-3)" }} />
                  </linearGradient>
                  <linearGradient id="energyOverGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style={{ stopColor: "var(--ring-gradient-danger-1)" }} />
                    <stop offset="50%" style={{ stopColor: "var(--ring-gradient-danger-2)" }} />
                    <stop offset="100%" style={{ stopColor: "var(--ring-gradient-danger-3)" }} />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`${FONT.display} text-3xl font-bold tracking-tight ${TEXT.primary}`}>{consumedCals}</span>
                <span className={`${FONT.body} text-[11px] ${TEXT.disabled} tracking-wide mt-0.5`}>/ {targetCals} KCAL</span>
                <span className={`${FONT.body} text-[9px] font-semibold uppercase tracking-wide mt-1.5 ${isOverCals ? COLOR.danger.text : COLOR.success.text}`}>
                  {isOverCals ? `+${Math.abs(remainingCals)} over` : `${remainingCals} left`}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-3 flex-1 min-w-0">
              {[
                { label: "Logged Meals", hit: adherence.loggedMeals },
                { label: "Logged Sleep", hit: adherence.loggedSleep },
                { label: "Calorie Target", hit: adherence.hitCalories }
              ].map((habit, i) => (
                <div key={i} className="flex items-center gap-2 min-w-0">
                  <div className={`w-5 h-5 ${RADIUS.full} flex items-center justify-center shrink-0 border ${habit.hit ? `${COLOR.success.tint} ${COLOR.success.border}` : `bg-transparent ${BORDER.strong}`}`}>
                    {habit.hit && <Check className={`w-2.5 h-2.5 ${COLOR.success.text}`} />}
                  </div>
                  <span className={`${FONT.body} text-[11px] uppercase tracking-wide leading-tight ${habit.hit ? TEXT.secondary : TEXT.disabled}`}>{habit.label}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* SECTION 1.5: 7-Day Calorie Adherence */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
              7-Day Calorie Adherence
            </span>
          </div>

          <div className={`${CARD_RADIUS} border ${BORDER.hairline} ${BACKGROUND.surface} p-6 overflow-hidden relative group`}>
            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              {/* Chart Coordinate Container */}
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Target Line (properly aligned relative to bars) */}
                <div 
                  className="absolute left-0 right-0 border-t border-dashed border-red-500/0 z-0 pointer-events-none"
                  style={{ bottom: `${(targetCals / calorieGraphData.maxCals) * 100}%` }} 
                >
                  <div className={`absolute -top-3.5 left-0 font-sans tracking-widest text-[8px] ${TEXT.tertiary}`}>TARGET {targetCals}</div>
                  <div className={`absolute top-0 left-0 right-0 border-t border-dashed ${BORDER.strong}`} />
                </div>

                {calorieGraphData.arr.map((day, i) => {
                   const heightPct = Math.min(100, Math.max(2, (day.calories / calorieGraphData.maxCals) * 100));
                   const isOver = day.calories > targetCals + 100;
                   return (
                     <div key={i} className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end">
                        {day.calories > 0 ? (
                           <div
                             className={`w-full max-w-[12px] rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 relative flex justify-center ${isOver ? `${COLOR.danger.solid} shadow-[0_0_15px_var(--color-danger-ring)]` : `${COLOR.neutral.solid} shadow-[0_0_10px_var(--neutral-bar-glow)]`}`}
                             style={{ height: `${heightPct}%` }}
                           >
                             <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter`}>
                               {day.calories}
                             </span>
                           </div>
                        ) : (
                           <div className={`w-[12px] h-[2px] ${SURFACE.default} ${RADIUS.full}`} />
                        )}
                        <span className="absolute top-full mt-2 text-[9px] font-sans text-[var(--text-tertiary)] uppercase">{day.displayDate}</span>
                     </div>
                   )
                })}
              </div>
            </div>

            <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex items-center justify-between`}>
              <span className={TYPE.label}>Projected Trend</span>
              <span className={`${FONT.body} tracking-wide ${projectedWeightChange === 'Insufficient data' ? `text-sm font-semibold uppercase tracking-[0.08em] ${COLOR.danger.text}` : `text-xs ${TEXT.primary}`}`}>
                {projectedWeightChange}
              </span>
            </div>
          </div>
        </motion.div>

        </div>

        {/* Macro Compliance + Logs: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-6 items-start">

        {/* SECTION 2: Daily Macro Tracker */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
              Macro Compliance
            </span>
          </div>
          
          <div className="flex flex-col gap-4">
            {/* Protein */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Protein</span>
                <span className={`text-xs ${TEXT.tertiary}`}>
                  <span className={`${TEXT.primary} font-medium`}>{formatScore(consumedPro)}g</span> / {formatScore(targetPro)}g
                </span>
              </div>
              <div className={`w-full h-2 bg-[var(--surface-default)] ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                  initial={{ width: 0 }} 
                  animate={{ width: `${proPercent}%` }} 
                  transition={{ duration: 1, delay: 0.5 }}
                  className={`h-full ${RADIUS.full} ${proteinBarColor}`}
                />
              </div>
            </div>

            {/* Carbs */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Carbs</span>
                <span className={`text-xs ${TEXT.tertiary}`}>
                  <span className={`${TEXT.primary} font-medium`}>{formatScore(consumedCarbs)}g</span> / {formatScore(targetCarbs)}g
                </span>
              </div>
              <div className={`w-full h-2 bg-[var(--surface-default)] ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${carbPercent}%` }} 
                   transition={{ duration: 1, delay: 0.6 }}
                  className={`h-full ${RADIUS.full} ${carbBarColor}`}
                />
              </div>
            </div>

            {/* Fats */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className={`text-xs ${TEXT.secondary} font-medium`}>Fats</span>
                <span className={`text-xs ${TEXT.tertiary}`}>
                  <span className={`${TEXT.primary} font-medium`}>{formatScore(consumedFats)}g</span> / {formatScore(targetFats)}g
                </span>
              </div>
              <div className={`w-full h-2 bg-[var(--surface-default)] ${RADIUS.full} overflow-hidden relative`}>
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${fatPercent}%` }} 
                   transition={{ duration: 1, delay: 0.7 }}
                  className={`h-full ${RADIUS.full} ${fatBarColor}`}
                />
              </div>
            </div>
          </div>
        </motion.div>

        <div className="flex flex-col gap-2">
        {/* SECTION 3: Food Log Preview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-col gap-4"
        >
          <div ref={foodLogRef} className={`border ${BORDER.default} ${CARD_RADIUS} overflow-hidden ${SURFACE.default} relative group`}>
            <button
              onClick={() => setShowFoodLog(!showFoodLog)}
              className="w-full flex items-center gap-4 p-4 text-left hover:bg-[var(--surface-default)] transition-colors duration-150"
            >
              <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.success.tint} border ${COLOR.success.border} flex items-center justify-center shrink-0`}>
                <Apple className={COLOR.success.text} style={{ width: "18px", height: "18px" }} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>Recorded Meals</span>
                <span className={`text-xs ${TEXT.tertiary} leading-snug`}>{todayLogs.length} entries recorded today</span>
              </div>
              <ChevronDown className={`w-4 h-4 ${TEXT.tertiary} shrink-0 transition-transform duration-200 ${showFoodLog ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
            {showFoodLog && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className={`p-4 border-t ${BORDER.default} space-y-4 bg-[var(--recessed-panel)] relative z-10`}>
                  <div className="flex justify-between items-end">
                    <span className={`inline-flex items-center ${RADIUS.full} border ${COLOR.success.border} ${COLOR.success.tint} px-3 py-1.5 font-sans font-medium uppercase text-xs tracking-[0.08em] ${COLOR.success.text} shadow-[0_0_16px_rgba(16,185,129,0.15)]`}>
                      Recorded Meals
                    </span>
                    {todayLogs.length >= 20 && (
                       <span className={`${TYPE.label} bg-[var(--surface-default)] px-3 py-1.5 ${RADIUS.full} border ${BORDER.hairline}`}>
                         Daily food entry limit reached
                       </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    {todayLogs.length === 0 ? (
                       <div className={`p-8 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col items-center justify-center text-center space-y-3`}>
                         <div className={`w-12 h-12 ${RADIUS.full} bg-[var(--surface-default)] flex items-center justify-center`}>
                           <Apple className="w-5 h-5 text-zinc-600" />
                         </div>
                         <p className={`text-xs ${TEXT.disabled} font-light max-w-[200px]`}>
                           No meals logged today.
                         </p>
                       </div>
                    ) : todayLogs.map((log) => (
                      <div key={log.id} className={`p-3 ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.default} flex items-center justify-between gap-2 hover:bg-[var(--surface-default)] transition-colors relative overflow-hidden group`}>
                        <div className="flex items-center min-w-0 flex-1">
                          <span className={`text-sm ${TEXT.primary} font-medium leading-tight break-words`}>{log.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                           <div className={`flex items-center ${RADIUS.md} border ${BORDER.default} bg-[var(--recessed-chip)] px-2 py-1`}>
                             <span className={`text-xs font-light ${TEXT.primary} whitespace-nowrap`}>{log.calories} <span className={`text-[10px] ${TEXT.disabled} uppercase`}>kcal</span></span>
                           </div>
                           <button
                             id={`delete-food-${log.id}`}
                             onClick={(e) => { e.stopPropagation(); onDeleteFoodLog(log.id); }}
                             className="text-zinc-600 hover:text-red-400 transition-colors p-2 -m-2"
                             aria-label={`Delete ${log.name}`}
                           >
                             <Trash2 className="w-3.5 h-3.5" />
                           </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* SECTION 4: Sleep Log Preview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="flex flex-col gap-4"
        >
          <div ref={sleepLogRef} className={`border ${BORDER.default} ${CARD_RADIUS} overflow-hidden ${SURFACE.default} relative group`}>
            <button
              onClick={() => setShowSleepLogSection(!showSleepLogSection)}
              className="w-full flex items-center gap-4 p-4 text-left hover:bg-[var(--surface-default)] transition-colors duration-150"
            >
              <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.success.tint} border ${COLOR.success.border} flex items-center justify-center shrink-0`}>
                <Moon className={COLOR.success.text} style={{ width: "18px", height: "18px" }} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>Daily Sleep Log</span>
                <span className={`text-xs ${TEXT.tertiary} leading-snug`}>{sleepLogs.length} entries recorded total</span>
              </div>
              <ChevronDown className={`w-4 h-4 ${TEXT.tertiary} shrink-0 transition-transform duration-200 ${showSleepLogSection ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
            {showSleepLogSection && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className={`p-4 border-t ${BORDER.default} space-y-4 bg-[var(--recessed-panel)] relative z-10`}>
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center whitespace-nowrap ${RADIUS.full} border ${COLOR.success.border} ${COLOR.success.tint} px-2.5 py-1.5 font-sans font-medium uppercase text-xs tracking-[0.08em] ${COLOR.success.text} shadow-[0_0_16px_rgba(16,185,129,0.15)]`}>
                      Recorded Sessions
                    </span>
                    {hasLoggedSleepToday ? (
                       <span className={`inline-flex items-center whitespace-nowrap ${RADIUS.full} border ${BORDER.hairline} bg-[var(--surface-default)] px-1.5 py-0.5 font-sans font-medium uppercase text-[10px] tracking-[0.06em] ${TEXT.tertiary}`}>
                         Sleep Logged
                       </span>
                    ) : (
                       <button 
                         onClick={(e) => { e.stopPropagation(); setShowSleepModal(true); }}
                         className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} flex items-center gap-1 bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-3 py-1.5 ${RADIUS.full} transition-all border ${BORDER.hairline} disabled:opacity-50`}
                       >
                         <Plus className="w-3 h-3" />
                         Add Record
                       </button>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    <div className={`flex items-end justify-between gap-1 h-32 pt-8 pb-2 mt-2 mb-4 border-b ${BORDER.hairline}`}>
                      {sleepGraphData.arr.map((day, i) => {
                         let heightPct = 0;
                         if (day.minutes > 0) {
                             if (sleepGraphData.maxMins === sleepGraphData.minMins) {
                                 heightPct = 50;
                             } else {
                                 const Math_max = Math.max;
                                 const range = sleepGraphData.maxMins - sleepGraphData.minMins;
                                 const ratio = (day.minutes - sleepGraphData.minMins) / range;
                                 heightPct = 10 + Math_max(0, ratio * 90);
                             }
                         }
                         return (
                           <div key={i} className="flex flex-col items-center gap-2 flex-1 group relative">
                             <div className="w-full relative flex items-end justify-center h-24">
                               {day.minutes > 0 ? (
                                  <div
                                    className="w-full max-w-[12px] bg-gradient-to-t from-emerald-500 to-emerald-300 rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 shadow-[0_0_15px_rgba(16,185,129,0.7)] relative flex justify-center"
                                    style={{ height: `${heightPct}%` }}
                                  >
                                    <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter`}>
                                      {formatSleepTime(day.minutes).replace(' 00m', '')}
                                    </span>
                                  </div>
                               ) : (
                                  <div className={`w-[12px] h-[2px] bg-[var(--surface-default)] ${RADIUS.full}`} />
                               )}
                             </div>
                             <span className={`text-[9px] font-sans uppercase ${day.minutes > 0 ? `${TEXT.primary} font-medium` : TEXT.disabled}`}>{day.dayOfWeek}</span>
                           </div>
                         )
                      })}
                    </div>

                    {sleepLogs.length > 0 && (
                      <div className="flex justify-center pb-2">
                        <button 
                          onClick={() => setShowSleepList(!showSleepList)}
                          className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.disabled} hover:text-[var(--text-secondary)] transition-colors py-1 px-3 ${RADIUS.full} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] border ${BORDER.hairline}`}
                        >
                          <span>{showSleepList ? "Hide Sleep History" : "Show Sleep History"}</span>
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showSleepList ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    )}

                    <AnimatePresence>
                      {showSleepList && sleepLogs.length > 0 && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: "easeInOut" }}
                          className="overflow-hidden flex flex-col gap-2"
                        >
                          {sleepLogs.slice().reverse().map((log) => (
                            <div key={log.id} className={`p-4 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col gap-2 relative overflow-hidden group`}>
                              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/[0.015] to-transparent pointer-events-none" />
                              <div className="flex justify-between items-center relative z-10">
                                <div className="flex items-center gap-2">
                                  <Moon className={`w-4 h-4 ${COLOR.intelligence.text}`} />
                                  <span className={`text-sm ${TEXT.secondary} font-light`}>{new Date(log.timestamp).toLocaleDateString()}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>{formatSleepTime(log.totalMinutes)}</span>
                                  <button onClick={() => onDeleteSleepLog(log.id)} className="text-zinc-600 hover:text-red-400 transition-colors p-2 -m-2">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              <div className="flex justify-between items-center relative z-10">
                                <span className={TYPE.label}>Quality: {log.quality}</span>
                              </div>
                            </div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {sleepLogs.length === 0 && (
                      <div className={`p-8 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col items-center justify-center text-center space-y-3`}>
                        <div className={`w-12 h-12 ${RADIUS.full} bg-[var(--surface-default)] flex items-center justify-center`}>
                          <Moon className="w-5 h-5 text-zinc-600" />
                        </div>
                        <p className={`text-xs ${TEXT.disabled} font-light max-w-[200px]`}>
                          No sleep records logged.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* NEW SECTION: Weekly Bodyweight Trend */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}
          className="flex flex-col gap-4"
        >
          <div ref={weightLogRef} className={`border ${BORDER.default} ${CARD_RADIUS} overflow-hidden ${SURFACE.default} relative group`}>
            <button
              onClick={() => setShowWeightSection(!showWeightSection)}
              className="w-full flex items-center gap-4 p-4 text-left hover:bg-[var(--surface-default)] transition-colors duration-150"
            >
              <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.success.tint} border ${COLOR.success.border} flex items-center justify-center shrink-0`}>
                <Scale className={COLOR.success.text} style={{ width: "18px", height: "18px" }} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>Weekly Weight Trend</span>
                <span className={`text-xs ${TEXT.tertiary} leading-snug`}>{weightGraphData.entriesThisCycle} entries recorded this cycle</span>
              </div>
              <ChevronDown className={`w-4 h-4 ${TEXT.tertiary} shrink-0 transition-transform duration-200 ${showWeightSection ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
            {showWeightSection && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden relative z-10"
              >
                <div className={`p-4 bg-[var(--recessed-panel)] backdrop-blur-sm border-t ${BORDER.default}`}>

                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center whitespace-nowrap ${RADIUS.full} border ${COLOR.success.border} ${COLOR.success.tint} px-2.5 py-1.5 font-sans font-medium uppercase text-xs tracking-[0.08em] ${COLOR.success.text} shadow-[0_0_16px_rgba(16,185,129,0.15)]`}>
                      Recorded Sessions
                    </span>
                    {hasLoggedWeightThisWeek ? (
                       <span className={`inline-flex items-center whitespace-nowrap ${RADIUS.full} border ${BORDER.hairline} bg-[var(--surface-default)] px-1.5 py-0.5 font-sans font-medium uppercase text-[10px] tracking-[0.06em] ${TEXT.tertiary}`}>
                         Weight Logged
                       </span>
                    ) : (
                       <button 
                         onClick={(e) => { e.stopPropagation(); setShowWeightModal(true); }}
                         className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} flex items-center gap-1 bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-3 py-1.5 ${RADIUS.full} transition-all border ${BORDER.hairline} disabled:opacity-50`}
                       >
                         <Plus className="w-3 h-3" />
                         Add Record
                       </button>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    <div className={`flex items-end justify-between gap-1 h-32 pt-8 pb-2 mt-2 mb-4 border-b ${BORDER.hairline}`}>
                      {weightGraphData.arr.map((day, i) => {
                         let heightPct = 0;
                         if (day.weight > 0) {
                             if (weightGraphData.maxW === weightGraphData.minW) {
                                 heightPct = 50;
                             } else {
                                 const Math_max = Math.max;
                                 const range = weightGraphData.maxW - weightGraphData.minW;
                                 const ratio = (day.weight - weightGraphData.minW) / range;
                                 heightPct = 10 + Math_max(0, ratio * 90);
                             }
                         }
                         
                         return (
                           <div key={i} className="flex flex-col items-center gap-2 flex-1 group relative">
                             <div className="w-full relative flex items-end justify-center h-24">
                               {day.weight > 0 ? (
                                  <div 
                                    className="w-full max-w-[12px] bg-gradient-to-t from-emerald-500 to-emerald-300 rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 shadow-[0_0_15px_rgba(16,185,129,0.7)] relative flex justify-center" 
                                    style={{ height: `${heightPct}%` }}
                                  >
                                    <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter`}>
                                      {formatWeight(day.weight)}
                                    </span>
                                  </div>
                               ) : (
                                  <div className={`w-[12px] h-[2px] bg-[var(--surface-default)] ${RADIUS.full}`} />
                               )}
                             </div>
                             <span className={`text-[9px] font-sans uppercase ${day.weight > 0 ? `${TEXT.primary} font-medium` : TEXT.disabled}`}>{day.dayOfWeek}</span>
                           </div>
                         )
                      })}
                    </div>

                    {weightLogs.length === 0 ? (
                       <div className={`p-8 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col items-center justify-center text-center space-y-3`}>
                         <div className={`w-12 h-12 ${RADIUS.full} bg-[var(--surface-default)] flex items-center justify-center`}>
                           <Scale className="w-5 h-5 text-zinc-600" />
                         </div>
                         <p className={`text-xs ${TEXT.disabled} font-light max-w-[200px]`}>
                           No weight records logged.
                         </p>
                       </div>
                    ) : weightLogs.slice().reverse().map((log) => (
                      <div key={log.id} className={`p-4 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col gap-2 relative overflow-hidden group`}>
                        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/[0.015] to-transparent pointer-events-none" />
                        <div className="flex justify-between items-center relative z-10">
                          <div className="flex items-center gap-2">
                            <Scale className={`w-4 h-4 ${COLOR.success.text}`} />
                            <span className={`text-sm ${TEXT.secondary} font-light`}>{new Date(log.timestamp).toLocaleDateString()}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>{formatWeight(log.weight)}</span>
                            <button onClick={() => onDeleteWeightLog(log.id)} className="text-zinc-600 hover:text-red-400 transition-colors p-2 -m-2">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>
        </div>

        </div>

      </div>
  ), [
    answers,
    foodLogs,
    sleepLogs,
    weightLogs,
    onScroll,
    currentTime,
    showFoodLog,
    showSleepLogSection,
    showWeightSection,
    showSleepList,
    hasLoggedWeightThisWeek,
    hasLoggedSleepToday,
    adherence,
    onDeleteWeightLog,
    onDeleteSleepLog,
    onDeleteFoodLog,
  ]);

  return (
    <div onScroll={onScroll} className={`flex flex-col h-full ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative overflow-y-auto w-full ${LAYOUT.screenGutter}`} style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
      {dashboardBody}

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
              onClick={closeModal}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative w-full max-w-sm bg-[var(--bg-surface)] border ${BORDER.default} rounded-2xl shadow-[var(--shadow-raised)] flex flex-col overflow-hidden max-h-[90vh] transition-all duration-200 ${
                niSearchActive && !niSelected ? 'min-h-[450px]' : ''
              }`}
            >
              {/* Modal Header */}
              <div className={`flex justify-between items-center px-6 pt-6 pb-4 border-b ${BORDER.hairline} shrink-0`}>
                <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 shadow-[0_0_15px_var(--chip-glow-warning)]`}>
                  <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
                  <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>
                    {showManualMode ? "Manual Entry" : "Nutritional Intelligence"}
                  </span>
                </div>
                <button onClick={closeModal} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="overflow-y-auto flex flex-col gap-0 flex-1 pb-6">

                {/* â”€â”€ NUTRITIONAL INTELLIGENCE SECTION â€” hidden in manual mode â”€â”€ */}
                {!showManualMode && (
                <div className="px-6 pt-5 pb-4 flex flex-col gap-4">
                  {/* Search */}
                  <NISearchBox
                    onSelect={setNiSelected}
                    niSelected={niSelected}
                    onSearchActiveChange={setNiSearchActive}
                    niSearchRef={niSearchRef}
                  />

                  {/* Recently Logged â€” shown when recents exist and no food is selected/searching */}
                  {recentFoods.length > 0 && !niSelected && !niSearchActive && (
                    <div className="flex flex-col gap-2">
                      <span className={TYPE.label}>Recently Logged</span>
                      <div className="flex flex-col gap-1.5">
                        {recentFoods.slice(0, 5).map((entry, i) => (
                          <button
                            key={i}
                            onClick={() => handleSelectRecentFood(entry)}
                            className={`flex items-center justify-between w-full px-3.5 py-2.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.default} hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-all text-left`}
                          >
                            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                              <span className={`text-xs ${TEXT.primary} font-light truncate`}>{entry.food.name}</span>
                              <span className={TYPE.body.secondary}>{entry.food.cal} kcal Â· {entry.food.pro}g P per 100g</span>
                            </div>
                            <span className={`text-[11px] ${TEXT.disabled} ${FONT.body} ml-3 shrink-0 bg-[var(--surface-default)] px-2 py-1 ${RADIUS.sm} border ${BORDER.hairline}`}>
                              {entry.lastQty}{entry.lastUnit}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quantity + Unit â€” only shown when a food is selected */}
                  <AnimatePresence>
                    {niSelected && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.22, ease: "easeOut" }}
                        style={{ willChange: "transform, opacity" }}
                        className="flex flex-col gap-3"
                      >
                        {/* Qty + Unit row */}
                        <div className="flex gap-3 items-end">
                          <div className="flex flex-col gap-1 flex-1">
                            <label className={TYPE.label}>Quantity</label>
                            <input
                              type="number"
                              step="any"
                              value={niQty}
                              placeholder={
                                niUnit === "g"
                                  ? "Enter grams"
                                  : niUnit === "piece"
                                  ? "Enter pieces"
                                  : "Enter servings"
                              }
                              onChange={(e) => setNiQty(e.target.value)}
                              onFocus={(e) => e.target.select()}
                              onBlur={(e) => {
                                const val = parseFloat(e.target.value);
                                if (isNaN(val) || val < 0) {
                                  setNiQty(niUnit === "g" ? 100 : 1);
                                } else {
                                  setNiQty(val);
                                }
                              }}
                              className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-2.5 ${TEXT.primary} text-sm outline-none focus:border-[var(--color-warning-border)] transition-all ${FONT.body}`}
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <label className={TYPE.label}>Unit</label>
                            <div className="flex gap-1">
                              {(["g", "serving", "piece"] as const)
                                .filter((u) => {
                                  if (u === "g") return true;
                                  if (u === "serving") return !!(niSelected?.gramsPerServing && niSelected.gramsPerServing > 0);
                                  if (u === "piece") return !!(niSelected?.gramsPerPiece && niSelected.gramsPerPiece > 0);
                                  return false;
                                })
                                .map((u) => (
                                  <button
                                    key={u}
                                    onClick={() => setNiUnit(u)}
                                    className={`px-2.5 py-2 ${RADIUS.sm} text-[11px] ${FONT.body} uppercase tracking-wide border transition-all ${
                                      niUnit === u
                                        ? `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text}`
                                        : `bg-[var(--surface-default)] ${BORDER.default} ${TEXT.disabled} hover:${BORDER.strong} hover:${TEXT.secondary}`
                                    }`}
                                  >
                                    {u}
                                  </button>
                                ))}
                            </div>
                          </div>
                        </div>

                        {/* Macro preview card */}
                        {niPreview && (
                          <div className={`${CARD_RADIUS} border ${COLOR.warning.border} ${COLOR.warning.tint} p-4 flex flex-col gap-3`}>
                            <div className="flex items-center justify-between">
                              <span className={`${FONT.body} text-[11px] uppercase tracking-[0.15em] ${COLOR.warning.textMuted}`}>Calculated Nutrition</span>
                              <span className={`text-[11px] ${TEXT.disabled} ${FONT.body}`}>{niQty}{niUnit} Â· ~{niPreview.grams}g</span>
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                              {[
                                { label: "Calories", value: `${Math.round(niPreview.calories)}`, unit: "kcal", color: TEXT.primary },
                                { label: "Protein", value: `${formatScore(niPreview.protein)}`, unit: "g", color: COLOR.success.text },
                                { label: "Carbs", value: `${formatScore(niPreview.carbs)}`, unit: "g", color: COLOR.intelligence.text },
                                { label: "Fat", value: `${formatScore(niPreview.fat)}`, unit: "g", color: COLOR.warning.text },
                              ].map((m) => (
                                <div key={m.label} className={`flex flex-col items-center gap-0.5 bg-[var(--recessed-chip)] ${RADIUS.md} py-2.5 px-1`}>
                                  <span className={`text-base font-light leading-none ${m.color}`}>{m.value}</span>
                                  <span className={`text-[11px] ${TEXT.disabled} ${FONT.body} uppercase`}>{m.unit}</span>
                                  <span className={`text-[11px] ${TEXT.disabled} ${FONT.body} uppercase tracking-wider mt-0.5`}>{m.label}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Add Food button */}
                        <button
                          onClick={handleNiAdd}
                          disabled={!niPreview}
                          className={`w-full py-3 ${RADIUS.md} bg-gradient-to-r from-amber-600/90 to-amber-500/90 hover:from-amber-500/90 hover:to-amber-400/90 text-white text-xs ${FONT.body} uppercase tracking-widest font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed border ${COLOR.warning.border} shadow-[0_0_20px_rgba(245,158,11,0.15)]`}
                        >
                          Add Food
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                )} {/* end !showManualMode */}

                <AnimatePresence>
                  {showManualMode ? (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                      style={{ willChange: "transform, opacity" }}
                      className="overflow-visible"
                    >
                      {/* â”€â”€ MANUAL ENTRY SECTION (preserved) â”€â”€ */}
                      <div className="px-6 pt-5 pb-6 flex flex-col gap-4">
                  <label className={`text-xs ${TEXT.tertiary} ${FONT.body} uppercase tracking-widest`}>Food Name</label>
                  <input
                    type="text"
                    value={mealName}
                    placeholder="Enter food name"
                    onChange={(e) => setMealName(e.target.value)}
                    className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body}`}
                  />

                  <div className="grid grid-cols-2 gap-4">
                     <div>
                       <label className={`text-xs ${COLOR.warning.text} ${FONT.body} uppercase tracking-widest`}>Calories</label>
                       <NumericInput 
                         min="0"
                         value={calories}
                         placeholder="Calories"
                         onChange={(val) => setCalories(val)}
                         className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body} mt-2`}
                       />
                     </div>
                     <div>
                       <label className={`text-xs ${COLOR.warning.text} ${FONT.body} uppercase tracking-widest`}>Protein (g)</label>
                       <NumericInput 
                         min="0"
                          allowDecimals={true}
                         value={protein}
                         placeholder="Protein (g)"
                         onChange={(val) => setProtein(val)}
                         className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body} mt-2`}
                       />
                     </div>
                     <div>
                       <label className={`text-xs ${COLOR.warning.text} ${FONT.body} uppercase tracking-widest`}>Carbs (g)</label>
                       <NumericInput 
                         min="0"
                          allowDecimals={true}
                         value={carbs}
                         placeholder="Carbs (g)"
                         onChange={(val) => setCarbs(val)}
                         className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body} mt-2`}
                       />
                     </div>
                     <div>
                       <label className={`text-xs ${COLOR.warning.text} ${FONT.body} uppercase tracking-widest`}>Fats (g)</label>
                       <NumericInput 
                         min="0"
                          allowDecimals={true}
                         value={fats}
                         placeholder="Fat (g)"
                         onChange={(val) => setFats(val)}
                         className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body} mt-2`}
                       />
                     </div>
                  </div>

                  <button
                    onClick={handleSave}
                    className={`w-full py-3.5 ${RADIUS.md} bg-gradient-to-r from-amber-600/90 to-amber-700/90 hover:from-amber-500/90 hover:to-amber-600/90 ${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest font-semibold transition-all border ${COLOR.warning.border} shadow-[0_0_20px_rgba(245,158,11,0.15)]`}
                  >
                    Save Changes
                  </button>
                </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

              </div>{/* end scrollable body */}

              <AnimatePresence>
                {niSuccessVisible && (
                  <SuccessOverlay label="Food logged">
                    <div className="flex flex-col gap-2 w-full max-w-[220px]">
                      <button
                        onClick={() => { setNiSuccessVisible(false); resetNiState(); }}
                        className={`w-full py-3 ${RADIUS.md} bg-[var(--surface-hover)] hover:bg-[var(--border-strong)] ${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest font-semibold transition-all border ${BORDER.default}`}
                      >
                        Add Another
                      </button>
                      <button
                        onClick={() => { setNiSuccessVisible(false); closeModal(); }}
                        className={`w-full py-3 ${RADIUS.md} bg-emerald-600/80 hover:bg-emerald-500/80 text-white text-xs ${FONT.body} uppercase tracking-widest font-semibold transition-all border border-emerald-500/50`}
                      >
                        Done
                      </button>
                    </div>
                  </SuccessOverlay>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSleepModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
              onClick={() => setShowSleepModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className="relative w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 group"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-accent)] to-[var(--card-sheen-accent)] pointer-events-none rounded-2xl" />
              <div className={`flex justify-between items-center relative z-10 pb-4 border-b ${BORDER.hairline}`}>
                <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
                  Log Sleep
                </span>
                <button onClick={() => setShowSleepModal(false)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className={`text-xs ${COLOR.intelligence.text}/80 ${FONT.body} uppercase tracking-widest`}>Duration</label>
                <div className="flex gap-4">
                  <div className="flex-1 space-y-1">
                    <span className={TYPE.label}>Hours</span>
                    <NumericInput 
                      min="0" max="24"
                      value={sleepHours}
                      onChange={(val) => setSleepHours(val)}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-light outline-none focus:border-[var(--color-intelligence-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className={TYPE.label}>Minutes</span>
                    <NumericInput 
                      min="0" max="59"
                      value={sleepMinutes}
                      onChange={(val) => setSleepMinutes(val)}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-light outline-none focus:border-[var(--color-intelligence-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                </div>

                <label className={`${TYPE.label} mt-2`}>Quality</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Poor', 'Fair', 'Good', 'Optimal'].map(q => (
                    <button 
                      key={q}
                      onClick={() => setSleepQuality(q as any)}
                      className={`py-2 text-xs ${FONT.body} ${RADIUS.md} border transition-all ${sleepQuality === q ? `${COLOR.intelligence.tint} ${COLOR.intelligence.text} ${COLOR.intelligence.border}` : `bg-transparent ${TEXT.tertiary} ${BORDER.default} hover:${BORDER.strong}`}`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                onClick={handleSaveSleep}
                className={`w-full py-3.5 bg-indigo-600/80 hover:bg-indigo-500/80 text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold mt-2 relative z-10 border border-indigo-500/50`}
              >
                Save Record
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Weight Modal */}
      <AnimatePresence>
        {showWeightModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
              onClick={() => setShowWeightModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className="relative w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 group"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-success)] to-[var(--card-sheen-success)] pointer-events-none rounded-2xl" />
              <div className={`flex justify-between items-center relative z-10 pb-4 border-b ${BORDER.hairline}`}>
                <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
                  Log Bodyweight
                </span>
                <button onClick={() => setShowWeightModal(false)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className={`text-xs ${COLOR.success.text}/80 ${FONT.body} uppercase tracking-widest`}>Weight (kg)</label>
                <div className="flex gap-4">
                  <NumericInput 
                    min="20" max="500"
                    allowDecimals={true}
                    value={weightValue}
                    onChange={(val) => setWeightValue(val)}
                    className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-light outline-none focus:border-[var(--color-success-border)] transition-all ${FONT.body}`}
                  />
                </div>
              </div>

              <button 
                onClick={handleSaveWeight}
                className={`w-full py-3.5 bg-emerald-600/80 hover:bg-emerald-500/80 text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold mt-2 relative z-10 border border-emerald-500/50`}
              >
                Save Record
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Barcode Scanner Viewport Modal */}
      <AnimatePresence>
        {isScanning && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm" />
            <div className="relative w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-[var(--shadow-raised)] flex flex-col gap-4 items-center z-10">
              <div className={`flex justify-between items-center w-full pb-4 border-b ${BORDER.hairline}`}>
                <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 self-start shadow-[0_0_15px_var(--chip-glow-warning)]`}>
                  <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
                  <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>Scan Barcode</span>
                </div>
                <button
                  onClick={closeBarcodeScanner}
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Camera feed */}
              <div className={`w-full max-w-[280px] aspect-square ${CARD_RADIUS} border ${BORDER.default} overflow-hidden relative bg-[var(--recessed-panel-strong)] flex flex-col items-center justify-center`}>
                {cameraError ? (
                  <div className={`p-4 text-center text-xs ${TEXT.disabled}`}>
                    {cameraError}
                  </div>
                ) : (
                  <div id="vaelor-barcode-reader" className="w-full h-full" />
                )}
                <div className="absolute left-0 right-0 h-[2px] bg-red-500/85 shadow-[0_0_10px_rgba(239,68,68,0.85)] animate-pulse top-1/2 pointer-events-none" />
              </div>

              <div className={`text-[11px] ${TEXT.disabled} ${FONT.body} tracking-wide text-center`}>
                Align barcode inside the frame to scan
              </div>

              <button
                onClick={closeBarcodeScanner}
                className={`w-full py-3 bg-[var(--btn-neutral-bg)] hover:bg-[var(--btn-neutral-hover)] ${TEXT.tertiary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.hairline}`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Looking up modal */}
      <AnimatePresence>
        {isLookingUp && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm" />
            <div className="relative w-full max-w-xs bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-[var(--shadow-raised)] flex flex-col items-center justify-center gap-5 z-10">
              <div className={`w-10 h-10 border-2 border-zinc-700 border-t-indigo-500 ${RADIUS.full} animate-spin`} />
              <span className={`${TEXT.primary} ${FONT.body} text-xs tracking-wider uppercase font-semibold`}>
                Looking up product...
              </span>
              <button
                onClick={() => {
                  if (lookupAbortControllerRef.current) {
                    lookupAbortControllerRef.current.abort();
                  }
                }}
                className={`${TEXT.disabled} hover:${TEXT.secondary} text-xs ${FONT.body} tracking-widest uppercase transition-colors`}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Lookup timed out / cancelled modal */}
      <AnimatePresence>
        {lookupTimedOut && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
              onClick={() => setLookupTimedOut(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="relative w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-[var(--shadow-raised)] flex flex-col gap-5 items-center text-center z-10"
            >
              <div className={`w-full flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
                  Lookup Timeout
                </span>
                <button onClick={() => setLookupTimedOut(false)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2`}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className={`w-12 h-12 ${RADIUS.full} ${COLOR.warning.tint} flex items-center justify-center border ${COLOR.warning.border}`}>
                <svg className={`w-6 h-6 ${COLOR.warning.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className={`${TEXT.primary} text-sm font-semibold tracking-wide`}>Lookup timed out</h3>
                <p className={`${TEXT.disabled} text-xs font-light leading-relaxed max-w-[200px]`}>
                  The product database took too long to respond. Try scanning again or enter details manually.
                </p>
              </div>
              <div className="flex flex-col gap-2 w-full mt-1">
                <button
                  onClick={() => { setLookupTimedOut(false); setShowModal(true); }}
                  className={`w-full py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
                >
                  Manual Entry
                </button>
                <button
                  onClick={() => setLookupTimedOut(false)}
                  className={`w-full py-3.5 bg-transparent hover:bg-[var(--surface-default)] ${TEXT.tertiary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.hairline}`}
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product Found modal */}
      <AnimatePresence>
        {scannedProduct && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
              onClick={() => setScannedProduct(null)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              className="relative w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 z-10"
            >
              <div className={`flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
                  Product Scanned
                </span>
                <button
                  onClick={() => setScannedProduct(null)}
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2 shrink-0`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <h3 className={`${TEXT.primary} text-base font-medium tracking-wide leading-tight`}>
                  {scannedProduct.name}
                </h3>
                {scannedProduct.hasServingSize ? (
                  <span className={`text-[11px] ${TEXT.tertiary} font-light mt-0.5`}>
                    Serving Size: {scannedProduct.servingSizeDisplay} ({scannedProduct.servingSizeGrams}g)
                  </span>
                ) : (
                  <span className={`text-[11px] ${COLOR.warning.text}/80 font-light mt-0.5`}>
                    No serving size on package â€” values shown per 100g
                  </span>
                )}
              </div>

              {/* Nutrition grid or missing message */}
              {scannedProduct.nutritionUnavailable ? (
                <div className={`flex items-center justify-center p-6 ${COLOR.danger.tint} border ${COLOR.danger.border} ${CARD_RADIUS}`}>
                  <span className={`text-sm font-light ${COLOR.danger.text}`}>Nutrition data unavailable.</span>
                </div>
              ) : (
                <div className={`grid grid-cols-4 gap-2 ${SURFACE.subtle} border ${BORDER.hairline} ${CARD_RADIUS} p-4`}>
                  {[
                    {
                      label: "Calories",
                      value: scannedPreview && scannedPreview.calories !== null ? Math.round(scannedPreview.calories) : "â€”",
                      unit: "kcal",
                      color: TEXT.primary
                    },
                    {
                      label: "Protein",
                      value: scannedPreview && scannedPreview.protein !== null ? formatScore(scannedPreview.protein) : "â€”",
                      unit: "g",
                      color: COLOR.success.text
                    },
                    {
                      label: "Carbs",
                      value: scannedPreview && scannedPreview.carbs !== null ? formatScore(scannedPreview.carbs) : "â€”",
                      unit: "g",
                      color: COLOR.intelligence.text
                    },
                    {
                      label: "Fat",
                      value: scannedPreview && scannedPreview.fat !== null ? formatScore(scannedPreview.fat) : "â€”",
                      unit: "g",
                      color: COLOR.warning.text
                    },
                  ].map((m) => (
                    <div key={m.label} className={`flex flex-col items-center gap-0.5 bg-[var(--recessed-chip)] ${RADIUS.md} py-2 px-1`}>
                      <span className={`text-sm font-light leading-none ${m.color}`}>{m.value}</span>
                      <span className={`text-[11px] ${TEXT.disabled} ${FONT.body} uppercase mt-1`}>{m.unit}</span>
                      <span className={`text-[11px] ${TEXT.disabled} ${FONT.body} uppercase tracking-wider mt-0.5`}>{m.label}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Quantity and Unit controls */}
              <div className="flex gap-3 items-end">
                <div className="flex flex-col gap-1 flex-1">
                  <label className={TYPE.label}>Quantity</label>
                  <input
                    type="number"
                    step="any"
                    value={scannedQty}
                    placeholder={
                      scannedUnit === "g"
                        ? "Enter grams"
                        : scannedUnit === "ml"
                        ? "Enter ml"
                        : scannedUnit === "piece"
                        ? "Enter pieces"
                        : "Enter servings"
                    }
                    onChange={(e) => setScannedQty(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onBlur={(e) => {
                      const val = parseFloat(e.target.value);
                      if (isNaN(val) || val < 0) {
                        setScannedQty(scannedUnit === "g" || scannedUnit === "ml" ? 100 : 1);
                      } else {
                        setScannedQty(val);
                      }
                    }}
                    className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-2.5 ${TEXT.primary} text-sm outline-none focus:border-[var(--color-warning-border)] transition-all ${FONT.body}`}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className={TYPE.label}>Unit</label>
                  <div className="flex gap-1">
                    {(["g", "ml", "serving", "piece"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setScannedUnit(u)}
                        className={`px-2.5 py-2 ${RADIUS.sm} text-[11px] ${FONT.body} uppercase tracking-wide border transition-all ${
                          scannedUnit === u
                            ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                            : `bg-[var(--surface-default)] ${BORDER.default} ${TEXT.disabled} hover:${BORDER.strong} hover:text-[var(--text-secondary)]`
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 mt-2">
                <button
                  disabled={!!scannedProduct.nutritionUnavailable}
                  onClick={() => {
                    if (scannedProduct.nutritionUnavailable) return;
                    const parsedQty = typeof scannedQty === "string" ? parseFloat(scannedQty) : scannedQty;
                    const qty = isNaN(parsedQty) || parsedQty <= 0 ? 0 : parsedQty;
                    const label = `${scannedProduct.name} (${qty}${scannedUnit})`;

                    onAddFoodLog({
                      id: Date.now().toString(),
                      name: label,
                      calories: scannedPreview?.calories ?? 0,
                      protein: scannedPreview?.protein ?? 0,
                      carbs: scannedPreview?.carbs ?? 0,
                      fats: scannedPreview?.fat ?? 0,
                      timestamp: Date.now()
                    });

                    // Save to recent foods â€” synthesise an NIFood-shaped entry from
                    // the per-100g OFFProduct values so it can be recalled from the
                    // NI search modal. "ml" maps to "g" since the scale is identical.
                    const recentUnit = (scannedUnit === "ml" ? "g" : scannedUnit) as "g" | "kg" | "serving" | "piece";
                    const syntheticNIFood: NIFood = {
                      name: scannedProduct.name,
                      cal: Math.round(scannedProduct.calories),
                      pro: scannedProduct.protein,
                      carb: scannedProduct.carbs,
                      fat: scannedProduct.fat,
                      category: "Barcode",
                      gramsPerServing: scannedProduct.servingSizeGrams > 0
                        ? scannedProduct.servingSizeGrams
                        : undefined,
                    };
                    saveRecentFood(syntheticNIFood, qty, recentUnit);
                    setRecentFoods(loadRecentFoods());

                    setScannedProduct(null);
                  }}
                  className={`w-full py-3.5 text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold ${
                    scannedProduct.nutritionUnavailable
                      ? `${COLOR.neutral.solid} ${TEXT.disabled} cursor-not-allowed border ${BORDER.hairline}`
                      : `${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white`
                  }`}
                >
                  Log Item
                </button>
                <button
                  onClick={() => setScannedProduct(null)}
                  className={`w-full py-3.5 bg-transparent hover:bg-[var(--surface-default)] ${TEXT.tertiary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.hairline}`}
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product Not Found modal */}
      <AnimatePresence>
        {productNotFound && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
              onClick={() => setProductNotFound(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              className="relative w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 items-center text-center z-10"
            >
              <div className={`w-full flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
                  Product Not Found
                </span>
                <button onClick={() => setProductNotFound(false)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2`}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className={`w-12 h-12 ${RADIUS.full} ${COLOR.danger.tint} flex items-center justify-center border ${COLOR.danger.border} shadow-[0_0_20px_rgba(239,68,68,0.2)]`}>
                <X className={`w-6 h-6 ${COLOR.danger.text}`} />
              </div>

              <div className="flex flex-col gap-1">
                <h3 className={`${TEXT.primary} text-base font-bold tracking-widest uppercase`}>
                  Product not found
                </h3>
                <p className={`${TEXT.disabled} text-xs font-light max-w-[200px] leading-relaxed`}>
                  We couldn't retrieve this item from the barcode database.
                </p>
              </div>

              <div className="flex flex-col gap-2 w-full mt-2">
                <button
                  onClick={() => {
                    setProductNotFound(false);
                    setShowModal(true);
                  }}
                  className={`w-full py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
                >
                  Manual Entry
                </button>
                <button
                  onClick={() => setProductNotFound(false)}
                  className={`w-full py-3.5 bg-transparent hover:bg-[var(--surface-default)] ${TEXT.tertiary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.hairline}`}
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* -- MEAL TEMPLATES MANAGER -- fixed inset-0 z-[110], management screen for saved templates -- */}
      <AnimatePresence>
        {showTemplatesManager && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
              onClick={closeTemplatesManager}
            />
            <motion.div
              initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative w-full max-w-sm bg-[var(--bg-surface)] border ${BORDER.default} rounded-2xl shadow-[var(--shadow-raised)] flex flex-col overflow-hidden max-h-[90vh]`}
            >
              {/* Header */}
              <div className={`flex justify-between items-center px-6 pt-6 pb-4 border-b ${BORDER.hairline} shrink-0`}>
                <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 self-start shadow-[0_0_15px_var(--chip-glow-warning)]`}>
                  <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
                  <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>Meal Templates</span>
                </div>
                <button onClick={closeTemplatesManager} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable body */}
              <div
                className="overflow-y-auto flex-1 px-6 py-5 flex flex-col gap-4"
                style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
              >
                {/* Create New Template CTA */}
                <button
                  onClick={() => setShowTemplateBuilder(true)}
                  className={`flex items-center justify-center gap-2 w-full py-3.5 ${RADIUS.md} bg-gradient-to-r from-amber-600/90 to-amber-700/90 hover:from-amber-500/90 hover:to-amber-600/90 ${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest font-semibold transition-all border ${COLOR.warning.border} shadow-[0_0_20px_rgba(245,158,11,0.15)]`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create New Template
                </button>

                {/* Saved Templates */}
                <div className="flex flex-col gap-1.5">
                  <label className={`text-xs uppercase font-sans tracking-[0.15em] ${TEXT.disabled}`}>
                    Saved Templates · {templates.length}/{MEAL_TEMPLATES_MAX}
                  </label>

                  {templates.length === 0 ? (
                    <div className={`flex items-center justify-center py-10 text-center text-sm ${FONT.body} ${TEXT.disabled}`}>
                      No saved templates yet
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {templates.map((t) => {
                        const totalCal = t.items.reduce((sum, item) => sum + calcNI(item.food, item.qty, item.unit).calories, 0);
                        const isMenuOpen = chipMenuTemplate?.id === t.id;
                        return (
                          <div key={t.id} className={`flex flex-col ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.default} overflow-hidden`}>
                            <div className="flex items-center gap-3 px-3.5 py-3">
                              <button
                                onClick={() => { setActiveTemplate(t); setTemplatePreviewVisible(true); }}
                                className="flex flex-col gap-0.5 flex-1 min-w-0 text-left"
                              >
                                <span className={`text-sm font-medium ${TEXT.primary} truncate`}>{t.name}</span>
                                <span className={`text-[11px] ${TEXT.tertiary} ${FONT.body}`}>
                                  {t.items.length} {t.items.length === 1 ? "item" : "items"} · {Math.round(totalCal)} kcal · Updated {new Date(t.updatedAt).toLocaleDateString()}
                                </span>
                              </button>
                              <button
                                onClick={() => setChipMenuTemplate(isMenuOpen ? null : t)}
                                className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors p-1.5 -m-1.5 shrink-0`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {isMenuOpen && (
                              <div className={`flex items-center justify-between gap-3 px-3.5 py-2.5 border-t ${BORDER.hairline} ${COLOR.danger.tint}`}>
                                <span className={`text-xs ${FONT.body} ${COLOR.danger.text}`}>Delete "{t.name}"?</span>
                                <div className="flex items-center gap-3 shrink-0">
                                  <button
                                    onClick={() => setChipMenuTemplate(null)}
                                    className={`text-xs ${FONT.body} uppercase tracking-wide ${TEXT.disabled} hover:${TEXT.primary} transition-colors`}
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={() => {
                                      onDeleteTemplate(t.id);  // App.tsx handles tombstone + Firestore sync
                                      setChipMenuTemplate(null);
                                    }}
                                    className={`text-xs ${FONT.body} uppercase tracking-wide font-semibold ${COLOR.danger.text} hover:text-red-300 transition-colors`}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* -- MEAL TEMPLATE PREVIEW -- fixed inset-0 z-[115], opened from the Templates Manager -- */}
      <AnimatePresence>
        {templatePreviewVisible && activeTemplate && (
          <div className="fixed inset-0 z-[115] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
              onClick={() => { setTemplatePreviewVisible(false); setActiveTemplate(null); }}
            />
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative w-full max-w-sm bg-[var(--bg-surface)] border ${BORDER.default} rounded-2xl shadow-[var(--shadow-raised)] flex flex-col overflow-hidden max-h-[90vh]`}
            >
              {/* Preview header */}
              <div className={`flex justify-between items-center px-6 pt-6 pb-4 border-b ${BORDER.hairline} shrink-0`}>
                <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 self-start shadow-[0_0_15px_var(--chip-glow-warning)]`}>
                  <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
                  <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>Meal Template</span>
                </div>
                <button
                  onClick={() => { setTemplatePreviewVisible(false); setActiveTemplate(null); }}
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2 shrink-0`}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Items list */}
              <div className="overflow-y-auto flex-1 px-6 py-4 flex flex-col gap-2">
                {activeTemplate.items.map((item, i) => {
                  const ni = calcNI(item.food, item.qty, item.unit);
                  return (
                    <div key={i} className={`flex items-center justify-between px-3.5 py-2.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.default}`}>
                      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                        <span className={`text-xs ${TEXT.primary} font-light truncate`}>{item.food.name}</span>
                        <span className={`text-[11px] ${TEXT.disabled} ${FONT.body}`}>{item.qty}{item.unit}</span>
                      </div>
                      <div className="flex items-center gap-3 ml-3 shrink-0">
                        <span className={`text-[11px] ${TEXT.tertiary} ${FONT.body}`}>{ni.calories} kcal</span>
                        <span className={`text-[11px] ${COLOR.success.text} ${FONT.body}`}>{ni.protein}g P</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Macro totals */}
              {(() => {
                const totals = activeTemplate.items.reduce(
                  (acc, item) => {
                    const ni = calcNI(item.food, item.qty, item.unit);
                    return {
                      cal: acc.cal + ni.calories,
                      pro: acc.pro + ni.protein,
                      carb: acc.carb + ni.carbs,
                      fat: acc.fat + ni.fat,
                    };
                  },
                  { cal: 0, pro: 0, carb: 0, fat: 0 }
                );
                return (
                  <div className={`px-6 py-3 border-t ${BORDER.hairline} shrink-0`}>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "Cal", value: Math.round(totals.cal), color: TEXT.primary },
                        { label: "Protein", value: `${Math.round(totals.pro)}g`, color: COLOR.success.text },
                        { label: "Carbs", value: `${Math.round(totals.carb)}g`, color: COLOR.intelligence.text },
                        { label: "Fat", value: `${Math.round(totals.fat)}g`, color: COLOR.warning.text },
                      ].map((m) => (
                        <div key={m.label} className={`flex flex-col items-center gap-0.5 bg-[var(--recessed-chip)] ${RADIUS.md} py-2 px-1`}>
                          <span className={`text-sm font-light leading-none ${m.color}`}>{m.value}</span>
                          <span className={`text-[11px] ${TEXT.disabled} ${FONT.body} uppercase`}>{m.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Log Meal CTA */}
              <div className="px-6 pb-6 pt-3 shrink-0">
                <button
                  onClick={() => handleLogTemplate(activeTemplate)}
                  disabled={loggingTemplate}
                  className={`w-full py-3.5 ${RADIUS.md} bg-gradient-to-r from-amber-600/90 to-amber-500/90 hover:from-amber-500/90 hover:to-amber-400/90 text-white text-xs ${FONT.body} uppercase tracking-widest font-semibold transition-all border ${COLOR.warning.border} shadow-[0_0_20px_rgba(245,158,11,0.15)] disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  Log Meal · {activeTemplate.items.length} {activeTemplate.items.length === 1 ? "item" : "items"}
                </button>
              </div>

              {/* Reuses the shared SuccessOverlay — same green-tick animation as NI. */}
              <AnimatePresence>
                {templateLoggedVisible && <SuccessOverlay label="Meal logged" />}
              </AnimatePresence>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTemplateBuilder && (
          <TemplateBuilderOverlay
            onSave={(template) => closeTemplateBuilderOverlay(template)}
            onCancel={() => closeTemplateBuilderOverlay()}
          />
        )}
      </AnimatePresence>

      <LockedFeatureSheet
        feature="mealTemplates"
        isOpen={showTemplatesLockedSheet}
        onDismiss={() => {
          setShowTemplatesLockedSheet(false);
          onFlowClosed?.();
        }}
        onUnlock={() => {
          setShowTemplatesLockedSheet(false);
          onNavigateToVaelorPlus?.();
        }}
      />

      <UsageLimitSheet
        feature="barcodeScan"
        isOpen={showBarcodeLimitSheet}
        onDismiss={() => {
          setShowBarcodeLimitSheet(false);
          onFlowClosed?.();
        }}
        onUnlock={() => {
          setShowBarcodeLimitSheet(false);
          onNavigateToVaelorPlus?.();
        }}
      />

      {/* â”€â”€ MEAL LOGGED TOAST â”€â”€ */}
      <AnimatePresence>
        {templateToastVisible && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            style={{ willChange: "transform, opacity", bottom: "calc(6rem + env(safe-area-inset-bottom))" }}
            className={`fixed left-1/2 -translate-x-1/2 z-[130] flex items-center gap-2 bg-[var(--bg-surface)] border ${BORDER.default} ${RADIUS.full} px-5 py-3 shadow-[var(--shadow-raised)]`}
          >
            <Check className={`w-3.5 h-3.5 ${COLOR.success.text} shrink-0`} />
            <span className={`text-xs ${FONT.body} ${TEXT.primary} tracking-wide`}>Meal Logged</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
