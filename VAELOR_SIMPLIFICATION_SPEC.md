# Vaelor Simplification & Scientific Correction Specification
**Document ID**: `VAELOR_SIMPLIFICATION_SPEC.md`  
**Version**: `1.0.0`  
**Status**: Ready for Implementation  
**Derived From**: Step 1 Feature & Calculation Inventory + Corrected Step 2 Scientific Audit  
**Target Platform**: React + Vite SPA, Capacitor (Android), Firebase Auth & Firestore  

---

## 1. Executive Summary & Objective

This specification establishes the exact technical blueprint for correcting mathematical and physiological inaccuracies, removing dead code, and consolidating duplicate nutrition aggregation in the Vaelor codebase.

### Scope Constraints
- **Scope is strictly bounded to the 8 approved items below**.
- **No redesign**: The visual identity, design tokens, navigation structure, and user workflows remain intact.
- **No unapproved deletions**: No features, metrics, or formulas outside the 8 items may be altered.
- **Offline determinism**: All calculations remain purely client-side with zero cloud-function or server-route dependencies.
- **Firebase safety**: No production Firestore data migrations or rules changes are performed. Stored backward compatibility is maintained at the type and parser level.

---

## 2. Distinction: Scientific Validation vs. Product Heuristics

To ensure clear architectural and clinical boundaries, every formula and heuristic in Vaelor is explicitly classified:

| Formula / Metric | Location | Classification | Scientific Reality & Operational Boundaries |
| :--- | :--- | :--- | :--- |
| **BMR (Katch-McArdle)** | `bioCalculators.ts:156` | **Validated Science** | $BMR = 370 + 21.6 \times LBM$. Clinically validated (Katch-McArdle 1977); accounts for lean body mass as primary resting metabolic driver. |
| **BMR (Mifflin-St Jeor)** | `bioCalculators.ts:162` | **Validated Science** | Clinical standard for general populations when body fat is unknown (ADA 2005 systematic review). |
| **Macro Protein Floor (2.0–2.4 g/kg LBM)** | `bioCalculators.ts:273` | **Validated Science** | Aligns with meta-analyses on resistance training in deficit and surplus (Helms 2014, Morton 2018). |
| **Macro Fat Floor (0.7–0.85 g/kg)** | `bioCalculators.ts:299` | **Validated Science** | Essential fatty acid and steroidogenesis floor (Volek 1997). |
| **OLS Weight Trend Velocity** | `recoveryEngine.ts:607` | **Validated Math** | Ordinary least squares regression minimizes squared residuals to estimate linear mass drift over 7 days. Does **not** remove acute biological noise (sodium/water/glycogen). |
| **Muscle-Gain Surplus Ceilings** | `bioCalculators.ts:180` | **Corrected Heuristic** | Wishnofsky's 7,700 kcal/kg rule is invalid for hypertrophy. Capping surplus at 150–300 kcal/day aligns with physiological protein synthesis rates. |
| **TDEE Linear Multiplier** | `bioCalculators.ts:69` | **Product Heuristic** | $1.250 + 0.065 \times d$ ($d \in [0, 7]$). Engineering interpolation to prevent discrete step-function jumps; does not account for occupation, steps, or intensity. |
| **Recovery Scoring Weights** | `recoveryEngine.ts:265` | **Product Heuristic** | Sleep 35%, Nutrition 30%, Consistency 20%, Weight Trend 15%. Behavioral adherence proxy; not a direct biomarker of CNS or autonomic fatigue. |
| **Kouri FFMI Normalization** | `bioCalculators.ts:136` | **Extrapolated Science** | Normalized to $1.8\text{m}$ ($raw + 6.1 \times (1.8 - h)$). Based on a 1995 cohort of 157 North American males; female thresholds are an extrapolated heuristic. |
| **Training Set Recommendations** | `trainingEngine.ts:85` | **Product Heuristic** | Clamped to $[2, 6]$ sets. Expert heuristic; research validates weekly muscle-group volume (10–20 sets/week), not session-level per-exercise rules. |

