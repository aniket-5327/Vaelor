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
  "domino's": ["dominos", "domino"],
  // Additional Indian staple, dal, gourd, spice & regional aliases (P2/P3)
  "arhar": ["pigeon pea", "toor", "tuar"],
  "toor": ["pigeon pea", "arhar"],
  "tuar": ["pigeon pea", "arhar"],
  "pigeon pea": ["arhar", "toor"],
  "gobhi": ["cauliflower", "gobi", "phoolgobhi"],
  "gobi": ["cauliflower", "gobhi"],
  "phoolgobhi": ["cauliflower", "gobhi"],
  "cauliflower": ["gobhi", "gobi"],
  "doodhi": ["bottle gourd", "lauki", "ghiya"],
  "dudhi": ["bottle gourd", "lauki", "ghiya"],
  "lauki": ["bottle gourd", "doodhi", "ghiya"],
  "ghiya": ["bottle gourd", "lauki", "doodhi"],
  "bottle gourd": ["lauki", "doodhi", "ghiya"],
  "puchka": ["pani puri", "golgappa"],
  "phuchka": ["pani puri", "golgappa"],
  "golgappa": ["pani puri", "puchka"],
  "gol gappe": ["pani puri", "puchka"],
  "ajwain": ["omum", "carom"],
  "omum": ["ajwain", "carom"],
  "til": ["sesame", "gingelly"],
  "gingelly": ["sesame", "til"],
  "sesame": ["til", "gingelly"],
  "sabudana": ["sago"],
  "sago": ["sabudana"],
  "sahjan": ["drumstick", "moringa"],
  "moringa": ["drumstick leaves", "drumstick"],
  "turai": ["ridge gourd", "tori"],
  "tori": ["ridge gourd", "turai"],
  "rajmah": ["rajma", "kidney bean"],
  "rajma": ["rajmah", "kidney bean"],
  "boiled rice": ["steamed rice", "white rice", "uble chawal"],
  "steamed rice": ["boiled rice", "white rice", "uble chawal"]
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

/** Minimum compacted query length before matching across adjacent word boundaries. */
export const MIN_COMPACT_COMPOUND_LENGTH = 4;

/** Minimum high-relevance non-fuzzy Tier 1 hits required to skip Tier 2 lookup. */
export const TIER2_SUFFICIENT_STRONG_MATCHES = 15;

/** Small authority tie-breaker favoring Tier 1 within identical match quality tiers. */
const TIER1_MERGE_TIEBREAK_BONUS = 100;

interface CachedFoodText {
  rawName: string;
  rawLower: string;
  normFull: string;
  compactFull: string;
  hasSpace: boolean;
  fullWords?: string[];
  cleanName?: string;
  cleanNameSingular?: string;
  foodWords?: string[];
}

const NON_ASCII_RE = /[^\x20-\x7e]/;
const FOOD_TEXT_CACHE = new WeakMap<NIFood, CachedFoodText>();
const DB_TEXT_CACHE = new WeakMap<NIFood[], CachedFoodText[]>();

