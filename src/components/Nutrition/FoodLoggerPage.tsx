/**
 * FoodLoggerPage — Dedicated full-page Nutrition workspace.
 * Accessible from /nutrition/food-logger with back navigation to /nutrition.
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ChevronLeft,
  Zap,
  ScanBarcode,
  PenLine,
  Check,
  Trash2,
  UtensilsCrossed,
  Clock,
  X
} from "lucide-react";
import type { OnboardingAnswers, FoodLog, NIFood, ActiveProtocol, SubscriptionState } from "../../types";
import { calcNI } from "../../utils/niHelpers";
import { RecentFoodEntry, RecentFoodUnit, loadRecentFoods, saveRecentFood } from "../../utils/recentFoods";
import { NISearchBox } from "../NISearchBox";
import { NumericInput } from "../NumericInput";
import {
  getDailyNutritionTotals,
  computeCalorieTargetStatus,
  isProteinOnTarget,
} from "../../utils/nutritionCalculators";
import { formatScore } from "../../utils/formatters";
import {
  hasAcknowledgedBarcodeBeta,
  setBarcodeBetaAcknowledged,
  FOOD_LOG_LIMITS,
} from "../../utils/storageSync";
import { isPremiumAccess } from "../../utils/subscription";
import { getCachedPaidEntitlementVerification } from "../../utils/revenuecat";
import { BarcodeScannerWorkspace, isBarcodeLookupUnavailable } from "./BarcodeScannerWorkspace";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, CARD_RADIUS, INPUT_RADIUS } from "../../styles/radii";
import { FONT, TYPE, NUMERIC } from "../../styles/typography";
import { LAYOUT } from "../../styles/spacing";
import { badge } from "../../styles/badges";
import { button } from "../../styles/buttons";
import { BACKDROP } from "../../styles/elevation";
import { SectionHeading } from "../SectionHeading";
import { AmbientPageGlow } from "../AmbientPageGlow";
import { useBackHandler } from "../../utils/backButtonRegistry";
import { LEGAL_ROUTES } from "../../config/legal";

const FOOD_NAME_MAX = 60;
const EASE = [0.16, 1, 0.3, 1] as const;

const createFoodLogId = () => `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

/** Non-blocking sanity check for manual entry calorie vs macro mismatch. */
export function isManualMacroCalorieMismatch(
  calories: number,
  protein: number,
  carbs: number,
  fats: number
): boolean {
  const expected = 4 * protein + 4 * carbs + 9 * fats;
  if (calories <= 0 && (protein > 0 || carbs > 0 || fats > 0)) return true;
  if (calories <= 0 && expected <= 0) return false;
  return Math.abs(calories - expected) > Math.max(50, calories * 0.25);
}

interface FoodLoggerPageProps {
  answers?: OnboardingAnswers;
  biomechanics?: ActiveProtocol;
  foodLogs?: FoodLog[];
  onAddFoodLog: (log: FoodLog) => Promise<boolean> | void;
  onDeleteFoodLog?: (id: string) => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  subscriptionState?: SubscriptionState | null;
  onNavigateToVaelorPlus?: () => void;
  initialMode?: "search" | "barcode" | "manual";
}

