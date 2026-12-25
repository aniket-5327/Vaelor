/**
 * WorkoutTemplateBuilder — mirrors TemplateBuilderOverlay (Meal Templates) but
 * for training-day splits (e.g. "Chest Day"): a name, and a list of exercises
 * each with a target set count.
 */

import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { X, Plus, Trash2 } from "lucide-react";
import { Exercise } from "../../types";
import {
  WorkoutTemplate,
  WorkoutTemplateItem,
  WORKOUT_TEMPLATE_ITEMS_MAX,
  WORKOUT_TEMPLATE_MAX_SETS,
  createWorkoutTemplateId,
  WORKOUT_TEMPLATE_SCHEMA_VERSION,
} from "../../utils/workoutTemplates";
import { formatSetCount } from "../../utils/formatters";
import { WorkoutSearchSheet } from "./WorkoutSearchSheet";
import { useBackHandler } from "../../utils/backButtonRegistry";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { ELEVATION } from "../../styles/elevation";
import { FONT } from "../../styles/typography";
import { button } from "../../styles/buttons";

interface WorkoutTemplateBuilderProps {
  onSave: (template: WorkoutTemplate) => Promise<boolean> | boolean | void;
  onCancel: () => void;
}

const ITEMS_MAX = WORKOUT_TEMPLATE_ITEMS_MAX;

