import { motion } from "motion/react";
import { Sparkles, Activity, FileBarChart, SlidersHorizontal } from "lucide-react";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../styles/colors";
import { RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { button } from "../styles/buttons";

interface TrialActivationScreenProps {
  onContinue: () => void;
}

const TRIAL_FEATURES = [
  { icon: Activity, label: "Recovery Score" },
  { icon: FileBarChart, label: "Weekly Reports" },
  { icon: SlidersHorizontal, label: "Adaptive Targets" },
] as const;

/**
 * Shown exactly once, immediately after onboarding completion — a gift
 * reveal, not a sales pitch. The trial itself is already granted by the time
 * this renders (App.tsx calls handleStartVaelorPlusTrial before navigating
 * here); this screen only announces it. See docs: hasSeenTrialActivation
 * gates this from ever showing twice (checked by the /trial-activation route).
 */
export default function TrialActivationScreen({ onContinue }: TrialActivationScreenProps) {
  return (
    <div className={`flex flex-col h-full ${BACKGROUND.canvas} px-8 py-10 justify-center items-center text-center ${FONT.body} relative overflow-hidden`}>
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[var(--color-premium-tint)] to-transparent" />
      <div className={`absolute -top-[10%] left-1/2 -translate-x-1/2 w-64 h-64 bg-[var(--premium-corner-blur)] ${RADIUS.full} blur-3xl pointer-events-none`} />

      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className={`w-14 h-14 ${RADIUS.full} ${COLOR.premium.tint} border ${COLOR.premium.border} flex items-center justify-center mb-6 relative z-10`}
      >
        <Sparkles className={`w-6 h-6 ${COLOR.premium.text}`} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
        className="relative z-10"
      >
        <span className={`text-xs tracking-[0.3em] uppercase ${TEXT.disabled} block mb-2`}>Profile ready</span>
        <h1 className={`${FONT.display} font-bold text-xl ${TEXT.primary} leading-snug mb-3 max-w-[280px]`}>
          Your 45-day Vaelor Plus trial is unlocked.
        </h1>
        <p className={`text-xs ${TEXT.tertiary} leading-relaxed max-w-[260px] mb-7 font-light`}>
          No card needed. Full access to Recovery Score, Weekly Reports, and Adaptive Targets, on us.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className={`w-full max-w-xs ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} p-4 text-left space-y-3 mb-8 relative z-10`}
      >
        {TRIAL_FEATURES.map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-3">
            <Icon className={`w-4 h-4 ${COLOR.premium.text} shrink-0`} />
            <span className={`text-xs ${TEXT.secondary}`}>{label}</span>
          </div>
        ))}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="w-full max-w-xs relative z-10"
      >
        <button onClick={onContinue} className={`w-full ${button("premium", "lg")} uppercase tracking-[0.15em] text-xs`}>
          Start Exploring
        </button>
        <p className={`text-xs ${TEXT.disabled} mt-3`}>
          45-day free trial. No payment method required and no automatic charge when it ends.
        </p>
      </motion.div>
    </div>
  );
}
