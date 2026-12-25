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
import { isNativeFoodDbAvailable, searchTier2NativeFoods } from "./nativeFoodDb";
import { TIER2_TOKEN_SHARDS } from "./tier2TokenShards.generated";
import { FOOD_ALIASES_MAP } from "./foodAliases.generated";
import { INDIAN_FOOD_HASHES } from "./indianFoods.generated";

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
  "dahi": ["yogurt", "yoghurt"],
  "yogurt": ["yoghurt"],
  "yoghurt": ["yogurt"],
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
  "protein shake": ["whey", "protein powder"],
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
  "doodhi": ["bottle gourd", "lauki", "ghiya", "calabash"],
  "dudhi": ["bottle gourd", "lauki", "ghiya", "calabash"],
  "lauki": ["bottle gourd", "doodhi", "ghiya", "calabash"],
  "ghiya": ["bottle gourd", "lauki", "doodhi", "calabash"],
  "bottle gourd": ["lauki", "doodhi", "ghiya", "calabash"],
  "puchka": ["pani puri", "golgappa"],
  "phuchka": ["pani puri", "golgappa"],
  "golgappa": ["pani puri", "puchka"],
  "gol gappe": ["pani puri", "puchka"],
  "pani puri": ["puchka", "phuchka", "golgappa"],
  "ajwain": ["omum", "carom"],
  "omum": ["ajwain", "carom"],
  "carom": ["ajwain", "omum"],
  "til": ["sesame", "gingelly"],
  "gingelly": ["sesame", "til"],
  "sesame": ["til", "gingelly"],
  "sabudana": ["sago"],
  "sago": ["sabudana"],
  "sahjan": ["drumstick", "moringa", "shevga"],
  "moringa": ["drumstick leaves", "drumstick", "sahjan", "shevga"],
  "drumstick": ["moringa", "sahjan", "shevga"],
  "turai": ["ridge gourd", "tori"],
  "tori": ["ridge gourd", "turai"],
  "ridge gourd": ["turai", "tori"],
  "rajmah": ["rajma", "kidney bean"],
  "rajma": ["rajmah", "kidney bean"],
  "kidney bean": ["rajma", "rajmah"],
  "boiled rice": ["steamed rice", "white rice", "uble chawal"],
  "steamed rice": ["boiled rice", "white rice", "uble chawal"],
  // Phase B/C: Brand acronyms, bidirectional regional IFCT/INDB terms & Indian typo transliterations
  "twt": ["the whole truth"],
  "mb": ["muscleblaze", "muscle blaze"],
  "id": ["id fresh"],
  "beaten rice": ["rice flakes", "aval", "chira", "chiura"],
  "rice flakes": ["beaten rice", "aval", "chira", "chiura"],
  "poha": ["rice flakes", "beaten rice", "aval", "chira", "chiura"],
  "aval": ["rice flakes", "beaten rice", "chira", "chiura"],
  "chira": ["rice flakes", "beaten rice", "aval", "chiura"],
  "chiura": ["rice flakes", "beaten rice", "aval", "chira"],
  "murmura": ["rice puffed", "puffed rice", "muri", "mamra"],
  "puffed rice": ["murmura", "muri", "mamra"],
  "muri": ["rice puffed", "puffed rice", "murmura"],
  "mamra": ["rice puffed", "puffed rice", "murmura"],
  "cholam": ["jowar", "sorghum"],
  "jowar": ["sorghum", "cholam"],
  "sorghum": ["jowar", "cholam"],
  "kambu": ["bajra", "millet", "pearl millet"],
  "bajra": ["pearl millet", "millet", "kambu"],
  "pearl millet": ["bajra", "millet", "kambu"],
  "nachni": ["ragi", "finger millet"],
  "ragi": ["finger millet", "nachni"],
  "finger millet": ["ragi", "nachni"],
  "kulthi": ["horse gram"],
  "horse gram": ["kulthi"],
  "shevga": ["drumstick", "moringa", "sahjan"],
  "jimikand": ["suran", "elephant yam"],
  "suran": ["jimikand", "elephant yam"],
  "elephant yam": ["suran", "jimikand"],
  "arbi": ["colocasia", "arwi", "taro"],
  "arwi": ["colocasia", "arbi", "taro"],
  "colocasia": ["arbi", "arwi", "taro"],
  "gavar": ["gawar", "cluster beans"],
  "gawar": ["gavar", "cluster beans"],
  "cluster beans": ["gavar", "gawar"],
  "kakrol": ["spiny gourd", "kantola"],
  "kantola": ["kakrol", "spiny gourd"],
  "spiny gourd": ["kakrol", "kantola"],
  "kohra": ["kaddu", "pumpkin"],
  "kaddu": ["pumpkin", "kohra"],
  "pumpkin": ["kaddu", "kohra"],
  "cholai": ["chaulai", "amaranth"],
  "chaulai": ["cholai", "amaranth"],
  "amaranth": ["cholai", "chaulai"],
  "briyani": ["biryani", "biriyani"],
  "bhindee": ["bhindi", "okra", "ladyfinger"],
  "bhendee": ["bhindi", "bhendi", "okra"],
  "bhendi": ["bhindi", "okra"],
  "bhindi": ["bhendi", "okra"],
  "gulab jamoon": ["gulab jamun"],
  "jamoon": ["jamun"],
  "yogbar": ["yoga bar", "yogabar"],
  "pintolla": ["pintola"],
  "mother diary": ["mother dairy"],
  "rasmalayi": ["rasmalai"],
  "prantha": ["paratha"],
  "khichri": ["khichdi"]
};

let _levPrevRow = new Int32Array(128);
let _levCurrRow = new Int32Array(128);

/**
 * Deterministic memory-efficient Levenshtein Distance algorithm (reuses scratch buffers).
 */
