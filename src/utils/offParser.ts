/**
 * offParser — turns an OpenFoodFacts API response into Vaelor's internal
 * nutrition shape, and gates it against physically implausible data.
 *
 * Extracted from ProgressScreen.tsx on 2026-08-05 after a real incident: OFF
 * returns missing fields as `""` or `null` on some entries rather than
 * omitting them, and `Number("")` / `Number(null)` both evaluate to `0` with
 * `isNaN(0) === false` — so the old parser silently treated an absent field as
 * a present, valid zero. A scan that hit this cached "0 0 0" to Firestore, and
 * every subsequent scan of the same barcode (by anyone) served the corrupted
 * entry from cache. `isValidNum` below is the fix: it rejects `""`/`null`
 * before the `Number()` coercion has a chance to launder them into a zero.
 *
 * No dependency on `./firebase` on purpose. `BARCODE_CACHE_SCHEMA_VERSION` is
 * a `firebase.ts` export, but that module calls `initializeApp()` at import
 * time — pulling it into this file would drag Firebase initialization into
 * every test that imports a pure parser. `parseOFFProduct` takes the schema
 * version as a parameter instead; the caller (ProgressScreen.tsx) supplies
 * `BARCODE_CACHE_SCHEMA_VERSION` from firebase.ts.
 *
 * LICENSE & COMPLIANCE REQUIREMENT (ODbL 1.0 / DbCL 1.0):
 * Open Food Facts API responses are licensed under ODbL 1.0 / DbCL 1.0.
 * Before disabling `OFF_BARCODE_RUNTIME_CONTAINMENT` in
 * `BarcodeScannerWorkspace.tsx` (or surfacing any OFF-derived data to users),
 * visible Open Food Facts attribution, an ODbL 1.0 license link, and
 * Share-Alike compliance review MUST be added to both the food/barcode UI and
 * Legal/About screens (see docs/legal/data-sources.md).
 */

export interface OFFProduct {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSizeGrams: number;
  servingSizeDisplay: string;
  hasCalories: boolean;
  hasProtein: boolean;
  hasCarbs: boolean;
  hasFat: boolean;
  hasServingSize: boolean;
  nutritionUnavailable: boolean;
  schemaVersion: number;
}

const KJ_PER_KCAL = 4.184;

