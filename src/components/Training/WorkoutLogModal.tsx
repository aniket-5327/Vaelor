import { useState, useMemo, useRef, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { X, Info, Minus, Plus, Lock, ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Exercise, OnboardingAnswers, WorkoutLog, ActiveProtocol } from "../../types";
import { computeRecommendedSets } from "../../utils/trainingEngine";
import { formatSetCount, LBS_PER_KG } from "../../utils/formatters";
import {
  getExerciseLoadMetadata,
  mapPrefillLoads,
  formatExerciseSetLoad,
  formatExerciseLoadsSummary,
  formatSingleLoad,
  formatLoadUnitLabel,
  kgToDisplayLoad,
  displayLoadToKg,
  type LoadUnit,
} from "../../utils/trainingLoadMetadata";
import { CALIBRATION_UNLOCK_COPY, type RecoveryData } from "../../utils/recoveryEngine";
import type { ProgressDiagnosisResult } from "../../utils/progressDiagnosisEngine";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { ELEVATION } from "../../styles/elevation";
import { FONT } from "../../styles/typography";
import { button } from "../../styles/buttons";
import { NumericInput } from "../NumericInput";
import { IntensitySelector } from "./IntensitySelector";
import { useBackHandler } from "../../utils/backButtonRegistry";
import { WORKOUT_TEMPLATE_MAX_SETS } from "../../utils/workoutTemplates";

// Neutral default for free users or calibrating users.
const FREE_DEFAULT_SETS = 3;

export interface WorkoutLogModalTestHooks {
  setIntensity: (val: 1 | 2 | 3 | 4 | 5) => void;
  saveWithCurrentLoads: () => void;
  saveWithLoads: (loads: number[]) => void;
}

interface WorkoutLogModalProps {
  exercise: Exercise;
  answers: OnboardingAnswers;
  recentLogsForExercise: WorkoutLog[];
  /** Recovery/Progress context (from computeTrainingContext, via MainAppScreen). */
  recoveryData?: RecoveryData | null;
  progressDiagnosis?: ProgressDiagnosisResult | null;
  /** Active protocol for strategy-dependent volume adjustments (Task 42). */
  biomechanics?: ActiveProtocol;
  /** Set Recommendations are a Vaelor Plus feature — gated for free/expired users. */
  isPremium: boolean;
  onUnlock: () => void;
  onSave: (log: WorkoutLog) => Promise<boolean> | boolean | void;
  onCancel: () => void;
  /** Optional initial effort/intensity rating (defaults to 3) */
  initialIntensity?: 1 | 2 | 3 | 4 | 5;
  /** Optional initial step (defaults to 'count') */
  initialStep?: Step;
  /** Internal test hooks for behavioral test verification without external DOM simulation */
  _testHooks?: (hooks: WorkoutLogModalTestHooks) => void;
}

type Step = "count" | "load";

export function WorkoutLogModal({
  exercise,
  answers,
  recentLogsForExercise,
  recoveryData,
  progressDiagnosis,
  biomechanics,
  isPremium,
  onUnlock,
  onSave,
  onCancel,
  initialIntensity,
  initialStep,
  _testHooks,
}: WorkoutLogModalProps) {
  const prefersReducedMotion = useReducedMotion();

  const loadMeta = useMemo(() => getExerciseLoadMetadata(exercise), [exercise]);
  const weightUnit: LoadUnit = answers.weightUnit === "lbs" ? "lbs" : "kg";
  const isStale = Boolean(recoveryData?.isStale);
  const isCalibrated = Boolean(recoveryData?.calibrationComplete && !isStale);

  // Always computed (and stored on the log) even for free users, so history is
  // consistent and the progressive-overload signal still works if they upgrade.
  // Only the *display* of the number is gated, not its computation/storage.
  const { recommendedSets, basis } = useMemo(
    () => computeRecommendedSets(exercise.name, answers, recentLogsForExercise, recoveryData, progressDiagnosis, biomechanics),
    [exercise.name, answers, recentLogsForExercise, recoveryData, progressDiagnosis, biomechanics]
  );

  // During incomplete Recovery calibration:
  // - Do not present engine-derived sets as a personalized recommendation.
  // - Display calibration state as Day X/7.
  // - Use 3 sets only as the neutral fallback/default.
  // - Do not corrupt or overwrite the semantic meaning of recommendedSets.
  const initialSets = (isPremium && isCalibrated) ? recommendedSets : FREE_DEFAULT_SETS;
  const [setsPerformed, setSetsPerformed] = useState(initialSets);
  const [intensity, setIntensity] = useState<1 | 2 | 3 | 4 | 5>(initialIntensity ?? 3);
  const [step, setStep] = useState<Step>(() => initialStep ?? "count");
  const [currentSetIndex, setCurrentSetIndex] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Layered Android Back & Escape: close info sheet first, then the modal.
  useBackHandler(showInfo, () => setShowInfo(false));
  useBackHandler(!showInfo, onCancel);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showInfo) setShowInfo(false);
      else onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showInfo, onCancel]);

  // Synchronous re-entrancy guard.
  const isSavingRef = useRef(false);

  // Find most recent log for this exercise that has recorded setLoads
  const previousLogs = useMemo(() => {
    return recentLogsForExercise
      .filter((l) => l.exerciseName === exercise.name)
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [recentLogsForExercise, exercise.name]);

  const lastLogWithLoads = useMemo(() => {
    return previousLogs.find((l) => Array.isArray(l.setLoads) && l.setLoads.length > 0) ?? null;
  }, [previousLogs]);

  const hasPreviousLoads = lastLogWithLoads !== null;

  // Helper to resolve loads for a given count based on previous history
  const getMappedLoadsForCount = (count: number): number[] => {
    return mapPrefillLoads(lastLogWithLoads?.setLoads, count);
  };

  const [setLoads, setSetLoads] = useState<number[]>(() => getMappedLoadsForCount(initialSets));

  const handleSetsChange = (newCount: number) => {
    const nextCount = Math.min(WORKOUT_TEMPLATE_MAX_SETS, Math.max(1, newCount));
    setSetsPerformed(nextCount);
    setSetLoads((prev) => {
      if (prev.length === nextCount) return prev;
      if (nextCount < prev.length) return prev.slice(0, nextCount);
      const lastVal = prev.length > 0 ? prev[prev.length - 1] : 0;
      const next = [...prev];
      while (next.length < nextCount) {
        next.push(lastVal);
      }
      return next;
    });
  };

  const doSave = async (finalLoads: number[]) => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    setSaveError(null);

    const now = Date.now();
    const log: WorkoutLog = {
      id: `wl_${now}_${Math.random().toString(36).slice(2, 7)}`,
      exerciseName: exercise.name,
      setsPerformed,
      recommendedSets,
      timestamp: now,
      setLoads: finalLoads,
      intensity,
    };
    try {
      const saved = await onSave(log);
      if (saved === false) {
        setSaveError(
          "Could not save workout. Check health data consent in Profile ▸ Settings and device storage, then try again."
        );
      }
    } catch {
      setSaveError("Could not save workout. Please try again.");
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleKeepSame = () => {
    const mapped = getMappedLoadsForCount(setsPerformed);
    doSave(mapped);
  };

  if (_testHooks) {
    _testHooks({
      setIntensity,
      saveWithCurrentLoads: () => doSave(getMappedLoadsForCount(setsPerformed)),
      saveWithLoads: (loads: number[]) => doSave(loads),
    });
  }

  const handleStartLoadFlow = () => {
    if (loadMeta.behavior === "bodyweight_only") {
      doSave(Array(setsPerformed).fill(0));
      return;
    }
    setSetLoads(getMappedLoadsForCount(setsPerformed));
    setCurrentSetIndex(0);
    setStep("load");
  };

  const currentLoad = setLoads[currentSetIndex] ?? 0;
  const sliderStep = 0.5;
  const displayStep = weightUnit === "lbs" ? 2.5 : (loadMeta.stepKg || 0.5);
  const effectiveMaxKg = Math.max(loadMeta.maxLoadKg, currentLoad);
  const effectiveMaxDisplay =
    weightUnit === "lbs"
      ? Math.round(effectiveMaxKg * LBS_PER_KG * 10) / 10
      : effectiveMaxKg;
  const currentDisplayLoad = kgToDisplayLoad(currentLoad, weightUnit);

  const updateCurrentLoadFromDisplay = (valDisplay: number) => {
    // Instruction 7: Never silently clamp historical values that exceed practical ceiling
    const clampedDisplay = Math.min(effectiveMaxDisplay, Math.max(0, valDisplay));
    const nextKg = displayLoadToKg(clampedDisplay, weightUnit);
    setSetLoads((prev) => {
      const next = [...prev];
      next[currentSetIndex] = nextKg;
      return next;
    });
  };

  const handleNextSet = () => {
    if (currentSetIndex < setsPerformed - 1) {
      const nextIdx = currentSetIndex + 1;
      setSetLoads((prev) => {
        const next = [...prev];
        if (!hasPreviousLoads && (next[nextIdx] === undefined || next[nextIdx] === 0)) {
          next[nextIdx] = currentLoad;
        }
        return next;
      });
      setCurrentSetIndex(nextIdx);
    } else {
      doSave(setLoads);
    }
  };

  const handlePrevSet = () => {
    if (currentSetIndex > 0) {
      setCurrentSetIndex(currentSetIndex - 1);
    } else {
      setStep("count");
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18 }}
        className="absolute inset-0 z-[100] bg-[var(--backdrop-scrim)]"
        onClick={onCancel}
      />

      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className={`relative z-[110] w-full max-w-md max-h-[min(90vh,700px)] ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised}`}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <div className="flex flex-col min-w-0">
            <span className={`text-sm font-semibold ${TEXT.primary} truncate`}>{exercise.name}</span>
            {step === "load" && (
              <span className={`text-xs ${COLOR.info.text} font-medium tracking-wide tabular-nums`}>
                Set {currentSetIndex + 1} of {setsPerformed}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close workout log"
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === "count" ? (
          <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6">
            {/* Recommended — Vaelor Plus & Calibration Gate */}
            {isPremium ? (
              <div className={`flex items-center justify-between p-4 ${RADIUS.md} border ${COLOR.info.border} ${COLOR.info.tint}`}>
                <div className="flex flex-col gap-0.5">
                  <span className={`text-xs uppercase tracking-[0.15em] ${COLOR.info.text} font-bold`}>
                    {isStale ? "Paused" : isCalibrated ? "Recommended" : "Calibrating"}
                  </span>
                  <span className={`text-2xl font-semibold ${TEXT.primary} tabular-nums`}>
                    {isStale
                      ? "Refresh logs"
                      : isCalibrated
                      ? formatSetCount(recommendedSets)
                      : `Day ${recoveryData?.calibrationProgressDays ?? 0} of ${recoveryData?.calibrationRequiredDays ?? 7}`}
                  </span>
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
                  onClick={() => handleSetsChange(setsPerformed - 1)}
                  disabled={setsPerformed <= 1}
                  className={`w-11 h-11 ${RADIUS.full} ${BORDER.default} border ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] disabled:opacity-40 flex items-center justify-center transition-colors active:scale-[0.96]`}
                  aria-label="Decrease sets"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className={`${FONT.display} text-4xl font-semibold ${TEXT.primary} w-14 text-center tabular-nums`}>
                  {setsPerformed}
                </span>
                <button
                  onClick={() => handleSetsChange(setsPerformed + 1)}
                  disabled={setsPerformed >= WORKOUT_TEMPLATE_MAX_SETS}
                  className={`w-11 h-11 ${RADIUS.full} ${BORDER.default} border ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] disabled:opacity-40 flex items-center justify-center transition-colors active:scale-[0.96]`}
                  aria-label="Increase sets"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Effort / Intensity Selector directly in primary flow */}
            <IntensitySelector
              value={intensity}
              onChange={setIntensity}
              title="Effort / Intensity"
            />

            {/* Previous load card (if returning exercise with load history) */}
            {hasPreviousLoads && lastLogWithLoads && loadMeta.behavior !== "bodyweight_only" && (
              <div className={`flex flex-col gap-2 p-3.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                <span className={`text-[10px] uppercase font-bold tracking-[0.15em] ${TEXT.tertiary}`}>
                  Previous Load
                </span>
                <p className={`text-xs ${TEXT.secondary} leading-relaxed ${FONT.body} tabular-nums`}>
                  {lastLogWithLoads.setLoads!.map((w, i) => `Set ${i + 1}: ${formatExerciseSetLoad(w, loadMeta, weightUnit)}`).join(" · ")}
                </p>
              </div>
            )}

            {saveError && (
              <div role="alert" className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
                {saveError}
              </div>
            )}

            {/* Action buttons */}
            {hasPreviousLoads && loadMeta.behavior !== "bodyweight_only" ? (
              <div className="flex flex-col gap-2.5">
                <button
                  onClick={handleKeepSame}
                  disabled={isSaving}
                  className={`w-full ${button("primary", "lg")} uppercase tracking-[0.15em] text-xs disabled:opacity-60 flex items-center justify-center gap-2`}
                >
                  <Check className="w-4 h-4" />
                  {isSaving ? "Logging…" : `Keep Load Same (${formatExerciseLoadsSummary(getMappedLoadsForCount(setsPerformed), loadMeta, weightUnit)})`}
                </button>
                <button
                  onClick={handleStartLoadFlow}
                  disabled={isSaving}
                  className={`w-full py-3 ${RADIUS.md} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] uppercase tracking-[0.15em] text-xs font-semibold transition-colors`}
                >
                  Change Load
                </button>
              </div>
            ) : (
              <button
                onClick={handleStartLoadFlow}
                disabled={isSaving}
                className={`w-full ${button("primary", "lg")} uppercase tracking-[0.15em] text-xs disabled:opacity-60 flex items-center justify-center gap-2`}
              >
                {loadMeta.behavior === "bodyweight_only" ? "Log Workout" : "Continue to Load"}
                {loadMeta.behavior !== "bodyweight_only" && <ArrowRight className="w-4 h-4" />}
              </button>
            )}
          </div>
        ) : (
          /* Step 2: Sequential One-Slider Load Entry */
          <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6">
            <div className="flex flex-col items-center justify-center gap-1.5 py-4">
              <span className={`text-xs uppercase tracking-[0.2em] ${COLOR.info.text} font-bold tabular-nums`}>
                Set {currentSetIndex + 1} {loadMeta.loadPrompt}
              </span>
              <span className={`${FONT.display} text-5xl font-semibold ${TEXT.primary} tabular-nums`}>
                {loadMeta.behavior === "bodyweight_plus_load" && currentLoad > 0
                  ? `+${formatSingleLoad(currentLoad, weightUnit)}`
                  : formatSingleLoad(currentLoad, weightUnit)}
              </span>
              <span className={`text-xs ${TEXT.tertiary} tabular-nums`}>
                {loadMeta.behavior === "dumbbell"
                  ? `(each hand) · ${formatSetCount(setsPerformed)} total`
                  : loadMeta.behavior === "bodyweight_plus_load"
                  ? `Added resistance · ${formatSetCount(setsPerformed)} total`
                  : currentLoad === 0
                  ? "Unweighted"
                  : `${formatSetCount(setsPerformed)} total`}
              </span>
            </div>

            {/* Tap-to-type numeric entry paired with precision slider */}
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-center gap-2">
                <NumericInput
                  value={currentDisplayLoad}
                  allowDecimals
                  min={0}
                  max={effectiveMaxDisplay}
                  onChange={(val) => updateCurrentLoadFromDisplay(val === "" ? 0 : val)}
                  aria-label={`Set ${currentSetIndex + 1} load (${weightUnit})`}
                  className={`w-28 text-center ${FONT.display} text-lg font-semibold ${TEXT.primary} ${SURFACE.default} border ${BORDER.default} focus:border-[var(--color-info-border)] ${RADIUS.md} py-2 px-3 outline-none tabular-nums`}
                />
                <span className={`text-xs font-semibold ${COLOR.info.text}`}>
                  {formatLoadUnitLabel(loadMeta, weightUnit)}
                </span>
              </div>

              <div className="flex items-center gap-3 w-full">
                <button
                  type="button"
                  onClick={() => updateCurrentLoadFromDisplay(currentDisplayLoad - displayStep)}
                  disabled={currentDisplayLoad <= 0}
                  className={`w-12 h-10 ${RADIUS.md} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] disabled:opacity-40 flex items-center justify-center transition-colors active:scale-[0.96] text-xs font-semibold tabular-nums shrink-0`}
                >
                  -{displayStep}
                </button>
                <div className="flex-1 px-1">
                  <input
                    type="range"
                    min={0}
                    max={effectiveMaxDisplay}
                    step={sliderStep}
                    value={currentDisplayLoad}
                    aria-label={`Set ${currentSetIndex + 1} load slider (${weightUnit})`}
                    onChange={(e) => updateCurrentLoadFromDisplay(parseFloat(e.target.value))}
                    className="w-full accent-[var(--color-info)] h-2 bg-[var(--surface-default)] rounded-lg cursor-pointer transition-all"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => updateCurrentLoadFromDisplay(currentDisplayLoad + displayStep)}
                  disabled={currentDisplayLoad >= effectiveMaxDisplay}
                  className={`w-12 h-10 ${RADIUS.md} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] disabled:opacity-40 flex items-center justify-center transition-colors active:scale-[0.96] text-xs font-semibold tabular-nums shrink-0`}
                >
                  +{displayStep}
                </button>
              </div>

              <div className="flex justify-between text-[11px] text-[var(--text-disabled)] tabular-nums px-1">
                <span>0.0 {weightUnit}</span>
                <span>{(effectiveMaxDisplay / 2).toFixed(1)} {weightUnit}</span>
                <span>{effectiveMaxDisplay.toFixed(1)} {weightUnit}</span>
              </div>
              {loadMeta.behavior === "dumbbell" && (
                <span className={`text-[11px] ${TEXT.disabled} text-center px-2`}>
                  Dumbbell weight is entered for one dumbbell (each hand).
                </span>
              )}
              {loadMeta.behavior === "bodyweight_plus_load" && (
                <span className={`text-[11px] ${TEXT.disabled} text-center px-2`}>
                  Bodyweight is base resistance. Enter additional load from belt, vest, or dumbbell.
                </span>
              )}
            </div>

            {/* Effort / Intensity Selector immediately below weight/load input */}
            <IntensitySelector
              value={intensity}
              onChange={setIntensity}
              title="Effort / Intensity"
            />

            {saveError && (
              <div role="alert" className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
                {saveError}
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handlePrevSet}
                className={`py-3 px-4 ${RADIUS.md} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={handleNextSet}
                disabled={isSaving}
                className={`flex-1 ${button("primary", "lg")} uppercase tracking-[0.15em] text-xs disabled:opacity-60 flex items-center justify-center gap-2`}
              >
                {isSaving
                  ? "Logging…"
                  : currentSetIndex < setsPerformed - 1
                  ? `Next (Set ${currentSetIndex + 2})`
                  : "Log Workout"}
                {currentSetIndex < setsPerformed - 1 && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}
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
                <span className={`text-sm font-semibold ${TEXT.primary}`}>
                  {isStale
                    ? "Recommendations Paused"
                    : isCalibrated
                    ? `Why ${formatSetCount(recommendedSets)}?`
                    : "Calibration in Progress"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowInfo(false)}
                  aria-label="Close recommendation details"
                  className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5">
                {isStale ? (
                  <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
                    Paused — refresh sleep & food logs to resume personalized set recommendations. A neutral default of 3 sets is pre-filled while paused.
                  </p>
                ) : isCalibrated ? (
                  <>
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
                  </>
                ) : (
                  <div className="flex flex-col gap-3">
                    <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
                      {CALIBRATION_UNLOCK_COPY}
                    </p>
                    <div className={`p-3 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} flex items-center justify-between`}>
                      <span className={`text-xs uppercase tracking-wide ${TEXT.tertiary}`}>Calibration Progress</span>
                      <span className={`text-sm font-semibold ${COLOR.info.text} tabular-nums`}>
                        Day {recoveryData?.calibrationProgressDays ?? 0} of {recoveryData?.calibrationRequiredDays ?? 7}
                      </span>
                    </div>
                    <p className={`text-xs ${TEXT.disabled} leading-relaxed`}>
                      During calibration, a neutral default of 3 sets is recommended. Personalized volume recommendations automatically unlock once calibration is complete.
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
