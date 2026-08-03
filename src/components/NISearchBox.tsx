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

const SEARCH_TRACKING_DEBOUNCE_MS = 600;

const SYNONYM_MAP: Record<string, string[]> = {
  "biriyani": ["biryani"],
  "biryani": ["biriyani"],
  "panner": ["paneer"],
  "paneer": ["panner"],
  "chappati": ["chapati"],
  "chapati": ["roti"],
  "roti": ["chapati"],
  "phulka": ["roti"],
  "chaas": ["buttermilk"],
  "buttermilk": ["chaas"],
  "curd": ["dahi"],
  "dahi": ["curd"],
  "noodles": ["chowmein"],
  "chowmein": ["noodles"],
  "hakka": ["chowmein"],
  "roll": ["frankie"],
  "frankie": ["roll"],
  "kathi roll": ["roll"],
  "anda": ["egg"],
  "chhole": ["chole"],
  "chana": ["chole"],
  "aloo": ["potato"],
  "alu": ["potato"],
  "chawal": ["rice"],
  "murgh": ["chicken"],
  "machli": ["fish"],
  "macher": ["fish"],
  "sambhar": ["sambar"],
  "raita": ["yogurt"],
  "protein shake": ["whey"],
  "salmon": ["fish"],
  "cod": ["fish"],
  "tilapia": ["fish"],
  "tuna": ["fish"],
  "shrimp": ["fish"],
  "prawns": ["fish"],
  "fish": ["salmon", "cod", "tilapia", "tuna", "shrimp", "prawns"]
};

// Helper for Levenshtein distance
const getLevenshteinDistance = (a: string, b: string): number => {
  const distanceMatrix = Array(b.length + 1).fill(null).map(() => Array(a.length + 1).fill(null));

  for (let i = 0; i <= a.length; i += 1) {
    distanceMatrix[0][i] = i;
  }

  for (let j = 0; j <= b.length; j += 1) {
    distanceMatrix[j][0] = j;
  }

  for (let j = 1; j <= b.length; j += 1) {
    for (let i = 1; i <= a.length; i += 1) {
      const indicator = a[i - 1] === b[j - 1] ? 0 : 1;
      distanceMatrix[j][i] = Math.min(
        distanceMatrix[j][i - 1] + 1, // deletion
        distanceMatrix[j - 1][i] + 1, // insertion
        distanceMatrix[j - 1][i - 1] + indicator // substitution
      );
    }
  }

  return distanceMatrix[b.length][a.length];
};