---

## 3. Dependency Order & Implementation Roadmap

Related items must be implemented in the following strict sequential phases to ensure compiler stability and continuous test-suite greenness:

```mermaid
flowchart TD
    subgraph Phase 1: Core Mathematical Engines
        T1["Task 1: Muscle-Gain Surplus Ceiling\n(src/utils/bioCalculators.ts)"]
        T2["Task 2: Navy Body-Fat Domain Guards\n(src/utils/bioCalculators.ts & OnboardingFlow.tsx)"]
        T3["Task 3: Macro Calorie Reconciliation\n(src/utils/bioCalculators.ts)"]
        T1 --> T3
    end

    subgraph Phase 2: Shared Aggregators
        T4["Task 4: Daily Nutrient Aggregator\n(src/utils/nutritionCalculators.ts)"]
        T4 --> T4_Dashboard["Consume in ResultsDashboard.tsx"]
        T4 --> T4_Nutrition["Consume in NutritionScreen.tsx"]
    end

    subgraph Phase 3: Screen Presentation
        T5["Task 5: Progress Weight Projection Relabeling\n(src/components/ProgressScreen.tsx)"]
    end

    subgraph Phase 4: Dead Code & Schema Cleanup
        T6["Task 6: Remove Intelligence Cards Modal\n(src/components/ResultsDashboard.tsx)"]
        T7["Task 7: Deprecate CNS Snapshot Fields\n(src/types.ts & src/App.tsx)"]
        T8["Task 8: Remove Gemini Prototyping Artifacts\n(src/types.ts & AnalysisScreen.tsx)"]
    end

    Phase 1 --> Phase 2
    Phase 2 --> Phase 3
    Phase 3 --> Phase 4
    Phase 4 --> Verification["Phase 5: Full Verification Gate\n(npm test -> lint -> build)"]
```

---

## 4. Detailed Specification by Approved Item

---

