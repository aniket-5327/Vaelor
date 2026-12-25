/**
 * MealTemplatesPage — Dedicated full-page Meal Templates experience.
 * Accessible from /nutrition/meal-templates with back navigation to /nutrition.
 */

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  ChevronLeft,
  LayoutTemplate,
  Plus,
  Trash2,
  Check,
  Layers
} from "lucide-react";
import type { FoodLog, SubscriptionState } from "../../types";
import { MealTemplate, MEAL_TEMPLATES_MAX } from "../../utils/templates";
import { calcNI } from "../../utils/niHelpers";
import { saveRecentFood } from "../../utils/recentFoods";
import { TemplateBuilderOverlay } from "../TemplateBuilder";
import { isPremiumAccess } from "../../utils/subscription";
import { getCachedPaidEntitlementVerification } from "../../utils/revenuecat";
import { getCachedUsage, remainingToday } from "../../utils/usageLimits";
import { auth } from "../../utils/firebase";
import { UsageLimitSheet } from "../UsageLimitSheet";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { FONT, TYPE } from "../../styles/typography";
import { LAYOUT } from "../../styles/spacing";
import { button } from "../../styles/buttons";

const EASE = [0.16, 1, 0.3, 1] as const;

interface MealTemplatesPageProps {
  answers?: unknown;
  templates?: MealTemplate[];
  onAddTemplate?: (template: MealTemplate) => void;
  onDeleteTemplate?: (id: string) => void;
  onAddFoodLog: (log: FoodLog) => Promise<boolean> | void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  subscriptionState?: SubscriptionState | null;
  onNavigateToVaelorPlus?: () => void;
}

