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
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { ELEVATION } from "../../styles/elevation";
import { FONT } from "../../styles/typography";

interface WorkoutSearchSheetProps {
  onSelect: (exercise: Exercise) => void;
  onCancel: () => void;
}

const CATEGORIES: Exercise["muscleGroup"][] = ["Chest", "Back", "Shoulders", "Arms", "Legs", "Core", "Full Body"];

// Search-result ranking: exact-name-start beats word-start beats plain
// substring, so a common query like "squat" surfaces "Barbell Back Squat"
// ahead of "Anderson Pin Squat" instead of raw database-insertion order.
function matchRank(name: string, q: string): number {
  const lower = name.toLowerCase();
  if (lower.startsWith(q)) return 0;
  if (lower.split(/[\s()-]+/).some((w) => w.startsWith(q))) return 1;
  return 2;
}

export function WorkoutSearchSheet({ onSelect, onCancel }: WorkoutSearchSheetProps) {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<Exercise["muscleGroup"] | null>(null);

  // Mirrors NISearchBox's 2-character gate when there's no category filter —
  // unlike food (macro-curated, kept small deliberately), exercises carry no
  // macro data, so the database can grow into the thousands without a
  // curation cost. A category chip lets you browse without typing at all.
  const hasQuery = query.trim().length >= 2;
  const results = useMemo(() => {
    if (!hasQuery && !activeCategory) return [];
    const q = query.trim().toLowerCase();

    let pool = activeCategory ? TRAINING_DATABASE.filter((e) => e.muscleGroup === activeCategory) : TRAINING_DATABASE;
    if (hasQuery) pool = pool.filter((e) => e.name.toLowerCase().includes(q));

    if (!hasQuery) {
      // Category-only browse: alphabetical is easier to scan than
      // database-insertion order (which groups by source list, not name).
      return [...pool].sort((a, b) => a.name.localeCompare(b.name));
    }
    // Tie-break same-rank results by name length: most queries match as a
    // word-boundary hit (e.g. "squat" matches every "X Squat" variant
    // equally), so without this, ties fall back to arbitrary database order.
    // Shorter names are a reasonable proxy for "the canonical/common
    // version" over a specific variant ("Back Squat" before "Dual
    // Kettlebell Front Squat").
    return [...pool]
      .sort((a, b) => matchRank(a.name, q) - matchRank(b.name, q) || a.name.length - b.name.length)
      .slice(0, 40);
  }, [query, hasQuery, activeCategory]);

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 z-[100] bg-[var(--backdrop-scrim)] backdrop-blur-sm"
        onClick={onCancel}
      />
      <div
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised}`}
        style={{ maxHeight: "min(80vh, 560px)" }}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.info.text} font-bold`}>
            Search Workout
          </span>
          <button
            onClick={onCancel}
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
              autoFocus
              className={`w-full bg-transparent outline-none text-sm ${TEXT.primary} placeholder:${TEXT.disabled} ${FONT.body}`}
            />
          </div>
        </div>

        {/* Category chips — browse without typing, or narrow an active search */}
        <div className="flex gap-1.5 px-5 py-3 overflow-x-auto no-scrollbar shrink-0">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(active ? null : cat)}
                className={`shrink-0 px-3 py-1.5 ${RADIUS.full} text-xs font-medium whitespace-nowrap border transition-colors ${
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

        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {!hasQuery && !activeCategory ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>Type at least 2 characters or pick a category to browse.</p>
          ) : results.length === 0 ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>
              No exercises match{hasQuery ? ` "${query}"` : ""}{activeCategory ? ` in ${activeCategory}` : ""}.
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              {results.map((exercise) => (
                <button
                  key={exercise.name}
                  onClick={() => onSelect(exercise)}
                  className={`flex items-center justify-between gap-3 w-full text-left px-3.5 py-3 ${RADIUS.md} hover:bg-[var(--surface-hover)] transition-colors`}
                >
                  <span className={`text-sm ${TEXT.primary}`}>{exercise.name}</span>
                  <span className={`text-xs uppercase tracking-wide ${TEXT.disabled} shrink-0`}>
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
