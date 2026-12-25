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
import { RecentFoodEntry, loadRecentFoods, saveRecentFood } from "../../utils/recentFoods";
import { NISearchBox } from "../NISearchBox";
import { NumericInput } from "../NumericInput";
import { getDailyNutritionTotals } from "../../utils/nutritionCalculations";
import { formatScore } from "../../utils/formatters";
import {
  hasAcknowledgedBarcodeBeta,
  setBarcodeBetaAcknowledged
} from "../../utils/storageSync";
import { isPremiumAccess } from "../../utils/subscription";
import { getCachedPaidEntitlementVerification } from "../../utils/revenuecat";
import { BarcodeScannerWorkspace, isBarcodeLookupUnavailable } from "./BarcodeScannerWorkspace";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, CARD_RADIUS, INPUT_RADIUS } from "../../styles/radii";
import { FONT, TYPE } from "../../styles/typography";
import { LAYOUT } from "../../styles/spacing";
import { button } from "../../styles/buttons";
import { BACKDROP } from "../../styles/elevation";
import { SectionHeading } from "../SectionHeading";
import { useBackHandler } from "../../utils/backButtonRegistry";
import { LEGAL_ROUTES } from "../../config/legal";

const FOOD_NAME_MAX = 60;
const MANUAL_MAX_CALORIES = 5000;
const MANUAL_MAX_MACRO_GRAMS = 500;
const EASE = [0.16, 1, 0.3, 1] as const;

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
  biomechanics: _biomechanics,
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

  // Time-aware adherence day tracking
  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  // Today's logged meals and totals via canonical calculation helper
  const { todayMeals, todayCalories } = useMemo(() => {
    return getDailyNutritionTotals(foodLogs, currentTime);
  }, [foodLogs, currentTime]);

  // ── Database Search State ──────────────────────────────────────────────────
  const [niSelected, setNiSelected] = useState<NIFood | null>(null);
  const [niQty, setNiQty] = useState<number | string>(100);
  const [niUnit, setNiUnit] = useState<"g" | "kg" | "serving" | "piece">("g");
  const niSearchRef = useRef<HTMLDivElement>(null);
  const [niSearchActive, setNiSearchActive] = useState(false);
  const [addingNi, setAddingNi] = useState(false);
  const isAddingNiRef = useRef(false);
  const [showLogSuccess, setShowLogSuccess] = useState(false);

  // Android Back dismisses the quantity-picker panel (niSelected) if open.
  useBackHandler(!!niSelected, () => {
    setNiSelected(null);
    setNiQty(100);
    setNiUnit("g");
  });

  // Recents
  const [recentFoods, setRecentFoods] = useState<RecentFoodEntry[]>(() => loadRecentFoods() ?? []);
  const loadingFromRecentRef = useRef(false);

  // Auto-reset qty when unit changes
  useEffect(() => {
    if (loadingFromRecentRef.current) return;
    if (niUnit === "g") setNiQty(100);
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

  const niPreview = useMemo(() => {
    if (!niSelected) return null;
    const qty = typeof niQty === "string" ? parseFloat(niQty) : niQty;
    if (!qty || isNaN(qty) || qty <= 0) return null;
    return calcNI(niSelected, qty, niUnit);
  }, [niSelected, niQty, niUnit]);

  const handleSelectRecentFood = (entry: RecentFoodEntry) => {
    loadingFromRecentRef.current = true;
    setNiSelected(entry.food);
    setNiUnit(entry.lastUnit);
    setNiQty(entry.lastQty);
    setActiveMode("search");
  };

  const handleAddNiFood = async () => {
    if (isAddingNiRef.current || showLogSuccess) return;
    if (!niSelected || !niPreview) return;
    const qty = typeof niQty === "string" ? parseFloat(niQty) : niQty;
    if (!qty || isNaN(qty) || qty <= 0) return;

    isAddingNiRef.current = true;
    setAddingNi(true);

    const label = `${niSelected.name} (${qty}${niUnit})`;
    const result = await onAddFoodLog({
      id: Date.now().toString(),
      name: label,
      calories: Math.round(niPreview.calories),
      protein: Math.round(niPreview.protein * 10) / 10,
      carbs: Math.round(niPreview.carbs * 10) / 10,
      fats: Math.round(niPreview.fat * 10) / 10,
      timestamp: Date.now(),
    });

    if (result === false) {
      isAddingNiRef.current = false;
      setAddingNi(false);
      return;
    }

    saveRecentFood(niSelected, qty, niUnit);
    setRecentFoods(loadRecentFoods() ?? []);
    setShowLogSuccess(true);

    setTimeout(() => {
      setShowLogSuccess(false);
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

  const handleSaveManual = async () => {
    if (!manualName.trim()) {
      setManualError("Please enter a food or meal name.");
      return;
    }
    const cals = typeof manualCalories === "number" ? manualCalories : 0;
    const p = typeof manualProtein === "number" ? manualProtein : 0;
    const c = typeof manualCarbs === "number" ? manualCarbs : 0;
    const f = typeof manualFats === "number" ? manualFats : 0;

    if (cals <= 0 && p <= 0 && c <= 0 && f <= 0) {
      setManualError("Enter at least one nutritional value.");
      return;
    }

    setSavingManual(true);
    const result = await onAddFoodLog({
      id: Date.now().toString(),
      name: manualName.trim(),
      calories: Math.round(cals),
      protein: Math.round(p * 10) / 10,
      carbs: Math.round(c * 10) / 10,
      fats: Math.round(f * 10) / 10,
      timestamp: Date.now(),
    });

    if (result === false) {
      setSavingManual(false);
      return;
    }

    setShowLogSuccess(true);
    setTimeout(() => {
      setShowLogSuccess(false);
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
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body} relative`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
    >
      <div className={`${LAYOUT.screenGutter} pt-4 flex flex-col gap-6 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full`}>

        {/* ── Page Title & Summary ── */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className={`${TYPE.label} ${COLOR.warning.text}`}>Nutrition Workspace</span>
          </div>
          <div className="flex items-center gap-2 -ml-2.5">
            <button
              type="button"
              onClick={handleBackToNutrition}
              className={`p-2.5 ${RADIUS.md} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] active:scale-95 transition-all shrink-0`}
              aria-label="Back to Nutrition"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className={`${FONT.display} text-3xl font-bold tracking-tight ${TEXT.primary}`}>
              Food Logger
            </h1>
          </div>
          <p className={`text-sm ${TEXT.secondary}`}>
            Log meals from the verified database, barcode scan, or manual entry.
          </p>
        </div>

        {/* ── Mode Switching Tabs ── */}
        <div className={`flex items-center gap-1.5 p-1.5 ${RADIUS.lg} ${SURFACE.subtle} border ${BORDER.hairline}`}>
          <button
            type="button"
            onClick={() => setActiveMode("search")}
            className={`flex-1 py-2.5 px-3 ${RADIUS.md} flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider transition-all ${
              activeMode === "search"
                ? `bg-[var(--color-warning-tint)] text-[var(--color-warning-text)] border border-[var(--color-warning-border)] shadow-[0_0_14px_var(--icon-badge-glow-warning-soft)]`
                : `border border-transparent ${TEXT.tertiary} hover:${TEXT.secondary} hover:bg-[var(--surface-hover)]`
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${activeMode === "search" ? COLOR.warning.text : "currentColor"}`} />
            <span>Search Database</span>
          </button>

          <button
            type="button"
            onClick={handleOpenBarcode}
            className={`flex-1 py-2.5 px-3 ${RADIUS.md} flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider transition-all ${
              activeMode === "barcode"
                ? `bg-[var(--color-warning-tint)] text-[var(--color-warning-text)] border border-[var(--color-warning-border)] shadow-[0_0_14px_var(--icon-badge-glow-warning-soft)]`
                : `border border-transparent ${TEXT.tertiary} hover:${TEXT.secondary} hover:bg-[var(--surface-hover)]`
            }`}
          >
            <ScanBarcode className={`w-3.5 h-3.5 ${activeMode === "barcode" ? COLOR.warning.text : "currentColor"}`} />
            <span>Barcode</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode("manual")}
            className={`flex-1 py-2.5 px-3 ${RADIUS.md} flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider transition-all ${
              activeMode === "manual"
                ? `bg-[var(--color-warning-tint)] text-[var(--color-warning-text)] border border-[var(--color-warning-border)] shadow-[0_0_14px_var(--icon-badge-glow-warning-soft)]`
                : `border border-transparent ${TEXT.tertiary} hover:${TEXT.secondary} hover:bg-[var(--surface-hover)]`
            }`}
          >
            <PenLine className={`w-3.5 h-3.5 ${activeMode === "manual" ? COLOR.warning.text : "currentColor"}`} />
            <span>Manual</span>
          </button>
        </div>

        {/* ── MAIN WORKSPACE SECTION ── */}

        {/* 1. Search Database View */}
        {activeMode === "search" && (
          <div className="flex flex-col gap-5">
            {/* Search Input Box */}
            <div className="flex flex-col gap-2">
              <div>
                <SectionHeading variant="nutrition">Search Verified Food Database</SectionHeading>
              </div>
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
                  className={`text-[11px] ${TEXT.disabled} hover:${TEXT.secondary} underline underline-offset-2 transition-colors`}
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
                    onClick={() => setNiSelected(null)}
                    className={`fixed inset-0 ${BACKDROP.scrim} backdrop-blur-xs`}
                    aria-hidden="true"
                  />

                  {/* Modal Dialog Card (Anchored to upper half of viewport for mobile keyboard clearance) */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -10 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className={`relative w-full max-w-lg ${BACKGROUND.surface} border border-[var(--color-warning-border)] ${CARD_RADIUS} p-4 sm:p-5 flex flex-col gap-3.5 sm:gap-4 shadow-2xl z-10 my-0 max-h-[calc(100dvh-2rem)] overflow-y-auto`}
                  >
                    {/* Modal Header */}
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex flex-col min-w-0 pr-2">
                        <div className="flex items-center gap-2">
                          <span className={`${TYPE.label} ${COLOR.warning.text}`}>Selected Food</span>
                          {niSelected.category && (
                            <span className={`text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 ${RADIUS.full} ${SURFACE.subtle} ${BORDER.default} border ${TEXT.tertiary}`}>
                              {niSelected.category}
                            </span>
                          )}
                        </div>
                        <h3
                          id="selected-food-modal-title"
                          className={`${FONT.display} text-lg sm:text-xl font-bold ${TEXT.primary} mt-1 line-clamp-2 break-words`}
                          title={niSelected.name}
                        >
                          {niSelected.name}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => setNiSelected(null)}
                        className={`p-1.5 ${TEXT.tertiary} hover:${TEXT.primary} ${RADIUS.md} hover:bg-[var(--surface-hover)] active:scale-95 transition-all shrink-0`}
                        aria-label="Close modal"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Quantity & Unit Row */}
                    <div className="grid grid-cols-2 gap-3 items-end">
                      <div className="flex flex-col gap-1">
                        <label className={TYPE.label}>Quantity</label>
                        <input
                          type="number"
                          step="any"
                          value={niQty}
                          placeholder="100"
                          onChange={(e) => setNiQty(e.target.value)}
                          onFocus={(e) => e.target.select()}
                          className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-3 py-2 ${TEXT.primary} text-sm font-semibold outline-none focus:border-[var(--color-warning-border)] transition-all ${FONT.body}`}
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label className={TYPE.label}>Unit</label>
                        <div className="flex gap-1.5">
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
                                type="button"
                                onClick={() => setNiUnit(u)}
                                className={`flex-1 py-2 px-2 ${RADIUS.md} text-xs ${FONT.body} uppercase tracking-wider font-semibold border transition-all ${
                                  niUnit === u
                                    ? `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text} shadow-sm`
                                    : `bg-[var(--surface-subtle)] ${BORDER.default} ${TEXT.disabled} hover:${TEXT.secondary}`
                                }`}
                              >
                                {u}
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>

                    {/* ── Calculated Nutrition Values ── */}
                    {niPreview && (
                      <div className={`${CARD_RADIUS} bg-[var(--recessed-chip)] border ${BORDER.hairline} p-3 sm:p-3.5 flex flex-col gap-2`}>
                        <div className="flex items-center justify-between">
                          <span className={`${TYPE.label} ${COLOR.warning.textMuted}`}>Calculated Nutrition</span>
                          <span className={`text-[11px] ${TEXT.tertiary} font-medium`}>
                            {Math.round(niPreview.grams)}g equivalent
                          </span>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          {/* Calories */}
                          <div className={`col-span-1 flex flex-col items-center justify-center px-1 py-2 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                            <span className={`${FONT.display} text-base sm:text-lg font-bold ${TEXT.primary} leading-none`}>
                              {Math.round(niPreview.calories)}
                            </span>
                            <span className={`text-[9px] sm:text-[10px] uppercase tracking-wider font-semibold ${TEXT.tertiary} mt-1`}>kcal</span>
                          </div>

                          {/* Protein */}
                          <div className={`col-span-1 flex flex-col items-center justify-center px-1 py-2 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                            <span className={`${FONT.display} text-base sm:text-lg font-bold ${COLOR.success.text} leading-none`}>
                              {formatScore(niPreview.protein)}
                            </span>
                            <span className={`text-[9px] sm:text-[10px] uppercase tracking-wider font-semibold ${COLOR.success.text} mt-1`}>Protein</span>
                          </div>

                          {/* Carbs */}
                          <div className={`col-span-1 flex flex-col items-center justify-center px-1 py-2 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                            <span className={`${FONT.display} text-base sm:text-lg font-bold ${COLOR.intelligence.text} leading-none`}>
                              {formatScore(niPreview.carbs)}
                            </span>
                            <span className={`text-[9px] sm:text-[10px] uppercase tracking-wider font-semibold ${COLOR.intelligence.text} mt-1`}>Carbs</span>
                          </div>

                          {/* Fat */}
                          <div className={`col-span-1 flex flex-col items-center justify-center px-1 py-2 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                            <span className={`${FONT.display} text-base sm:text-lg font-bold ${COLOR.warning.text} leading-none`}>
                              {formatScore(niPreview.fat)}
                            </span>
                            <span className={`text-[9px] sm:text-[10px] uppercase tracking-wider font-semibold ${COLOR.warning.text} mt-1`}>Fats</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Action Buttons: Cancel and Log Food */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setNiSelected(null)}
                        disabled={addingNi}
                        className={`py-3 px-4 ${RADIUS.md} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] text-xs uppercase tracking-wider font-semibold transition-all`}
                      >
                        Cancel
                      </button>

                      <button
                        type="button"
                        onClick={handleAddNiFood}
                        disabled={!niPreview || addingNi}
                        className={`flex-1 ${button("primary", "lg")} text-xs uppercase tracking-widest font-semibold py-3 shadow-lg relative overflow-hidden`}
                      >
                        {showLogSuccess ? (
                          <span className="inline-flex items-center gap-2 text-white">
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
                  <SectionHeading variant="nutrition">Quick-Add Recent Foods</SectionHeading>
                  <span className={`text-xs ${TEXT.tertiary}`}>Tap to configure</span>
                </div>
                <div className="grid grid-cols-1 @[600px]:grid-cols-2 gap-2">
                  {recentFoods.slice(0, 6).map((entry, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleSelectRecentFood(entry)}
                      className={`flex items-center justify-between p-3.5 ${RADIUS.md} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} text-left active:scale-[0.99] transition-all`}
                    >
                      <div className="flex flex-col gap-0.5 min-w-0 flex-1 pr-2">
                        <span className={`text-sm ${TEXT.primary} font-medium truncate`}>
                          {entry.food.name}
                        </span>
                        <span className={`text-xs ${TEXT.tertiary}`}>
                          {entry.food.cal} kcal · {entry.food.pro}g P per 100g
                        </span>
                      </div>
                      <span className={`text-xs ${TEXT.secondary} shrink-0 px-2 py-1 ${RADIUS.sm} bg-[var(--surface-subtle)] border ${BORDER.hairline}`}>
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
            className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-6 flex flex-col gap-4 shadow-lg`}
          >
            <div className="flex flex-col gap-1">
              <span className={TYPE.label}>Custom Food or Meal</span>
              <h3 className={`${FONT.display} text-lg font-semibold ${TEXT.primary}`}>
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
                  max={MANUAL_MAX_CALORIES}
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
                  max={MANUAL_MAX_MACRO_GRAMS}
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
                  max={MANUAL_MAX_MACRO_GRAMS}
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
                  max={MANUAL_MAX_MACRO_GRAMS}
                  allowDecimals={true}
                  value={manualFats}
                  placeholder="g"
                  onChange={(val) => { setManualFats(val); setManualError(null); }}
                  className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-3 py-2.5 ${TEXT.primary} text-base font-semibold outline-none focus:border-[var(--color-warning-border)] transition-all mt-1.5`}
                />
              </div>
            </div>

            {manualError && (
              <div className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
                {manualError}
              </div>
            )}

            <button
              type="button"
              onClick={handleSaveManual}
              disabled={savingManual}
              className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest font-semibold py-3.5 mt-2`}
            >
              {showLogSuccess ? (
                <span className="inline-flex items-center gap-2 text-white">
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
        <div className="flex flex-col gap-3 pt-4 border-t border-[var(--border-hairline)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <SectionHeading variant="nutrition">
              <Clock className="w-3.5 h-3.5" />
              <span>Today's Logged Meals</span>
              {todayMeals.length > 0 && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 ${RADIUS.full} ${COLOR.success.tint} ${COLOR.success.text} border ${COLOR.success.border} ml-1`}>
                  {todayMeals.length}
                </span>
              )}
            </SectionHeading>

            {todayMeals.length > 0 && (
              <span className={`text-xs font-semibold ${TEXT.primary} shrink-0 ml-auto`}>
                {todayCalories.toLocaleString()} <span className="text-xs text-[var(--text-tertiary)]">kcal total</span>
              </span>
            )}
          </div>

          {todayMeals.length === 0 ? (
            <div className={`p-8 ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col items-center justify-center text-center gap-2`}>
              <UtensilsCrossed className={`w-6 h-6 ${TEXT.disabled}`} />
              <p className={`text-sm font-medium ${TEXT.secondary}`}>
                No meals logged today yet
              </p>
              <p className={`text-xs ${TEXT.tertiary} max-w-xs font-light`}>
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
                      <span className={`text-xs ${TEXT.tertiary}`}>
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`${FONT.display} text-sm font-bold ${COLOR.success.text}`}>
                        {Math.round(log.calories)} <span className="text-xs font-normal">kcal</span>
                      </span>
                      {onDeleteFoodLog && (
                        <button
                          type="button"
                          onClick={() => onDeleteFoodLog(log.id)}
                          className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -my-2 ${TEXT.disabled} hover:${COLOR.danger.text} active:scale-90 transition-all`}
                          aria-label={`Delete ${log.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={`text-xs ${TEXT.tertiary} pt-2 border-t ${BORDER.hairline} flex items-center justify-between font-medium`}>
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`fixed inset-0 ${BACKDROP.scrim} backdrop-blur-xs`}
              onClick={() => {
                setBarcodeBetaAcknowledged();
                setShowBetaModal(false);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={`relative w-full max-w-sm ${BACKGROUND.surface} border ${COLOR.warning.border} ${CARD_RADIUS} p-6 shadow-2xl flex flex-col gap-4 z-10`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                  <ScanBarcode className={`w-5 h-5 ${COLOR.warning.text}`} />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className={`text-base font-semibold ${TEXT.primary}`}>Barcode Scanner</span>
                    <span className={`text-xs font-bold tracking-widest uppercase px-1.5 py-0.5 ${RADIUS.full} ${COLOR.warning.tint} ${COLOR.warning.text} border ${COLOR.warning.border}`}>
                      BETA
                    </span>
                  </div>
                  <span className={`text-xs ${TEXT.secondary}`}>First-Use Notice</span>
                </div>
              </div>

              <p className={`text-xs ${TEXT.secondary} leading-relaxed font-light`}>
                Barcode lookup is currently restricted to independently verified nutrition records and is unavailable for unverified packaged foods.
              </p>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setBarcodeBetaAcknowledged();
                    setShowBetaModal(false);
                  }}
                  className={`flex-1 py-2.5 text-xs ${FONT.body} uppercase tracking-wider ${TEXT.tertiary} hover:${TEXT.primary} ${RADIUS.md} border ${BORDER.default} transition-all font-medium`}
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
