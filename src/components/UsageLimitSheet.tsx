import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Zap } from "lucide-react";
import { BACKGROUND, BORDER, TEXT, COLOR } from "../styles/colors";
import { RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { button } from "../styles/buttons";
import { MeteredFeature } from "../types";
import { FREE_TIER_DAILY_LIMITS } from "../utils/subscription";

interface UsageLimitSheetProps {
  feature: MeteredFeature;
  isOpen: boolean;
  onDismiss: () => void;
  onUnlock: () => void;
}

const COPY: Record<MeteredFeature, { title: string; noun: string }> = {
  foodLog: { title: "Daily food log limit reached", noun: "food entries" },
  barcodeScan: { title: "Daily barcode scan limit reached", noun: "barcode scans" },
};

/**
 * Distinct from LockedFeatureSheet: food logging and barcode scanning are NOT
 * Vaelor Plus-only — they're rate-limited on Free (10/day, 5/day) and
 * unlimited on Plus. Shown when tryConsumeUsage (usageLimits.ts) reports the
 * daily cap already hit. Same bottom-sheet shell/motion as LockedFeatureSheet
 * for visual consistency; kept as a separate component since the underlying
 * gating concept (rate limit vs whole-feature lock) genuinely differs.
 */
export function UsageLimitSheet({ feature, isOpen, onDismiss, onUnlock }: UsageLimitSheetProps) {
  const prefersReducedMotion = useReducedMotion();
  const { title, noun } = COPY[feature];
  const limit = FREE_TIER_DAILY_LIMITS[feature];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1200] flex items-end justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18 }}
            onClick={onDismiss}
            className="absolute inset-0 bg-[var(--backdrop-scrim)]"
          />
          <motion.div
            initial={prefersReducedMotion ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            transition={prefersReducedMotion ? { duration: 0 } : { type: "tween", ease: [0.16, 1, 0.3, 1], duration: 0.28 }}
            className={`relative w-full max-w-sm ${BACKGROUND.raised} border-t ${BORDER.hairline} ${RADIUS.lg} rounded-b-none px-6 pt-3 pb-8 ${FONT.body}`}
          >
            <div className={`w-9 h-1 bg-[var(--sheet-handle)] ${RADIUS.full} mx-auto mb-5`} />

            <div className="flex flex-col items-center text-center">
              <div className={`w-11 h-11 ${RADIUS.full} ${COLOR.premium.tint} border ${COLOR.premium.border} flex items-center justify-center mb-4`}>
                <Zap className={`w-[18px] h-[18px] ${COLOR.premium.text}`} />
              </div>
              <h3 className={`text-base font-semibold ${TEXT.primary} mb-2`}>{title}</h3>
              <p className={`text-xs ${TEXT.tertiary} leading-relaxed mb-6 max-w-[280px]`}>
                You've logged {limit} {noun} today — that's today's Free limit. Vaelor Plus gives you unlimited {noun}, every day.
              </p>

              <button onClick={onUnlock} className={`w-full ${button("premium", "lg")} uppercase tracking-[0.15em] text-xs mb-3`}>
                Unlock with Vaelor Plus
              </button>
              <button onClick={onDismiss} className={`text-xs ${TEXT.disabled} hover:${TEXT.secondary} transition-colors py-1`}>
                Not now
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
