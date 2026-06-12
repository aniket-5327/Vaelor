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
import { Utensils, Zap, LayoutTemplate, ScanBarcode, PenLine, ChevronRight, Activity, Target } from "lucide-react";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT, TYPE } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { badge } from "../styles/badges";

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
    Icon: Target,
    title: "Adaptive Targets",
    subtitle: "Smart calorie targets based on progress",
  },
];

export function NutritionScreen({ onScroll, onOpenFlow }: NutritionScreenProps) {
  return (
    <div
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body}`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}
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
          <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.warning.tint} border ${COLOR.warning.border} flex items-center justify-center shrink-0 mt-0.5`}>
            <Utensils className={`w-5 h-5 ${COLOR.warning.text}`} />
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <p className={`text-sm font-semibold ${TEXT.primary} tracking-wide leading-snug`}>
              Nutrition Hub Coming Soon
            </p>
            <p className={`text-xs ${TEXT.tertiary} leading-relaxed`}>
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
            className={`${TYPE.label} mb-1`}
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

        {/* ── Roadmap section ── */}
        <div className="flex flex-col gap-2">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.52 }}
            className={`${TYPE.label} mb-1`}
          >
            Nutrition Tools
          </motion.p>

          {ROADMAP.map((item, i) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE, delay: 0.56 + i * 0.07 }}
              className={`flex items-center gap-3 w-full ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} px-4 py-3`}
            >
              <div className={`w-8 h-8 ${RADIUS.sm} ${SURFACE.default} border ${BORDER.hairline} flex items-center justify-center shrink-0`}>
                <item.Icon
                  className={TEXT.disabled}
                  style={{ width: "15px", height: "15px" }}
                />
              </div>
              <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                <span className={`text-xs font-semibold ${TEXT.secondary} leading-snug tracking-wide`}>
                  {item.title}
                </span>
                <span className={`text-xs ${TEXT.disabled} leading-snug`}>
                  {item.subtitle}
                </span>
              </div>
              <span className={`shrink-0 ${badge("neutral")}`}>
                Soon
              </span>
            </motion.div>
          ))}
        </div>

      </div>
    </div>
  );
}
