/**
 * TrainingScreen — Training Tab
 *
 * Placeholder. Full design (search workout, workout templates, sets-performed-
 * vs-recommended logging) is specced in docs/project/CLAUDE_MEMORY.md Session 7 —
 * not built yet. This is the announcement/reservation page only.
 */

import { motion } from "motion/react";
import { Dumbbell } from "lucide-react";
import { COLOR, BACKGROUND, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";

interface TrainingScreenProps {
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export function TrainingScreen({ onScroll }: TrainingScreenProps) {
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
          Training
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
          className={`text-sm ${TEXT.secondary} leading-relaxed`}
        >
          Log training sessions and see set recommendations built from your biometrics.
        </motion.p>
      </div>

      {/* ── Main content ── */}
      <div className={`${LAYOUT.screenGutter} pt-0 flex flex-col ${LAYOUT.stackGap}`}>

        {/* ── Coming Soon hero card ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.12 }}
          className={`${CARD_RADIUS} border ${COLOR.info.border} ${COLOR.info.tint} ${LAYOUT.cardPadding} flex items-start gap-4`}
        >
          <div className={`w-11 h-11 ${RADIUS.md} bg-gradient-to-br from-[var(--color-info-tint)] to-transparent border ${COLOR.info.border} flex items-center justify-center shrink-0 shadow-[0_0_15px_var(--icon-badge-glow-info-soft)]`}>
            <Dumbbell className={`w-5 h-5 ${COLOR.info.text}`} />
          </div>
          <div className="flex flex-col gap-2 min-w-0 pt-0.5">
            <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] ${COLOR.info.text} font-bold`}>
              Coming Soon
            </span>
            <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
              Search a workout, build training-day templates, and log sets against a
              recommendation drawn from your Recovery and Progress data. Training is
              being built as the next Vaelor Plus intelligence layer.
            </p>
          </div>
        </motion.div>

      </div>
    </div>
  );
}