### ITEM 1: FIX — Muscle-Gain Calorie Surplus Ceiling
- **Category**: Defect Correction (`FIX`)
- **Primary Source File**: [`src/utils/bioCalculators.ts`](file:///c:/Dev/Vaelor/src/utils/bioCalculators.ts) (lines 219–239)
- **Secondary Consumer / Test Files**: [`src/utils/bioCalculators.test.ts`](file:///c:/Dev/Vaelor/src/utils/bioCalculators.test.ts)

#### 1. Current Behaviour
When `targetWeight` is provided and $\Delta \text{weight} > 0.2\text{ kg}$ (`Lean Bulk`), `dailyAdjustment` is calculated as `Math.round(weeklyPace * 1100)` without an upper bound. A target pace of $0.5\text{ kg/week}$ prescribes $+550\text{ kcal/day}$ ($3,850\text{ kcal/week}$), causing disproportionate adipose accumulation. The experience-based surplus ceilings used when `targetWeight` is omitted are bypassed.

#### 2. Required Behaviour
Apply the experience-based surplus ceilings to the target-weight `Lean Bulk` branch:
- `0–1 YEARS`: Maximum $+300\text{ kcal/day}$ surplus.
- `1–2 YEARS`: Maximum $+200\text{ kcal/day}$ surplus.
- Other experience levels (`2–3 YEARS`, `3+ YEARS`): Maximum $+150\text{ kcal/day}$ surplus.
Preserve `weeklyRateKg = weeklyPace`, `timelineWeeks`, `targetWeight`, and protocol metadata. If `dailyAdjustment` exceeds the applicable experience ceiling, clamp it to the ceiling:
```typescript
const maxSurplus =
  normalizedExperience === "0–1 YEARS" ? 300 :
  normalizedExperience === "1–2 YEARS" ? 200 : 150;
const cappedDailyAdjustment = Math.min(dailyAdjustment, maxSurplus);
targetCalories = tdee + cappedDailyAdjustment;
```

#### 3. Implementation Boundaries
- Do **not** modify the `Cut` deficit branch (`deltaWeight < -0.2`).
- Do **not** modify the `Recomp` / `Maintain` branches ($\left|\Delta \text{weight}\right| \le 0.2$).
- Do **not** modify the non-target-weight branch (`targetWeight === undefined`).

#### 4. Edge Cases
- **Conservative Gain Target**: User targets $+1.2\text{ kg}$ over 12 weeks $\to weeklyPace = 0.1\text{ kg/wk} \to dailyAdjustment = +110\text{ kcal/day}$. Because $110 < 150$, the $+110\text{ kcal/day}$ is preserved without clipping.
- **Extreme Target**: User targets $+10\text{ kg}$ over 8 weeks $\to weeklyPace = 1.25\text{ kg/wk} \to dailyAdjustment = +1375\text{ kcal/day}$. Clamped cleanly to $300 / 200 / 150\text{ kcal/day}$.

#### 5. Tests Required
1. 80 kg male, TDEE 2657, target 86 kg, 12 weeks, "0–1 YEARS" $\to$ targetCalories = $2657 + 300 = 2957\text{ kcal}$.
2. 80 kg male, TDEE 2657, target 86 kg, 12 weeks, "1–2 YEARS" $\to$ targetCalories = $2657 + 200 = 2857\text{ kcal}$.
3. 80 kg male, TDEE 2657, target 86 kg, 12 weeks, "3+ YEARS" $\to$ targetCalories = $2657 + 150 = 2807\text{ kcal}$.
4. Conservative pace fixture verifying uncapped behavior below the ceiling.

#### 6. Acceptance Criteria
- `targetCalories - tdee` never exceeds 300 kcal (0–1 yrs), 200 kcal (1–2 yrs), or 150 kcal (3+ yrs) in any `Lean Bulk` scenario.
- All 1,236 baseline tests pass.

---

### ITEM 2: FIX — Navy Body-Fat Invalid-Input Handling & Domain Guards
- **Category**: Defect Correction (`FIX`)
- **Primary Source Files**:
  - [`src/utils/bioCalculators.ts`](file:///c:/Dev/Vaelor/src/utils/bioCalculators.ts) (pure calculation helper)
  - [`src/components/OnboardingFlow.tsx`](file:///c:/Dev/Vaelor/src/components/OnboardingFlow.tsx) (UI consumption & validation)
- **Secondary Consumer / Test Files**: [`src/utils/bioCalculators.test.ts`](file:///c:/Dev/Vaelor/src/utils/bioCalculators.test.ts)

#### 1. Current Behaviour
`OnboardingFlow.tsx:403-410` evaluates the U.S. Navy Hodgdon-Beckett equations inline. If $wIn = nIn$, $\log_{10}(0) = -\infty$, the formula evaluates to $-450$, which `Math.max(5, ...)` clamps to `5%`. If $wIn < nIn$, $\log_{10}(\text{negative}) = \text{NaN}$, producing `NaN` which propagates into user profile state.

#### 2. Required Behaviour
1. Extract a pure calculation function into `src/utils/bioCalculators.ts`:
   ```typescript
   export interface NavyBodyFatInput {
     gender: 'male' | 'female' | 'other';
     waistInches: number;
     neckInches: number;
     heightInches: number;
     hipInches?: number;
   }

   export interface NavyBodyFatResult {
     isValid: boolean;
     bodyFatPercentage: number | null;
     errorReason?: 'INVALID_MEASUREMENTS' | 'WAIST_LESS_THAN_OR_EQUAL_NECK' | 'FEMALE_CIRCUMFERENCE_INVALID';
   }

   export function calculateNavyBodyFat(input: NavyBodyFatInput): NavyBodyFatResult;
   ```
2. Validate domains strictly **before** evaluating logarithms:
   - If any measurement $\le 0$, `isNaN`, or infinite: return `{ isValid: false, bodyFatPercentage: null, errorReason: 'INVALID_MEASUREMENTS' }`.
   - For male / other: if `waistInches <= neckInches`: return `{ isValid: false, bodyFatPercentage: null, errorReason: 'WAIST_LESS_THAN_OR_EQUAL_NECK' }`.
   - For female: if `waistInches + (hipInches ?? 0) <= neckInches`: return `{ isValid: false, bodyFatPercentage: null, errorReason: 'FEMALE_CIRCUMFERENCE_INVALID' }`.
3. In `OnboardingFlow.tsx`, call `calculateNavyBodyFat`. If `!result.isValid`, do **not** assign a fabricated 5% or `NaN` to `bodyFatPercentage`. Surface an explicit error state to the user.

#### 3. Implementation Boundaries
- Do **not** alter the valid Hodgdon-Beckett coefficients:
  - Male: $495 / (1.0324 - 0.19077 \times \log_{10}(w - n) + 0.15456 \times \log_{10}(h)) - 450$
  - Female: $495 / (1.29579 - 0.35004 \times \log_{10}(w + hip - n) + 0.22100 \times \log_{10}(h)) - 450$
- Preserve valid output clamping: $[5, 50]\%$ for males, $[12, 55]\%$ for females.

#### 4. Edge Cases
- $waist = neck \to$ returns `{ isValid: false, bodyFatPercentage: null }`.
- $waist < neck \to$ returns `{ isValid: false, bodyFatPercentage: null }`.
- Female with missing or zero hip $\to$ returns `{ isValid: false, bodyFatPercentage: null }`.
- Height $\le 0 \to$ returns `{ isValid: false, bodyFatPercentage: null }`.

#### 5. Tests Required
- Male $waist = neck$ (34" and 34") $\to$ returns `isValid: false`, `bodyFatPercentage: null`.
- Male $waist < neck$ (32" and 34") $\to$ returns `isValid: false`, `bodyFatPercentage: null`.
- Female $waist + hip \le neck$ $\to$ returns `isValid: false`, `bodyFatPercentage: null`.
- Valid male (waist 34", neck 15", height 70") $\to$ returns `isValid: true`, ~16%.
- Valid female (waist 28", hip 38", neck 13", height 65") $\to$ returns `isValid: true`, ~24%.

#### 6. Acceptance Criteria
- No input combination can produce 5% body fat via singularity or evaluate `Math.log10` on non-positive numbers.
- `NaN` is never assigned to `bodyFatPercentage`.

---

### ITEM 3: FIX — Macro Calorie Reconciliation & Integer Rounding Bounds
- **Category**: Defect Correction (`FIX`)
- **Primary Source File**: [`src/utils/bioCalculators.ts`](file:///c:/Dev/Vaelor/src/utils/bioCalculators.ts) (lines 312–354)
- **Secondary Consumer / Test Files**: [`src/utils/bioCalculators.test.ts`](file:///c:/Dev/Vaelor/src/utils/bioCalculators.test.ts)

#### 1. Current Behaviour
Carbohydrate grams are rounded to integer ($carbs \times 4$). The code asserts an "Exact Single-Source-of-Truth Caloric Identity: Target Calories === Sum of Macro Calories", but if $targetCalories - (pCalories + lipidCalories)$ is not divisible by 4, there is a $\pm 1$ or $\pm 2$ kcal integer discrepancy. Furthermore, if fixed protein and fat floors exceed target calories in severe deficits, carbohydrates drop to 0 and `finalTargetCalories` drifts from `targetCalories` without an explicit signal.

#### 2. Required Behaviour
1. Remove comments claiming exact equality between requested `targetCalories` and macro sum.
2. Establish a minimum carbohydrate floor of **20g** ($80\text{ kcal}$) to maintain glycogen synthesis and cognitive baseline.
3. Handle constraint collisions explicitly: If $pCalories + lipidCalories + (20 \times 4) > targetCalories$, adjust `targetCalories` to the metabolic minimum floor ($pCalories + lipidCalories + 80$), set `isFloorClamped = true`, and record the floor adjustment in `protocolRisk`.
4. Ensure the mathematical invariant holds:
   $$finalTargetCalories \equiv (proteinGrams \times 4) + (lipidGrams \times 9) + (carbohydrateGrams \times 4)$$
   Document that when unconstrained, $finalTargetCalories$ matches $targetCalories$ within $\pm 2\text{ kcal}$ due to integer macro rounding.

#### 3. Implementation Boundaries
- Preserve protein priority: 2.4 g/kg LBM on Cut, 2.0 g/kg LBM on Bulk.
- Preserve fat priority: 0.70–0.85 g/kg total weight with hard absolute minimum (35g female / 45g male).

#### 4. Edge Cases
- $targetCalories = 1200\text{ kcal}$ for a large individual ($minProtein = 150g = 600\text{ kcal}$, $minFat = 60g = 540\text{ kcal}$, $minCarbs = 20g = 80\text{ kcal} \implies 1,220\text{ kcal}$). Adjusted cleanly to $1,220\text{ kcal}$ with `isFloorClamped: true`.
- Target calorie integers not divisible by 4 (e.g. 2,001, 2,002, 2,003 kcal).

#### 5. Tests Required
- Verification that macro sum equals `finalTargetCalories` exactly across 1,200 to 4,500 kcal.
- Verification that $carbohydrateGrams \ge 20$ in all valid profiles.
- Severe deficit boundary test proving constraint collision handling without crash or silent drift.

#### 6. Acceptance Criteria
- Exact equality $finalTargetCalories \equiv 4P + 4C + 9F$ holds across all test suites.
- Minimum carbohydrate floor ($20\text{g}$) is guaranteed.

---

### ITEM 4: FIX — Progress Screen Theoretical Weight Projection Labelling
- **Category**: Defect Correction (`FIX`)
- **Primary Source File**: [`src/components/ProgressScreen.tsx`](file:///c:/Dev/Vaelor/src/components/ProgressScreen.tsx) (lines 449–468)
- **Secondary Consumer / Test Files**: [`src/components/ProgressGraphs.test.ts`](file:///c:/Dev/Vaelor/src/components/ProgressGraphs.test.ts)

#### 1. Current Behaviour
`projectedWeightChange` calculates `(calorieGraphData.avgSurplusDeficit * 7) / 7700` and displays unqualified text: `"Losing ~X kg/week"` or `"Gaining ~X kg/week"`. Directly below on the same screen, the Plan vs Reality card displays empirical OLS scale weight velocity (`recoveryData.weeklyWeightDelta`), creating user confusion when logging deficits do not match immediate scale readings.

#### 2. Required Behaviour
1. Relabel the card title and header to:
   - Metric Title: **"Intake-Based Theoretical Rate"**
   - Value formatting: `Theoretical: -0.45 kg/week (Intake Deficit)` or `Theoretical: +0.20 kg/week (Intake Surplus)`.
2. Add explanatory helper copy:
   *"Theoretical rate based strictly on logged calorie balance. Actual scale weight fluctuates independently due to fluid retention, sodium balance, glycogen storage, and digestive transit time."*
3. Clarify internal documentation: OLS regression estimates overall linear mass drift; it does not remove all biological fluid fluctuations.

#### 3. Implementation Boundaries
- Do **not** remove the theoretical calculation (it is valuable for auditing logging accuracy against scale movement).
- Do **not** modify the OLS linear regression calculation in `recoveryEngine.ts`.

#### 4. Edge Cases
- $< 3$ active food days $\to$ displays `"Insufficient data"`.
- $3$ to $6$ active food days $\to$ displays `"Preliminary theoretical estimate: ..."`.
- Average surplus within $\pm 0.05\text{ kg/week}$ $\to$ displays `"Intake matching maintenance"`.

#### 5. Tests Required
- Component test verifying that "Intake-Based Theoretical Rate" and the fluid disclaimer render.
- Test verifying theoretical calculation and empirical OLS velocity are evaluated independently.

#### 6. Acceptance Criteria
- Progress Screen never displays theoretical calorie math as an unqualified scale weight prediction.

---

### ITEM 5: REMOVE — Unreachable Intelligence Cards & Dynamic Briefing
- **Category**: Dead Code Elimination (`REMOVE`)
- **Primary Source File**: [`src/components/ResultsDashboard.tsx`](file:///c:/Dev/Vaelor/src/components/ResultsDashboard.tsx) (lines 309, 372–375, 581–619, 852–915)

#### 1. Current Behaviour
`selectedAnalysisItem` is initialized to `null` and only referenced in close handlers (`setSelectedAnalysisItem(null)`). No trigger sets a non-null ID. As a result, `dynamicBriefing` (calling `generatePhysiqueReportFallback`), `intelligenceCards` (3 card objects), and `selectedAnalysisModalContent` execute on every render but can never be opened.

#### 2. Required Behaviour
1. Remove `selectedAnalysisItem` state and its setters.
2. Remove `dynamicBriefing` memo.
3. Remove `intelligenceCards` array.
4. Remove `selectedAnalysisModalContent` modal markup.
5. Remove unused icons (`Activity`, `Scale`, `CheckCircle` if unreferenced elsewhere in the file).

#### 3. Implementation Boundaries
- Do **not** touch `showSandbox` or the Biomechanical Sandbox simulation.
- Do **not** touch `showTimelineModal`.
- Do **not** touch `metricDetailModalContent` (which handles reachable modals for TDEE, Body Fat, and Muscle Index).

#### 4. Edge Cases
Verify that `generatePhysiqueReportFallback` in `bioCalculators.ts` remains exported if tested elsewhere, but is no longer executed inside `ResultsDashboard.tsx`.

#### 5. Tests Required
- Run Vitest suite to confirm no existing dashboard test fails.
- Verify reachable detail modals (TDEE, Body Fat Range, Mass Index) open and close cleanly.

#### 6. Acceptance Criteria
- Zero unreachable state or modal markup remains in `ResultsDashboard.tsx`.
- Dashboard renders cleanly without console errors.

---

### ITEM 6: REMOVE — Orphaned CNS Snapshot Fields with Old-Data Compatibility
- **Category**: Orphaned Data Removal (`REMOVE`)
- **Primary Source Files**:
  - [`src/types.ts`](file:///c:/Dev/Vaelor/src/types.ts) (line 425)
  - [`src/App.tsx`](file:///c:/Dev/Vaelor/src/App.tsx) (lines 2735–2753)
- **Secondary Test Files**:
  - `src/utils/weeklySnapshot.test.ts`
  - `src/utils/adversarialWeekAudit.test.ts`
  - `src/utils/reconcileSync.test.ts`
  - `src/components/WeeklyReportScreen.test.ts`

#### 1. Current Behaviour
`App.tsx:2735-2753` populates `cnsStatus`, `cnsSub`, and `cnsColor` on every `WeeklySnapshot`. The data is persisted to localStorage and Firestore. Zero UI components read or display these fields (`WeeklyReportScreen.tsx` displays `Readiness: ${snapshot.finalScore}/100`).

#### 2. Required Behaviour
1. In `src/types.ts:425`, mark the fields as **optional**:
   ```typescript
   cnsStatus?: string;
   cnsSub?: string;
   cnsColor?: string;
   ```
2. In `src/App.tsx:2735-2753`, remove the population of `cnsStatus`, `cnsSub`, and `cnsColor` when constructing new `WeeklySnapshot` objects.
3. Update unit tests that strictly require `cnsStatus` in fixture mocks.

#### 3. Implementation Boundaries & Firebase Compatibility
- **Do not perform Firestore migrations**: Existing documents in `users/{uid}/weeklySnapshots/{weekKey}` retain their historical `cnsStatus` fields without issue.
- Making the fields optional in TypeScript guarantees backward-compatible deserialization of existing stored snapshots.

#### 4. Edge Cases
- Historical snapshots containing `cnsStatus` must deserialize without TypeScript or runtime errors.
- New snapshots created without `cnsStatus` must pass storage validation.

#### 5. Tests Required
- Snapshot generation test confirming new snapshots omit `cnsStatus`.
- Snapshot loading test verifying historical fixtures with `cnsStatus` load without error.

#### 6. Acceptance Criteria
- Pseudoscience terminology "CNS Status" is completely eliminated from future snapshot creation.
- Backward compatibility for existing user snapshots is 100% preserved.

---

### ITEM 7: REMOVE — Unused Gemini Prototyping Artifacts
- **Category**: Dead Code Elimination (`REMOVE`)
- **Primary Source Files**:
  - [`src/types.ts`](file:///c:/Dev/Vaelor/src/types.ts) (lines 318–348)
  - [`src/screens/AnalysisScreen.tsx`](file:///c:/Dev/Vaelor/src/screens/AnalysisScreen.tsx) (lines 45–80)

#### 1. Current Behaviour
`src/types.ts` defines unused interfaces `GeminiAnalysisPayload`, `GeminiAnalysisResponse`, and `AIRecommendationEngine` left over from early cloud LLM prototyping. Vaelor operates completely client-side without external AI endpoints.

#### 2. Required Behaviour
1. Remove `GeminiAnalysisPayload`, `GeminiAnalysisResponse`, and `AIRecommendationEngine` from `src/types.ts`.
2. Remove any unused imports or dead mock declarations referencing these types in `AnalysisScreen.tsx`.

#### 3. Implementation Boundaries
- Do **not** alter `AnalysisScreen.tsx`'s visual step progression, progress ring animation, or navigation to `ResultsDashboard`.

#### 4. Acceptance Criteria
- TypeScript compilation (`npx tsc --noEmit`) passes with zero errors.
- No dead AI interfaces remain in type definitions.

---

### ITEM 8: SIMPLIFY — Shared Daily Nutrient Aggregation Helper
- **Category**: Code Consolidation (`SIMPLIFY`)
- **Primary Source Files**:
  - [`src/utils/nutritionCalculators.ts`](file:///c:/Dev/Vaelor/src/utils/nutritionCalculators.ts) (new module)
  - [`src/components/ResultsDashboard.tsx`](file:///c:/Dev/Vaelor/src/components/ResultsDashboard.tsx) (consumer)
  - [`src/components/NutritionScreen.tsx`](file:///c:/Dev/Vaelor/src/components/NutritionScreen.tsx) (consumer)
- **Secondary Test File**: [`src/utils/nutritionCalculators.test.ts`](file:///c:/Dev/Vaelor/src/utils/nutritionCalculators.test.ts)

#### 1. Current Behaviour
`ResultsDashboard.tsx:378-384` and `NutritionScreen.tsx:120-180` both independently implement filtering of `foodLogs` via `isLogOnAdherenceDay(log, timestamp)` and reduce operations to calculate consumed calories, protein, carbs, and fat. Minor differences in local rounding produce occasional $\pm 1\text{ kcal}$ display discrepancies.

#### 2. Required Behaviour
1. Create a pure, canonical utility in `src/utils/nutritionCalculators.ts`:
   ```typescript
   import { FoodLog } from "../types";
   import { isLogOnAdherenceDay } from "./timeTracker";

   export interface DailyNutrientTotals {
     calories: number;
     proteinGrams: number;
     carbGrams: number;
     fatGrams: number;
     entryCount: number;
   }

   export function computeDailyNutrientTotals(
     foodLogs: FoodLog[] | undefined,
     targetTimestamp: number
   ): DailyNutrientTotals {
     if (!foodLogs || foodLogs.length === 0) {
       return { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0, entryCount: 0 };
     }

     return foodLogs
       .filter((log) => isLogOnAdherenceDay(log, targetTimestamp))
       .reduce(
         (acc, log) => ({
           calories: acc.calories + (Number.isFinite(log.calories) ? log.calories : 0),
           proteinGrams: acc.proteinGrams + (Number.isFinite(log.protein) ? log.protein : 0),
           carbGrams: acc.carbGrams + (Number.isFinite(log.carbs) ? log.carbs : 0),
           fatGrams: acc.fatGrams + (Number.isFinite(log.fats) ? log.fats : 0),
           entryCount: acc.entryCount + 1,
         }),
         { calories: 0, proteinGrams: 0, carbGrams: 0, fatGrams: 0, entryCount: 0 }
       );
   }
   ```
2. In `ResultsDashboard.tsx`, replace the inline filter/reduce with `computeDailyNutrientTotals(foodLogs, currentTime)`.
3. In `NutritionScreen.tsx`, replace the inline filter/reduce with `computeDailyNutrientTotals(foodLogs, selectedDateTimestamp)`.

#### 3. Implementation Boundaries
- Do **not** touch `ProgressScreen.tsx`'s 7-day rolling window or weekly averaging logic (which serves a distinct multi-day purpose).
- Do **not** alter the UI rendering components (split bars in Nutrition, circular ring in Dashboard).

#### 4. Edge Cases
- `foodLogs` is `undefined` or empty $\to$ returns all 0s cleanly.
- Logs with `NaN` or negative values $\to$ treated safely as 0.
- Logs spanning adherence day boundary (3:59 AM vs 4:00 AM) $\to$ correctly separated by `isLogOnAdherenceDay`.

#### 5. Tests Required
- Unit tests covering:
  - Empty log array.
  - Single log and multiple logs on the target adherence day.
  - Logs on adjacent adherence days correctly excluded.
  - Resistance against malformed/NaN nutrients.

#### 6. Acceptance Criteria
- Both screens consume the shared helper.
- Zero rounding or sum divergence between Dashboard and Nutrition Screen for the same day.

---

## 5. Firebase & Stored Data Policy

1. **No Cloud / IAM Mutations**: No Firestore rules, Firebase Functions, or cloud configuration changes are required or authorized.
2. **Backward Compatibility Guarantee**: All changes to `WeeklySnapshot` make legacy fields optional. Existing documents in production Firestore will continue to load without runtime errors.
3. **No Migration Scripts**: Do not attempt to run batch updates or delete historical fields from Firestore.

---

## 6. Final Implementation Verification Checklist

Upon implementation, the executing agent must run and verify all of the following commands sequentially in the foreground from the repository root:

- [ ] **1. Unit Test Suite**:
  ```bash
  npm test
  ```
  *Requirement: All Vitest test files pass with 0 failures.*
- [ ] **2. TypeScript Typecheck & Linting**:
  ```bash
  npm run lint
  ```
  *Requirement: `tsc --noEmit` completes with 0 errors.*
- [ ] **3. Production Vite Bundle Build**:
  ```bash
  npm run build
  ```
  *Requirement: Vite production build completes with exit code 0.*
- [ ] **4. Android Compilation Check** (if any native-adjacent files are touched):
  ```bash
  npm run android:compile
  ```
  *Requirement: Gradle Java compile completes successfully.*
- [ ] **5. Visual & Interaction Sanity Checks**:
  - Onboarding body-fat estimator flags invalid waist/neck measurements without crashing or displaying 5%.
  - ResultsDashboard loads without console errors; reachable detail modals (TDEE, Target BF Range, Mass Index) open and close.
  - Nutrition Screen and Dashboard show identical calorie and macro totals for today.
  - Progress Screen displays "Intake-Based Theoretical Rate" with disclaimer copy.
  - Weekly Report loads historical snapshots without schema errors.

---
*Specification authored and verified against Vaelor engine codebase.*
