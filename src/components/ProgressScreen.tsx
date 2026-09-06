import React, { useState, useEffect, useRef as useReactRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Plus, Check, X, ChevronDown, Moon, Scale, Trash2, Zap } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import type { Html5Qrcode } from "html5-qrcode";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, NIFood, SubscriptionState } from "../types";
import type { ActiveProtocol } from "../types";
import { calcNI } from "../utils/niHelpers";
import { cleanServingDisplay } from "../utils/offParser";
import { RecentFoodEntry, loadRecentFoods, saveRecentFood } from "../utils/recentFoods";
import { safeSetItem } from "../utils/storageSync";
import { NISearchBox } from "./NISearchBox";
import { MealTemplate, MEAL_TEMPLATES_MAX } from "../utils/templates";
import { TemplateBuilderOverlay } from "./TemplateBuilder";
import { LockedFeatureSheet } from "./LockedFeatureSheet";
import { UsageLimitSheet } from "./UsageLimitSheet";
import { isPremiumAccess } from "../utils/subscription";
import { getCachedPaidEntitlementVerification } from "../utils/revenuecat";
import { tryConsumeUsage, getCachedUsage, isLimitReached } from "../utils/usageLimits";
import { auth } from "../utils/firebase";

import { resolveAdherenceDay, isLogOnAdherenceDay } from "../utils/timeTracker";
import { getCurrentCalendarWeekDays, getWeeklyWeightTrend } from "../utils/calendarWeek";
import { formatScore, formatWeight } from "../utils/formatters";
import { OFFProduct, isNutritionPlausible, parseOFFProduct } from "../utils/offParser";
import { NumericInput } from "./NumericInput";
import {
  BARCODE_CACHE_SCHEMA_VERSION,
  BarcodeCacheDoc,
  getBarcodeCacheEntry,
  saveBarcodeCacheEntry,
  isBarcodeCacheStale
} from "../utils/firebase";
import {
  getScannerVisibility,
  configureScannerVideoElement,
  attachVideoReadiness,
} from "../utils/scannerReadiness";
// DS v2 tokens â€” Phases 6a/6b (dashboard body, log previews, food modal).
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS, INPUT_RADIUS } from "../styles/radii";
import { FONT, TYPE } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { button } from "../styles/buttons";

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

/**
 * How long a primary Save/Log button stays locked after its first activation.
 *
 * Every submit handler below pairs a synchronous ref lock (checked/set before
 * React can re-render — see the note on `isLoggingTemplateRef`) with this hold
 * window. A plain "reset at the end of the handler" would be useless: the two
 * taps of a fat-finger / ghost-click double-submit arrive as separate tasks, so
 * the lock has to outlive the handler. 800ms comfortably covers the 220ms modal
 * exit animation during which the button is still mounted and clickable.
 */
const SUBMIT_LOCK_MS = 800;

/** Max characters for a manually-typed food name — matches TemplateBuilder's cap. */
const FOOD_NAME_MAX = 40;

/**
 * Manual-entry ceilings. Deliberately tighter than the storage-layer plausibility
 * bounds in utils/storageSync (19,000 kcal / 2,020 g per entry) so that anything a
 * user can type here always survives read-back, while `-500` or `999999999`
 * — which previously persisted verbatim and corrupted daily totals, macro bars,
 * the adherence score and chart scaling — is rejected at the point of entry.
 */
const MANUAL_MAX_CALORIES = 10000;
const MANUAL_MAX_MACRO_GRAMS = 1000;

/**
 * Bodyweight is stored canonically in KILOGRAMS everywhere (OnboardingAnswers.weight
 * is documented "in kg" and OnboardingFlow converts lbs input to kg before saving).
 * `answers.weightUnit` is a DISPLAY preference only — it must never change what is
 * written to a WeightLog, or the weight graph and projected-trend estimate silently
 * shift by 2.2x.
 */
const LBS_PER_KG = 2.20462;
const MIN_WEIGHT_KG = 20;
const MAX_WEIGHT_KG = 500;

/** Sleep duration bounds in minutes — mirrors cleanSleepLogs in utils/storageSync. */
const MIN_SLEEP_MINUTES = 30;
const MAX_SLEEP_MINUTES = 960;

/**
 * How many history rows render at once, with a "show more" step of the same size.
 * These lists live inside a `height: "auto"` Framer Motion animation that has to
 * measure the fully-rendered list before it can animate, so an uncapped two-year
 * history mounted 700+ nodes and stalled the expand.
 */
const HISTORY_PAGE_SIZE = 50;

/**
 * Shared section/modal-header eyebrow-badge shell. Extracted to eliminate an
 * 8x-duplicated className string (Daily Performance, 7-Day Calorie Adherence,
 * Macro Compliance, and every modal header eyebrow). Kept as a local constant
 * rather than the smaller `badge()` helper from styles/badges since these are
 * an intentionally larger px-4/py-2/text-xs pill, not the 11px tag-style badge.
 */