export function getLevenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const lenA = a.length;
  const lenB = b.length;

  if (lenB + 1 > _levPrevRow.length) {
    const cap = Math.max(128, lenB + 32);
    _levPrevRow = new Int32Array(cap);
    _levCurrRow = new Int32Array(cap);
  }

  let prevRow = _levPrevRow;
  let currRow = _levCurrRow;

  for (let j = 0; j <= lenB; j++) {
    prevRow[j] = j;
  }

  for (let i = 1; i <= lenA; i++) {
    currRow[0] = i;
    const charA = a.charCodeAt(i - 1);
    for (let j = 1; j <= lenB; j++) {
      const cost = charA === b.charCodeAt(j - 1) ? 0 : 1;
      const ins = currRow[j - 1] + 1;
      const del = prevRow[j] + 1;
      const sub = prevRow[j - 1] + cost;
      currRow[j] = ins < del ? (ins < sub ? ins : sub) : (del < sub ? del : sub);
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
 * Valid canonical regional food words where an exact 4-5 char Indian term must not fuzzily
 * degrade into unrelated English homographs (e.g. "chai" -> "chain"/"choi", "chira" -> "chia").
 */
const EXACT_REGIONAL_NO_FUZZY_NOISE = new Set<string>([
  "poha", "aval", "chira", "chiura", "chai", "dahi", "curd", "raita", "ghee",
  "roti", "naan", "idli", "dosa", "atta", "besan", "suji", "rava", "jowar", "bajra", "ragi"
]);

/** Minimum compacted query length before matching across adjacent word boundaries. */
export const MIN_COMPACT_COMPOUND_LENGTH = 4;

/** Minimum high-relevance non-fuzzy Tier 1 hits required to skip Tier 2 lookup. */
export const TIER2_SUFFICIENT_STRONG_MATCHES = 15;

/** Small authority tie-breaker favoring Tier 1 within identical match quality tiers. */
const TIER1_MERGE_TIEBREAK_BONUS = 20;

/** Strict shard-loading budgets for Tier 2 noun-to-shard routing. */
const MAX_INDEXED_TIER2_SHARDS = 8;
const MAX_BOUNDED_TIER2_SHARDS = 6;

/** Active when all non-USDA Tier 2 shards, aliases, and India hashes are empty under provenance hold. */
export const FOOD_SEARCH_CONTAINMENT_ACTIVE =
  Object.keys(TIER2_TOKEN_SHARDS).length === 0 && INDIAN_FOOD_HASHES.size === 0;

function fnv1a32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

function isIndianFoodName(normFull: string): boolean {
  return normFull.length > 0 && INDIAN_FOOD_HASHES.has(fnv1a32(normFull));
}

function normalizeIndianPhonetic(token: string): string {
  return token
    .replace(/aa+/g, "a")
    .replace(/ee+/g, "i")
    .replace(/oo+/g, "u")
    .replace(/chh/g, "ch")
    .replace(/bh/g, "b")
    .replace(/ph/g, "f")
    .replace(/kh/g, "k")
    .replace(/gh/g, "g")
    .replace(/th/g, "t")
    .replace(/dh/g, "d")
    .replace(/zh/g, "z");
}

function isFuzzyTokenMatch(qToken: string, fToken: string): boolean {
  const qLen = qToken.length;
  const fLen = fToken.length;
  const effectiveDist = getMaxAllowedDistance(qLen < fLen ? qLen : fLen);
  if (effectiveDist === 0) return false;
  const q0 = qToken.charCodeAt(0);
  const f0 = fToken.charCodeAt(0);
  if (f0 === q0 && Math.abs(fLen - qLen) <= effectiveDist) {
    if (getLevenshteinDistance(qToken, fToken) <= effectiveDist) {
      return true;
    }
  }
  if (qLen >= 5 && fLen >= 5 && Math.abs(fLen - qLen) <= 4) {
    // O(1) initial-letter compatibility check before regex-heavy phonetic normalization
    // (normalizeIndianPhonetic only changes initial char for ph<->f, ee<->i, oo<->u)
    const firstCompat =
      f0 === q0 ||
      (q0 === 102 && f0 === 112) ||
      (q0 === 112 && f0 === 102) ||
      (q0 === 101 && f0 === 105) ||
      (q0 === 105 && f0 === 101) ||
      (q0 === 111 && f0 === 117) ||
      (q0 === 117 && f0 === 111);
    if (!firstCompat) return false;
    const pq = normalizeIndianPhonetic(qToken);
    const pf = normalizeIndianPhonetic(fToken);
    if (pq[0] === pf[0] && Math.abs(pq.length - pf.length) <= 1 && getLevenshteinDistance(pq, pf) <= 1) {
      return true;
    }
  }
  return false;
}

interface CachedFoodText {
  rawName: string;
  rawLower: string;
  normFull: string;
  compactFull: string;
  hasSpace: boolean;
  aliases?: string[];
  isIndian?: boolean;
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
  const aliases = FOOD_ALIASES_MAP[food.name];

  const entry: CachedFoodText = {
    rawName: food.name,
    rawLower,
    normFull,
    compactFull,
    hasSpace: normFull.includes(" "),
    aliases,
    isIndian: isIndianFoodName(normFull)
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

const QUERY_CONTEXT_CACHE = new Map<string, QueryContext>();

function buildQueryContext(query: string): QueryContext {
  const cached = QUERY_CONTEXT_CACHE.get(query);
  if (cached) return cached;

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

  const ctx: QueryContext = {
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
  if (QUERY_CONTEXT_CACHE.size >= 128) {
    const firstKey = QUERY_CONTEXT_CACHE.keys().next().value;
    if (firstKey !== undefined) QUERY_CONTEXT_CACHE.delete(firstKey);
  }
  QUERY_CONTEXT_CACHE.set(query, ctx);
  return ctx;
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

  const ftAliases = ft.aliases;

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
    } else if (isDirect && ftAliases && ftAliases.includes(variant)) {
      exactSynonymMatch = true;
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

    if (
      wordBoundaryPos === -1 &&
      ftAliases &&
      variant.length >= 3 &&
      ftAliases.some(a => a === variant || a.startsWith(variant + " ") || a.includes(" " + variant))
    ) {
      wordBoundaryPos = 1;
    }

    if (!wordPrefixMatch) {
      const wpRe = variantWordPrefixRes[vIdx];
      if (wpRe && (wpRe.test(rawLower) || wpRe.test(normFull))) {
        wordPrefixMatch = true;
      } else if (
        ftAliases &&
        variant.length >= 3 &&
        ftAliases.some(a => a.startsWith(variant) || a.includes(" " + variant))
      ) {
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
    } else if (
      ftAliases &&
      ftAliases.some(a =>
        queryTokens.every(qt =>
          (tokenSynonyms.get(qt) || [qt]).some(
            s => a === s || a.startsWith(s + " ") || a.endsWith(" " + s) || a.includes(" " + s + " ")
          )
        )
      )
    ) {
      multiTokenWholeWords = true;
      if (wordBoundaryPos === -1) wordBoundaryPos = 1;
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
      if (fullWords.some(fToken => isFuzzyTokenMatch(qToken, fToken))) {
        return true;
      }
      if (queryTokens.length === 1 && qToken.length >= 6 && fullWords.length >= 2) {
        const joinedFirstTwo = fullWords[0] + fullWords[1];
        if (
          joinedFirstTwo[0] === qToken[0] &&
          Math.abs(joinedFirstTwo.length - qToken.length) <= 1 &&
          getLevenshteinDistance(qToken, joinedFirstTwo) <= 1
        ) {
          return true;
        }
      }
      return false;
    });
    if (isFuzzy) {
      isFuzzyMatch = true;
    }
  }

  let afterDashClean = "";
  let afterDashExact = false;
  let afterDashSuffix = false;
  const dashIdx = ft.rawLower.indexOf(" - ");
  if (dashIdx !== -1) {
    afterDashClean = normalizeFastLower(ft.rawLower.slice(dashIdx + 3).replace(/\s*\(.*?\)/g, "").trim());
    if (afterDashClean === normQ || (qSingular && afterDashClean === qSingular)) {
      afterDashExact = true;
      exactPrefixMatch = true;
    } else if (
      afterDashClean.endsWith(" " + normQ) ||
      (qSingular && afterDashClean.endsWith(" " + qSingular))
    ) {
      afterDashSuffix = true;
      if (wordBoundaryPos === -1 || wordBoundaryPos > 0) {
        wordBoundaryPos = 0;
      }
    }
  }

  // --- TIERED SCORE ALLOCATION ---
  if (exactCanonicalMatch) {
    score += 930;
  } else if (exactNormalizedMatch) {
    score += 920;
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

  // 2. Length & Complexity Penalty (for brand-only or product-noun searches on "<Brand> - <Product>", score product complexity consistently)
  const leftPart = dashIdx !== -1 ? normalizeFastLower(ft.rawLower.slice(0, dashIdx)) : "";
  const leftCompact = leftPart.replace(/ /g, "");
  const leftMatched =
    leftPart.length > 0 &&
    queryTokens.some(
      qt =>
        leftPart.includes(qt) ||
        (qt.length >= MIN_COMPACT_COMPOUND_LENGTH && leftCompact.includes(qt)) ||
        (tokenSynonyms.get(qt) || []).some(
          s => leftPart.includes(s) || (s.length >= MIN_COMPACT_COMPOUND_LENGTH && !s.includes(" ") && leftCompact.includes(s))
        )
    );
  const rightMatched =
    afterDashClean.length > 0 &&
    queryTokens.some(
      qt =>
        afterDashClean.includes(qt) ||
        (tokenSynonyms.get(qt) || []).some(s => afterDashClean.includes(s))
    );
  const allTokensMatchLeft =
    leftPart.length > 0 &&
    (queryTokens.every(
      qt => leftPart.includes(qt) || (qt.length >= MIN_COMPACT_COMPOUND_LENGTH && leftCompact.includes(qt))
    ) ||
      (queryTokens.length >= 2 &&
        queryTokens.join("").length >= MIN_COMPACT_COMPOUND_LENGTH &&
        leftCompact.includes(queryTokens.join(""))));
  // Only suppress India brand boost when querying the brand itself, not when a product noun happens to share a word in the brand name (e.g. "bar" in "Yoga Bar").
  const isExplicitBrandQuery =
    dashIdx !== -1 &&
    leftMatched &&
    !afterDashExact &&
    !afterDashSuffix &&
    (!rightMatched ||
      allTokensMatchLeft ||
      leftPart === normQ ||
      (ctx.compactQ.length >= MIN_COMPACT_COMPOUND_LENGTH && leftCompact === ctx.compactQ));
  const useProductOnlyComplexity =
    dashIdx !== -1 &&
    afterDashClean.length > 0 &&
    (afterDashExact || afterDashSuffix || !leftMatched || !rightMatched);
  const complexityText = useProductOnlyComplexity ? afterDashClean : cleanName;
  const complexityWords = complexityText ? complexityText.split(" ").filter(Boolean) : [];
  score -= complexityText.length * 0.5;
  if (complexityWords.length > 2) {
    score -= (complexityWords.length - 2) * (useProductOnlyComplexity ? 10 : 20);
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

  // 4b. Prefer base product naming over pack-weight variants when user did not query a weight/count
  if (!/\d/.test(normQ) && /\b\d+(?:\.\d+)?\s*(?:g|gm|gms|grm|gram|grams|kg|ml|ltr|pack|pcs|pc)\b/.test(rawLower)) {
    score -= 20;
  }

  // 5. Core Foundation Category Boost (restrict full boost to genuine unbranded whole/staple/cuisine foods, with mild preference for non-confection Protein/Produce)
  const catLow = (food.category || "").toLowerCase();
  const isBrandedDashItem = dashIdx !== -1;
  const isCoreCat =
    CORE_CATEGORIES.has(catLow) ||
    catLow === "protein" ||
    catLow === "dairy" ||
    catLow === "carbs" ||
    catLow === "fruits" ||
    catLow === "vegetables";
  const isConfectionMisclass =
    /\b(?:cookie|cookies|chocolate|chocolates|cream|mousse|candy|candies|truffle|truffles|icecream|ice cream|brownie|wafer|wafers)\b/.test(
      rawLower
    );
  const isWholeOrCuisineItem =
    catLow === "indian" ||
    catLow === "fruits" ||
    catLow === "vegetables" ||
    (foodWords.length <= 2 && !isConfectionMisclass);
  if (!isBrandedDashItem && isCoreCat && isWholeOrCuisineItem) {
    score += 60;
  } else if (
    isBrandedDashItem &&
    !isConfectionMisclass &&
    (catLow === "protein" || catLow === "indian" || catLow === "fruits" || catLow === "vegetables")
  ) {
    score += 20;
  }

  // 6. Single Foundational Food Query Boost
  if (normQ === "rice" || normQ === "chawal") {
    if (
      cleanName === "white rice" ||
      cleanName === "brown rice" ||
      cleanName === "basmati rice" ||
      cleanName === "rice" ||
      cleanName === "rice white long grain" ||
      cleanName === "rice brown long grain"
    ) {
      score += 220;
    } else if (cleanName === "boiled rice" || cleanName === "steamed rice") {
      score += 180;
    }
  }
  if (normQ === "egg" || normQ === "eggs" || normQ === "anda") {
    if (cleanName === "eggs" || cleanName === "egg" || cleanName === "boiled egg whites" || cleanName === "boiled eggs") {
      score += 200;
    }
  }
  if (normQ === "banana") {
    if (cleanName === "banana") {
      score += 200;
    }
  }
  if (normQ === "paneer" || normQ === "panner") {
    if (cleanName === "paneer") {
      score += 200;
    }
  }
  if (normQ === "milk") {
    if (cleanName === "milk") {
      score += 200;
    }
  }
  if (normQ === "oats" || normQ === "oat") {
    if (
      cleanName === "oats" ||
      cleanName === "oatmeal" ||
      cleanName === "oats whole grain rolled" ||
      cleanName === "oats whole grain steel cut"
    ) {
      score += 200;
    }
  }
  if (normQ === "chicken breast") {
    if (
      cleanName === "chicken breast" ||
      cleanName === "chicken breast boneless" ||
      cleanName === "chicken broiler or fryers breast"
    ) {
      score += 200;
    }
  }
  if (normQ === "pizza" || normQ === "piza" || normQ === "pizaa") {
    if (cleanName === "pizza") {
      score += 150;
    }
  }
  if (normQ === "biryani" || normQ === "biriyani" || normQ === "briyani") {
    if (cleanName === "biryani" || cleanName.includes("biryani")) {
      score += 150;
    }
  }
  if (normQ === "chai") {
    if (cleanName.includes("masala chai") || cleanName.includes("adrak") || cleanName.includes("elaichi chai")) {
      score += 180;
    }
  }
  if (normQ === "dahi" || normQ === "curd") {
    if (/\byogurt\b/.test(cleanName) && /\bplain\b/.test(rawLower)) {
      score += 160;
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

  // India-origin relevance signal vs foreign OFF packaged noise (only differentiate when not explicitly queried by brand name, keeping all SKUs of an Indian brand on equal footing)
  if (ft.isIndian && !isExplicitBrandQuery) {
    if (isStrongMatch) {
      score += isBrandedDashItem ? 105 : 45;
    } else if (isPrefixOrStrong) {
      score += isBrandedDashItem ? 85 : 35;
    } else {
      score += 35;
    }
  } else if (!ft.isIndian && isBrandedDashItem && !isExplicitBrandQuery && !exactCanonicalMatch && !exactNormalizedMatch) {
    score -= 60;
  }

  // Boost exact product noun matches formatted as "<Brand> - <Exact Product>" ahead of multi-ingredient recipes
  if (afterDashExact) {
    score += 75;
  } else if (afterDashSuffix) {
    score += 65;
  }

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

function getPackCorpDedupKey(normFull: string): string {
  if (!normFull) return "";
  return normFull
    .replace(/^(?:inc|ltd)\s+/, "")
    .replace(/\bpack\s+of\s+\d+\b/g, "")
    .replace(/\b\d+(?:\.\d+)?\s*(?:g|gm|gms|grm|gram|grams|kg|ml|l|ltr|pcs|pc)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function toTrailingSingularKey(key: string): string {
  const parts = key.split(" ");
  if (parts.length > 0) {
    const last = parts[parts.length - 1];
    if (last.length > 3 && last.endsWith("s") && !last.endsWith("ss")) {
      parts[parts.length - 1] = last.slice(0, -1);
      return parts.join(" ");
    }
  }
  return key;
}

const STANDALONE_PACK_NUM_RE = /\s+(?:10|15|20|25|30|40|50|75|80|90|100|150|200|250|400|500)$/;

function isPackVariantCompatible(a: NIFood, b: NIFood): boolean {
  const maxCal = Math.max(a.cal, b.cal);
  if (Math.abs(a.cal - b.cal) > Math.max(15, 0.05 * maxCal)) return false;
  if (Math.abs(a.pro - b.pro) > 2) return false;
  return true;
}

function isPluralTwinCompatible(a: NIFood, b: NIFood): boolean {
  // Fold singular/plural twins only when macros are virtually identical and dash-structure matches
  if (a.name.includes(" - ") !== b.name.includes(" - ")) return false;
  return (
    Math.abs(a.cal - b.cal) <= 3 &&
    Math.abs(a.pro - b.pro) <= 0.5 &&
    Math.abs(a.carb - b.carb) <= 1 &&
    Math.abs(a.fat - b.fat) <= 0.5
  );
}

function selectTopUniqueFoods(
  ranked: Array<{ food: NIFood }>,
  maxResults: number,
  foldCosmeticVariants: boolean
): NIFood[] {
  const result: NIFood[] = [];
  const seenNorm = new Set<string>();
  const keptByPackKey = new Map<string, NIFood[]>();
  const keptBySingularKey = new Map<string, NIFood[]>();

  for (const item of ranked) {
    const norm = getFoodText(item.food).normFull;
    if (norm && seenNorm.has(norm)) continue;

    if (foldCosmeticVariants && norm) {
      const packKey = getPackCorpDedupKey(norm);
      const packTrimmed = packKey.replace(STANDALONE_PACK_NUM_RE, "").trim();
      const packCandidates =
        keptByPackKey.get(packKey) || (packTrimmed !== packKey ? keptByPackKey.get(packTrimmed) : undefined);
      if (packCandidates && packCandidates.some(kept => isPackVariantCompatible(kept, item.food))) {
        continue;
      }

      const singKey = toTrailingSingularKey(packKey);
      const pluralCandidates = keptBySingularKey.get(singKey);
      if (pluralCandidates && pluralCandidates.some(kept => isPluralTwinCompatible(kept, item.food))) {
        continue;
      }

      if (packKey) {
        const list = keptByPackKey.get(packKey) || [];
        list.push(item.food);
        keptByPackKey.set(packKey, list);
      }
      if (singKey) {
        const sList = keptBySingularKey.get(singKey) || [];
        sList.push(item.food);
        keptBySingularKey.set(singKey, sList);
      }
    }

    if (norm) seenNorm.add(norm);
    result.push(item.food);
    if (result.length >= maxResults) break;
  }

  return result;
}

function searchFoodsInternal(
  query: string,
  database: NIFood[],
  debouncedQuery: string,
  maxResults: number
): NIFood[] {
  if (!query || query.trim().length < 2) return [];

  const ctx = buildQueryContext(query);
  const { rawQ, normQ, qSingular, searchTerms, queryTokens, tokenSynonyms } = ctx;

  // 1. ULTRA-FAST SUBSTRING, SYNONYM & COMPACT WORD-BOUNDARY PRE-FILTER PASS
  const entries = getDatabaseTextEntries(database);
  const isEggQuery = normQ === "egg" || normQ === "eggs" || qSingular === "egg";
  const strictEggGuard = normQ === "egg" || normQ === "eggs";
  const isFlattenedRiceQuery =
    /\b(?:poha|beaten rice|rice flakes|aval|chira|chiura)\b/.test(normQ) &&
    !/groundcherr|cape|gooseberr/.test(normQ);
  const isDahiQuery = normQ === "dahi";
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
    // Negative guard: Indian flattened-rice terms ("poha", "beaten rice", "rice flakes", "aval", "chira", "chiura")
    // must not match USDA Hawaiian fruit "Groundcherries (cape-gooseberries or poha) (raw)"
    if (isFlattenedRiceQuery && rawLower.includes("groundcherr")) {
      continue;
    }
    // Negative guard: "dahi" queries must not return tofu ("soybean curd"), cottage cheese curd, or candy/pretzel items
    if (
      isDahiQuery &&
      (rawLower.includes("soybean curd") ||
        rawLower.includes("cottage cheese") ||
        rawLower.includes("pretzel") ||
        rawLower.includes("parfait") ||
        rawLower.includes("frozen"))
    ) {
      continue;
    }
    // Negative guard: "chai" must not substring-match "chain" (e.g. "Fast Food Pizza Chain")
    if (normQ === "chai" && !/\bchai\b/.test(ft.normFull)) {
      continue;
    }

    // Fast direct substring / short-token & authoritative-alias pass
    let hit = false;
    for (let i = 0; i < searchTerms.length; i++) {
      const term = searchTerms[i];
      if (matchesShortOrSubstringTerm(ft, term, queryHasPunct, isMultiToken)) {
        hit = true;
        break;
      }
    }

    if (!hit && ft.aliases) {
      for (let i = 0; i < searchTerms.length; i++) {
        const term = searchTerms[i];
        if (
          term.length >= 3 &&
          ft.aliases.some(a => a === term || a.startsWith(term + " ") || a.endsWith(" " + term) || a.includes(" " + term + " "))
        ) {
          hit = true;
          break;
        }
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

    // Multi-token match (supports normalized apostrophes, authoritative aliases, and compact brand tokens >= 4 chars)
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

      if (!hit && ft.aliases) {
        if (
          ft.aliases.some(a =>
            tokenLists.every(syns =>
              syns.some(s =>
                s.length <= 2
                  ? a === s || a.startsWith(s + " ") || a.endsWith(" " + s) || a.includes(" " + s + " ")
                  : a.includes(s)
              )
            )
          )
        ) {
          hit = true;
        }
      }
    }

    if (hit) {
      matches.push(food);
    }
  }

  // 2. CONTROLLED FUZZY & TRANSLITERATION FALLBACK (prefiltered before Levenshtein; runs on < 5 hits)
  if (matches.length < 5 && normQ.length >= 4 && debouncedQuery === query && !EXACT_REGIONAL_NO_FUZZY_NOISE.has(normQ)) {
    const seenMatches = new Set<NIFood>(matches);
    const fuzzyMatches: NIFood[] = [];
    const blockVeggieForEgg = normQ === "egg" || normQ === "eggs" || qSingular === "egg";

    for (let idx = 0; idx < database.length; idx++) {
      const f = database[idx];
      if (seenMatches.has(f)) continue;
      const ft = entries[idx] || getFoodText(f);
      if (blockVeggieForEgg && ft.rawLower.includes("veggie")) {
        continue;
      }
      if (isFlattenedRiceQuery && ft.rawLower.includes("groundcherr")) {
        continue;
      }
      if (
        isDahiQuery &&
        (ft.rawLower.includes("soybean curd") ||
          ft.rawLower.includes("cottage cheese") ||
          ft.rawLower.includes("pretzel") ||
          ft.rawLower.includes("parfait") ||
          ft.rawLower.includes("frozen"))
      ) {
        continue;
      }

      const foodTokens = getFullWords(ft);
      let exactOrSynMatched = 0;
      const unmatchedTokens: string[] = [];

      for (let qi = 0; qi < queryTokens.length; qi++) {
        const qToken = queryTokens[qi];
        const syns = tokenSynonyms.get(qToken) || [qToken];
        let matchedDirect = false;
        for (let fi = 0; fi < foodTokens.length && !matchedDirect; fi++) {
          const fToken = foodTokens[fi];
          for (let si = 0; si < syns.length; si++) {
            const s = syns[si];
            if (s.length <= 2 ? fToken === s : fToken.startsWith(s)) {
              matchedDirect = true;
              break;
            }
          }
        }
        if (matchedDirect) {
          exactOrSynMatched++;
        } else {
          unmatchedTokens.push(qToken);
        }
      }

      // Multi-token fast reject: skip Levenshtein completely if ZERO tokens had a direct/prefix match
      if (queryTokens.length > 1 && exactOrSynMatched === 0) {
        continue;
      }

      let allFuzzyOk = true;
      for (let ui = 0; ui < unmatchedTokens.length; ui++) {
        const qToken = unmatchedTokens[ui];
        const qMaxDist = getMaxAllowedDistance(qToken.length);
        if (qMaxDist === 0) {
          allFuzzyOk = false;
          break;
        }

        let tokenHit = false;
        for (let fi = 0; fi < foodTokens.length; fi++) {
          if (isFuzzyTokenMatch(qToken, foodTokens[fi])) {
            tokenHit = true;
            break;
          }
        }

        if (!tokenHit && queryTokens.length === 1 && qToken.length >= 6 && foodTokens.length >= 2) {
          const joinedFirstTwo = foodTokens[0] + foodTokens[1];
          if (
            joinedFirstTwo[0] === qToken[0] &&
            Math.abs(joinedFirstTwo.length - qToken.length) <= 1 &&
            getLevenshteinDistance(qToken, joinedFirstTwo) <= 1
          ) {
            tokenHit = true;
          }
        }

        if (!tokenHit) {
          allFuzzyOk = false;
          break;
        }
      }

      if (allFuzzyOk) {
        fuzzyMatches.push(f);
      }
    }

    if (fuzzyMatches.length > 0) {
      matches = matches.concat(fuzzyMatches);
    }
  }

  // 3. TIERED DETERMINISTIC RANKING ENGINE
  const scored = matches.map(f => scoreFoodCandidate(f, ctx));
  applyBareBrandDemotion(scored);

  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.food.name.localeCompare(b.food.name);
  });

  // When pulling a larger Tier 2 pool (>40), defer cosmetic folding until mergeAndDeduplicateFoods
  return selectTopUniqueFoods(scored, maxResults, maxResults <= 40);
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
  return searchFoodsInternal(query, database, debouncedQuery, 40);
}

function applyBareBrandDemotion<T extends { food: NIFood }>(
  items: Array<T & { score?: number; combinedScore?: number }>
): void {
  const leftCounts = new Map<string, number>();
  const leftCompactCounts = new Map<string, number>();
  const dashPairs: Array<{ left: string; leftCompact: string; right: string; rightCompact: string }> = [];

  for (const item of items) {
    const dashIdx = item.food.name.indexOf(" - ");
    if (dashIdx === -1) continue;

    const leftStem = normalizeSearchText(item.food.name.slice(0, dashIdx));
    const rightStem = normalizeSearchText(item.food.name.slice(dashIdx + 3).replace(/\s*\(.*?\)/g, ""));
    const leftCompact = leftStem.replace(/ /g, "");
    const rightCompact = rightStem.replace(/ /g, "");

    if (leftStem) {
      leftCounts.set(leftStem, (leftCounts.get(leftStem) || 0) + 1);
      if (leftStem.endsWith("s") && leftStem.length > 3) {
        const sing = leftStem.slice(0, -1);
        leftCounts.set(sing, (leftCounts.get(sing) || 0) + 1);
      }
      if (leftCompact) {
        leftCompactCounts.set(leftCompact, (leftCompactCounts.get(leftCompact) || 0) + 1);
      }
    }
    if (rightStem && rightStem !== leftStem) {
      dashPairs.push({ left: leftStem, leftCompact, right: rightStem, rightCompact });
    }
  }

  if (leftCounts.size === 0) return;

  const rightProductCounts = new Map<string, number>();
  const rightCompactProductCounts = new Map<string, number>();
  for (const pair of dashPairs) {
    for (const stem of leftCounts.keys()) {
      if (pair.right === stem || pair.right.endsWith(" " + stem)) {
        rightProductCounts.set(stem, (rightProductCounts.get(stem) || 0) + 1);
      }
    }
    for (const cStem of leftCompactCounts.keys()) {
      if (pair.rightCompact === cStem || pair.right.endsWith(" " + cStem)) {
        rightCompactProductCounts.set(cStem, (rightCompactProductCounts.get(cStem) || 0) + 1);
      }
    }
  }

  for (const item of items) {
    if (item.food.name.includes(" - ")) continue;
    const norm = getFoodText(item.food).normFull;
    const compact = getFoodText(item.food).compactFull;
    const lc = leftCounts.get(norm) || 0;
    const rc = rightProductCounts.get(norm) || 0;
    const clc = leftCompactCounts.get(compact) || 0;
    const crc = rightCompactProductCounts.get(compact) || 0;
    if ((lc >= 2 && lc > rc * 2) || (clc >= 3 && clc > crc * 2)) {
      if (item.score !== undefined) item.score -= 300;
      if (item.combinedScore !== undefined) item.combinedScore -= 300;
    }
  }
}

function countStrongTier1Matches(query: string, tier1Results: NIFood[]): number {
  const ctx = buildQueryContext(query);
  let strongCount = 0;

  for (const food of tier1Results) {
    if (food.category === "Fast Food / Rest.") continue;
    if (scoreFoodCandidate(food, ctx).isStrongMatch) {
      strongCount++;
    }
  }
  return strongCount;
}

function getExpandedQueryTerms(query: string): {
  rawQ: string;
  normQ: string;
  compactQ: string;
  tokens: string[];
  expandedTerms: string[];
  tokenGroups: string[][];
  synonymPhraseGroups: string[][];
} {
  const rawQ = query.trim().toLowerCase();
  const normQ = normalizeSearchText(rawQ);
  const compactQ = compactSearchText(rawQ);
  const tokens = normQ.split(/\s+/).filter(Boolean);
  const expanded = new Set<string>();
  const tokenGroups: string[][] = [];
  const synonymPhraseGroups: string[][] = [];

  for (const t of tokens) {
    const group = new Set<string>([t]);
    expanded.add(t);
    if (GLOBAL_SYNONYM_MAP[t]) {
      for (const syn of GLOBAL_SYNONYM_MAP[t]) {
        const clean = normalizeSearchText(syn);
        const synWords = clean.split(/\s+/).filter(Boolean);
        if (synWords.length > 1) {
          synonymPhraseGroups.push(synWords);
        }
        for (const sw of synWords) {
          group.add(sw);
          expanded.add(sw);
        }
      }
    }
    tokenGroups.push(Array.from(group));
  }

  for (const fullKey of [rawQ, normQ]) {
    if (GLOBAL_SYNONYM_MAP[fullKey]) {
      for (const syn of GLOBAL_SYNONYM_MAP[fullKey]) {
        const clean = normalizeSearchText(syn);
        const synWords = clean.split(/\s+/).filter(Boolean);
        if (synWords.length > 1) {
          synonymPhraseGroups.push(synWords);
        }
        for (const sw of synWords) {
          expanded.add(sw);
        }
      }
    }
  }

  return { rawQ, normQ, compactQ, tokens, expandedTerms: Array.from(expanded), tokenGroups, synonymPhraseGroups };
}

function hasIndexedIndiaTier2Route(query: string): boolean {
  const { expandedTerms } = getExpandedQueryTerms(query);
  return expandedTerms.some(term => term.length >= 3 && Object.prototype.hasOwnProperty.call(TIER2_TOKEN_SHARDS, term));
}

function collectIndexedTier2Prefixes(query: string, limit: number): string[] {
  const { rawQ, normQ, compactQ, tokens, expandedTerms, tokenGroups, synonymPhraseGroups } =
    getExpandedQueryTerms(query);
  const ordered = new Set<string>();

  // Score indexed cross-shard hits per token group AND multi-word synonym phrases so indexed India routes run first
  const shardScore = new Map<string, number>();
  const perGroupLists: string[][] = [];

  const scoreWordGroups = [...tokenGroups];
  if (tokens.length > 1 && GLOBAL_SYNONYM_MAP[normQ]) {
    const phraseSingleWords = new Set<string>();
    for (const syn of GLOBAL_SYNONYM_MAP[normQ]) {
      const words = normalizeSearchText(syn).split(/\s+/).filter(Boolean);
      if (words.length === 1) phraseSingleWords.add(words[0]);
    }
    if (phraseSingleWords.size > 0) {
      scoreWordGroups.push(Array.from(phraseSingleWords));
    }
  }

  for (const group of scoreWordGroups) {
    const groupShards: string[] = [];
    const seenGroup = new Set<string>();
    for (const term of group) {
      const list = TIER2_TOKEN_SHARDS[term];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const sh = list[i];
        if (!seenGroup.has(sh)) {
          seenGroup.add(sh);
          groupShards.push(sh);
        }
      }
    }
    for (let i = 0; i < groupShards.length; i++) {
      const sh = groupShards[i];
      shardScore.set(sh, (shardScore.get(sh) || 0) + 100 - i);
    }
    if (groupShards.length > 0) {
      perGroupLists.push(groupShards);
    }
  }

  // Track intersections within multi-word synonym expansions (e.g. "twt" -> "the whole truth", "kakrol" -> "spiny gourd")
  const phraseIntersectionScore = new Map<string, number>();
  for (const words of synonymPhraseGroups) {
    if (words.length < 2) continue;
    const phraseShards = new Map<string, number>();
    for (const w of words) {
      const list = TIER2_TOKEN_SHARDS[w];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const sh = list[i];
        phraseShards.set(sh, (phraseShards.get(sh) || 0) + 100 - i);
      }
    }
    for (const [sh, sc] of phraseShards.entries()) {
      if (sc >= 150) {
        phraseIntersectionScore.set(sh, Math.max(phraseIntersectionScore.get(sh) || 0, sc));
      }
    }
  }

  // 1. Prioritise multi-token intersections FIRST (and multi-word synonym intersections)
  let hasIntersection = false;
  if (perGroupLists.length > 1 || phraseIntersectionScore.size > 0) {
    const combinedIntersect = new Map<string, number>();
    for (const [sh, sc] of shardScore.entries()) {
      if (perGroupLists.length > 1 && sc >= 150) {
        combinedIntersect.set(sh, sc);
      }
    }
    for (const [sh, sc] of phraseIntersectionScore.entries()) {
      combinedIntersect.set(sh, Math.max(combinedIntersect.get(sh) || 0, sc));
    }
    const intersecting = Array.from(combinedIntersect.entries()).sort((a, b) => b[1] - a[1]);
    if (intersecting.length > 0) {
      hasIntersection = true;
    }
    for (const [sh] of intersecting) {
      if (ordered.size >= limit) break;
      ordered.add(sh);
    }
  }

  // 2. For single-group / non-indexed queries (e.g. typos like "pintolla", or unindexed "tinda"/"arbi"), preserve 1 slot for direct prefix compactQ[:2]
  const directPrefix = compactQ.length >= 2 ? compactQ.slice(0, 2) : "";
  const exactTokenIndexed = normQ.length >= 3 && Object.prototype.hasOwnProperty.call(TIER2_TOKEN_SHARDS, normQ);
  const reserveDirectSlot = !hasIntersection && !exactTokenIndexed && directPrefix.length >= 2 ? 1 : 0;
  const indexedBudget = Math.max(0, limit - reserveDirectSlot);

  const maxDepth = perGroupLists.reduce((m, l) => Math.max(m, l.length), 0);
  for (let depth = 0; depth < maxDepth && ordered.size < indexedBudget; depth++) {
    for (let g = 0; g < perGroupLists.length && ordered.size < indexedBudget; g++) {
      const sh = perGroupLists[g][depth];
      if (sh) ordered.add(sh);
    }
  }

  // 3. Backfill remaining slots with direct query prefix, raw token prefixes, then expanded synonym prefixes
  if (directPrefix && ordered.size < limit) {
    ordered.add(directPrefix);
  }
  for (const t of tokens) {
    if (ordered.size >= limit) break;
    if (t.length >= 2) ordered.add(t.slice(0, 2));
  }
  for (const term of expandedTerms) {
    if (ordered.size >= limit) break;
    if (term.length >= 2) ordered.add(term.slice(0, 2));
  }
  for (const fullKey of [rawQ, normQ]) {
    if (ordered.size >= limit) break;
    if (GLOBAL_SYNONYM_MAP[fullKey]) {
      for (const syn of GLOBAL_SYNONYM_MAP[fullKey]) {
        if (ordered.size >= limit) break;
        const cs = normalizeSearchText(syn).replace(/\s+/g, "");
        if (cs.length >= 2) ordered.add(cs.slice(0, 2));
      }
    }
  }

  return Array.from(ordered).slice(0, limit);
}

/**
 * Shared relevance-aware gate deciding whether Tier 2 shards must be consulted.
 * Fuzzy, incidental, or Fast Food / Rest. saturated Tier 1 hits must never block Tier 2 lookup,
 * and saturated Tier 1 queries still unlock bounded Tier 2 discovery when Indian indexed routes exist.
 */
export function shouldQueryTier2(
  query: string,
  tier1Results: NIFood[],
  _debouncedQuery = query
): boolean {
  if (!query || query.trim().length < 2) return false;

  const strongCount = countStrongTier1Matches(query, tier1Results);
  if (strongCount < TIER2_SUFFICIENT_STRONG_MATCHES) {
    return true;
  }

  return hasIndexedIndiaTier2Route(query);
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
    if (norm && seenNormNames.has(norm)) continue;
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

  applyBareBrandDemotion(reranked);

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

  return selectTopUniqueFoods(finalPool, 40, true);
}

/**
 * Asynchronously searches the tiered database:
 * 1. Synchronously searches Tier 1 Core (~15,000 records).
 * 2. Consults bounded indexed Tier 2 noun-to-shard routes (capped at 6 shards when Tier 1 is saturated, 8 otherwise).
 * 3. Re-ranks unique merged results so exact Tier 2 brand matches beat fuzzy Tier 1 noise while keeping Tier 1 duplicates authoritative.
 */
export async function searchFoodsAsync(
  query: string,
  debouncedQuery = query
): Promise<NIFood[]> {
  const tier1Results = searchFoods(query, NI_CORE_DATABASE, debouncedQuery);
  let merged = tier1Results;

  if (!FOOD_SEARCH_CONTAINMENT_ACTIVE && shouldQueryTier2(query, tier1Results, debouncedQuery)) {
    const strongCount = countStrongTier1Matches(query, tier1Results);
    const shardBudget =
      strongCount >= TIER2_SUFFICIENT_STRONG_MATCHES ? MAX_BOUNDED_TIER2_SHARDS : MAX_INDEXED_TIER2_SHARDS;
    const tokenPrefixes = collectIndexedTier2Prefixes(query, shardBudget);

    try {
      const shardCandidates = await loadTier2ForTokens(tokenPrefixes);
      if (shardCandidates && shardCandidates.length > 0) {
        const tier2Results = searchFoodsInternal(query, shardCandidates, debouncedQuery, 160);
        merged = mergeAndDeduplicateFoods(tier1Results, tier2Results, query);
      }
    } catch (err) {
      console.error("Error performing on-demand tiered food search:", err);
    }
  }

  if (query && query.trim().length >= 2 && isNativeFoodDbAvailable()) {
    const nativeResults = await searchTier2NativeFoods(query, 40);
    if (nativeResults.length > 0) {
      merged = mergeAndDeduplicateFoods(merged, nativeResults, query);
    }
  }

  return merged;
}
