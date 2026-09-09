/**
 * NutritionalIntelligencePage — Dedicated intelligence & diagnostic surface.
 * Accessible from /nutrition/nutritional-intelligence with back navigation to /nutrition.
 */

import React, { useMemo, useState, useEffect } from "react";
import { motion } from "motion/react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ChevronLeft,
  Brain,
  Flame,
  Target,
  TrendingUp,
  Calendar,
  Sparkles
} from "lucide-react";
import type { OnboardingAnswers, FoodLog, ActiveProtocol, WeightLog } from "../../types";
import { isLogOnAdherenceDay } from "../../utils/timeTracker";
import { getDailyNutritionTotals, resolveLatestWeightKg } from "../../utils/nutritionCalculations";
import { CALORIE_DEVIATION_THRESHOLD_PERCENT } from "../../utils/progressDiagnosisEngine";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { FONT, TYPE } from "../../styles/typography";
import { LAYOUT } from "../../styles/spacing";

const EASE = [0.16, 1, 0.3, 1] as const;

interface NutritionalIntelligencePageProps {
  answers?: OnboardingAnswers;
  biomechanics?: ActiveProtocol;
  foodLogs?: FoodLog[];
  weightLogs?: WeightLog[];
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  subscriptionState?: unknown;
  onNavigateToVaelorPlus?: () => void;
}

