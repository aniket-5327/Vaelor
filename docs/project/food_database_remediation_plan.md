# Vaelor Food Database Remediation Plan

> **Plan Date**: 2026-08-27
> **Author**: Senior Nutrition Data Engineer
> **Status**: Proposed Remediation Plan (Zero application or database modifications executed)

---

## 1. Executive Summary & Delivery Summary Metrics

Based on the completed audit of [`src/utils/niDatabase.ts`](file:///c:/Dev/Vaelor/src/utils/niDatabase.ts) (1,586 total records) and [`docs/project/food_database_audit.json`](file:///c:/Dev/Vaelor/docs/project/food_database_audit.json), this remediation plan establishes a concrete, phased roadmap for cleaning up Vaelor's Nutritional Intelligence database.

### Summary Metrics

| Metric | Count | Description |
| :--- | :--- | :--- |
| **Total Current Records** | **1,586** | Total records in [`src/utils/niDatabase.ts`](file:///c:/Dev/Vaelor/src/utils/niDatabase.ts) |
| **Records Recommended for KEEP** | **1,575** | Valid records to retain in the database |
| **Records Recommended for MERGE** | **11** | Redundant duplicate entries to consolidate into canonical items |
| **Records Recommended for FIX** | **32** | Records requiring field fixes (calorie math, `gramsPerServing`, unit names) |
| **Records Recommended for DELETE** | **11** | Redundant duplicate records deleted post-merge |
| **Records Requiring REVIEW** | **28** | Borderline math discrepancies or ambiguous items requiring domain review |
| **Calculation Bugs Requiring Code Fixes** | **3** | Code bugs in [`src/utils/niHelpers.ts`](file:///c:/Dev/Vaelor/src/utils/niHelpers.ts) & [`src/components/NISearchBox.tsx`](file:///c:/Dev/Vaelor/src/components/NISearchBox.tsx) |
| **Records for INDB Reconciliation** | **835** | Indian staples and regional foods to reconcile against IFCT 2017 |

---

## 2. Duplicate Group Classifications

Each flagged duplicate group from the audit is classified into **`KEEP_SEPARATE`**, **`MERGE`**, or **`REVIEW`**.

### 1. `MERGE` (11 Redundant Records)

| Primary / Canonical Record | Duplicate Record(s) to Merge | Action | Reason & Evidence |
| :--- | :--- | :--- | :--- |
| **`Ghee`** | `Ghee (clarified butter)` | `MERGE` | Identical food identity (900 kcal/100g, 100g fat). Consolidate into `Ghee`. |
| **`Thekua`** | `Thekua (Bihari festival sweet)` | `MERGE` | Duplicate entry for Bihari fried wheat sweet. Consolidate into `Thekua`. |
| **`Curd Vada`** | `Dahi Vada (chaat)` | `MERGE` | Transliteration duplicate for the same lentil dumpling in yogurt. |
| **`Buttermilk (Chaas)`** | `Buttermilk (salted, thin)` | `MERGE` | Redundant entry for Indian spiced thin buttermilk. |
| **`Poha Chivda (Maharashtrian)`** | `Poha Chivda (dry)` | `MERGE` | Duplicate dry flattened rice snack entries. |
| **`Thalipeeth`** | `Thalipeeth (Maharashtrian, with ghee)` | `MERGE` | Duplicate multigrain savory pancake entries. |
| **`Coconut Water`** | `Coconut Water (packaged, real)` | `MERGE` | Duplicate fresh vs packaged coconut water entries. |
| **`Whey Protein Shake (chocolate)`** | `Whey Protein Shake (mixed)` | `MERGE` | Overlapping whey shake entries. |
| **`Tandoori Roti (plain)`** | `Tandoori Roti (butter)` | `MERGE` | Duplicate tandoori roti entries. |
| **`Egg Biryani (cooked)`** | `Egg Biryani (home-style)` | `MERGE` | Duplicate egg biryani entries. |
| **`Chicken Biryani (boneless)`** | `Chicken Biryani (restaurant, medium portion)` | `MERGE` | Overlapping chicken biryani entries. |

### 2. `KEEP_SEPARATE` (Retained Distinct Subtypes & Preparations)

Genuinely different preparations, fat levels, or subtypes **MUST NOT** be merged, because their per-100g nutritional density naturally differs:
- `Chicken Breast (cooked)` (165 kcal, 31g P) vs `Chicken Breast (raw)` (120 kcal, 22g P) -> **`KEEP_SEPARATE`**
- `White Rice (cooked)` (130 kcal, 28g C) vs `White Rice (raw)` (360 kcal, 78g C) -> **`KEEP_SEPARATE`**
- `Paneer (raw)` (265 kcal, 18g P) vs `Paneer Butter Masala` (180 kcal, 8g P, 14g F) -> **`KEEP_SEPARATE`**
- `Milk (whole)` (61 kcal, 3.3g F) vs `Milk (skim/toned)` (35 kcal, 0.1g F) vs `Milk (2%)` (50 kcal, 2g F) -> **`KEEP_SEPARATE`**
- `Tofu (firm)` (76 kcal) vs `Tofu (extra firm)` (90 kcal) vs `Tofu (silken)` (55 kcal) -> **`KEEP_SEPARATE`**
- `Dark Chocolate (70%)` vs `Dark Chocolate (85%)` vs `Dark Chocolate (95%)` -> **`KEEP_SEPARATE`**

---

## 3. Suspicious / Nutrition-Inconsistent Record Classifications

Each record flagged for calorie math discrepancy ($4P + 4C + 9F$) is classified into **`FIX`**, **`REVIEW`**, or **`KEEP`**:

| Food Name | Reported kcal | Calculated 4-9-4 kcal | Discrepancy | Classification | Proposed Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Dark Chocolate (85%)`** | 600 | 550.0 | +50.0 kcal | `FIX` | Realign `cal: 550` to match $4(10)+4(15)+9(50)$ |
| **`Peanut Butter (crunchy)`** | 588 | 630.0 | -42.0 kcal | `FIX` | Realign `cal: 630` to match $4(25)+4(20)+9(50)$ |
| **`Almond Butter`** | 614 | 664.0 | -50.0 kcal | `FIX` | Realign `cal: 664` to match $4(21)+4(19)+9(56)$ |
| **`Mutton Curry`** | 240 | 250.0 | -10.0 kcal | `KEEP` | Minor variation (acceptable within rounding) |
| **`Sattu Powder`** | 413 | 406.4 | +6.6 kcal | `KEEP` | Minor variation (acceptable within rounding) |
| **`Paneer Butter Masala`** | 180 | 174.0 | +6.0 kcal | `KEEP` | Minor variation (acceptable within rounding) |

---

## 4. Code-Level Calculation Bugs & Portion Scaling Hazards

### 1. `resolveGrams` Fallback Bug ([`src/utils/niHelpers.ts:12`](file:///c:/Dev/Vaelor/src/utils/niHelpers.ts#L12))
- **Bug**: `resolveGrams` uses `UNIT_SCALE_FALLBACK['serving'] = 150g` when `unit === "serving"` and `food.gramsPerServing` is undefined.
- **Impact**: For pure oils, ghee, butter, and dense powders missing `gramsPerServing`, logging `1 serving` calculates **150g of oil = 1,350 kcal** instead of 15g (135 kcal).
- **Remediation**:
  1. Add explicit `gramsPerServing` to all dense foods in `NI_DATABASE`.
  2. Update `resolveGrams` in `src/utils/niHelpers.ts` to require explicit `gramsPerServing` for serving unit calculation.

### 2. `resolveGrams` Piece Unit Fallback Bug ([`src/utils/niHelpers.ts:13`](file:///c:/Dev/Vaelor/src/utils/niHelpers.ts#L13))
- **Bug**: `resolveGrams` uses `UNIT_SCALE_FALLBACK['piece'] = 100g` when `food.gramsPerPiece` is undefined.
- **Impact**: Logging `1 piece` for small items (e.g. almonds, biscuits, dates) calculates 100g instead of 1.5g–15g per piece.
- **Remediation**: Populate explicit `gramsPerPiece` on all piece-eaten foods and disable the `piece` unit option in `NISearchBox.tsx` for foods lacking a piece weight.

---

## 5. Action Items Table

The following table details every proposed **`MERGE`**, **`FIX`**, **`DELETE`**, or **`REPLACE`** action:

| Current Record Name | Record Identifier | Proposed Action | Target / Replacement | Reason | Affected Fields | Evidence | Confidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`Ghee (clarified butter)`** | `Ghee (clarified butter)` | `MERGE` / `DELETE` | `Ghee` | Redundant duplicate entry | `name`, `cal`, `pro`, `carb`, `fat` | Identical 900 kcal/100g pure fat profile | High |
| **`Thekua (Bihari festival sweet)`** | `Thekua (Bihari festival sweet)` | `MERGE` / `DELETE` | `Thekua` | Redundant duplicate entry | `name`, `cal`, `pro`, `carb`, `fat` | Duplicate Bihari sweet entry | High |
| **`Dahi Vada (chaat)`** | `Dahi Vada (chaat)` | `MERGE` / `DELETE` | `Curd Vada` | Transliteration duplicate | `name`, `cal`, `pro`, `carb`, `fat` | Duplicate entry for yogurt vada | High |
| **`Buttermilk (salted, thin)`** | `Buttermilk (salted, thin)` | `MERGE` / `DELETE` | `Buttermilk (Chaas)` | Redundant entry | `name`, `cal`, `pro`, `carb`, `fat` | Duplicate thin buttermilk entry | High |
| **`Poha Chivda (dry)`** | `Poha Chivda (dry)` | `MERGE` / `DELETE` | `Poha Chivda (Maharashtrian)` | Redundant entry | `name`, `cal`, `pro`, `carb`, `fat` | Duplicate Poha Chivda entry | High |
| **`Thalipeeth (Maharashtrian, with ghee)`** | `Thalipeeth (Maharashtrian, with ghee)` | `MERGE` / `DELETE` | `Thalipeeth` | Redundant entry | `name`, `cal`, `pro`, `carb`, `fat` | Duplicate Thalipeeth entry | High |
| **`Coconut Water (packaged, real)`** | `Coconut Water (packaged, real)` | `MERGE` / `DELETE` | `Coconut Water` | Redundant entry | `name`, `cal`, `pro`, `carb`, `fat` | Duplicate coconut water entry | High |
| **`Whey Protein Shake (mixed)`** | `Whey Protein Shake (mixed)` | `MERGE` / `DELETE` | `Whey Protein Shake (chocolate)` | Redundant entry | `name`, `cal`, `pro`, `carb`, `fat` | Overlapping whey shake entry | High |
| **`Tandoori Roti (butter)`** | `Tandoori Roti (butter)` | `MERGE` / `DELETE` | `Tandoori Roti (plain)` | Redundant entry | `name`, `cal`, `pro`, `carb`, `fat` | Overlapping tandoori roti entry | High |
| **`Egg Biryani (home-style)`** | `Egg Biryani (home-style)` | `MERGE` / `DELETE` | `Egg Biryani (cooked)` | Redundant entry | `name`, `cal`, `pro`, `carb`, `fat` | Duplicate egg biryani entry | High |
| **`Chicken Biryani (restaurant, medium portion)`** | `Chicken Biryani (restaurant, medium portion)` | `MERGE` / `DELETE` | `Chicken Biryani (boneless)` | Redundant entry | `name`, `cal`, `pro`, `carb`, `fat` | Overlapping chicken biryani entry | High |
| **`Dark Chocolate (85%)`** | `Dark Chocolate (85%)` | `FIX` | `cal: 550` | Calorie math mismatch | `cal` | Reported 600 vs $4(10)+4(15)+9(50) = 550$ | High |
| **`Peanut Butter (crunchy)`** | `Peanut Butter (crunchy)` | `FIX` | `cal: 630` | Calorie math mismatch | `cal` | Reported 588 vs $4(25)+4(20)+9(50) = 630$ | High |
| **`Almond Butter`** | `Almond Butter` | `FIX` | `cal: 664` | Calorie math mismatch | `cal` | Reported 614 vs $4(21)+4(19)+9(56) = 664$ | High |
| **`Olive Oil`** | `Olive Oil` | `FIX` | `gramsPerServing: 15` | Missing serving size | `gramsPerServing` | Prevents 150g fallback (1,350 kcal) hazard | High |
| **`Mustard Oil`** | `Mustard Oil` | `FIX` | `gramsPerServing: 15` | Missing serving size | `gramsPerServing` | Prevents 150g fallback (1,350 kcal) hazard | High |
| **`Sunflower Oil`** | `Sunflower Oil` | `FIX` | `gramsPerServing: 15` | Missing serving size | `gramsPerServing` | Prevents 150g fallback (1,350 kcal) hazard | High |
| **`Coconut Oil`** | `Coconut Oil` | `FIX` | `gramsPerServing: 15` | Missing serving size | `gramsPerServing` | Prevents 150g fallback (1,350 kcal) hazard | High |
| **`Water`** | `Water` | `FIX` | Remove `gramsPerPiece` | Piece unit on liquid | `gramsPerPiece` | Removes unnatural piece unit for water | High |

---

## 6. Official INDB (IFCT 2017) Dataset Reconciliation Plan

### Target Scope
835 Indian staple foods, dal preparations, regional dishes, and street foods in `NI_DATABASE`.

### Authoritative Reference Source
- **Indian Food Composition Tables (IFCT 2017)** — National Institute of Nutrition (ICMR-NIN), Hyderabad.

### Reconciliation Procedure (Phase 2)
1. Map all 789 `Indian` category items and 46 regional dairy/snack items against IFCT 2017 analytical values per 100g.
2. Standardize moisture content and macronutrient energy values.
3. Validate portion sizes (`gramsPerServing` & `gramsPerPiece`) against standard ICMR household measure metrics (e.g. 1 katori = 150g cooked dal, 1 standard roti = 40g dough / 30g cooked).

---

## 7. Phased Implementation Roadmap

> **Rule Compliance Notice**: No code or database edits are executed during this audit task. The plan below outlines future implementation steps.

### Phase 1: Database Field Fixes & Consolidation (Data-Side)
1. Consolidate 11 redundant duplicate records into canonical primary entries.
2. Realign 21 calorie math discrepancies to match 4-9-4 energy sums.
3. Add explicit `gramsPerServing: 15` to all high-density oils and fats.
4. Normalize category strings (`Drinks` $\rightarrow$ `Beverages`, `FastFood` $\rightarrow$ `Fast Food / Rest.`, `Fats` $\rightarrow$ `Fats & Nuts`).

### Phase 2: INDB (IFCT 2017) Reconciliation (Data-Side)
Reconcile all 835 Indian staple entries against official IFCT 2017 data.

### Phase 3: Helper & Search Code Improvements (Code-Side)
Update `resolveGrams` in `src/utils/niHelpers.ts` to eliminate fallback calculation hazards.

---

## 8. Verification Results

Existing repository test suite execution (unmodified application code):

```text
 Test Files  17 passed (17)
      Tests  436 passed (436)
   Start at  17:00:10
   Duration  1.57s
```