function normalizeFastLower(lowerText: string): string {
  const base = NON_ASCII_RE.test(lowerText)
    ? lowerText.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    : lowerText;
  return base
    .replace(/['’‘`]/g, "")
    .replace(/[-–—_.,/#!$%^&*;:{}=~()[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getFoodText(food: NIFood): CachedFoodText {
  const cached = FOOD_TEXT_CACHE.get(food);
  if (cached && cached.rawName === food.name) {
    return cached;
  }

  const rawLower = food.name.toLowerCase();
  const normFull = normalizeFastLower(rawLower);
  const compactFull = normFull.replace(/ /g, "");

  const entry: CachedFoodText = {
    rawName: food.name,
    rawLower,
    normFull,
    compactFull,
    hasSpace: normFull.includes(" ")
  };
  FOOD_TEXT_CACHE.set(food, entry);
  return entry;
}

function getDatabaseTextEntries(database: NIFood[]): CachedFoodText[] {
  const cached = DB_TEXT_CACHE.get(database);
  if (cached && cached.length === database.length) {
    return cached;
  }
  const entries = new Array<CachedFoodText>(database.length);
  for (let i = 0; i < database.length; i++) {
    entries[i] = getFoodText(database[i]);
  }
  DB_TEXT_CACHE.set(database, entries);
  return entries;
}

// Pre-warm Tier 1 normalized text cache once on module load so the first synchronous keystroke stays < 10ms.
if (Array.isArray(NI_CORE_DATABASE) && NI_CORE_DATABASE.length > 0) {
  getDatabaseTextEntries(NI_CORE_DATABASE);
}

function getFullWords(ft: CachedFoodText): string[] {
  if (!ft.fullWords) {
    ft.fullWords = ft.normFull ? ft.normFull.split(" ").filter(Boolean) : [];
  }
  return ft.fullWords;
}

function getCleanDetails(ft: CachedFoodText): {
  cleanName: string;
  cleanNameSingular: string;
  foodWords: string[];
} {
  if (ft.cleanName === undefined || ft.cleanNameSingular === undefined || ft.foodWords === undefined) {
    const baseTitle = ft.rawLower.replace(/\s*\(.*?\)/g, "").trim();
    const cleanName = normalizeFastLower(baseTitle);
    ft.cleanName = cleanName;
    ft.cleanNameSingular =
      cleanName.endsWith("s") && cleanName.length > 3 ? cleanName.slice(0, -1) : cleanName;
    ft.foodWords = cleanName ? cleanName.split(" ").filter(Boolean) : [];
  }
  return {
    cleanName: ft.cleanName,
    cleanNameSingular: ft.cleanNameSingular,
    foodWords: ft.foodWords
  };
}

interface CompoundSpanMatch {
  matched: boolean;
  startIdx: number;
  exactEnd: boolean;
  fullSpan: boolean;
}

/**
 * Matches a whitespace-stripped query term against consecutive whole normalized word boundaries
 * (e.g. "muscleblaze" -> ["muscle", "blaze"]). Gated at >= 4 chars so short tokens cannot create false positives.
 */
function matchesWordAlignedCompound(words: string[], target: string): CompoundSpanMatch {
  if (target.length < MIN_COMPACT_COMPOUND_LENGTH || words.length < 2) {
    return { matched: false, startIdx: -1, exactEnd: false, fullSpan: false };
  }

  for (let i = 0; i < words.length; i++) {
    let accum = words[i];
    if (accum.length >= target.length) continue;

    for (let j = i + 1; j < words.length; j++) {
      accum += words[j];
      if (accum === target) {
        return {
          matched: true,
          startIdx: i,
          exactEnd: true,
          fullSpan: i === 0 && j === words.length - 1
        };
      }
      if (accum.length > target.length) {
        if (accum.startsWith(target)) {
          return { matched: true, startIdx: i, exactEnd: false, fullSpan: false };
        }
        break;
      }
    }
  }

  return { matched: false, startIdx: -1, exactEnd: false, fullSpan: false };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\\\]]/g, "\\$&");
}

function compileSafeRegex(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern);
  } catch {
    return null;
  }
}

interface QueryContext {
  rawQ: string;
  normQ: string;
  compactQ: string;
  qSingular: string;
  allQueryVariants: string[];
  variantWordPrefixRes: Array<RegExp | null>;
  variantWholeWordRes: Array<RegExp | null>;
  searchTerms: string[];
  queryTokens: string[];
  tokenSynonyms: Map<string, string[]>;
}

