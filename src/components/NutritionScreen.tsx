/**
 * NutritionScreen — Nutrition Tab
 *
 * Navigation hub. Each action card triggers the matching flow inside
 * ProgressScreen via the onOpenFlow callback → MainAppScreen sets
 * pendingFlow → navigates to /progress → ProgressScreen opens the
 * requested modal on mount.
 */

import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Utensils, Zap, LayoutTemplate, ScanBarcode, PenLine, ChevronRight, X, Trash2, UtensilsCrossed } from "lucide-react";
import { FoodLog } from "../types";
import { isLogOnAdherenceDay } from "../utils/timeTracker";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { hasAcknowledgedBarcodeBeta, setBarcodeBetaAcknowledged } from "../utils/storageSync";

export type FoodFlow = "modal" | "barcode" | "templates" | "manual";

interface NutritionScreenProps {
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onOpenFlow?: (flow: FoodFlow) => void;
  foodLogs?: FoodLog[];
  onDeleteFoodLog?: (id: string) => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

const ACTIONS: {
  flow: FoodFlow;
  Icon: React.ElementType;
  title: string;
  subtitle: string;
  isBeta?: boolean;
}[] = [
  {
    flow: "modal",
    Icon: Zap,
    title: "Food Logging",
    subtitle: "Track meals in seconds",
  },
  {
    flow: "templates",
    Icon: LayoutTemplate,
    title: "Meal Templates",
    subtitle: "Save and reuse frequent meals",
  },
  {
    flow: "barcode",
    Icon: ScanBarcode,
    title: "Barcode Scanner",
    subtitle: "Log food instantly with barcode lookup",
    isBeta: true,
  },
  {
    flow: "manual",
    Icon: PenLine,
    title: "Manual Logging",
    subtitle: "Enter calories and macros manually",
  },
];

export function NutritionScreen({
  onScroll,
  onOpenFlow,
  foodLogs = [],
  onDeleteFoodLog,
}: NutritionScreenProps) {
  const [showBetaModal, setShowBetaModal] = useState(false);
  const [showTodayMealsModal, setShowTodayMealsModal] = useState(false);

  // Adherence-day clock tick — catches 4:30 AM rollover while screen is left open
  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 300000);
    return () => clearInterval(interval);
  }, []);

  const todayMeals = useMemo(() => {
    if (!foodLogs || foodLogs.length === 0) return [];
    return foodLogs
      .filter((log) => isLogOnAdherenceDay(log, currentTime))
      .sort((a, b) => b.timestamp - a.timestamp); // Newest first
  }, [foodLogs, currentTime]);

  const todayCalories = useMemo(() => {
    return todayMeals.reduce((sum, meal) => sum + meal.calories, 0);
  }, [todayMeals]);

  const todayMacros = useMemo(() => {
    return todayMeals.reduce(
      (acc, meal) => ({
        protein: acc.protein + meal.protein,
        carbs: acc.carbs + meal.carbs,
        fats: acc.fats + meal.fats,
      }),
      { protein: 0, carbs: 0, fats: 0 }
    );
  }, [todayMeals]);

  const handleActionClick = (flow: FoodFlow) => {
    if (flow === "barcode" && !hasAcknowledgedBarcodeBeta()) {
      setShowBetaModal(true);
    } else {
      onOpenFlow?.(flow);
    }
  };

  return (
    <div
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body}`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
    >
      {/* ── Header ── */}
      <div className={`${LAYOUT.screenGutter} pt-2 pb-6`}>
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className={`${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary} mb-2`}
        >
          Nutrition
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
          className={`text-sm ${TEXT.secondary} leading-relaxed`}
        >
          Log food, manage templates, and track your intake.
        </motion.p>
      </div>

      {/* ── Main content ── */}
      <div className={`${LAYOUT.screenGutter} pt-0 flex flex-col ${LAYOUT.stackGap} max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full`}>

        {/* ── Coming Soon hero card ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.12 }}
          className={`${CARD_RADIUS} border ${COLOR.warning.border} ${COLOR.warning.tint} ${LAYOUT.cardPadding} flex items-start gap-4`}
        >
          <div className={`w-11 h-11 ${RADIUS.md} bg-gradient-to-br from-[var(--color-warning-tint)] to-transparent border ${COLOR.warning.border} flex items-center justify-center shrink-0 shadow-[0_0_15px_var(--icon-badge-glow-warning-soft)]`}>
            <Utensils className={`w-5 h-5 ${COLOR.warning.text}`} />
          </div>
          <div className="flex flex-col gap-2 min-w-0 pt-0.5">
            <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>
              Nutrition Hub
            </span>
            <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
              All logged nutrition data automatically powers Progress analytics, Recovery insights, and Dashboard recommendations.
            </p>
          </div>
        </motion.div>

        {/* ── Today's Logged Meals Action Card ── */}
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.16 }}
          onClick={() => {
            setCurrentTime(Date.now());
            setShowTodayMealsModal(true);
          }}
          className={`flex items-center justify-between w-full ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} ${CARD_RADIUS} p-4 text-left active:scale-[0.985] transition-all duration-150`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.success.tint} border ${COLOR.success.border} flex items-center justify-center shrink-0 shadow-[0_0_12px_var(--chip-glow-success)]`}>
              <Utensils className={`w-5 h-5 ${COLOR.success.text}`} />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>
                  Today's Logged Meals
                </span>
                {todayMeals.length > 0 && (
                  <span className={`text-[10px] font-bold tracking-wider px-1.5 py-0.5 ${RADIUS.full} ${COLOR.success.tint} ${COLOR.success.text} border ${COLOR.success.border}`}>
                    {todayMeals.length}
                  </span>
                )}
              </div>
              <span className={`text-xs ${TEXT.tertiary} leading-snug`}>
                {todayMeals.length === 0
                  ? "No meals logged today yet"
                  : `${todayCalories.toLocaleString()} kcal total`}
              </span>
            </div>
          </div>
          <ChevronRight className={`w-4 h-4 ${TEXT.tertiary} shrink-0`} />
        </motion.button>

        {/* ── Action cards ── */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-end mb-2">
            <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 shadow-[0_0_15px_var(--chip-glow-warning)]`}>
              <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
              <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>
                Log Food
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-2">
          {ACTIONS.map((action, i) => (
            <motion.button
              key={action.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: 0.22 + i * 0.07 }}
              onClick={() => handleActionClick(action.flow)}
              className={`flex items-center gap-4 w-full ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} ${CARD_RADIUS} p-4 text-left active:scale-[0.985] transition-all duration-150`}
            >
              {/* Icon badge */}
              <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                <action.Icon
                  className={COLOR.warning.text}
                  style={{ width: "18px", height: "18px" }}
                />
              </div>

              {/* Text */}
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>
                    {action.title}
                  </span>
                  {action.isBeta && (
                    <span className={`text-[10px] font-bold tracking-widest uppercase px-1.5 py-0.5 ${RADIUS.full} ${COLOR.warning.tint} ${COLOR.warning.text} border ${COLOR.warning.border} shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>
                      BETA
                    </span>
                  )}
                </div>
                <span className={`text-xs ${TEXT.tertiary} leading-snug`}>
                  {action.subtitle}
                </span>
              </div>

              {/* Arrow */}
              <ChevronRight className={`w-4 h-4 ${TEXT.tertiary} shrink-0`} />
            </motion.button>
          ))}
          </div>
        </div>

      </div>

      {/* ── Barcode Scanner Beta Modal ── */}
      <AnimatePresence>
        {showBetaModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={() => {
                setBarcodeBetaAcknowledged();
                setShowBetaModal(false);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className={`relative w-full max-w-sm ${SURFACE.default} border ${COLOR.warning.border} ${CARD_RADIUS} p-6 shadow-2xl flex flex-col gap-4 z-10 font-sans`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0 shadow-[0_0_12px_var(--icon-badge-glow-warning)]`}>
                  <ScanBarcode className={`w-5 h-5 ${COLOR.warning.text}`} />
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className={`text-base font-semibold ${TEXT.primary}`}>Barcode Scanner</span>
                    <span className={`text-[10px] font-bold tracking-widest uppercase px-1.5 py-0.5 ${RADIUS.full} ${COLOR.warning.tint} ${COLOR.warning.text} border ${COLOR.warning.border}`}>
                      BETA
                    </span>
                  </div>
                  <span className={`text-xs ${TEXT.secondary}`}>First-Use Notice</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <p className={`text-xs ${TEXT.secondary} leading-relaxed font-light`}>
                  Barcode Scanner is currently under beta testing. Some products may not be recognized, and some items may not have complete or usable nutrition information.
                </p>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setBarcodeBetaAcknowledged();
                    setShowBetaModal(false);
                  }}
                  className={`flex-1 py-2.5 text-xs ${FONT.body} uppercase tracking-wider ${TEXT.tertiary} hover:${TEXT.primary} ${RADIUS.md} border ${BORDER.default} transition-all font-medium`}
                >
                  Go Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBarcodeBetaAcknowledged();
                    setShowBetaModal(false);
                    onOpenFlow?.("barcode");
                  }}
                  className={`flex-1 py-2.5 text-xs ${FONT.body} uppercase tracking-wider text-black bg-[var(--color-warning-text)] hover:brightness-110 ${RADIUS.md} transition-all font-semibold shadow-[0_0_12px_var(--chip-glow-warning)]`}
                >
                  Continue
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Today's Logged Meals Modal ── */}
      <AnimatePresence>
        {showTodayMealsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/80 backdrop-blur-xs"
              onClick={() => setShowTodayMealsModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.2, ease: EASE }}
              className={`relative w-full max-w-md ${SURFACE.default} border ${BORDER.default} ${CARD_RADIUS} p-5 shadow-2xl flex flex-col gap-4 z-10 font-sans max-h-[85vh] overflow-hidden`}
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)] shrink-0">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 ${RADIUS.md} ${COLOR.success.tint} border ${COLOR.success.border} flex items-center justify-center shrink-0 shadow-[0_0_12px_var(--chip-glow-success)]`}>
                    <Utensils className={`w-4 h-4 ${COLOR.success.text}`} />
                  </div>
                  <div className="flex flex-col">
                    <span className={`text-base font-semibold ${TEXT.primary}`}>Today's Logged Meals</span>
                    <span className={`text-xs ${TEXT.tertiary}`}>Adherence Day · 4:30 AM Reset</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTodayMealsModal(false)}
                  className={`p-1.5 -m-1.5 ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Total Summary Banner (when meals exist) */}
              {todayMeals.length > 0 && (
                <div className={`p-3 ${RADIUS.md} bg-[var(--surface-subtle)] border ${BORDER.hairline} flex justify-between items-center shrink-0`}>
                  <div className="flex flex-col">
                    <span className={`text-[10px] uppercase tracking-wider font-semibold ${TEXT.tertiary}`}>Today's Total</span>
                    <span className={`text-base font-bold ${TEXT.primary}`}>{todayCalories.toLocaleString()} <span className="text-xs font-normal text-[var(--text-tertiary)]">kcal</span></span>
                  </div>
                  <div className="text-right">
                    <span className={`text-[10px] uppercase tracking-wider font-semibold ${TEXT.tertiary}`}>Macros</span>
                    <span className={`text-xs ${TEXT.secondary} block mt-0.5`}>
                      P: {Math.round(todayMacros.protein)}g · C: {Math.round(todayMacros.carbs)}g · F: {Math.round(todayMacros.fats)}g
                    </span>
                  </div>
                </div>
              )}

              {/* Meals List / Empty State */}
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5 no-scrollbar">
                {todayMeals.length === 0 ? (
                  <div className={`p-8 ${CARD_RADIUS} bg-[var(--surface-subtle)] border ${BORDER.hairline} flex flex-col items-center justify-center text-center space-y-2.5 my-2`}>
                    <UtensilsCrossed className={`w-6 h-6 ${TEXT.disabled}`} />
                    <p className={`text-sm font-medium ${TEXT.secondary}`}>
                      No meals logged today yet
                    </p>
                    <p className={`text-xs ${TEXT.tertiary} leading-relaxed max-w-xs font-light`}>
                      Meals logged via Nutrition Database, Meal Templates, Barcode Scanner, or Manual Entry will appear here.
                    </p>
                  </div>
                ) : (
                  todayMeals.map((log) => (
                    <div
                      key={log.id}
                      className={`p-3.5 ${CARD_RADIUS} ${BACKGROUND.surface} border ${BORDER.hairline} flex flex-col gap-1.5 relative overflow-hidden group`}
                    >
                      <div className="flex justify-between items-start gap-2 relative z-10">
                        <div className="min-w-0 flex-1">
                          <span className={`text-sm font-medium ${TEXT.primary} block truncate`}>
                            {log.name}
                          </span>
                          <span className={`text-xs ${TEXT.tertiary}`}>
                            {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className={`text-sm font-semibold ${COLOR.success.text}`}>
                            {Math.round(log.calories)} <span className="text-xs font-normal">kcal</span>
                          </span>
                          {onDeleteFoodLog && (
                            <button
                              type="button"
                              onClick={() => onDeleteFoodLog(log.id)}
                              className={`p-1.5 -m-1.5 ${TEXT.disabled} hover:${COLOR.danger.text} transition-colors`}
                              aria-label={`Delete ${log.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className={`text-xs ${TEXT.tertiary} pt-1 border-t ${BORDER.hairline} flex items-center justify-between`}>
                        <span>P: {Math.round(log.protein)}g</span>
                        <span>C: {Math.round(log.carbs)}g</span>
                        <span>F: {Math.round(log.fats)}g</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="pt-2 border-t border-[var(--border-hairline)] shrink-0 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowTodayMealsModal(false)}
                  className={`w-full py-2.5 text-xs ${FONT.body} uppercase tracking-wider ${TEXT.primary} ${RADIUS.md} bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border ${BORDER.default} transition-all font-semibold`}
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
