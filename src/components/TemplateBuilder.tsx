/**
 * TemplateBuilderOverlay
 *
 * Full-screen template creation UI.
 * Shared modal-shell standard: z-[100] backdrop, z-[110] panel.
 * All NI state is isolated from ProgressScreen's food modal state.
 * Slide-up animation signals navigation, not dialog nesting.
 */

import React, { useState, useRef as useReactRef } from "react";
import { motion } from "motion/react";
import { X, Plus, Trash2, BookOpen } from "lucide-react";
import { NIFood } from "../types";
import { MealTemplate, TemplateItem, createTemplateId, SCHEMA_VERSION } from "../utils/templates";
import { NISearchBox } from "./NISearchBox";
import { NumericInput } from "./NumericInput";
import { calcNI } from "../utils/niHelpers";
import { formatScore } from "../utils/formatters";
import { FOOD_LOG_LIMITS } from "../utils/storageSync";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT, NUMERIC, TYPE } from "../styles/typography";
import { button } from "../styles/buttons";
import { SectionHeading } from "./SectionHeading";
import { useBackHandler } from "../utils/backButtonRegistry";

interface TemplateBuilderOverlayProps {
  onSave: (template: MealTemplate) => Promise<boolean> | boolean | void;
  onCancel: () => void;
}

