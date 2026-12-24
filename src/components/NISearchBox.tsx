/**
 * NISearchBox — Nutritional Intelligence food search component.
 * Extracted from ProgressScreen for shared use.
 */

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Search, X } from "lucide-react";
import { NIFood } from "../types";
import { NI_DATABASE } from "../utils/niDatabase";
import { logSearchEvent } from "../utils/firebase";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS } from "../styles/radii";
import { ELEVATION } from "../styles/elevation";
import { FONT } from "../styles/typography";
import { badge } from "../styles/badges";
import {
  searchFoods,
  searchFoodsAsync,
  shouldQueryTier2,
} from "../utils/foodSearch";

export {
  searchFoods,
  searchFoodsAsync,
  shouldQueryTier2,
};

const SEARCH_TRACKING_DEBOUNCE_MS = 600;

export function NISearchEmptyState({
  query,
  onManualEntry,
}: {
  query: string;
  onManualEntry: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 text-left">
      <span className={`text-xs ${TEXT.tertiary}`}>
        No verified USDA foods matched "{query.trim()}"
      </span>
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onManualEntry}
        className={`text-xs font-semibold ${COLOR.warning.text} hover:underline shrink-0`}
      >
        Enter manually
      </button>
    </div>
  );
}

export const NISearchBox = React.memo(({
  onSelect,
  niSelected,
  onSearchActiveChange,
  niSearchRef,
  autoFocus = false,
  onManualEntry,
}: {
  onSelect: (food: NIFood | null) => void;
  niSelected: NIFood | null;
  onSearchActiveChange: (active: boolean) => void;
  niSearchRef: React.RefObject<HTMLDivElement | null>;
  /** When true, focus the search input on mount (opens the mobile keyboard
   *  without a second tap). Used by the Meal Template builder's Add-Food step;
   *  NI's main modal omits it to keep its existing tap-to-focus behavior. */
  autoFocus?: boolean;
  /** Optional callback invoked when user chooses manual entry from the empty state. */
  onManualEntry?: () => void;
}) => {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Debounce query for computationally heavy fuzzy-matching path (~150ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(query);
    }, 150);
    return () => clearTimeout(handler);
  }, [query]);

  // Internal ref to the search <input> so the component can focus itself on
  // mount when autoFocus is requested.
  const inputRef = useRef<HTMLInputElement>(null);

  // Tracks whether search_abandon has already been logged for the current query,
  // so blur/clear/click-outside don't double-fire it.
  const abandonFiredRef = useRef(false);

  // Auto-focus on mount when requested. The component only mounts when its
  // parent flow opens, so this fires exactly when the search becomes visible —
  // within the tap-initiated render, which is what lets mobile open the keyboard.
  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  // Sync query with external selection
  useEffect(() => {
    if (!niSelected) {
      setQuery("");
    } else {
      setQuery(niSelected.name);
    }
  }, [niSelected]);

  // Click outside handling for dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent | TouchEvent) {
      if (niSearchRef.current && !niSearchRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [niSearchRef]);

  // Notify parent of active search state to hide/show manual entry
  const active = focused || dropdownOpen || !!(query && !niSelected);
  useEffect(() => {
    onSearchActiveChange(active);
  }, [active, onSearchActiveChange]);

  const [extendedState, setExtendedState] = useState<{ query: string; items: NIFood[] }>({
    query: "",
    items: []
  });

  // 1. Instant Tier 1 Core Search (<3ms synchronous response)
  const tier1Results = React.useMemo(() => {
    return searchFoods(query, NI_DATABASE, debouncedQuery);
  }, [query, debouncedQuery]);

  // 2. Asynchronous Tier 2 Extended Search (uses shared relevance-aware gate)
  useEffect(() => {
    let isMounted = true;
    if (!query.trim() || query.length < 2) {
      setExtendedState({ query: "", items: [] });
      return;
    }

    if (!shouldQueryTier2(query, tier1Results, debouncedQuery)) {
      setExtendedState({ query: "", items: [] });
      return;
    }

    const activeQuery = query;
    searchFoodsAsync(activeQuery, debouncedQuery).then(combined => {
      if (isMounted) {
        setExtendedState({ query: activeQuery, items: combined });
      }
    });

    return () => {
      isMounted = false;
    };
  }, [query, debouncedQuery, tier1Results]);

  const extendedResults = extendedState.query === query ? extendedState.items : [];
  const results = extendedResults.length > 0 ? extendedResults : tier1Results;

  // Debounced search_query / search_no_result tracking. Resets the
  // abandon flag for each new query so a later blur/clear can log it.
  useEffect(() => {
    if (niSelected) return;
    if (!query.trim() || query.length < 2) return;

    abandonFiredRef.current = false;

    const timer = setTimeout(() => {
      if (results.length === 0) {
        logSearchEvent({ event: "search_no_result", query });
      } else {
        logSearchEvent({ event: "search_query", query, resultCount: results.length });
      }
    }, SEARCH_TRACKING_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query, results, niSelected]);

  return (
    <div className="relative" ref={niSearchRef}>
      <div className="relative flex items-center">
        <Search className={`absolute left-3 w-3.5 h-3.5 ${TEXT.tertiary} pointer-events-none`} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          placeholder="Search food (e.g. Chicken Breast)"
          onChange={(e) => {
            setQuery(e.target.value);
            if (niSelected) onSelect(null);
            setDropdownOpen(true);
          }}
          onFocus={() => {
            setDropdownOpen(true);
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
            setTimeout(() => {
              if (niSearchRef.current && !niSearchRef.current.contains(document.activeElement)) {
                setDropdownOpen(false);
                if (!niSelected && query.trim().length >= 2 && !abandonFiredRef.current) {
                  abandonFiredRef.current = true;
                  logSearchEvent({ event: "search_abandon", query, resultCount: results.length });
                }
              }
            }, 150);
          }}
          className={`w-full ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} pl-9 pr-4 py-3 ${TEXT.primary} text-sm outline-none focus:${COLOR.warning.border} focus:ring-1 focus:${COLOR.warning.ring} transition-all ${FONT.body} placeholder:${TEXT.disabled}`}
        />
        {query && (
          <button
            onClick={() => {
              if (!niSelected && query.trim().length >= 2 && !abandonFiredRef.current) {
                abandonFiredRef.current = true;
                logSearchEvent({ event: "search_abandon", query, resultCount: results.length });
              }
              setQuery("");
              onSelect(null);
              setDropdownOpen(false);
            }}
            className={`absolute right-3 ${TEXT.disabled} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <AnimatePresence>
        {dropdownOpen && !niSelected && (results.length > 0 || (debouncedQuery === query && query.trim().length >= 2)) && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            style={{ willChange: "transform, opacity" }}
            className={`absolute left-0 right-0 top-full mt-1.5 z-[100] ${BACKGROUND.raised} border ${BORDER.default} ${RADIUS.md} overflow-y-auto max-h-[min(55vh,440px)] ${ELEVATION.raised}`}
          >
            {results.length > 0 ? (
              results.map((food, i) => (
                <button
                  key={i}
                  onClick={() => {
                    abandonFiredRef.current = true;
                    logSearchEvent({
                      event: "search_select",
                      query,
                      selectedFood: food.name,
                      selectedCategory: food.category,
                      selectedRank: i + 1,
                      resultCount: results.length
                    });
                    onSelect(food);
                    setQuery(food.name);
                    setDropdownOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-2.5 hover:${SURFACE.hover} active:${SURFACE.hover} transition-colors text-left border-b ${BORDER.hairline} last:border-b-0`}
                >
                  <div className="flex flex-col flex-1 min-w-0">
                    <span className={`text-xs ${TEXT.primary} font-medium truncate`}>{food.name}</span>
                    <span className={`text-xs ${TEXT.tertiary} mt-0.5 truncate`}>
                      {food.cal} kcal · {food.pro}g P · {food.carb}g C · {food.fat}g F per 100g
                    </span>
                  </div>
                  <span className={`${badge("neutral")} ml-2 shrink-0`}>
                    {food.category}
                  </span>
                </button>
              ))
            ) : (
              <NISearchEmptyState
                query={query}
                onManualEntry={() => {
                  abandonFiredRef.current = true;
                  setDropdownOpen(false);
                  setQuery("");
                  onSelect(null);
                  inputRef.current?.blur();
                  onManualEntry?.();
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

NISearchBox.displayName = "NISearchBox";
