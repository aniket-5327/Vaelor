import { useState, useRef, useEffect, useCallback } from "react";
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

export const MAX_SLEEP_HOURS = 16;
export const MAX_SLEEP_MINUTES = 960;

export const SLEEP_QUALITY_OPTIONS: ReadonlyArray<{
  value: SleepLog["quality"];
  label: string;
  colorClass: string;
}> = [
  { value: "Poor", label: "Poor", colorClass: COLOR.danger.text },
  { value: "Fair", label: "Fair", colorClass: COLOR.warning.text },
  { value: "Good", label: "Good", colorClass: TEXT.secondary },
  { value: "Optimal", label: "Optimal", colorClass: COLOR.success.text },
];

export function formatSleepDuration(hours: number): { formattedText: string; totalMinutes: number } {
  const clampedHours = Math.max(0, Math.min(MAX_SLEEP_HOURS, hours));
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

  const [durationHours, setDurationHours] = useState<number>(8.0);
  const [quality, setQuality] = useState<SleepLog["quality"]>("Good");
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const isSavingRef = useRef(false);

  const handleDismiss = useCallback(() => {
    if (isSavingRef.current) return;
    onDismiss();
  }, [onDismiss]);

  // Android hardware/gesture Back dismisses this modal (unless saving), not the route.
  useBackHandler(true, handleDismiss);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleDismiss]);

  const { formattedText, totalMinutes } = formatSleepDuration(durationHours);
  const qualityInfo = SLEEP_QUALITY_OPTIONS.find((opt) => opt.value === quality) ?? SLEEP_QUALITY_OPTIONS[2];
  const isValidDuration = totalMinutes >= 30 && totalMinutes <= MAX_SLEEP_MINUTES;

  const handleSave = async () => {
    if (isSavingRef.current || !isValidDuration) return;
    isSavingRef.current = true;
    setIsSaving(true);
    setSaveError(null);

    const now = Date.now();
    const log: SleepLog = {
      id: `${now}_${Math.random().toString(36).slice(2, 6)}`,
      totalMinutes,
      quality,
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
        onClick={handleDismiss}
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
            onClick={handleDismiss}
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
              max={MAX_SLEEP_HOURS.toFixed(1)}
              step="0.5"
              value={durationHours}
              onChange={(e) => setDurationHours(parseFloat(e.target.value))}
              disabled={isSaving}
              aria-label="Sleep duration in hours"
              className="w-full accent-[var(--slider-accent)] cursor-pointer h-2 bg-[var(--surface-default)] rounded-full appearance-none outline-none disabled:opacity-50"
            />
            <div className="flex justify-between text-[10px] font-sans uppercase tracking-wider text-[var(--text-disabled)]">
              <span>0h</span>
              <span>8h</span>
              <span>16h</span>
            </div>
            {totalMinutes < 30 && (
              <span className={`text-[11px] ${COLOR.danger.text}`}>
                Minimum logged duration is 30 minutes.
              </span>
            )}
          </div>

          {/* Quality Selector (canonical 4-option enum) */}
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-baseline">
              <span className={TYPE.label}>Perceived Quality</span>
              <span className={`text-xs font-medium font-sans ${qualityInfo.colorClass}`}>
                {qualityInfo.label}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Sleep quality">
              {SLEEP_QUALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={quality === opt.value}
                  disabled={isSaving}
                  onClick={() => setQuality(opt.value)}
                  className={`py-2 text-xs ${FONT.body} ${RADIUS.md} border transition-all disabled:opacity-40 ${
                    quality === opt.value
                      ? `${COLOR.intelligence.tint} ${COLOR.intelligence.text} ${COLOR.intelligence.border} font-semibold`
                      : `bg-transparent ${TEXT.tertiary} ${BORDER.default} hover:border-[var(--border-strong)]`
                  }`}
                >
                  {opt.label}
                </button>
              ))}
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
            onClick={handleDismiss}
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
