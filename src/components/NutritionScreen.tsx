/**
 * NutritionScreen — Nutrition Tab Hub
 *
 * Primary navigation destination for Nutrition in the floating dock.
 * Secondary pages (Food Logger, Nutritional Intelligence, Meal Templates)
 * are accessed from here via standard React Router paths.
 */

import React, { useState, useEffect, useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Utensils,
  Zap,
  LayoutTemplate,
  ChevronRight,
  Trash2,
  UtensilsCrossed
} from "lucide-react";
import type { FoodLog, OnboardingAnswers, ActiveProtocol } from "../types";
import type { MealTemplate } from "../utils/templates";
import { getDailyNutritionTotals } from "../utils/nutritionCalculations";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT, TYPE } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { SectionHeading } from "./SectionHeading";
import { AmbientPageGlow } from "./AmbientPageGlow";

export type FoodFlow = "modal" | "barcode" | "templates" | "manual";

interface NutritionScreenProps {
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  foodLogs?: FoodLog[];
  onDeleteFoodLog?: (id: string) => void;
  answers?: OnboardingAnswers;
  biomechanics?: ActiveProtocol;
  templates?: MealTemplate[];
  subscriptionState?: unknown;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export function NutritionScreen({
  onScroll,
  foodLogs = [],
  onDeleteFoodLog,
  answers: _answers,
  biomechanics,
  templates = [],
}: NutritionScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const location = useLocation();
  const isPreview = import.meta.env.DEV && location.pathname.startsWith('/preview-');
  const basePath = isPreview ? '/preview-' : '/';

  // Adherence-day clock tick — catches 4:30 AM rollover while screen is left open
  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const { todayMeals, todayCalories, todayMacros } = useMemo(() => {
    return getDailyNutritionTotals(foodLogs, currentTime);
  }, [foodLogs, currentTime]);

  // Target values from ActiveProtocol
  const targetCalories = biomechanics?.targetCalories || 2400;
  const targetProteinGrams = biomechanics?.macros?.protein.grams || 160;
  const targetCarbsGrams = biomechanics?.macros?.carbs.grams || 240;
  const targetFatsGrams = biomechanics?.macros?.fats.grams || 65;

  const navigateToSecondary = (path: string) => {
    navigate(`${basePath}${path}`);
  };

  return (
    <div
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body} relative`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
    >
      <AmbientPageGlow variant="nutrition" />

      {/* ── Page Header ── */}
      <div className={`${LAYOUT.screenGutter} pt-10 pb-8 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full relative z-10`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 mb-2">
            <motion.h1
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              className={`${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary}`}
            >
              Nutrition
            </motion.h1>
            {todayMeals.length > 0 && (
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 ${RADIUS.full} ${COLOR.success.tint} ${COLOR.success.text} border ${COLOR.success.border} shrink-0`}>
                Active Log
              </span>
            )}
          </div>

          {/* Subtitle copy — concise explanation without duplicating target calories */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            className={`${FONT.body} text-sm ${TEXT.secondary}`}
          >
            Track daily meals and macronutrients to fuel performance and recovery.
          </motion.p>
        </div>
      </div>

      {/* ── Main Content Container ── */}
      <div className={`${LAYOUT.screenGutter} pt-0 flex flex-col gap-6 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full relative z-10`}>

        {/* ── HERO NUTRITION STAT CARD ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-4 relative overflow-hidden shadow-xl`}
        >
          <div className="flex flex-col gap-0.5 pb-3 border-b border-[var(--border-hairline)]">
            <span className={TYPE.label}>Today's Energy Balance</span>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className={`${FONT.display} text-5xl @[480px]:text-6xl font-extrabold tracking-tight ${TEXT.primary} leading-none`}>
                {todayCalories.toLocaleString()}
              </span>
              <span className={`text-base @[480px]:text-lg font-bold ${TEXT.secondary}`}>
                / {targetCalories.toLocaleString()} kcal target
              </span>
            </div>
          </div>

          {/* Macro Progress Bars: LABEL -> PROGRESS BAR -> CURRENT / TARGET */}
          <div className="grid grid-cols-3 gap-3 pt-3">
            {/* Protein */}
            <div className="flex flex-col gap-1.5">
              <span className={`text-xs font-semibold ${COLOR.success.text}`}>Protein</span>
              <div className={`h-2 ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
                <div
                  className={`h-full w-full origin-left ${COLOR.success.solid} ${RADIUS.full} transition-transform duration-300 ease-out`}
                  style={{ transform: `scaleX(${Math.min(1, Math.max(0, todayMacros.protein / (targetProteinGrams || 1)))})` }}
                />
              </div>
              <span className={`text-xs ${TEXT.secondary}`}>{Math.round(todayMacros.protein)}g / {targetProteinGrams}g</span>
            </div>

            {/* Carbs */}
            <div className="flex flex-col gap-1.5">
              <span className={`text-xs font-semibold ${COLOR.intelligence.text}`}>Carbs</span>
              <div className={`h-2 ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
                <div
                  className={`h-full w-full origin-left ${COLOR.intelligence.solid} ${RADIUS.full} transition-transform duration-300 ease-out`}
                  style={{ transform: `scaleX(${Math.min(1, Math.max(0, todayMacros.carbs / (targetCarbsGrams || 1)))})` }}
                />
              </div>
              <span className={`text-xs ${TEXT.secondary}`}>{Math.round(todayMacros.carbs)}g / {targetCarbsGrams}g</span>
            </div>

            {/* Fats */}
            <div className="flex flex-col gap-1.5">
              <span className={`text-xs font-semibold ${COLOR.warning.text}`}>Fats</span>
              <div className={`h-2 ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
                <div
                  className={`h-full w-full origin-left ${COLOR.warning.solid} ${RADIUS.full} transition-transform duration-300 ease-out`}
                  style={{ transform: `scaleX(${Math.min(1, Math.max(0, todayMacros.fats / (targetFatsGrams || 1)))})` }}
                />
              </div>
              <span className={`text-xs ${TEXT.secondary}`}>{Math.round(todayMacros.fats)}g / {targetFatsGrams}g</span>
            </div>
          </div>
        </motion.div>

        {/* ── SECONDARY EXPERIENCE PORTALS ── */}
        <div className="flex flex-col gap-3">
          <div>
            <SectionHeading variant="nutrition">Nutrition Experiences</SectionHeading>
          </div>

          <div className="grid grid-cols-1 @[640px]:grid-cols-2 gap-3">

            {/* Portal 1: Food Logger */}
            <motion.button
              type="button"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, ease: EASE, delay: 0.1 }}
              onClick={() => navigateToSecondary("nutrition/food-logger")}
              className={`flex flex-col justify-between ${CARD_RADIUS} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} p-4 text-left active:scale-[0.985] transition-[transform,background-color,border-color] duration-150 ease-out group relative overflow-hidden shadow-md`}
            >
              <div className="flex items-center justify-between w-full mb-2.5">
                <div className={`w-9 h-9 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                  <Zap className={`w-4.5 h-4.5 ${COLOR.warning.text}`} />
                </div>
                <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 ${RADIUS.full} bg-[var(--surface-subtle)] border ${BORDER.hairline} ${TEXT.secondary}`}>
                  Workspace
                </span>
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className={`${FONT.display} text-base font-bold ${TEXT.primary} group-hover:${COLOR.warning.text} transition-colors`}>
                  Food Logger
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                  Search food database, scan barcodes, and log custom meals.
                </p>
              </div>

              <div className="flex items-center gap-1 text-xs font-semibold text-[var(--color-warning-text)] mt-3 pt-2.5 border-t border-[var(--border-hairline)] w-full">
                <span>Open Logger</span>
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </motion.button>

            {/* Portal 2: Meal Templates */}
            <motion.button
              type="button"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, ease: EASE, delay: 0.15 }}
              onClick={() => navigateToSecondary("nutrition/meal-templates")}
              className={`flex flex-col justify-between ${CARD_RADIUS} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} p-4 text-left active:scale-[0.985] transition-[transform,background-color,border-color] duration-150 ease-out group relative overflow-hidden shadow-md`}
            >
              <div className="flex items-center justify-between w-full mb-2.5">
                <div className={`w-9 h-9 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                  <LayoutTemplate className={`w-4.5 h-4.5 ${COLOR.warning.text}`} />
                </div>
                <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 ${RADIUS.full} bg-[var(--surface-subtle)] border ${BORDER.hairline} ${TEXT.secondary}`}>
                  {templates.length} Presets
                </span>
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className={`${FONT.display} text-base font-bold ${TEXT.primary} group-hover:${COLOR.warning.text} transition-colors`}>
                  Meal Templates
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                  Save multi-ingredient meals and log frequent combinations in one tap.
                </p>
              </div>

              <div className="flex items-center gap-1 text-xs font-semibold text-[var(--color-warning-text)] mt-3 pt-2.5 border-t border-[var(--border-hairline)] w-full">
                <span>Manage Templates</span>
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </motion.button>

          </div>
        </div>

        {/* ── TODAY'S LOGGED MEALS INLINE OVERVIEW ── */}
        <div className="flex flex-col gap-3 pt-2">
          <div className="flex items-center gap-2">
            <SectionHeading variant="nutrition">
              <Utensils className="w-3.5 h-3.5" />
              <span>Today's Logged Meals</span>
              {todayMeals.length > 0 && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 ${RADIUS.full} ${COLOR.success.tint} ${COLOR.success.text} border ${COLOR.success.border} ml-1`}>
                  {todayMeals.length}
                </span>
              )}
            </SectionHeading>
          </div>

          {todayMeals.length === 0 ? (
            <div className={`p-8 ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col items-center justify-center text-center gap-2.5`}>
              <UtensilsCrossed className={`w-6 h-6 ${TEXT.disabled}`} />
              <p className={`text-sm font-medium ${TEXT.secondary}`}>
                No meals logged today yet
              </p>
              <p className={`text-xs ${TEXT.tertiary} max-w-xs font-light`}>
                Open Food Logger or select a Meal Template to log your first intake of the day.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {todayMeals.slice(0, 4).map((log) => (
                <div
                  key={log.id}
                  className={`p-3.5 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex justify-between items-center gap-3`}
                >
                  <div className="min-w-0 flex-1">
                    <span className={`text-sm font-semibold ${TEXT.primary} block truncate`}>
                      {log.name}
                    </span>
                    <span className={`text-xs ${TEXT.tertiary}`}>
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · P: {Math.round(log.protein)}g · C: {Math.round(log.carbs)}g · F: {Math.round(log.fats)}g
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
                        className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -my-2 ${TEXT.disabled} hover:${COLOR.danger.text} active:scale-90 transition-colors`}
                        aria-label={`Delete ${log.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {todayMeals.length > 4 && (
                <button
                  type="button"
                  onClick={() => navigateToSecondary("nutrition/food-logger")}
                  className={`py-2 text-xs font-semibold ${TEXT.tertiary} hover:${TEXT.primary} text-center`}
                >
                  View all {todayMeals.length} meals in Food Logger →
                </button>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
