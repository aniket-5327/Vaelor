/**
 * exerciseSearch.ts — High-Performance Normalized & Fuzzy Exercise Search Engine for Vaelor.
 *
 * Performance & Architecture:
 * 1. Fast normalized string & synonym pre-filter (<1ms across TRAINING_DATABASE).
 * 2. Deterministic normalization (Unicode NFKD, hyphens, dashes, punctuation, case).
 * 3. Comprehensive gym terminology, abbreviations (OHP, RDL, DB, BB, SLDL), and body-part mappings.
 * 4. Controlled typo tolerance with length-graded Levenshtein distance.
 * 5. Tiered deterministic ranking (Exact canonical > Exact normalized > Synonym/Alias > Prefix > Word Boundary > Fuzzy).
 * 6. Backward-compatible exercise resolution mapping for historical WorkoutLog records.
 */

import { Exercise } from "../types";
import { TRAINING_DATABASE } from "./trainingDatabase";

/**
 * Centralized search normalization function for exercises:
 * - Normalizes Unicode (NFKD diacritic stripping)
 * - Converts to lowercase
 * - Strips all apostrophes (straight ', curly ’, ‘, `)
 * - Converts hyphens, dashes, underscores, and punctuation to spaces
 * - Collapses repeated whitespace
 */
export function normalizeExerciseSearchText(text: string): string {
  if (!text) return "";
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip combining diacritical marks
    .toLowerCase()
    .replace(/['’‘`]/g, "")
    .replace(/[-–—_.,/#!$%^&*;:{}=~()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Compact normalized search text without any whitespace.
 * e.g. "push-up" -> "pushup", "t-bar row" -> "tbarrow"
 */
export function compactExerciseSearchText(text: string): string {
  return normalizeExerciseSearchText(text).replace(/\s+/g, "");
}

/**
 * Global gym synonym, abbreviation, typo, and body-part mapping dictionary.
 */
export const EXERCISE_SYNONYM_MAP: Record<string, string[]> = {
  // Common gym abbreviations
  "ohp": ["overhead press", "shoulder press"],
  "rdl": ["romanian deadlift", "romanian dead lift"],
  "sldl": ["stiff leg deadlift", "stiff legged deadlift", "romanian deadlift", "deadlift", "rdl"],
  "db": ["dumbbell"],
  "bb": ["barbell"],
  "ghr": ["glute ham developer", "ghd", "nordic"],
  "ghd": ["glute ham developer", "ghr"],
  "bfr": ["blood flow restriction"],
  "amrap": ["as many reps as possible"],
  "ez": ["ez bar", "ez-bar"],
  "kb": ["kettlebell"],
  "bw": ["bodyweight"],

  // Target muscles & slang to movement patterns
  "bicep": ["biceps", "curl"],
  "biceps": ["bicep", "curl"],
  "tricep": ["triceps", "extension", "pushdown", "skull crusher", "dip"],
  "triceps": ["tricep", "extension", "pushdown", "skull crusher", "dip"],
  "abs": ["core", "crunch", "plank", "sit up", "leg raise", "rollout"],
  "ab": ["abs", "core", "crunch", "plank", "sit up"],
  "abdominals": ["abs", "core", "crunch", "plank"],
  "calves": ["calf", "calf raise"],
  "calf": ["calves", "calf raise"],
  "lats": ["lat", "lat pulldown", "pull up", "chin up", "row"],
  "lat": ["lats", "lat pulldown", "pull up", "chin up", "row"],
  "quads": ["quad", "squat", "leg press", "leg extension", "lunge", "sissy squat"],
  "quad": ["quads", "squat", "leg press", "leg extension", "lunge"],
  "glutes": ["glute", "hip thrust", "glute bridge", "deadlift", "squat", "kickback", "lunge"],
  "glute": ["glutes", "hip thrust", "glute bridge", "deadlift", "squat", "kickback", "lunge"],
  "hamstrings": ["hamstring", "leg curl", "deadlift", "rdl", "good morning", "nordic"],
  "hamstring": ["hamstrings", "leg curl", "deadlift", "rdl", "good morning", "nordic"],
  "traps": ["shrug", "trap"],
  "trap": ["traps", "shrug"],
  "pecs": ["chest", "bench press", "fly", "push up", "pec deck"],
  "pec": ["chest", "bench press", "fly", "push up", "pec deck"],
  "delts": ["shoulder", "lateral raise", "overhead press", "front raise", "rear delt"],
  "delt": ["shoulder", "lateral raise", "overhead press", "front raise", "rear delt"],
  "forearms": ["wrist curl", "reverse curl", "farmers carry"],

  // Plurals and common suffixes
  "shrugs": ["shrug"],
  "lunges": ["lunge"],
  "curls": ["curl"],
  "presses": ["press"],
  "raises": ["raise"],
  "rows": ["row"],
  "pulldowns": ["pulldown"],
  "pushups": ["push up", "push-up"],
  "pullups": ["pull up", "pull-up"],
  "chinups": ["chin up", "chin-up"],
  "squats": ["squat"],
  "deadlifts": ["deadlift"],
  "dips": ["dip"],
  "planks": ["plank"],

  // Common spelling typos
  "sqaut": ["squat"],
  "sqauts": ["squat"],
  "deadlfit": ["deadlift"],
  "deadlfiet": ["deadlift"],
  "benc": ["bench"],
  "dumbell": ["dumbbell"],
  "dumbells": ["dumbbell"],
  "barbel": ["barbell"],
  "barbells": ["barbell"],
  "sholder": ["shoulder"],
  "sholders": ["shoulder"],
  "extention": ["extension"],
  "extenstion": ["extension"],
};

/**
 * Fast Levenshtein distance implementation for short token fuzzy matching.
 */
export function getLevenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const m = a.length;
  const n = b.length;
  const d: number[][] = [];

  for (let i = 0; i <= m; i++) d[i] = [i];
  for (let j = 0; j <= n; j++) d[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost
      );
    }
  }

  return d[m][n];
}

/**
 * Threshold policy for Levenshtein distance based on query length.
 */
export function getMaxAllowedDistance(len: number): number {
  if (len <= 3) return 0; // Short queries strictly require exact match
  if (len <= 6) return 1;
  return 2;
}

export interface SearchExerciseOptions {
  muscleGroup?: Exercise["muscleGroup"] | null;
  equipment?: Exercise["equipment"] | null;
  limit?: number;
  database?: Exercise[];
}

/**
 * Synchronously searches the exercise catalog with normalization, aliases, multi-token matching,
 * typo tolerance, and deterministic 7-tier ranking.
 */
export function searchExercises(
  query: string,
  options: SearchExerciseOptions = {}
): Exercise[] {
  const database = options.database ?? TRAINING_DATABASE;
  const rawQ = query.trim();
  const normQ = normalizeExerciseSearchText(rawQ);
  const compactQ = compactExerciseSearchText(rawQ);
  const hasQuery = normQ.length >= 2;

  // Filter by category or equipment if provided
  let pool = database;
  if (options.muscleGroup) {
    pool = pool.filter((e) => e.muscleGroup === options.muscleGroup);
  }
  if (options.equipment) {
    pool = pool.filter((e) => e.equipment === options.equipment);
  }

  if (!hasQuery) {
    if (!options.muscleGroup && !options.equipment) return [];
    // Category browse: return alphabetically sorted
    return [...pool].sort((a, b) => a.name.localeCompare(b.name));
  }

  const queryTokens = normQ.split(/\s+/).filter(Boolean);
  const qSingular = normQ.endsWith("s") && normQ.length > 3 ? normQ.slice(0, -1) : normQ;

  // Generate expanded query terms using whole-token synonym matching
  // (avoids substring collisions like "ab" inside "cable" or "lat" inside "lateral"/"flat"/"plate").
  const searchTerms: string[] = [rawQ.toLowerCase(), normQ, qSingular, compactQ];
  const tokenSet = new Set<string>();
  for (const token of queryTokens) {
    tokenSet.add(token);
    if (token.endsWith("s") && token.length > 3) tokenSet.add(token.slice(0, -1));
  }
  for (const [key, syns] of Object.entries(EXERCISE_SYNONYM_MAP)) {
    if (normQ === key || qSingular === key || tokenSet.has(key)) {
      syns.forEach((s) => {
        searchTerms.push(s.toLowerCase());
        searchTerms.push(normalizeExerciseSearchText(s));
      });
    }
  }

  const allQueryVariants = Array.from(new Set(searchTerms.filter(Boolean)));

  // 1. EXACT / SUBSTRING / ALIAS PRE-FILTER
  let matches = pool.filter((exercise) => {
    const rawLower = exercise.name.toLowerCase();
    const normName = normalizeExerciseSearchText(exercise.name);
    const compactName = compactExerciseSearchText(exercise.name);
    const aliases = (exercise.aliases ?? []).map((a) => a.toLowerCase());
    const normAliases = (exercise.aliases ?? []).map(normalizeExerciseSearchText);
    const muscleLower = exercise.muscleGroup.toLowerCase();
    const equipLower = exercise.equipment.toLowerCase();

    // Direct match against query variants for single-token queries
    if (queryTokens.length === 1) {
      for (const term of allQueryVariants) {
        if (
          rawLower.includes(term) ||
          normName.includes(term) ||
          compactName.includes(term) ||
          muscleLower.includes(term) ||
          equipLower.includes(term) ||
          aliases.some((a) => a.includes(term)) ||
          normAliases.some((a) => a.includes(term))
        ) {
          return true;
        }
      }
      return false;
    }

    // Multi-token match: every query token must match something in the exercise
    const allText = `${normName} ${compactName} ${muscleLower} ${equipLower} ${normAliases.join(" ")}`;
    return queryTokens.every((token) => {
      const syns = [token];
      if (EXERCISE_SYNONYM_MAP[token]) {
        syns.push(...EXERCISE_SYNONYM_MAP[token].map((s) => s.toLowerCase()));
      }
      return syns.some((s) => {
        const sSing = s.endsWith("s") && s.length > 3 ? s.slice(0, -1) : s;
        return allText.includes(s) || allText.includes(sSing);
      });
    });
  });

  // 2. CONTROLLED FUZZY FALLBACK (when exact/substring matches yield 0 results)
  if (matches.length === 0 && normQ.length >= 4) {
    matches = pool.filter((exercise) => {
      const normName = normalizeExerciseSearchText(exercise.name);
      const exerciseTokens = normName.split(/\s+/).filter(Boolean);

      return queryTokens.every((qToken) => {
        const maxDist = getMaxAllowedDistance(qToken.length);
        if (maxDist === 0) {
          return exerciseTokens.some((eToken) => eToken.includes(qToken));
        }
        return exerciseTokens.some((eToken) => {
          if (Math.abs(eToken.length - qToken.length) > maxDist) return false;
          return getLevenshteinDistance(qToken, eToken) <= maxDist;
        });
      });
    });
  }

  // 3. TIERED DETERMINISTIC RANKING ENGINE
  const scored = matches.map((exercise) => {
    const rawLower = exercise.name.toLowerCase();
    const normName = normalizeExerciseSearchText(exercise.name);
    const aliases = (exercise.aliases ?? []).map((a) => a.toLowerCase());
    const normAliases = (exercise.aliases ?? []).map(normalizeExerciseSearchText);
    const muscleLower = exercise.muscleGroup.toLowerCase();
    const equipLower = exercise.equipment.toLowerCase();
    const exerciseWords = normName.split(/\s+/).filter(Boolean);

    let score = 0;
    let exactCanonicalMatch = false;
    let exactNormalizedMatch = false;
    let exactAliasMatch = false;
    let exactPrefixMatch = false;
    let wordBoundaryPos = -1;
    let isFuzzyMatch = false;

    // Check exact canonical
    if (rawLower === rawQ.toLowerCase()) {
      exactCanonicalMatch = true;
    }

    for (const variant of allQueryVariants) {
      const isDirect = variant === rawQ.toLowerCase() || variant === normQ || variant === qSingular || variant === compactQ;

      if (normName === variant || rawLower === variant) {
        if (isDirect) exactNormalizedMatch = true;
        else exactAliasMatch = true;
      }

      if (aliases.includes(variant) || normAliases.includes(variant)) {
        exactAliasMatch = true;
      }

      if (normName.startsWith(variant) || rawLower.startsWith(variant)) {
        exactPrefixMatch = true;
      }

      const wIdx = exerciseWords.findIndex((w) => {
        const wSing = w.endsWith("s") && w.length > 3 ? w.slice(0, -1) : w;
        return w === variant || wSing === variant;
      });
      if (wIdx !== -1) {
        if (wordBoundaryPos === -1 || wIdx < wordBoundaryPos) {
          wordBoundaryPos = wIdx;
        }
      }
    }

    // Check if fuzzy-only
    if (!exactCanonicalMatch && !exactNormalizedMatch && !exactAliasMatch && !exactPrefixMatch && wordBoundaryPos === -1) {
      const maxDist = getMaxAllowedDistance(normQ.length);
      if (maxDist > 0 && exerciseWords.some((w) => getLevenshteinDistance(normQ, w) <= maxDist)) {
        isFuzzyMatch = true;
      }
    }

    // Multi-token exact token match
    let multiTokenAllMatched = false;
    if (queryTokens.length > 1) {
      multiTokenAllMatched = queryTokens.every((token) => {
        const syns = [token];
        if (EXERCISE_SYNONYM_MAP[token]) {
          syns.push(...EXERCISE_SYNONYM_MAP[token].map((s) => s.toLowerCase()));
        }
        return syns.some((s) => exerciseWords.includes(s) || equipLower.includes(s) || muscleLower.includes(s));
      });
    }

    // Score allocation
    if (exactCanonicalMatch) {
      score += 1000;
    } else if (exactNormalizedMatch) {
      score += 900;
    } else if (exactAliasMatch) {
      score += 850;
    } else if (multiTokenAllMatched) {
      score += 800;
    } else if (exactPrefixMatch) {
      score += 700;
    } else if (wordBoundaryPos !== -1) {
      score += Math.max(450, 600 - wordBoundaryPos * 50);
    } else if (isFuzzyMatch) {
      score += 250;
    } else {
      score += 150;
    }

    return { exercise, score };
  });

  // Sort by score descending, tie-break by shorter name length
  scored.sort((a, b) => b.score - a.score || a.exercise.name.length - b.exercise.name.length);

  const limit = options.limit ?? 40;
  return scored.slice(0, limit).map((s) => s.exercise);
}

// ─── Exercise Resolver (Historical Safety & Name Mapping) ────────────────────

const RESOLVER_MAP: Map<string, Exercise> = new Map();

/**
 * Re-indexes all canonical exercises and their aliases into a fast lookup map.
 */
function buildResolverIndex(database: Exercise[] = TRAINING_DATABASE): void {
  RESOLVER_MAP.clear();
  
  // 1. Index by aliases first (so canonical names override any duplicate alias collisions)
  database.forEach((ex) => {
    if (Array.isArray(ex.aliases)) {
      ex.aliases.forEach((alias) => {
        RESOLVER_MAP.set(alias.trim().toLowerCase(), ex);
        RESOLVER_MAP.set(normalizeExerciseSearchText(alias), ex);
        RESOLVER_MAP.set(compactExerciseSearchText(alias), ex);
      });
    }
  });

  // 2. Index by ID and canonical name (highest precedence)
  database.forEach((ex) => {
    if (ex.id) {
      RESOLVER_MAP.set(ex.id.trim().toLowerCase(), ex);
    }
    RESOLVER_MAP.set(ex.name.trim().toLowerCase(), ex);
    RESOLVER_MAP.set(normalizeExerciseSearchText(ex.name), ex);
    RESOLVER_MAP.set(compactExerciseSearchText(ex.name), ex);
  });
}

// Initialize index on module load
buildResolverIndex(TRAINING_DATABASE);

/**
 * Deterministically resolves any legacy name, alternate name, alias, or slug to
 * the canonical `Exercise` object in `TRAINING_DATABASE`.
 *
 * Guaranteed historical safety:
 * Never returns undefined for any known catalog movement even if the display name was updated.
 */
export function resolveExerciseByNameOrAlias(
  nameOrAlias: string | undefined | null,
  database: Exercise[] = TRAINING_DATABASE
): Exercise | undefined {
  if (!nameOrAlias || typeof nameOrAlias !== "string") return undefined;
  const key = nameOrAlias.trim().toLowerCase();
  const normalizedKey = normalizeExerciseSearchText(nameOrAlias);

  if (RESOLVER_MAP.size === 0) {
    buildResolverIndex(database);
  }

  const direct = RESOLVER_MAP.get(key) ?? RESOLVER_MAP.get(normalizedKey);
  if (direct) return direct;

  // Fallback scan in case the database was customized at runtime
  return database.find((e) => {
    if (e.name.trim().toLowerCase() === key) return true;
    if (normalizeExerciseSearchText(e.name) === normalizedKey) return true;
    if (e.id && e.id.toLowerCase() === key) return true;
    if (Array.isArray(e.aliases)) {
      return e.aliases.some(
        (a) => a.trim().toLowerCase() === key || normalizeExerciseSearchText(a) === normalizedKey
      );
    }
    return false;
  });
}

/**
 * Canonical exercise lookup shared across all Training entry points.
 * Falls back to Barbell/Full Body for unknown custom names so load tracking stays enabled.
 */
export function resolveExerciseOrFallback(
  name: string,
  database: Exercise[] = TRAINING_DATABASE
): Exercise {
  return (
    resolveExerciseByNameOrAlias(name, database) ?? {
      name,
      muscleGroup: "Full Body",
      equipment: "Barbell",
    }
  );
}