export function WorkoutTemplateBuilder({ onSave, onCancel }: WorkoutTemplateBuilderProps) {
  const [builderName, setBuilderName] = useState("");
  const [builderItems, setBuilderItems] = useState<WorkoutTemplateItem[]>([]);
  const [pickingExercise, setPickingExercise] = useState(false);
  const [pendingExercise, setPendingExercise] = useState<Exercise | null>(null);
  const [pendingSets, setPendingSets] = useState<string | number>(3);
  const [itemError, setItemError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const isSavingRef = useRef(false);

  useBackHandler(!pickingExercise, onCancel);
  useEffect(() => {
    if (pickingExercise) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pickingExercise, onCancel]);

  const canSave = builderName.trim().length > 0 && builderItems.length > 0;

  const isDuplicateExercise = (name: string) =>
    builderItems.some((item) => item.exerciseName.trim().toLowerCase() === name.trim().toLowerCase());

  const handleExerciseSelected = (exercise: Exercise) => {
    setPickingExercise(false);
    if (isDuplicateExercise(exercise.name)) {
      setPendingExercise(null);
      setItemError(`"${exercise.name}" is already in this template.`);
      return;
    }
    setItemError(null);
    setPendingExercise(exercise);
    setPendingSets(3);
  };

  const handleAddItem = () => {
    if (!pendingExercise) return;
    if (isDuplicateExercise(pendingExercise.name)) {
      setItemError(`"${pendingExercise.name}" is already in this template.`);
      setPendingExercise(null);
      return;
    }
    const rawNum = typeof pendingSets === "string" ? Number(pendingSets) : pendingSets;
    if (!Number.isFinite(rawNum) || !Number.isInteger(rawNum) || rawNum < 1 || rawNum > WORKOUT_TEMPLATE_MAX_SETS) {
      setItemError(`Target sets must be a whole number between 1 and ${WORKOUT_TEMPLATE_MAX_SETS}.`);
      return;
    }
    setItemError(null);
    setSaveError(null);
    setBuilderItems((prev) => [...prev, { exerciseName: pendingExercise.name, targetSets: rawNum }]);
    setPendingExercise(null);
    setPendingSets(3);
  };

  const handleRemoveItem = (idx: number) => {
    setItemError(null);
    setBuilderItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!canSave || isSavingRef.current) return;
    isSavingRef.current = true;
    setSaving(true);
    setSaveError(null);
    const now = Date.now();
    const template: WorkoutTemplate = {
      id: createWorkoutTemplateId(),
      name: builderName.trim().slice(0, 40),
      createdAt: now,
      updatedAt: now,
      items: builderItems,
      schemaVersion: WORKOUT_TEMPLATE_SCHEMA_VERSION,
    };
    try {
      const saved = await onSave(template);
      if (saved === false) {
        setSaveError(
          "Could not save template. Check health data consent in Profile ▸ Settings and device storage, then try again."
        );
      }
    } catch {
      setSaveError("Could not save template. Please try again.");
    } finally {
      isSavingRef.current = false;
      setSaving(false);
    }
  };

  if (pickingExercise) {
    return <WorkoutSearchSheet onSelect={handleExerciseSelected} onCancel={() => setPickingExercise(false)} />;
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 z-[100] bg-[var(--backdrop-scrim)]" onClick={onCancel} />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        style={{ maxHeight: "min(90vh, 640px)" }}
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised}`}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.info.text} font-bold`}>
            Add Workout Template
          </span>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close template builder"
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5"
          style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
        >
          <div className="flex flex-col gap-1.5">
            <label className={`text-xs uppercase font-sans tracking-[0.15em] ${TEXT.disabled}`}>Template Name</label>
            <input
              type="text"
              value={builderName}
              maxLength={40}
              placeholder="e.g. Chest Day"
              onChange={(e) => setBuilderName(e.target.value)}
              className={`w-full ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-4 py-3 ${TEXT.primary} text-sm outline-none transition-all ${FONT.body} placeholder:${TEXT.disabled}`}
              autoFocus
            />
          </div>

          {builderItems.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label className={`text-xs uppercase font-sans tracking-[0.15em] tabular-nums ${TEXT.disabled}`}>
                Exercises · {builderItems.length}/{ITEMS_MAX}
              </label>
              <div className="flex flex-col gap-1.5">
                {builderItems.map((item, i) => (
                  <div key={i} className={`flex items-center gap-3 px-3.5 py-2.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                    <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                      <span className={`text-xs ${TEXT.primary} truncate`}>{item.exerciseName}</span>
                      <span className={`text-xs ${TEXT.tertiary} font-sans tabular-nums`}>{formatSetCount(item.targetSets)}</span>
                    </div>
                    <button onClick={() => handleRemoveItem(i)} className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors p-2 -m-2 shrink-0`}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {pendingExercise ? (
            <div className={`flex flex-col gap-3 p-4 ${CARD_RADIUS} border ${COLOR.info.border} ${COLOR.info.tint}`}>
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className={`text-sm ${TEXT.primary} truncate min-w-0 flex-1`}>{pendingExercise.name}</span>
                <button
                  type="button"
                  onClick={() => { setPendingExercise(null); setItemError(null); }}
                  aria-label="Cancel selected exercise"
                  className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors p-2 -m-2 shrink-0`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-col gap-1">
                <label className={`text-xs uppercase font-sans tracking-widest tabular-nums ${TEXT.disabled}`}>
                  Target Sets (1–{WORKOUT_TEMPLATE_MAX_SETS})
                </label>
                <input
                  type="number"
                  min={1}
                  max={WORKOUT_TEMPLATE_MAX_SETS}
                  step={1}
                  value={pendingSets}
                  onChange={(e) => {
                    setItemError(null);
                    const raw = e.target.value;
                    if (raw === '') { setPendingSets(''); return; }
                    const n = Number(raw);
                    if (!Number.isNaN(n)) setPendingSets(n);
                  }}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => {
                    const n = typeof pendingSets === 'string' ? Number(pendingSets) : pendingSets;
                    if (!Number.isFinite(n) || n < 1) setPendingSets(3);
                    else setPendingSets(Math.min(WORKOUT_TEMPLATE_MAX_SETS, Math.round(n)));
                  }}
                  className={`w-full ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-4 py-2.5 ${TEXT.primary} text-sm outline-none ${FONT.body} tabular-nums`}
                />
              </div>
              <button type="button" onClick={handleAddItem} className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}>
                Add to Template
              </button>
            </div>
          ) : builderItems.length < ITEMS_MAX ? (
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => { setItemError(null); setPickingExercise(true); }}
                disabled={builderName.trim().length === 0}
                className={`flex items-center justify-center gap-2 w-full py-3 ${RADIUS.md} border transition-all text-xs font-sans uppercase tracking-widest ${
                  builderName.trim().length === 0
                    ? `border-dashed ${BORDER.default} ${TEXT.disabled} opacity-50 cursor-not-allowed`
                    : `border-solid ${COLOR.info.border} ${COLOR.info.tint} ${COLOR.info.text}`
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Exercise
              </button>
              {builderName.trim().length === 0 && (
                <span className={`text-xs ${TEXT.tertiary} text-center`}>
                  Enter a template name first.
                </span>
              )}
            </div>
          ) : null}

          {itemError && (
            <div role="alert" className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
              {itemError}
            </div>
          )}

          {saveError && (
            <div role="alert" className={`p-3 ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} text-xs ${COLOR.danger.text}`}>
              {saveError}
            </div>
          )}

          <button
            type="button"
            onClick={() => { void handleSave(); }}
            disabled={!canSave || saving}
            className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}
          >
            {saving ? "Saving…" : "Save Template"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
