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
import { X, Plus, Trash2 } from "lucide-react";
import { NIFood } from "../types";
import { MealTemplate, TemplateItem, createTemplateId, SCHEMA_VERSION } from "../utils/templates";
import { NISearchBox } from "./NISearchBox";
import { calcNI } from "../utils/niHelpers";
import { formatScore } from "../utils/formatters";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { button } from "../styles/buttons";

interface TemplateBuilderOverlayProps {
  onSave: (template: MealTemplate) => void;
  onCancel: () => void;
}

export function TemplateBuilderOverlay({ onSave, onCancel }: TemplateBuilderOverlayProps) {
  // ── Builder-isolated state (never touches ProgressScreen niSelected etc.) ──
  const [builderName, setBuilderName] = useState("");
  const [builderItems, setBuilderItems] = useState<TemplateItem[]>([]);

  // Add-food sub-flow state
  const [addingFood, setAddingFood] = useState(false);
  const [builderSelected, setBuilderSelected] = useState<NIFood | null>(null);
  const [builderQty, setBuilderQty] = useState<number | string>(100);
  const [builderUnit, setBuilderUnit] = useState<"g" | "kg" | "serving" | "piece">("g");

  const builderSearchRef = useReactRef<HTMLDivElement>(null);

  // Double-submit guard. The ref flips synchronously — a `useState`-only check
  // would only reflect the new value after a re-render, so a second tap (ghost
  // click / laggy Android WebView) arriving before React commits would slip
  // through and create a duplicate template. The state below exists purely to
  // drive the button's `disabled` styling.
  const isSavingRef = useReactRef(false);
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

  const builderPreview = React.useMemo(() => {
    if (!builderSelected) return null;
    const qty = typeof builderQty === "string" ? parseFloat(builderQty) : builderQty;
    if (!qty || isNaN(qty) || qty <= 0) return null;
    return calcNI(builderSelected, qty, builderUnit);
  }, [builderSelected, builderQty, builderUnit]);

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
    if (!builderSelected || !builderPreview) return;
    const qty = typeof builderQty === "string" ? parseFloat(builderQty) : builderQty;
    if (!qty || isNaN(qty) || qty <= 0) return;
    setBuilderItems((prev) => [...prev, { food: builderSelected, qty, unit: builderUnit }]);
    setBuilderSelected(null);
    setBuilderQty(100);
    setBuilderUnit("g");
    setAddingFood(false);
  };

  const handleRemoveItem = (idx: number) => {
    setBuilderItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    if (isSavingRef.current || !canSave) return;
    isSavingRef.current = true;
    setSaving(true);
    const now = Date.now();
    const template: MealTemplate = {
      id: createTemplateId(),
      name: builderName.trim().slice(0, 40),
      createdAt: now,
      updatedAt: now,
      items: builderItems,
      schemaVersion: SCHEMA_VERSION,
    };
    onSave(template);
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
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden shadow-2xl ${
          addingFood && !builderSelected ? 'min-h-[450px]' : ''
        }`}
      >
      {/* ── Header ── */}
      <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
        <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-[var(--chip-gradient-from)] to-[var(--chip-gradient-to)] border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 self-start shadow-[0_0_15px_var(--chip-glow-warning)]`}>
          <svg className={`w-3.5 h-3.5 ${COLOR.warning.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
          </svg>
          <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.warning.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-warning)]`}>Add Template</span>
        </div>
        <button onClick={onCancel} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors`}>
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
                      <span className={`text-xs ${TEXT.primary} font-light truncate`}>{item.food.name}</span>
                      <span className={`text-xs ${TEXT.tertiary} font-sans`}>
                        {item.qty}{item.unit} · {ni.calories} kcal · {ni.protein}g P
                      </span>
                    </div>
                    <button
                      onClick={() => handleRemoveItem(i)}
                      className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors shrink-0`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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
                onClick={() => {
                  setAddingFood(false);
                  setBuilderSelected(null);
                }}
                className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors`}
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
                    <input
                      type="number"
                      step="any"
                      value={builderQty}
                      placeholder={builderUnit === "g" ? "grams" : builderUnit === "piece" ? "pieces" : "servings"}
                      onChange={(e) => setBuilderQty(e.target.value)}
                      onFocus={(e) => e.target.select()}
                      onBlur={(e) => {
                        const val = parseFloat(e.target.value);
                        if (isNaN(val) || val <= 0) setBuilderQty(builderUnit === "g" ? 100 : 1);
                        else setBuilderQty(val);
                      }}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-4 py-2.5 ${TEXT.primary} text-sm outline-none focus:${COLOR.warning.border} transition-all ${FONT.body}`}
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

                {/* Macro preview */}
                {builderPreview && (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: "Cal", value: String(builderPreview.calories), color: TEXT.primary },
                      { label: "P", value: `${formatScore(builderPreview.protein)}g`, color: COLOR.success.text },
                      { label: "C", value: `${formatScore(builderPreview.carbs)}g`, color: COLOR.intelligence.text },
                      { label: "F", value: `${formatScore(builderPreview.fat)}g`, color: COLOR.intelligence.text },
                    ].map((m) => (
                      <div key={m.label} className={`flex flex-col items-center gap-0.5 bg-[var(--recessed-chip)] ${RADIUS.md} py-2 px-1`}>
                        <span className={`text-sm font-light leading-none ${m.color}`}>{m.value}</span>
                        <span className={`text-xs ${TEXT.disabled} font-sans uppercase`}>{m.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Confirm add */}
                <button
                  onClick={handleAddItem}
                  disabled={!builderPreview}
                  className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}
                >
                  Add to Template
                </button>
              </>
            )}
          </div>
        ) : builderItems.length < ITEMS_MAX ? (
          <button
            onClick={() => setAddingFood(true)}
            disabled={builderName.trim().length === 0}
            className={`flex items-center justify-center gap-2 w-full py-3 ${RADIUS.md} border transition-all text-xs font-sans uppercase tracking-widest ${
              builderName.trim().length === 0
                ? `border-dashed ${BORDER.default} ${TEXT.disabled} opacity-50 cursor-not-allowed`        // State A: empty name
                : builderItems.length > 0
                ? `border-solid ${COLOR.warning.border} ${COLOR.warning.tint} ${COLOR.warning.text} shadow-[0_0_15px_var(--chip-glow-warning)] hover:border-[var(--color-warning-ring)]` // State C: ≥1 food → glow
                : `border-solid ${COLOR.warning.border} ${COLOR.warning.tint} ${COLOR.warning.text} hover:border-[var(--color-warning-ring)]`                                          // State B: named, no glow
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Add Food
          </button>
        ) : null}

        {/* Totals row (when items exist) */}
        {builderItems.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label className={`text-xs uppercase font-sans tracking-[0.15em] ${TEXT.disabled}`}>
              Total Nutrition
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Cal", value: Math.round(totals.cal), color: TEXT.primary },
                { label: "Protein", value: `${Math.round(totals.pro)}g`, color: COLOR.success.text },
                { label: "Carbs", value: `${Math.round(totals.carb)}g`, color: COLOR.intelligence.text },
                { label: "Fat", value: `${Math.round(totals.fat)}g`, color: COLOR.intelligence.text },
              ].map((m) => (
                <div key={m.label} className={`flex flex-col items-center gap-0.5 ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} py-2.5 px-1`}>
                  <span className={`text-base font-light leading-none ${m.color}`}>{m.value}</span>
                  <span className={`text-xs ${TEXT.disabled} font-sans uppercase`}>{m.label}</span>
                </div>
              ))}
            </div>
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
