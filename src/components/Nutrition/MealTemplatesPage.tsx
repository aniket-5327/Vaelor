/**
 * MealTemplatesPage — Dedicated full-page Meal Templates experience.
 * Accessible from /nutrition/meal-templates with back navigation to /nutrition.
 */

import React, { useState, useRef, useEffect } from "react";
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
import { FONT, TYPE, NUMERIC } from "../../styles/typography";
import { LAYOUT } from "../../styles/spacing";
import { badge } from "../../styles/badges";
import { button } from "../../styles/buttons";
import { AmbientPageGlow } from "../AmbientPageGlow";

const EASE = [0.16, 1, 0.3, 1] as const;

interface MealTemplatesPageProps {
  answers?: unknown;
  templates?: MealTemplate[];
  onAddTemplate?: (template: MealTemplate) => Promise<boolean> | void;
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
  const [logError, setLogError] = useState<string | null>(null);
  const [confirmDeleteTemplateId, setConfirmDeleteTemplateId] = useState<string | null>(null);
  const [showFoodLimitSheet, setShowFoodLimitSheet] = useState(false);
  const isLoggingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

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
    setLogError(null);

    // Preflight quota check: prevent partial logging of a multi-item template
    if (!isVaelorPlus) {
      const uid = auth.currentUser?.uid;
      if (!uid) {
        setLogError("Sign in required to check daily logging limits.");
        return;
      }
      const currentUsage = getCachedUsage(uid);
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
      let loggedCount = 0;
      let failedItemName: string | null = null;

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
          failedItemName = item.food.name;
          break;
        }

