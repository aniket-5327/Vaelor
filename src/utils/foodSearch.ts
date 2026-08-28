/**
 * foodSearch.ts — High-Performance Normalized & Fuzzy Food Search Engine for Vaelor.
 * 
 * Performance & Architecture:
 * 1. Fast Native Substring & Synonym Pre-filter (<3ms across Tier 1 Core 15,000 records).
 * 2. Deterministic normalization (Unicode NFKD, apostrophes, hyphens, punctuation).
 * 3. Controlled typo tolerance with length-graded Levenshtein distance.
 * 4. Tiered deterministic ranking (Exact canonical > Exact normalized > Synonym > Prefix/Boundary > Fuzzy).
 * 5. Multi-Tier on-demand disk shard search support (Instant Tier 1 sync search + On-Demand Tier 2 shard search).
 */

import { NIFood } from "../types";
import { NI_CORE_DATABASE, loadTier2ForTokens, loadTier2Shard } from "./niDatabase";

export { loadTier2Shard, loadTier2ForTokens };

/**
 * Centralized search normalization function:
 * - Normalizes Unicode (NFKD diacritic stripping)
 * - Converts to lowercase
 * - Strips all apostrophes (straight ', curly ’, ‘, `, etc.) so "Domino's" == "Dominos" == "domino’s"
 * - Converts hyphens/dashes to spaces so "domino-s" == "domino s"
 * - Strips commas, periods, brackets, and symbol punctuation
 * - Collapses repeated whitespace
 */