const SECTION_BADGE_CLASS =
  `inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`;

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
    safeSetItem(`${BARCODE_LS_PREFIX}${barcode}`, JSON.stringify(envelope));
  } catch (e) {
    // The cache grows one key per distinct product and was never evicted, so a
    // heavy scanner eventually fills the quota — at which point every future
    // write silently failed. Clear it and retry once; a cold cache is cheap.
    console.error("Error writing barcode cache", e);
    pruneBarcodeCache();
    try {
      safeSetItem(`${BARCODE_LS_PREFIX}${barcode}`, JSON.stringify(envelope));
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
  biomechanics: ActiveProtocol;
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
  hideDashboardBody?: boolean;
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
  hideDashboardBody = false,
}: ProgressScreenProps) {
  const isVaelorPlus = isPremiumAccess(subscriptionState, undefined, getCachedPaidEntitlementVerification());
  // Resolve initialFlow synchronously via lazy state initializers so a
  // Nutrition-requested modal/scanner is present in ProgressScreen's very
  // first paint instead of appearing a render later via an effect (which
  // caused a visible flash of the bare dashboard before the flow opened).
  // Only the free-tier usage-limit check is inherently async and stays
  // effect-driven below.
  const [showTemplatesLockedSheet, setShowTemplatesLockedSheet] = useState(() => initialFlow === "templates" && !isVaelorPlus);
  const [showBarcodeLimitSheet, setShowBarcodeLimitSheet] = useState(false);
  const [isScanning, setIsScanning] = useState(() => initialFlow === "barcode" && isVaelorPlus);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraInitializing, setCameraInitializing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(() => initialFlow === "modal" || initialFlow === "manual");
  // true when the food modal was opened via the "Manual Logging" card â€” hides the NI section
  const [showManualMode, setShowManualMode] = useState(() => initialFlow === "manual");
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showSleepList, setShowSleepList] = useState(false);
  const [showWeightList, setShowWeightList] = useState(false);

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
  const [recentFoods, setRecentFoods] = useState<RecentFoodEntry[]>(() => loadRecentFoods() ?? []);

  // ————————————————————————————————————————————————————————————————————————————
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
  const isShuttingDownRef = useReactRef(false);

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
    // The old guard read `niSuccessVisible` state only, which is exactly the
    // anti-pattern documented on isLoggingTemplateRef: state reflects the new
    // value only after a re-render, so a second tap landing in the same frame
    // still got through and logged the food twice.
    if (isAddingNiRef.current || niSuccessVisible) return;
    if (!niSelected || !niPreview) return;
    const qty = typeof niQty === "string" ? parseFloat(niQty) : niQty;
    if (!qty || isNaN(qty) || qty <= 0) return;
    isAddingNiRef.current = true;
    setAddingNi(true);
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
    setRecentFoods(loadRecentFoods() ?? []);
    setNiSuccessVisible(true);
    releaseSubmitLock(isAddingNiRef, setAddingNi);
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
      setRecentFoods(loadRecentFoods() ?? []);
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
    setFoodFormError(null);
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

  const closeBarcodeScanner = () => {
    isShuttingDownRef.current = true;
    setIsScanning(false);
    setCameraReady(false);
    setCameraInitializing(false);
    if (flowLaunchedRef.current) {
      flowLaunchedRef.current = false;
      onFlowClosed?.();
    }
  };

  /** Close the product modal; navigate back to /nutrition if launched from there. */
  const closeScannedProduct = () => {
    setScannedProduct(null);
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

  // ── Bodyweight unit preference (display only — storage stays canonical kg) ──
  const isLbs = answers.weightUnit === "lbs";
  const weightUnitLabel = isLbs ? "lbs" : "kg";
  const toDisplayWeight = (kg: number) => (isLbs ? Math.round(kg * LBS_PER_KG * 10) / 10 : kg);
  const toCanonicalKg = (displayValue: number) =>
    isLbs ? Math.round((displayValue / LBS_PER_KG) * 10) / 10 : displayValue;
  /**
   * Local replacement for formatters.formatWeight, which unconditionally appends
   * " kg". Left untouched there because ResultsDashboard's two callers genuinely
   * display kg; only this screen needs the user's preferred unit.
   */
  const formatWeightPref = (kg: number) =>
    isLbs ? `${(kg * LBS_PER_KG).toFixed(1)} lbs` : formatWeight(kg);

  const [weightValue, setWeightValue] = useState<number | "">(
    () => toDisplayWeight(Math.round(answers.weight) || 75)
  );

  // ── Inline validation messages (previously: silent close / silent bad save) ──
  const [foodFormError, setFoodFormError] = useState<string | null>(null);
  const [sleepFormError, setSleepFormError] = useState<string | null>(null);
  const [weightFormError, setWeightFormError] = useState<string | null>(null);

  // ── History pagination (see HISTORY_PAGE_SIZE) ──
  const [sleepHistoryLimit, setSleepHistoryLimit] = useState(HISTORY_PAGE_SIZE);
  const [weightHistoryLimit, setWeightHistoryLimit] = useState(HISTORY_PAGE_SIZE);

  const prefersReducedMotion = useReducedMotion();

  // ── Graph Inspection states ────────────────────────────────────────────────
  const [selectedCalorieDate, setSelectedCalorieDate] = useState<string | null>(null);
  const [selectedSleepDate, setSelectedSleepDate] = useState<string | null>(null);
  const [selectedWeekKey, setSelectedWeekKey] = useState<string | null>(null);

  // ── Double-submit locks ──────────────────────────────────────────────────────
  // Same ref-based pattern as isLoggingTemplateRef: the ref is the actual guard
  // (synchronous, so a re-entrant tap arriving before React commits is rejected);
  // the paired state only drives the button's `disabled` styling. Without these,
  // a double-tap produced two logs with two different `Date.now()` ids and nothing
  // downstream deduped them.
  const isSavingFoodRef = useReactRef(false);
  const [savingFood, setSavingFood] = useState(false);
  const isSavingSleepRef = useReactRef(false);
  const [savingSleep, setSavingSleep] = useState(false);
  const isSavingWeightRef = useReactRef(false);
  const [savingWeight, setSavingWeight] = useState(false);
  const isAddingNiRef = useReactRef(false);
  const [addingNi, setAddingNi] = useState(false);
  const isLoggingScannedRef = useReactRef(false);
  const [loggingScanned, setLoggingScanned] = useState(false);

  // Every in-flight lock-release timer, so unmount can't leave one dangling.
  // Mutated in place (never reassigned) so the unmount cleanup below always sees
  // the live list.
  const submitLockTimersRef = useReactRef<ReturnType<typeof setTimeout>[]>([]);
  const releaseSubmitLock = (
    lockRef: { current: boolean },
    setFlag: (v: boolean) => void
  ) => {
    const timer = setTimeout(() => {
      lockRef.current = false;
      setFlag(false);
      const idx = submitLockTimersRef.current.indexOf(timer);
      if (idx !== -1) submitLockTimersRef.current.splice(idx, 1);
    }, SUBMIT_LOCK_MS);
    submitLockTimersRef.current.push(timer);
  };
  useEffect(() => {
    const timers = submitLockTimersRef.current;
    return () => { timers.forEach(clearTimeout); };
  }, []);

  // ── Barcode Scanner state ──────────────────────────────────────────────────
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

  const scannerVisibility = React.useMemo(() => getScannerVisibility({
    isScanning,
    cameraReady,
    cameraInitializing,
    cameraError,
  }), [isScanning, cameraReady, cameraInitializing, cameraError]);

  // Dynamically scale nutrition values based on entered amount.
  // Fields the source data didn't provide stay `null` so the UI renders "—" instead of a fabricated 0.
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
    if (!isScanning) {
      isShuttingDownRef.current = true;
      setCameraReady(false);
      setCameraInitializing(false);
      return;
    }
    isShuttingDownRef.current = false;
    setCameraReady(false);
    setCameraInitializing(true);
    let active = true;
    let scanner: Html5Qrcode | null = null;
    let cleanedUpInstance = false;
    let detachReadiness: (() => void) | null = null;
    let observer: MutationObserver | null = null;

    const doCleanup = async (s: Html5Qrcode) => {
      if (cleanedUpInstance) return;
      cleanedUpInstance = true;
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
      try {
        if ((s as any).isScanning) {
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
      if (!isScanning) return;

      // Give React a frame to mount the barcode reader element in the DOM
      const element = document.getElementById("vaelor-barcode-reader");
      if (!element) {
        if (active) {
          setCameraReady(false);
          setCameraInitializing(false);
          setCameraError("Scanner element not found");
        }
        return;
      }

      // Configure video and attach readiness listeners as soon as <video> is inserted into DOM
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
              if (nestedVideo) {
                handleVideoFound(nestedVideo);
              }
            }
          }
        }
      });
      observer.observe(element, { childList: true, subtree: true });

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
          setCameraReady(false);
          setCameraInitializing(false);
          setCameraError("Couldn't load the scanner. Check your connection and try again.");
        }
        return;
      }

      // If the modal was canceled while the chunk was downloading, abort before
      // touching the camera (mirrors the post-start() cancellation guard below).
      if (!active || isShuttingDownRef.current) return;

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
            // Start lookup immediately so the spinner appears the same frame
            // the scanner closes — eliminates the visible dead-time gap.
            handleBarcodeScanned(decodedText);
            setIsScanning(false);
            setCameraReady(false);
            setCameraInitializing(false);
            // Cleanup runs in parallel; do not await so it never delays the UI.
            if (scanner) {
              doCleanup(scanner).catch(() => {});
            }
            html5QrcodeRef.current = null;
          },
          () => {}
        );

        // If the modal was canceled while start() was in progress/pending
        if (!active || isShuttingDownRef.current) {
          if (scanner) {
            await doCleanup(scanner);
          }
          return;
        }

        // Post-start safety check: ensure attributes and readiness listener are attached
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

    // Cleanup on unmount or when scanning ends
    return () => {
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
      setCameraReady(false);
      setCameraInitializing(false);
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
          if (!isActive) {
            isShuttingDownRef.current = true;
            setIsScanning(false);
          }
        }).then((h) => { remove = () => h.remove(); });
      })
      .catch((e) => {
        // Silent no-op previously — if this ever actually fires, the "pause
        // camera when backgrounded mid-scan" safety net (see effect doc above)
        // silently doesn't arm for this scan session with zero trace. Logging
        // costs nothing; the next scanner open retries the import fresh anyway.
        console.warn("[Vaelor] @capacitor/app listener unavailable for scanner background-pause:", e);
      });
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

      const parsed = parseOFFProduct(data, BARCODE_CACHE_SCHEMA_VERSION);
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



  // Escape key exit path
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lookupTimedOut) { setLookupTimedOut(false); closeBarcodeScanner(); }
        else if (productNotFound) { setProductNotFound(false); closeBarcodeScanner(); }
        else if (isScanning) closeBarcodeScanner();
        else if (scannedProduct) closeScannedProduct();
        else if (showTemplateBuilder) closeTemplateBuilderOverlay();
        else if (showTemplatesManager) closeTemplatesManager();
        else if (showModal) closeModal();
        else if (showBarcodeLimitSheet) setShowBarcodeLimitSheet(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    lookupTimedOut, productNotFound, isScanning, !!scannedProduct,
    showTemplateBuilder, showTemplatesManager, showModal, showBarcodeLimitSheet
  ]);

  /**
   * Normalise one manual macro/calorie field. `""` means "not entered" and is a
   * legitimate 0; anything non-finite, negative, or past the manual-entry ceiling
   * is a validation failure, NOT something to coerce and silently persist.
   */
  const readManualField = (
    raw: number | "",
    label: string,
    maxValue: number
  ): { ok: true; value: number } | { ok: false; message: string } => {
    if (raw === "") return { ok: true, value: 0 };
    if (typeof raw !== "number" || !isFinite(raw)) {
      return { ok: false, message: `${label} must be a number.` };
    }
    if (raw < 0) return { ok: false, message: `${label} can't be negative.` };
    if (raw > maxValue) {
      return { ok: false, message: `${label} can't be more than ${maxValue.toLocaleString()} for one entry.` };
    }
    return { ok: true, value: raw };
  };

  const handleSave = () => {
    if (isSavingFoodRef.current) return;

    // Validate BEFORE writing. Previously every field was coerced with
    // `x === "" ? 0 : x` and written unchecked, so -500 / 999999999 persisted.
    const fields = [
      { state: calories, label: "Calories", max: MANUAL_MAX_CALORIES },
      { state: protein, label: "Protein", max: MANUAL_MAX_MACRO_GRAMS },
      { state: carbs, label: "Carbs", max: MANUAL_MAX_MACRO_GRAMS },
      { state: fats, label: "Fats", max: MANUAL_MAX_MACRO_GRAMS },
    ] as const;

    const parsed: number[] = [];
    for (const f of fields) {
      const result = readManualField(f.state, f.label, f.max);
      if (!result.ok) {
        setFoodFormError(result.message);
        return;
      }
      parsed.push(result.value);
    }

    // An entirely blank form is an accidental submit. An explicitly-typed 0 is
    // legitimate (black coffee, diet soda) and still saves.
    if (fields.every((f) => f.state === "")) {
      setFoodFormError("Enter at least one nutrition value before saving.");
      return;
    }

    const [cal, pro, carb, fat] = parsed;

    isSavingFoodRef.current = true;
    setSavingFood(true);
    setFoodFormError(null);

    onAddFoodLog({
      id: Date.now().toString(),
      name: mealName.trim().slice(0, FOOD_NAME_MAX) || "Custom Meal",
      calories: cal,
      protein: pro,
      carbs: carb,
      fats: fat,
      timestamp: Date.now()
    });
    setMealName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFats("");
    closeModal();
    releaseSubmitLock(isSavingFoodRef, setSavingFood);
  };

  const handleSaveSleep = () => {
    if (isSavingSleepRef.current) return;

    const hours = typeof sleepHours === "number" ? sleepHours : 0;
    const minutes = typeof sleepMinutes === "number" ? sleepMinutes : 0;
    const total = (hours * 60) + minutes;
    // Previously this closed the modal and discarded the entry in silence, so a
    // mistyped duration read as "the app ate my log". Surface it instead.
    if (!isFinite(total) || total < MIN_SLEEP_MINUTES || total > MAX_SLEEP_MINUTES) {
      setSleepFormError(
        `Sleep duration must be between ${MIN_SLEEP_MINUTES} minutes and ${MAX_SLEEP_MINUTES / 60} hours.`
      );
      return;
    }

    isSavingSleepRef.current = true;
    setSavingSleep(true);
    setSleepFormError(null);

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
    releaseSubmitLock(isSavingSleepRef, setSavingSleep);
  };

  const handleSaveWeight = () => {
    if (isSavingWeightRef.current) return;

    if (weightValue === "" || typeof weightValue !== "number" || !isFinite(weightValue)) {
      setWeightFormError("Enter your bodyweight before saving.");
      return;
    }

    // The field is entered/displayed in the user's preferred unit; the log is
    // always written in kg. Range-check the canonical value so a lbs figure can't
    // pass a kg-shaped bounds test (154 lbs used to sail through the 20-500 check
    // and land in the graph as 154 kg).
    const weightKg = toCanonicalKg(weightValue);
    if (weightKg < MIN_WEIGHT_KG || weightKg > MAX_WEIGHT_KG) {
      const lo = isLbs ? Math.ceil(MIN_WEIGHT_KG * LBS_PER_KG) : MIN_WEIGHT_KG;
      const hi = isLbs ? Math.floor(MAX_WEIGHT_KG * LBS_PER_KG) : MAX_WEIGHT_KG;
      setWeightFormError(`Weight must be between ${lo} and ${hi} ${weightUnitLabel}.`);
      return;
    }

    isSavingWeightRef.current = true;
    setSavingWeight(true);
    setWeightFormError(null);

    onAddWeightLog({
      id: Date.now().toString(),
      weight: weightKg,
      timestamp: Date.now()
    });
    setShowWeightModal(false);
    releaseSubmitLock(isSavingWeightRef, setSavingWeight);
  };

  /**
   * Log the currently-previewed barcode product. Extracted from an inline
   * onClick so it can carry the same synchronous double-submit lock as the
   * other primary actions.
   */
  const handleLogScannedProduct = () => {
    if (isLoggingScannedRef.current) return;
    if (!scannedProduct || scannedProduct.nutritionUnavailable) return;

    isLoggingScannedRef.current = true;
    setLoggingScanned(true);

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

    // Save to recent foods — synthesise an NIFood-shaped entry from the
    // per-100g OFFProduct values so it can be recalled from the NI search
    // modal. "ml" maps to "g" since the scale is identical.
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
    setRecentFoods(loadRecentFoods() ?? []);

    closeScannedProduct();
    releaseSubmitLock(isLoggingScannedRef, setLoggingScanned);
  };

  // ── Derived lists ───────────────────────────────────────────────────────────
  // Declared above the `!metrics` early return so their hooks always run, and
  // memoized so they don't re-run on every render (this component re-renders on
  // every keystroke in an open modal, and todayLogs was a full-array filter).

  /** Food logs belonging to the current adherence day (4:30 AM reset). */
  const todayLogs = React.useMemo(
    () => foodLogs.filter(log => isLogOnAdherenceDay(log, currentTime)),
    [foodLogs, currentTime]
  );

  /** Newest-first history windows — see HISTORY_PAGE_SIZE. */
  const visibleSleepHistory = React.useMemo(
    () => sleepLogs.slice().reverse().slice(0, sleepHistoryLimit),
    [sleepLogs, sleepHistoryLimit]
  );
  const visibleWeightHistory = React.useMemo(
    () => weightLogs.slice().reverse().slice(0, weightHistoryLimit),
    [weightLogs, weightHistoryLimit]
  );

  const metrics = biomechanics;

  const targetCals = metrics?.targetCalories ?? 0;
  const targetPro = metrics?.macros?.protein?.grams ?? 0;
  const targetCarbs = metrics?.macros?.carbs?.grams ?? 0;
  const targetFats = metrics?.macros?.fats?.grams ?? 0;

  const consumedCals = todayLogs.reduce((acc, log) => acc + log.calories, 0);
  const consumedPro = todayLogs.reduce((acc, log) => acc + log.protein, 0);
  const consumedCarbs = todayLogs.reduce((acc, log) => acc + log.carbs, 0);
  const consumedFats = todayLogs.reduce((acc, log) => acc + log.fats, 0);

  const remainingCals = targetCals - consumedCals;
  const calPercent = targetCals > 0 ? Math.min(100, Math.round((consumedCals / targetCals) * 100)) : 0;

  const proPercent = targetPro > 0 ? Math.min(100, Math.round((consumedPro / targetPro) * 100)) : 0;
  const carbPercent = targetCarbs > 0 ? Math.min(100, Math.round((consumedCarbs / targetCarbs) * 100)) : 0;
  const fatPercent = targetFats > 0 ? Math.min(100, Math.round((consumedFats / targetFats) * 100)) : 0;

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
    const weekDays = getCurrentCalendarWeekDays(currentTime);

    interface SleepGraphDay {
      dateStr: string;
      minutes: number;
      quality?: 'Poor' | 'Fair' | 'Good' | 'Optimal';
      dayOfWeek: string;
      isFuture: boolean;
    }
    const arr: SleepGraphDay[] = weekDays.map(d => ({
      dateStr: d.dateStr,
      minutes: 0,
      dayOfWeek: d.dayLabel,
      isFuture: d.isFuture,
    }));
    let maxMins = 0;
    let hasData = false;
    
    sleepLogs.forEach(log => {
      const logDateStr = resolveAdherenceDay(log);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.minutes += log.totalMinutes;
        if (log.quality) {
          match.quality = log.quality;
        }
      }
    });

    arr.forEach(d => {
       if (d.minutes > 0) {
          if (d.minutes > maxMins) maxMins = d.minutes;
          hasData = true;
       }
    });

    const chartMaxMins = Math.max(540, maxMins > 0 ? Math.ceil(maxMins / 60) * 60 + 60 : 480);

    return { arr, maxMins: chartMaxMins, hasData };
  }, [sleepLogs, currentTime]);

  const adherence = React.useMemo(() => {
    if (!metrics) {
      return {
        loggedMeals: false,
        loggedSleep: false,
        hitProtein: false,
        hitCalories: false,
        score: 0,
        pace: "Awaiting Data",
        paceSub: "Log metrics to calculate physiological trajectory.",
        paceColor: TEXT.tertiary,
      };
    }
    const todaySleep = sleepLogs.filter(s => isLogOnAdherenceDay(s, currentTime));
    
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
        paceSub = "Adherence low. Adjust your daily habits.";
        paceColor = COLOR.warning.text;
      }
    }
    
    return { loggedMeals, loggedSleep, hitProtein, hitCalories, score, pace, paceSub, paceColor };
  }, [todayLogs, sleepLogs, consumedCals, consumedPro, targetCals, targetPro, metrics]);

  const weightGraphData = React.useMemo(() => {
    const trend = getWeeklyWeightTrend(weightLogs, currentTime, 7);
    const arr = trend.buckets.map(b => ({
      weekKey: b.weekKey,
      weight: b.weight,
      dayOfWeek: b.weekLabel,
      weekLabel: b.weekLabel,
      fullLabel: b.fullLabel,
      dayRange: b.dayRange,
      isFuture: false,
      isCurrentWeek: b.isCurrentWeek,
      entriesCount: b.entriesCount,
    }));

    return {
      arr,
      minW: trend.minW,
      maxW: trend.maxW,
      hasData: trend.hasData,
      entriesThisCycle: trend.entriesThisWeek,
      entriesThisWeek: trend.entriesThisWeek,
    };
  }, [weightLogs, currentTime]);


  const calorieGraphData = React.useMemo(() => {
    const weekDays = getCurrentCalendarWeekDays(currentTime);

    interface CalorieGraphDay {
      dateStr: string;
      calories: number;
      protein: number;
      carbs: number;
      fats: number;
      displayDate: string;
      isFuture: boolean;
    }
    const arr: CalorieGraphDay[] = weekDays.map(d => ({
      dateStr: d.dateStr,
      calories: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      displayDate: d.dayLabel,
      isFuture: d.isFuture,
    }));
    let maxCals = targetCals;
    let totalSurplus = 0;
    
    foodLogs.forEach(log => {
      const logDateStr = resolveAdherenceDay(log);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.calories += log.calories;
        match.protein += log.protein;
        match.carbs += log.carbs;
        match.fats += log.fats;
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
    
    let text: string;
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

  // Reuses weightGraphData's current-week bucketing (which already resolves
  // each log's stamped adherence day) instead of re-deriving the calendar
  // week boundary a second, subtly different way.
  const hasLoggedWeightThisWeek = weightGraphData.entriesThisWeek > 0;

  const hasLoggedSleepToday = React.useMemo(() => {
    return sleepLogs.some(s => isLogOnAdherenceDay(s, currentTime));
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
        </div>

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
            <span className={SECTION_BADGE_CLASS}>
              Daily Performance
            </span>
          </div>

          {/* No card chrome â€” big ring + small execution points sit directly on the page */}
          <div className="flex items-center gap-5">
            <div className="relative shrink-0 flex items-center justify-center" style={{ width: 176, height: 176 }}>
              <div className="absolute inset-0 rounded-full bg-gradient-to-b from-[var(--ring-ambient)] to-transparent blur-xl pointer-events-none" />
              <svg width="176" height="176" viewBox="0 0 176 176" className="overflow-visible transform -rotate-90">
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
                  style={{ filter: isOverCals ? "drop-shadow(0px 0px 12px var(--ring-glow-danger))" : "drop-shadow(0px 0px 12px var(--ring-glow-success))" }}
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
                <span className={`${FONT.body} text-xs ${TEXT.disabled} tracking-wide mt-0.5`}>/ {targetCals} KCAL</span>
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
                  <span className={`${FONT.body} text-xs uppercase tracking-wide leading-tight ${habit.hit ? TEXT.secondary : TEXT.disabled}`}>{habit.label}</span>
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
          role="region"
          aria-label="7-Day Calorie Adherence, 7-day visualization"
        >
          <div className="flex justify-between items-end">
            <span className={SECTION_BADGE_CLASS}>
              7-Day Calorie Adherence
            </span>
          </div>

          <div className={`${CARD_RADIUS} border ${BORDER.hairline} ${BACKGROUND.surface} p-6 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className="h-7 mb-2 flex items-center justify-between border-b border-zinc-800/60 pb-1.5 text-xs transition-opacity duration-200">
              {(() => {
                const selectedDay = calorieGraphData.arr.find(d => d.dateStr === selectedCalorieDate);
                if (selectedDay) {
                  if (selectedDay.calories > 0) {
                    const delta = selectedDay.calories - targetCals;
                    return (
                      <>
                        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          <span>{selectedDay.displayDate} ({selectedDay.dateStr.slice(5)})</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-semibold text-white tabular-nums">
                          <span>{selectedDay.calories.toLocaleString()} kcal</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-normal ${
                            delta > 100 
                              ? 'bg-rose-950 text-rose-300 border border-rose-800/60' 
                              : delta < -100 
                              ? 'bg-zinc-800 text-zinc-300 border border-zinc-700/60' 
                              : 'bg-emerald-950 text-emerald-300 border border-emerald-800/60'
                          }`}>
                            {delta > 0 ? `+${delta.toLocaleString()} over` : `${Math.abs(delta).toLocaleString()} under`}
                          </span>
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                        <span>{selectedDay.displayDate} ({selectedDay.dateStr.slice(5)})</span>
                      </div>
                      <span className="text-[11px] text-zinc-500">
                        {selectedDay.isFuture ? "Future day · Awaiting data" : "No calories logged"}
                      </span>
                    </>
                  );
                }
                return (
                  <>
                    <span className="text-[11px] text-zinc-400 tracking-wide">
                      Target: {targetCals.toLocaleString()} kcal / day
                    </span>
                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider hidden sm:inline">
                      Tap bar to inspect
                    </span>
                  </>
                );
              })()}
            </div>

            {/* Screen Reader Accessible Table Fallback */}
            <div className="sr-only">
              <table>
                <caption>7-Day Calorie Adherence</caption>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Intake</th>
                    <th scope="col">Target</th>
                  </tr>
                </thead>
                <tbody>
                  {calorieGraphData.arr.map((day) => (
                    <tr key={day.dateStr}>
                      <td>{day.displayDate} ({day.dateStr})</td>
                      <td>{day.calories > 0 ? `${day.calories} kcal` : day.isFuture ? 'Future day' : 'No data logged'}</td>
                      <td>{targetCals} kcal</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              {/* Chart Coordinate Container */}
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Target Line (properly aligned relative to bars, label anchored on right) */}
                <div 
                  className="absolute left-0 right-0 z-0 pointer-events-none"
                  style={{ bottom: `${Math.min(100, (targetCals / calorieGraphData.maxCals) * 100)}%` }} 
                >
                  <div className={`absolute -top-3.5 right-0 text-right font-sans tracking-widest text-[8px] ${TEXT.tertiary}`}>
                    TARGET {targetCals}
                  </div>
                  <div className={`absolute top-0 left-0 right-0 border-t border-dashed ${BORDER.strong}`} />
                </div>

                {calorieGraphData.arr.map((day, i) => {
                   const heightPct = Math.min(100, Math.max(2, (day.calories / calorieGraphData.maxCals) * 100));
                   const isOver = day.calories > targetCals + 100;
                   const isSelected = selectedCalorieDate === day.dateStr;
                   const accessibleLabel = day.calories > 0
                     ? `${day.displayDate}, ${day.calories} kilocalories, ${day.calories > targetCals ? `${day.calories - targetCals} over target` : `${targetCals - day.calories} under target`}`
                     : day.isFuture
                     ? `${day.displayDate}, future day`
                     : `${day.displayDate}, no data logged`;

                   return (
                     <div 
                       key={day.dateStr}
                       role="button"
                       tabIndex={0}
                       aria-label={accessibleLabel}
                       aria-pressed={isSelected}
                       onClick={() => setSelectedCalorieDate(prev => prev === day.dateStr ? null : day.dateStr)}
                       onKeyDown={(e) => {
                         if (e.key === 'Enter' || e.key === ' ') {
                           e.preventDefault();
                           setSelectedCalorieDate(prev => prev === day.dateStr ? null : day.dateStr);
                         }
                       }}
                       className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 rounded-sm"
                     >
                        {day.calories > 0 ? (
                           <motion.div
                             initial={prefersReducedMotion ? false : { scaleY: 0 }}
                             animate={{ scaleY: 1 }}
                             transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                             style={{ transformOrigin: 'bottom', height: `${heightPct}%` }}
                             className={`w-full max-w-[12px] sm:max-w-[16px] lg:max-w-[20px] rounded-t-sm transition-all duration-300 relative flex justify-center ${
                               isSelected ? 'ring-2 ring-white shadow-[0_0_15px_rgba(255,255,255,0.4)]' : 'group-hover:scale-105'
                             } ${
                               isOver 
                                 ? `${COLOR.danger.solid} shadow-[0_0_15px_var(--color-danger-ring)]` 
                                 : `${COLOR.neutral.solid} shadow-[0_0_10px_var(--neutral-bar-glow)]`
                             }`}
                           >
                             <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter ${isSelected ? 'font-bold text-white' : ''}`}>
                               {day.calories}
                             </span>
                           </motion.div>
                        ) : day.isFuture ? (
                            <div className={`w-3 h-1 rounded-full border border-zinc-800/80 bg-zinc-900/40 opacity-60 transition-all ${isSelected ? 'ring-1 ring-zinc-400' : ''}`} />
                         ) : (
                            <div className={`w-3 h-1 rounded-full bg-zinc-800 border border-zinc-700/60 transition-all ${isSelected ? 'ring-1 ring-zinc-400' : ''}`} />
                         )}
                         <span className={`absolute top-full mt-2 text-[9px] font-sans uppercase transition-colors ${
                           isSelected ? 'text-white font-bold' : day.calories > 0 ? `${TEXT.primary} font-medium` : day.isFuture ? `${TEXT.disabled} opacity-40` : TEXT.tertiary
                         }`}>
                           {day.displayDate}
                         </span>
                     </div>
                   );
                })}
              </div>
            </div>

            <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex items-center justify-between`}>
              <span className={TYPE.label}>Projected Trend</span>
              <span className={`${FONT.body} tracking-wide ${projectedWeightChange === 'Insufficient data' ? `text-xs uppercase tracking-[0.08em] ${TEXT.tertiary}` : `text-xs ${TEXT.primary}`}`}>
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
            <span className={SECTION_BADGE_CLASS}>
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

        {/* SECTION: Daily Sleep Log */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="flex flex-col gap-4"
          role="region"
          aria-label="Daily Sleep Log, 7-day visualization"
        >
          <div className="flex justify-between items-end">
            <span className={SECTION_BADGE_CLASS}>
              Daily Sleep Log
            </span>
            {hasLoggedSleepToday ? (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setSleepFormError(null); setShowSleepModal(true); }}
                className={`inline-flex items-center whitespace-nowrap ${RADIUS.full} border ${BORDER.hairline} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-2.5 py-1 font-sans font-medium uppercase text-xs tracking-[0.06em] ${TEXT.tertiary} transition-all active:scale-95`}
                title="Edit or add sleep record"
              >
                Sleep Logged
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setSleepFormError(null); setShowSleepModal(true); }}
                className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} flex items-center gap-1 bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-3 py-1.5 ${RADIUS.full} transition-all border ${BORDER.hairline} active:scale-95`}
              >
                <Plus className="w-3 h-3" />
                Add Record
              </button>
            )}
          </div>

          <div ref={sleepLogRef} className={`${CARD_RADIUS} border ${BORDER.hairline} ${BACKGROUND.surface} p-6 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className="h-7 mb-2 flex items-center justify-between border-b border-zinc-800/60 pb-1.5 text-xs transition-opacity duration-200">
              {(() => {
                const selectedDay = sleepGraphData.arr.find(d => d.dateStr === selectedSleepDate);
                if (selectedDay) {
                  if (selectedDay.minutes > 0) {
                    return (
                      <>
                        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
                          <span>{selectedDay.dayOfWeek} ({selectedDay.dateStr.slice(5)})</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-semibold text-white tabular-nums">
                          <span>{formatSleepTime(selectedDay.minutes)}</span>
                          {selectedDay.quality && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-normal bg-violet-950/80 text-violet-300 border border-violet-800/60">
                              {selectedDay.quality}
                            </span>
                          )}
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                        <span>{selectedDay.dayOfWeek} ({selectedDay.dateStr.slice(5)})</span>
                      </div>
                      <span className="text-[11px] text-zinc-500">
                        {selectedDay.isFuture ? "Future day · Awaiting data" : "No sleep logged"}
                      </span>
                    </>
                  );
                }
                return (
                  <>
                    <span className="text-[11px] text-zinc-400 tracking-wide">
                      Target: 8.0h / night (480 mins)
                    </span>
                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider hidden sm:inline">
                      Tap bar to inspect
                    </span>
                  </>
                );
              })()}
            </div>

            {/* Screen Reader Accessible Table Fallback */}
            <div className="sr-only">
              <table>
                <caption>Daily Sleep Log, 7-day visualization</caption>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Sleep Duration</th>
                    <th scope="col">Target</th>
                  </tr>
                </thead>
                <tbody>
                  {sleepGraphData.arr.map((day) => (
                    <tr key={day.dateStr}>
                      <td>{day.dayOfWeek} ({day.dateStr})</td>
                      <td>{day.minutes > 0 ? formatSleepTime(day.minutes) : day.isFuture ? 'Future day' : 'No data logged'}</td>
                      <td>8h 00m</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Target Line at 8.0h (480 mins, label anchored on right) */}
                <div
                  className="absolute left-0 right-0 z-0 pointer-events-none"
                  style={{ bottom: `${(480 / Math.max(480, sleepGraphData.maxMins)) * 100}%` }}
                >
                  <div className={`absolute -top-3.5 right-0 text-right font-sans tracking-widest text-[8px] ${TEXT.tertiary}`}>
                    TARGET 8h
                  </div>
                  <div className={`absolute top-0 left-0 right-0 border-t border-dashed ${BORDER.strong}`} />
                </div>

                {sleepGraphData.arr.map((day, i) => {
                  const maxM = Math.max(480, sleepGraphData.maxMins);
                  const heightPct = day.minutes > 0 ? Math.min(100, Math.max(4, (day.minutes / maxM) * 100)) : 0;
                  const isSelected = selectedSleepDate === day.dateStr;
                  const accessibleLabel = day.minutes > 0
                    ? `${day.dayOfWeek}, ${formatSleepTime(day.minutes)}${day.quality ? `, ${day.quality} quality` : ''}`
                    : day.isFuture
                    ? `${day.dayOfWeek}, future day`
                    : `${day.dayOfWeek}, no sleep logged`;

                  const compactSleep = day.minutes > 0
                    ? `${Math.floor(day.minutes / 60)}${day.minutes % 60 > 0 ? `h${day.minutes % 60}` : 'h'}`
                    : '';

                  return (
                    <div 
                      key={day.dateStr}
                      role="button"
                      tabIndex={0}
                      aria-label={accessibleLabel}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedSleepDate(prev => prev === day.dateStr ? null : day.dateStr)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedSleepDate(prev => prev === day.dateStr ? null : day.dateStr);
                        }
                      }}
                      className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 rounded-sm"
                    >
                      {day.minutes > 0 ? (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                          style={{ transformOrigin: 'bottom', height: `${heightPct}%` }}
                          className={`w-full max-w-[12px] sm:max-w-[16px] lg:max-w-[20px] rounded-t-sm transition-all duration-300 relative flex justify-center ${
                            isSelected ? 'ring-2 ring-violet-400 shadow-[0_0_15px_rgba(168,85,247,0.4)]' : 'group-hover:scale-105'
                          } ${COLOR.neutral.solid} shadow-[0_0_10px_var(--neutral-bar-glow)]`}
                        >
                          <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter ${isSelected ? 'font-bold text-white' : ''}`}>
                            {compactSleep}
                          </span>
                        </motion.div>
                      ) : day.isFuture ? (
                        <div className={`w-3 h-1 rounded-full border border-zinc-800/80 bg-zinc-900/40 opacity-60 transition-all ${isSelected ? 'ring-1 ring-zinc-400' : ''}`} />
                      ) : (
                        <div className={`w-3 h-1 rounded-full bg-zinc-800 border border-zinc-700/60 transition-all ${isSelected ? 'ring-1 ring-zinc-400' : ''}`} />
                      )}
                      <span className={`absolute top-full mt-2 text-[9px] font-sans uppercase transition-colors ${
                        isSelected ? 'text-white font-bold' : day.minutes > 0 ? `${TEXT.primary} font-medium` : day.isFuture ? `${TEXT.disabled} opacity-40` : TEXT.disabled
                      }`}>
                        {day.dayOfWeek}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {sleepLogs.length > 0 && (
              <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex justify-center`}>
                <button
                  onClick={() => {
                    if (showSleepList) setSleepHistoryLimit(HISTORY_PAGE_SIZE);
                    setShowSleepList(!showSleepList);
                  }}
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
                  className="overflow-hidden flex flex-col gap-2 mt-4"
                >
                  {visibleSleepHistory.map((log) => (
                    <div key={log.id} className={`p-4 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col gap-2 relative overflow-hidden group`}>
                      <div className="absolute inset-0 bg-gradient-to-r from-[var(--card-sheen-accent)] to-transparent pointer-events-none" />
                      <div className="flex justify-between items-center relative z-10">
                        <div className="flex items-center gap-2">
                          <Moon className={`w-4 h-4 ${COLOR.intelligence.text}`} />
                          <span className={`text-sm ${TEXT.secondary} font-light`}>{new Date(log.timestamp).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>{formatSleepTime(log.totalMinutes)}</span>
                          <button onClick={() => onDeleteSleepLog(log.id)} className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors p-2 -m-2`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="flex justify-between items-center relative z-10">
                        <span className={TYPE.label}>Quality: {log.quality}</span>
                      </div>
                    </div>
                  ))}

                  {sleepLogs.length > visibleSleepHistory.length && (
                    <div className="flex flex-col items-center gap-1.5 pt-1 pb-1">
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide`}>
                        Showing {visibleSleepHistory.length} of {sleepLogs.length} records
                      </span>
                      <button
                        onClick={() => setSleepHistoryLimit((n) => n + HISTORY_PAGE_SIZE)}
                        className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors py-1.5 px-4 ${RADIUS.full} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] border ${BORDER.hairline}`}
                      >
                        Show {Math.min(HISTORY_PAGE_SIZE, sleepLogs.length - visibleSleepHistory.length)} Older
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {sleepLogs.length === 0 && (
              <div className={`p-4 mt-2 ${CARD_RADIUS} bg-[var(--surface-default)] border ${BORDER.hairline} flex flex-col items-center justify-center text-center space-y-2`}>
                <Moon className={`w-4 h-4 ${TEXT.disabled}`} />
                <p className={`text-xs ${TEXT.disabled} font-light`}>
                  No sleep records logged yet.
                </p>
              </div>
            )}
          </div>
        </motion.div>

        </div>

        {/* SECTION: Daily Weight Log */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="flex flex-col gap-4"
          role="region"
          aria-label="Weekly Weight Trend, 7-week history"
        >
          <div className="flex justify-between items-end">
            <span className={SECTION_BADGE_CLASS}>
              Weekly Weight Trend
            </span>
            {hasLoggedWeightThisWeek ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setWeightValue(toDisplayWeight(Math.round(answers.weight) || 75));
                  setWeightFormError(null);
                  setShowWeightModal(true);
                }}
                className={`inline-flex items-center whitespace-nowrap ${RADIUS.full} border ${BORDER.hairline} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-2.5 py-1 font-sans font-medium uppercase text-xs tracking-[0.06em] ${TEXT.tertiary} transition-all active:scale-95`}
                title="Edit or add weight log"
              >
                Weight Logged
              </button>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setWeightValue(toDisplayWeight(Math.round(answers.weight) || 75));
                  setWeightFormError(null);
                  setShowWeightModal(true);
                }}
                className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} flex items-center gap-1 bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] px-3 py-1.5 ${RADIUS.full} transition-all border ${BORDER.hairline} active:scale-95`}
              >
                <Plus className="w-3 h-3" />
                Add Record
              </button>
            )}
          </div>

          <div ref={weightLogRef} className={`${CARD_RADIUS} border ${BORDER.hairline} ${BACKGROUND.surface} p-6 overflow-hidden relative group`}>
            {/* Header Inspection Banner (fixed h-7 to prevent CLS) */}
            <div className="h-7 mb-2 flex items-center justify-between border-b border-zinc-800/60 pb-1.5 text-xs transition-opacity duration-200">
              {(() => {
                const selectedBucket = weightGraphData.arr.find(b => b.weekKey === selectedWeekKey);
                if (selectedBucket) {
                  if (selectedBucket.weight > 0) {
                    return (
                      <>
                        <div className="flex items-center gap-1.5 text-xs text-white font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          <span>{selectedBucket.fullLabel}</span>
                          <span className="text-[10px] text-zinc-400 font-normal hidden sm:inline">({selectedBucket.dayRange})</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-semibold text-white tabular-nums">
                          <span>{formatWeightPref(selectedBucket.weight)}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-normal bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                            {selectedBucket.entriesCount} {selectedBucket.entriesCount === 1 ? 'day' : 'days'}
                          </span>
                        </div>
                      </>
                    );
                  }
                  return (
                    <>
                      <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                        <span>{selectedBucket.fullLabel}</span>
                        <span className="text-[10px] text-zinc-500 font-normal hidden sm:inline">({selectedBucket.dayRange})</span>
                      </div>
                      <span className="text-[11px] text-zinc-500">No weight logged</span>
                    </>
                  );
                }
                return (
                  <>
                    <span className="text-[11px] text-zinc-400 tracking-wide">
                      7-Week Historical Trend · Unit: {weightUnitLabel}
                    </span>
                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider hidden sm:inline">
                      Tap bar to inspect
                    </span>
                  </>
                );
              })()}
            </div>

            {/* Screen Reader Accessible Table Fallback */}
            <div className="sr-only">
              <table>
                <caption>Weekly Weight Trend, 7-week history</caption>
                <thead>
                  <tr>
                    <th scope="col">Week</th>
                    <th scope="col">Average Weight</th>
                    <th scope="col">Entries</th>
                  </tr>
                </thead>
                <tbody>
                  {weightGraphData.arr.map((bucket) => (
                    <tr key={bucket.weekKey}>
                      <td>{bucket.fullLabel} ({bucket.dayRange})</td>
                      <td>{bucket.weight > 0 ? formatWeightPref(bucket.weight) : 'No weight logged'}</td>
                      <td>{bucket.entriesCount} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Optional Target Weight Line when target is within chart range */}
                {answers.targetWeight != null && isFinite(answers.targetWeight) && answers.targetWeight >= weightGraphData.minW && answers.targetWeight <= weightGraphData.maxW && (
                  <div
                    className="absolute left-0 right-0 z-0 pointer-events-none"
                    style={{
                      bottom: `${weightGraphData.maxW === weightGraphData.minW ? 50 : 10 + Math.max(0, Math.min(1, (answers.targetWeight - weightGraphData.minW) / (weightGraphData.maxW - weightGraphData.minW))) * 90}%`
                    }}
                  >
                    <div className={`absolute -top-3.5 right-0 text-right font-sans tracking-widest text-[8px] ${TEXT.tertiary} pr-1`}>
                      GOAL {formatWeightPref(answers.targetWeight)}
                    </div>
                    <div className={`absolute top-0 left-0 right-0 border-t border-dashed ${BORDER.strong}`} />
                  </div>
                )}

                {weightGraphData.arr.map((bucket, i) => {
                  let heightPct = 0;
                  if (bucket.weight > 0) {
                    if (weightGraphData.maxW === weightGraphData.minW) {
                      heightPct = 50;
                    } else {
                      const range = weightGraphData.maxW - weightGraphData.minW;
                      const ratio = (bucket.weight - weightGraphData.minW) / range;
                      heightPct = 10 + Math.max(0, ratio * 90);
                    }
                  }

                  const isSelected = selectedWeekKey === bucket.weekKey;
                  const accessibleLabel = bucket.weight > 0
                    ? `${bucket.fullLabel}, average ${formatWeightPref(bucket.weight)}, ${bucket.entriesCount} ${bucket.entriesCount === 1 ? 'day' : 'days'}`
                    : `${bucket.fullLabel}, no weight logged`;

                  const compactWeight = bucket.weight > 0
                    ? (isLbs ? (bucket.weight * LBS_PER_KG).toFixed(1) : bucket.weight.toFixed(1))
                    : '';

                  return (
                    <div
                      key={bucket.weekKey}
                      role="button"
                      tabIndex={0}
                      aria-label={accessibleLabel}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedWeekKey(prev => prev === bucket.weekKey ? null : bucket.weekKey)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedWeekKey(prev => prev === bucket.weekKey ? null : bucket.weekKey);
                        }
                      }}
                      className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-zinc-400 rounded-sm"
                    >
                      {bucket.weight > 0 ? (
                        <motion.div
                          initial={prefersReducedMotion ? false : { scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, delay: i * 0.035, ease: [0.16, 1, 0.3, 1] }}
                          style={{ transformOrigin: 'bottom', height: `${heightPct}%` }}
                          className={`w-full max-w-[12px] sm:max-w-[16px] lg:max-w-[20px] rounded-t-sm transition-all duration-300 relative flex justify-center ${
                            isSelected 
                              ? 'ring-2 ring-white shadow-[0_0_15px_rgba(255,255,255,0.4)]' 
                              : bucket.isCurrentWeek 
                              ? 'ring-1 ring-zinc-500/80 shadow-[0_0_8px_rgba(255,255,255,0.15)] group-hover:scale-105'
                              : 'group-hover:scale-105'
                          } ${COLOR.neutral.solid} shadow-[0_0_10px_var(--neutral-bar-glow)]`}
                        >
                          <span className={`absolute bottom-full mb-1.5 text-[9px] ${TEXT.primary} font-sans whitespace-nowrap tracking-tighter ${isSelected ? 'font-bold text-white' : ''}`}>
                            {compactWeight}
                          </span>
                        </motion.div>
                      ) : (
                        <div className={`w-3 h-1 rounded-full bg-zinc-800 border border-zinc-700/60 transition-all ${isSelected ? 'ring-1 ring-zinc-400' : ''}`} />
                      )}
                      <span className={`absolute top-full mt-2 text-[9px] font-sans uppercase transition-colors ${
                        isSelected 
                          ? 'text-white font-bold' 
                          : bucket.isCurrentWeek 
                          ? `${TEXT.primary} font-semibold` 
                          : bucket.weight > 0 
                          ? `${TEXT.primary} font-medium` 
                          : `${TEXT.disabled} opacity-40`
                      }`}>
                        {bucket.weekLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {weightLogs.length > 0 && (
              <div className={`mt-2 pt-4 border-t ${BORDER.hairline} flex justify-center`}>
                <button
                  onClick={() => {
                    if (showWeightList) setWeightHistoryLimit(HISTORY_PAGE_SIZE);
                    setShowWeightList(!showWeightList);
                  }}
                  className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.disabled} hover:text-[var(--text-secondary)] transition-colors py-1 px-3 ${RADIUS.full} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] border ${BORDER.hairline}`}
                >
                  <span>{showWeightList ? "Hide Weight History" : "Show Weight History"}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showWeightList ? 'rotate-180' : ''}`} />
                </button>
              </div>
            )}

            <AnimatePresence>
              {showWeightList && weightLogs.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="overflow-hidden flex flex-col gap-2 mt-4"
                >
                  {visibleWeightHistory.map((log) => (
                    <div key={log.id} className={`p-4 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col gap-2 relative overflow-hidden group`}>
                      <div className="absolute inset-0 bg-gradient-to-r from-[var(--card-sheen-success)] to-transparent pointer-events-none" />
                      <div className="flex justify-between items-center relative z-10">
                        <div className="flex items-center gap-2">
                          <Scale className={`w-4 h-4 ${COLOR.success.text}`} />
                          <span className={`text-sm ${TEXT.secondary} font-light`}>{new Date(log.timestamp).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>{formatWeightPref(log.weight)}</span>
                          <button onClick={() => onDeleteWeightLog(log.id)} className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors p-2 -m-2`}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                  {weightLogs.length > visibleWeightHistory.length && (
                    <div className="flex flex-col items-center gap-1.5 pt-1 pb-1">
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide`}>
                        Showing {visibleWeightHistory.length} of {weightLogs.length} records
                      </span>
                      <button
                        onClick={() => setWeightHistoryLimit((n) => n + HISTORY_PAGE_SIZE)}
                        className={`flex items-center gap-1 ${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors py-1.5 px-4 ${RADIUS.full} bg-[var(--surface-default)] hover:bg-[var(--surface-hover)] border ${BORDER.hairline}`}
                      >
                        Show {Math.min(HISTORY_PAGE_SIZE, weightLogs.length - visibleWeightHistory.length)} Older
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {weightLogs.length === 0 && (
              <div className={`p-4 mt-2 ${CARD_RADIUS} bg-[var(--surface-default)] border ${BORDER.hairline} flex flex-col items-center justify-center text-center space-y-2`}>
                <Scale className={`w-4 h-4 ${TEXT.disabled}`} />
                <p className={`text-xs ${TEXT.disabled} font-light`}>
                  No weight records logged yet.
                </p>
              </div>
            )}
          </div>
        </motion.div>

      </div>
  ), [
    answers,
    foodLogs,
    sleepLogs,
    weightLogs,
    onScroll,
    currentTime,
    showSleepList,
    showWeightList,
    todayLogs,
    visibleSleepHistory,
    visibleWeightHistory,
    hasLoggedWeightThisWeek,
    hasLoggedSleepToday,
    adherence,
    selectedCalorieDate,
    selectedSleepDate,
    selectedWeekKey,
    onDeleteWeightLog,
    onDeleteSleepLog,
    onDeleteFoodLog,
  ]);

  if (!metrics) return <div className={`flex flex-col h-full ${BACKGROUND.canvas}`} />;

  return (
    <div onScroll={onScroll} className={`flex flex-col h-full ${hideDashboardBody ? '' : BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative ${hideDashboardBody ? '' : 'overflow-y-auto'} w-full ${LAYOUT.screenGutter}`} style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
      {!hideDashboardBody && dashboardBody}

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={closeModal}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border ${BORDER.default} ${CARD_RADIUS} shadow-[var(--shadow-raised)] flex flex-col overflow-hidden max-h-[90vh] transition-all duration-200 ${
                niSearchActive && !niSelected ? 'min-h-[450px]' : ''
              }`}
            >
              {/* Modal Header */}
              <div className={`flex justify-between items-center px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
                <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 shadow-[0_0_15px_var(--chip-glow-warning)]`}>
                  <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>
                    {showManualMode ? "Manual Entry" : "Food Search"}
                  </span>
                </div>
                <button onClick={closeModal} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}>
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
                              <span className={TYPE.body.secondary}>{entry.food.cal} kcal • {entry.food.pro}g P per 100g</span>
                            </div>
                            <span className={`text-xs ${TEXT.disabled} ${FONT.body} ml-3 shrink-0 bg-[var(--surface-default)] px-2 py-1 ${RADIUS.sm} border ${BORDER.hairline}`}>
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
                                    className={`px-2.5 py-2 ${RADIUS.sm} text-xs ${FONT.body} uppercase tracking-wide border transition-all ${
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
                              <span className={`${FONT.body} text-xs uppercase tracking-[0.15em] ${COLOR.warning.textMuted}`}>CALCULATED NUTRITION</span>
                              <span className={`text-xs ${TEXT.disabled} ${FONT.body}`}>
                                {(() => {
                                  const q = typeof niQty === "string" ? parseFloat(niQty) : niQty;
                                  const safeQ = isNaN(q) || q <= 0 ? 1 : q;
                                  const uLabel = niUnit === "serving" ? (safeQ === 1 ? "serving" : "servings") : niUnit === "piece" ? (safeQ === 1 ? "piece" : "pieces") : niUnit;
                                  if (niUnit === "g" || niUnit === "kg") return `${safeQ} ${uLabel}`;
                                  const hasValidGram = niPreview.grams > 0 && ((niUnit === "serving" && !!niSelected?.gramsPerServing && niSelected.gramsPerServing > 0) || (niUnit === "piece" && !!niSelected?.gramsPerPiece && niSelected.gramsPerPiece > 0));
                                  return hasValidGram ? `${safeQ} ${uLabel} • ~${Math.round(niPreview.grams)} g` : `${safeQ} ${uLabel}`;
                                })()}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                              {[
                                { label: "Calories", value: niPreview && !isNaN(niPreview.calories) && isFinite(niPreview.calories) ? `${Math.round(niPreview.calories)}` : "—", unit: "kcal", color: TEXT.primary },
                                { label: "Protein", value: niPreview && !isNaN(niPreview.protein) && isFinite(niPreview.protein) ? `${formatScore(niPreview.protein)}` : "—", unit: "g", color: COLOR.success.text },
                                { label: "Carbs", value: niPreview && !isNaN(niPreview.carbs) && isFinite(niPreview.carbs) ? `${formatScore(niPreview.carbs)}` : "—", unit: "g", color: COLOR.intelligence.text },
                                { label: "Fat", value: niPreview && !isNaN(niPreview.fat) && isFinite(niPreview.fat) ? `${formatScore(niPreview.fat)}` : "—", unit: "g", color: COLOR.warning.text },
                              ].map((m) => (
                                <div key={m.label} className={`flex flex-col items-center gap-0.5 bg-[var(--recessed-chip)] ${RADIUS.md} py-2.5 px-1`}>
                                  <span className={`text-base font-light leading-none ${m.color}`}>{m.value}</span>
                                  <span className={`text-xs ${TEXT.disabled} ${FONT.body} uppercase`}>{m.unit}</span>
                                  <span className={`text-xs ${TEXT.disabled} ${FONT.body} uppercase tracking-wider mt-0.5`}>{m.label}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Add Food button */}
                        <button
                          onClick={handleNiAdd}
                          disabled={!niPreview || addingNi}
                          className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}
                        >
                          {addingNi ? "Adding…" : "Add Food"}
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
                    maxLength={FOOD_NAME_MAX}
                    placeholder="Enter food name"
                    onChange={(e) => setMealName(e.target.value)}
                    className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body}`}
                  />

                  <div className="grid grid-cols-2 gap-4">
                     <div>
                       <label className={`text-xs ${COLOR.warning.text} ${FONT.body} uppercase tracking-widest`}>Calories</label>
                       <NumericInput
                         min="0"
                         max={MANUAL_MAX_CALORIES}
                         value={calories}
                         placeholder="Calories"
                         onChange={(val) => { setCalories(val); setFoodFormError(null); }}
                         className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body} mt-2`}
                       />
                     </div>
                     <div>
                       <label className={`text-xs ${COLOR.warning.text} ${FONT.body} uppercase tracking-widest`}>Protein (g)</label>
                       <NumericInput
                         min="0"
                         max={MANUAL_MAX_MACRO_GRAMS}
                          allowDecimals={true}
                         value={protein}
                         placeholder="Protein (g)"
                         onChange={(val) => { setProtein(val); setFoodFormError(null); }}
                         className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body} mt-2`}
                       />
                     </div>
                     <div>
                       <label className={`text-xs ${COLOR.warning.text} ${FONT.body} uppercase tracking-widest`}>Carbs (g)</label>
                       <NumericInput
                         min="0"
                         max={MANUAL_MAX_MACRO_GRAMS}
                          allowDecimals={true}
                         value={carbs}
                         placeholder="Carbs (g)"
                         onChange={(val) => { setCarbs(val); setFoodFormError(null); }}
                         className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body} mt-2`}
                       />
                     </div>
                     <div>
                       <label className={`text-xs ${COLOR.warning.text} ${FONT.body} uppercase tracking-widest`}>Fats (g)</label>
                       <NumericInput
                         min="0"
                         max={MANUAL_MAX_MACRO_GRAMS}
                          allowDecimals={true}
                         value={fats}
                         placeholder="Fat (g)"
                         onChange={(val) => { setFats(val); setFoodFormError(null); }}
                         className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--focus-border)] transition-all ${FONT.body} mt-2`}
                       />
                     </div>
                  </div>

                  {foodFormError && (
                    <div
                      role="alert"
                      className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} ${FONT.body}`}
                    >
                      {foodFormError}
                    </div>
                  )}

                  <button
                    onClick={handleSave}
                    disabled={savingFood}
                    className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}
                  >
                    {savingFood ? "Saving…" : "Save Changes"}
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
                        className={`w-full py-3 ${RADIUS.md} ${COLOR.success.solid} ${COLOR.success.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest font-semibold transition-all border ${COLOR.success.border}`}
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
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => setShowSleepModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 group`}
            >
              <div className={`absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-accent)] to-[var(--card-sheen-accent)] pointer-events-none ${CARD_RADIUS}`} />
              <div className={`flex justify-between items-center relative z-10 pb-4 border-b ${BORDER.hairline}`}>
                <span className={SECTION_BADGE_CLASS}>
                  Log Sleep
                </span>
                <button onClick={() => setShowSleepModal(false)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className={`text-xs ${COLOR.intelligence.text}/80 ${FONT.body} uppercase tracking-widest`}>Duration</label>
                <div className="flex gap-4">
                  <div className="flex-1 space-y-1">
                    <span className={TYPE.label}>Hours</span>
                    <NumericInput
                      min="0" max="16"
                      value={sleepHours}
                      onChange={(val) => { setSleepHours(val); setSleepFormError(null); }}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-light outline-none focus:border-[var(--color-intelligence-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className={TYPE.label}>Minutes</span>
                    <NumericInput
                      min="0" max="59"
                      value={sleepMinutes}
                      onChange={(val) => { setSleepMinutes(val); setSleepFormError(null); }}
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

              {sleepFormError && (
                <div
                  role="alert"
                  className={`relative z-10 p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} ${FONT.body}`}
                >
                  {sleepFormError}
                </div>
              )}

              <button
                onClick={handleSaveSleep}
                disabled={savingSleep}
                className={`w-full py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold mt-2 relative z-10 border ${COLOR.intelligence.border} disabled:opacity-40 disabled:pointer-events-none`}
              >
                {savingSleep ? "Saving…" : "Save Record"}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Weight Modal */}
      <AnimatePresence>
        {showWeightModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => setShowWeightModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 group`}
            >
              <div className={`absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-success)] to-[var(--card-sheen-success)] pointer-events-none ${CARD_RADIUS}`} />
              <div className={`flex justify-between items-center relative z-10 pb-4 border-b ${BORDER.hairline}`}>
                <span className={SECTION_BADGE_CLASS}>
                  Log Bodyweight
                </span>
                <button onClick={() => setShowWeightModal(false)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                {/* Label + bounds follow answers.weightUnit; handleSaveWeight converts
                    back to kg before writing, so storage stays canonical. */}
                <label className={`text-xs ${COLOR.success.text}/80 ${FONT.body} uppercase tracking-widest`}>
                  Weight ({weightUnitLabel})
                </label>
                <div className="flex gap-4">
                  <NumericInput
                    min={isLbs ? Math.ceil(MIN_WEIGHT_KG * LBS_PER_KG) : MIN_WEIGHT_KG}
                    max={isLbs ? Math.floor(MAX_WEIGHT_KG * LBS_PER_KG) : MAX_WEIGHT_KG}
                    allowDecimals={true}
                    value={weightValue}
                    onChange={(val) => { setWeightValue(val); setWeightFormError(null); }}
                    className={`w-full ${SURFACE.default} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-lg font-light outline-none focus:border-[var(--color-success-border)] transition-all ${FONT.body}`}
                  />
                </div>
                {isLbs && typeof weightValue === "number" && isFinite(weightValue) && (
                  <span className={`text-xs ${TEXT.disabled} ${FONT.body} tracking-wide`}>
                    Stored as {toCanonicalKg(weightValue).toFixed(1)} kg
                  </span>
                )}
              </div>

              {weightFormError && (
                <div
                  role="alert"
                  className={`relative z-10 p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} ${FONT.body}`}
                >
                  {weightFormError}
                </div>
              )}

              <button
                onClick={handleSaveWeight}
                disabled={savingWeight}
                className={`w-full py-3.5 ${COLOR.success.solid} ${COLOR.success.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold mt-2 relative z-10 border ${COLOR.success.border} disabled:opacity-40 disabled:pointer-events-none`}
              >
                {savingWeight ? "Saving…" : "Save Record"}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Barcode Scanner Viewport Modal */}
      <AnimatePresence>
        {isScanning && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-[var(--backdrop-scrim)]" />
            <div className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-4 items-center`}>
              <div className={`flex justify-between items-center w-full pb-4 border-b ${BORDER.hairline}`}>
                <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 self-start shadow-[0_0_15px_var(--chip-glow-warning)]`}>
                  <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>Scan Barcode</span>
                </div>
                <button
                  onClick={closeBarcodeScanner}
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}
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
                {cameraError
                  ? "The scanner can't reach your camera. You can still log this item by hand."
                  : scannerVisibility.showLoading
                  ? "Initializing camera preview..."
                  : "Align barcode inside the frame to scan"}
              </div>

              {/* A denied/unavailable camera is a dead end unless we offer the same
                  escape hatch the "Product Not Found" and "Lookup Timeout" states do. */}
              {cameraError && (
                <button
                  onClick={() => {
                    // Deliberately NOT closeBarcodeScanner(): that consumes
                    // flowLaunchedRef and navigates straight back to /nutrition.
                    // Hand the flow over to the food modal instead, which consumes
                    // the ref itself via closeModal() when the user is done.
                    setIsScanning(false);
                    setCameraError(null);
                    setShowManualMode(true);
                    setShowModal(true);
                  }}
                  className={`w-full py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
                >
                  Manual Entry
                </button>
              )}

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
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-[var(--backdrop-scrim)]" />
            <div className={`relative z-[110] w-full max-w-xs bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col items-center justify-center gap-5`}>
              <div className={`w-10 h-10 border-2 ${BORDER.default} border-t-[var(--color-intelligence)] ${RADIUS.full} animate-spin`} />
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
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => { setLookupTimedOut(false); closeBarcodeScanner(); }}
            />
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-5 items-center text-center`}
            >
              <div className={`w-full flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                <span className={SECTION_BADGE_CLASS}>
                  Lookup Timeout
                </span>
                <button onClick={() => { setLookupTimedOut(false); closeBarcodeScanner(); }} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}>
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
                  // showManualMode is what actually reveals the manual form; without
                  // it this button labelled "Manual Entry" dropped the user into Food
                  // Search instead.
                  onClick={() => { setLookupTimedOut(false); setShowManualMode(true); setShowModal(true); }}
                  className={`w-full py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
                >
                  Manual Entry
                </button>
                <button
                  onClick={() => { setLookupTimedOut(false); closeBarcodeScanner(); }}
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
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={closeScannedProduct}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6`}
            >
              <div className={`flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                <span className={SECTION_BADGE_CLASS}>
                  Product Scanned
                </span>
                <button
                  onClick={closeScannedProduct}
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3 shrink-0`}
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
                      value: scannedPreview && scannedPreview.calories !== null && !isNaN(scannedPreview.calories) && isFinite(scannedPreview.calories) ? Math.round(scannedPreview.calories) : "—",
                      unit: "kcal",
                      color: TEXT.primary
                    },
                    {
                      label: "Protein",
                      value: scannedPreview && scannedPreview.protein !== null && !isNaN(scannedPreview.protein) && isFinite(scannedPreview.protein) ? formatScore(scannedPreview.protein) : "—",
                      unit: "g",
                      color: COLOR.success.text
                    },
                    {
                      label: "Carbs",
                      value: scannedPreview && scannedPreview.carbs !== null && !isNaN(scannedPreview.carbs) && isFinite(scannedPreview.carbs) ? formatScore(scannedPreview.carbs) : "—",
                      unit: "g",
                      color: COLOR.intelligence.text
                    },
                    {
                      label: "Fat",
                      value: scannedPreview && scannedPreview.fat !== null && !isNaN(scannedPreview.fat) && isFinite(scannedPreview.fat) ? formatScore(scannedPreview.fat) : "—",
                      unit: "g",
                      color: COLOR.warning.text
                    },
                  ].map((m) => (
                    <div key={m.label} className={`flex flex-col items-center gap-0.5 bg-[var(--recessed-chip)] ${RADIUS.md} py-2 px-1`}>
                      <span className={`text-sm font-light leading-none ${m.color}`}>{m.value}</span>
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} uppercase mt-1`}>{m.unit}</span>
                      <span className={`text-xs ${TEXT.disabled} ${FONT.body} uppercase tracking-wider mt-0.5`}>{m.label}</span>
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
                        className={`px-2.5 py-2 ${RADIUS.sm} text-xs ${FONT.body} uppercase tracking-wide border transition-all ${
                          scannedUnit === u
                            ? `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text}`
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
                  disabled={!!scannedProduct.nutritionUnavailable || loggingScanned}
                  onClick={handleLogScannedProduct}
                  className={`w-full py-3.5 text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold disabled:opacity-40 disabled:pointer-events-none ${
                    scannedProduct.nutritionUnavailable
                      ? `${COLOR.neutral.solid} ${TEXT.disabled} cursor-not-allowed border ${BORDER.hairline}`
                      : `${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white`
                  }`}
                >
                  {loggingScanned ? "Logging…" : "Log Item"}
                </button>
                <button
                  onClick={closeScannedProduct}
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
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => { setProductNotFound(false); closeBarcodeScanner(); }}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border-default)] ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 items-center text-center`}
            >
              <div className={`w-full flex justify-between items-center pb-4 border-b ${BORDER.hairline}`}>
                <span className={SECTION_BADGE_CLASS}>
                  Product Not Found
                </span>
                <button onClick={() => { setProductNotFound(false); closeBarcodeScanner(); }} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}>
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
                    setShowManualMode(true);
                    setShowModal(true);
                  }}
                  className={`w-full py-3.5 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold`}
                >
                  Manual Entry
                </button>
                <button
                  onClick={() => { setProductNotFound(false); closeBarcodeScanner(); }}
                  className={`w-full py-3.5 bg-transparent hover:bg-[var(--surface-default)] ${TEXT.tertiary} hover:${TEXT.primary} text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${BORDER.hairline}`}
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* -- MEAL TEMPLATES MANAGER -- fixed inset-0 z-[100] backdrop / z-[110] panel, management screen for saved templates -- */}
      <AnimatePresence>
        {showTemplatesManager && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={closeTemplatesManager}
            />
            <motion.div
              initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border ${BORDER.default} ${CARD_RADIUS} shadow-[var(--shadow-raised)] flex flex-col overflow-hidden max-h-[90vh]`}
            >
              {/* Header */}
              <div className={`flex justify-between items-center px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
                <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 self-start shadow-[0_0_15px_var(--chip-glow-warning)]`}>
                  <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>Meal Templates</span>
                </div>
                <button onClick={closeTemplatesManager} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3`}>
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
                  className={`flex gap-2 w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}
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
                                <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>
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
                                    className={`text-xs ${FONT.body} uppercase tracking-wide font-semibold ${COLOR.danger.text} hover:text-[var(--color-danger-hover)] transition-colors`}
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

      {/* -- MEAL TEMPLATE PREVIEW -- fixed inset-0 z-[100] backdrop / z-[110] panel, opened from the Templates Manager -- */}
      <AnimatePresence>
        {templatePreviewVisible && activeTemplate && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => { setTemplatePreviewVisible(false); setActiveTemplate(null); }}
            />
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative z-[110] w-full max-w-sm bg-[var(--bg-surface)] border ${BORDER.default} ${CARD_RADIUS} shadow-[var(--shadow-raised)] flex flex-col overflow-hidden max-h-[90vh]`}
            >
              {/* Preview header */}
              <div className={`flex justify-between items-center px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
                <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 self-start shadow-[0_0_15px_var(--chip-glow-warning)]`}>
                  <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
                  <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>Meal Template</span>
                </div>
                <button
                  onClick={() => { setTemplatePreviewVisible(false); setActiveTemplate(null); }}
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-3 shrink-0`}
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
                        <span className={`text-xs ${TEXT.disabled} ${FONT.body}`}>{item.qty}{item.unit}</span>
                      </div>
                      <div className="flex items-center gap-3 ml-3 shrink-0">
                        <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>{ni.calories} kcal</span>
                        <span className={`text-xs ${COLOR.success.text} ${FONT.body}`}>{ni.protein}g P</span>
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
                          <span className={`text-xs ${TEXT.disabled} ${FONT.body} uppercase`}>{m.label}</span>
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
                  className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}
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
            className={`fixed left-1/2 -translate-x-1/2 z-[110] flex items-center gap-2 bg-[var(--bg-surface)] border ${BORDER.default} ${RADIUS.full} px-5 py-3 shadow-[var(--shadow-raised)]`}
          >
            <Check className={`w-3.5 h-3.5 ${COLOR.success.text} shrink-0`} />
            <span className={`text-xs ${FONT.body} ${TEXT.primary} tracking-wide`}>Meal Logged</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
