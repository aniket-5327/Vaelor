import { motion } from "motion/react";
import { ShieldCheck } from "lucide-react";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../styles/colors";
import { RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";
import { button } from "../styles/buttons";

interface TrialExpiryScreenProps {
  onSubscribe: () => void;
  onContinueFree: () => void;
}

const CHANGES = [
  "Recovery Score pauses — your past scores stay viewable",
  "New Weekly Reports pause — past reports stay viewable",
  "Adaptive Targets stop adjusting — your last targets stay in effect",
];

/**
 * Shown exactly once, the first time the app opens after a trial has lapsed
 * (see shouldShowTrialExpiryScreen in subscription.ts). Both CTAs are real,
 * equal-weight buttons — "Continue with Free" is not a buried grey link. The
 * reassurance line is the single most important element on this screen: no
 * data is ever deleted or hidden by trial expiry, only new Plus-only
 * generation pauses.
 */
export default function TrialExpiryScreen({ onSubscribe, onContinueFree }: TrialExpiryScreenProps) {
  return (
    <div className={`flex flex-col h-full ${BACKGROUND.canvas} px-8 py-10 justify-center items-center text-center ${FONT.body} relative overflow-hidden`}>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-xs"
      >
        <span className={`text-[11px] tracking-[0.3em] uppercase ${TEXT.disabled} block mb-2`}>Trial ended</span>
        <h1 className={`${FONT.display} font-bold text-xl ${TEXT.primary} leading-snug mb-6`}>
          Your Vaelor Plus trial has ended
        </h1>

        <div className={`flex items-start gap-3 p-4 ${RADIUS.md} border ${COLOR.success.border} ${COLOR.success.tint} text-left mb-5`}>
          <ShieldCheck className={`w-4 h-4 ${COLOR.success.text} shrink-0 mt-0.5`} />
          <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>
            All your data is exactly where you left it — nothing is deleted, nothing is hidden.
          </p>
        </div>

        <div className={`${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} p-4 text-left space-y-2.5 mb-8`}>
          {CHANGES.map((line) => (
            <p key={line} className={`text-[11px] ${TEXT.tertiary} leading-relaxed`}>{line}</p>
          ))}
        </div>

        <button onClick={onSubscribe} className={`w-full ${button("premium", "lg")} uppercase tracking-[0.15em] text-xs mb-3`}>
          Subscribe to Vaelor Plus
        </button>
        <button onClick={onContinueFree} className={`w-full ${button("secondary", "lg")} uppercase tracking-[0.15em] text-xs`}>
          Continue with Free
        </button>
      </motion.div>
    </div>
  );
}
