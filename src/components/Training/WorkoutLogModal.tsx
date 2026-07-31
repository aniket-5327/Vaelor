/**
 * WorkoutLogModal — capture sets performed for one exercise, alongside a
 * computed Recommended Sets value (trainingEngine.ts) with an (i) explainer,
 * matching the info-button pattern used on the Dashboard's four metric cards
 * (tap → bottom sheet → plain-English reasons → dismiss).
 */

import { useState, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Info, Minus, Plus, Lock } from "lucide-react";
import { Exercise, OnboardingAnswers, WorkoutLog } from "../../types";
import { computeRecommendedSets } from "../../utils/trainingEngine";
import type { RecoveryData } from "../../utils/recoveryEngine";
import type { ProgressDiagnosisResult } from "../../utils/progressDiagnosisEngine";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { ELEVATION } from "../../styles/elevation";
import { FONT } from "../../styles/typography";
import { button } from "../../styles/buttons";

// Neutral default for free users, who don't see the (gated) recommendation.
const FREE_DEFAULT_SETS = 3;

interface WorkoutLogModalProps {
  exercise: Exercise;
  answers: OnboardingAnswers;
  recentLogsForExercise: WorkoutLog[];
  /** Recovery/Progress context (from computeTrainingContext, via MainAppScreen). */
  recoveryData?: RecoveryData | null;
  progressDiagnosis?: ProgressDiagnosisResult | null;
  /** Set Recommendations are a Vaelor Plus feature — gated for free/expired users. */
  isPremium: boolean;
  onUnlock: () => void;
  onSave: (log: WorkoutLog) => void;
  onCancel: () => void;
}

export function WorkoutLogModal({ exercise, answers, recentLogsForExercise, recoveryData, progressDiagnosis, isPremium, onUnlock, onSave, onCancel }: WorkoutLogModalProps) {
  // Always computed (and stored on the log) even for free users, so history is
  // consistent and the progressive-overload signal still works if they upgrade.
  // Only the *display* of the number is gated, not its computation/storage.
  const { recommendedSets, basis } = useMemo(
    () => computeRecommendedSets(exercise.name, answers, recentLogsForExercise, recoveryData, progressDiagnosis),
    [exercise.name, answers, recentLogsForExercise, recoveryData, progressDiagnosis]
  );

  const [setsPerformed, setSetsPerformed] = useState(isPremium ? recommendedSets : FREE_DEFAULT_SETS);
  const [showInfo, setShowInfo] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Synchronous re-entrancy guard. A `useState` flag would only reflect the new
  // value after a re-render, so a second tap arriving before React commits (real
  // on laggy devices, and on Android WebView's duplicate synthetic click) would
  // slip through and log the workout twice. Mirrors the ref-based pattern already
  // used by ProgressScreen's handleLogTemplate.
  const isSavingRef = useRef(false);

  const handleSave = () => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);

    const now = Date.now();
    const log: WorkoutLog = {
      id: `wl_${now}_${Math.random().toString(36).slice(2, 7)}`,
      exerciseName: exercise.name,
      setsPerformed,
      recommendedSets,
      timestamp: now,
    };
    onSave(log);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4">
      <div className="absolute inset-0 z-[100] bg-[var(--backdrop-scrim)] backdrop-blur-sm" onClick={onCancel} />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised}`}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline}`}>
          <span className={`text-sm font-semibold ${TEXT.primary}`}>{exercise.name}</span>
          <button
            onClick={onCancel}
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-6 flex flex-col gap-6">
          {/* Recommended — Vaelor Plus. Free users see a locked upgrade teaser
              instead of the number; the value is still computed + stored. */}
          {isPremium ? (
            <div className={`flex items-center justify-between p-4 ${RADIUS.md} border ${COLOR.info.border} ${COLOR.info.tint}`}>
              <div className="flex flex-col gap-0.5">
                <span className={`text-xs uppercase tracking-[0.15em] ${COLOR.info.text} font-bold`}>Recommended</span>
                <span className={`text-2xl font-semibold ${TEXT.primary}`}>{recommendedSets} sets</span>
              </div>
              <button
                onClick={() => setShowInfo(true)}
                className={`w-8 h-8 ${RADIUS.full} ${COLOR.info.tint} border ${COLOR.info.border} flex items-center justify-center ${COLOR.info.text} shrink-0`}
                aria-label="Why this recommendation"
              >
                <Info className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={onUnlock}
              className={`flex items-center justify-between gap-3 w-full text-left p-4 ${RADIUS.md} border ${COLOR.premium.border} ${COLOR.premium.tint} active:scale-[0.99] transition-transform`}
            >
              <div className="flex flex-col gap-0.5">
                <span className={`text-xs uppercase tracking-[0.15em] ${COLOR.premium.text} font-bold`}>Recommended Sets</span>
                <span className={`text-sm font-semibold ${TEXT.primary}`}>Unlock with Vaelor Plus</span>
              </div>
              <div className={`w-8 h-8 ${RADIUS.full} ${COLOR.premium.tint} border ${COLOR.premium.border} flex items-center justify-center ${COLOR.premium.text} shrink-0`}>
                <Lock className="w-4 h-4" />
              </div>
            </button>
          )}

          {/* Sets performed stepper */}
          <div className="flex flex-col gap-2">
            <span className={`text-xs uppercase tracking-[0.15em] ${TEXT.disabled}`}>Sets Performed</span>
            <div className="flex items-center justify-center gap-6">
              <button
                onClick={() => setSetsPerformed((s) => Math.max(0, s - 1))}
                className={`w-11 h-11 ${RADIUS.full} ${BORDER.default} border ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors active:scale-[0.96]`}
                aria-label="Decrease sets"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className={`${FONT.display} text-4xl font-semibold ${TEXT.primary} w-14 text-center tabular-nums`}>
                {setsPerformed}
              </span>
              <button
                onClick={() => setSetsPerformed((s) => s + 1)}
                className={`w-11 h-11 ${RADIUS.full} ${BORDER.default} border ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors active:scale-[0.96]`}
                aria-label="Increase sets"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={setsPerformed <= 0 || isSaving}
            className={`w-full ${button("primary", "lg")} uppercase tracking-[0.15em] text-xs disabled:opacity-60`}
          >
            {isSaving ? "Logging…" : "Log Workout"}
          </button>
        </div>
      </motion.div>

      {/* Info explainer sheet */}
      <AnimatePresence>
        {showInfo && (
          <>
            <motion.div
              key="info-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setShowInfo(false)}
              className="fixed inset-0 z-[130] bg-[var(--backdrop-scrim)]"
            />
            <motion.div
              key="info-content"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className={`fixed z-[140] bottom-0 left-0 right-0 m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col`}
            >
              <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline}`}>
                <span className={`text-sm font-semibold ${TEXT.primary}`}>Why {recommendedSets} sets?</span>
                <button
                  onClick={() => setShowInfo(false)}
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5">
                <ul className="space-y-2">
                  {basis.map((point, i) => (
                    <li key={i} className={`flex gap-2.5 text-sm ${TEXT.secondary}`}>
                      <span className={`shrink-0 ${COLOR.info.text}`}>•</span>
                      <span className="capitalize">{point}</span>
                    </li>
                  ))}
                </ul>
                <p className={`text-xs ${TEXT.disabled} mt-4 leading-relaxed`}>
                  Built from your onboarding profile and your logged history for this
                  exercise, then adjusted by your Recovery Score (a downward safety brake
                  when recovery is low) and your Progress signals. This is a deterministic
                  estimate, not medical or coaching advice.
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