export const NISearchBox = React.memo(({
  onSelect,
  niSelected,
  onSearchActiveChange,
  niSearchRef,
  autoFocus = false
}: {
  onSelect: (food: NIFood | null) => void;
  niSelected: NIFood | null;
  onSearchActiveChange: (active: boolean) => void;
  niSearchRef: React.RefObject<HTMLDivElement | null>;
  /** When true, focus the search input on mount (opens the mobile keyboard
   *  without a second tap). Used by the Meal Template builder's Add-Food step;
   *  NI's main modal omits it to keep its existing tap-to-focus behavior. */
  autoFocus?: boolean;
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

  const results = React.useMemo(() => {
    if (!query.trim() || query.length < 2) return [];
    const q = query.toLowerCase().trim();
    const qSingular = q.endsWith("s") && q.length > 3 ? q.slice(0, -1) : q;

    // Standard regex escape helper
    const escapeRegExp = (str: string): string => {
      return str.replace(/[.*+?^${}()|[\\\]]/g, '\\$&');
    };

    // Safe regex test wrapper to prevent any unhandled SyntaxError crash
    const safeTestRegex = (pattern: string, text: string): boolean => {
      try {
        return new RegExp(pattern).test(text);
      } catch {
        // An invalid pattern here is expected control flow, not a failure:
        // the "pattern" is user-typed search text. Binding the error would
        // imply there is something to report; there isn't.
        return false;
      }
    };

    // Generate query aliases/synonyms
    const aliases = [q];
    if (SYNONYM_MAP[q]) {
      aliases.push(...SYNONYM_MAP[q]);
    }
    const words = q.split(/\s+/).filter(Boolean);
    if (words.length > 1) {
      words.forEach((word, idx) => {
        if (SYNONYM_MAP[word]) {
          SYNONYM_MAP[word].forEach(syn => {
            const newWords = [...words];
            newWords[idx] = syn;
            aliases.push(newWords.join(" "));
          });
        }
      });
    }

    const allQueryVariants = Array.from(new Set(aliases)).flatMap(eq => {
      const eqSingular = eq.endsWith("s") && eq.length > 3 ? eq.slice(0, -1) : eq;
      return eq === eqSingular ? [eq] : [eq, eqSingular];
    });

    const queryTokens = q.split(/\s+/).filter(Boolean);

    let matched = NI_DATABASE.filter(f => {
      const nameLower = f.name.toLowerCase();
      if ((q === "egg" || q === "eggs" || qSingular === "egg") && nameLower.includes("veggie")) {
        return false;
      }
      // 1. Check direct phrase match with synonym expansion
      if (allQueryVariants.some(variant => nameLower.includes(variant))) {
        return true;
      }
      // 2. Check tokenized match with synonym expansion (all search tokens must be present/synonym-matched)
      if (queryTokens.length > 1) {
        return queryTokens.every(token => {
          const syns = [token];
          if (SYNONYM_MAP[token]) {
            syns.push(...SYNONYM_MAP[token]);
          }
          return syns.some(s => {
            const sSing = s.endsWith("s") && s.length > 3 ? s.slice(0, -1) : s;
            return nameLower.includes(s) || nameLower.includes(sSing);
          });
        });
      }
      return false;
    });

    // Fuzzy fallback: only run if normal search returns zero results, query length >= 4,
    // and typing has paused for ~150ms (debouncedQuery === query) to prevent frame drops during typing
    if (matched.length === 0 && q.length >= 4 && debouncedQuery === query) {
      matched = NI_DATABASE.filter(f => {
        const nameLower = f.name.toLowerCase();
        if ((q === "egg" || q === "eggs" || qSingular === "egg") && nameLower.includes("veggie")) {
          return false;
        }

        const foodTokens = nameLower.split(/\s+/).filter(Boolean);
        return queryTokens.every(qToken => {
          if (qToken.length < 4) {
            return foodTokens.some(fToken => fToken.includes(qToken));
          }
          return foodTokens.some(fToken => getLevenshteinDistance(qToken, fToken) <= 1);
        });
      });
    }

    const scored = matched.map(f => {
      const nameLower = f.name.toLowerCase();
      const cleanName = nameLower.replace(/\s*\(.*?\)/g, "").trim();
      const cleanNameSingular = cleanName.endsWith("s") && cleanName.length > 3 ? cleanName.slice(0, -1) : cleanName;

      let score = 0;

      let matchesExact = false;
      let matchesSynonymExact = false;
      let matchesStartsWith = false;
      let matchesWordBoundary = false;
      let matchesWordPrefix = false;

      for (const variant of allQueryVariants) {
        const escaped = escapeRegExp(variant);
        const isDirect = (variant === q || variant === qSingular);

        if (cleanName === variant || cleanNameSingular === variant) {
          if (isDirect) {
            matchesExact = true;
          } else {
            matchesSynonymExact = true;
          }
        }
        if (cleanName.startsWith(variant) || cleanName.endsWith(variant) || cleanNameSingular.endsWith(variant)) {
          matchesStartsWith = true;
        }
        if (safeTestRegex(`\\b${escaped}\\b`, nameLower)) {
          matchesWordBoundary = true;
        }
        if (safeTestRegex(`\\b${escaped}`, nameLower)) {
          matchesWordPrefix = true;
        }
      }

      if (matchesExact) {
        score += 100;
      } else if (matchesSynonymExact) {
        score += 60;
      } else if (matchesStartsWith) {
        score += 60;
      } else if (matchesWordBoundary) {
        score += 35;
      } else if (matchesWordPrefix) {
        score += 22;
      } else if (
        queryTokens.length > 1 &&
        queryTokens.every(token => {
          const syns = [token];
          if (SYNONYM_MAP[token]) {
            syns.push(...SYNONYM_MAP[token]);
          }
          return syns.some(s => {
            const sSing = s.endsWith("s") && s.length > 3 ? s.slice(0, -1) : s;
            const tokenEsc = escapeRegExp(s);
            const tokenSingEsc = escapeRegExp(sSing);
            return safeTestRegex(`\\b${tokenEsc}`, nameLower) || safeTestRegex(`\\b${tokenSingEsc}`, nameLower);
          });
        })
      ) {
        score += 15;
      } else {
        score += 5;
      }

      if ((q === "egg" || q === "eggs" || qSingular === "egg") && (nameLower.includes("eggplant") || nameLower.includes("veggie"))) {
        score -= 40;
      }

      score -= cleanName.length * 0.01;

      // 1. Gym Meal penalty: demote entries starting with "Gym Meal:" during generic foundational searches
      const GENERIC_INGREDIENTS = ["rice", "paneer", "chicken", "oats", "milk", "bread", "egg", "eggs", "fish"];
      const isGenericFoundationalQuery = queryTokens.some(token => GENERIC_INGREDIENTS.includes(token));
      if (isGenericFoundationalQuery && nameLower.startsWith("gym meal:")) {
        score -= 15;
      }

      // 4. Tiny curated foundational-food list boost (+6 maximum)
      const FOUNDATIONAL_FOODS = ["egg", "chicken breast", "white rice", "brown rice", "whole wheat bread", "white bread", "paneer", "milk", "oats", "whey"];
      const isFoundationalFood = FOUNDATIONAL_FOODS.some(food => {
        return cleanName === food || cleanNameSingular === food || cleanName.includes(food);
      });
      if (isFoundationalFood) {
        score += 6;
      }

      // Simplicity bonus: small boost for generic simple preparations
      const COMPOSITE_KEYWORDS = ["maggi", "pulao", "biryani", "rice", "sandwich", "roll", "frankie", "burger", "pizza", "noodles", "chowmein", "pasta", "momo", "fries", "chikka", "chikki", "chocolate", "cookie", "bar"];
      const isSimple = cleanName.split(/\s+/).length <= 3 && !COMPOSITE_KEYWORDS.some(kw => cleanName.includes(kw));
      if (isSimple) {
        score += 4;
      }

      // Tiny processed exceptions list
      const PROCESSED_EXCEPTIONS = ["chicken breast ham"];
      if (PROCESSED_EXCEPTIONS.includes(cleanName)) {
        score -= 12;
      }

      // Canonical-food boost: for the bare "rice" query, prioritize staple
      // rice preparations over incidental matches like "Rice Cakes".
      if (q === "rice") {
        if (
          nameLower.includes("white rice") ||
          nameLower.includes("brown rice") ||
          nameLower.includes("basmati rice") ||
          nameLower.includes("jeera rice")
        ) {
          score += 25;
        }
      }

      return { food: f, score };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.food.name.localeCompare(b.food.name);
    });

    return scored.map(s => s.food).slice(0, 12);
  }, [query, debouncedQuery]);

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
        {dropdownOpen && results.length > 0 && !niSelected && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            style={{ willChange: "transform, opacity" }}
            className={`absolute left-0 right-0 top-full mt-1.5 z-[100] ${BACKGROUND.raised} border ${BORDER.default} ${RADIUS.md} overflow-y-auto max-h-[280px] ${ELEVATION.raised}`}
          >
            {results.map((food, i) => (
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
                <div className="flex flex-col">
                  <span className={`text-xs ${TEXT.primary} font-medium`}>{food.name}</span>
                  <span className={`text-xs ${TEXT.tertiary} mt-0.5`}>
                    {food.cal} kcal · {food.pro}g P · {food.carb}g C · {food.fat}g F per 100g
                  </span>
                </div>
                <span className={`${badge("neutral")} ml-2 shrink-0`}>
                  {food.category}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

NISearchBox.displayName = "NISearchBox";