function buildQueryContext(query: string): QueryContext {
  const rawQ = query.trim().toLowerCase();
  const normQ = normalizeSearchText(rawQ);
  const compactQ = compactSearchText(rawQ);
  const qSingular = normQ.endsWith("s") && normQ.length > 3 ? normQ.slice(0, -1) : normQ;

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

  const variantWordPrefixRes = allQueryVariants.map(v => compileSafeRegex(`\\b${escapeRegExp(v)}`));
  const variantWholeWordRes = allQueryVariants.map(v => compileSafeRegex(`\\b${escapeRegExp(v)}\\b`));

  const searchTerms = Array.from(new Set(allQueryVariants.map(v => v.toLowerCase()))).filter(Boolean);
  const queryTokens = normQ.split(/\s+/).filter(Boolean);
  const tokenSynonyms = new Map<string, string[]>();

  for (const token of queryTokens) {
    const syns = new Set<string>([token]);
    if (GLOBAL_SYNONYM_MAP[token]) {
      GLOBAL_SYNONYM_MAP[token].forEach(s => syns.add(s.toLowerCase()));
    }
    const expanded = Array.from(syns).flatMap(s => {
      const sSing = s.endsWith("s") && s.length > 3 ? s.slice(0, -1) : s;
      return s === sSing ? [s] : [s, sSing];
    });
    tokenSynonyms.set(token, Array.from(new Set(expanded)));
  }

  return {
    rawQ,
    normQ,
    compactQ,
    qSingular,
    allQueryVariants,
    variantWordPrefixRes,
    variantWholeWordRes,
    searchTerms,
    queryTokens,
    tokenSynonyms
  };
}

function findWholeTokenMatchPos(ft: CachedFoodText, candidateTerms: string[]): { pos: number; wholeWord: boolean } {
  const fullWords = getFullWords(ft);
  let bestPos = -1;
  let wholeWord = false;

  for (const s of candidateTerms) {
    const wIdx = fullWords.findIndex(w => {
      const wSing = w.endsWith("s") && w.length > 3 ? w.slice(0, -1) : w;
      return w === s || wSing === s;
    });
    if (wIdx !== -1) {
      wholeWord = true;
      if (bestPos === -1 || wIdx < bestPos) bestPos = wIdx;
    }

    if (s.length >= MIN_COMPACT_COMPOUND_LENGTH && !s.includes(" ") && ft.compactFull.includes(s)) {
      const comp = matchesWordAlignedCompound(fullWords, s);
      if (comp.matched) {
        if (comp.exactEnd) wholeWord = true;
        if (bestPos === -1 || comp.startIdx < bestPos) bestPos = comp.startIdx;
      }
    }
  }

  return { pos: bestPos, wholeWord };
}

interface ScoredCandidate {
  food: NIFood;
  score: number;
  isStrongMatch: boolean;
  isPrefixOrStrong: boolean;
}

