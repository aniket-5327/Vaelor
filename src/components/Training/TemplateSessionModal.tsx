/**
 * TemplateSessionModal — log every exercise in a Workout Template in one pass.
 * Steppers default to each item's saved targetSets (adjustable per exercise
 * for the day), then a single "Log Workout" writes one WorkoutLog per
 * exercise. Without this, a template was only useful as a reference list —
 * every exercise still had to be logged one at a time through WorkoutLogModal,
 * which defeated the point of saving a split.
 */

import { useMemo, useRef, useState } from "react";
import { X, Minus, Plus } from "lucide-react";
import { OnboardingAnswers, WorkoutLog } from "../../types";
import { WorkoutTemplate } from "../../utils/workoutTemplates";
import { computeRecommendedSets } from "../../utils/trainingEngine";
import type { RecoveryData } from "../../utils/recoveryEngine";
import type { ProgressDiagnosisResult } from "../../utils/progressDiagnosisEngine";
import { BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { ELEVATION } from "../../styles/elevation";
import { FONT } from "../../styles/typography";
import { button } from "../../styles/buttons";

interface TemplateSessionModalProps {
  template: WorkoutTemplate;
  answers: OnboardingAnswers;
  workoutLogs: WorkoutLog[];
  recoveryData?: RecoveryData | null;
  progressDiagnosis?: ProgressDiagnosisResult | null;
  isPremium: boolean;
  onSave: (logs: WorkoutLog[]) => void;
  onCancel: () => void;
}

export function TemplateSessionModal({
  template,
  answers,
  workoutLogs,
  recoveryData,
  progressDiagnosis,
  isPremium,
  onSave,
  onCancel,
}: TemplateSessionModalProps) {
  const [sets, setSets] = useState<number[]>(() => template.items.map((item) => item.targetSets));
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);

  // Same recommendation engine as the single-exercise modal, computed once per
  // item from this exercise's own history — always stored on the log even for
  // free users, only the display is Plus-gated (mirrors WorkoutLogModal).
  const recommendedByIndex = useMemo(
    () =>
      template.items.map((item) => {
        const recent = workoutLogs.filter((l) => l.exerciseName === item.exerciseName);
        return computeRecommendedSets(item.exerciseName, answers, recent, recoveryData, progressDiagnosis).recommendedSets;
      }),
    [template, workoutLogs, answers, recoveryData, progressDiagnosis]
  );

  const updateSets = (idx: number, delta: number) => {
    setSets((prev) => prev.map((v, i) => (i === idx ? Math.max(0, v + delta) : v)));
  };

  const loggableCount = sets.filter((s) => s > 0).length;
  const canSave = loggableCount > 0 && !isSaving;

  const handleSave = () => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);

    const now = Date.now();
    const logs: WorkoutLog[] = template.items
      .map((item, i) => ({
        id: `wl_${now}_${i}_${Math.random().toString(36).slice(2, 7)}`,
        exerciseName: item.exerciseName,
        setsPerformed: sets[i],
        recommendedSets: recommendedByIndex[i],
        timestamp: now + i, // stable, unique, preserves template order in history
      }))
      // 0 sets means "skipped this one today" — mirrors WorkoutLogModal's own
      // disabled-at-0 rule, just applied per-exercise instead of to the whole save.
      .filter((log) => log.setsPerformed > 0);

    onSave(logs);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4">
      <div className="absolute inset-0 z-[100] bg-[var(--backdrop-scrim)] backdrop-blur-sm" onClick={onCancel} />
      <div
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised}`}
        style={{ maxHeight: "min(85vh, 640px)" }}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <span className={`text-sm font-semibold ${TEXT.primary}`}>{template.name}</span>
          <button
            onClick={onCancel}
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-1.5">
          {template.items.map((item, i) => (
            <div
              key={i}
              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}
            >
              <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                <span className={`text-sm ${TEXT.primary} truncate`}>{item.exerciseName}</span>
                {isPremium && (
                  <span className={`text-xs ${TEXT.tertiary} ${FONT.body}`}>Recommended {recommendedByIndex[i]} sets</span>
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
                  aria-label={`Increase sets for ${item.exerciseName}`}
                  className={`w-8 h-8 ${RADIUS.full} border ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} hover:bg-[var(--surface-hover)] flex items-center justify-center transition-colors active:scale-[0.96]`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className={`px-4 py-3 border-t ${BORDER.hairline} shrink-0`}>
          <button
            onClick={handleSave}
            disabled={!canSave}
            className={`w-full ${button("primary", "lg")} uppercase tracking-[0.15em] text-xs disabled:opacity-60`}
          >
            {isSaving
              ? "Logging…"
              : loggableCount < template.items.length
                ? `Log Workout (${loggableCount})`
                : "Log Workout"}
          </button>
        </div>
      </div>
    </div>
  );
}
