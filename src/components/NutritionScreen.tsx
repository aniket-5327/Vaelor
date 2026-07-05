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
import { Utensils, Zap, LayoutTemplate, ScanBarcode, PenLine, ChevronRight } from "lucide-react";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";

export type FoodFlow = "modal" | "barcode" | "templates" | "manual";

interface NutritionScreenProps {
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onOpenFlow?: (flow: FoodFlow) => void;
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

export function NutritionScreen({ onScroll, onOpenFlow }: NutritionScreenProps) {
  return (
    <div
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body}`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
    >
      {/* ── Header ── */}
      <div
        className={`${LAYOUT.screenGutter} pb-6`}
        style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}
      >
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE }}
          className={`${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary} mb-2`}
        >
          Nutrition
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
          className={`text-sm ${TEXT.secondary} leading-relaxed`}
        >
          Log food, manage templates, and track your intake.
        </motion.p>
      </div>

      {/* ── Main content ── */}
      <div className={`${LAYOUT.screenGutter} pt-0 flex flex-col ${LAYOUT.stackGap}`}>

        {/* ── Coming Soon hero card ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.12 }}
          className={`${CARD_RADIUS} border ${COLOR.warning.border} ${COLOR.warning.tint} ${LAYOUT.cardPadding} flex items-start gap-4`}
        >
          <div className={`w-11 h-11 ${RADIUS.md} bg-gradient-to-br from-amber-500/15 to-amber-600/5 border ${COLOR.warning.border} flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(245,158,11,0.12)]`}>
            <Utensils className={`w-5 h-5 ${COLOR.warning.text}`} />
          </div>
          <div className="flex flex-col gap-2 min-w-0 pt-0.5">
            <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] text-amber-400/90 font-bold drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]`}>
              Nutrition Hub
            </span>
            <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
              All logged nutrition data automatically powers Progress analytics, Recovery intelligence, and Dashboard recommendations.
            </p>
          </div>
        </motion.div>

        {/* ── Action cards ── */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-end mb-2">
            <div className={`inline-flex items-center gap-2 bg-gradient-to-r from-zinc-900 to-amber-900/20 border ${COLOR.warning.border} ${RADIUS.full} px-3 py-1.5 shadow-[0_0_15px_rgba(245,158,11,0.1)]`}>
              <Zap className={`w-3.5 h-3.5 ${COLOR.warning.text}`} />
              <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] text-amber-400/90 font-bold drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]`}>
                Log Food
              </span>
            </div>
          </div>

          {ACTIONS.map((action, i) => (
            <motion.button
              key={action.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE, delay: 0.22 + i * 0.07 }}
              onClick={() => onOpenFlow?.(action.flow)}
              className={`flex items-center gap-4 w-full ${SURFACE.default} hover:bg-white/5 border ${BORDER.default} hover:border-white/20 ${CARD_RADIUS} p-4 text-left active:scale-[0.985] transition-all duration-150`}
            >
              {/* Icon badge */}
              <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0`}>
                <action.Icon
                  className={COLOR.warning.text}
                  style={{ width: "18px", height: "18px" }}
                />
              </div>

              {/* Text */}
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>
                  {action.title}
                </span>
                <span className={`text-xs ${TEXT.tertiary} leading-snug`}>
                  {action.subtitle}
                </span>
              </div>

              {/* Arrow */}
              <ChevronRight className={`w-4 h-4 ${TEXT.tertiary} shrink-0`} />
            </motion.button>
          ))}
        </div>

      </div>
    </div>
  );
}
