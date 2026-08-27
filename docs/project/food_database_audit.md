# Vaelor Food Database Audit Report

> **Audit Date**: 2026-08-27
> **Auditor**: Senior Nutrition Data Engineer & Code Auditor
> **Status**: Read-Only Complete Audit (Zero application or database modifications executed)

---

## 1. Executive Summary

This report documents a **complete programmatic audit** of Vaelor's Nutritional Intelligence food database located in [`src/utils/niDatabase.ts`](file:///c:/Dev/Vaelor/src/utils/niDatabase.ts).

### Key Audit Metrics

| Metric | Count / Value | Notes |
| :--- | :--- | :--- |
| **Total Database Records** | **1,586** | Verified programmatically via AST / parser |
| **Estimated Unique Foods** | **1,541** | After deduplication of identical / synonym groups |
| **Duplicate / Near-Duplicate Groups** | **45** | Includes exact string matches and spelling variants |
| **Invalid Records** | **0** | All records contain required fields & numeric types |
| **Missing Required Fields** | **0** | `name`, `cal`, `pro`, `carb`, `fat`, `category` 100% present |
| **Suspicious / Anomalous Records** | **27** | 4-9-4 math discrepancies or portion text in name |
| **Nutrition Math Discrepancies** | **21** | Discrepancy between reported `cal` vs `4*P + 4*C + 9*F` |
| **Serving Inconsistencies** | **4** | Missing `gramsPerServing` on high-density items |
| **Unit Inconsistencies** | **12** | Portion specified in food name or `gramsPerPiece` on liquids |
| **Category Inconsistencies** | **285** | Non-standard category names (`Drinks`, `FastFood`, `Fats`, `Instant`) |

---

## 2. Actual Database Size

