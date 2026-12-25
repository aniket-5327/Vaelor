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
  Plus,
  Zap,
  LayoutTemplate,
  ChevronRight,
  Trash2,
  UtensilsCrossed
} from "lucide-react";
import type { FoodLog, OnboardingAnswers, ActiveProtocol } from "../types";
import type { MealTemplate } from "../utils/templates";
import {
  getDailyNutritionTotals,
  computeCalorieTargetStatus,
  isProteinOnTarget,
} from "../utils/nutritionCalculators";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT, TYPE, NUMERIC } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { badge } from "../styles/badges";
import { button } from "../styles/buttons";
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
const CARD_HEADING = `${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary}`;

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
  const [confirmDeleteFoodId, setConfirmDeleteFoodId] = useState<string | null>(null);
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const { todayMeals, todayCalories, todayMacros } = useMemo(() => {
    return getDailyNutritionTotals(foodLogs, currentTime);
  }, [foodLogs, currentTime]);

  // Target values from ActiveProtocol (no silent fabricated defaults)
  const targetCalories = Math.round(biomechanics?.targetCalories ?? 0);
  const targetProteinGrams = Math.round(biomechanics?.macros?.protein.grams ?? 0);
  const targetCarbsGrams = Math.round(biomechanics?.macros?.carbs.grams ?? 0);
  const targetFatsGrams = Math.round(biomechanics?.macros?.fats.grams ?? 0);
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

  const formatMacroDelta = (consumed: number, target: number) => {
    if (target <= 0) return "--";
    if (consumed <= 0) return `${target}g left`;
    const diff = Math.round(consumed - target);
    if (diff === 0) return "On target";
    return diff > 0 ? `+${diff}g` : `${diff}g`;
  };

  const carbsOver = targetCarbsGrams > 0 && todayMacros.carbs > targetCarbsGrams * 1.1;
  const fatsOver = targetFatsGrams > 0 && todayMacros.fats > targetFatsGrams * 1.1;

  const navigateToSecondary = (path: string) => {
    navigate(`${basePath}${path}`);
  };

  return (
    <div
      className={`@container flex flex-col w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative`}
      onScroll={onScroll}
    >
      <AmbientPageGlow variant="nutrition" />

      <div
        className={`${LAYOUT.screenGutter} space-y-6 relative z-10`}
        style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      >
        {/* ── Page Header ── */}
        <div className="pt-2 pb-1 pr-12">
          <div className="flex items-center gap-2.5 flex-wrap">
            <motion.h1
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              className={`${TYPE.heading.title} sm:text-3xl`}
            >
              Nutrition
            </motion.h1>
            {todayMeals.length > 0 && (
              <span className={`${badge("success")} shrink-0 tabular-nums`}>
                {todayMeals.length} logged
              </span>
            )}
          </div>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            className={`${TYPE.body.secondary} mt-1.5`}
          >
            Track daily meals and macronutrients to fuel performance and recovery.
          </motion.p>
        </div>

        {/* ── HERO NUTRITION STAT CARD ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 sm:p-6 space-y-5 relative overflow-hidden`}
        >
          {/* Subtle top-edge accent bar driven by canonical calorieStatus */}
          <div
            className={`absolute inset-x-0 top-0 h-[2px] pointer-events-none z-20 transition-colors duration-500 ${
              calorieStatus === "over"
                ? "bg-[var(--color-warning-border)] shadow-[0_2px_10px_var(--color-warning-border)]"
                : calorieStatus === "on_target"
                ? "bg-[var(--color-success-border)] shadow-[0_2px_10px_var(--color-success-border)]"
                : "bg-[var(--border-strong)]"
            }`}
          />
          {/* Subtle downward gradient bleed from top edge */}
          <div
            className={`absolute inset-x-0 top-0 h-28 pointer-events-none z-10 opacity-35 transition-opacity duration-500 bg-gradient-to-b ${
              calorieStatus === "over"
                ? "from-[var(--color-warning-tint)] to-transparent"
                : calorieStatus === "on_target"
                ? "from-[var(--color-success-tint)] to-transparent"
                : "from-[var(--surface-hover)] to-transparent"
            }`}
          />

          <div className="relative z-10 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1 min-w-0">
                <span className={CARD_HEADING}>Today's Energy Balance</span>
                <div className="flex items-baseline flex-wrap gap-x-2 mt-1">
                  <span className={NUMERIC.hero}>
                    {todayCalories.toLocaleString()}
                  </span>
                  <span className={`${NUMERIC.denominator} !text-[var(--text-primary)] font-semibold`}>
                    / {targetCalories > 0 ? `${targetCalories.toLocaleString()} kcal target` : "--"}
                  </span>
                </div>
                <span
                  className={`text-xs font-medium tabular-nums mt-0.5 ${
                    calorieStatus === "over"
                      ? COLOR.warning.text
                      : calorieStatus === "on_target"
                      ? COLOR.success.text
                      : TEXT.tertiary
                  }`}
                >
                  {calorieBalanceText}
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigateToSecondary("nutrition/food-logger")}
                className={`${button("secondary", "sm")} gap-1 uppercase tracking-[0.06em] whitespace-nowrap shrink-0`}
                aria-label="Log Meal"
              >
                <Plus className="w-3.5 h-3.5" />
                Log Meal
              </button>
            </div>

            {/* Macro Progress Bars: LABEL -> DELTA -> PROGRESS BAR -> CURRENT / TARGET */}
            <div className={`grid grid-cols-3 gap-3 pt-4 border-t ${BORDER.hairline}`}>
              {/* Protein */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-xs font-semibold ${COLOR.success.text}`}>Protein</span>
                  {proteinMet && (
                    <span className={`text-[10px] font-semibold ${COLOR.success.text}`}>Met</span>
                  )}
                </div>
                <div className={`h-2.5 w-full ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.full} overflow-hidden`}>
                  <div
                    className={`h-full w-full origin-left ${COLOR.success.solid} ${RADIUS.full} transition-transform duration-300 ease-out`}
                    style={{ transform: `scaleX(${targetProteinGrams > 0 ? Math.min(1, Math.max(0, todayMacros.protein / targetProteinGrams)) : 0})` }}
                  />
                </div>
                <span className={`text-xs ${TEXT.secondary} tabular-nums`}>
                  {Math.round(todayMacros.protein)}g / {targetProteinGrams > 0 ? `${targetProteinGrams}g` : "--"}
                </span>
                <span className={`text-[11px] tabular-nums ${proteinMet ? COLOR.success.text : TEXT.tertiary}`}>
                  {formatMacroDelta(todayMacros.protein, targetProteinGrams)}
                </span>
              </div>

              {/* Carbs */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <span className={`text-xs font-semibold ${carbsOver ? COLOR.danger.text : COLOR.intelligence.text}`}>Carbs</span>
                <div className={`h-2.5 w-full ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.full} overflow-hidden`}>
                  <div
                    className={`h-full w-full origin-left ${carbsOver ? COLOR.danger.solid : "bg-[var(--macro-carbs)]"} ${RADIUS.full} transition-transform duration-300 ease-out`}
                    style={{ transform: `scaleX(${targetCarbsGrams > 0 ? Math.min(1, Math.max(0, todayMacros.carbs / targetCarbsGrams)) : 0})` }}
                  />
                </div>
                <span className={`text-xs ${TEXT.secondary} tabular-nums`}>
                  {Math.round(todayMacros.carbs)}g / {targetCarbsGrams > 0 ? `${targetCarbsGrams}g` : "--"}
                </span>
                <span className={`text-[11px] tabular-nums ${carbsOver ? COLOR.danger.text : TEXT.tertiary}`}>
                  {formatMacroDelta(todayMacros.carbs, targetCarbsGrams)}
                </span>
              </div>

              {/* Fats */}
              <div className="flex flex-col gap-1.5 min-w-0">
                <span className={`text-xs font-semibold ${fatsOver ? COLOR.danger.text : COLOR.warning.text}`}>Fats</span>
                <div className={`h-2.5 w-full ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.full} overflow-hidden`}>
                  <div
                    className={`h-full w-full origin-left ${fatsOver ? COLOR.danger.solid : "bg-[var(--macro-fats)]"} ${RADIUS.full} transition-transform duration-300 ease-out`}
                    style={{ transform: `scaleX(${targetFatsGrams > 0 ? Math.min(1, Math.max(0, todayMacros.fats / targetFatsGrams)) : 0})` }}
                  />
                </div>
                <span className={`text-xs ${TEXT.secondary} tabular-nums`}>
                  {Math.round(todayMacros.fats)}g / {targetFatsGrams > 0 ? `${targetFatsGrams}g` : "--"}
                </span>
                <span className={`text-[11px] tabular-nums ${fatsOver ? COLOR.danger.text : TEXT.tertiary}`}>
                  {formatMacroDelta(todayMacros.fats, targetFatsGrams)}
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* ── SECONDARY EXPERIENCE PORTALS ── */}
        <div className="flex flex-col gap-3">
          <div>
            <SectionHeading asTitle variant="neutral">Nutrition Experiences</SectionHeading>
          </div>

          <div className="grid grid-cols-1 @[640px]:grid-cols-2 gap-3">

            {/* Portal 1: Food Logger */}
            <motion.button
              type="button"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, ease: EASE, delay: 0.1 }}
              onClick={() => navigateToSecondary("nutrition/food-logger")}
              className={`flex flex-col justify-between ${CARD_RADIUS} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:border-[var(--border-strong)] p-5 text-left active:scale-[0.985] transition-[transform,background-color,border-color] duration-150 ease-out group relative overflow-hidden`}
            >
              <div className="flex items-center justify-between gap-2 w-full mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                    <Zap className={`w-4 h-4 ${COLOR.warning.text}`} />
                  </div>
                  <span className={`${FONT.display} text-base font-semibold ${TEXT.primary} truncate`}>
                    Food Logger
                  </span>
                </div>
                <span className={`${badge("neutral")} shrink-0 tabular-nums`}>
                  {todayMeals.length} logged
                </span>
              </div>

              <p className={`${TYPE.body.secondary} flex-1`}>
                Search food database, scan barcodes, and log custom meals.
              </p>

              <div className={`w-full flex items-center justify-between p-3 mt-4 ${RADIUS.md} ${COLOR.warning.tint} group-hover:bg-[var(--color-warning-border)] border ${COLOR.warning.border} group-hover:border-[var(--color-warning-ring)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] text-xs font-semibold ${TEXT.primary} transition-colors duration-150`}>
                <span>Open Logger</span>
                <ChevronRight className={`w-4 h-4 ${COLOR.warning.text} group-hover:translate-x-0.5 transition-transform shrink-0`} />
              </div>
            </motion.button>

            {/* Portal 2: Meal Templates */}
            <motion.button
              type="button"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35, ease: EASE, delay: 0.15 }}
              onClick={() => navigateToSecondary("nutrition/meal-templates")}
              className={`flex flex-col justify-between ${CARD_RADIUS} ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:border-[var(--border-strong)] p-5 text-left active:scale-[0.985] transition-[transform,background-color,border-color] duration-150 ease-out group relative overflow-hidden`}
            >
              <div className="flex items-center justify-between gap-2 w-full mb-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                    <LayoutTemplate className={`w-4 h-4 ${COLOR.warning.text}`} />
                  </div>
                  <span className={`${FONT.display} text-base font-semibold ${TEXT.primary} truncate`}>
                    Meal Templates
                  </span>
                </div>
                <span className={`${badge("neutral")} shrink-0 tabular-nums`}>
                  {templates.length} Presets
                </span>
              </div>

              <p className={`${TYPE.body.secondary} flex-1`}>
                Save multi-ingredient meals and log frequent combinations in one tap.
              </p>

              <div className={`w-full flex items-center justify-between p-3 mt-4 ${RADIUS.md} ${COLOR.warning.tint} group-hover:bg-[var(--color-warning-border)] border ${COLOR.warning.border} group-hover:border-[var(--color-warning-ring)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] text-xs font-semibold ${TEXT.primary} transition-colors duration-150`}>
                <span>Manage Templates</span>
                <ChevronRight className={`w-4 h-4 ${COLOR.warning.text} group-hover:translate-x-0.5 transition-transform shrink-0`} />
              </div>
            </motion.button>

          </div>
        </div>

        {/* ── TODAY'S LOGGED MEALS INLINE OVERVIEW ── */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <SectionHeading asTitle variant="neutral">Today's Logged Meals</SectionHeading>
            {todayMeals.length > 0 && (
              <span className={`${badge("success")} shrink-0 tabular-nums`}>
                {todayMeals.length}
              </span>
            )}
          </div>

          {todayMeals.length === 0 ? (
            <div className={`p-8 ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col items-center justify-center text-center gap-2.5`}>
              <UtensilsCrossed className={`w-6 h-6 ${TEXT.disabled}`} />
              <p className={`text-sm font-medium ${TEXT.secondary}`}>
                No meals logged today yet
              </p>
              <p className={`${TYPE.body.secondary} max-w-xs`}>
                Open Food Logger or select a Meal Template to log your first intake of the day.
              </p>
              <button
                type="button"
                onClick={() => navigateToSecondary("nutrition/food-logger")}
                className={`${button("primary", "sm")} mt-1 gap-1.5 text-white`}
              >
                <Plus className="w-3.5 h-3.5 text-white" />
                Open Food Logger
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {todayMeals.slice(0, 4).map((log) => (
                <div
                  key={log.id}
                  className={`p-4 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex justify-between items-center gap-3`}
                >
                  <div className="min-w-0 flex-1">
                    <span className={`text-sm font-semibold ${TEXT.primary} block truncate`}>
                      {log.name}
                    </span>
                    <span className={`text-xs ${TEXT.tertiary} tabular-nums`}>
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · P: {Math.round(log.protein)}g · C: {Math.round(log.carbs)}g · F: {Math.round(log.fats)}g
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`${FONT.display} text-sm font-semibold ${TEXT.primary} tabular-nums`}>
                      {Math.round(log.calories)} <span className={`font-sans text-xs font-medium ${TEXT.tertiary}`}>kcal</span>
                    </span>
                    {onDeleteFoodLog && (
                      confirmDeleteFoodId === log.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFoodId(null)}
                            className={`text-[11px] px-2 py-1 ${RADIUS.sm} border ${BORDER.default} ${TEXT.secondary} hover:text-[var(--text-primary)]`}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteFoodLog(log.id);
                              setConfirmDeleteFoodId(null);
                            }}
                            className={`text-[11px] px-2 py-1 ${RADIUS.sm} ${COLOR.danger.tint} border ${COLOR.danger.border} ${COLOR.danger.text} font-semibold`}
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFoodId(log.id)}
                          className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -my-2 ${TEXT.disabled} hover:text-[var(--color-danger-text)] active:scale-90 transition-colors`}
                          aria-label={`Delete ${log.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}

              {todayMeals.length > 4 && (
                <button
                  type="button"
                  onClick={() => navigateToSecondary("nutrition/food-logger")}
                  className={`w-full flex items-center justify-between p-3 ${RADIUS.md} ${COLOR.warning.tint} hover:bg-[var(--color-warning-border)] border ${COLOR.warning.border} hover:border-[var(--color-warning-ring)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] text-xs font-semibold ${TEXT.primary} transition-colors duration-150 group`}
                >
                  <span>View all {todayMeals.length} meals in Food Logger</span>
                  <ChevronRight className={`w-4 h-4 ${COLOR.warning.text} group-hover:translate-x-0.5 transition-transform shrink-0`} />
                </button>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