export function MealTemplatesPage({
  templates = [],
  onAddTemplate,
  onDeleteTemplate,
  onAddFoodLog,
  onScroll,
  subscriptionState,
  onNavigateToVaelorPlus,
}: MealTemplatesPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isPreview = import.meta.env.DEV && location.pathname.startsWith('/preview-');
  const basePath = isPreview ? '/preview-' : '/';

  const isVaelorPlus = isPremiumAccess(subscriptionState, undefined, getCachedPaidEntitlementVerification());
  const [showBuilder, setShowBuilder] = useState(false);
  const [loggingTemplateId, setLoggingTemplateId] = useState<string | null>(null);
  const [loggedSuccessId, setLoggedSuccessId] = useState<string | null>(null);
  const [showFoodLimitSheet, setShowFoodLimitSheet] = useState(false);
  const isLoggingRef = useRef(false);

  // Quick calculate macros for a template
  const calculateTemplateTotals = (template: MealTemplate) => {
    let totalCals = 0;
    let totalP = 0;
    let totalC = 0;
    let totalF = 0;

    template.items.forEach((item) => {
      const ni = calcNI(item.food, item.qty, item.unit);
      totalCals += ni.calories;
      totalP += ni.protein;
      totalC += ni.carbs;
      totalF += ni.fat;
    });

    return {
      calories: Math.round(totalCals),
      protein: Math.round(totalP * 10) / 10,
      carbs: Math.round(totalC * 10) / 10,
      fats: Math.round(totalF * 10) / 10,
    };
  };

  const handleLogTemplate = async (template: MealTemplate) => {
    if (isLoggingRef.current) return;

    // Preflight quota check: prevent partial logging of a multi-item template
    if (!isVaelorPlus) {
      const currentUsage = getCachedUsage(auth.currentUser?.uid ?? "guest");
      const remaining = remainingToday(currentUsage, "foodLog");
      if (template.items.length > remaining) {
        setShowFoodLimitSheet(true);
        return;
      }
    }

    isLoggingRef.current = true;
    setLoggingTemplateId(template.id);

    try {
      const sharedTs = Date.now();
      let allSuccess = true;

      for (let idx = 0; idx < template.items.length; idx++) {
        const item = template.items[idx];
        const ni = calcNI(item.food, item.qty, item.unit);
        const label = `${item.food.name} (${item.qty}${item.unit})`;
        const result = await onAddFoodLog({
          id: `${sharedTs}_${idx}`,
          name: label,
          calories: Math.round(ni.calories),
          protein: Math.round(ni.protein * 10) / 10,
          carbs: Math.round(ni.carbs * 10) / 10,
          fats: Math.round(ni.fat * 10) / 10,
          timestamp: sharedTs + idx,
        });

        if (result === false) {
          allSuccess = false;
          break;
        }

        saveRecentFood(item.food, item.qty, item.unit);
      }

      if (allSuccess) {
        setLoggedSuccessId(template.id);
      }
    } finally {
      setTimeout(() => {
        setLoggedSuccessId(null);
        setLoggingTemplateId(null);
        isLoggingRef.current = false;
      }, 1000);
    }
  };

  const handleSaveNewTemplate = (template: MealTemplate) => {
    onAddTemplate?.(template);
    setShowBuilder(false);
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
      {/* ── Top Header ── */}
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

        <button
          type="button"
          onClick={() => setShowBuilder(true)}
          disabled={templates.length >= MEAL_TEMPLATES_MAX}
          className={`inline-flex items-center gap-1.5 py-1.5 px-3 ${RADIUS.full} ${COLOR.warning.tint} border ${COLOR.warning.border} ${COLOR.warning.text} text-xs font-semibold uppercase tracking-wider hover:brightness-110 active:scale-95 transition-all disabled:opacity-50`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Template</span>
        </button>
      </div>

      <div className={`${LAYOUT.screenGutter} pt-4 flex flex-col gap-6 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full`}>

        {/* ── Title & Intro ── */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className={`${TYPE.label} ${COLOR.warning.text}`}>Saved Presets</span>
            <span className={`text-xs ${TEXT.tertiary}`}>
              {templates.length} / {MEAL_TEMPLATES_MAX} templates
            </span>
          </div>
          <h1 className={`${FONT.display} text-3xl font-bold tracking-tight ${TEXT.primary}`}>
            Meal Templates
          </h1>
          <p className={`text-sm ${TEXT.secondary}`}>
            Save your favorite ingredient combinations and log multi-item meals in one tap.
          </p>
        </div>

        {/* ── Templates List ── */}
        {templates.length === 0 ? (
          <div className={`p-10 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col items-center justify-center text-center gap-4 shadow-lg my-4`}>
            <div className={`w-14 h-14 ${RADIUS.full} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center`}>
              <LayoutTemplate className={`w-7 h-7 ${COLOR.warning.text}`} />
            </div>

            <div className="flex flex-col gap-1 max-w-xs">
              <h3 className={`${FONT.display} text-lg font-bold ${TEXT.primary}`}>
                No Saved Templates
              </h3>
              <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
                Create custom meal presets for breakfasts, post-workout shakes, or regular dinners for instant logging.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowBuilder(true)}
              className={`${button("primary", "lg")} text-xs uppercase tracking-widest font-semibold px-6 mt-1`}
            >
              <Plus className="w-4 h-4 mr-1.5" />
              Create First Template
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-4">
            {templates.map((template) => {
              const totals = calculateTemplateTotals(template);
              const isLogging = loggingTemplateId === template.id;
              const isSuccess = loggedSuccessId === template.id;

              return (
                <motion.div
                  key={template.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 flex flex-col justify-between gap-4 shadow-md relative overflow-hidden group hover:border-[var(--border-strong)] transition-all`}
                >
                  {/* Template Header */}
                  <div className="flex justify-between items-start gap-3">
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Layers className={`w-4 h-4 ${COLOR.warning.text}`} />
                        <h3 className={`${FONT.display} text-lg font-bold ${TEXT.primary} truncate`}>
                          {template.name}
                        </h3>
                      </div>
                      <span className={`text-xs ${TEXT.tertiary} mt-0.5`}>
                        {template.items.length} {template.items.length === 1 ? "ingredient" : "ingredients"}
                      </span>
                    </div>

                    {onDeleteTemplate && (
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(template.id)}
                        className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -my-2 ${TEXT.disabled} hover:${COLOR.danger.text} active:scale-90 transition-colors`}
                        aria-label={`Delete template: ${template.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Macro Totals Bar */}
                  <div className={`p-3.5 ${RADIUS.md} bg-[var(--recessed-chip)] border ${BORDER.hairline} flex items-center justify-between`}>
                    <div className="flex flex-col">
                      <span className={`${FONT.display} text-2xl font-bold ${TEXT.primary} leading-none`}>
                        {totals.calories.toLocaleString()}
                      </span>
                      <span className={`text-xs uppercase font-semibold ${TEXT.tertiary} mt-1`}>kcal</span>
                    </div>

                    <div className="flex items-center gap-3.5 sm:gap-4">
                      {/* Protein */}
                      <div className="flex flex-col items-center">
                        <span className={`${FONT.display} text-base @[480px]:text-lg font-bold ${COLOR.success.text} leading-none`}>
                          {totals.protein}g
                        </span>
                        <span className="text-[10px] uppercase font-semibold text-[var(--text-tertiary)] tracking-wider mt-1">
                          Protein
                        </span>
                      </div>

                      {/* Carbs */}
                      <div className="flex flex-col items-center">
                        <span className={`${FONT.display} text-base @[480px]:text-lg font-bold ${COLOR.intelligence.text} leading-none`}>
                          {totals.carbs}g
                        </span>
                        <span className="text-[10px] uppercase font-semibold text-[var(--text-tertiary)] tracking-wider mt-1">
                          Carbs
                        </span>
                      </div>

                      {/* Fats */}
                      <div className="flex flex-col items-center">
                        <span className={`${FONT.display} text-base @[480px]:text-lg font-bold ${COLOR.warning.text} leading-none`}>
                          {totals.fats}g
                        </span>
                        <span className="text-[10px] uppercase font-semibold text-[var(--text-tertiary)] tracking-wider mt-1">
                          Fats
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Food Items List */}
                  <div className="flex flex-col gap-1.5 border-t border-[var(--border-hairline)] pt-3">
                    {template.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs">
                        <span className={`${TEXT.secondary} truncate pr-2`}>
                          {item.food.name}
                        </span>
                        <span className={`${TEXT.tertiary} shrink-0 font-medium`}>
                          {item.qty}{item.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Log Meal Button */}
                  <button
                    type="button"
                    onClick={() => handleLogTemplate(template)}
                    disabled={isLogging}
                    className={`w-full py-3 ${RADIUS.md} text-xs uppercase tracking-widest font-semibold transition-all border shadow-sm ${
                      isSuccess
                        ? `${COLOR.success.solid} text-white ${COLOR.success.border}`
                        : `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text} hover:brightness-110 active:scale-[0.99]`
                    }`}
                  >
                    {isSuccess ? (
                      <span className="inline-flex items-center justify-center gap-1.5">
                        <Check className="w-4 h-4" /> Meal Logged!
                      </span>
                    ) : isLogging ? (
                      "Logging..."
                    ) : (
                      "Log This Meal"
                    )}
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}

      </div>

      {/* Template Builder Modal Overlay */}
      <AnimatePresence>
        {showBuilder && (
          <TemplateBuilderOverlay
            onCancel={() => setShowBuilder(false)}
            onSave={handleSaveNewTemplate}
          />
        )}
      </AnimatePresence>

      <UsageLimitSheet
        feature="foodLog"
        isOpen={showFoodLimitSheet}
        onDismiss={() => setShowFoodLimitSheet(false)}
        onUnlock={() => {
          setShowFoodLimitSheet(false);
          onNavigateToVaelorPlus?.();
        }}
      />
    </div>
  );
}