export function cleanServingDisplay(raw: string): string {
  if (!raw) return "";
  return String(raw)
    .replace(/[\uFFFD\u00C5\u00C2\u00C3ï½]/g, "")
    .replace(/[ÅÂÃï½]/g, "")
    .replace(/[^\x20-\x7E\u00A0-\u024F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolve OFF's generic `energy` / `energy_100g` field to kcal, honouring the
 * sibling `energy_unit` rather than assuming kJ. Unknown/missing units fall back
 * to kJ, which is OFF's default denomination.
 */
const fromEnergyField = (value: any, unit: any): number => {
  const n = Number(value);
  if (isNaN(n)) return 0;
  const u = String(unit ?? "").trim().toLowerCase();
  if (u === "kcal") return Math.round(n);
  return Math.round(n / KJ_PER_KCAL);
};

// Physical limits on a per-100g basis, each carrying enough headroom for the
// rounding real labels show. Pure fat is ~900 kcal/100g and no macro can exceed
// 100g within 100g of product, but ghee legitimately reports 99.5g fat (summing
// to 100.5g) and oil converted from kJ lands a few kcal either side of 900 — so
// the bounds sit just above the physical maximum, not on it.
//
// Duplicated (not imported) into storageSync.ts's own portion caps — see that
// file's comment for why a leaf module loaded at boot doesn't import this one.
export const MAX_KCAL_PER_100G = 950;
export const MAX_MACRO_GRAMS_PER_100G = 101;
const MAX_MACRO_SUM_PER_100G = 105;

// Energy can never fall far below what fat and protein alone yield (9 and 4
// kcal/g). Fibre and polyols only ever discount *carbs*, and alcohol only ever
// adds energy, so this floor has no legitimate exception — unlike a two-sided
// Atwater check, which rejects real cream liqueurs (alcohol contributes calories
// the formula doesn't model) and real high-fibre cereals.
const ENERGY_FLOOR_FACTOR = 0.8;
// The matching upper guard is deliberately loose: it exists only to catch macros
// that plainly don't belong to their calorie figure (per-serving macros stored
// against per-100g energy). Measured against real OFF data, alcoholic products
// peak around 1.4x their Atwater estimate, so 3x flags corruption without
// touching them.
const ENERGY_CEILING_RATIO = 3;
const ENERGY_CHECK_MIN_KCAL = 50;

/**
 * Reject per-100g nutrition that cannot describe a real food. A wrong macro that
 * looks plausible is worse than a blank one — it silently corrupts the day's
 * totals — so anything failing these checks is surfaced as "unavailable" rather
 * than displayed.
 *
 * Tuned against a 135-product sample drawn from the categories most likely to
 * trip it (oils, ghee, protein isolate, cream liqueurs, beer, high-fibre
 * cereals): it rejects nothing legitimate there, while catching live entries
 * such as a cocoa listed at 4843 kcal/100g and a whey isolate claiming 300g of
 * protein per 100g.
 */
export const isNutritionPlausible = (n: {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  hasCalories: boolean;
  hasProtein: boolean;
  hasCarbs: boolean;
  hasFat: boolean;
}): boolean => {
  const present = [
    [n.hasCalories, n.calories],
    [n.hasProtein, n.protein],
    [n.hasCarbs, n.carbs],
    [n.hasFat, n.fat]
  ] as const;
  for (const [has, value] of present) {
    if (has && (!isFinite(value) || value < 0)) return false;
  }

  if (n.hasCalories && n.calories > MAX_KCAL_PER_100G) return false;

  const macros = [
    [n.hasProtein, n.protein],
    [n.hasCarbs, n.carbs],
    [n.hasFat, n.fat]
  ] as const;
  for (const [has, value] of macros) {
    if (has && value > MAX_MACRO_GRAMS_PER_100G) return false;
  }

  const macroSum =
    (n.hasProtein ? n.protein : 0) +
    (n.hasCarbs ? n.carbs : 0) +
    (n.hasFat ? n.fat : 0);
  if (macroSum > MAX_MACRO_SUM_PER_100G) return false;

  // Energy floor — needs only fat and protein, so it still applies to the many
  // OFF entries that are missing a carbs figure.
  if (n.hasCalories && n.hasFat && n.hasProtein) {
    const floor = (9 * n.fat + 4 * n.protein) * ENERGY_FLOOR_FACTOR;
    if (n.calories < floor) return false;
  }

  // Energy ceiling — requires the full macro set, since a missing field would
  // understate the estimate and fire this spuriously.
  if (n.hasCalories && n.hasProtein && n.hasCarbs && n.hasFat) {
    const expected = 4 * n.protein + 4 * n.carbs + 9 * n.fat;
    if (
      expected >= ENERGY_CHECK_MIN_KCAL &&
      n.calories > expected * ENERGY_CEILING_RATIO
    ) {
      return false;
    }
  }

  return true;
};

/**
 * `undefined`/`null`/`""` are all "missing"; everything else must coerce to a
 * real number. THIS is the line the whole file exists to protect: `Number("")`
 * and `Number(null)` are both `0`, and `isNaN(0)` is `false`, so without the
 * explicit `!== ""` / `!== null` checks a blank OFF field reads as a present,
 * valid zero rather than as absent.
 */
const isValidNum = (v: any): boolean =>
  v !== undefined && v !== null && v !== "" && !isNaN(Number(v));

export function parseOFFProduct(data: any, schemaVersion: number): OFFProduct | null {
  if (!data || data.status !== 1 || !data.product) return null;
  const p = data.product;

  let name = p.product_name_en || p.product_name || p.generic_name || "Unknown Product";
  const brand = p.brands;
  if (brand && !name.toLowerCase().includes(brand.toLowerCase())) {
    name = `${brand} - ${name}`;
  }

  const nut = p.nutriments || {};

  if (import.meta.env.DEV) {
    console.log("Raw nutriments payload for " + name + ":", JSON.stringify(nut));
  }

  let calories = 0;
  if (isValidNum(nut["energy-kcal_100g"])) {
    calories = Number(nut["energy-kcal_100g"]);
  } else if (isValidNum(nut["energy-kcal"])) {
    calories = Number(nut["energy-kcal"]);
  } else if (isValidNum(nut["energy_100g"])) {
    // The generic `energy` field carries whatever unit `energy_unit` names — it
    // is kJ on most EU entries but kcal on many US ones. Converting blind meant
    // kcal-denominated products were divided by 4.184 anyway and rendered at
    // roughly a quarter of their real calories.
    calories = fromEnergyField(nut["energy_100g"], nut["energy_unit"]);
  } else if (isValidNum(nut["energy"])) {
    calories = fromEnergyField(nut["energy"], nut["energy_unit"]);
  } else if (isValidNum(nut["energy-kj_100g"])) {
    calories = Math.round(Number(nut["energy-kj_100g"]) / KJ_PER_KCAL);
  } else if (isValidNum(nut["energy-kj"])) {
    calories = Math.round(Number(nut["energy-kj"]) / KJ_PER_KCAL);
  }

  const parseMacro = (v1: any, v2: any) => {
    if (isValidNum(v1)) return Number(v1);
    if (isValidNum(v2)) return Number(v2);
    return 0;
  };

  const protein = parseMacro(nut["proteins_100g"], nut["proteins"]);
  const carbs = parseMacro(nut["carbohydrates_100g"], nut["carbohydrates"]);
  const fat = parseMacro(nut["fat_100g"], nut["fat"]);

  // Track availability per field — OFF entries are frequently incomplete,
  // so a missing field must render as "—", not a fabricated 0.
  const hasCalories = isValidNum(nut["energy-kcal_100g"]) ||
                       isValidNum(nut["energy-kcal"]) ||
                       isValidNum(nut["energy_100g"]) ||
                       isValidNum(nut["energy"]) ||
                       isValidNum(nut["energy-kj_100g"]) ||
                       isValidNum(nut["energy-kj"]);
  const hasProtein = isValidNum(nut["proteins_100g"]) || isValidNum(nut["proteins"]);
  const hasCarbs = isValidNum(nut["carbohydrates_100g"]) || isValidNum(nut["carbohydrates"]);
  const hasFat = isValidNum(nut["fat_100g"]) || isValidNum(nut["fat"]);

  // Treat implausible data exactly like absent data: the UI already has a
  // trustworthy "nutrition unavailable" path, and routing corrupt entries into
  // it is safer than letting them reach the user's daily totals.
  const plausible = isNutritionPlausible({
    calories, protein, carbs, fat, hasCalories, hasProtein, hasCarbs, hasFat
  });
  if (!plausible && import.meta.env.DEV) {
    console.warn(
      `Rejected implausible OFF nutrition for "${name}":`,
      { calories, protein, carbs, fat }
    );
  }

  const nutritionUnavailable =
    !plausible || (!hasCalories && !hasProtein && !hasCarbs && !hasFat);

  let servingSizeGrams = 100;
  let servingSizeDisplay = "100g";
  let hasServingSize = false;

  if (p.serving_size) {
    servingSizeDisplay = cleanServingDisplay(p.serving_size);
    const unitMatch = String(p.serving_size).match(/(\d+(?:\.\d+)?)\s*(g|ml|oz|fl\.?\s?oz)/i);
    if (unitMatch) {
      const val = parseFloat(unitMatch[1]);
      const unit = unitMatch[2].toLowerCase();
      if (unit.includes("oz")) {
        servingSizeGrams = Math.round(val * 28.3495);
      } else {
        servingSizeGrams = val;
      }
      hasServingSize = true;
    } else if (p.serving_quantity && !isNaN(Number(p.serving_quantity))) {
      servingSizeGrams = Number(p.serving_quantity);
      hasServingSize = true;
    } else {
      const countMatch = String(p.serving_size).match(/^(\d+(?:\.\d+)?)$/);
      if (countMatch) {
        servingSizeGrams = parseFloat(countMatch[1]);
        hasServingSize = true;
      }
    }
  } else if (p.serving_quantity && !isNaN(Number(p.serving_quantity))) {
    servingSizeGrams = Number(p.serving_quantity);
    servingSizeDisplay = `${p.serving_quantity}g`;
    hasServingSize = true;
  }

  if (!hasServingSize) {
    servingSizeGrams = 100;
    servingSizeDisplay = "100g";
  }

  // Drop the values along with their flags when the entry is implausible, so the
  // invariant "hasX === true implies X is a usable number" holds for every
  // consumer — including the local and shared caches this gets written to.
  return {
    name,
    calories: plausible ? calories : 0,
    protein: plausible ? protein : 0,
    carbs: plausible ? carbs : 0,
    fat: plausible ? fat : 0,
    servingSizeGrams,
    servingSizeDisplay,
    hasCalories: plausible && hasCalories,
    hasProtein: plausible && hasProtein,
    hasCarbs: plausible && hasCarbs,
    hasFat: plausible && hasFat,
    hasServingSize,
    nutritionUnavailable,
    schemaVersion
  };
}
