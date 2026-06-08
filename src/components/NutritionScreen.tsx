/**
 * NutritionScreen — Nutrition Tab
 *
 * Navigation hub only. Owns zero food state.
 * Each action card triggers the matching flow inside ProgressScreen via the
 * onOpenFlow callback → MainAppScreen sets pendingFlow → navigates to
 * /progress → ProgressScreen opens the requested modal on mount.
 */

import React from "react";
import { motion } from "motion/react";
import { Utensils, Zap, LayoutTemplate, ScanBarcode, PenLine, ChevronRight } from "lucide-react";
import { OnboardingAnswers, FoodLog } from "../types";

export type FoodFlow = "modal" | "barcode" | "templates" | "manual";

interface NutritionScreenProps {
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onOpenFlow?: (flow: FoodFlow) => void;
  /** Phase A: wired ahead of FoodHub migration — not yet consumed. */
  answers?: OnboardingAnswers;
  foodLogs?: FoodLog[];
  onAddFoodLog?: (log: FoodLog) => void;
  biomechanics?: any;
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
    flow: "manual",
    Icon: PenLine,
    title: "Manual Logging",
    subtitle: "Enter calories and macros manually",
  },
];

export function NutritionScreen({
  onScroll,
  onOpenFlow,
  // Phase A: received but not yet used — FoodHub migration (Phase B+) will consume these.
  answers: _answers,
  foodLogs: _foodLogs,
  onAddFoodLog: _onAddFoodLog,
  biomechanics: _biomechanics,
}: NutritionScreenProps) {
  return (
    <div
      className="w-full h-full overflow-y-auto bg-[#050505] font-sans"
      onScroll={onScroll}
      style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
    >
      {/* ── Header ── */}
      <div
        className="px-6 pt-6 pb-4"
        style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}
      >
        <h1 className="text-2xl font-light text-white tracking-tight">
          Nutrition
        </h1>
        <p className="text-[11px] text-zinc-500 tracking-wide mt-1 leading-relaxed">
          Home of food logging, templates, barcode scanning, and nutritional intelligence.
        </p>
      </div>

      {/* ── Main content ── */}
      <div className="px-6 pt-2 flex flex-col gap-4">

        {/* ── Coming Soon hero card ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut", delay: 0.05 }}
          className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] px-5 py-6 flex flex-col items-center gap-3 text-center"
        >
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <Utensils className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <p className="text-sm font-light text-white tracking-wide">
              Nutrition Hub Coming Soon
            </p>
            <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
              Full nutrition dashboard migrating here. Log food now using the shortcuts below.
            </p>
          </div>
        </motion.div>

        {/* ── Action cards ── */}
        <div className="flex flex-col gap-2.5">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25, delay: 0.15 }}
            className="text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-600 mb-0.5"
          >
            Log food
          </motion.p>

          {ACTIONS.map((action, i) => (
            <motion.button
              key={action.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut", delay: 0.18 + i * 0.06 }}
              onClick={() => onOpenFlow?.(action.flow)}
              className="flex items-center gap-4 w-full bg-white border border-zinc-200 rounded-2xl px-4 py-4 text-left shadow-sm active:scale-[0.98] transition-transform duration-100"
            >
              {/* Icon badge */}
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center shrink-0">
                <action.Icon className="w-4.5 h-4.5 text-amber-500" style={{ width: "18px", height: "18px" }} />
              </div>

              {/* Text */}
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className="text-[14px] font-semibold text-black leading-tight">
                  {action.title}
                </span>
                <span className="text-[12px] text-zinc-500 leading-snug">
                  {action.subtitle}
                </span>
              </div>

              {/* Arrow */}
              <ChevronRight className="w-4 h-4 text-zinc-300 shrink-0" />
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
