import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Lock } from "lucide-react";
import { BACKGROUND, BORDER, TEXT, COLOR } from "../styles/colors";
import { RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { button } from "../styles/buttons";
import { VaelorPlusFeature } from "../types";
import { VAELOR_PLUS_FEATURES } from "../utils/subscription";

interface LockedFeatureSheetProps {
  feature: VaelorPlusFeature;
  isOpen: boolean;
  onDismiss: () => void;
  onUnlock: () => void;
}

/**
 * Reusable contextual upgrade prompt — shown the instant a Free/expired-trial
 * user taps a Vaelor Plus-only surface (Recovery, Weekly Report, Templates).
 * Bottom sheet, not a full-screen redirect: dismissible by tapping the
 * backdrop or "Not now", always, no exceptions. One component parameterized
 * by `feature`, not five bespoke screens — copy comes from the single
 * VAELOR_PLUS_FEATURES table in subscription.ts. CTA is always the locked
 * exact text "Unlock with Vaelor Plus" (product decision — no variation).
 */
export function LockedFeatureSheet({ feature, isOpen, onDismiss, onUnlock }: LockedFeatureSheetProps) {
  const prefersReducedMotion = useReducedMotion();
  const copy = VAELOR_PLUS_FEATURES[feature];

  const handleUnlock = () => {
    onDismiss();
    onUnlock();
  };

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
                <Lock className={`w-[18px] h-[18px] ${COLOR.premium.text}`} />
              </div>
              <h3 className={`text-base font-semibold ${TEXT.primary} mb-2`}>{copy.title}</h3>
              <p className={`text-xs ${TEXT.tertiary} leading-relaxed mb-6 max-w-[280px]`}>{copy.benefit}</p>

              <button onClick={handleUnlock} className={`w-full ${button("premium", "lg")} uppercase tracking-[0.15em] text-xs mb-3`}>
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