function scoreFoodCandidate(food: NIFood, ctx: QueryContext): ScoredCandidate {
  const {
    rawQ,
    normQ,
    compactQ,
    qSingular,
    allQueryVariants,
    variantWordPrefixRes,
    variantWholeWordRes,
    queryTokens,
    tokenSynonyms
  } = ctx;
  const ft = getFoodText(food);
  const { rawLower, normFull } = ft;
  const fullWords = getFullWords(ft);
  const { cleanName, cleanNameSingular, foodWords } = getCleanDetails(ft);

  let score = 0;
  let exactCanonicalMatch = false;
  let exactNormalizedMatch = false;
  let exactSynonymMatch = false;
  let exactPrefixMatch = false;
  let wordBoundaryPos = -1;
  let wordPrefixMatch = false;
  let isFuzzyMatch = false;
  let compoundWholeWord = false;
  let multiTokenWholeWords = false;

  if (rawLower.trim() === rawQ) {
    exactCanonicalMatch = true;
  }

  for (let vIdx = 0; vIdx < allQueryVariants.length; vIdx++) {
    const variant = allQueryVariants[vIdx];
    const isDirect =
      variant === rawQ || variant === normQ || variant === qSingular || variant === compactQ;

    if (
      cleanName === variant ||
      cleanNameSingular === variant ||
      rawLower === variant ||
      normFull === variant
    ) {
      if (isDirect) {
        exactNormalizedMatch = true;
      } else {
        exactSynonymMatch = true;
      }
    }

    if (cleanName.startsWith(variant) || rawLower.startsWith(variant) || normFull.startsWith(variant)) {
      exactPrefixMatch = true;
    }

    const wIdx = foodWords.findIndex(w => {
      const wSing = w.endsWith("s") && w.length > 3 ? w.slice(0, -1) : w;
      return w === variant || wSing === variant;
    });
    if (wIdx !== -1 && (wordBoundaryPos === -1 || wIdx < wordBoundaryPos)) {
      wordBoundaryPos = wIdx;
    }

    const fullIdx = fullWords.findIndex(w => {
      const wSing = w.endsWith("s") && w.length > 3 ? w.slice(0, -1) : w;
      return w === variant || wSing === variant;
    });
    if (fullIdx !== -1 && (wordBoundaryPos === -1 || fullIdx < wordBoundaryPos)) {
      wordBoundaryPos = fullIdx;
    }

    if (!wordPrefixMatch) {
      const wpRe = variantWordPrefixRes[vIdx];
      if (wpRe && (wpRe.test(rawLower) || wpRe.test(normFull))) {
        wordPrefixMatch = true;
      }
    }

    if (variant.length >= MIN_COMPACT_COMPOUND_LENGTH && !variant.includes(" ") && ft.compactFull.includes(variant)) {
      const comp = matchesWordAlignedCompound(foodWords, variant);
      if (comp.matched) {
        if (comp.fullSpan) {
          if (isDirect) exactNormalizedMatch = true;
          else exactSynonymMatch = true;
        }
        if (comp.startIdx === 0) {
          exactPrefixMatch = true;
        } else if (comp.exactEnd) {
          if (wordBoundaryPos === -1 || comp.startIdx < wordBoundaryPos) {
            wordBoundaryPos = comp.startIdx;
          }
        } else {
          wordPrefixMatch = true;
        }
        if (comp.exactEnd) compoundWholeWord = true;
      }
    }
  }

  // Multi-token whole-word / compound alignment (prevents non-contiguous exact terms like "Amul milk" -> "Amul Gold Milk" from falling to fuzzy)
  if (queryTokens.length > 1) {
    let minPos = -1;
    let allExact = true;
    for (const qt of queryTokens) {
      const candidates = tokenSynonyms.get(qt) || [qt];
      const match = findWholeTokenMatchPos(ft, candidates);
      if (match.pos === -1 || !match.wholeWord) {
        allExact = false;
        break;
      }
      if (minPos === -1 || match.pos < minPos) minPos = match.pos;
    }
    if (allExact && minPos !== -1) {
      multiTokenWholeWords = true;
      if (wordBoundaryPos === -1 || minPos < wordBoundaryPos) {
        wordBoundaryPos = minPos;
      }
    }
  }

  // Check if this was a fuzzy-only match
  if (
    !exactCanonicalMatch &&
    !exactNormalizedMatch &&
    !exactSynonymMatch &&
    !exactPrefixMatch &&
    wordBoundaryPos === -1 &&
    !wordPrefixMatch
  ) {
    const isFuzzy = queryTokens.some(qToken => {
      const maxDist = getMaxAllowedDistance(qToken.length);
      if (maxDist === 0) return false;
      return fullWords.some(fToken => {
        const effectiveDist = getMaxAllowedDistance(Math.min(qToken.length, fToken.length));
        return (
          effectiveDist > 0 &&
          fToken[0] === qToken[0] &&
          Math.abs(fToken.length - qToken.length) <= effectiveDist &&
          getLevenshteinDistance(qToken, fToken) <= effectiveDist
        );
      });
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
  const isWholeWord =
    compoundWholeWord ||
    multiTokenWholeWords ||
    variantWholeWordRes.some(wwRe => wwRe !== null && (wwRe.test(rawLower) || wwRe.test(normFull)));
  const isIncidentalSub =
    !isWholeWord && !exactCanonicalMatch && !exactNormalizedMatch && !exactSynonymMatch && !isFuzzyMatch;
  if (isIncidentalSub) {
    score -= 400;
  }

  // 2. Length & Complexity Penalty
  score -= cleanName.length * 0.5;
  if (foodWords.length > 2) {
    score -= (foodWords.length - 2) * 20;
  }

  // 3. Composite product noise penalty
  if (
    COMPOSITE_NOISE_TERMS.some(term => rawLower.includes(term)) &&
    !COMPOSITE_NOISE_TERMS.some(term => normQ.includes(term))
  ) {
    score -= 100;
  }

  // 4. Gym Meal / Prepared composite brand penalty
  if (rawLower.includes("gym meal") || rawLower.includes("prep kitchen")) {
    score -= 150;
  }

  // 5. Core Foundation Category Boost
  const catLow = (food.category || "").toLowerCase();
  if (
    CORE_CATEGORIES.has(catLow) ||
    catLow === "protein" ||
    catLow === "dairy" ||
    catLow === "carbs" ||
    catLow === "fruits" ||
    catLow === "vegetables"
  ) {
    score += 60;
  }

  // 6. Single Foundational Food Query Boost
  if (normQ === "rice" || normQ === "chawal") {
    if (cleanName === "white rice" || cleanName === "brown rice" || cleanName === "basmati rice" || cleanName === "rice") {
      score += 200;
    } else if (cleanName === "boiled rice" || cleanName === "steamed rice") {
      score += 160;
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

  const isStrongMatch =
    !isFuzzyMatch &&
    !isIncidentalSub &&
    (exactCanonicalMatch ||
      exactNormalizedMatch ||
      exactSynonymMatch ||
      exactPrefixMatch ||
      wordBoundaryPos !== -1);

  const isPrefixOrStrong = isStrongMatch || (!isFuzzyMatch && wordPrefixMatch);

  return { food, score, isStrongMatch, isPrefixOrStrong };
}

function matchesShortOrSubstringTerm(
  ft: CachedFoodText,
  term: string,
  queryHasPunct: boolean,
  requireWholeWordForShort: boolean
): boolean {
  if (term.length <= 3 && !term.includes(" ")) {
    const norm = ft.normFull;
    if (requireWholeWordForShort && term.length <= 2) {
      return (
        norm === term ||
        norm.startsWith(term + " ") ||
        norm.endsWith(" " + term) ||
        norm.includes(" " + term + " ")
      );
    }
    return norm.startsWith(term) || norm.includes(" " + term);
  }
  return ft.normFull.includes(term) || (queryHasPunct && ft.rawLower.includes(term));
}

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

  const ctx = buildQueryContext(query);
  const { rawQ, normQ, qSingular, searchTerms, queryTokens, tokenSynonyms } = ctx;

  // 1. ULTRA-FAST SUBSTRING, SYNONYM & COMPACT WORD-BOUNDARY PRE-FILTER PASS
  const entries = getDatabaseTextEntries(database);
  const isEggQuery = normQ === "egg" || normQ === "eggs" || qSingular === "egg";
  const strictEggGuard = normQ === "egg" || normQ === "eggs";
  const queryHasPunct = rawQ !== normQ;
  const isMultiToken = queryTokens.length > 1;
  const singleCompactTerms =
    queryTokens.length === 1
      ? searchTerms.filter(t => t.length >= MIN_COMPACT_COMPOUND_LENGTH && !t.includes(" "))
      : [];
  const tokenLists = queryTokens.map(t => tokenSynonyms.get(t)!);
  let matches: NIFood[] = [];

  for (let idx = 0; idx < database.length; idx++) {
    const food = database[idx];
    let ft = entries[idx];
    if (ft.rawName !== food.name) {
      ft = getFoodText(food);
      entries[idx] = ft;
    }

    const { rawLower, compactFull, hasSpace } = ft;

    // Negative guard for egg queries vs eggplant
    if (isEggQuery && strictEggGuard && rawLower.includes("eggplant")) {
      continue;
    }

    // Fast direct substring / short-token word-boundary pass
    let hit = false;
    for (let i = 0; i < searchTerms.length; i++) {
      const term = searchTerms[i];
      if (matchesShortOrSubstringTerm(ft, term, queryHasPunct, isMultiToken)) {
        hit = true;
        break;
      }
    }

    // Compact word-aligned brand match (>= 4 chars) only on single-token queries & multi-word candidates
    if (!hit && hasSpace) {
      for (let i = 0; i < singleCompactTerms.length; i++) {
        const term = singleCompactTerms[i];
        if (compactFull.includes(term) && matchesWordAlignedCompound(getFullWords(ft), term).matched) {
          hit = true;
          break;
        }
      }
    }

    // Multi-token match (supports normalized apostrophes and compact brand tokens >= 4 chars)
    if (!hit && tokenLists.length > 1) {
      let allMatched = true;
      for (let t = 0; t < tokenLists.length; t++) {
        const syns = tokenLists[t];
        let tokenMatched = false;
        for (let sIdx = 0; sIdx < syns.length; sIdx++) {
          const s = syns[sIdx];
          if (matchesShortOrSubstringTerm(ft, s, queryHasPunct, true)) {
            tokenMatched = true;
            break;
          }
          if (
            hasSpace &&
            s.length >= MIN_COMPACT_COMPOUND_LENGTH &&
            !s.includes(" ") &&
            compactFull.includes(s) &&
            matchesWordAlignedCompound(getFullWords(ft), s).matched
          ) {
            tokenMatched = true;
            break;
          }
        }
        if (!tokenMatched) {
          allMatched = false;
          break;
        }
      }
      if (allMatched) hit = true;
    }

    if (hit) {
      matches.push(food);
    }
  }

  // 2. CONTROLLED FUZZY FALLBACK (when exact/substring matches yield 0 results)
  if (matches.length === 0 && normQ.length >= 4 && debouncedQuery === query) {
    matches = database.filter((f, idx) => {
      const ft = entries[idx] || getFoodText(f);
      if ((normQ === "egg" || normQ === "eggs" || qSingular === "egg") && ft.rawLower.includes("veggie")) {
        return false;
      }

      const foodTokens = getFullWords(ft);
      let exactOrSynMatched = 0;

      const allTokensMatched = queryTokens.every(qToken => {
        const syns = tokenSynonyms.get(qToken) || [qToken];
        if (
          foodTokens.some(fToken =>
            syns.some(s => (s.length <= 2 ? fToken === s : fToken.startsWith(s)))
          )
        ) {
          exactOrSynMatched++;
          return true;
        }

        const qMaxDist = getMaxAllowedDistance(qToken.length);
        if (qMaxDist === 0) {
          return false;
        }

        return foodTokens.some(fToken => {
          const effectiveDist = getMaxAllowedDistance(Math.min(qToken.length, fToken.length));
          if (effectiveDist === 0 || fToken[0] !== qToken[0]) return false;
          if (Math.abs(fToken.length - qToken.length) > effectiveDist) return false;
          return getLevenshteinDistance(qToken, fToken) <= effectiveDist;
        });
      });

      if (!allTokensMatched) return false;
      if (queryTokens.length > 1 && exactOrSynMatched === 0) return false;
      return true;
    });
  }

  // 3. TIERED DETERMINISTIC RANKING ENGINE
  const scored = matches.map(f => scoreFoodCandidate(f, ctx));

  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.food.name.localeCompare(b.food.name);
  });

  return scored.slice(0, 40).map(s => s.food);
}

/**
 * Shared relevance-aware gate deciding whether Tier 2 shards must be consulted.
 * Fuzzy, incidental, or Fast Food / Rest. saturated Tier 1 hits must never block Tier 2 lookup.
 */
export function shouldQueryTier2(
  query: string,
  tier1Results: NIFood[],
  _debouncedQuery = query
): boolean {
  if (!query || query.trim().length < 2) return false;

  const ctx = buildQueryContext(query);
  let strongCount = 0;

  for (const food of tier1Results) {
    if (food.category === "Fast Food / Rest.") continue;
    if (scoreFoodCandidate(food, ctx).isStrongMatch) {
      strongCount++;
      if (strongCount >= TIER2_SUFFICIENT_STRONG_MATCHES) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Deduplicates and merges Tier 1 and Tier 2 results.
 * Tier 1 canonical records are strictly preferred whenever a normalized name collides,
 * and when a query is supplied, exact Tier 2 matches can outrank low-relevance/fuzzy Tier 1 hits.
 */
export function mergeAndDeduplicateFoods(
  tier1Results: NIFood[],
  tier2Results: NIFood[],
  query?: string
): NIFood[] {
  const seenNormNames = new Set<string>();
  const uniqueItems: Array<{ food: NIFood; tier: 1 | 2 }> = [];

  for (const food of tier1Results) {
    const norm = normalizeSearchText(food.name);
    if (norm) seenNormNames.add(norm);
    uniqueItems.push({ food, tier: 1 });
  }

  for (const food of tier2Results) {
    const norm = normalizeSearchText(food.name);
    if (norm && seenNormNames.has(norm)) continue;

    if (norm) seenNormNames.add(norm);
    uniqueItems.push({ food, tier: 2 });
  }

  if (!query || query.trim().length < 2) {
    return uniqueItems.slice(0, 40).map(item => item.food);
  }

  const ctx = buildQueryContext(query);

  const reranked = uniqueItems.map(item => {
    const scored = scoreFoodCandidate(item.food, ctx);
    const tierBonus = item.tier === 1 ? TIER1_MERGE_TIEBREAK_BONUS : 0;
    return {
      food: item.food,
      tier: item.tier,
      isStrongMatch: scored.isStrongMatch,
      isPrefixOrStrong: scored.isPrefixOrStrong,
      combinedScore: scored.score + tierBonus
    };
  });

  const hasStrongMatch = reranked.some(r => r.isStrongMatch);
  const finalPool = hasStrongMatch ? reranked.filter(r => r.isPrefixOrStrong) : reranked;

  finalPool.sort((a, b) => {
    if (b.combinedScore !== a.combinedScore) {
      return b.combinedScore - a.combinedScore;
    }
    if (a.tier !== b.tier) {
      return a.tier - b.tier;
    }
    return a.food.name.localeCompare(b.food.name);
  });

  return finalPool.slice(0, 40).map(r => r.food);
}

/**
 * Asynchronously searches the tiered database:
 * 1. Synchronously searches Tier 1 Core (~15,000 records) and skips Tier 2 when strong Tier 1 results are abundant.
 * 2. When Tier 1 strong non-fuzzy matches are insufficient, on-demand loads ONLY the matching token shards.
 * 3. Re-ranks unique merged results so exact Tier 2 brand matches beat fuzzy Tier 1 noise while keeping Tier 1 duplicates authoritative.
 */
export async function searchFoodsAsync(
  query: string,
  debouncedQuery = query
): Promise<NIFood[]> {
  const tier1Results = searchFoods(query, NI_CORE_DATABASE, debouncedQuery);

  if (!shouldQueryTier2(query, tier1Results, debouncedQuery)) {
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
      return mergeAndDeduplicateFoods(tier1Results, tier2Results, query);
    }
  } catch (err) {
    console.error("Error performing on-demand tiered food search:", err);
  }

  return tier1Results;
}
