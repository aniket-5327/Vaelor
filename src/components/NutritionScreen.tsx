/**
 * NutritionScreen — Nutrition Tab Hub
 *
 * Primary navigation destination for Nutrition in the floating dock.
 * Secondary pages (Food Logger, Nutritional Intelligence, Meal Templates)
 * are accessed from here via standard React Router paths.
 */

import React, { useState, useEffect, useMemo } from "react";
import { motion } from "motion/react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Utensils,
  Zap,
  LayoutTemplate,
  Brain,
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
  const navigate = useNavigate();
  const location = useLocation();
  const isPreview = location.pathname.startsWith('/preview-');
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

  const caloriesRemaining = targetCalories - todayCalories;

  const navigateToSecondary = (path: string) => {
    navigate(`${basePath}${path}`);
  };

  return (
    <div
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body}`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
    >
      {/* ── Page Header ── */}
      <div className={`${LAYOUT.screenGutter} pt-3 pb-5`}>
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className={`${TYPE.label} ${COLOR.warning.text}`}>Nutrition</span>
          {todayMeals.length > 0 && (
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 ${RADIUS.full} ${COLOR.success.tint} ${COLOR.success.text} border ${COLOR.success.border}`}>
              Active Log
            </span>
          )}
        </div>

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className={`${FONT.display} text-3xl font-bold tracking-tight ${TEXT.primary} mb-1`}
        >
          Nutrition
        </motion.h1>

        {/* Personalized, data-driven copy */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.06, ease: EASE }}
          className={`text-sm ${TEXT.secondary} leading-relaxed`}
        >
          {todayMeals.length > 0 ? (
            caloriesRemaining >= 0 ? (
              <span>
                <strong className={TEXT.primary}>{todayCalories.toLocaleString()}</strong> of {targetCalories.toLocaleString()} kcal logged ·{" "}
                <strong className={COLOR.success.text}>{caloriesRemaining.toLocaleString()} kcal remaining</strong> today.
              </span>
            ) : (
              <span>
                <strong className={TEXT.primary}>{todayCalories.toLocaleString()}</strong> kcal logged ·{" "}
                <strong className={COLOR.warning.text}>{Math.abs(caloriesRemaining).toLocaleString()} kcal over target</strong> today.
              </span>
            )
          ) : (
            `Target: ${targetCalories.toLocaleString()} kcal · Track meals to power recovery and body composition insights.`
          )}
        </motion.p>
      </div>

      {/* ── Main Content Container ── */}
      <div className={`${LAYOUT.screenGutter} pt-0 flex flex-col gap-6 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full`}>

        {/* ── HERO NUTRITION STAT CARD ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 relative overflow-hidden shadow-xl`}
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

            <div className="flex items-center gap-3">
              <div className={`px-3 py-1.5 ${RADIUS.md} ${caloriesRemaining >= 0 ? COLOR.success.tint : COLOR.warning.tint} border ${caloriesRemaining >= 0 ? COLOR.success.border : COLOR.warning.border} flex flex-col`}>
                <span className={`text-[10px] uppercase tracking-wider font-semibold ${caloriesRemaining >= 0 ? COLOR.success.text : COLOR.warning.text}`}>
                  {caloriesRemaining >= 0 ? "Remaining" : "Surplus"}
                </span>
                <span className={`text-base font-bold ${caloriesRemaining >= 0 ? COLOR.success.text : COLOR.warning.text}`}>
                  {Math.abs(caloriesRemaining).toLocaleString()} <span className="text-xs font-normal">kcal</span>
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

        {/* ── SECONDARY EXPERIENCE PORTALS ── */}
        <div className="flex flex-col gap-3">
          <span className={TYPE.label}>Nutrition Experiences</span>

          <div className="grid grid-cols-1 @[768px]:grid-cols-3 gap-3">

            {/* Portal 1: Food Logger */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: 0.15 }}
              onClick={() => navigateToSecondary("nutrition/food-logger")}
              className={`flex flex-col justify-between ${CARD_RADIUS} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} p-5 text-left active:scale-[0.985] transition-all duration-150 group relative overflow-hidden shadow-md`}
            >
              <div className="flex items-center justify-between w-full mb-3">
                <div className={`w-11 h-11 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0 shadow-[0_0_12px_var(--icon-badge-glow-warning-soft)]`}>
                  <Zap className={`w-5 h-5 ${COLOR.warning.text}`} />
                </div>
                <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 ${RADIUS.full} bg-[var(--surface-subtle)] border ${BORDER.hairline} ${TEXT.secondary}`}>
                  Workspace
                </span>
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className={`${FONT.display} text-base font-bold ${TEXT.primary} group-hover:${COLOR.warning.text} transition-colors`}>
                  Food Logger
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                  Search food database, scan barcodes, and log custom meals in a dedicated workspace.
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-warning-text)] mt-4 pt-3 border-t border-[var(--border-hairline)] w-full">
                <span>Open Logger</span>
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </motion.button>

            {/* Portal 2: Nutritional Intelligence */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: 0.2 }}
              onClick={() => navigateToSecondary("nutrition/nutritional-intelligence")}
              className={`flex flex-col justify-between ${CARD_RADIUS} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} p-5 text-left active:scale-[0.985] transition-all duration-150 group relative overflow-hidden shadow-md`}
            >
              <div className="flex items-center justify-between w-full mb-3">
                <div className={`w-11 h-11 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0 shadow-[0_0_12px_var(--chip-glow-intelligence)]`}>
                  <Brain className={`w-5 h-5 ${COLOR.intelligence.text}`} />
                </div>
                <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 ${RADIUS.full} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} ${COLOR.intelligence.text}`}>
                  Insights
                </span>
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className={`${FONT.display} text-base font-bold ${TEXT.primary} group-hover:${COLOR.intelligence.text} transition-colors`}>
                  Nutritional Intelligence
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                  Data-driven evaluation of energy balance, hypertrophic compliance, and 7-day trends.
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-intelligence-text)] mt-4 pt-3 border-t border-[var(--border-hairline)] w-full">
                <span>View Intelligence</span>
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </motion.button>

            {/* Portal 3: Meal Templates */}
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: 0.25 }}
              onClick={() => navigateToSecondary("nutrition/meal-templates")}
              className={`flex flex-col justify-between ${CARD_RADIUS} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} p-5 text-left active:scale-[0.985] transition-all duration-150 group relative overflow-hidden shadow-md`}
            >
              <div className="flex items-center justify-between w-full mb-3">
                <div className={`w-11 h-11 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                  <LayoutTemplate className={`w-5 h-5 ${COLOR.warning.text}`} />
                </div>
                <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 ${RADIUS.full} bg-[var(--surface-subtle)] border ${BORDER.hairline} ${TEXT.secondary}`}>
                  {templates.length} Presets
                </span>
              </div>

              <div className="flex flex-col gap-1 min-w-0">
                <span className={`${FONT.display} text-base font-bold ${TEXT.primary} group-hover:${COLOR.warning.text} transition-colors`}>
                  Meal Templates
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                  Save multi-ingredient meals and log frequent nutrition combinations in one tap.
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-warning-text)] mt-4 pt-3 border-t border-[var(--border-hairline)] w-full">
                <span>Manage Templates</span>
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </div>
            </motion.button>

          </div>
        </div>

        {/* ── TODAY'S LOGGED MEALS INLINE OVERVIEW ── */}
        <div className="flex flex-col gap-3 pt-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Utensils className={`w-4 h-4 ${TEXT.tertiary}`} />
              <h2 className={`${FONT.display} text-base font-semibold ${TEXT.primary}`}>
                Today's Logged Meals
              </h2>
              {todayMeals.length > 0 && (
                <span className={`text-xs font-bold px-2 py-0.5 ${RADIUS.full} ${COLOR.success.tint} ${COLOR.success.text} border ${COLOR.success.border}`}>
                  {todayMeals.length}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigateToSecondary("nutrition/food-logger")}
              className={`text-xs font-semibold ${COLOR.warning.text} hover:underline inline-flex items-center gap-1`}
            >
              <span>+ Log Food</span>
            </button>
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
              <button
                type="button"
                onClick={() => navigateToSecondary("nutrition/food-logger")}
                className={`mt-2 py-2 px-4 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} ${COLOR.warning.text} text-xs font-semibold uppercase tracking-wider hover:brightness-110 active:scale-95 transition-all`}
              >
                Log First Meal
              </button>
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
