import { useMemo, useRef, useState, useEffect } from "react";
import { X, Minus, Plus, ArrowLeft, ArrowRight, Check } from "lucide-react";
import { OnboardingAnswers, WorkoutLog, ActiveProtocol } from "../../types";
import { WorkoutTemplate, WORKOUT_TEMPLATE_MAX_SETS } from "../../utils/workoutTemplates";
import { computeRecommendedSets } from "../../utils/trainingEngine";
import { formatSetCount, LBS_PER_KG } from "../../utils/formatters";
import type { RecoveryData } from "../../utils/recoveryEngine";
import type { ProgressDiagnosisResult } from "../../utils/progressDiagnosisEngine";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { ELEVATION } from "../../styles/elevation";
import { FONT } from "../../styles/typography";
import { button } from "../../styles/buttons";
import { resolveExerciseOrFallback } from "../../utils/exerciseSearch";
import {
  getExerciseLoadMetadata,
  mapPrefillLoads,
  formatExerciseSetLoad,
  formatLoadUnitLabel,
  kgToDisplayLoad,
  displayLoadToKg,
  type LoadUnit,
} from "../../utils/trainingLoadMetadata";
import { NumericInput } from "../NumericInput";
import { IntensitySelector } from "./IntensitySelector";
import { useBackHandler } from "../../utils/backButtonRegistry";

export interface TemplateSessionModalTestHooks {
  setSessionIntensity: (val: 1 | 2 | 3 | 4 | 5) => void;
  saveSession: () => void;
}

interface TemplateSessionModalProps {
  template: WorkoutTemplate;
  answers: OnboardingAnswers;
  workoutLogs: WorkoutLog[];
  recoveryData?: RecoveryData | null;
  progressDiagnosis?: ProgressDiagnosisResult | null;
  /** Active protocol for strategy-dependent volume adjustments (Task 42). */
  biomechanics?: ActiveProtocol;
  isPremium: boolean;
  onSave: (logs: WorkoutLog[]) => Promise<boolean | string> | boolean | void;
  onCancel: () => void;
  /** Optional initial session effort/intensity rating (defaults to 3) */
  initialIntensity?: 1 | 2 | 3 | 4 | 5;
  /** Internal test hooks for behavioral test verification without external DOM simulation */
  _testHooks?: (hooks: TemplateSessionModalTestHooks) => void;
}

type Step = "overview" | "loads";
type ExerciseSubStep = "confirm" | "slider";

