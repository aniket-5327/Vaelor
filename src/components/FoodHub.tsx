/**
 * FoodHub — Food logging hub component.
 *
 * Phase B target: all food state, NI, manual entry, templates, and barcode
 * scanner will be extracted from ProgressScreen into this component.
 * Rendered from NutritionScreen once migration is complete.
 *
 * Phase B.1 (current): template state and logic moved in.
 * Remaining (B.2+): NI, manual entry, barcode scanner, food modal.
 *
 * Returns null until all food UI has been migrated (Phase C).
 */

import { useState, useEffect, useRef as useReactRef } from "react";
import { OnboardingAnswers, FoodLog } from "../types";
import { FoodFlow } from "./NutritionScreen";
import {
  loadTemplates,
  saveTemplate,
  deleteTemplate,
  MealTemplate,
} from "../utils/templates";
import { TemplateBuilderOverlay } from "./TemplateBuilder";
import { calcNI } from "../utils/niHelpers";
import { saveRecentFood } from "../utils/recentFoods";

export interface FoodHubProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  biomechanics: any;
  onAddFoodLog: (log: FoodLog) => void;
  activeFlow: FoodFlow | null;
  onFlowConsumed: () => void;
}

export default function FoodHub({
  onAddFoodLog,
  activeFlow,
  onFlowConsumed,
}: FoodHubProps) {

  // ── Meal Templates state ───────────────────────────────────────────────────
  const [templates, setTemplates] = useState<MealTemplate[]>(() => loadTemplates());
  const [activeTemplate, setActiveTemplate] = useState<MealTemplate | null>(null);
  const [templatePreviewVisible, setTemplatePreviewVisible] = useState(false);
  const [showTemplateBuilder, setShowTemplateBuilder] = useState(false);
  const [chipMenuTemplate, setChipMenuTemplate] = useState<MealTemplate | null>(null);
  const [templateToastVisible, setTemplateToastVisible] = useState(false);
  const [loggingTemplate, setLoggingTemplate] = useState(false);
  const templateToastTimerRef = useReactRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup toast timer on unmount to prevent setState after unmount
  useEffect(() => {
    return () => {
      if (templateToastTimerRef.current) clearTimeout(templateToastTimerRef.current);
    };
  }, []);

  // ── activeFlow consumption ─────────────────────────────────────────────────
  // Consume the flow request once; open the matching UI.
  // B.2+ will add "modal" | "barcode" | "manual" branches here.
  useEffect(() => {
    if (!activeFlow) return;
    onFlowConsumed();
    if (activeFlow === "templates") {
      setShowTemplateBuilder(true);
    }
    // "modal" | "manual" | "barcode" handled in future phases
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFlow]);

  // ── Template handlers ──────────────────────────────────────────────────────
  const showTemplateToast = () => {
    if (templateToastTimerRef.current) clearTimeout(templateToastTimerRef.current);
    setTemplateToastVisible(true);
    templateToastTimerRef.current = setTimeout(() => {
      setTemplateToastVisible(false);
    }, 2200);
  };

  const handleLogTemplate = (template: MealTemplate) => {
    // Double-submit guard: first tap wins, second tap is a no-op
    if (loggingTemplate) return;
    setLoggingTemplate(true);
    const sharedTs = Date.now();
    template.items.forEach((item, idx) => {
      const ni = calcNI(item.food, item.qty, item.unit);
      const label = `${item.food.name} (${item.qty}${item.unit})`;
      onAddFoodLog({
        id: `${sharedTs}_${idx}`,
        name: label,
        calories: ni.calories,
        protein: ni.protein,
        carbs: ni.carbs,
        fats: ni.fat,
        timestamp: sharedTs + idx,
      });
      saveRecentFood(item.food, item.qty, item.unit);
    });
    setLoggingTemplate(false);
    setTemplatePreviewVisible(false);
    setActiveTemplate(null);
    showTemplateToast();
  };

  /** Close the TemplateBuilder (optionally saving first). */
  const closeTemplateBuilderOverlay = (templateToSave?: Parameters<typeof saveTemplate>[0]) => {
    if (templateToSave) {
      const updated = saveTemplate(templateToSave);
      setTemplates(updated);
    }
    setShowTemplateBuilder(false);
  };

  // ── Template delete helper ─────────────────────────────────────────────────
  const handleDeleteTemplate = (id: string) => {
    const updated = deleteTemplate(id);
    setTemplates(updated);
    setChipMenuTemplate(null);
  };

  // Suppress unused-variable warnings for state not yet wired to JSX.
  // These will be consumed when the food modal UI is added in Phase B.2+.
  void templates;
  void activeTemplate;
  void setActiveTemplate;
  void templatePreviewVisible;
  void chipMenuTemplate;
  void setChipMenuTemplate;
  void templateToastVisible;
  void handleLogTemplate;
  void handleDeleteTemplate;
  void showTemplateBuilder;
  void closeTemplateBuilderOverlay;
  void TemplateBuilderOverlay;

  // Returns null until the full food UI is migrated (Phase C).
  return null;
}
