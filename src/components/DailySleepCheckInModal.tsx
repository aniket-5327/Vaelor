import { useState, useRef } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Moon, X, Check } from "lucide-react";
import { SleepLog } from "../types";
import { COLOR, BACKGROUND, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { FONT, TYPE } from "../styles/typography";
import { useBackHandler } from "../utils/backButtonRegistry";

export interface DailySleepCheckInModalProps {
  userName?: string;
  onSave: (log: SleepLog) => Promise<boolean> | boolean | void;
  onDismiss: () => void;
}

export type SleepQualityRating = 1 | 2 | 3 | 4 | 5;

export const QUALITY_CONFIG: Record<
  SleepQualityRating,
  { label: string; mappedQuality: SleepLog["quality"]; colorClass: string }
> = {
  1: { label: "Restless / Poor", mappedQuality: "Poor", colorClass: COLOR.danger.text },
  2: { label: "Light / Suboptimal", mappedQuality: "Fair", colorClass: COLOR.warning.text },
  3: { label: "Normal / Rested", mappedQuality: "Good", colorClass: TEXT.secondary },
  4: { label: "Deep / Solid", mappedQuality: "Optimal", colorClass: COLOR.intelligence.text },
  5: { label: "Restorative / Peak", mappedQuality: "Optimal", colorClass: COLOR.success.text },
};

export function formatSleepDuration(hours: number): { formattedText: string; totalMinutes: number } {
  const clampedHours = Math.max(0, Math.min(14, hours));
  const wholeHours = Math.floor(clampedHours);
  const minutes = Math.round((clampedHours - wholeHours) * 60);
  const totalMinutes = wholeHours * 60 + minutes;
  const formattedText = `${wholeHours}h ${minutes > 0 ? `${minutes}m` : "00m"}`;
  return { formattedText, totalMinutes };
}

export function DailySleepCheckInModal({
  userName,
  onSave,
  onDismiss,
}: DailySleepCheckInModalProps) {
  const prefersReducedMotion = useReducedMotion();
  // Android hardware/gesture Back dismisses this modal, not the route.
  useBackHandler(true, onDismiss);

  const [durationHours, setDurationHours] = useState<number>(8.0);
  const [qualityRating, setQualityRating] = useState<SleepQualityRating>(3);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const isSavingRef = useRef(false);

  const { formattedText, totalMinutes } = formatSleepDuration(durationHours);
  const qualityInfo = QUALITY_CONFIG[qualityRating];
  const isValidDuration = totalMinutes >= 30 && totalMinutes <= 840;

  const handleSave = async () => {
    if (isSavingRef.current || !isValidDuration) return;
    isSavingRef.current = true;
    setIsSaving(true);
    setSaveError(null);

    const now = Date.now();
    const log: SleepLog = {
      id: `${now}_${Math.random().toString(36).slice(2, 6)}`,
      totalMinutes,
      quality: qualityInfo.mappedQuality,
      timestamp: now,
    };

    try {
      const result = await onSave(log);
      if (result === false) {
        setSaveError(
          "Could not save sleep log. Check health data consent in Profile ▸ Settings and device storage, then try again."
        );
        return;
      }
      setShowSuccess(true);
    } catch {
      setSaveError("Could not save sleep log. Please try again.");
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }}
        className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
        onClick={!isSaving ? onDismiss : undefined}
      />

      {/* Modal Card */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }}
        className={`relative z-10 w-full max-w-sm ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} p-6 shadow-[var(--shadow-raised)] flex flex-col gap-6 overflow-hidden`}
      >
        {/* Ambient Top Glow */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[var(--color-intelligence-border)] to-transparent opacity-60" />

        {/* Header */}
        <div className="flex items-start justify-between relative z-10">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.intelligence.tint} border ${COLOR.intelligence.border} flex items-center justify-center shrink-0`}>
              <Moon className={`w-5 h-5 ${COLOR.intelligence.text}`} />
            </div>
            <div className="flex flex-col">
              <span className={`${TYPE.heading.section} text-base font-semibold`}>
                {userName ? `Good morning, ${userName}` : "Good morning"}
              </span>
              <span className={`text-xs ${TEXT.tertiary}`}>How did you sleep last night?</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            disabled={isSaving}
            aria-label="Dismiss sleep check-in"
            className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-1.5 -mr-1.5 -mt-1.5 disabled:opacity-30`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Controls */}
        <div className="flex flex-col gap-5 relative z-10">
          {/* Duration Slider */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-baseline">
              <span className={TYPE.label}>Sleep Duration</span>
              <div className="flex items-baseline gap-1.5">
                <span className={`${FONT.display} text-lg font-bold ${TEXT.primary} tabular-nums`}>
                  {formattedText}
                </span>
                <span className={`text-xs ${TEXT.disabled} font-sans uppercase`}>
                  ({durationHours.toFixed(1)} hrs)
                </span>
              </div>
            </div>
            <input
              type="range"
              min="0.0"
              max="14.0"
              step="0.5"
              value={durationHours}
              onChange={(e) => setDurationHours(parseFloat(e.target.value))}
              disabled={isSaving}
              aria-label="Sleep duration in hours"
              className="w-full accent-[var(--slider-accent)] cursor-pointer h-2 bg-[var(--surface-default)] rounded-full appearance-none outline-none disabled:opacity-50"
            />
            <div className="flex justify-between text-[10px] font-sans uppercase tracking-wider text-[var(--text-disabled)]">
              <span>0h</span>
              <span>7h</span>
              <span>14h</span>
            </div>
            {totalMinutes < 30 && (
              <span className={`text-[11px] ${COLOR.danger.text}`}>
                Minimum logged duration is 30 minutes.
              </span>
            )}
          </div>

          {/* Quality Slider */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-baseline">
              <span className={TYPE.label}>Perceived Quality</span>
              <span className={`text-xs font-medium font-sans ${qualityInfo.colorClass}`}>
                {qualityInfo.label}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={qualityRating}
              onChange={(e) => setQualityRating(parseInt(e.target.value, 10) as SleepQualityRating)}
              disabled={isSaving}
              aria-label="Sleep quality from 1 to 5"
              className="w-full accent-[var(--slider-accent)] cursor-pointer h-2 bg-[var(--surface-default)] rounded-full appearance-none outline-none disabled:opacity-50"
            />
            <div className="flex justify-between text-[10px] font-sans uppercase tracking-wider text-[var(--text-disabled)]">
              <span>1 · Restless</span>
              <span>3 · Rested</span>
              <span>5 · Peak</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2 pt-2 relative z-10">
          {saveError && (
            <div
              role="alert"
              className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text} leading-relaxed`}
            >
              {saveError}
            </div>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !isValidDuration}
            className={`w-full py-3 ${COLOR.intelligence.solid} ${COLOR.intelligence.solidHover} text-white text-xs ${FONT.body} uppercase tracking-widest ${RADIUS.md} transition-all font-semibold border ${COLOR.intelligence.border} disabled:opacity-40 disabled:pointer-events-none shadow-[0_0_15px_var(--icon-badge-glow-intelligence)]`}
          >
            {isSaving ? "Saving…" : "Save & Log Sleep"}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            disabled={isSaving}
            className={`w-full py-2 text-xs font-sans uppercase tracking-wider ${TEXT.tertiary} hover:${TEXT.primary} transition-colors text-center disabled:opacity-40`}
          >
            Skip for now
          </button>
        </div>

        {/* Success Overlay */}
        <AnimatePresence>
          {showSuccess && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 ${BACKGROUND.surface} bg-opacity-95 backdrop-blur-md`}
            >
              <div className={`w-14 h-14 ${RADIUS.full} ${COLOR.success.tint} border ${COLOR.success.border} flex items-center justify-center shadow-[0_0_20px_var(--icon-badge-glow-success)]`}>
                <Check className={`w-7 h-7 ${COLOR.success.text}`} />
              </div>
              <span className={`text-sm font-medium ${TEXT.primary}`}>Sleep Logged</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