export function NutritionalIntelligencePage({
  answers,
  biomechanics,
  foodLogs = [],
  weightLogs = [],
  onScroll,
}: NutritionalIntelligencePageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isPreview = location.pathname.startsWith('/preview-');
  const basePath = isPreview ? '/preview-' : '/';

  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  // Today's Meals and Totals via canonical helper
  const { todayMeals, todayCalories, todayMacros } = useMemo(() => {
    return getDailyNutritionTotals(foodLogs, currentTime);
  }, [foodLogs, currentTime]);

  // Target values from ActiveProtocol
  const targetCalories = biomechanics?.targetCalories || 2400;
  const targetProteinGrams = biomechanics?.macros?.protein.grams || 160;
  const targetCarbsGrams = biomechanics?.macros?.carbs.grams || 240;

  const caloriesRemaining = targetCalories - todayCalories;
  const userWeightKg = useMemo(() => {
    return resolveLatestWeightKg(weightLogs, answers?.weight);
  }, [weightLogs, answers?.weight]);

  const proteinPerKg = (todayMacros.protein / (userWeightKg || 1)).toFixed(1);
  const targetProteinPerKg = (targetProteinGrams / (userWeightKg || 1)).toFixed(1);

  // 7-Day Adherence calculation using canonical deviation threshold
  const sevenDayAdherence = useMemo(() => {
    const days = [];
    const oneDayMs = 24 * 60 * 60 * 1000;

    for (let i = 6; i >= 0; i--) {
      const dayTimestamp = currentTime - i * oneDayMs;
      const dayLogs = foodLogs.filter((l) => isLogOnAdherenceDay(l, dayTimestamp));
      const dayCalories = dayLogs.reduce((sum, l) => sum + l.calories, 0);
      const dayProtein = dayLogs.reduce((sum, l) => sum + l.protein, 0);
      const isLogged = dayLogs.length > 0;
      const diffFromTarget = dayCalories - targetCalories;
      const isCompliant = isLogged && Math.abs(diffFromTarget) <= targetCalories * CALORIE_DEVIATION_THRESHOLD_PERCENT;

      days.push({
        label: new Date(dayTimestamp).toLocaleDateString([], { weekday: "short" }),
        calories: dayCalories,
        protein: dayProtein,
        isLogged,
        isCompliant,
        diffFromTarget,
      });
    }

    const loggedDays = days.filter((d) => d.isLogged);
    const compliantDays = days.filter((d) => d.isCompliant);
    const complianceRate = loggedDays.length > 0 ? Math.round((compliantDays.length / loggedDays.length) * 100) : 0;
    const avgCalories = loggedDays.length > 0 ? Math.round(loggedDays.reduce((s, d) => s + d.calories, 0) / loggedDays.length) : 0;
    const avgProtein = loggedDays.length > 0 ? Math.round(loggedDays.reduce((s, d) => s + d.protein, 0) / loggedDays.length) : 0;

    return { days, complianceRate, avgCalories, avgProtein, loggedDaysCount: loggedDays.length };
  }, [foodLogs, currentTime, targetCalories]);

  // Executive Diagnosis Narrative
  const executiveObservation = useMemo(() => {
    if (todayMeals.length === 0) {
      return {
        status: "unlogged",
        headline: "Awaiting Today's Intake Data",
        detail: `You have not logged any meals today. Your active target is ${targetCalories.toLocaleString()} kcal with ${targetProteinGrams}g of protein.`,
        action: "Log your first meal to activate real-time intelligence.",
        badgeColor: COLOR.warning,
      };
    }

    if (caloriesRemaining > targetCalories * CALORIE_DEVIATION_THRESHOLD_PERCENT) {
      const proteinShortfall = Math.max(0, Math.round(targetProteinGrams - todayMacros.protein));
      return {
        status: "deficit",
        headline: `Intake is running ${caloriesRemaining.toLocaleString()} kcal below daily target.`,
        detail: proteinShortfall > 15
          ? `Current intake is running below recovery targets. You are ${proteinShortfall}g short of your protein target.`
          : "Caloric intake is low, though protein density is relatively well-preserved.",
        action: `Consume ~${caloriesRemaining.toLocaleString()} kcal with ${proteinShortfall > 0 ? `${proteinShortfall}g protein` : "complex carbohydrates"} to meet expenditure requirements.`,
        badgeColor: COLOR.warning,
      };
    }

    if (caloriesRemaining < -(targetCalories * CALORIE_DEVIATION_THRESHOLD_PERCENT)) {
      return {
        status: "surplus",
        headline: `Caloric surplus of ${Math.abs(caloriesRemaining).toLocaleString()} kcal detected.`,
        detail: `Intake exceeds today's expenditure target by ${Math.abs(caloriesRemaining).toLocaleString()} kcal.`,
        action: "Moderate carbohydrate and fat density for remaining meals today.",
        badgeColor: COLOR.intelligence,
      };
    }

    return {
      status: "optimal",
      headline: "Caloric & Macronutrient Intake On Target.",
      detail: `Today's energy intake is within ${(CALORIE_DEVIATION_THRESHOLD_PERCENT * 100).toFixed(0)}% of protocol targets. Protein coverage is at ${Math.round((todayMacros.protein / (targetProteinGrams || 1)) * 100)}%.`,
      action: "Maintain current meal timing to support muscle protein synthesis.",
      badgeColor: COLOR.success,
    };
  }, [todayMeals, caloriesRemaining, targetCalories, targetProteinGrams, todayMacros]);

  const handleBackToNutrition = () => {
    navigate(`${basePath}nutrition`);
  };

  return (
    <div
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body} relative`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
    >
      {/* ── Header ── */}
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

        <div className={`inline-flex items-center gap-1.5 px-3 py-1 ${RADIUS.full} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border}`}>
          <Brain className={`w-3.5 h-3.5 ${COLOR.intelligence.text}`} />
          <span className={`text-xs font-semibold uppercase tracking-wider ${COLOR.intelligence.text}`}>
            Active Intelligence
          </span>
        </div>
      </div>

      <div className={`${LAYOUT.screenGutter} pt-4 flex flex-col gap-6 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full`}>

        {/* ── Title ── */}
        <div className="flex flex-col gap-1">
          <span className={`${TYPE.label} ${COLOR.intelligence.text}`}>Physique Telemetry</span>
          <h1 className={`${FONT.display} text-3xl font-bold tracking-tight ${TEXT.primary}`}>
            Nutritional Intelligence
          </h1>
          <p className={`text-sm ${TEXT.secondary}`}>
            Data-driven interpretation of energy balance, hypertrophic compliance, and adherence trends.
          </p>
        </div>

        {/* ── 1. EXECUTIVE DIAGNOSIS HERO ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
          className={`${CARD_RADIUS} ${SURFACE.default} border-2 ${BORDER.default} p-6 relative overflow-hidden shadow-xl flex flex-col gap-4`}
        >
          <div className="flex items-center justify-between">
            <span className={TYPE.label}>Executive Observation</span>
            <div className={`px-2.5 py-0.5 ${RADIUS.full} ${executiveObservation.badgeColor.tint} ${executiveObservation.badgeColor.text} border ${executiveObservation.badgeColor.border} text-xs font-bold uppercase tracking-widest`}>
              {executiveObservation.status.toUpperCase()}
            </div>
          </div>

          <h2 className={`${FONT.display} text-2xl font-bold ${TEXT.primary} leading-tight`}>
            {executiveObservation.headline}
          </h2>

          <p className={`text-sm ${TEXT.secondary} leading-relaxed font-normal`}>
            {executiveObservation.detail}
          </p>

          <div className={`p-3.5 ${RADIUS.md} bg-[var(--surface-subtle)] border ${BORDER.hairline} flex items-center gap-3 mt-1`}>
            <Sparkles className={`w-4 h-4 ${COLOR.warning.text} shrink-0`} />
            <span className={`text-xs font-medium ${TEXT.primary}`}>
              {executiveObservation.action}
            </span>
          </div>
        </motion.div>

        {/* ── 2. METRIC COMPARISON GRID ── */}
        <div className="grid grid-cols-1 @[640px]:grid-cols-2 gap-4">

          {/* Energy Status Card */}
          <div className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 flex flex-col justify-between gap-4`}>
            <div className="flex flex-col gap-1">
              <span className={TYPE.label}>Caloric Expenditure Alignment</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className={`${FONT.display} text-3xl font-bold ${TEXT.primary}`}>
                  {todayCalories.toLocaleString()}
                </span>
                <span className={`text-xs ${TEXT.tertiary}`}>
                  / {targetCalories.toLocaleString()} target
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-xs">
                <span className={TEXT.secondary}>Daily Adherence</span>
                <span className={`font-semibold ${caloriesRemaining >= 0 ? COLOR.success.text : COLOR.warning.text}`}>
                  {Math.round((todayCalories / (targetCalories || 1)) * 100)}%
                </span>
              </div>
              <div className={`h-2.5 ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
                <div
                  className={`h-full ${caloriesRemaining >= 0 ? COLOR.success.solid : COLOR.warning.solid} ${RADIUS.full} transition-all duration-500`}
                  style={{ width: `${Math.min(100, Math.round((todayCalories / (targetCalories || 1)) * 100))}%` }}
                />
              </div>
            </div>

            <p className={TYPE.body.secondary}>
              {caloriesRemaining > 0
                ? `${caloriesRemaining.toLocaleString()} kcal remaining to fulfill active expenditure target.`
                : `${Math.abs(caloriesRemaining).toLocaleString()} kcal above scheduled target today.`}
            </p>
          </div>

          {/* Protein Hypertrophy Threshold */}
          <div className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 flex flex-col justify-between gap-4`}>
            <div className="flex flex-col gap-1">
              <span className={TYPE.label}>Protein Anabolic Threshold</span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className={`${FONT.display} text-3xl font-bold ${COLOR.success.text}`}>
                  {proteinPerKg}
                </span>
                <span className={`text-xs ${TEXT.tertiary}`}>
                  g/kg (target {targetProteinPerKg} g/kg)
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center text-xs">
                <span className={TEXT.secondary}>Protein Target Met</span>
                <span className={`font-semibold ${COLOR.success.text}`}>
                  {Math.round(todayMacros.protein)}g / {targetProteinGrams}g
                </span>
              </div>
              <div className={`h-2.5 ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
                <div
                  className={`h-full ${COLOR.success.solid} ${RADIUS.full} transition-all duration-500`}
                  style={{ width: `${Math.min(100, Math.round((todayMacros.protein / (targetProteinGrams || 1)) * 100))}%` }}
                />
              </div>
            </div>

            <p className={TYPE.body.secondary}>
              Optimal hypertrophic retention threshold is 1.6–2.2g per kg bodyweight.
            </p>
          </div>
        </div>

        {/* ── 3. 7-DAY ADHERENCE TREND ── */}
        <div className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 flex flex-col gap-4`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className={`w-4 h-4 ${TEXT.tertiary}`} />
              <h3 className={`${FONT.display} text-base font-semibold ${TEXT.primary}`}>
                7-Day Nutritional Consistency
              </h3>
            </div>
            <span className={`text-xs font-semibold ${COLOR.intelligence.text}`}>
              {sevenDayAdherence.complianceRate}% adherence
            </span>
          </div>

          {/* Day Bars */}
          <div className="grid grid-cols-7 gap-2 pt-2">
            {sevenDayAdherence.days.map((d, i) => {
              const heightPct = targetCalories > 0 ? Math.min(100, Math.round((d.calories / targetCalories) * 80)) : 0;
              return (
                <div key={i} className="flex flex-col items-center gap-2">
                  <div className={`w-full h-24 ${RADIUS.md} bg-[var(--surface-subtle)] border ${BORDER.hairline} flex flex-col justify-end p-1 relative overflow-hidden`}>
                    {d.isLogged ? (
                      <div
                        className={`w-full ${RADIUS.sm} transition-all duration-500 ${
                          d.isCompliant ? COLOR.success.solid : COLOR.warning.solid
                        }`}
                        style={{ height: `${Math.max(12, heightPct)}%` }}
                      />
                    ) : (
                      <div className="w-full h-1 bg-[var(--border-hairline)] rounded-full self-center my-auto" />
                    )}
                  </div>
                  <span className={`text-[10px] font-semibold uppercase ${d.isLogged ? TEXT.primary : TEXT.disabled}`}>
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-xs pt-3 border-t border-[var(--border-hairline)] text-[var(--text-tertiary)]">
            <span>Average Intake: <strong className={TEXT.primary}>{sevenDayAdherence.avgCalories.toLocaleString()} kcal</strong></span>
            <span>Average Protein: <strong className={COLOR.success.text}>{sevenDayAdherence.avgProtein}g</strong></span>
          </div>
        </div>

        {/* ── 4. ACTIONABLE RECOMMENDATIONS ── */}
        <div className="flex flex-col gap-3">
          <h3 className={`${FONT.display} text-base font-semibold ${TEXT.primary}`}>
            Physique Recommendations
          </h3>

          <div className="flex flex-col gap-2.5">
            {/* Recommendation 1: Protein Distribution */}
            <div className={`p-4 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.hairline} flex items-start gap-3.5`}>
              <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.success.tint} border ${COLOR.success.border} flex items-center justify-center shrink-0 mt-0.5`}>
                <Target className={`w-4 h-4 ${COLOR.success.text}`} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1">
                <span className={`text-sm font-semibold ${TEXT.primary}`}>
                  Protein Pacing & Coverage
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                  {todayMacros.protein >= targetProteinGrams
                    ? `Protein target of ${targetProteinGrams}g is fully met today (${Math.round(todayMacros.protein)}g logged). Focus on even distribution across meals.`
                    : `Currently ${Math.round(targetProteinGrams - todayMacros.protein)}g remaining toward today's ${targetProteinGrams}g target (${proteinPerKg}g/kg logged vs ${targetProteinPerKg}g/kg goal).`}
                </p>
              </div>
            </div>

            {/* Recommendation 2: Carbohydrate Balance */}
            <div className={`p-4 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.hairline} flex items-start gap-3.5`}>
              <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0 mt-0.5`}>
                <TrendingUp className={`w-4 h-4 ${COLOR.intelligence.text}`} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1">
                <span className={`text-sm font-semibold ${TEXT.primary}`}>
                  Glycogen & Energy Fueling
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                  {todayMacros.carbs >= targetCarbsGrams
                    ? `Daily carbohydrate target (${targetCarbsGrams}g) fulfilled. Ensure intake is timed around training sessions for optimal glycogen restoration.`
                    : `Logged ${Math.round(todayMacros.carbs)}g of ${targetCarbsGrams}g carbohydrate target. Space complex carbohydrates before and after training.`}
                </p>
              </div>
            </div>

            {/* Recommendation 3: Caloric Consistency */}
            <div className={`p-4 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.hairline} flex items-start gap-3.5`}>
              <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0 mt-0.5`}>
                <Flame className={`w-4 h-4 ${COLOR.warning.text}`} />
              </div>
              <div className="flex flex-col gap-0.5 flex-1">
                <span className={`text-sm font-semibold ${TEXT.primary}`}>
                  Energy Balance Precision
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                  {Math.abs(caloriesRemaining) <= targetCalories * CALORIE_DEVIATION_THRESHOLD_PERCENT
                    ? `Caloric variance is within the ${(CALORIE_DEVIATION_THRESHOLD_PERCENT * 100).toFixed(0)}% tolerance band (target: ${targetCalories.toLocaleString()} kcal).`
                    : caloriesRemaining > 0
                    ? `Intake is ${caloriesRemaining.toLocaleString()} kcal below protocol target. Fulfill remaining intake to support scheduled training load.`
                    : `Intake exceeds protocol target by ${Math.abs(caloriesRemaining).toLocaleString()} kcal. Adjust subsequent intake accordingly.`}
                </p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