export function TemplateSessionModal({
  template,
  answers,
  workoutLogs,
  recoveryData,
  progressDiagnosis,
  biomechanics,
  isPremium,
  onSave,
  onCancel,
  initialIntensity,
  _testHooks,
}: TemplateSessionModalProps) {
  // Android hardware/gesture Back & Escape dismiss this modal, not the route.
  useBackHandler(true, onCancel);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  const weightUnit: LoadUnit = answers.weightUnit === "lbs" ? "lbs" : "kg";
  const isStale = Boolean(recoveryData?.isStale);
  const isCalibrated = Boolean(recoveryData?.calibrationComplete && !isStale);

  const [sets, setSets] = useState<number[]>(() => template.items.map((item) => item.targetSets));
  const [sessionIntensity, setSessionIntensity] = useState<1 | 2 | 3 | 4 | 5>(initialIntensity ?? 3);
  const [step, setStep] = useState<Step>("overview");
  const [currentActiveIdx, setCurrentActiveIdx] = useState(0);
  const [currentSetIdx, setCurrentSetIdx] = useState(0);
  const [subStep, setSubStep] = useState<ExerciseSubStep>("confirm");
  const [exerciseLoads, setExerciseLoads] = useState<Record<number, number[]>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const isSavingRef = useRef(false);

  // Same recommendation engine as the single-exercise modal, computed once per
  // item from this exercise's own history.
  const recommendedByIndex = useMemo(
    () =>
      template.items.map((item) => {
        const recent = workoutLogs.filter((l) => l.exerciseName === item.exerciseName);
        return computeRecommendedSets(item.exerciseName, answers, recent, recoveryData, progressDiagnosis, biomechanics).recommendedSets;
      }),
    [template, workoutLogs, answers, recoveryData, progressDiagnosis, biomechanics]
  );

  const updateSets = (idx: number, delta: number) => {
    setSets((prev) => prev.map((v, i) => (i === idx ? Math.min(WORKOUT_TEMPLATE_MAX_SETS, Math.max(0, v + delta)) : v)));
  };

  const activeIndices = useMemo(() => {
    return template.items.map((_, i) => i).filter((i) => sets[i] > 0);
  }, [template.items, sets]);

  const exerciseMetadataList = useMemo(() => {
    return template.items.map((item) => getExerciseLoadMetadata(resolveExerciseOrFallback(item.exerciseName)));
  }, [template.items]);

  const activeIndicesWithLoads = useMemo(() => {
    return activeIndices.filter((i) => exerciseMetadataList[i]?.behavior !== "bodyweight_only");
  }, [activeIndices, exerciseMetadataList]);

  const canProceed = activeIndices.length > 0 && !isSaving;

  // Helper to get previous load for an exercise
  const getLastLogForExercise = (exerciseName: string): WorkoutLog | null => {
    const logs = workoutLogs
      .filter((l) => l.exerciseName === exerciseName)
      .sort((a, b) => b.timestamp - a.timestamp);
    return logs.find((l) => Array.isArray(l.setLoads) && l.setLoads.length > 0) ?? null;
  };

  const getMappedLoadsForExercise = (exerciseName: string, count: number): number[] => {
    const lastLog = getLastLogForExercise(exerciseName);
    return mapPrefillLoads(lastLog?.setLoads, count);
  };

  const handleStartLoads = () => {
    const initialMap: Record<number, number[]> = {};
    activeIndices.forEach((i) => {
      if (exerciseMetadataList[i]?.behavior === "bodyweight_only") {
        initialMap[i] = Array(sets[i]).fill(0);
      } else {
        initialMap[i] = getMappedLoadsForExercise(template.items[i].exerciseName, sets[i]);
      }
    });
    setExerciseLoads(initialMap);

    if (activeIndicesWithLoads.length === 0) {
      handleFinalSave(initialMap);
      return;
    }

    setCurrentActiveIdx(0);
    setCurrentSetIdx(0);

    const firstItem = template.items[activeIndicesWithLoads[0]];
    const hasPrev = getLastLogForExercise(firstItem.exerciseName) !== null;
    setSubStep(hasPrev ? "confirm" : "slider");
    setStep("loads");
  };

  const handleFinalSave = async (finalMap: Record<number, number[]>) => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    setSaveError(null);

    const now = Date.now();
    const logs: WorkoutLog[] = activeIndices.map((itemIdx, seq) => ({
      id: `wl_${now}_${itemIdx}_${Math.random().toString(36).slice(2, 7)}`,
      exerciseName: template.items[itemIdx].exerciseName,
      setsPerformed: sets[itemIdx],
      recommendedSets: recommendedByIndex[itemIdx],
      timestamp: now + seq, // preserves template order in history
      setLoads: finalMap[itemIdx] ?? Array(sets[itemIdx]).fill(0),
      intensity: sessionIntensity,
    }));

    try {
      const saved = await onSave(logs);
      if (typeof saved === "string") {
        setSaveError(saved);
      } else if (saved === false) {
        setSaveError(
          "Could not save workout session. Check health data consent in Profile ▸ Settings and device storage, then try again."
        );
      }
    } catch {
      setSaveError("Could not save workout session. Please try again.");
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  if (_testHooks) {
    _testHooks({
      setSessionIntensity,
      saveSession: () => {
        const initialMap: Record<number, number[]> = {};
        activeIndices.forEach((i) => {
          initialMap[i] = Array(sets[i] ?? 3).fill(0);
        });
        handleFinalSave(initialMap);
      },
    });
  }

  // Active exercise properties in "loads" step
  const currentItemIdx = activeIndicesWithLoads[currentActiveIdx] ?? 0;
  const currentItem = template.items[currentItemIdx];
  const currentLoadMeta = exerciseMetadataList[currentItemIdx] ?? {
    behavior: "external_load" as const,
    minLoadKg: 0,
    maxLoadKg: 300,
    stepKg: 0.5,
    unitLabel: weightUnit,
    loadPrompt: "Load",
    isBodyweightBase: false,
    allowsAddedLoad: true,
  };
  const currentNumSets = sets[currentItemIdx] ?? 0;
  const currentLastLog = currentItem ? getLastLogForExercise(currentItem.exerciseName) : null;
  const currentHasPrev = currentLastLog !== null;

  const currentExerciseLoads = exerciseLoads[currentItemIdx] ?? Array(currentNumSets).fill(0);
  const currentSetLoad = currentExerciseLoads[currentSetIdx] ?? 0;
  const sliderStep = 0.5;
  const displayStep = weightUnit === "lbs" ? 2.5 : (currentLoadMeta.stepKg || 0.5);
  const effectiveMaxKg = Math.max(currentLoadMeta.maxLoadKg, currentSetLoad);
  const effectiveMaxDisplay =
    weightUnit === "lbs"
      ? Math.round(effectiveMaxKg * LBS_PER_KG * 10) / 10
      : effectiveMaxKg;
  const currentDisplayLoad = kgToDisplayLoad(currentSetLoad, weightUnit);

  const updateCurrentSetLoadFromDisplay = (valDisplay: number) => {
    // Instruction 7: Never silently clamp historical values that exceed practical ceiling
    const clampedDisplay = Math.min(effectiveMaxDisplay, Math.max(0, valDisplay));
    const nextKg = displayLoadToKg(clampedDisplay, weightUnit);
    setExerciseLoads((prev) => {
      const nextArr = [...(prev[currentItemIdx] ?? Array(currentNumSets).fill(0))];
      nextArr[currentSetIdx] = nextKg;
      return { ...prev, [currentItemIdx]: nextArr };
    });
  };

  const handleKeepSameForExercise = () => {
    const mapped = getMappedLoadsForExercise(currentItem.exerciseName, currentNumSets);
    const nextMap = { ...exerciseLoads, [currentItemIdx]: mapped };
    setExerciseLoads(nextMap);

    if (currentActiveIdx < activeIndicesWithLoads.length - 1) {
      const nextActiveIdx = currentActiveIdx + 1;
      const nextItem = template.items[activeIndicesWithLoads[nextActiveIdx]];
      const nextHasPrev = getLastLogForExercise(nextItem.exerciseName) !== null;
      setCurrentActiveIdx(nextActiveIdx);
      setCurrentSetIdx(0);
      setSubStep(nextHasPrev ? "confirm" : "slider");
    } else {
      handleFinalSave(nextMap);
    }
  };

  const handleNextSetOrExercise = () => {
    const currentLoad = currentExerciseLoads[currentSetIdx] ?? 0;
    if (currentSetIdx < currentNumSets - 1) {
      const nextSetIdx = currentSetIdx + 1;
      // Inherit if next set is 0 and no previous history
      if (!currentHasPrev && (currentExerciseLoads[nextSetIdx] === undefined || currentExerciseLoads[nextSetIdx] === 0)) {
        setExerciseLoads((prev) => {
          const nextArr = [...(prev[currentItemIdx] ?? Array(currentNumSets).fill(0))];
          nextArr[nextSetIdx] = currentLoad;
          return { ...prev, [currentItemIdx]: nextArr };
        });
      }
      setCurrentSetIdx(nextSetIdx);
    } else {
      // Completed all sets for this exercise
      if (currentActiveIdx < activeIndicesWithLoads.length - 1) {
        const nextActiveIdx = currentActiveIdx + 1;
        const nextItem = template.items[activeIndicesWithLoads[nextActiveIdx]];
        const nextHasPrev = getLastLogForExercise(nextItem.exerciseName) !== null;
        setCurrentActiveIdx(nextActiveIdx);
        setCurrentSetIdx(0);
        setSubStep(nextHasPrev ? "confirm" : "slider");
      } else {
        handleFinalSave(exerciseLoads);
      }
    }
  };

  const handlePrevStep = () => {
    if (subStep === "slider" && currentSetIdx > 0) {
      setCurrentSetIdx(currentSetIdx - 1);
    } else if (subStep === "slider" && currentHasPrev) {
      setSubStep("confirm");
    } else if (currentActiveIdx > 0) {
      const prevActiveIdx = currentActiveIdx - 1;
      const prevItem = template.items[activeIndicesWithLoads[prevActiveIdx]];
      const prevHasPrev = getLastLogForExercise(prevItem.exerciseName) !== null;
      setCurrentActiveIdx(prevActiveIdx);
      setCurrentSetIdx(0);
      setSubStep(prevHasPrev ? "confirm" : "slider");
    } else {
      setStep("overview");
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 z-[100] bg-[var(--backdrop-scrim)]" onClick={onCancel} />
      <div
        className={`relative z-[110] w-full max-w-md max-h-[min(90vh,720px)] ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised}`}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <div className="flex flex-col min-w-0">
            <span className={`text-sm font-semibold ${TEXT.primary} truncate`}>{template.name}</span>
            {step === "loads" && (
              <span className={`text-xs ${COLOR.info.text} font-medium tracking-wide truncate tabular-nums`}>
                Exercise {currentActiveIdx + 1} of {activeIndicesWithLoads.length} · {currentItem?.exerciseName}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close template session"
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === "overview" ? (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-1.5">
              {template.items.map((item, i) => (
                <div
                  key={i}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}
                >
                  <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                    <span className={`text-sm ${TEXT.primary} truncate`}>{item.exerciseName}</span>
                    {isPremium && (
                      <span className={`text-xs ${TEXT.tertiary} ${FONT.body} tabular-nums`}>
                        {isStale
                          ? "Paused — refresh logs"
                          : isCalibrated
                          ? `Recommended ${formatSetCount(recommendedByIndex[i])}`
                          : `Calibrating (Day ${recoveryData?.calibrationProgressDays ?? 0}/${recoveryData?.calibrationRequiredDays ?? 7})`}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      onClick={() => updateSets(i, -1)}
                      aria-label={`Decrease sets for ${item.exerciseName}`}
                      className={`w-8 h-8 ${RADIUS.full} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors active:scale-[0.96]`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className={`${FONT.display} text-base font-semibold ${TEXT.primary} w-5 text-center tabular-nums`}>
                      {sets[i]}
                    </span>
                    <button
                      onClick={() => updateSets(i, 1)}
                      disabled={sets[i] >= WORKOUT_TEMPLATE_MAX_SETS}
                      aria-label={`Increase sets for ${item.exerciseName}`}
                      className={`w-8 h-8 ${RADIUS.full} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] disabled:opacity-40 flex items-center justify-center transition-colors active:scale-[0.96]`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Session Effort / Intensity Selector */}
              <div className={`mt-2 p-3.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                <IntensitySelector
                  value={sessionIntensity}
                  onChange={setSessionIntensity}
                  title="Session Effort"
                  subtitle="Overall effort applied to template session"
                />
              </div>
            </div>

            <div className={`px-4 py-3 border-t ${BORDER.hairline} shrink-0 flex flex-col gap-2`}>
              {saveError && (
                <div role="alert" className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
                  {saveError}
                </div>
              )}
              <button
                onClick={handleStartLoads}
                disabled={!canProceed}
                className={`w-full ${button("primary", "lg")} uppercase tracking-[0.15em] text-xs disabled:opacity-60 flex items-center justify-center gap-2`}
              >
                {activeIndicesWithLoads.length === 0 ? "Log Workout" : "Continue to Loads"}
                {activeIndicesWithLoads.length > 0 && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </>
        ) : (
          /* Step 2: Sequential Exercise Load Entry (1 slider at a time) */
          <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6">
            {subStep === "confirm" && currentHasPrev && currentLastLog ? (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <span className={`text-xs uppercase tracking-[0.15em] ${COLOR.info.text} font-bold tabular-nums`}>
                    Exercise {currentActiveIdx + 1} of {activeIndicesWithLoads.length}
                  </span>
                  <span className={`text-lg font-semibold ${TEXT.primary}`}>
                    {currentItem.exerciseName}
                  </span>
                  <span className={`text-xs ${TEXT.tertiary} tabular-nums`}>
                    {formatSetCount(currentNumSets)} configured
                  </span>
                </div>

                <div className={`flex flex-col gap-2 p-3.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                  <span className={`text-[10px] uppercase font-bold tracking-[0.15em] ${TEXT.tertiary}`}>
                    Previous Load
                  </span>
                  <p className={`text-xs ${TEXT.secondary} leading-relaxed ${FONT.body} tabular-nums`}>
                    {currentLastLog.setLoads!.map((w, i) => `Set ${i + 1}: ${formatExerciseSetLoad(w, currentLoadMeta, weightUnit)}`).join(" · ")}
                  </p>
                </div>

                {/* Session-level Intensity selector directly below load section */}
                <IntensitySelector
                  value={sessionIntensity}
                  onChange={setSessionIntensity}
                  title="Session Effort"
                  subtitle="Overall effort applied to template session"
                  compact
                />

                <div className="flex flex-col gap-2.5 pt-1">
                  {saveError && (
                    <div role="alert" className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
                      {saveError}
                    </div>
                  )}
                  <button
                    onClick={handleKeepSameForExercise}
                    disabled={isSaving}
                    className={`w-full ${button("primary", "lg")} uppercase tracking-[0.15em] text-xs disabled:opacity-60 flex items-center justify-center gap-2`}
                  >
                    <Check className="w-4 h-4" />
                    {isSaving
                      ? "Logging…"
                      : currentActiveIdx === activeIndicesWithLoads.length - 1
                      ? "Keep Same & Log Workout"
                      : "Keep Same & Next Exercise"}
                  </button>
                  <button
                    onClick={() => {
                      setExerciseLoads((prev) => ({
                        ...prev,
                        [currentItemIdx]: getMappedLoadsForExercise(currentItem.exerciseName, currentNumSets),
                      }));
                      setCurrentSetIdx(0);
                      setSubStep("slider");
                    }}
                    className={`w-full py-3 ${RADIUS.md} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] uppercase tracking-[0.15em] text-xs font-semibold transition-colors`}
                  >
                    Change Load
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handlePrevStep}
                  className={`flex items-center justify-center gap-1.5 py-2 text-xs text-[var(--text-disabled)] hover:${TEXT.primary} transition-colors`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                <div className="flex flex-col items-center justify-center gap-1.5 py-3">
                  <span className={`text-xs uppercase tracking-[0.2em] ${COLOR.info.text} font-bold tabular-nums`}>
                    {currentItem.exerciseName} · Set {currentSetIdx + 1} of {currentNumSets}
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className={`${FONT.display} text-5xl font-semibold ${TEXT.primary} tabular-nums`}>
                      {currentLoadMeta.behavior === "bodyweight_plus_load" && currentSetLoad > 0 ? "+" : ""}
                      {currentDisplayLoad.toFixed(1)}
                    </span>
                    <span className={`text-xs ${COLOR.info.text} font-semibold uppercase tracking-wider`}>
                      {formatLoadUnitLabel(currentLoadMeta, weightUnit)}
                    </span>
                  </div>
                  {currentLoadMeta.behavior === "dumbbell" && (
                    <span className={`text-[11px] ${COLOR.info.text} font-medium`}>
                      Enter weight of ONE dumbbell (one hand)
                    </span>
                  )}
                  <span className={`text-xs ${TEXT.tertiary}`}>
                    {currentSetLoad === 0
                      ? currentLoadMeta.behavior === "bodyweight_plus_load"
                        ? "Bodyweight only (no added load)"
                        : "Unweighted"
                      : `${formatSetCount(currentNumSets)} total`}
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
                      onChange={(val) => updateCurrentSetLoadFromDisplay(val === "" ? 0 : val)}
                      aria-label={`${currentItem.exerciseName} set ${currentSetIdx + 1} load (${weightUnit})`}
                      className={`w-28 text-center ${FONT.display} text-lg font-semibold ${TEXT.primary} ${SURFACE.default} border ${BORDER.default} focus:border-[var(--color-info-border)] ${RADIUS.md} py-2 px-3 outline-none tabular-nums`}
                    />
                    <span className={`text-xs font-semibold ${COLOR.info.text}`}>
                      {formatLoadUnitLabel(currentLoadMeta, weightUnit)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 w-full">
                    <button
                      type="button"
                      onClick={() => updateCurrentSetLoadFromDisplay(currentDisplayLoad - displayStep)}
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
                        aria-label={`${currentItem.exerciseName} set ${currentSetIdx + 1} load slider (${weightUnit})`}
                        onChange={(e) => updateCurrentSetLoadFromDisplay(parseFloat(e.target.value))}
                        className="w-full accent-[var(--color-info)] h-2 bg-[var(--surface-default)] rounded-lg cursor-pointer transition-all"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => updateCurrentSetLoadFromDisplay(currentDisplayLoad + displayStep)}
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
                </div>

                {/* Session-level Intensity selector directly below load input */}
                <IntensitySelector
                  value={sessionIntensity}
                  onChange={setSessionIntensity}
                  title="Session Effort"
                  subtitle="Overall effort applied to template session"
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
                    onClick={handlePrevStep}
                    className={`py-3 px-4 ${RADIUS.md} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSetOrExercise}
                    disabled={isSaving}
                    className={`flex-1 ${button("primary", "lg")} uppercase tracking-[0.15em] text-xs disabled:opacity-60 flex items-center justify-center gap-2`}
                  >
                    {isSaving
                      ? "Logging…"
                      : currentSetIdx < currentNumSets - 1
                      ? `Next (Set ${currentSetIdx + 2})`
                      : currentActiveIdx < activeIndicesWithLoads.length - 1
                      ? "Next Exercise"
                      : "Log Workout"}
                    {(currentSetIdx < currentNumSets - 1 || currentActiveIdx < activeIndicesWithLoads.length - 1) && (
                      <ArrowRight className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
