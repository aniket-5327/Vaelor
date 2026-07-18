/**
 * WorkoutSearchSheet — exercise search, mirrors NISearchBox's role for
 * Nutritional Intelligence but scoped to the smaller TRAINING_DATABASE (no
 * barcode/OpenFoodFacts equivalent needed — this is a static local list).
 */

import { useState, useMemo } from "react";
import { Search, X } from "lucide-react";
import { Exercise } from "../../types";
import { TRAINING_DATABASE } from "../../utils/trainingDatabase";
import { BACKGROUND, SURFACE, BORDER, TEXT, COLOR } from "../../styles/colors";
import { RADIUS } from "../../styles/radii";
import { FONT } from "../../styles/typography";

interface WorkoutSearchSheetProps {
  onSelect: (exercise: Exercise) => void;
  onCancel: () => void;
}

export function WorkoutSearchSheet({ onSelect, onCancel }: WorkoutSearchSheetProps) {
  const [query, setQuery] = useState("");

  // Mirrors NISearchBox: nothing shown until at least 2 characters are typed.
  // Unlike food (macro-curated, kept small deliberately), exercises carry no
  // macro data, so the database can grow into the thousands without a
  // curation cost — search-gating exists purely for UX, not data-quality reasons.
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return TRAINING_DATABASE.filter((e) => e.name.toLowerCase().includes(q)).slice(0, 20);
  }, [query]);

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[var(--backdrop-scrim)] backdrop-blur-sm"
        onClick={onCancel}
      />
      <div
        className={`relative w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} rounded-2xl flex flex-col overflow-hidden shadow-2xl`}
        style={{ maxHeight: "min(80vh, 560px)" }}
      >
        <div className={`flex items-center justify-between px-5 pt-5 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <span className={`${FONT.body} text-[11px] uppercase tracking-[0.2em] ${COLOR.info.text} font-bold`}>
            Search Workout
          </span>
          <button onClick={onCancel} className={`${TEXT.disabled} hover:${TEXT.primary} transition-colors`}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 shrink-0">
          <div className={`flex items-center gap-2.5 ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} px-3.5 py-2.5`}>
            <Search className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Barbell Bench Press"
              autoFocus
              className={`w-full bg-transparent outline-none text-sm ${TEXT.primary} placeholder:${TEXT.disabled} ${FONT.body}`}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {query.trim().length < 2 ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>Type at least 2 characters to search.</p>
          ) : results.length === 0 ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>No exercises match "{query}".</p>
          ) : (
            <div className="flex flex-col gap-1">
              {results.map((exercise) => (
                <button
                  key={exercise.name}
                  onClick={() => onSelect(exercise)}
                  className={`flex items-center justify-between gap-3 w-full text-left px-3.5 py-3 ${RADIUS.md} hover:bg-[var(--surface-hover)] transition-colors`}
                >
                  <span className={`text-sm ${TEXT.primary}`}>{exercise.name}</span>
                  <span className={`text-[11px] uppercase tracking-wide ${TEXT.disabled} shrink-0`}>
                    {exercise.muscleGroup}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