export function FoodLoggerPage({
  answers: _answers,
  biomechanics,
  foodLogs = [],
  onAddFoodLog,
  onDeleteFoodLog,
  onScroll,
  subscriptionState,
  onNavigateToVaelorPlus,
  initialMode = "search",
}: FoodLoggerPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isPreview = import.meta.env.DEV && location.pathname.startsWith('/preview-');
  const basePath = isPreview ? '/preview-' : '/';

  const isVaelorPlus = isPremiumAccess(subscriptionState, undefined, getCachedPaidEntitlementVerification());

  // Mode: "search" | "barcode" | "manual"
  const [activeMode, setActiveMode] = useState<"search" | "barcode" | "manual">(initialMode);
  const [confirmDeleteFoodId, setConfirmDeleteFoodId] = useState<string | null>(null);

  // Track active feedback timers so they clear cleanly on unmount
  const timersRef = useRef<number[]>([]);
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.length = 0;
    };
  }, []);
  const scheduleTimeout = (cb: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      cb();
    }, ms);
    timersRef.current.push(id);
  };

  // Time-aware adherence day tracking
  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  // Today's logged meals and totals via canonical calculation helper
  const { todayMeals, todayCalories, todayMacros } = useMemo(() => {
    return getDailyNutritionTotals(foodLogs, currentTime);
  }, [foodLogs, currentTime]);

  // Target values from ActiveProtocol (no fabricated defaults)
  const targetCalories = Math.round(biomechanics?.targetCalories ?? 0);
  const targetProteinGrams = Math.round(biomechanics?.macros?.protein.grams ?? 0);
  const calorieStatus = computeCalorieTargetStatus(todayCalories, targetCalories);
  const proteinMet = isProteinOnTarget(todayMacros.protein, targetProteinGrams);
  const calorieDelta = targetCalories - todayCalories;
  const calorieBalanceText =
    targetCalories <= 0
      ? "--"
      : calorieDelta === 0
      ? "On target"
      : calorieDelta < 0
      ? `+${Math.abs(calorieDelta).toLocaleString()} kcal over`
      : `${calorieDelta.toLocaleString()} kcal left`;

  // ── Database Search State ──────────────────────────────────────────────────
  const [niSelected, setNiSelected] = useState<NIFood | null>(null);
  const [niQty, setNiQty] = useState<number | "">(100);
  const [niUnit, setNiUnit] = useState<RecentFoodUnit>("g");
  const niSearchRef = useRef<HTMLDivElement>(null);
  const [niSearchActive, setNiSearchActive] = useState(false);
  const [addingNi, setAddingNi] = useState(false);
  const [searchLogError, setSearchLogError] = useState<string | null>(null);
  const isAddingNiRef = useRef(false);
  const [searchLogSuccess, setSearchLogSuccess] = useState(false);

  const closeSelectedFood = () => {
    setNiSelected(null);
    setNiQty(100);
    setNiUnit("g");
  };

  // Android Back dismisses the quantity-picker panel (niSelected) if open.
  useBackHandler(!!niSelected, closeSelectedFood);

  // Recents
  const [recentFoods, setRecentFoods] = useState<RecentFoodEntry[]>(() => loadRecentFoods() ?? []);
  const loadingFromRecentRef = useRef(false);

  // Auto-reset qty when unit changes (handles "kg" explicitly)
  useEffect(() => {
    if (loadingFromRecentRef.current) return;
    if (niUnit === "g" || niUnit === "ml") setNiQty(100);
    else if (niUnit === "kg") setNiQty(1);
    else if (niUnit === "piece" || niUnit === "serving") setNiQty(1);
  }, [niUnit]);

  // Reset unit and qty on food selection
  useEffect(() => {
    if (niSelected) {
      if (loadingFromRecentRef.current) {
        loadingFromRecentRef.current = false;
        return;
      }
      setNiUnit("g");
      setNiQty(100);
    }
  }, [niSelected]);

  const niQtyNum = typeof niQty === "number" ? niQty : 0;
  const niQtyInvalid = niQty !== "" && niQtyNum <= 0;
  const niMaxQty = niUnit === "kg" ? 20 : niUnit === "g" || niUnit === "ml" ? 5000 : 100;

  const niPreview = useMemo(() => {
    if (!niSelected || niQtyNum <= 0 || !Number.isFinite(niQtyNum)) return null;
    return calcNI(niSelected, niQtyNum, niUnit);
  }, [niSelected, niQtyNum, niUnit]);

  const handleSelectRecentFood = (entry: RecentFoodEntry) => {
    loadingFromRecentRef.current = true;
    setNiSelected(entry.food);
    setNiUnit(entry.lastUnit);
    setNiQty(entry.lastQty);
    setActiveMode("search");
  };

  const handleAddNiFood = async () => {
    if (isAddingNiRef.current || searchLogSuccess) return;
    if (!niSelected || !niPreview || niQtyNum <= 0) return;

    if (
      niPreview.calories > FOOD_LOG_LIMITS.MAX_CALORIES ||
      niPreview.protein > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS ||
      niPreview.carbs > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS ||
      niPreview.fat > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS
    ) {
      setSearchLogError(
        `Entry exceeds maximum supported limits (${FOOD_LOG_LIMITS.MAX_CALORIES.toLocaleString()} kcal or ${FOOD_LOG_LIMITS.MAX_MACRO_GRAMS.toLocaleString()} g per macro).`
      );
      return;
    }

    isAddingNiRef.current = true;
    setAddingNi(true);
    setSearchLogError(null);

    const label = `${niSelected.name} (${niQtyNum}${niUnit})`;
    const now = Date.now();
    setCurrentTime(now);
    const result = await onAddFoodLog({
      id: createFoodLogId(),
      name: label,
      calories: Math.round(niPreview.calories),
      protein: Math.round(niPreview.protein * 10) / 10,
      carbs: Math.round(niPreview.carbs * 10) / 10,
      fats: Math.round(niPreview.fat * 10) / 10,
      timestamp: now,
    });

    if (result === false) {
      setSearchLogError(
        "Could not save food entry. Check health data consent in Profile ▸ Settings, your daily logging limit, or device storage."
      );
      isAddingNiRef.current = false;
      setAddingNi(false);
      return;
    }

    saveRecentFood(niSelected, niQtyNum, niUnit);
    setRecentFoods(loadRecentFoods() ?? []);
    setSearchLogSuccess(true);

    scheduleTimeout(() => {
      setSearchLogSuccess(false);
      isAddingNiRef.current = false;
      setAddingNi(false);
      setNiSelected(null);
      setNiQty(100);
      setNiUnit("g");
      setNiSearchActive(false);
    }, 900);
  };

  // ── Manual Entry State ────────────────────────────────────────────────────
  const [manualName, setManualName] = useState("");
  const [manualCalories, setManualCalories] = useState<number | "">("");
  const [manualProtein, setManualProtein] = useState<number | "">("");
  const [manualCarbs, setManualCarbs] = useState<number | "">("");
  const [manualFats, setManualFats] = useState<number | "">("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [savingManual, setSavingManual] = useState(false);
  const [manualLogSuccess, setManualLogSuccess] = useState(false);

  const manualCalNum = typeof manualCalories === "number" ? manualCalories : 0;
  const manualProNum = typeof manualProtein === "number" ? manualProtein : 0;
  const manualCarbNum = typeof manualCarbs === "number" ? manualCarbs : 0;
  const manualFatNum = typeof manualFats === "number" ? manualFats : 0;
  const manualHasAnyValue = manualCalNum > 0 || manualProNum > 0 || manualCarbNum > 0 || manualFatNum > 0;
  const manualMacroExpected = Math.round(4 * manualProNum + 4 * manualCarbNum + 9 * manualFatNum);
  const manualMacroMismatch =
    manualHasAnyValue &&
    isManualMacroCalorieMismatch(manualCalNum, manualProNum, manualCarbNum, manualFatNum);

  const handleSaveManual = async () => {
    if (!manualName.trim()) {
      setManualError("Please enter a food or meal name.");
      return;
    }

    if (!manualHasAnyValue) {
      setManualError("Enter at least one nutritional value.");
      return;
    }

    if (
      manualCalNum > FOOD_LOG_LIMITS.MAX_CALORIES ||
      manualProNum > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS ||
      manualCarbNum > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS ||
      manualFatNum > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS
    ) {
      setManualError(
        `Entry exceeds maximum supported limits (${FOOD_LOG_LIMITS.MAX_CALORIES.toLocaleString()} kcal or ${FOOD_LOG_LIMITS.MAX_MACRO_GRAMS.toLocaleString()} g per macro).`
      );
      return;
    }

    setSavingManual(true);
    const now = Date.now();
    setCurrentTime(now);
    const result = await onAddFoodLog({
      id: createFoodLogId(),
      name: manualName.trim(),
      calories: Math.round(manualCalNum),
      protein: Math.round(manualProNum * 10) / 10,
      carbs: Math.round(manualCarbNum * 10) / 10,
      fats: Math.round(manualFatNum * 10) / 10,
      timestamp: now,
    });

    if (result === false) {
      setManualError(
        "Could not save meal. Check health data consent in Profile ▸ Settings, your daily logging limit, or device storage."
      );
      setSavingManual(false);
      return;
    }

    setManualLogSuccess(true);
    scheduleTimeout(() => {
      setManualLogSuccess(false);
      setSavingManual(false);
      setManualName("");
      setManualCalories("");
      setManualProtein("");
      setManualCarbs("");
      setManualFats("");
      setManualError(null);
    }, 800);
  };

  // ── Barcode Scanner State ─────────────────────────────────────────────────
  const [showBetaModal, setShowBetaModal] = useState(false);

  // Android Back & Escape close handlers for open dialogs
  useBackHandler(showBetaModal, () => setShowBetaModal(false));
  useBackHandler(!!niSelected && !showBetaModal, closeSelectedFood);
  useEffect(() => {
    if (!niSelected && !showBetaModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showBetaModal) setShowBetaModal(false);
      else if (niSelected) closeSelectedFood();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [niSelected, showBetaModal]);

  const handleOpenBarcode = () => {
    if (!isBarcodeLookupUnavailable() && !hasAcknowledgedBarcodeBeta()) {
      setShowBetaModal(true);
    } else {
      setActiveMode("barcode");
    }
  };

  const handleBackToNutrition = () => {
    navigate(`${basePath}nutrition`);
  };

  return (
    <div
      className={`@container w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative`}
      onScroll={onScroll}
    >
      <AmbientPageGlow variant="nutrition" />

      <div
        className={`${LAYOUT.screenGutter} space-y-6 relative z-10 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full`}
        style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      >

        {/* ── Page Title & Summary ── */}
        <div className="pt-2 pb-1 space-y-1.5">
          <div className="flex items-center gap-2 -ml-2">
            <button
              type="button"
              onClick={handleBackToNutrition}
              className={`p-2 ${RADIUS.md} ${TEXT.secondary} hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 transition-all shrink-0`}
              aria-label="Back to Nutrition"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h1 className={`${TYPE.heading.title} sm:text-3xl`}>
              Food Logger
            </h1>
          </div>
          <p className={TYPE.body.secondary}>
            Log meals from the verified database, barcode scan, or manual entry.
          </p>
        </div>

        {/* ── Mode Switching Tabs ── */}
        <div className={`flex items-center gap-1.5 p-1 ${RADIUS.lg} ${SURFACE.subtle} border ${BORDER.hairline}`}>
          <button
            type="button"
            onClick={() => setActiveMode("search")}
            className={`flex-1 py-2.5 px-2 ${RADIUS.md} flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] whitespace-nowrap transition-all ${
              activeMode === "search"
                ? `${COLOR.warning.tint} ${COLOR.warning.text} border ${COLOR.warning.border} shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`
                : `border border-transparent ${TEXT.tertiary} hover:text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]`
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>Search</span>
          </button>

          <button
            type="button"
            onClick={handleOpenBarcode}
            className={`flex-1 py-2.5 px-2 ${RADIUS.md} flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] whitespace-nowrap transition-all ${
              activeMode === "barcode"
                ? `${COLOR.warning.tint} ${COLOR.warning.text} border ${COLOR.warning.border} shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`
                : `border border-transparent ${TEXT.tertiary} hover:text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]`
            }`}
          >
            <ScanBarcode className="w-3.5 h-3.5 shrink-0" />
            <span>Barcode</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode("manual")}
            className={`flex-1 py-2.5 px-2 ${RADIUS.md} flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-[0.06em] whitespace-nowrap transition-all ${
              activeMode === "manual"
                ? `${COLOR.warning.tint} ${COLOR.warning.text} border ${COLOR.warning.border} shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`
                : `border border-transparent ${TEXT.tertiary} hover:text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]`
            }`}
          >
            <PenLine className="w-3.5 h-3.5 shrink-0" />
            <span>Manual</span>
          </button>
        </div>

        {/* ── MAIN WORKSPACE SECTION ── */}

        {/* 1. Search Database View */}
        {activeMode === "search" && (
          <div className="flex flex-col gap-5">
            {/* Search Input Box */}
            <div className="flex flex-col gap-2">
              <SectionHeading asTitle variant="neutral">Search Verified Food Database</SectionHeading>
              <NISearchBox
                onSelect={setNiSelected}
                niSelected={niSelected}
                onSearchActiveChange={setNiSearchActive}
                niSearchRef={niSearchRef}
                autoFocus={false}
                onManualEntry={() => setActiveMode("manual")}
              />
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => navigate(LEGAL_ROUTES.dataSources)}
                  className={`text-xs ${TEXT.disabled} hover:text-[var(--text-secondary)] underline underline-offset-2 transition-colors`}
                >
                  Data Sources &amp; Licensing
                </button>
              </div>
            </div>

            {/* ── Selected Food Modal (Upper-Half Viewport Overlay) ── */}
            <AnimatePresence>
              {niSelected && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="selected-food-modal-title"
                  className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
                  style={{
                    paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))",
                  }}
                >
                  {/* Dim Backdrop Scrim */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    onClick={closeSelectedFood}
                    className={`fixed inset-0 ${BACKDROP.scrim} backdrop-blur-xs`}
                    aria-hidden="true"
                  />

                  {/* Modal Dialog Card (Anchored to upper half of viewport for mobile keyboard clearance) */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -10 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className={`relative w-full max-w-lg ${BACKGROUND.surface} border ${COLOR.warning.border} ${CARD_RADIUS} p-4 sm:p-5 flex flex-col gap-3.5 sm:gap-4 z-10 my-0 max-h-[calc(100dvh-2rem)] overflow-y-auto`}
                  >
                    {/* Modal Header */}
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex flex-col min-w-0 pr-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`${TYPE.label} ${COLOR.warning.text}`}>Selected Food</span>
                          {niSelected.category && (
                            <span className={badge("neutral")}>
                              {niSelected.category}
                            </span>
                          )}
                        </div>
                        <h3
                          id="selected-food-modal-title"
                          className={`${TYPE.heading.section} mt-1 line-clamp-2 break-words`}
                          title={niSelected.name}
                        >
                          {niSelected.name}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={closeSelectedFood}
                        className={`p-2 ${TEXT.tertiary} hover:text-[var(--text-primary)] ${RADIUS.md} hover:bg-[var(--surface-hover)] active:scale-95 transition-all shrink-0`}
                        aria-label="Close modal"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Quantity & Unit Row */}
                    <div className="grid grid-cols-2 gap-3 items-end">
                      <div className="flex flex-col gap-1">
                        <label htmlFor="ni-food-qty" className={TYPE.label}>Quantity</label>
                        <NumericInput
                          id="ni-food-qty"
                          aria-label="Quantity"
                          allowDecimals
                          min="0"
                          max={niMaxQty}
                          value={niQty}
                          placeholder={niUnit === "g" || niUnit === "ml" ? "100" : "1"}
                          onChange={(val) => setNiQty(val)}
                          className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-3 py-2 ${TEXT.primary} text-sm font-semibold tabular-nums outline-none focus:border-[var(--color-warning-border)] transition-all ${FONT.body}`}
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className={TYPE.label}>Unit</label>
                        <div className="flex gap-1.5">
                          {(["g", "ml", "kg", "serving", "piece"] as const)
                            .filter((u) => {
                              if (u === "g") return true;
                              if (u === "ml") return niUnit === "ml";
                              if (u === "kg") return niUnit === "kg";
                              if (u === "serving") return !!(niSelected?.gramsPerServing && niSelected.gramsPerServing > 0);
                              if (u === "piece") return !!(niSelected?.gramsPerPiece && niSelected.gramsPerPiece > 0);
                              return false;
                            })
                            .map((u) => (
                              <button
                                key={u}
                                type="button"
                                onClick={() => setNiUnit(u)}
                                className={`flex-1 py-2 px-2 ${RADIUS.md} text-xs ${FONT.body} uppercase tracking-[0.06em] font-semibold border transition-all ${
                                  niUnit === u
                                    ? `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text} shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`
                                    : `${SURFACE.subtle} ${BORDER.default} ${TEXT.disabled} hover:text-[var(--text-secondary)]`
                                }`}
                              >
                                {u}
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>

                    {niQtyInvalid && (
                      <p className={`text-xs ${COLOR.danger.text}`}>
                        Enter a quantity greater than 0.
                      </p>
                    )}

                    {/* ── Calculated Nutrition Values ── */}
                    {niPreview && (
                      <div className={`${CARD_RADIUS} bg-[var(--recessed-chip)] border ${BORDER.hairline} p-3 sm:p-3.5 flex flex-col gap-2`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`${TYPE.label} ${COLOR.warning.textMuted}`}>Calculated Nutrition</span>
                          <span className={`text-xs ${TEXT.tertiary} font-medium tabular-nums`}>
                            {Math.round(niPreview.grams)}g equiv.
                          </span>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          {/* Calories */}
                          <div className={`flex flex-col items-center justify-center px-1 py-2 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                            <span className={`${NUMERIC.compact} !text-base sm:!text-lg`}>
                              {Math.round(niPreview.calories)}
                            </span>
                            <span className={`text-xs font-medium ${TEXT.tertiary} mt-1`}>kcal</span>
                          </div>

                          {/* Protein */}
                          <div className={`flex flex-col items-center justify-center px-1 py-2 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                            <span className={`${NUMERIC.compact} !text-base sm:!text-lg ${COLOR.success.text}`}>
                              {formatScore(niPreview.protein)}
                            </span>
                            <span className={`text-xs font-medium ${COLOR.success.text} mt-1`}>Prot</span>
                          </div>

                          {/* Carbs */}
                          <div className={`flex flex-col items-center justify-center px-1 py-2 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                            <span className={`${NUMERIC.compact} !text-base sm:!text-lg ${COLOR.intelligence.text}`}>
                              {formatScore(niPreview.carbs)}
                            </span>
                            <span className={`text-xs font-medium ${COLOR.intelligence.text} mt-1`}>Carb</span>
                          </div>

                          {/* Fat */}
                          <div className={`flex flex-col items-center justify-center px-1 py-2 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                            <span className={`${NUMERIC.compact} !text-base sm:!text-lg ${COLOR.warning.text}`}>
                              {formatScore(niPreview.fat)}
                            </span>
                            <span className={`text-xs font-medium ${COLOR.warning.text} mt-1`}>Fat</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {searchLogError && (
                      <div
                        role="alert"
                        className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} leading-relaxed`}
                      >
                        {searchLogError}
                      </div>
                    )}

                    {/* Action Buttons: Cancel and Log Food */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={closeSelectedFood}
                        disabled={addingNi}
                        className={`${button("secondary", "md")} uppercase tracking-[0.06em]`}
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handleAddNiFood}
                        disabled={!niPreview || addingNi}
                        className={`flex-1 ${button("primary", "md")} text-xs uppercase tracking-[0.08em]`}
                      >
                        {searchLogSuccess ? (
                          <span className="inline-flex items-center gap-2">
                            <Check className="w-4 h-4" /> Food Logged!
                          </span>
                        ) : addingNi ? (
                          "Logging..."
                        ) : (
                          "Log Food to Today"
                        )}
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* Recently Logged Foods Chips */}
            {recentFoods.length > 0 && !niSelected && !niSearchActive && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <SectionHeading asTitle variant="neutral">Quick-Add Recent Foods</SectionHeading>
                  <span className={`text-xs ${TEXT.tertiary}`}>Tap to configure</span>
                </div>
                <div className="grid grid-cols-1 @[600px]:grid-cols-2 gap-2">
                  {recentFoods.slice(0, 6).map((entry) => (
                    <button
                      key={entry.food.name}
                      type="button"
                      onClick={() => handleSelectRecentFood(entry)}
                      className={`flex items-center justify-between p-3.5 ${RADIUS.md} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:border-[var(--border-strong)] text-left active:scale-[0.99] transition-all`}
                    >
                      <div className="flex flex-col gap-0.5 min-w-0 flex-1 pr-2">
                        <span className={`text-sm ${TEXT.primary} font-medium truncate`}>
                          {entry.food.name}
                        </span>
                        <span className={`text-xs ${TEXT.tertiary} tabular-nums`}>
                          {Math.round(entry.food.cal)} kcal · {Math.round(entry.food.pro)}g P per 100g
                        </span>
                      </div>
                      <span className={`${badge("neutral")} shrink-0 tabular-nums`}>
                        {entry.lastQty}{entry.lastUnit}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. Barcode Scanner View */}
        {activeMode === "barcode" && (
          <BarcodeScannerWorkspace
            isOpen={true}
            onClose={() => setActiveMode("search")}
            onSwitchToManual={() => setActiveMode("manual")}
            onAddFoodLog={onAddFoodLog}
            isVaelorPlus={isVaelorPlus}
            onNavigateToVaelorPlus={onNavigateToVaelorPlus}
          />
        )}

        {/* 3. Manual Entry View */}
        {activeMode === "manual" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-6 flex flex-col gap-4`}
          >
            <div className="flex flex-col gap-1">
              <span className={TYPE.label}>Custom Food or Meal</span>
              <h3 className={TYPE.subheading}>
                Manual Nutritional Entry
              </h3>
              <p className={TYPE.body.secondary}>
                Directly enter calories and macronutrients for homemade or off-menu foods.
              </p>
            </div>

            <div className="flex flex-col gap-1.5 pt-1">
              <label htmlFor="manual-food-name" className={TYPE.label}>Food or Meal Name</label>
              <input
                id="manual-food-name"
                type="text"
                value={manualName}
                maxLength={FOOD_NAME_MAX}
                placeholder="e.g. Grandma's Lasagna"
                onChange={(e) => { setManualName(e.target.value); setManualError(null); }}
                className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:border-[var(--color-warning-border)] transition-all ${FONT.body}`}
              />
            </div>

            <div className="grid grid-cols-2 @[480px]:grid-cols-4 gap-3">
              <div>
                <label htmlFor="manual-calories" className={`text-xs ${COLOR.warning.text} uppercase tracking-wider font-semibold`}>Calories</label>
                <NumericInput
                  id="manual-calories"
                  aria-label="Calories"
                  min="0"
                  max={FOOD_LOG_LIMITS.MANUAL_MAX_CALORIES}
                  value={manualCalories}
                  placeholder="kcal"
                  onChange={(val) => { setManualCalories(val); setManualError(null); }}
                  className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-3 py-2.5 ${TEXT.primary} text-base font-semibold outline-none focus:border-[var(--color-warning-border)] transition-all mt-1.5`}
                />
              </div>

              <div>
                <label htmlFor="manual-protein" className={`text-xs ${COLOR.success.text} uppercase tracking-wider font-semibold`}>Protein (g)</label>
                <NumericInput
                  id="manual-protein"
                  aria-label="Protein in grams"
                  min="0"
                  max={FOOD_LOG_LIMITS.MANUAL_MAX_MACRO_GRAMS}
                  allowDecimals={true}
                  value={manualProtein}
                  placeholder="g"
                  onChange={(val) => { setManualProtein(val); setManualError(null); }}
                  className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-3 py-2.5 ${TEXT.primary} text-base font-semibold outline-none focus:border-[var(--color-warning-border)] transition-all mt-1.5`}
                />
              </div>

              <div>
                <label htmlFor="manual-carbs" className={`text-xs ${COLOR.intelligence.text} uppercase tracking-wider font-semibold`}>Carbs (g)</label>
                <NumericInput
                  id="manual-carbs"
                  aria-label="Carbohydrates in grams"
                  min="0"
                  max={FOOD_LOG_LIMITS.MANUAL_MAX_MACRO_GRAMS}
                  allowDecimals={true}
                  value={manualCarbs}
                  placeholder="g"
                  onChange={(val) => { setManualCarbs(val); setManualError(null); }}
                  className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-3 py-2.5 ${TEXT.primary} text-base font-semibold outline-none focus:border-[var(--color-warning-border)] transition-all mt-1.5`}
                />
              </div>

              <div>
                <label htmlFor="manual-fats" className={`text-xs ${COLOR.warning.text} uppercase tracking-wider font-semibold`}>Fats (g)</label>
                <NumericInput
                  id="manual-fats"
                  aria-label="Fats in grams"
                  min="0"
                  max={FOOD_LOG_LIMITS.MANUAL_MAX_MACRO_GRAMS}
                  allowDecimals={true}
                  value={manualFats}
                  placeholder="g"
                  onChange={(val) => { setManualFats(val); setManualError(null); }}
                  className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-3 py-2.5 ${TEXT.primary} text-base font-semibold outline-none focus:border-[var(--color-warning-border)] transition-all mt-1.5`}
                />
              </div>
            </div>

            {manualMacroMismatch && (
              <div className={`p-3 ${COLOR.warning.tint} border ${COLOR.warning.border} ${RADIUS.md} text-xs ${COLOR.warning.text} tabular-nums`}>
                Calories ({Math.round(manualCalNum)} kcal) differ from macro estimate ({manualMacroExpected} kcal). You can still log if verified from a label.
              </div>
            )}

            {manualError && (
              <div className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
                {manualError}
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveManual}
              disabled={savingManual}
              className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-[0.08em] mt-2`}
            >
              {manualLogSuccess ? (
                <span className="inline-flex items-center gap-2">
                  <Check className="w-4 h-4" /> Meal Logged!
                </span>
              ) : savingManual ? (
                "Saving Meal..."
              ) : (
                "Log Manual Meal"
              )}
            </button>
          </motion.div>
        )}

        {/* ── TODAY'S LOGGED MEALS SECTION ── */}
        <div className={`flex flex-col gap-3 pt-4 border-t ${BORDER.hairline}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SectionHeading asTitle variant="neutral">
                Today's Logged Meals
              </SectionHeading>
              {todayMeals.length > 0 && (
                <span className={`${badge("neutral")} tabular-nums`}>
                  {todayMeals.length}
                </span>
              )}
              {targetProteinGrams > 0 && proteinMet && (
                <span className={badge("success")}>Protein Met</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className={`text-xs font-semibold tabular-nums ${
                calorieStatus === "over"
                  ? COLOR.warning.text
                  : calorieStatus === "on_target"
                  ? COLOR.success.text
                  : TEXT.primary
              }`}>
                {todayCalories.toLocaleString()}
                <span className={NUMERIC.unit}>
                  {targetCalories > 0 ? `/ ${targetCalories.toLocaleString()} kcal` : "kcal"}
                </span>
              </span>
              {targetCalories > 0 && (
                <span className={`${badge(
                  calorieStatus === "over"
                    ? "warning"
                    : calorieStatus === "on_target"
                    ? "success"
                    : "neutral"
                )} tabular-nums`}>
                  {calorieBalanceText}
                </span>
              )}
            </div>
          </div>

          {todayMeals.length === 0 ? (
            <div className={`p-8 ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col items-center justify-center text-center gap-2`}>
              <UtensilsCrossed className={`w-6 h-6 ${TEXT.disabled}`} />
              <p className={`text-sm font-medium ${TEXT.secondary}`}>
                No meals logged today yet
              </p>
              <p className={`${TYPE.body.secondary} max-w-xs`}>
                Search the database, scan a barcode, or enter calories above to start tracking today's nutrition.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {todayMeals.map((log) => (
                <div
                  key={log.id}
                  className={`p-4 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col gap-2 relative overflow-hidden group hover:bg-[var(--surface-hover)] transition-all`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <span className={`text-sm font-semibold ${TEXT.primary} block truncate`}>
                        {log.name}
                      </span>
                      <span className={`text-xs ${TEXT.tertiary} inline-flex items-center gap-1 tabular-nums`}>
                        <Clock className="w-3 h-3" />
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`${NUMERIC.compact} !text-sm sm:!text-base ${TEXT.primary}`}>
                        {Math.round(log.calories)}
                        <span className={NUMERIC.unit}>kcal</span>
                      </span>
                      {onDeleteFoodLog && (
                        confirmDeleteFoodId === log.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFoodId(null)}
                              className={`${button("secondary", "sm")} !h-8 !px-2.5`}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteFoodLog(log.id);
                                setConfirmDeleteFoodId(null);
                              }}
                              className={`${button("danger", "sm")} !h-8 !px-2.5 ${COLOR.danger.tint}`}
                            >
                              Delete
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFoodId(log.id)}
                            className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -my-2 ${TEXT.disabled} hover:text-[var(--color-danger-text)] active:scale-90 transition-all`}
                            aria-label={`Delete ${log.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className={`text-xs pt-2 border-t ${BORDER.hairline} flex items-center justify-between font-medium tabular-nums`}>
                    <span className={COLOR.success.text}>P: {Math.round(log.protein)}g</span>
                    <span className={COLOR.intelligence.text}>C: {Math.round(log.carbs)}g</span>
                    <span className={COLOR.warning.text}>F: {Math.round(log.fats)}g</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      {/* Barcode Beta Notice Modal */}
      <AnimatePresence>
        {showBetaModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="barcode-beta-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`fixed inset-0 ${BACKDROP.scrim} backdrop-blur-xs`}
              onClick={() => setShowBetaModal(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={`relative w-full max-w-sm ${BACKGROUND.surface} border ${COLOR.warning.border} ${CARD_RADIUS} p-6 flex flex-col gap-4 z-10`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                  <ScanBarcode className={`w-4 h-4 ${COLOR.warning.text}`} />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span id="barcode-beta-modal-title" className={TYPE.subheading}>Barcode Scanner</span>
                    <span className={badge("warning")}>BETA</span>
                  </div>
                  <span className={TYPE.body.secondary}>First-Use Notice</span>
                </div>
              </div>

              <p className={TYPE.body.secondary}>
                Barcode lookup is currently restricted to independently verified nutrition records and is unavailable for unverified packaged foods. Use Search or Manual entry for unverified items.
              </p>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBetaModal(false)}
                  className={`flex-1 ${button("secondary", "md")}`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBarcodeBetaAcknowledged();
                    setShowBetaModal(false);
                    setActiveMode("barcode");
                  }}
                  className={`flex-1 ${button("primary", "md")}`}
                >
                  Continue
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