export function TemplateBuilderOverlay({ onSave, onCancel }: TemplateBuilderOverlayProps) {
  // ── Builder-isolated state (never touches ProgressScreen niSelected etc.) ──
  const [builderName, setBuilderName] = useState("");
  const [builderItems, setBuilderItems] = useState<TemplateItem[]>([]);

  // Add-food sub-flow state
  const [addingFood, setAddingFood] = useState(false);
  const [builderSelected, setBuilderSelected] = useState<NIFood | null>(null);
  const [builderQty, setBuilderQty] = useState<number | "">(100);
  const [builderUnit, setBuilderUnit] = useState<"g" | "serving" | "piece">("g");
  const [itemError, setItemError] = useState<string | null>(null);

  // Layered Back & Escape: selected food -> add-food sub-flow -> close builder.
  const handleLayeredDismiss = React.useCallback(() => {
    if (builderSelected) {
      setBuilderSelected(null);
      setItemError(null);
      return;
    }
    if (addingFood) {
      setAddingFood(false);
      setItemError(null);
      return;
    }
    onCancel();
  }, [builderSelected, addingFood, onCancel]);

  useBackHandler(true, handleLayeredDismiss);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleLayeredDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleLayeredDismiss]);

  const builderSearchRef = useReactRef<HTMLDivElement>(null);

  // Double-submit guard. The ref flips synchronously — a `useState`-only check
  // would only reflect the new value after a re-render, so a second tap (ghost
  // click / laggy Android WebView) arriving before React commits would slip
  // through and create a duplicate template. The state below exists purely to
  // drive the button's `disabled` styling.
  const isSavingRef = useReactRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset unit and qty when a new food is selected from search
  React.useEffect(() => {
    if (builderSelected) {
      setBuilderUnit("g");
      setBuilderQty(100);
    }
  }, [builderSelected]);

  // Reset qty to a sensible default when unit changes
  React.useEffect(() => {
    if (builderUnit === "g") setBuilderQty(100);
    else if (builderUnit === "piece" || builderUnit === "serving") setBuilderQty(1);
  }, [builderUnit]);

  const builderQtyNum = typeof builderQty === "number" ? builderQty : 0;
  const builderQtyInvalid = builderQty !== "" && builderQtyNum <= 0;
  const builderMaxQty = builderUnit === "g" ? 5000 : 100;

  const builderPreview = React.useMemo(() => {
    if (!builderSelected || builderQtyNum <= 0 || !Number.isFinite(builderQtyNum)) return null;
    return calcNI(builderSelected, builderQtyNum, builderUnit);
  }, [builderSelected, builderQtyNum, builderUnit]);

  const totals = React.useMemo(() => {
    return builderItems.reduce(
      (acc, item) => {
        const ni = calcNI(item.food, item.qty, item.unit);
        return {
          cal: acc.cal + ni.calories,
          pro: acc.pro + ni.protein,
          carb: acc.carb + ni.carbs,
          fat: acc.fat + ni.fat,
        };
      },
      { cal: 0, pro: 0, carb: 0, fat: 0 }
    );
  }, [builderItems]);

  const canSave = builderName.trim().length > 0 && builderItems.length > 0;
  const ITEMS_MAX = 15;

  const handleAddItem = () => {
    if (!builderSelected || !builderPreview || builderQtyNum <= 0) return;
    const duplicate = builderItems.some(
      (item) => item.food.name.trim().toLowerCase() === builderSelected.name.trim().toLowerCase()
    );
    if (duplicate) {
      setItemError(`"${builderSelected.name}" is already in this template.`);
      return;
    }
    if (
      builderPreview.calories > FOOD_LOG_LIMITS.MAX_CALORIES ||
      builderPreview.protein > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS ||
      builderPreview.carbs > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS ||
      builderPreview.fat > FOOD_LOG_LIMITS.MAX_MACRO_GRAMS
    ) {
      setItemError(
        `Item exceeds maximum supported limits (${FOOD_LOG_LIMITS.MAX_CALORIES.toLocaleString()} kcal or ${FOOD_LOG_LIMITS.MAX_MACRO_GRAMS.toLocaleString()} g per macro).`
      );
      return;
    }
    setItemError(null);
    setBuilderItems((prev) => [...prev, { food: builderSelected, qty: builderQtyNum, unit: builderUnit }]);
    setBuilderSelected(null);
    setBuilderQty(100);
    setBuilderUnit("g");
    setAddingFood(false);
  };

  const handleRemoveItem = (idx: number) => {
    setBuilderItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (isSavingRef.current || !canSave) return;
    isSavingRef.current = true;
    setSaving(true);
    setSaveError(null);
    const now = Date.now();
    const template: MealTemplate = {
      id: createTemplateId(),
      name: builderName.trim().slice(0, 40),
      createdAt: now,
      updatedAt: now,
      items: builderItems,
      schemaVersion: SCHEMA_VERSION,
    };
    try {
      const saved = await onSave(template);
      if (saved === false) {
        setSaveError(
          "Could not save template. Check health data consent in Profile ▸ Settings and device storage, then try again."
        );
      }
    } catch {
      setSaveError("Could not save template. Please try again.");
    } finally {
      isSavingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Panel */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        style={{ willChange: "transform, opacity", maxHeight: "min(90vh, 640px)" }}
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${
          addingFood && !builderSelected ? 'min-h-[450px]' : ''
        }`}
      >
      {/* ── Header ── */}
      <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
            <BookOpen className={`w-4 h-4 ${COLOR.warning.text}`} />
          </div>
          <SectionHeading asTitle variant="neutral">
            Add Template
          </SectionHeading>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 ${RADIUS.md} ${TEXT.disabled} hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors`}
          aria-label="Cancel"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* ── Scrollable body ── */}
      <div
        className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
      >
        {/* Template name input */}
        <div className="flex flex-col gap-1.5">
          <label className={`text-xs uppercase font-sans tracking-[0.15em] ${TEXT.disabled}`}>
            Template Name
          </label>
          <input
            type="text"
            value={builderName}
            maxLength={40}
            placeholder="e.g. Morning Protein Meal"
            onChange={(e) => setBuilderName(e.target.value)}
            className={`w-full ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-4 py-3 ${TEXT.primary} text-sm outline-none focus:${COLOR.warning.border} transition-all ${FONT.body} placeholder:${TEXT.disabled}`}
            autoFocus
          />
        </div>

        {/* Items list */}
        {builderItems.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label className={`text-xs uppercase font-sans tracking-[0.15em] ${TEXT.disabled}`}>
              Foods · {builderItems.length}/{ITEMS_MAX}
            </label>
            <div className="flex flex-col gap-1.5">
              {builderItems.map((item, i) => {
                const ni = calcNI(item.food, item.qty, item.unit);
                return (
                  <div
                    key={i}
                    className={`flex items-center gap-3 px-3.5 py-2.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}
                  >
                    <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                      <span className={`text-xs ${TEXT.primary} font-medium truncate`}>{item.food.name}</span>
                      <span className={`text-xs ${TEXT.tertiary} font-sans tabular-nums`}>
                        {item.qty}{item.unit} · {Math.round(ni.calories)} kcal · {formatScore(ni.protein)}g P · {formatScore(ni.carbs)}g C · {formatScore(ni.fat)}g F
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(i)}
                      aria-label={`Remove ${item.food.name}`}
                      className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 ${TEXT.disabled} hover:text-[var(--color-danger-text)] transition-colors shrink-0`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Add Food sub-flow */}
        {addingFood ? (
          <div className={`flex flex-col gap-3 p-4 ${CARD_RADIUS} border ${COLOR.warning.border} ${COLOR.warning.tint}`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs uppercase font-sans tracking-[0.15em] ${COLOR.warning.text} opacity-70`}>
                Add Food
              </span>
              <button
                type="button"
                onClick={() => {
                  setAddingFood(false);
                  setBuilderSelected(null);
                }}
                aria-label="Close Add Food"
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 -my-2 ${TEXT.disabled} hover:text-[var(--text-primary)] transition-colors`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div ref={builderSearchRef} className="relative z-50">
              <NISearchBox
                onSelect={setBuilderSelected}
                niSelected={builderSelected}
                onSearchActiveChange={() => {}}
                niSearchRef={builderSearchRef}
                autoFocus
              />
            </div>

            {builderSelected && (
              <>
                {/* Qty + Unit */}
                <div className="flex gap-3 items-end">
                  <div className="flex flex-col gap-1 flex-1">
                    <label className={`text-xs uppercase font-sans tracking-widest ${TEXT.disabled}`}>
                      Quantity
                    </label>
                    <NumericInput
                      aria-label="Quantity"
                      allowDecimals
                      min="0"
                      max={builderMaxQty}
                      value={builderQty}
                      placeholder={builderUnit === "g" ? "grams" : builderUnit === "piece" ? "pieces" : "servings"}
                      onChange={(val) => setBuilderQty(val)}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-4 py-2.5 ${TEXT.primary} text-sm tabular-nums outline-none focus:border-[var(--color-warning-border)] transition-all ${FONT.body}`}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className={`text-xs uppercase font-sans tracking-widest ${TEXT.disabled}`}>
                      Unit
                    </label>
                    <div className="flex gap-1">
                      {(["g", "serving", "piece"] as const)
                        .filter((u) => {
                          if (u === "g") return true;
                          if (u === "serving") return !!(builderSelected?.gramsPerServing && builderSelected.gramsPerServing > 0);
                          if (u === "piece") return !!(builderSelected?.gramsPerPiece && builderSelected.gramsPerPiece > 0);
                          return false;
                        })
                        .map((u) => (
                          <button
                            key={u}
                            onClick={() => setBuilderUnit(u)}
                            className={`px-2.5 py-2 ${RADIUS.sm} text-xs font-sans uppercase tracking-wide border transition-all ${
                              builderUnit === u
                                ? `${COLOR.warning.tint} ${COLOR.warning.border} ${COLOR.warning.text}`
                                : `${SURFACE.default} border ${BORDER.hairline} ${TEXT.disabled} hover:${BORDER.strong} hover:${TEXT.secondary}`
                            }`}
                          >
                            {u}
                          </button>
                        ))}
                    </div>
                  </div>
                </div>

                {builderQtyInvalid && (
                  <p className={`text-xs ${COLOR.danger.text}`}>
                    Enter a quantity greater than 0.
                  </p>
                )}

                {itemError && (
                  <div role="alert" className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
                    {itemError}
                  </div>
                )}

                {/* Macro preview */}
                {builderPreview && (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: "Cal", value: String(Math.round(builderPreview.calories)), color: TEXT.primary },
                      { label: "P", value: `${formatScore(builderPreview.protein)}g`, color: COLOR.success.text },
                      { label: "C", value: `${formatScore(builderPreview.carbs)}g`, color: COLOR.intelligence.text },
                      { label: "F", value: `${formatScore(builderPreview.fat)}g`, color: COLOR.warning.text },
                    ].map((m) => (
                      <div key={m.label} className={`flex flex-col items-center gap-0.5 bg-[var(--recessed-chip)] ${RADIUS.md} py-2 px-1`}>
                        <span className={`${NUMERIC.inline} text-sm leading-none ${m.color}`}>{m.value}</span>
                        <span className={`text-xs ${TEXT.disabled} font-sans uppercase`}>{m.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Confirm add */}
                <button
                  type="button"
                  onClick={handleAddItem}
                  disabled={!builderPreview}
                  className={`w-full ${button("primary", "md")} text-xs uppercase tracking-[0.08em]`}
                >
                  Add to Template
                </button>
              </>
            )}
          </div>
        ) : builderItems.length < ITEMS_MAX ? (
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setAddingFood(true)}
              disabled={builderName.trim().length === 0}
              className={`flex items-center justify-center gap-2 w-full py-3 ${RADIUS.md} border transition-all text-xs font-sans font-semibold uppercase tracking-[0.08em] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ${
                builderName.trim().length === 0
                  ? `border-dashed ${BORDER.default} ${TEXT.disabled} opacity-50 cursor-not-allowed shadow-none`
                  : `border-solid ${COLOR.warning.border} ${COLOR.warning.tint} ${COLOR.warning.text} hover:border-[var(--color-warning-ring)]`
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Food
            </button>
            {builderName.trim().length === 0 && (
              <span className={`${TYPE.body.secondary} text-center`}>
                Enter a template name first.
              </span>
            )}
          </div>
        ) : null}

        {/* Totals row (when items exist) */}
        {builderItems.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label className={TYPE.label}>
              Total Nutrition
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Cal", value: Math.round(totals.cal), color: TEXT.primary },
                { label: "Protein", value: `${Math.round(totals.pro)}g`, color: COLOR.success.text },
                { label: "Carbs", value: `${Math.round(totals.carb)}g`, color: COLOR.intelligence.text },
                { label: "Fat", value: `${Math.round(totals.fat)}g`, color: COLOR.warning.text },
              ].map((m) => (
                <div key={m.label} className={`flex flex-col items-center gap-0.5 ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} py-2.5 px-1`}>
                  <span className={`${NUMERIC.compact} !text-base leading-none ${m.color}`}>{m.value}</span>
                  <span className={`text-xs ${TEXT.disabled} font-sans uppercase`}>{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {saveError && (
          <div
            role="alert"
            className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} leading-relaxed`}
          >
            {saveError}
          </div>
        )}

        {/* Save button (bottom of scrollable area) */}
        <button
          onClick={handleSave}
          disabled={!canSave || saving}
          className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}
        >
          {saving ? "Saving…" : "Save Template"}
        </button>
      </div>
      </motion.div>
    </div>
  );
}
