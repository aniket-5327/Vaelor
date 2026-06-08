/**
 * NutritionScreen — Nutrition Tab
 *
 * Navigation hub. Each action card triggers the matching flow inside
 * ProgressScreen via the onOpenFlow callback → MainAppScreen sets
 * pendingFlow → navigates to /progress → ProgressScreen opens the
 * requested modal on mount.
 */

import React from "react";
import { motion } from "motion/react";
import { Utensils, Zap, LayoutTemplate, ScanBarcode, PenLine, ChevronRight, Activity, BarChart3, Target } from "lucide-react";

export type FoodFlow = "modal" | "barcode" | "templates" | "manual";

interface NutritionScreenProps {
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onOpenFlow?: (flow: FoodFlow) => void;
  onOpenWeeklyReport?: () => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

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
    subtitle: "Track meals with Nutritional Intelligence",
  },
  {
    flow: "templates",
    Icon: LayoutTemplate,
    title: "Meal Templates",
    subtitle: "Save and reuse frequent meals",
  },
  {
    flow: "barcode",
    Icon: ScanBarcode,
    title: "Barcode Scanner",
    subtitle: "Log food instantly with barcode lookup",
  },
  {
    flow: "manual",
    Icon: PenLine,
    title: "Manual Logging",
    subtitle: "Enter calories and macros manually",
  },
];

const ROADMAP: {
  Icon: React.ElementType;
  title: string;
  subtitle: string;
}[] = [
  {
    Icon: Activity,
    title: "Recovery Calibration",
    subtitle: "Coming in Phase 2",
  },
  {
    Icon: BarChart3,
    title: "Weekly Intelligence Report",
    subtitle: "Weekly nutrition insights and progress summaries",
  },
  {
    Icon: Target,
    title: "Adaptive Targets",
    subtitle: "Smart calorie targets based on progress",
  },
];

export function NutritionScreen({ onScroll, onOpenFlow, onOpenWeeklyReport }: NutritionScreenProps) {
  return (
    <div
      className="w-full h-full overflow-y-auto bg-[#050505] font-sans"
      onScroll={onScroll}
      style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
    >
      {/* ── Header ── */}
      <div
        className="px-6 pb-6"
        style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}
      >
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className="text-3xl font-light tracking-tight text-white mb-2"
        >
          Nutrition
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
          className="text-sm font-light text-zinc-500 leading-relaxed"
        >
          Log food, manage templates, and track your intake.
        </motion.p>
      </div>

      {/* ── Main content ── */}
      <div className="px-6 flex flex-col gap-5">

        {/* ── Coming Soon hero card ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.12 }}
          className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.05] px-5 py-5 flex items-start gap-4"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5">
            <Utensils className="w-5 h-5 text-amber-400" />
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <p className="text-sm font-medium text-white tracking-wide leading-snug">
              Nutrition Hub Coming Soon
            </p>
            <p className="text-[12px] text-zinc-500 leading-relaxed">
              Food logging has moved here. Future nutrition tools will be added to this hub.
            </p>
          </div>
        </motion.div>

        {/* ── Action cards ── */}
        <div className="flex flex-col gap-2">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.2 }}
            className="text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-600 mb-1"
          >
            Log food
          </motion.p>

          {ACTIONS.map((action, i) => (
            <motion.button
              key={action.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: 0.22 + i * 0.07 }}
              onClick={() => onOpenFlow?.(action.flow)}
              className="flex items-center gap-4 w-full bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.08] hover:border-white/[0.14] rounded-2xl px-4 py-4 text-left active:scale-[0.985] transition-all duration-150"
            >
              {/* Icon badge */}
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                <action.Icon
                  className="text-amber-400"
                  style={{ width: "18px", height: "18px" }}
                />
              </div>

              {/* Text */}
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className="text-[13px] font-medium text-white leading-snug tracking-wide">
                  {action.title}
                </span>
                <span className="text-[11px] text-zinc-500 leading-snug font-light">
                  {action.subtitle}
                </span>
              </div>

              {/* Arrow */}
              <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
            </motion.button>
          ))}
        </div>

        {/* ── Roadmap section ── */}
        <div className="flex flex-col gap-2">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.52 }}
            className="text-[10px] uppercase font-mono tracking-[0.15em] text-zinc-600 mb-1"
          >
            Nutrition Tools
          </motion.p>

          {ROADMAP.map((item, i) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE, delay: 0.56 + i * 0.07 }}
              className={`flex items-center gap-3 w-full bg-white/[0.02] border border-white/[0.06] rounded-xl px-4 py-3 ${item.title === "Weekly Intelligence Report" && onOpenWeeklyReport ? "cursor-pointer hover:bg-white/[0.04] hover:border-white/[0.10] active:scale-[0.985] transition-all duration-150" : ""}`}
              onClick={item.title === "Weekly Intelligence Report" && onOpenWeeklyReport ? onOpenWeeklyReport : undefined}
            >
              {/* Icon badge — smaller than action cards */}
              <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.07] flex items-center justify-center shrink-0">
                <item.Icon
                  className="text-zinc-500"
                  style={{ width: "15px", height: "15px" }}
                />
              </div>

              {/* Text */}
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className="text-[12px] font-medium text-zinc-400 leading-snug tracking-wide">
                  {item.title}
                </span>
                <span className="text-[10px] text-zinc-600 leading-snug font-light">
                  {item.subtitle}
                </span>
              </div>

              {/* Coming Soon / Open badge */}
              <span className={`shrink-0 text-[9px] font-mono uppercase tracking-widest rounded-full px-2 py-1 leading-none border ${item.title === "Weekly Intelligence Report" && onOpenWeeklyReport ? "text-amber-400 bg-amber-500/[0.08] border-amber-500/20" : "text-zinc-600 bg-white/[0.04] border-white/[0.06]"}`}>
                {item.title === "Weekly Intelligence Report" && onOpenWeeklyReport ? "Open" : "Soon"}
              </span>
            </motion.div>
          ))}
        </div>

      </div>
    </div>
  );
}
