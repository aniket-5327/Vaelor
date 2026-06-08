/**
 * NutritionScreen — Nutrition Tab
 *
 * Navigation hub only. Owns zero food state.
 * Each card triggers the matching flow inside ProgressScreen via the
 * onOpenFlow callback → MainAppScreen sets pendingFlow → navigates to
 * /progress → ProgressScreen opens the requested modal on mount.
 */

import React from "react";
import { Zap, LayoutTemplate, ScanBarcode, PenLine, ChevronRight } from "lucide-react";

export type FoodFlow = "modal" | "barcode" | "templates";

interface NutritionScreenProps {
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onOpenFlow?: (flow: FoodFlow) => void;
}

const ACTIONS: {
  flow: FoodFlow;
  Icon: React.ElementType;
  title: string;
  subtitle: string;
}[] = [
  {
    flow: "modal",
    Icon: Zap,
    title: "Food Logging",
    subtitle: "Search 700+ foods with Nutritional Intelligence",
  },
  {
    flow: "templates",
    Icon: LayoutTemplate,
    title: "Meal Templates",
    subtitle: "Save and log meals in one tap",
  },
  {
    flow: "barcode",
    Icon: ScanBarcode,
    title: "Barcode Scanner",
    subtitle: "Scan packaged foods instantly",
  },
  {
    flow: "modal",
    Icon: PenLine,
    title: "Manual Logging",
    subtitle: "Enter calories and macros manually",
  },
];

export function NutritionScreen({ onScroll, onOpenFlow }: NutritionScreenProps) {
  return (
    <div
      className="w-full h-full overflow-y-auto bg-white font-sans"
      onScroll={onScroll}
      style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
    >
      {/* ── Header ── */}
      <div
        className="px-6 pb-6"
        style={{ paddingTop: "max(2rem, env(safe-area-inset-top))" }}
      >
        <h1 className="text-3xl font-semibold text-black tracking-tight">
          Nutrition
        </h1>
        <p className="text-sm text-zinc-500 mt-1 leading-relaxed">
          Log food, scan barcodes, or use templates.
        </p>
      </div>

      {/* ── Action Cards ── */}
      <div className="px-6 flex flex-col gap-3">
        {ACTIONS.map((action) => (
          <button
            key={action.title}
            onClick={() => onOpenFlow?.(action.flow)}
            className="flex items-center gap-4 w-full bg-white border border-zinc-200 rounded-2xl px-5 py-5 text-left shadow-sm active:scale-[0.98] transition-transform duration-100"
          >
            {/* Icon badge */}
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
              <action.Icon className="w-5 h-5 text-amber-500" />
            </div>

            {/* Text */}
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <span className="text-[15px] font-semibold text-black leading-tight">
                {action.title}
              </span>
              <span className="text-[13px] text-zinc-500 leading-snug">
                {action.subtitle}
              </span>
            </div>

            {/* Arrow */}
            <ChevronRight className="w-5 h-5 text-zinc-300 shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}
