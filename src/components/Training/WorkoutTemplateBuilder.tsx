/**
 * WorkoutTemplateBuilder — mirrors TemplateBuilderOverlay (Meal Templates) but
 * for training-day splits (e.g. "Chest Day"): a name, and a list of exercises
 * each with a target set count.
 */

import { useState } from "react";
import { motion } from "motion/react";
import { X, Plus, Trash2 } from "lucide-react";
import { Exercise } from "../../types";
import { WorkoutTemplate, WorkoutTemplateItem, createWorkoutTemplateId, WORKOUT_TEMPLATE_SCHEMA_VERSION } from "../../utils/workoutTemplates";
import { formatSetCount } from "../../utils/formatters";
import { WorkoutSearchSheet } from "./WorkoutSearchSheet";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { ELEVATION } from "../../styles/elevation";
import { FONT } from "../../styles/typography";
import { button } from "../../styles/buttons";

interface WorkoutTemplateBuilderProps {
  onSave: (template: WorkoutTemplate) => void;
  onCancel: () => void;
}

const ITEMS_MAX = 15;

export function WorkoutTemplateBuilder({ onSave, onCancel }: WorkoutTemplateBuilderProps) {
  const [builderName, setBuilderName] = useState("");
  const [builderItems, setBuilderItems] = useState<WorkoutTemplateItem[]>([]);
  const [pickingExercise, setPickingExercise] = useState(false);
  const [pendingExercise, setPendingExercise] = useState<Exercise | null>(null);
  const [pendingSets, setPendingSets] = useState<string | number>(3);

  const canSave = builderName.trim().length > 0 && builderItems.length > 0;

  const handleExerciseSelected = (exercise: Exercise) => {
    setPendingExercise(exercise);
    setPendingSets(3);
    setPickingExercise(false);
  };

  const handleAddItem = () => {
    const sets = typeof pendingSets === 'string' ? parseInt(pendingSets, 10) : pendingSets;
    if (!pendingExercise || !sets || sets <= 0) return;
    setBuilderItems((prev) => [...prev, { exerciseName: pendingExercise.name, targetSets: sets }]);
    setPendingExercise(null);
    setPendingSets(3);
  };

  const handleRemoveItem = (idx: number) => {
    setBuilderItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    if (!canSave) return;
    const now = Date.now();
    const template: WorkoutTemplate = {
      id: createWorkoutTemplateId(),
      name: builderName.trim().slice(0, 40),
      createdAt: now,
      updatedAt: now,
      items: builderItems,
      schemaVersion: WORKOUT_TEMPLATE_SCHEMA_VERSION,
    };
    onSave(template);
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
            onClick={onCancel}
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
              <label className={`text-xs uppercase font-sans tracking-[0.15em] ${TEXT.disabled}`}>
                Exercises · {builderItems.length}/{ITEMS_MAX}
              </label>
              <div className="flex flex-col gap-1.5">
                {builderItems.map((item, i) => (
                  <div key={i} className={`flex items-center gap-3 px-3.5 py-2.5 ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                    <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                      <span className={`text-xs ${TEXT.primary} truncate`}>{item.exerciseName}</span>
                      <span className={`text-xs ${TEXT.tertiary} font-sans`}>{formatSetCount(item.targetSets)}</span>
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
              <div className="flex items-center justify-between">
                <span className={`text-sm ${TEXT.primary}`}>{pendingExercise.name}</span>
                <button onClick={() => setPendingExercise(null)} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors`}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-col gap-1">
                <label className={`text-xs uppercase font-sans tracking-widest ${TEXT.disabled}`}>Target Sets</label>
                <input
                  type="number"
                  min={1}
                  value={pendingSets}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') { setPendingSets(''); return; }
                    const n = parseInt(raw, 10);
                    if (!isNaN(n)) setPendingSets(n);
                  }}
                  onFocus={(e) => e.target.select()}
                  onBlur={() => {
                    const n = typeof pendingSets === 'string' ? parseInt(pendingSets, 10) : pendingSets;
                    if (isNaN(n) || n < 1) setPendingSets(3);
                    else setPendingSets(n);
                  }}
                  className={`w-full ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-4 py-2.5 ${TEXT.primary} text-sm outline-none ${FONT.body}`}
                />
              </div>
              <button onClick={handleAddItem} className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}>
                Add to Template
              </button>
            </div>
          ) : builderItems.length < ITEMS_MAX ? (
            <button
              onClick={() => setPickingExercise(true)}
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
          ) : null}

          <button
            onClick={handleSave}
            disabled={!canSave}
            className={`w-full ${button("primary", "lg")} text-xs uppercase tracking-widest`}
          >
            Save Template
          </button>
        </div>
      </motion.div>
    </div>
  );
}