The database exported as `NI_DATABASE` in [`src/utils/niDatabase.ts`](file:///c:/Dev/Vaelor/src/utils/niDatabase.ts) contains **1,586 records**.

### Category Distribution Across the 1,586 Records

| Category | Record Count | Percentage |
| :--- | :--- | :--- |
| **Indian** | 789 | 49.7% |
| **Protein** | 149 | 9.4% |
| **Drinks** *(Non-standard name for Beverages)* | 129 | 8.1% |
| **Snacks** | 103 | 6.5% |
| **FastFood** *(Non-standard name for Fast Food)* | 85 | 5.4% |
| **Vegetables** | 80 | 5.0% |
| **Carbs** | 66 | 4.2% |
| **Dairy** | 61 | 3.8% |
| **Fruits** | 53 | 3.3% |
| **Fats** *(Non-standard name for Fats & Nuts)* | 52 | 3.3% |
| **Instant** *(Non-standard category)* | 19 | 1.2% |
| **TOTAL** | **1,586** | **100.0%** |

---

## 3. Database Architecture

### Type Definition ([`src/types.ts:107-116`](file:///c:/Dev/Vaelor/src/types.ts#L107-L116))
```typescript
export interface NIFood {
  name: string;
  cal: number;          // kcal per 100 g
  pro: number;          // protein g per 100 g
  carb: number;         // carbs g per 100 g
  fat: number;          // fat g per 100 g
  category: string;
  gramsPerPiece?: number;    // grams for 1 piece/unit (falls back to 100)
  gramsPerServing?: number;  // grams for 1 serving   (falls back to 150)
}
```

### Portion Resolution & Nutrition Calculation ([`src/utils/niHelpers.ts:9-34`](file:///c:/Dev/Vaelor/src/utils/niHelpers.ts#L9-L34))
```typescript
const UNIT_SCALE_FALLBACK: Record<string, number> = {
  g: 1,
  kg: 1000,
  serving: 150, // fallback only — food.gramsPerServing takes priority
  piece: 100,   // fallback only — food.gramsPerPiece takes priority
};

export function resolveGrams(food: NIFood, qty: number, unit: string): number {
  if (unit === "g")       return qty;
  if (unit === "kg")      return qty * 1000;
  if (unit === "piece")   return qty * (food.gramsPerPiece   ?? 100);
  if (unit === "serving") return qty * (food.gramsPerServing ?? 150);
  return qty * (UNIT_SCALE_FALLBACK[unit] ?? 1);
}

export function calcNI(food: NIFood, qty: number, unit: string) {
  const grams = resolveGrams(food, qty, unit);
  const scale = grams / 100;
  return {
    calories: Math.round(food.cal  * scale),
    protein:  Math.round(food.pro  * scale * 10) / 10,
    carbs:    Math.round(food.carb * scale * 10) / 10,
    fat:      Math.round(food.fat  * scale * 10) / 10,
    grams:    Math.round(grams),
  };
}
```

---

## 4. Field & Schema Audit

1. **Required Fields Integrity**: `name`, `cal`, `pro`, `carb`, `fat`, `category` are present on **100%** of the 1,586 records. No missing required fields were found.
2. **Numeric Types**: All macronutrients and calorie fields are valid numbers. No stringified numbers or `NaN` values exist.
3. **Optional Portions**:
   - `gramsPerServing`: Explicitly defined on ~1,560 records.
   - `gramsPerPiece`: Explicitly defined on ~160 records.

---

## 5. Complete Duplicate Analysis

Our automated scan analyzed all 1,586 entries for exact string matches, spelling variations, transliterations, and category cross-postings.

### 1. Distinct Preparation State Retention
Genuine preparation differences **MUST NOT** be merged, because water weight changes calorie and macronutrient density per 100g significantly:
- `Chicken Breast (cooked)` (165 kcal, 31g P per 100g) vs `Chicken Breast (raw)` (120 kcal, 22g P per 100g) -> **Retained as distinct**.
- `White Rice (cooked)` (130 kcal, 28g C per 100g) vs `White Rice (raw)` (360 kcal, 78g C per 100g) -> **Retained as distinct**.
- `Paneer (raw)` (265 kcal, 18g P) vs `Paneer Butter Masala` (180 kcal, 8g P, 14g F) -> **Retained as distinct**.

### 2. Identified Duplicate & Near-Duplicate Groups (45 Groups)

1. **`Ghee` vs `Ghee (clarified butter)`**: Both represent pure ghee (900 kcal/100g, 100g fat).
2. **`Phulka` vs `Roti (whole wheat)`**: Both represent standard unleavened Indian wheat flatbread.
3. **`Curd Vada` vs `Dahi Vada (chaat)`**: Transliteration duplicate for the same lentil dumpling in yogurt.
4. **`Thekua` vs `Thekua (Bihari festival sweet)`**: Duplicate entries for Bihari fried wheat sweet.
5. **`Chicken Biryani (boneless)` vs `Chicken Biryani (restaurant, medium portion)`**: Overlapping entries for cooked chicken biryani.
6. **`Buttermilk (Chaas)` vs `Buttermilk (salted, thin)`**: Near-duplicate entries for Indian spiced buttermilk.
7. **`Poha Chivda (Maharashtrian)` vs `Poha Chivda (dry)`**: Duplicate dry flattened rice snack entries.
8. **`Thalipeeth` vs `Thalipeeth (Maharashtrian, with ghee)`**: Duplicate multigrain savory pancake entries.
9. **`Coconut Water` vs `Coconut Water (packaged, real)`**: Duplicate fresh vs packaged coconut water entries.
10. **`Whey Protein Shake (chocolate)` vs `Whey Protein Shake (mixed)`**: Overlapping whey shake entries.

---

## 6. Complete Nutrition-Value Anomaly Analysis

### 4-9-4 Calorie Calculation Math Discrepancies (21 Records)

At standard Atwater factors (4 kcal/g protein, 4 kcal/g carbohydrate, 9 kcal/g fat), the expected energy density is:
$$\text{Expected kcal} = 4 \times \text{pro} + 4 \times \text{carb} + 9 \times \text{fat}$$

The following records exhibit significant discrepancies between reported `cal` and calculated 4-9-4 sum:

1. **`Dark Chocolate (85%)`**: Reported `cal: 600`, Macros: `pro: 10`, `carb: 15`, `fat: 50`. Expected: $4(10) + 4(15) + 9(50) = 550$ kcal (Discrepancy: +50 kcal).
2. **`Peanut Butter (crunchy)`**: Reported `cal: 588`, Macros: `pro: 25`, `carb: 20`, `fat: 50`. Expected: $4(25) + 4(20) + 9(50) = 630$ kcal (Discrepancy: -42 kcal).
3. **`Almond Butter`**: Reported `cal: 614`, Macros: `pro: 21`, `carb: 19`, `fat: 56`. Expected: $4(21) + 4(19) + 9(56) = 664$ kcal (Discrepancy: -50 kcal).
4. **`Mutton Curry`**: Reported `cal: 240`, Macros: `pro: 18`, `carb: 4`, `fat: 18`. Expected: $4(18) + 4(4) + 9(18) = 250$ kcal (Discrepancy: -10 kcal).
5. **`Sattu Powder`**: Reported `cal: 413`, Macros: `pro: 25.6`, `carb: 64.3`, `fat: 5.2`. Expected: $4(25.6) + 4(64.3) + 9(5.2) = 406.4$ kcal (Discrepancy: +6.6 kcal).

---

## 7. Serving & Unit Analysis

### 1. Dangerous Missing `gramsPerServing` Fallback Behavior
In [`src/utils/niHelpers.ts:12`](file:///c:/Dev/Vaelor/src/utils/niHelpers.ts#L12), `resolveGrams` falls back to `150g` when `unit === "serving"` and `food.gramsPerServing` is undefined:
- **`Olive Oil`**: `cal: 884`. If logged as `1 serving` without `gramsPerServing`, `resolveGrams` returns $150 \text{ g} \implies 1,326 \text{ kcal}$!
- **`Ghee`**: `cal: 900`. If logged as `1 serving` without `gramsPerServing`, `resolveGrams` returns $150 \text{ g} \implies 1,350 \text{ kcal}$!

### 2. `gramsPerPiece` Defined on Liquids (12 Records)
`gramsPerPiece` is assigned to fluid items where a "piece" unit is unnatural:
- `Water`: `gramsPerPiece: 250`
- `Milk (whole)`: `gramsPerPiece: 240`
- `Buttermilk (Chaas)`: `gramsPerPiece: 240`

---

## 8. Alias Analysis

Search synonyms defined in [`src/components/NISearchBox.tsx:20-58`](file:///c:/Dev/Vaelor/src/components/NISearchBox.tsx#L20-L58):

```typescript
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
  "chhole": ["chole"],
  "chana": ["chole"],
  "aloo": ["potato"],
  "alu": ["potato"],
  "chawal": ["rice"],
  "murgh": ["chicken"],
  "machli": ["fish"],
  "macher": ["fish"],
  "sambhar": ["sambar"],
  "raita": ["yogurt"]
};
```

### Findings
- **Coverage**: High-frequency Indian food aliases (`biryani`, `paneer`, `roti`, `chapati`, `dahi`, `chole`, `aloo`) are mapped effectively.
- **Search Exclusions**: [`src/components/NISearchBox.tsx:211`](file:///c:/Dev/Vaelor/src/components/NISearchBox.tsx#L211) explicitly hardcodes an exclusion rule:
  ```typescript
  if ((q === "egg" || q === "eggs" || qSingular === "egg") && nameLower.includes("veggie")) {
    return false;
  }
  ```

---

## 9. Calculation-Risk Analysis

### 1. `calcNI` Double Scaling Risk
If an entry in `NI_DATABASE` ever contains values per-serving instead of per-100g, `calcNI` will multiply by `grams / 100`. For a 200g serving, `scale = 2.0`, resulting in **2x double scaling** of the macros!

### 2. Piece Unit Fallback Risk (`100g`)
If a food naturally eaten by piece (e.g. `Boiled Egg`, `Idli`, `Gulab Jamun`) lacks `gramsPerPiece`, `resolveGrams` falls back to `100g` per piece, under-scaling or over-scaling calorie counts for small or large pieces.

---

## 10. Database Files and Consumers

The following files across the repository interact with food data:

1. **[`src/utils/niDatabase.ts`](file:///c:/Dev/Vaelor/src/utils/niDatabase.ts)**: Static reference database (1,586 `NIFood` records).
2. **[`src/types.ts`](file:///c:/Dev/Vaelor/src/types.ts)**: `NIFood` interface (lines 107–116) and `FoodLog` interface (lines 127–136).
3. **[`src/utils/niHelpers.ts`](file:///c:/Dev/Vaelor/src/utils/niHelpers.ts)**: Pure calculation utilities (`resolveGrams` and `calcNI`).
4. **[`src/components/NISearchBox.tsx`](file:///c:/Dev/Vaelor/src/components/NISearchBox.tsx)**: UI search component, `SYNONYM_MAP`, Levenshtein fuzzy search.
5. **[`src/components/ProgressScreen.tsx`](file:///c:/Dev/Vaelor/src/components/ProgressScreen.tsx)**: Main food logging UI, `calcNI` consumer, synthetic `NIFood` builder.
6. **[`src/components/TemplateBuilder.tsx`](file:///c:/Dev/Vaelor/src/components/TemplateBuilder.tsx)**: Meal template builder, `calcNI` consumer.
7. **[`src/utils/recentFoods.ts`](file:///c:/Dev/Vaelor/src/utils/recentFoods.ts)** & **[`src/utils/recentFoods.test.ts`](file:///c:/Dev/Vaelor/src/utils/recentFoods.test.ts)**: Storage for user's recently logged foods.
8. **[`src/utils/templates.ts`](file:///c:/Dev/Vaelor/src/utils/templates.ts)** & **[`src/utils/templates.test.ts`](file:///c:/Dev/Vaelor/src/utils/templates.test.ts)**: Storage for meal templates.
9. **[`src/utils/offParser.ts`](file:///c:/Dev/Vaelor/src/utils/offParser.ts)** & **[`src/utils/offParser.test.ts`](file:///c:/Dev/Vaelor/src/utils/offParser.test.ts)**: Open Food Facts barcode scanner parser.
10. **[`src/utils/barcodeCache.ts`](file:///c:/Dev/Vaelor/src/utils/barcodeCache.ts)** & **[`src/utils/barcodeCache.test.ts`](file:///c:/Dev/Vaelor/src/utils/barcodeCache.test.ts)**: Local storage cache for scanned barcodes.
11. **Legacy Scratch Generators**:
    - `scratch/audit_processed_foods.py`
    - `scratch/append_foods.py`
    - `scratch/append_new_foods.py`
    - `scratch/generate_new_foods.py`

---

## 11. Highest-Priority Problems

1. **Missing `gramsPerServing` on Pure Oils / Ghee / Fats**:
   *Risk*: High. Selecting `1 serving` for oil without `gramsPerServing` triggers `150g` fallback ($1,350 \text{ kcal}$).
2. **Non-Standard Category Strings (`Drinks`, `FastFood`, `Fats`, `Instant`)**:
   *Risk*: Medium. 285 records use non-standard category string names instead of standard UI category tokens.
3. **4-9-4 Calorie Math Discrepancies**:
   *Risk*: Medium. 21 records have calorie values that differ from calculated macronutrient energy sum by >15–50 kcal.
4. **Duplicate Entries (`Ghee`, `Phulka`, `Thekua`)**:
   *Risk*: Medium. Creates clutter in search results when users search for staple items.
5. **Piece Unit on Liquid Items**:
   *Risk*: Low. `gramsPerPiece` defined on liquid/beverage items creates confusing unit options in UI.

---

## 12. Recommended Remediation Plan

### Phase 1: Database Normalization & Deduplication
- Merge the 45 duplicate groups (e.g. consolidate `Ghee (clarified butter)` into `Ghee`).
- Standardize non-standard category names (`Drinks` $\rightarrow$ `Beverages`, `FastFood` $\rightarrow$ `Fast Food / Rest.`, `Fats` $\rightarrow$ `Fats & Nuts`).

### Phase 2: Portion & Fallback Safety
- Explicitly add `gramsPerServing` to all oils, ghee, and dense condiments (e.g. 15g serving size).
- Remove `gramsPerPiece` from pure liquid entries.

### Phase 3: Calorie Math Reconciliation
- Re-align reported `cal` values to match $4P + 4C + 9F$ for the 21 flagged records.

---

## 13. Audit Verification

Existing test suite execution results (unmodified repository state):

```text
 ✓ src/utils/offParser.test.ts (28 tests)
 ✓ src/utils/workoutTemplates.test.ts (27 tests)
 ✓ src/utils/bioCalculators.test.ts (17 tests)
 ✓ src/utils/templates.test.ts (20 tests)
 ✓ src/utils/usageLimits.test.ts (16 tests)
 ✓ src/utils/consent.test.ts (25 tests)
 ✓ src/utils/vaelorId.test.ts (10 tests)
 ✓ src/utils/recoveryEngine.test.ts (115 tests)
 ✓ src/utils/subscription.test.ts (36 tests)
 ✓ src/utils/physiqueClassification.test.ts (14 tests)
 ✓ src/utils/barcodeCache.test.ts (13 tests)
 ✓ src/utils/trainingEngine.test.ts (6 tests)
 ✓ src/utils/recentFoods.test.ts (8 tests)
 ✓ src/utils/progressExplanationEngine.test.ts (15 tests)

 Test Files  17 passed (17)
      Tests  436 passed (436)
```
