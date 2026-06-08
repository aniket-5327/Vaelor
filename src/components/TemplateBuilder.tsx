/**
 * TemplateBuilderOverlay
 *
 * Full-screen template creation UI.
 * z-[60] — sits above the food modal (z-50).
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
  const [builderSearchActive, setBuilderSearchActive] = useState(false);
  const builderSearchRef = useReactRef<HTMLDivElement>(null);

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
    setBuilderSearchActive(false);
    setAddingFood(false);
  };

  const handleRemoveItem = (idx: number) => {
    setBuilderItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    if (!canSave) return;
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
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Panel */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        style={{ willChange: "transform, opacity", maxHeight: "min(90vh, 640px)" }}
        className="relative w-full max-w-md bg-[#050505] border border-white/10 rounded-2xl flex flex-col overflow-hidden shadow-2xl"
      >
      {/* ── Header ── */}
      <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/5 shrink-0">
        <span className="text-sm font-light text-white tracking-wide">New Template</span>
        <div className="flex items-center gap-4">
          <button
            onClick={handleSave}
            disabled={!canSave}
            className="text-xs font-sans uppercase tracking-widest text-amber-400 disabled:text-zinc-600 transition-colors font-semibold"
          >
            Save
          </button>
          <button onClick={onCancel} className="text-zinc-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* ── Scrollable body ── */}
      <div
        className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
      >
        {/* Template name input */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-500">
            Template Name
          </label>
          <input
            type="text"
            value={builderName}
            maxLength={40}
            placeholder="e.g. Morning Protein Meal"
            onChange={(e) => setBuilderName(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-amber-500/40 transition-all font-sans placeholder:text-zinc-600"
            autoFocus
          />
        </div>

        {/* Items list */}
        {builderItems.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-500">
              Foods · {builderItems.length}/{ITEMS_MAX}
            </label>
            <div className="flex flex-col gap-1.5">
              {builderItems.map((item, i) => {
                const ni = calcNI(item.food, item.qty, item.unit);
                return (
                  <div
                    key={i}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08]"
                  >
                    <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                      <span className="text-xs text-white font-light truncate">{item.food.name}</span>
                      <span className="text-[10px] text-zinc-500 font-mono">
                        {item.qty}{item.unit} · {ni.calories} kcal · {ni.protein}g P
                      </span>
                    </div>
                    <button
                      onClick={() => handleRemoveItem(i)}
                      className="text-zinc-600 hover:text-red-400 transition-colors shrink-0"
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
          <div className="flex flex-col gap-3 p-4 rounded-2xl border border-amber-500/20 bg-amber-500/[0.03]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-mono tracking-[0.15em] text-amber-400/70">
                Add Food
              </span>
              <button
                onClick={() => {
                  setAddingFood(false);
                  setBuilderSelected(null);
                  setBuilderSearchActive(false);
                }}
                className="text-zinc-600 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <NISearchBox
              onSelect={setBuilderSelected}
              niSelected={builderSelected}
              onSearchActiveChange={setBuilderSearchActive}
              niSearchRef={builderSearchRef}
            />

            {builderSelected && (
              <>
                {/* Qty + Unit */}
                <div className="flex gap-3 items-end">
                  <div className="flex flex-col gap-1 flex-1">
                    <label className="text-[10px] uppercase font-mono tracking-widest text-zinc-500">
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
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-amber-500/40 transition-all font-sans"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] uppercase font-mono tracking-widest text-zinc-500">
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
                            className={`px-2.5 py-2 rounded-lg text-[10px] font-mono uppercase tracking-wide border transition-all ${
                              builderUnit === u
                                ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                                : "bg-white/5 border-white/10 text-zinc-500 hover:border-white/20 hover:text-zinc-300"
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
                      { label: "Cal", value: String(builderPreview.calories), color: "text-white" },
                      { label: "P", value: `${formatScore(builderPreview.protein)}g`, color: "text-emerald-400" },
                      { label: "C", value: `${formatScore(builderPreview.carbs)}g`, color: "text-sky-400" },
                      { label: "F", value: `${formatScore(builderPreview.fat)}g`, color: "text-indigo-400" },
                    ].map((m) => (
                      <div key={m.label} className="flex flex-col items-center gap-0.5 bg-black/30 rounded-xl py-2 px-1">
                        <span className={`text-sm font-light leading-none ${m.color}`}>{m.value}</span>
                        <span className="text-[9px] text-zinc-600 font-mono uppercase">{m.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Confirm add */}
                <button
                  onClick={handleAddItem}
                  disabled={!builderPreview}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600/90 to-orange-600/90 hover:from-amber-500/90 hover:to-orange-500/90 text-white text-xs font-sans uppercase tracking-widest font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed border border-amber-500/30"
                >
                  Add to Template
                </button>
              </>
            )}
          </div>
        ) : builderItems.length < ITEMS_MAX ? (
          <button
            onClick={() => setAddingFood(true)}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-dashed border-white/[0.12] text-zinc-500 hover:text-white hover:border-white/20 transition-all text-xs font-sans uppercase tracking-widest"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Food
          </button>
        ) : null}

        {/* Totals row (when items exist) */}
        {builderItems.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-500">
              Total Nutrition
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Cal", value: Math.round(totals.cal), color: "text-white" },
                { label: "Protein", value: `${Math.round(totals.pro)}g`, color: "text-emerald-400" },
                { label: "Carbs", value: `${Math.round(totals.carb)}g`, color: "text-sky-400" },
                { label: "Fat", value: `${Math.round(totals.fat)}g`, color: "text-indigo-400" },
              ].map((m) => (
                <div key={m.label} className="flex flex-col items-center gap-0.5 bg-white/[0.03] border border-white/[0.06] rounded-xl py-2.5 px-1">
                  <span className={`text-base font-light leading-none ${m.color}`}>{m.value}</span>
                  <span className="text-[9px] text-zinc-600 font-mono uppercase">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Save button (bottom of scrollable area) */}
        <button
          onClick={handleSave}
          disabled={!canSave}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-600/90 to-orange-600/90 hover:from-amber-500/90 hover:to-orange-500/90 text-white text-xs font-sans uppercase tracking-widest font-semibold transition-all disabled:opacity-30 disabled:cursor-not-allowed border border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.15)]"
        >
          Save Template
        </button>
      </div>
      </motion.div>
    </div>
  );
}
