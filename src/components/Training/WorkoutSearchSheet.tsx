/**
 * WorkoutSearchSheet — exercise search, mirrors NISearchBox's role for
 * Nutritional Intelligence but scoped to the smaller TRAINING_DATABASE (no
 * barcode/OpenFoodFacts equivalent needed — this is a static local list).
 */

import { useState, useMemo, useEffect } from "react";
import { Search, X } from "lucide-react";
import { Exercise } from "../../types";
import { searchExercises } from "../../utils/exerciseSearch";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { ELEVATION } from "../../styles/elevation";
import { FONT } from "../../styles/typography";
import { SectionHeading } from "../SectionHeading";
import { useBackHandler } from "../../utils/backButtonRegistry";

interface WorkoutSearchSheetProps {
  onSelect: (exercise: Exercise) => void;
  onCancel: () => void;
}

const CATEGORIES: Exercise["muscleGroup"][] = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core", "Full Body"];
const EQUIPMENT_TYPES: Exercise["equipment"][] = ["Barbell", "Dumbbell", "Cable", "Machine", "Bodyweight", "Kettlebell"];

export function WorkoutSearchSheet({ onSelect, onCancel }: WorkoutSearchSheetProps) {
  useBackHandler(true, onCancel);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<Exercise["muscleGroup"] | null>(null);
  const [activeEquipment, setActiveEquipment] = useState<Exercise["equipment"] | null>(null);

  const hasQuery = query.trim().length >= 2;
  const results = useMemo(() => {
    if (!hasQuery && !activeCategory && !activeEquipment) return [];
    return searchExercises(query, {
      muscleGroup: activeCategory,
      equipment: activeEquipment,
      limit: 50,
    });
  }, [query, hasQuery, activeCategory, activeEquipment]);

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
      style={{
        paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))",
        paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      <div
        className="fixed inset-0 z-[100] bg-[var(--backdrop-scrim)]"
        onClick={onCancel}
      />
      <div
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised} my-auto sm:my-0`}
        style={{ maxHeight: "min(85vh, 560px)" }}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <SectionHeading variant="training">
            Search Workout
          </SectionHeading>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close exercise search"
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 shrink-0">
          <div className={`flex items-center gap-2.5 ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-3.5 py-2.5`}>
            <Search className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Barbell Bench Press"
              aria-label="Search exercises"
              autoFocus
              className={`w-full bg-transparent outline-none text-sm ${TEXT.primary} placeholder:${TEXT.disabled} ${FONT.body}`}
            />
          </div>
        </div>

        {/* Category & Equipment chips — browse without typing, or narrow an active search */}
        <div className={`flex flex-col gap-1.5 px-5 py-2.5 shrink-0 border-b ${BORDER.hairline}`}>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(active ? null : cat)}
                  className={`shrink-0 px-2.5 py-1 ${RADIUS.full} text-xs font-medium whitespace-nowrap border transition-colors ${
                    active
                      ? `${COLOR.info.tint} ${COLOR.info.border} ${COLOR.info.text}`
                      : `${SURFACE.subtle} ${BORDER.hairline} ${TEXT.tertiary} hover:${TEXT.secondary}`
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {EQUIPMENT_TYPES.map((eq) => {
              const active = activeEquipment === eq;
              return (
                <button
                  key={eq}
                  onClick={() => setActiveEquipment(active ? null : eq)}
                  className={`shrink-0 px-2.5 py-0.5 ${RADIUS.full} text-[11px] font-medium whitespace-nowrap border transition-colors ${
                    active
                      ? `${COLOR.info.tint} ${COLOR.info.border} ${COLOR.info.text}`
                      : `${SURFACE.subtle} ${BORDER.hairline} ${TEXT.disabled} hover:${TEXT.tertiary}`
                  }`}
                >
                  {eq}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
          {!hasQuery && !activeCategory && !activeEquipment ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>Type at least 2 characters or pick a filter to browse.</p>
          ) : results.length === 0 ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>
              No exercises match{hasQuery ? ` "${query}"` : ""}{activeCategory ? ` in ${activeCategory}` : ""}{activeEquipment ? ` (${activeEquipment})` : ""}.
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              {results.map((exercise) => (
                <button
                  key={exercise.name}
                  onClick={() => onSelect(exercise)}
                  className={`flex items-center justify-between gap-2 w-full text-left px-3.5 py-3 ${RADIUS.md} hover:bg-[var(--surface-hover)] transition-colors`}
                >
                  <div className="flex flex-col flex-1 min-w-0 gap-0.5">
                    <span className={`text-sm ${TEXT.primary} truncate`}>{exercise.name}</span>
                    <span className={`text-[11px] uppercase tracking-wide ${TEXT.tertiary} truncate`}>
                      {exercise.equipment} · {exercise.muscleGroup}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
