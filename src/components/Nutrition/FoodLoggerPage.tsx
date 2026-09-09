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
  Flame,
  RotateCcw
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
import { BarcodeScannerWorkspace } from "./BarcodeScannerWorkspace";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, CARD_RADIUS, INPUT_RADIUS } from "../../styles/radii";
import { FONT, TYPE } from "../../styles/typography";
import { LAYOUT } from "../../styles/spacing";
import { button } from "../../styles/buttons";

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
  const isPreview = location.pathname.startsWith('/preview-');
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
  const { todayMeals, todayCalories, todayMacros } = useMemo(() => {
    return getDailyNutritionTotals(foodLogs, currentTime);
  }, [foodLogs, currentTime]);

  // Target values from ActiveProtocol
  const targetCalories = biomechanics?.targetCalories || 2400;
  const targetProteinGrams = biomechanics?.macros?.protein.grams || 160;
  const targetCarbsGrams = biomechanics?.macros?.carbs.grams || 240;
  const targetFatsGrams = biomechanics?.macros?.fats.grams || 65;

  const caloriesRemaining = targetCalories - todayCalories;

  // ── Database Search State ──────────────────────────────────────────────────
  const [niSelected, setNiSelected] = useState<NIFood | null>(null);
  const [niQty, setNiQty] = useState<number | string>(100);
  const [niUnit, setNiUnit] = useState<"g" | "kg" | "serving" | "piece">("g");
  const niSearchRef = useRef<HTMLDivElement>(null);
  const [niSearchActive, setNiSearchActive] = useState(false);
  const [addingNi, setAddingNi] = useState(false);
  const isAddingNiRef = useRef(false);
  const [showLogSuccess, setShowLogSuccess] = useState(false);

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
    if (!hasAcknowledgedBarcodeBeta()) {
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
      {/* ── Top Navigation Header ── */}
      <div className={`${LAYOUT.screenGutter} pt-3 pb-4 border-b ${BORDER.hairline} bg-[var(--bg-canvas)]/80 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between`}>
        <button
          type="button"
          onClick={handleBackToNutrition}
          className={`inline-flex items-center gap-1.5 py-1.5 px-2.5 -ml-2 ${RADIUS.md} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] active:scale-95 transition-all`}
          aria-label="Back to Nutrition"
        >
          <ChevronLeft className="w-5 h-5 shrink-0" />
          <span className={`text-xs font-semibold uppercase tracking-[0.08em] ${FONT.body}`}>
            Nutrition
          </span>
        </button>

        {/* Status Pill */}
        <div className={`inline-flex items-center gap-2 px-3 py-1 ${RADIUS.full} ${SURFACE.subtle} border ${BORDER.hairline}`}>
          <Flame className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
          <span className={`text-xs font-medium ${caloriesRemaining >= 0 ? TEXT.secondary : COLOR.warning.text}`}>
            {caloriesRemaining >= 0
              ? `${caloriesRemaining.toLocaleString()} kcal left`
              : `${Math.abs(caloriesRemaining).toLocaleString()} kcal over`}
          </span>
        </div>
      </div>

      <div className={`${LAYOUT.screenGutter} pt-4 flex flex-col gap-6 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full`}>

        {/* ── Page Title & Summary ── */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className={`${TYPE.label} ${COLOR.warning.text}`}>Nutrition Workspace</span>
          </div>
          <h1 className={`${FONT.display} text-3xl font-bold tracking-tight ${TEXT.primary}`}>
            Food Logger
          </h1>
          <p className={`text-sm ${TEXT.secondary}`}>
            Log meals from the verified database, barcode scan, or manual entry.
          </p>
        </div>

        {/* ── Daily Nutrition Hero Stat Bar ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 relative overflow-hidden shadow-lg`}
        >
          <div className="flex flex-col @[600px]:flex-row @[600px]:items-center justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
            <div className="flex flex-col gap-0.5">
              <span className={TYPE.label}>Today's Energy Balance</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className={`${FONT.display} text-4xl font-bold tracking-tight ${TEXT.primary}`}>
                  {todayCalories.toLocaleString()}
                </span>
                <span className={`text-sm ${TEXT.tertiary}`}>
                  / {targetCalories.toLocaleString()} kcal target
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start @[600px]:self-auto">
              <div className={`px-3 py-1.5 ${RADIUS.md} ${caloriesRemaining >= 0 ? COLOR.success.tint : COLOR.warning.tint} border ${caloriesRemaining >= 0 ? COLOR.success.border : COLOR.warning.border} flex flex-col`}>
                <span className={`text-[10px] uppercase tracking-wider font-semibold ${caloriesRemaining >= 0 ? COLOR.success.text : COLOR.warning.text}`}>
                  {caloriesRemaining >= 0 ? "Remaining" : "Surplus"}
                </span>
                <span className={`text-sm font-bold ${caloriesRemaining >= 0 ? COLOR.success.text : COLOR.warning.text}`}>
                  {Math.abs(caloriesRemaining).toLocaleString()} kcal
                </span>
              </div>
            </div>
          </div>

          {/* Macro Progress Bars */}
          <div className="grid grid-cols-3 gap-3 pt-4">
            {/* Protein */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className={`font-semibold ${COLOR.success.text}`}>Protein</span>
                <span className={TEXT.secondary}>{Math.round(todayMacros.protein)}g / {targetProteinGrams}g</span>
              </div>
              <div className={`h-2 ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
                <div
                  className={`h-full ${COLOR.success.solid} ${RADIUS.full} transition-all duration-500`}
                  style={{ width: `${Math.min(100, Math.round((todayMacros.protein / (targetProteinGrams || 1)) * 100))}%` }}
                />
              </div>
            </div>

            {/* Carbs */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className={`font-semibold ${COLOR.intelligence.text}`}>Carbs</span>
                <span className={TEXT.secondary}>{Math.round(todayMacros.carbs)}g / {targetCarbsGrams}g</span>
              </div>
              <div className={`h-2 ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
                <div
                  className={`h-full ${COLOR.intelligence.solid} ${RADIUS.full} transition-all duration-500`}
                  style={{ width: `${Math.min(100, Math.round((todayMacros.carbs / (targetCarbsGrams || 1)) * 100))}%` }}
                />
              </div>
            </div>

            {/* Fats */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className={`font-semibold ${COLOR.warning.text}`}>Fats</span>
                <span className={TEXT.secondary}>{Math.round(todayMacros.fats)}g / {targetFatsGrams}g</span>
              </div>
              <div className={`h-2 ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
                <div
                  className={`h-full ${COLOR.warning.solid} ${RADIUS.full} transition-all duration-500`}
                  style={{ width: `${Math.min(100, Math.round((todayMacros.fats / (targetFatsGrams || 1)) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── Mode Switching Tabs ── */}
        <div className={`flex items-center gap-1.5 p-1.5 ${RADIUS.lg} ${SURFACE.subtle} border ${BORDER.hairline}`}>
          <button
            type="button"
            onClick={() => setActiveMode("search")}
            className={`flex-1 py-2.5 px-3 ${RADIUS.md} flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider transition-all ${
              activeMode === "search"
                ? `${BACKGROUND.canvas} ${TEXT.primary} shadow-sm border ${BORDER.default}`
                : `${TEXT.tertiary} hover:${TEXT.secondary}`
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
                ? `${BACKGROUND.canvas} ${TEXT.primary} shadow-sm border ${BORDER.default}`
                : `${TEXT.tertiary} hover:${TEXT.secondary}`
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
                ? `${BACKGROUND.canvas} ${TEXT.primary} shadow-sm border ${BORDER.default}`
                : `${TEXT.tertiary} hover:${TEXT.secondary}`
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
              <span className={TYPE.label}>Search Verified Food Database</span>
              <NISearchBox
                onSelect={setNiSelected}
                niSelected={niSelected}
                onSearchActiveChange={setNiSearchActive}
                niSearchRef={niSearchRef}
                autoFocus={false}
              />
            </div>

            {/* Selected Food Detail Card */}
            <AnimatePresence>
              {niSelected && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, y: 8 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className={`${CARD_RADIUS} ${SURFACE.default} border-2 ${COLOR.warning.border} p-5 flex flex-col gap-4 shadow-xl relative overflow-hidden`}
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex flex-col">
                      <span className={`${TYPE.label} ${COLOR.warning.text}`}>Selected Food</span>
                      <h3 className={`${FONT.display} text-lg font-bold ${TEXT.primary} mt-0.5`}>
                        {niSelected.name}
                      </h3>
                      <span className={TYPE.body.secondary}>
                        Base: {niSelected.cal} kcal · {niSelected.pro}g P · {niSelected.carb}g C · {niSelected.fat}g F per 100g
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setNiSelected(null)}
                      className={`p-1.5 ${TEXT.tertiary} hover:${TEXT.primary} ${RADIUS.md} hover:bg-[var(--surface-hover)] transition-all`}
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Quantity & Unit Row */}
                  <div className="grid grid-cols-1 @[480px]:grid-cols-2 gap-3 items-end">
                    <div className="flex flex-col gap-1.5">
                      <label className={TYPE.label}>Quantity</label>
                      <input
                        type="number"
                        step="any"
                        value={niQty}
                        placeholder="Enter amount"
                        onChange={(e) => setNiQty(e.target.value)}
                        onFocus={(e) => e.target.select()}
                        className={`w-full ${SURFACE.subtle} border ${BORDER.default} ${INPUT_RADIUS} px-4 py-3 ${TEXT.primary} text-base font-semibold outline-none focus:border-[var(--color-warning-border)] transition-all ${FONT.body}`}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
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
                              className={`flex-1 py-3 px-2 ${RADIUS.md} text-xs ${FONT.body} uppercase tracking-wider font-semibold border transition-all ${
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

                  {/* ── BOLD, PROMINENT NUTRITION VALUES ── */}
                  {niPreview && (
                    <div className={`${CARD_RADIUS} bg-[var(--recessed-chip)] border ${BORDER.hairline} p-4 flex flex-col gap-3`}>
                      <div className="flex items-center justify-between">
                        <span className={`${TYPE.label} ${COLOR.warning.textMuted}`}>Calculated Nutrition</span>
                        <span className={`text-xs ${TEXT.tertiary} font-medium`}>
                          {Math.round(niPreview.grams)}g equivalent
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        {/* Calories - Visual Dominance */}
                        <div className={`col-span-1 flex flex-col items-center justify-center p-3 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                          <span className={`${FONT.display} text-2xl @[480px]:text-3xl font-bold ${TEXT.primary} leading-none`}>
                            {Math.round(niPreview.calories)}
                          </span>
                          <span className={`text-xs uppercase tracking-wider font-bold ${TEXT.tertiary} mt-1`}>kcal</span>
                        </div>

                        {/* Protein */}
                        <div className={`col-span-1 flex flex-col items-center justify-center p-3 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                          <span className={`${FONT.display} text-xl @[480px]:text-2xl font-bold ${COLOR.success.text} leading-none`}>
                            {formatScore(niPreview.protein)}
                          </span>
                          <span className={`text-xs uppercase tracking-wider font-bold ${COLOR.success.text} mt-1`}>Protein (g)</span>
                        </div>

                        {/* Carbs */}
                        <div className={`col-span-1 flex flex-col items-center justify-center p-3 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                          <span className={`${FONT.display} text-xl @[480px]:text-2xl font-bold ${COLOR.intelligence.text} leading-none`}>
                            {formatScore(niPreview.carbs)}
                          </span>
                          <span className={`text-xs uppercase tracking-wider font-bold ${COLOR.intelligence.text} mt-1`}>Carbs (g)</span>
                        </div>

                        {/* Fat */}
                        <div className={`col-span-1 flex flex-col items-center justify-center p-3 ${RADIUS.md} ${SURFACE.default} border ${BORDER.hairline}`}>
                          <span className={`${FONT.display} text-xl @[480px]:text-2xl font-bold ${COLOR.warning.text} leading-none`}>
                            {formatScore(niPreview.fat)}
                          </span>
                          <span className={`text-xs uppercase tracking-wider font-bold ${COLOR.warning.text} mt-1`}>Fats (g)</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Add Food Button */}
                  <button
                    type="button"
                    onClick={handleAddNiFood}
                    disabled={!niPreview || addingNi}
                    className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest font-semibold py-3.5 shadow-lg relative overflow-hidden`}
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
                </motion.div>
              )}
            </AnimatePresence>

            {/* Recently Logged Foods Chips */}
            {recentFoods.length > 0 && !niSelected && !niSearchActive && (
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className={TYPE.label}>Quick-Add Recent Foods</span>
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
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className={`w-4 h-4 ${TEXT.tertiary}`} />
              <h2 className={`${FONT.display} text-lg font-semibold ${TEXT.primary}`}>
                Today's Logged Meals
              </h2>
              {todayMeals.length > 0 && (
                <span className={`text-xs font-bold px-2 py-0.5 ${RADIUS.full} ${COLOR.success.tint} ${COLOR.success.text} border ${COLOR.success.border}`}>
                  {todayMeals.length}
                </span>
              )}
            </div>

            {todayMeals.length > 0 && (
              <span className={`text-xs font-semibold ${TEXT.primary}`}>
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
              className="fixed inset-0 bg-black/80 backdrop-blur-xs"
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
              className={`relative w-full max-w-sm ${SURFACE.default} border ${COLOR.warning.border} ${CARD_RADIUS} p-6 shadow-2xl flex flex-col gap-4 z-10`}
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
                Barcode Scanner is currently under beta testing. Product coverage depends on OpenFoodFacts records.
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
                  className={`flex-1 py-2.5 text-xs ${FONT.body} uppercase tracking-wider text-black bg-[var(--color-warning-text)] hover:brightness-110 ${RADIUS.md} transition-all font-semibold`}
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