        loggedCount += 1;
        saveRecentFood(item.food, item.qty, item.unit);
      }

      if (failedItemName) {
        setLogError(
          `Logged ${loggedCount} of ${template.items.length} ingredients — stopped on "${failedItemName}". Check health data consent in Profile ▸ Settings, your daily logging limit, or device storage.`
        );
      } else {
        setLoggedSuccessId(template.id);
      }
    } finally {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        setLoggedSuccessId(null);
        setLoggingTemplateId(null);
        isLoggingRef.current = false;
      }, 1000);
    }
  };

  const handleSaveNewTemplate = async (template: MealTemplate): Promise<boolean> => {
    const result = await onAddTemplate?.(template);
    if (result === false) return false;
    setShowBuilder(false);
    return true;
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
        {/* ── Unified Sub-Page Header ── */}
        <div className="pt-2 pb-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 -ml-2 min-w-0">
              <button
                type="button"
                onClick={handleBackToNutrition}
                className={`p-2 ${RADIUS.md} ${TEXT.secondary} hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:scale-95 transition-all shrink-0`}
                aria-label="Back to Nutrition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h1 className={`${TYPE.heading.title} sm:text-3xl truncate`}>
                Meal Templates
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setShowBuilder(true)}
              disabled={templates.length >= MEAL_TEMPLATES_MAX}
              className={`${button("secondary", "sm")} gap-1 uppercase tracking-[0.06em] whitespace-nowrap shrink-0`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Template</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className={TYPE.body.secondary}>
              Save ingredient combinations and log multi-item meals in one tap.
            </p>
            <span className={`${badge("neutral")} shrink-0 tabular-nums`}>
              {templates.length}/{MEAL_TEMPLATES_MAX}
            </span>
          </div>

          {templates.length >= MEAL_TEMPLATES_MAX && (
            <p className={`text-xs ${COLOR.warning.text}`}>
              Limit reached (10/10) — delete one to add another.
            </p>
          )}
        </div>

        {logError && (
          <div
            role="alert"
            className={`p-3.5 ${CARD_RADIUS} ${COLOR.danger.tint} border ${COLOR.danger.border} text-xs ${COLOR.danger.text} leading-relaxed`}
          >
            {logError}
          </div>
        )}

        {/* ── Templates List ── */}
        {templates.length === 0 ? (
          <div className={`p-8 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col items-center justify-center text-center gap-4`}>
            <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center`}>
              <LayoutTemplate className={`w-4 h-4 ${COLOR.warning.text}`} />
            </div>

            <div className="flex flex-col gap-1 max-w-xs">
              <h3 className={TYPE.subheading}>
                No Saved Templates
              </h3>
              <p className={TYPE.body.secondary}>
                Create custom meal presets for breakfasts, post-workout shakes, or regular dinners for instant logging.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowBuilder(true)}
              className={`${button("primary", "lg")} gap-1.5 uppercase tracking-[0.08em] text-xs`}
            >
              <Plus className="w-4 h-4" />
              Create First Template
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-4">
            {templates.map((template) => {
              const totals = calculateTemplateTotals(template);
              const isAnyLogging = loggingTemplateId !== null;
              const isLogging = loggingTemplateId === template.id;
              const isSuccess = loggedSuccessId === template.id;

              return (
                <motion.div
                  key={template.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: EASE }}
                  className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 flex flex-col justify-between gap-4 relative overflow-hidden group hover:border-[var(--border-strong)] transition-all`}
                >
                  {/* Template Header */}
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                        <Layers className={`w-4 h-4 ${COLOR.warning.text}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className={`${TYPE.subheading} truncate`}>
                          {template.name}
                        </h3>
                        <span className={`${TYPE.body.secondary} tabular-nums`}>
                          {template.items.length} {template.items.length === 1 ? "ingredient" : "ingredients"}
                        </span>
                      </div>
                    </div>

                    {onDeleteTemplate && (
                      confirmDeleteTemplateId === template.id ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTemplateId(null)}
                            className={`${button("secondary", "sm")} !h-8 !px-2.5`}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTemplate(template.id);
                              setConfirmDeleteTemplateId(null);
                            }}
                            className={`${button("danger", "sm")} !h-8 !px-2.5 ${COLOR.danger.tint}`}
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTemplateId(template.id)}
                          className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -my-2 ${TEXT.disabled} hover:text-[var(--color-danger-text)] active:scale-90 transition-colors shrink-0`}
                          aria-label={`Delete template: ${template.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>

                  {/* Macro Totals Bar */}
                  <div className={`p-3 ${RADIUS.md} bg-[var(--recessed-chip)] border ${BORDER.hairline} grid grid-cols-4 gap-2`}>
                    <div className="flex flex-col items-center">
                      <span className={`${NUMERIC.compact} !text-base @[480px]:!text-lg`}>
                        {totals.calories.toLocaleString()}
                      </span>
                      <span className={`text-xs font-medium ${TEXT.tertiary} mt-1`}>kcal</span>
                    </div>

                    {/* Protein */}
                    <div className="flex flex-col items-center">
                      <span className={`${NUMERIC.compact} !text-base @[480px]:!text-lg ${COLOR.success.text}`}>
                        {Math.round(totals.protein)}g
                      </span>
                      <span className={`text-xs font-medium ${TEXT.tertiary} mt-1`}>
                        Prot
                      </span>
                    </div>

                    {/* Carbs */}
                    <div className="flex flex-col items-center">
                      <span className={`${NUMERIC.compact} !text-base @[480px]:!text-lg ${COLOR.intelligence.text}`}>
                        {Math.round(totals.carbs)}g
                      </span>
                      <span className={`text-xs font-medium ${TEXT.tertiary} mt-1`}>
                        Carb
                      </span>
                    </div>

                    {/* Fats */}
                    <div className="flex flex-col items-center">
                      <span className={`${NUMERIC.compact} !text-base @[480px]:!text-lg ${COLOR.warning.text}`}>
                        {Math.round(totals.fats)}g
                      </span>
                      <span className={`text-xs font-medium ${TEXT.tertiary} mt-1`}>
                        Fat
                      </span>
                    </div>
                  </div>

                  {/* Food Items List */}
                  <div className={`flex flex-col gap-1.5 border-t ${BORDER.hairline} pt-3`}>
                    {template.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs gap-2">
                        <span className={`${TEXT.secondary} truncate`}>
                          {item.food.name}
                        </span>
                        <span className={`${TEXT.tertiary} shrink-0 font-medium tabular-nums`}>
                          {item.qty}{item.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Log Meal Button */}
                  <button
                    type="button"
                    onClick={() => handleLogTemplate(template)}
                    disabled={isAnyLogging}
                    className={`w-full ${
                      isSuccess
                        ? button("primary", "md")
                        : button("secondary", "md")
                    } uppercase tracking-[0.08em] text-xs ${
                      !isSuccess ? `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text} hover:bg-[var(--color-warning-border)]` : ""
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