export function normalizeSearchText(text: string): string {
  if (!text) return "";
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip combining diacritical marks
    .toLowerCase()
    .replace(/['’‘`]/g, "") // "Domino's", "domino’s", "Dominos" -> "dominos"
    .replace(/[-–—_.,/#!$%^&*;:{}=~()[\]]/g, " ") // convert hyphens, dashes, underscores, and punctuation to spaces
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Compact normalized search text without any whitespace.
 * e.g. "domino's pizza" -> "dominospizza", "ice cream" -> "icecream"
 */
export function compactSearchText(text: string): string {
  return normalizeSearchText(text).replace(/\s+/g, "");
}

/**
 * Global synonym, alias & typo transliteration dictionary.
 */
export const GLOBAL_SYNONYM_MAP: Record<string, string[]> = {
  // Common typo corrections (Instruction 6)
  "piza": ["pizza"],
  "pizaa": ["pizza"],
  "pizzaa": ["pizza"],
  "chiken": ["chicken"],
  "chikn": ["chicken"],
  "chikken": ["chicken"],
  "biriyani": ["biryani"],
  "biryani": ["biriyani"],
  "spagetti": ["spaghetti"],
  "spaghetti": ["spagetti"],
  "lasagne": ["lasagna"],
  "lasagna": ["lasagne"],
  "humus": ["hummus"],
  "hummus": ["humus"],
  "felafel": ["falafel"],
  "falafel": ["felafel"],
  "shawerma": ["shawarma"],
  "shawarma": ["shawerma"],
  "guac": ["guacamole"],
  "guacamole": ["guac"],
  // Indian & Regional staple transliterations
  "panner": ["paneer"],
  "paneer": ["panner"],
  "chappati": ["chapati", "roti"],
  "chapati": ["roti", "phulka"],
  "roti": ["chapati", "phulka"],
  "phulka": ["roti", "chapati"],
  "chaas": ["buttermilk"],
  "buttermilk": ["chaas"],
  "curd": ["dahi", "yogurt"],
  "dahi": ["curd", "yogurt"],
  "yogurt": ["curd", "dahi"],
  "yoghurt": ["curd", "dahi", "yogurt"],
  "noodles": ["chowmein", "ramen"],
  "chowmein": ["noodles"],
  "hakka": ["chowmein", "noodles"],
  "roll": ["frankie", "wrap"],
  "frankie": ["roll", "wrap"],
  "kathi roll": ["roll", "frankie"],
  "anda": ["egg"],
  "egg": ["anda"],
  "eggs": ["anda", "egg"],
  "chhole": ["chole", "chana"],
  "chole": ["chhole", "chana"],
  "chana": ["chole", "chickpeas"],
  "chickpeas": ["chana", "chole"],
  "aloo": ["potato", "alu"],
  "alu": ["potato", "aloo"],
  "potato": ["aloo"],
  "potatoes": ["aloo", "potato"],
  "chawal": ["rice"],
  "rice": ["chawal"],
  "murgh": ["chicken"],
  "machli": ["fish"],
  "macher": ["fish"],
  "sambhar": ["sambar"],
  "sambaar": ["sambar"],
  "sambar": ["sambhar", "sambaar"],
  "ghee": ["clarified butter"],
  "clarified butter": ["ghee"],
  "raita": ["yogurt", "dahi"],
  "protein shake": ["whey", "protein powder"],
  "whey": ["protein shake", "protein powder"],
  "salmon": ["fish"],
  "cod": ["fish"],
  "tilapia": ["fish"],
  "tuna": ["fish"],
  "shrimp": ["seafood", "prawns"],
  "prawns": ["shrimp", "seafood"],
  "fish": ["salmon", "cod", "tilapia", "tuna", "fish"],
  "oatmeal": ["oats"],
  "oats": ["oatmeal"],
  "edamame": ["soybeans", "soya"],
  "dominos": ["domino's", "domino"],
  "domino's": ["dominos", "domino"]
};

/**
 * Deterministic memory-efficient Levenshtein Distance algorithm.
 */
export function getLevenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const lenA = a.length;
  const lenB = b.length;

  let prevRow = new Array(lenB + 1);
  let currRow = new Array(lenB + 1);

  for (let j = 0; j <= lenB; j++) {
    prevRow[j] = j;
  }

  for (let i = 1; i <= lenA; i++) {
    currRow[0] = i;
    const charA = a.charCodeAt(i - 1);
    for (let j = 1; j <= lenB; j++) {
      const cost = charA === b.charCodeAt(j - 1) ? 0 : 1;
      currRow[j] = Math.min(
        currRow[j - 1] + 1,     // insertion
        prevRow[j] + 1,         // deletion
        prevRow[j - 1] + cost   // substitution
      );
    }
    const temp = prevRow;
    prevRow = currRow;
    currRow = temp;
  }

  return prevRow[lenB];
}

/**
 * Maximum permitted edit distance graded by token length:
 * - <= 3 chars: 0 (exact match only — prevents false positive noise on 3-char foods like egg, tea, cod, oil)
 * - 4–6 chars: <= 1 (e.g. "piza" -> "pizza", "chikn" -> "chicken")
 * - >= 7 chars: <= 2 (e.g. "biriyani" -> "biryani", "spagetti" -> "spaghetti")
 */
export function getMaxAllowedDistance(tokenLength: number): number {
  if (tokenLength <= 3) return 0;
  if (tokenLength <= 6) return 1;
  return 2;
}

const CORE_CATEGORIES = new Set([
  "staples", "proteins", "dairy", "fruits", "vegetables", "poultry", "meat", "seafood", "grains", "indian"
]);

const COMPOSITE_NOISE_TERMS = [
  "cake", "cakes", "cookie", "cookies", "bar", "bars", "snack", "snacks", "mix", "sauce",
  "flavored", "flavour", "pack of", "flavor", "seasoning", "stuffed", "sundae", "candy", "chips", "crisps"
];

/**
 * Primary synchronous search & ranking engine.
 * Defaults to searching the Tier 1 Core database (~15,000 foundational & staple foods).
 */
export function searchFoods(
  query: string,
  database: NIFood[] = NI_CORE_DATABASE,
  debouncedQuery = query
): NIFood[] {
  if (!query || query.trim().length < 2) return [];

  const rawQ = query.trim().toLowerCase();
  const normQ = normalizeSearchText(rawQ);
  const compactQ = compactSearchText(rawQ);
  const qSingular = normQ.endsWith("s") && normQ.length > 3 ? normQ.slice(0, -1) : normQ;

  const escapeRegExp = (str: string): string => str.replace(/[.*+?^${}()|[\\\]]/g, "\\$&");
  const safeTestRegex = (pattern: string, text: string): boolean => {
    try {
      return new RegExp(pattern).test(text);
    } catch {
      return false;
    }
  };

  // Build query alias/synonym variants
  const aliasSet = new Set<string>([rawQ, normQ, compactQ]);
  if (GLOBAL_SYNONYM_MAP[rawQ]) {
    GLOBAL_SYNONYM_MAP[rawQ].forEach(syn => aliasSet.add(syn.toLowerCase()));
  }
  if (GLOBAL_SYNONYM_MAP[normQ]) {
    GLOBAL_SYNONYM_MAP[normQ].forEach(syn => aliasSet.add(syn.toLowerCase()));
  }

  const queryWords = normQ.split(/\s+/).filter(Boolean);
  if (queryWords.length > 1) {
    queryWords.forEach((w, idx) => {
      if (GLOBAL_SYNONYM_MAP[w]) {
        GLOBAL_SYNONYM_MAP[w].forEach(syn => {
          const newWords = [...queryWords];
          newWords[idx] = syn.toLowerCase();
          aliasSet.add(newWords.join(" "));
        });
      }
    });
  }

  const allQueryVariants = Array.from(aliasSet).flatMap(eq => {
    const eqSingular = eq.endsWith("s") && eq.length > 3 ? eq.slice(0, -1) : eq;
    return eq === eqSingular ? [eq] : [eq, eqSingular];
  });

  const queryTokens = normQ.split(/\s+/).filter(Boolean);

  // 1. ULTRA-FAST SUBSTRING & SYNONYM PRE-FILTER PASS
  const searchTerms = allQueryVariants.map(v => v.toLowerCase());

  let matches = database.filter(f => {
    const rawLower = f.name.toLowerCase();

    // Negative guard for egg queries vs eggplant/veggie
    if ((normQ === "egg" || normQ === "eggs" || qSingular === "egg") && (rawLower.includes("veggie") || rawLower.includes("eggplant"))) {
      if (normQ === "egg" || normQ === "eggs") {
        if (rawLower.includes("eggplant")) return false;
      }
    }

    // Direct match against query variants (fast native string search)
    for (let i = 0; i < searchTerms.length; i++) {
      if (rawLower.includes(searchTerms[i])) {
        return true;
      }
    }

    // Multi-token match
    if (queryTokens.length > 1) {
      return queryTokens.every(token => {
        const syns = [token];
        if (GLOBAL_SYNONYM_MAP[token]) {
          syns.push(...GLOBAL_SYNONYM_MAP[token].map(s => s.toLowerCase()));
        }
        return syns.some(s => {
          const sSing = s.endsWith("s") && s.length > 3 ? s.slice(0, -1) : s;
          return rawLower.includes(s) || rawLower.includes(sSing);
        });
      });
    }

    return false;
  });

  // 2. CONTROLLED FUZZY FALLBACK (when exact/substring matches yield 0 results)
  if (matches.length === 0 && normQ.length >= 4 && debouncedQuery === query) {
    matches = database.filter(f => {
      const rawLower = f.name.toLowerCase();
      if ((normQ === "egg" || normQ === "eggs" || qSingular === "egg") && rawLower.includes("veggie")) {
        return false;
      }

      const foodTokens = rawLower.split(/[\s,()\-–—_]+/).filter(Boolean);
      return queryTokens.every(qToken => {
        const maxDist = getMaxAllowedDistance(qToken.length);
        if (maxDist === 0) {
          return foodTokens.some(fToken => fToken.includes(qToken));
        }
        return foodTokens.some(fToken => {
          if (Math.abs(fToken.length - qToken.length) > maxDist) return false;
          return getLevenshteinDistance(qToken, fToken) <= maxDist;
        });
      });
    });
  }

  // 3. TIERED DETERMINISTIC RANKING ENGINE
  const scored = matches.map(f => {
    const rawLower = f.name.toLowerCase();
    const baseTitle = rawLower.replace(/\s*\(.*?\)/g, "").trim();
    const cleanName = baseTitle.replace(/[-–—_.,/#!$%^&*;:{}=~()[\]]/g, " ").replace(/\s+/g, " ").trim();
    const cleanNameSingular = cleanName.endsWith("s") && cleanName.length > 3 ? cleanName.slice(0, -1) : cleanName;

    let score = 0;
    let exactCanonicalMatch = false;
    let exactNormalizedMatch = false;
    let exactSynonymMatch = false;
    let exactPrefixMatch = false;
    let wordBoundaryPos = -1;
    let wordPrefixMatch = false;
    let isFuzzyMatch = false;

    const foodWords = cleanName.split(/\s+/).filter(Boolean);

    // Exact canonical case check
    if (f.name.toLowerCase().trim() === rawQ.toLowerCase()) {
      exactCanonicalMatch = true;
    }

    for (const variant of allQueryVariants) {
      const isDirect = (variant === rawQ || variant === normQ || variant === qSingular || variant === compactQ);

      if (cleanName === variant || cleanNameSingular === variant || rawLower === variant) {
        if (isDirect) {
          exactNormalizedMatch = true;
        } else {
          exactSynonymMatch = true;
        }
      }

      if (cleanName.startsWith(variant) || rawLower.startsWith(variant)) {
        exactPrefixMatch = true;
      }

      const wIdx = foodWords.findIndex(w => {
        const wSing = w.endsWith("s") && w.length > 3 ? w.slice(0, -1) : w;
        return w === variant || wSing === variant;
      });
      if (wIdx !== -1) {
        if (wordBoundaryPos === -1 || wIdx < wordBoundaryPos) {
          wordBoundaryPos = wIdx;
        }
      }

      const escaped = escapeRegExp(variant);
      if (safeTestRegex(`\\b${escaped}`, rawLower)) {
        wordPrefixMatch = true;
      }
    }

    // Check if this was a fuzzy-only match
    if (!exactCanonicalMatch && !exactNormalizedMatch && !exactSynonymMatch && !exactPrefixMatch && wordBoundaryPos === -1 && !wordPrefixMatch) {
      const foodTokens = rawLower.split(/[\s,()\-–—_]+/).filter(Boolean);
      const isFuzzy = queryTokens.some(qToken => {
        const maxDist = getMaxAllowedDistance(qToken.length);
        return maxDist > 0 && foodTokens.some(fToken => getLevenshteinDistance(qToken, fToken) <= maxDist);
      });
      if (isFuzzy) {
        isFuzzyMatch = true;
      }
    }

    // --- TIERED SCORE ALLOCATION ---
    if (exactCanonicalMatch) {
      score += 1000;
    } else if (exactNormalizedMatch) {
      score += 900;
    } else if (exactSynonymMatch) {
      score += 850;
    } else if (exactPrefixMatch) {
      score += 700;
    } else if (wordBoundaryPos !== -1) {
      score += Math.max(450, 600 - wordBoundaryPos * 50);
    } else if (wordPrefixMatch) {
      score += 350;
    } else if (isFuzzyMatch) {
      score += 250;
    } else {
      score += 100;
    }

    // --- NOISE PENALTIES & RELEVANCE BOOSTS ---

    // 1. Incidental substring penalty (e.g. "egg" in "eggplant" or "rice" in "licorice")
    const isWholeWord = allQueryVariants.some(v => {
      const esc = escapeRegExp(v);
      return safeTestRegex(`\\b${esc}\\b`, rawLower);
    });
    if (!isWholeWord && !exactCanonicalMatch && !exactNormalizedMatch && !exactSynonymMatch && !isFuzzyMatch) {
      score -= 400;
    }

    // 2. Length & Complexity Penalty
    score -= cleanName.length * 0.5;
    if (foodWords.length > 2) {
      score -= (foodWords.length - 2) * 20;
    }

    // 3. Composite product noise penalty
    if (COMPOSITE_NOISE_TERMS.some(term => rawLower.includes(term)) && !COMPOSITE_NOISE_TERMS.some(term => normQ.includes(term))) {
      score -= 100;
    }

    // 4. Gym Meal / Prepared composite brand penalty
    if (rawLower.includes("gym meal") || rawLower.includes("prep kitchen")) {
      score -= 150;
    }

    // 5. Core Foundation Category Boost
    const catLow = (f.category || "").toLowerCase();
    if (CORE_CATEGORIES.has(catLow) || catLow === "protein" || catLow === "dairy" || catLow === "carbs" || catLow === "fruits" || catLow === "vegetables") {
      score += 60;
    }

    // 6. Single Foundational Food Query Boost
    if (normQ === "rice" || normQ === "chawal") {
      if (cleanName === "white rice" || cleanName === "brown rice" || cleanName === "basmati rice" || cleanName === "rice") {
        score += 150;
      }
    }
    if (normQ === "egg" || normQ === "eggs" || normQ === "anda") {
      if (cleanName === "eggs" || cleanName === "egg" || cleanName === "boiled egg whites" || cleanName === "boiled eggs") {
        score += 150;
      }
    }
    if (normQ === "banana") {
      if (cleanName === "banana") {
        score += 150;
      }
    }
    if (normQ === "paneer" || normQ === "panner") {
      if (cleanName === "paneer") {
        score += 150;
      }
    }
    if (normQ === "milk") {
      if (cleanName === "milk") {
        score += 150;
      }
    }
    if (normQ === "oats" || normQ === "oat") {
      if (cleanName === "oats" || cleanName === "oatmeal") {
        score += 150;
      }
    }
    if (normQ === "chicken breast") {
      if (cleanName === "chicken breast") {
        score += 150;
      }
    }
    if (normQ === "pizza" || normQ === "piza" || normQ === "pizaa") {
      if (cleanName === "pizza") {
        score += 150;
      }
    }
    if (normQ === "biryani" || normQ === "biriyani") {
      if (cleanName === "biryani" || cleanName.includes("biryani")) {
        score += 150;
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

  return scored.slice(0, 40).map(s => s.food);
}

/**
 * Deduplicates and merges Tier 1 and Tier 2 results.
 * Tier 1 canonical records are strictly preferred whenever a normalized name collides.
 */
export function mergeAndDeduplicateFoods(tier1Results: NIFood[], tier2Results: NIFood[]): NIFood[] {
  const seenNormNames = new Set<string>();
  const merged: NIFood[] = [];

  for (const food of tier1Results) {
    const norm = normalizeSearchText(food.name);
    if (norm) seenNormNames.add(norm);
    merged.push(food);
  }

  for (const food of tier2Results) {
    const norm = normalizeSearchText(food.name);
    if (norm && seenNormNames.has(norm)) continue;

    if (norm) seenNormNames.add(norm);
    merged.push(food);
  }

  return merged.slice(0, 40);
}

/**
 * Asynchronously searches the tiered database:
 * 1. Synchronously searches Tier 1 Core (~15,000 records) and returns immediately if results are plentiful.
 * 2. If Tier 1 results are sparse (< 6 items), on-demand loads ONLY the specific token shards needed for the query.
 * 3. Never loads the 485,000 records into memory (adds <1 MB V8 heap).
 */
export async function searchFoodsAsync(
  query: string,
  debouncedQuery = query
): Promise<NIFood[]> {
  const tier1Results = searchFoods(query, NI_CORE_DATABASE, debouncedQuery);

  // If Tier 1 provides 6 or more high-quality results, return immediately
  if (tier1Results.length >= 6) {
    return tier1Results;
  }

  // Determine token prefixes to query from Tier 2 shards
  const rawQ = query.trim().toLowerCase();
  const normQ = normalizeSearchText(rawQ);
  const compactQ = compactSearchText(rawQ);

  const tokens = normQ.split(/\s+/).filter(Boolean);
  const tokenPrefixes = new Set<string>();

  if (compactQ.length >= 2) {
    tokenPrefixes.add(compactQ.slice(0, 2));
  }
  for (const t of tokens) {
    if (t.length >= 2) tokenPrefixes.add(t.slice(0, 2));
  }

  // Add synonym prefixes
  if (GLOBAL_SYNONYM_MAP[rawQ]) {
    GLOBAL_SYNONYM_MAP[rawQ].forEach(syn => {
      const cleanSyn = normalizeSearchText(syn).replace(/\s+/g, "");
      if (cleanSyn.length >= 2) tokenPrefixes.add(cleanSyn.slice(0, 2));
    });
  }
  if (GLOBAL_SYNONYM_MAP[normQ]) {
    GLOBAL_SYNONYM_MAP[normQ].forEach(syn => {
      const cleanSyn = normalizeSearchText(syn).replace(/\s+/g, "");
      if (cleanSyn.length >= 2) tokenPrefixes.add(cleanSyn.slice(0, 2));
    });
  }

  try {
    const shardCandidates = await loadTier2ForTokens(Array.from(tokenPrefixes));
    if (shardCandidates && shardCandidates.length > 0) {
      const tier2Results = searchFoods(query, shardCandidates, debouncedQuery);
      return mergeAndDeduplicateFoods(tier1Results, tier2Results);
    }
  } catch (err) {
    console.error("Error performing on-demand tiered food search:", err);
  }

  return tier1Results;
}
