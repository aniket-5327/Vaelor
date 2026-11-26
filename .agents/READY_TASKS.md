# Ready tasks

Fully specified work, written while the context that produced it still existed.

**How to use this file.** Paste the preamble from `PROMPT_PREAMBLE.md`, then
write one line: *"Implement task 1 from `.agents/READY_TASKS.md`. Follow it
exactly."* That is the whole workflow. Everything an agent needs — the defect,
the evidence, every call site, the per-site decision, and the acceptance
commands — is below.

**Why this file exists.** A short instruction like "implement" only works when
the ambiguity was removed in advance. It resolves against whatever context
exists; in a fresh session that is nothing, and the gap gets filled by guessing.
These specs are that context, made durable. Written 2026-08-04.

**Rules for adding a task here.** It is not ready unless every one of these is
true: the defect is quoted from real code with `file:line`; every call site is
enumerated, not described; each site has a stated decision; acceptance is a
command whose output can be pasted. If you cannot write those, the task is not
ready — investigate first.

> **Writing a new task? Read `.agents/SPEC_RECIPE.md` first.** It is the
> seven-step procedure every task below was produced by — probe, measure,
> delete the probe, build the table from measured output, a fixture either side
> of every threshold, one mutation per behaviour group with `sed`-verified line
> numbers, acceptance last. It exists because that procedure is mechanical, and
> the person who used to run it is gone.

> [!WARNING]
> **DO NOT BLINDLY TRUST "Status: open".** Tasks may have been completed in a
> previous session without this file being updated. Always verify against the
> actual codebase first before reporting that a task is outstanding.

### How to enumerate call sites without missing three of them

Every spec in this file under-counted at least once on 2026-08-04. All three
misses came from the same habit — trusting a grep pattern. Use all three checks:

1. **`grep "name("` misses function references.** `useState(loadNotificationPrefs)`
   passes the loader without calling it, so the paren never appears. Same for
   anything handed to `.then()`, `map()`, or an event handler. Task 1's spec said
   16 sites; there were 17.
2. **Do not filter out the module's own file.** Task 4's enumeration ran
   `grep -v "^src/utils/templates.ts"` to avoid noise, which hid three internal
   callers — and `markTemplateDeletedLocally` was the worst defect in the whole
   task: `cached.map(...)` over an assumed-empty list writes `[]` back, so
   deleting one template destroyed every other one. A module calling its own
   loader is still a call site.
3. **Change the signature first and let `tsc --noEmit` list them.** This catches
   both misses above, and a missed site becomes a build error instead of a silent
   gap. But it is not sufficient on its own: it only finds code that *calls* the
   loader, never code deriving from React state that was seeded by one. That gap
   is what task 3 exists for.

Use 3 as the enumerator, and 1 and 2 as the sanity check on your stated count.

---

## Getting an agent to draft a spec for you

Every task below was written by hand. That is the expensive part and the part
that does not transfer, so here is how to get most of it drafted.

Split it in two. **Never ask for the defect and the decisions in one prompt** —
you get a worse version of both.

**Prompt 1 — the survey.** An enumerable sweep (see `AGENTS.md` for the shape).
Count the target set yourself first and state the number. Ask for `file:line`,
verbatim quoted code, and what currently happens. **Explicitly forbid
recommendations.** This part is reliable: three clean runs as of 2026-08-04.

**Prompt 2 — the consequence trace.** This is the one that matters, and it is
phrased to avoid asking for a judgement at all:

```
For each site in the table below, answer one question with evidence:

  If this value is WRONG — empty when it should have data, or a default when
  the real setting was unreadable — what gets written to storage or Firestore
  as a result, and by which line?

Trace it. Give me file:line for every step, and paste the real code. If the
value cannot reach a write, say so and show me why: name what consumes it and
stop there. "Display only" is a claim about the whole downstream path, not
about this line — do not assert it without tracing it.

Do not tell me what to do about any of this. Just the traces.
```

**Why it is phrased that way.** Asking "what should this site do?" invites a
plausible answer that is expensive to check. Asking "what gets written if this
is wrong?" produces a chain of `file:line` you can verify in a minute, and the
decision usually falls straight out of it.

This is not theoretical. Task 1's spec labelled five `useState` initializers
"display only" and gave them a `?? []` fallback. That was wrong — mutation
handlers read that state back and persist it, so a failed mount read still let
one delete write [] over intact storage. The trace question above would have
caught it: writing the chain for `App.tsx:646` forces you to check whether
`foodLogs` ever reaches a write, and it does.

---

### Task 46 — Barcode Reliability, Piece-Unit Accuracy, Serving-Size, and Tier 2 India Search Fixes

**Status:** DONE — D1–D7 implemented and verified 2026-11-26 (`npm test`: 43 files / 1,301 tests passed; `npm run lint` & `npm run build` passed; `validate_food_database.py` passed). `firestore.rules` source aligned to `<= 950` kcal / `<= 101g` macros; `firebase deploy --only firestore:rules` remains pending manual approval. Pure Task 46 files (D1, D2, D4, D5, D6, `firestore.rules`) committed separately from pre-existing uncommitted P0–P3 DB-remediation files (`foodSearch.ts`, `NISearchBox.test.ts`, `food_db_checks.py`, `test_nutrition_remediation.py`, `niCoreDatabase.generated.ts`, `tier2/shard_*`).

### OBJECTIVE

Fix seven confirmed nutrition-accuracy and reliability defects in Vaelor's barcode scanner, food search, and food database pipeline. All defects were independently verified against the current working tree.

---

### WHY

Seven defects interact to produce silent wrong calorie logs, broken barcode cache behaviour for Indian high-fat products, and suppressed Tier 2 Indian food search results.

#### D1 — Piece-unit multiplier computes per-100g instead of per-piece weight

**File:** `src/components/Nutrition/BarcodeScannerWorkspace.tsx:220-226`

```ts
} else if (scannedUnit === "piece") {
  multiplier = qty;
}
```

`multiplier = qty` means 1 piece logs `1 × scannedProduct.calories`. But `scannedProduct.calories` is **per-100g**. Selecting `"piece"` for a 50g rasgulla logs 50 kcal instead of 25 kcal (the correct 50/100 × 50 = 25 kcal, or rather using the product's own parsed `servingSizeGrams`).

Correct formula when `scannedProduct.hasServingSize && servingSizeGrams > 0`:

```
multiplier = (qty * servingSizeGrams) / 100
```

When no serving size is known, fall back to `qty * (gramsPerPiece ?? 100) / 100`.

**All call sites inside this block:**

| Line | Code | Decision |
|------|------|----------|
| L220-226 | `multiplier = qty` for `scannedUnit === "piece"` | CHANGE to `(qty * resolvedPieceGrams) / 100` |

Where `resolvedPieceGrams` = `scannedProduct.servingSizeGrams > 0 ? scannedProduct.servingSizeGrams : 100`.

**Downstream:** `calcNI` in `src/utils/niHelpers.ts:36-46` multiplies `food.cal × multiplier` — this is correct if `multiplier` is `grams/100`. No change needed in `calcNI`.

#### D2 — `syntheticNIFood` omits `gramsPerPiece`; recent-foods recall regresses to 100g

**File:** `src/components/Nutrition/BarcodeScannerWorkspace.tsx:644-654`

`syntheticNIFood` only sets `gramsPerServing`. It never sets `gramsPerPiece`. When the user recalls this food from the recent-foods list, `resolveGrams("piece", ...)` in `src/utils/niHelpers.ts:16-34` falls back to `food.gramsPerPiece ?? 100`, always 100g, regardless of the original scan's piece weight.

**Fix:** When `servingSizeGrams > 0`, also set `gramsPerPiece: servingSizeGrams` on the `syntheticNIFood` object.

**All call sites:**

| Location | Code | Decision |
|----------|------|----------|
| `BarcodeScannerWorkspace.tsx:~647` | `syntheticNIFood` construction, missing `gramsPerPiece` | ADD `gramsPerPiece: servingSizeGrams > 0 ? servingSizeGrams : undefined` |

#### D3 — `extract_piece_weight_g` misses piece-weight for items with `serving_unit="serving"`

**File:** `scripts/food_db_checks.py:200-208`

```python
if record.get("serving_unit") == "piece" and not is_liquid_or_beverage_item(...):
    sw = record.get("serving_weight_g")
    ...
return None
```

Products such as `Bikaji - Rasgulla` (`off_8906005502063`) have `serving_unit="serving"` but `serving_size="1 piece (50g)"`. The piece-text is in the `serving_size` string but the branch never fires because `serving_unit != "piece"`.

**Fix:** Add a secondary fallback: when `serving_unit` is `"serving"` (or any non-piece unit) and `serving_size` matches a pattern like `"N piece(s) (Xg)"` or `"N piece(s)"`, extract `X` from the text.

```python
# Proposed secondary fallback (insert before `return None`):
import re
serving_size_str = record.get("serving_size", "") or ""
m = re.match(r"^\d+\s+pieces?\s*\((\d+(?:\.\d+)?)\s*g\)", serving_size_str, re.IGNORECASE)
if m and not is_liquid_or_beverage_item(record):
    return round(float(m.group(1)), 1)
```

This is a pipeline-only fix. After running the fix, the tiered database generator must be re-run to propagate `gramsPerPiece` into Tier 2 tuples.

**All call sites of `extract_piece_weight_g`:**

| File | Line | Usage | Decision |
|------|------|-------|----------|
| `scripts/food_db_checks.py` | definition | Used internally by DB check pipeline | CHANGE — add regex fallback |
| `scripts/ingest_phase2_expansion.py` | (search for `extract_piece_weight_g` or inline equivalent) | CHECK — may duplicate this logic | Verify and apply same regex |
| `scripts/generate_tiered_databases.py` | (search for `gramsPerPiece` / `piece_g`) | Consumes `extract_piece_weight_g` output | Re-run after fix |

Enumerate all call sites with `Select-String -Path "scripts\*.py" -Pattern "extract_piece_weight_g"` before editing.

#### D4 — `hasServingSize = false` erases legitimate 100g labelled servings

**File:** `src/utils/offParser.ts:280-282`

```ts
if (hasServingSize && servingSizeGrams === 100) { hasServingSize = false; }
```

Any product labelled with a genuine 100g serving (single-serve dahi cups, protein RTDs, ghee sachets) has `hasServingSize` forced to `false`. The UI hides the `"serving"` button, forcing the user to log in grams and manually enter `100`.

**Fix:** Delete lines 280-282 entirely. The `"serving"` option is no more confusing for 100g than for 95g or 105g.

**Downstream:** `hasServingSize` gates the `"serving"` unit button in `BarcodeScannerWorkspace.tsx` near L970 and feeds into `syntheticNIFood` construction. No other call sites set `hasServingSize` to `false` for a valid serving.

**All call sites that read `hasServingSize`:**

Enumerate with `Select-String -Path "src/**" -Pattern "hasServingSize" -Recurse`. Expect: `offParser.ts` (producer), `barcodeCache.ts` (passthrough), `BarcodeScannerWorkspace.tsx` (consumer). Confirm before editing.

**Risk:** If the original intent was to avoid presenting a "serving = 100g" button that is indistinguishable from "per 100g", the fix exposes it. This is intentional — `servingSizeDisplay` (e.g. `"100 ml"` or `"1 cup"`) makes the distinction clear in context.

#### D5 — Calorie/macro ceiling mismatch: parser accepts 950 kcal, write gate rejects > 900 kcal

**Files:**
- `src/utils/offParser.ts:72` — `MAX_KCAL_PER_100G = 950`
- `src/utils/barcodeCache.ts:39-40` — `BARCODE_CACHE_MAX_CALORIES = 900; BARCODE_CACHE_MAX_MACRO_GRAMS = 100`
- `src/utils/barcodeCache.ts:67-74` — `isProductInRange` enforces `<= 900` on write
- `src/utils/barcodeCache.ts:126-141` — `sanitizeBarcodeCacheDoc` enforces `<= 900` on read
- `src/utils/firebase.ts:1515` — `isValidBarcodeCacheProduct(product)` gate before Firestore write

**Impact:** Pure ghee (~900 kcal/100g), coconut oil (~862 kcal), and high-fat products up to 950 kcal parse successfully from OFF. The scan displays correct nutrition. But `isValidBarcodeCacheProduct` → `isProductInRange` returns `false` at `firebase.ts:1515` before the write, so the entry is **never written to the shared Firestore cache**. On read, `sanitizeBarcodeCacheDoc` rejects any ghee doc written by another client using different bounds. The user gets correct scan results once but every subsequent scan of that barcode re-fetches live from OFF.

**Fix — client-side (no Firestore rules deploy needed):**

Raise `barcodeCache.ts` constants to match `offParser.ts`:

```ts
// barcodeCache.ts:39-40
const BARCODE_CACHE_MAX_CALORIES = 950;   // was 900 — aligns with offParser.ts:72
const BARCODE_CACHE_MAX_MACRO_GRAMS = 101; // was 100 — aligns with offParser.ts:73
```

This makes `isProductInRange`, `isValidBarcodeCacheProduct`, and `sanitizeBarcodeCacheDoc` accept the same range the parser already trusts. No `offParser.ts` change needed.

**Fix — Firestore rules (requires manual deploy, separate step):**

`firestore.rules:295-301` and `firestore.rules:310-316` enforce `calories <= 900` and `protein/carbs/fat <= 100`. After raising the client constants, the rules are still more restrictive. Products between 901–950 kcal will be blocked server-side even if the client writes them.

The implementer must:
1. Update `firestore.rules` to `calories <= 950` and macros `<= 101`.
2. Run `firebase deploy --only firestore:rules` explicitly (DO NOT deploy automatically; get user confirmation first).
3. Update `firestore.rules:310-316` (user corrections block) consistently.

**All call sites of `isProductInRange` / `isValidBarcodeCacheProduct`:**

| File | Line | Usage | Decision |
|------|------|-------|----------|
| `barcodeCache.ts:67-74` | `isProductInRange` definition | CHANGE constants |
| `barcodeCache.ts:83-95` | `isValidBarcodeCacheProduct` calls `isProductInRange` | No change — inherits fix |
| `barcodeCache.ts:126-141` | `sanitizeBarcodeCacheDoc` enforces same constants | CHANGE constants (same file) |
| `firebase.ts:1515` | `isValidBarcodeCacheProduct(product)` write gate | No change — inherits fix |
| `firestore.rules:295-301` | Server-side read/write validation | Manual deploy required |
| `firestore.rules:310-316` | User corrections validation | Manual deploy required |

#### D6 — No offline bundled barcode fallback; `off_890*` Indian items unreachable offline

**File:** `src/components/Nutrition/BarcodeScannerWorkspace.tsx:264-298`

Lookup chain: L1 (localStorage) → L2 (Firestore) → L3 (live OFF API, 8000ms timeout). No fallback to bundled Tier 1/Tier 2 data.

**Root cause:** `niDatabase.ts` exports only `NIFood[]` with no barcode field. `generate_tiered_databases.py` strips `id` and barcode fields when building tuples — no barcode→food index exists in the bundle.

**Impact:** Offline or first-load scan of any `off_890*` Indian barcode fails even though the product is in Tier 2. Example: `off_8906005502063` (Bikaji Rasgulla) is in Tier 2 but unreachable by barcode.

**Fix:** Build a minimal barcode→food lookup index from `off_*` records in the canonical database during generation. Store it as a small JSON file imported by the barcode scanner.

**Specification for the index:**

```ts
// src/utils/niBarcodeLookup.generated.ts
// Generated by scripts/generate_barcode_lookup.py
// Key: barcode string (digits only, no "off_" prefix)
// Value: NI-compatible object with same shape as NIFood
export const NI_BARCODE_LOOKUP: Record<string, {
  name: string; cal: number; pro: number; carb: number; fat: number;
  category: string; servingG?: number; gramsPerPiece?: number;
}> = { ... };
```

**New script:** `scripts/generate_barcode_lookup.py`
- Reads `docs/data/canonical_food_database_v4.jsonl.gz`.
- Filters records where `food_id` starts with `off_` and `food_id` matches the barcode format after stripping the prefix.
- Outputs `src/utils/niBarcodeLookup.generated.ts`.
- Must be re-run whenever the canonical database is regenerated.

**Integration in `BarcodeScannerWorkspace.tsx`:**

After L2 (Firestore miss) and before L3 (live OFF fetch), add:

```ts
// L2.5 — offline bundled barcode fallback
import { NI_BARCODE_LOOKUP } from "../../utils/niBarcodeLookup.generated";
const digits = barcode.replace(/^off_/, "");
const bundled = NI_BARCODE_LOOKUP[digits];
if (bundled) {
  // Convert to BarcodeCacheDoc-compatible shape and return
  ...
}
```

**Size estimate:** ~890 Indian barcodes × ~100 bytes each ≈ 89 KB additional bundle. Acceptable given existing tier2 shards are already in this range.

**Provenance rule (from AGENTS.md Rule 7):** Every entry in the lookup index must cite `food_id` (the barcode), `food_name`, and `canonical_source` from the database. The generator must write a comment header with snapshot date.

**All new files:**

| File | Type | Action |
|------|------|--------|
| `scripts/generate_barcode_lookup.py` | NEW script | Write and test before wiring |
| `src/utils/niBarcodeLookup.generated.ts` | GENERATED | Output of the new script |

#### D7 — Tier 1 QSR saturation suppresses Tier 2 India results at 15 strong matches

**File:** `src/utils/foodSearch.ts:223,938-958`

```ts
export const TIER2_SUFFICIENT_STRONG_MATCHES = 15; // L223

export function shouldQueryTier2(query, tier1Results, _debouncedQuery): boolean {
  ...
  for (const food of tier1Results) {
    if (scoreFoodCandidate(food, ctx).isStrongMatch) {
      strongCount++;
      if (strongCount >= TIER2_SUFFICIENT_STRONG_MATCHES) {
        return false; // L952
      }
    }
  }
  return true;
}
```

**Single call site:** `src/components/NISearchBox.tsx:134`

```ts
if (!shouldQueryTier2(query, tier1Results, debouncedQuery)) {
  setExtendedResults([]);
  return;
}
```

**Impact:** A query like `"pizza"` returns 15+ strong Tier 1 matches (McDonald's, Domino's, Pizza Hut — all in Tier 1 as confirmed: T1 India+IN = 1,994). `shouldQueryTier2` returns `false`. `setExtendedResults([])` clears Tier 2. `results = tier1Results` (NISearchBox.tsx:151). Tier 2 Indian-specific variants (e.g. `Bikaji`, `Haldiram's` Tier 2 entries) never appear.

**Fix — smallest safe change:**

The threshold of 15 is too low for multi-brand queries. Options:

**Option A (recommended):** Raise `TIER2_SUFFICIENT_STRONG_MATCHES` from `15` to `30`.
- Probe required: run `searchFoods("pizza")` and `searchFoods("chicken")` on the Tier 1 database and count `isStrongMatch` results. 30 must exceed the realistic maximum for any single query so Tier 2 is always consulted for plausible Indian additions.
- This one-line change is in `foodSearch.ts:223` only.

**Option B (alternative):** Add a source-aware bypass: always query Tier 2 when any `GLOBAL_SYNONYM_MAP` entry for the query maps to an Indian-specific alias.
- More complex, more targeted, harder to test.

Recommend Option A. The implementer must probe current Tier 1 strong-match counts for at least `pizza`, `chicken`, `rice`, and `biryani` before choosing the final threshold value and writing it into this spec. Do not invent a threshold from reasoning alone.

---

### FILES IN SCOPE

```text
src/components/Nutrition/BarcodeScannerWorkspace.tsx   (D1, D2, D6)
src/utils/offParser.ts                                 (D4)
src/utils/barcodeCache.ts                              (D5)
src/utils/firebase.ts                                  (D5 — read only; write gate inherits from barcodeCache.ts)
src/utils/foodSearch.ts                                (D7)
scripts/food_db_checks.py                              (D3)
scripts/generate_barcode_lookup.py                     (D6 — NEW file)
src/utils/niBarcodeLookup.generated.ts                 (D6 — GENERATED output)
firestore.rules                                        (D5 — manual deploy, separate step)
```

Nothing else unless a measured dependency requires it. Stop and document any additional file before modifying it.

---

### DO NOT

- Do NOT modify `src/utils/niHelpers.ts` — `calcNI` and `resolveGrams` are correct. The bugs are upstream.
- Do NOT modify `src/utils/niDatabase.ts` — `NIFood[]` structure is correct. D6 adds a parallel index, not a schema change.
- Do NOT modify `generate_tiered_databases.py` for D6 — build a separate `generate_barcode_lookup.py` to keep generation pipelines independent.
- Do NOT reset, clean, revert, or discard the dirty working tree. Protect all pre-existing changes.
- Do NOT deploy Firestore rules without explicit user confirmation.
- Do NOT raise `MAX_KCAL_PER_100G` in `offParser.ts` — it is already the high-water mark. Only the cache constants change.
- Do NOT modify `android/`, `docs/data/*.jsonl*`, or any file in `src/utils/tier2/` as part of this task.
- Do NOT touch production test files to make a check pass.

---

### IMPLEMENTATION BATCHES

Implement in this order. Each batch must pass `npm test && npm run lint && npm run build` before the next begins.

**Batch 1 — Piece-unit nutrition accuracy (D1 + D2)**

Files: `src/components/Nutrition/BarcodeScannerWorkspace.tsx`

1. At L220-226: change `multiplier = qty` to `multiplier = (qty * (scannedProduct.servingSizeGrams > 0 ? scannedProduct.servingSizeGrams : 100)) / 100`.
2. In `syntheticNIFood` construction (~L647): add `gramsPerPiece: servingSizeGrams > 0 ? servingSizeGrams : undefined`.

Both changes are in the same file. Implement together.

**Batch 2 — Serving-size erasure (D4)**

Files: `src/utils/offParser.ts`

Delete L280-282. Run `Select-String -Path "src/**" -Pattern "hasServingSize" -Recurse` to confirm no other consumer depends on the erased behaviour.

**Batch 3 — Cache ceiling alignment (D5 — client only)**

Files: `src/utils/barcodeCache.ts`

Raise `BARCODE_CACHE_MAX_CALORIES` from 900 to 950. Raise `BARCODE_CACHE_MAX_MACRO_GRAMS` from 100 to 101.

Then identify the matching `firestore.rules` lines (L295-301 and L310-316) and prepare the diff for user review. Do NOT deploy without explicit user instruction.

**Batch 4 — Pipeline piece-weight fix (D3)**

Files: `scripts/food_db_checks.py` (and any ingest script that duplicates `extract_piece_weight_g`)

Add the regex fallback for `serving_unit="serving"` with piece text. Re-run the tiered database generator if the pipeline is set up and the database is regenerable in the working tree. If not, document the re-run as a separate step and stop.

**Batch 5 — Offline barcode index (D6)**

Files: `scripts/generate_barcode_lookup.py` (NEW), `src/utils/niBarcodeLookup.generated.ts` (GENERATED), `src/components/Nutrition/BarcodeScannerWorkspace.tsx`

1. Write `generate_barcode_lookup.py`. Run it and verify output size and record count.
2. Wire the lookup into `BarcodeScannerWorkspace.tsx` between L2 and L3.

**Batch 6 — Tier 2 threshold (D7)**

Files: `src/utils/foodSearch.ts`

Probe Tier 1 strong-match counts for `pizza`, `chicken`, `rice`, `biryani`, `dosa` before changing anything. Choose a threshold ≥ the highest measured strong-match count + 5. Change `TIER2_SUFFICIENT_STRONG_MATCHES` to that value. The NISearchBox.tsx call site needs no change — it inherits the new threshold automatically.

---

### TRAPS

- `BarcodeScannerWorkspace.tsx` line numbers drift between sessions. Verify exact line numbers with `Select-String` before every edit.
- `syntheticNIFood` is used to populate recent foods. Adding `gramsPerPiece` there must not break the `NIFood` type contract. Verify `NIFood` in `src/types.ts` already has `gramsPerPiece?: number` as an optional field — it does (confirmed L170-179 of types.ts).
- `extract_piece_weight_g` has the form `if serving_unit == "piece"`. The fix adds an `elif` or secondary `if` before `return None`. Never collapse the existing `"piece"` branch — it still handles explicit piece-unit records correctly.
- D5 is two changes with different authorization levels. The `barcodeCache.ts` change requires no special authorization. The `firestore.rules` change requires explicit user confirmation before deploy. Keep them in separate git commits or at minimum document them separately in the disclosure.
- For D6, the barcode in the canonical DB is in the `food_id` field as `off_<digits>`. Strip the `off_` prefix to match the raw scanner barcode string. EAN-13 barcodes are 13 digits. Verify alignment against `isValidBarcodeFormat` in `barcodeCache.ts:52-53` (`/^[0-9]{8,14}$/`).
- For D7, probe actual counts — do not use the threshold 30 without measuring. If `searchFoods("pizza", NI_CORE_DATABASE)` already returns fewer than 15 strong matches, the defect may be less acute than assumed. But the threshold should still be at least 25 to give headroom.
- `isStrongMatch` requires `!isFuzzyMatch && !isIncidentalSub && (exactCanonicalMatch || exactNormalizedMatch || exactSynonymMatch || exactPrefixMatch || wordBoundaryPos !== -1)` (foodSearch.ts:746-753). Fuzzy and incidental-substring matches are excluded from the count, which is correct. The probe must count only `isStrongMatch === true` results.

---

### ACCEPTANCE

Reply with these headings, in order, real pasted output only:

```text
### Batch verification

#### Batch 1 (D1 + D2)
Targeted code diff for BarcodeScannerWorkspace.tsx — multiplier formula and gramsPerPiece addition.
npm test (all pass)
npm run lint
npm run build

#### Batch 2 (D4)
Targeted code diff — deleted lines 280-282 from offParser.ts.
Select-String output for hasServingSize (all call sites listed).
npm test
npm run lint
npm run build

#### Batch 3 (D5 — client)
Targeted code diff — barcodeCache.ts constants.
firestore.rules diff (DO NOT deploy — paste diff only, await user confirmation).
npm test
npm run lint
npm run build

#### Batch 4 (D3)
Targeted code diff — food_db_checks.py regex fallback.
Manual test: python -c "from scripts.food_db_checks import extract_piece_weight_g; ..." showing 50.0 for the Bikaji Rasgulla record.
(Or inline equivalent probe showing the fix works.)
npm test
npm run lint
npm run build

#### Batch 5 (D6)
generate_barcode_lookup.py run output: record count, file size, first 5 entries.
Targeted diff for BarcodeScannerWorkspace.tsx — L2.5 offline fallback.
npm test
npm run lint
npm run build

#### Batch 6 (D7)
Probe output: strong-match counts for pizza / chicken / rice / biryani / dosa in Tier 1.
Chosen TIER2_SUFFICIENT_STRONG_MATCHES value with justification.
Targeted code diff — foodSearch.ts:223 only.
npm test
npm run lint
npm run build

### Mutation verification

Mutation 1: In BarcodeScannerWorkspace.tsx, revert multiplier to `multiplier = qty`.
Expected: test verifying 50g piece (1 piece × 50g serving) logs 25 kcal fails; instead logs 50 kcal.
Observed: <paste failing test output>
Business impact: Every piece-unit barcode scan logs 100g worth of calories regardless of actual piece weight.

Mutation 2: In BarcodeScannerWorkspace.tsx, remove gramsPerPiece from syntheticNIFood.
Expected: test verifying recent-food recall of a 50g piece item uses 50g gramsPerPiece fails.
Observed: <paste failing test output>
Business impact: Recent-food piece recall always uses 100g fallback.

Mutation 3: In offParser.ts, re-add `if (hasServingSize && servingSizeGrams === 100) { hasServingSize = false; }`.
Expected: test verifying hasServingSize=true is preserved for a 100g serving fails.
Observed: <paste failing test output>
Business impact: Products with legitimate 100g servings hide the "serving" unit option.

Mutation 4: In barcodeCache.ts, change BARCODE_CACHE_MAX_CALORIES back to 900.
Expected: test verifying a 920 kcal/100g product is accepted by isValidBarcodeCacheProduct fails.
Observed: <paste failing test output>
Business impact: Ghee, coconut oil, and similar high-fat Indian staples are never written to the shared barcode cache.

Mutation 5: In foodSearch.ts, change TIER2_SUFFICIENT_STRONG_MATCHES to 1.
Expected: test verifying shouldQueryTier2 returns true for a query with 10 strong Tier 1 matches fails (returns false instead).
Observed: <paste failing test output>
Business impact: Tier 2 is suppressed after a single Tier 1 hit, hiding most Indian Tier 2 results.

### git status --short
<paste real output — only files in scope and READY_TASKS.md may appear; no tier2 shards, no android/, no docs/data/>
```

---

### DISCLOSURE

**Files modified by this spec task:** `.agents/READY_TASKS.md` only.

**Temporary files:** None.

**Implementation:** None.

**Firebase:** Not accessed or modified. Firestore rules change flagged as requiring manual user-authorized deploy.

**Unverified:** D7 threshold value is not yet measured. The spec requires the implementer to probe Tier 1 strong-match counts before choosing a final threshold. All other defects are verified against current code.

**Verification:** All seven defects were independently verified against the current working tree in this session. File:line references checked against code read this session, not prior audit reports.

---

### Task 43 — Replace journey-relative week numbering with canonical Monday–Sunday calendar weeks

**Status:** OPEN — specification written 2026-09-06 after independent repository audit + Anti-Gravity audit reconciliation. No implementation performed.

### OBJECTIVE

Replace Vaelor's journey-relative `Day 1–7`, `Day 8–14`, … weekly model with one canonical **Monday–Sunday calendar-week model** for calendar-week features, while preserving the separate 04:30 adherence-day model and separate rolling 7-day analytics model. Historical weekly snapshots must never be silently relabeled as calendar weeks without an explicit migration/recomputation policy.

### FILES IN SCOPE

```text
src/App.tsx
src/types.ts
src/utils/timeTracker.ts
src/utils/recoveryEngine.ts
src/utils/trainingEngine.ts
src/utils/firebase.ts
src/utils/storageSync.ts
src/components/WeeklyReportScreen.tsx
src/components/ProgressScreen.tsx
src/components/RecoveryScreen.tsx
firestore.rules
src/utils/trainingIntelligence.test.ts
src/utils/recoveryEngine.test.ts
src/utils/storageSync.test.ts
src/components/TodayLoggedMeals.test.ts
src/components/BiomechanicalSandbox.test.ts
src/utils/bioCalculators.test.ts
```

Nothing else unless measurement proves a directly required dependency; stop and document any additional file before modifying it.

### WHY

The current repository contains multiple independent date models. The Weekly Snapshot generator in `src/App.tsx` derives `currentActiveWeek = Math.ceil(daysSinceStart / 7)` and then uses `(wNum - 1) * 7 + 1` / `wNum * 7` to construct each report window. It labels snapshots `Week ${wNum} Complete` and `Days ${weekStartDayNum}-${weekEndDayNum}`. These semantics are persisted in `WeeklySnapshot` and in Firestore documents whose IDs are `week-${weekNumber}`. The snapshot interface contains `weekNumber`, `weekStartDay`, `weekEndDay`, `label`, and `dayRange`. fileciteturn4file0L2-L2 fileciteturn13file0L2-L2 fileciteturn10file0L2-L2

The 04:30 adherence-day model is separate and must remain intact. `getAdherenceDate()` subtracts four hours and thirty minutes before deriving the adherence date, and `resolveAdherenceDay()` prefers the creation-time stamped value. fileciteturn3file0L2-L2

The Recovery engine is also a separate rolling 7-day system: `oneWeekAgoTs = currentTime - 7 * msPerDay`, followed by filtering recent logs from that timestamp. This must not be converted to Monday–Sunday merely because the calendar-week model changes. fileciteturn11file0L2-L2

Progress currently has its own modulo-7 cycles derived from the first timestamp of each log type and renders `Day 1–Day 7` for sleep/calories. Those independent cycles can be out of phase across log types, so calendar-week consumers must be brought onto one canonical week boundary instead of retaining separate modulo-7 definitions. fileciteturn12file0L2-L2

The repository process requires measurement before expected values are written into a READY_TASK and requires exactly one task, explicit engineering decisions, re-verified line references, and acceptance commands last. `.agents/SPEC_RECIPE.md` and `.agents/SPEC_WRITER.md` require this sequence and prohibit implementation during specification work. fileciteturn16file0L2-L2 fileciteturn17file0L2-L2

### ENGINEERING DECISION

**Decision boundary 1 — preserve separate time models.**

Rejected: converting every seven-day calculation to Monday–Sunday.

Reason: Recovery is explicitly a trailing seven-day physiological window, and calibration is a consecutive-day streak model. These are not calendar-week concepts. The change therefore targets calendar-week consumers only.

Selected: define one canonical Monday–Sunday week model for features that conceptually mean a calendar week, while preserving the existing 04:30 adherence-day model and rolling 7-day Recovery model.

**Decision boundary 2 — do not silently relabel existing persisted snapshots.**

Rejected: reassign existing `week-0001`, `week-0002`, … snapshots to new calendar boundaries by changing their labels/metadata only.

Reason: snapshots contain derived scores, narratives, weight trends, and training aggregates computed from their original window. Relabeling without recomputation would make the stored metadata disagree with the data underlying the metrics. The Firestore document ID is currently derived from `weekNumber`, so naïvely generating the new Week 1 under the same key can overwrite the old Week 1 document. fileciteturn13file0L2-L2 fileciteturn10file0L2-L2

Selected: the implementation must explicitly preserve, migrate/recompute, or reset historical snapshots according to the final migration policy. It must not silently mix old journey-relative snapshots and new calendar snapshots under the same semantic identity.

**Decision boundary 3 — exact Monday boundary semantics must be explicit.**

Rejected: assuming that “calendar week” automatically means “Monday 04:30 → following Monday 04:30.”

Reason: Vaelor currently has a 04:30 adherence-day concept, but “calendar week” normally denotes Monday through Sunday at calendar boundaries. The repositories' existing code does not prove that these two concepts should be merged.

Selected: the final implementation must define, test, and centralize the exact relationship between raw timestamps, stamped adherence days, and Monday–Sunday calendar-week membership. Do not infer this silently from the 04:30 model.

**Decision boundary 4 — one canonical week helper.**

Rejected: retaining independent week arithmetic in App.tsx, ProgressScreen.tsx, and future screens.

Reason: the current Progress implementation already maintains independent modulo-7 cycles. Independent definitions create semantic divergence.

Selected: introduce one canonical calendar-week calculation seam and route calendar-week consumers through it. The exact API/key format must be chosen from the measured repository architecture during implementation; this spec deliberately does not invent a signature.

### TRAPS

- `getAdherenceDate()` is not the same thing as calendar-week membership. Preserve the 04:30 rollover unless a separate explicit requirement changes it. fileciteturn3file0L2-L2
- `computeRecoveryData()` uses a rolling seven-day window. Do not replace it with Monday–Sunday. fileciteturn11file0L2-L2
- `computeWeeklyTrainingSummary()` accepts explicit `startTime` / `endTimeExclusive`; the week semantics belong to its caller, not the aggregation function itself. fileciteturn29file0L2-L2
- `WeeklySnapshot.weekNumber` currently participates in Firestore identity. A schema/identity change requires coordinated Firebase/rules/storage handling. fileciteturn10file0L2-L2
- Progress has independent modulo-7 cycles for sleep, weight, and calorie charts. Do not leave calendar-week consumers split across old and new definitions. fileciteturn12file0L2-L2
- Historical snapshot objects include scoreVersion and many derived values. Do not recompute or relabel history implicitly. fileciteturn13file0L2-L2
- `Date.prototype.getDay()` uses Sunday=0 and Monday=1; Monday-first indexing must be implemented deliberately and tested at both Monday and Sunday boundaries.
- Do not use fixed `86400000` arithmetic across local-calendar boundaries where DST can alter wall-clock time; prefer calendar-date operations or a measured timezone-safe strategy.
- Existing repository guidance requires real probe output for expected values. Do not invent numeric acceptance values from arithmetic alone. fileciteturn16file0L2-L2

### TARGET SET

The repository audits established the primary migration surface below, but **this task requires the implementer/spec reviewer to re-enumerate and verify every site before editing** because current line numbers are not durable and search results can miss indirect references.

#### Calendar-week consumers — 4 primary groups

1. `src/App.tsx` — weekly snapshot generation/backfill and its persisted metadata.
2. `src/components/WeeklyReportScreen.tsx` — weekly report presentation and any locally derived week range.
3. `src/components/ProgressScreen.tsx` — sleep/weight/calorie seven-day cycles and labels.
4. Callers of `computeWeeklyTrainingSummary()` and any downstream code that supplies or interprets weekly ranges.

#### Time models that must be explicitly preserved — 3 groups

1. `src/utils/timeTracker.ts` — 04:30 adherence-day semantics.
2. `src/utils/recoveryEngine.ts` / `src/components/RecoveryScreen.tsx` — rolling 7-day Recovery semantics and consecutive calibration semantics.
3. `src/utils/usageLimits.ts` and daily-usage consumers — calendar-midnight quota semantics. These files are not in the initial mutation surface because the audit found no dependency on calendar-week identity; verify and leave untouched unless a direct dependency is proven.

#### Persistence surfaces — 4 groups

1. `WeeklySnapshot` type/schema.
2. LocalStorage weekly snapshot loading/saving/cleaning.
3. Firestore weekly snapshot document identity and writes.
4. Firestore rules for the weeklySnapshots subcollection.

### FINDINGS

1. The current Weekly Snapshot implementation is explicitly journey-relative. fileciteturn4file0L2-L2
2. Firestore snapshot IDs are deterministic from integer weekNumber (`week-0001`, etc.). fileciteturn10file0L2-L2
3. Raw food, sleep, weight, and workout logs are not identified by a stored week number; their timestamps/adherence-day fields remain the raw source data. This means the primary migration object is derived week grouping and snapshot persistence, not rewriting raw logs.
4. Recovery's rolling 7-day semantics are independent of calendar-week semantics. fileciteturn11file0L2-L2
5. The current Progress modulo-7 cycle is independently anchored per log type. fileciteturn12file0L2-L2
6. `computeWeeklyTrainingSummary()` is already a pure bounded-window aggregator. fileciteturn29file0L2-L2
7. The June 12, 2026 commit that introduced journey-relative weeks deliberately replaced a prior Mon–Sun model. The migration therefore reverses an intentional product decision and must not assume the old implementation is still present elsewhere. fileciteturn27file0L3-L7

### DO NOT

- Do not modify `computeRecoveryData()` from rolling 7-day semantics merely to make it fit Monday–Sunday.
- Do not modify `getAdherenceDate()` or the 04:30 adherence-day rollover as collateral work.
- Do not silently rename existing historical snapshots to calendar-week labels.
- Do not overwrite Firestore `week-XXXX` documents with semantically different windows without an explicit migration decision.
- Do not rewrite raw food/sleep/weight/workout log schemas unless a directly measured dependency proves it necessary.
- Do not retain separate calendar-week arithmetic in multiple screens after the migration.
- Do not change unrelated daily usage, notification, streak, or macrocycle duration semantics merely because they contain the word “day” or “week”.
- Do not add implementation code while producing or reviewing this task.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```text
### Current-tree line-reference re-check
<re-verify every file:line cited by this task against the clean tree; include the actual command output>

### Target-set enumeration
<show the command(s) used to enumerate calendar-week sites and the resulting counted set; every returned site must appear in the final migration table>

### Probe results — boundary matrix
<real probe output covering at minimum: Sunday→Monday boundary, Monday→Sunday span, current-day/in-progress week, first-day/partial-history behavior, a timestamp before/after 04:30, and a timezone/DST-sensitive case where supported>

### Historical snapshot probe
<real probe output showing what existing WeeklySnapshot data/keying would do under the candidate migration strategy; include collision/orphan behavior>

### npm test
<paste real output>

### npm run lint
<paste real output>

### npm run build
<paste real output>

### Mutation Verification
<one block per mutation selected from each behavior group, with Mutation, Expected Behaviour, Observed Behaviour, Business Impact; every mutation must be applied, measured, and reverted>

### git status --short
<paste real output — only .agents/READY_TASKS.md may be modified for this specification task>
```

Acceptance is last by repository rule. The implementation task that follows this spec must preserve these same semantic boundaries and must not substitute a rolling seven-day model for a calendar week or vice versa.

### DISCLOSURE

**Files modified:** `.agents/READY_TASKS.md` only.

**Temporary files:** None created by this writing pass.

**Implementation:** None.

**Firebase:** Not accessed or modified.

**Unverified:** Production Firestore contents were not inspected; live user snapshot distribution and any external migration tooling remain unverified. The exact product policy for historical snapshots and partial first calendar weeks is intentionally left for measured implementation/spec review rather than invented here.

**Verification:** Repository process files, current source excerpts, current package scripts, and the historical journey-week commit were read from the live `main` tree before this task was appended. No application code or production tests were changed.

---

### Task 44 — Modular Training Load Metadata, Bodyweight/Dumbbell Semantics, Exercise-Level Intensity, and Calibration Safety Gate

**Status:** OPEN — specification written 2026-09-08 after independent repository audit + Anti-Gravity audit reconciliation. No implementation performed.

### OBJECTIVE

Implement modular exercise-load metadata resolution (`getExerciseLoadMetadata`), calibrate practical load slider ceilings per exercise category, enforce correct bodyweight and single-hand dumbbell load semantics without altering historical logs or calculations, introduce a 1–5 exercise-level qualitative effort/intensity rating on `WorkoutLog`, and gate training set recommendations behind the canonical 7-day Recovery calibration state (`recoveryData.calibrationComplete`).

### FILES IN SCOPE

```text
src/types.ts
src/utils/trainingLoadMetadata.ts (NEW)
src/components/Training/WorkoutLogModal.tsx
src/components/Training/TemplateSessionModal.tsx
src/components/TrainingScreen.tsx
src/utils/storageSync.ts
src/utils/trainingLoadMetadata.test.ts (NEW)
src/utils/storageSync.test.ts
src/utils/trainingIntelligence.test.ts
```

Nothing else unless measurement proves a directly required dependency; stop and document any additional file before modifying it.

### WHY

The Training feature currently exhibits five distinct load-logging and gating limitations:

1. **Unbounded global 300 kg slider across all 382 exercises**:
   In `src/components/Training/WorkoutLogModal.tsx:141-148`:
   ```ts
   const updateCurrentLoad = (val: number) => {
     const clamped = Math.min(300, Math.max(0, Math.round(val * 2) / 2));
     setSetLoads((prev) => {
       const next = [...prev];
       next[currentSetIndex] = clamped;
       return next;
     });
   };
   ```
   and lines 331-335:
   ```tsx
   <input
     type="range"
     min={0}
     max={300}
     step={0.5}
     value={currentLoad}
     onChange={(e) => updateCurrentLoad(parseFloat(e.target.value))}
     className="w-full accent-[var(--color-info)] h-2 bg-[var(--surface-default)] rounded-lg cursor-pointer transition-all"
   />
   ```
   and identical lines in `src/components/Training/TemplateSessionModal.tsx:141-147` and `375-380`.
   Lateral raises, dumbbell bicep curls, rear delt flies, wrist curls, and planks are presented with a 300 kg ceiling, making granular load adjustment difficult on touchscreen sliders and allowing physically absurd entries.

2. **Bodyweight load behavior confusion**:
   In `src/components/Training/WorkoutLogModal.tsx:314`:
   ```tsx
   {currentLoad === 0 ? "Bodyweight / Unweighted" : `${formatSetCount(setsPerformed)} total`}
   ```
   and in `src/components/Training/TemplateSessionModal.tsx:358`:
   ```tsx
   {currentSetLoad === 0 ? "Bodyweight / Unweighted" : `${formatSetCount(currentNumSets)} total`}
   ```
   30 pure bodyweight exercises (e.g. `Plank`, `Burpee`, `Ab Wheel Rollout`, `Bodyweight Squat`) present a load slider where external resistance has no physiological meaning. 34 bodyweight-plus-load exercises (e.g. `Pull-Up`, `Dip`, `Push-Up`) do not clarify whether the entered number is total weight (bodyweight + load) or just added weight (weight belt/vest).

3. **Dumbbell load ambiguity (single dumbbell vs pair)**:
   The catalog has 93 dumbbell exercises. Nowhere in `WorkoutLogModal.tsx`, `TemplateSessionModal.tsx`, or `src/utils/formatters.ts:16-20` is it stated whether a user logging dumbbell bench press with two 25 kg dumbbells enters 25 kg or 50 kg. Standard strength-training and progressive-overload tracking convention requires "weight of ONE dumbbell / ONE working hand" (`25 kg (each hand)`).

4. **Missing exertion / intensity rating**:
   In `src/types.ts:230-238`:
   ```ts
   export interface WorkoutLog {
     id: string;
     exerciseName: string; // matches Exercise.name in trainingDatabase.ts
     setsPerformed: number;
     recommendedSets: number; // snapshot of what was recommended at log time, for history/progression — not re-derived later
     timestamp: number;
     adherenceDay?: string;
     setLoads?: number[]; // load in kg for each performed set (0.5 kg increments, bounded 0–300 kg)
   }
   ```
   There is no qualitative exertion indicator. Repetition tracking was deliberately rejected to preserve Vaelor's frictionless, rapid set logging. A 1–5 qualitative exercise-level effort/intensity selector (RIR proxy) provides session-level fatigue and intensity tracking with a single tap.

5. **Calibration safety gate on Training set recommendations**:
   In `src/utils/trainingEngine.ts:170-176`:
   ```ts
   if (
     recoveryData &&
     recoveryData.calibrationComplete &&
     !recoveryData.isLocked &&
     recoveryData.hasData &&
     recoveryData.confidence !== 'Low'
   ) {
   ```
   While `computeRecommendedSets` checks `recoveryData.calibrationComplete` before applying the downward recovery brake, the Training screen and modals (`WorkoutLogModal.tsx:51-57` and `TrainingScreen.tsx`) do not surface the calibration state to the user. When calibration is incomplete, users are shown set recommendations that appear fully calibrated even though baseline physiology is still being established. Training set recommendations must be gated by the canonical 7-day calibration state (`recoveryData.calibrationComplete`), with clear user feedback during calibration.

### ENGINEERING DECISION

**Decision boundary 1 — Modular Metadata Resolver (`getExerciseLoadMetadata(exercise: Exercise)`).**
- *Rejected*: Adding `loadType: 'bodyweight_only' | 'bodyweight_plus_load' | 'dumbbell' | 'external_load'`, `maxLoadKg`, and `stepKg` directly to `Exercise` in `src/types.ts` and editing all 382 records in `src/utils/trainingDatabase.ts`. Also rejected: string-based lookup in the resolver.
- *Reason*: Option A touches 382 catalog lines in `trainingDatabase.ts`, impacts 11 importing files, expands bundle size, introduces merge risk, and churns test fixtures. String-based lookup is ambiguous and duplicates catalog resolution already performed at UI call sites.
- *Selected*: A dedicated, modular helper `src/utils/trainingLoadMetadata.ts` exporting `getExerciseLoadMetadata(exercise: Exercise): ExerciseLoadMetadata`. UI callers pass the already-resolved `Exercise` object. Uses catalog `equipment` as default (`Dumbbell` -> `dumbbell`, `Bodyweight` -> `bodyweight_only` vs `bodyweight_plus_load` ID set, other -> `external_load`) with explicit overrides for catalog misclassifications (`svend-press`, `plate-pinch-hold`, etc.). Touches 0 lines of catalog data, guarantees 100% backward compatibility, and isolates unit testing.

**Decision boundary 2 — UI Practical Ceiling vs Permissive Storage Ceiling (0–500 kg).**
- *Rejected*: Tightening `cleanWorkoutLogs` (`src/utils/storageSync.ts:178`) to enforce exercise-specific practical ceilings.
- *Reason*: In `storageSync.ts:160-185`, if ANY load fails validation, `cleanWorkoutLogs` **drops the entire workout log permanently**. Tightening storage bounds would risk dropping valid historical logs or heavy lifts (e.g. 400 kg deadlift / leg press).
- *Selected*: Keep `storageSync.ts` permissive at 0–500 kg (step 0.5 kg, with boundary tests: 400 kg accepted, 500 kg accepted, 500.5 kg rejected), while enforcing practical ceilings strictly at the UI slider level via `getExerciseLoadMetadata`. Furthermore, historical `setLoads` exceeding a new practical UI ceiling must NEVER be silently clamped or mutated on prefill — the historical value is preserved as-is.

**Decision boundary 3 — Dumbbell Load Semantics and Historical Integrity.**
- *Rejected*: Retroactively doubling or reinterpreting existing historical dumbbell records.
- *Reason*: Verified across all 66 occurrences of `setLoads` in 10 files: **ZERO calculations consume `setLoads`** (`computeWeeklyTrainingSummary` aggregates only `setsPerformed` and `recommendedSets`). Retroactive alterations would distort user lift history with zero algorithmic gain.
- *Selected*: Dumbbell load = mass of ONE dumbbell / ONE working hand. For bilateral movements, the value represents each dumbbell individually. For unilateral movements, it represents the single dumbbell being used. UI copy makes this convention explicit (`(each hand)` / `/ db`), leaving historical data intact.

**Decision boundary 4 — Intensity Scale Granularity: 1–5 Qualitative Effort Rating Across Both Logging Paths.**
- *Rejected*: Per-set RPE or rep tracking.
- *Reason*: Rep tracking is explicitly prohibited. Per-set RPE requires 3–15 taps per workout, ruining Vaelor's fast logging UX.
- *Selected*: A single 1–5 qualitative effort rating per exercise logged (1 = Very Light / Warmup [5+ RIR], 2 = Light [3–4 RIR], 3 = Moderate [2–3 RIR], 4 = Hard [1 RIR], 5 = Maximum Effort [0 RIR / Failure]). 1 tap per exercise. Stored on `WorkoutLog` as optional `intensity?: 1 | 2 | 3 | 4 | 5`. Persists through BOTH `WorkoutLogModal` and `TemplateSessionModal`. Validated at runtime in `cleanWorkoutLogs` because persisted data is untyped. RIR descriptions serve as explanatory anchors, not physiological measurements.

**Decision boundary 5 — Calibration Semantics and Safety Gate.**
- *Rejected*: Creating an independent Training calibration counter, modifying `computeCalibration`, or corrupting `recommendedSets`.
- *Reason*: Violates single source of truth rule. `computeCalibration` in `src/utils/recoveryEngine.ts:188-260` is the canonical 7-day consecutive food+sleep logging calibration engine.
- *Selected*: During incomplete Recovery calibration (`!recoveryData?.calibrationComplete`):
  - Do not present engine-derived sets as a personalized recommendation.
  - Display calibration state as Day X/7.
  - Use 3 sets only as the neutral fallback/default.
  - Preserve `recommendedSets` calculation and semantics without corruption.
  - When `recoveryData?.calibrationComplete` becomes true, restore the personalized recommendation flow.

### TRAPS

- `cleanWorkoutLogs` in `src/utils/storageSync.ts:160-185`: If `intensity` is invalid, the entire log is dropped. Must strictly validate `log.intensity === undefined || (typeof log.intensity === "number" && Number.isInteger(log.intensity) && log.intensity >= 1 && log.intensity <= 5)`.
- `cleanWorkoutLogs` load ceiling: Currently `w <= 300`. Must be updated to `w <= 500` to allow heavy leg presses / deadlifts without dropping logs. Boundary tests: 400 kg pass, 500 kg pass, 500.5 kg fail.
- Historical prefill safety: If an existing log has a load > practical ceiling (e.g. 80 kg on a 70 kg dumbbell exercise), the UI prefill must NOT silently clamp it to 70 kg and overwrite history on save. It must preserve the historical value.
- Catalog misclassifications in `src/utils/trainingDatabase.ts`:
  - `svend-press` (`trainingDatabase.ts:203`): listed as `Bodyweight`, actually `external_load` (plates squeezed together).
  - `plate-pinch-hold` (`trainingDatabase.ts:377`): listed as `Bodyweight`, actually `external_load` (pinch plates).
  - `weighted-wall-sit` (`trainingDatabase.ts:106`), `weighted-pull-up` (`trainingDatabase.ts:278`), `weighted-chin-up` (`trainingDatabase.ts:279`), `weighted-neutral-grip-pull-up` (`trainingDatabase.ts:305`): listed as `Bodyweight`, actually `bodyweight_plus_load`.
  The modular resolver MUST handle these explicitly.
- Floating-point precision in slider updates: `Math.round(val * 2) / 2` must be used on every slider change to prevent floating-point drift (e.g. `22.5000000001`), which would cause `Math.abs(w * 2 - Math.round(w * 2)) < 1e-6` in `storageSync.ts:179` to fail and drop the log.
- Invariant: `setLoads.length === setsPerformed`. When `bodyweight_only` exercises are logged, `setLoads` must be an array of zeros `[0, 0, ...]`, NOT empty or undefined, to preserve `storageSync.ts:172`.
- Template logging with mixed exercise types: `TemplateSessionModal.tsx` steps through multiple exercises. When transitioning between exercises, the slider bounds, step, unit label, and default loads must re-resolve per exercise via `getExerciseLoadMetadata`, and `bodyweight_only` exercises must skip the slider. Intensity must be captured and persisted in the resulting `WorkoutLog[]`.

### TARGET SET

The repository audit established the exact catalog distribution across all 382 exercises in `src/utils/trainingDatabase.ts`:

#### 1. Catalog Load Behavior Distribution (382 exercises total)
- `external_load`: 225 exercises (Barbell: 79, Cable: 68, Machine: 60, Kettlebell: 16, plus Svend Press and Plate Pinch Hold)
- `dumbbell`: 93 exercises (all catalog Dumbbell exercises)
- `bodyweight_plus_load`: 34 exercises (Push-Up, Dips, Pull-Ups, Chin-Ups, Inverted Rows, Hyperextensions, Weighted Wall Sit, etc.)
- `bodyweight_only`: 30 exercises (Planks, Burpees, Ab Wheel Rollouts, Bodyweight Squats, Hanging Leg Raises, Side Planks, etc.)

#### 2. Practical Load Ceilings Matrix

| Category / Pattern | Behavior | maxLoadKg | stepKg | Unit Label | Example Exercises |
|---|---|---|---|---|---|
| Bodyweight Only | `bodyweight_only` | 0 | 0 | kg | Plank, Burpee, Ab Wheel Rollout, Bodyweight Squat |
| Bodyweight Plus Load | `bodyweight_plus_load` | 100 | 0.5 | +kg added | Pull-Up, Dip, Push-Up, Weighted Wall Sit |
| Dumbbell (all) | `dumbbell` | 70 | 0.5 | kg (each hand) | Dumbbell Bench Press, Incline DB Curl, DB Lateral Raise |
| External - Isolation | `external_load` | 80 | 0.5 | kg | Cable Lateral Raise, Bicep Curl, Triceps Pushdown |
| External - Upper Compound | `external_load` | 250 | 0.5 | kg | Barbell Bench Press, Overhead Press, Lat Pulldown |
| External - Heavy Compound | `external_load` | 400 | 0.5 | kg | Barbell Back Squat, Deadlift, Leg Press, Barbell Hip Thrust |
| External - Default Fallback | `external_load` | 300 | 0.5 | kg | Any other barbell/cable/machine/kettlebell exercise |

#### 3. 1–5 Intensity Rating Scale

| Value | Rating Label | Description / RIR Anchor |
|---|---|---|
| 1 | Very Light | Warmup pace, 5+ reps in reserve (RIR) |
| 2 | Light | Comfortable effort, 3–4 RIR |
| 3 | Moderate | Working effort, 2–3 RIR |
| 4 | Hard | Challenging effort, 1 RIR |
| 5 | Maximum Effort | Limit set, 0 RIR / failure reached |

#### 4. Calibration Gating States

| Calibration State (`recoveryData.calibrationComplete`) | Training Screen Banner | WorkoutLogModal Recommendation Display | Default Sets Selected |
|---|---|---|---|
| `false` (Days 0–6) | "Calibrating Training Volume: Day X/7. Recommendations unlock after 7 consecutive days of complete nutrition and sleep tracking." | "Calibrating (Day X of 7)" badge; info sheet explains calibration requirement | 3 (neutral UX fallback) |
| `true` (Day 7+) | Normal Training Hub hero card | "Recommended {N} sets" with personalized basis points | `recommendedSets` |

### FINDINGS

1. `src/utils/trainingDatabase.ts:203` classifies `Svend Press` as `equipment: "Bodyweight"`.
2. `src/utils/trainingDatabase.ts:377` classifies `Plate Pinch Hold` as `equipment: "Bodyweight"`.
3. `src/utils/trainingDatabase.ts:106, 278, 279, 305` classifies `Weighted Wall Sit`, `Weighted Pull-Up`, `Weighted Chin-Up`, and `Weighted Neutral-Grip Pull-Up` as `equipment: "Bodyweight"`.
4. `cleanWorkoutLogs` in `src/utils/storageSync.ts:178` hardcodes `w <= 300`. Any log with a load > 300 kg causes the entire workout log to be silently dropped. Permissive storage integrity ceiling is `w <= 500` in 0.5 kg steps, strictly decoupled from practical UI ceilings.
5. `computeWeeklyTrainingSummary` in `src/utils/trainingEngine.ts` defines training volume strictly in sets performed (`totalSetsPerformed`). Changing dumbbell semantics to single-hand or logging 0 kg for bodyweight has zero effect on training volume calculations or recovery scoring.
6. Bodyweight-only exercises (30 catalog items) are formatted as `Bodyweight` (never `0.0 kg`) in recent workouts and previous load cards to avoid behaving as zero-load resistance exercises.
7. Dumbbell exercises (93 catalog items) are consistently formatted with `(each hand)` indicators in both active sliders and summary views.
8. Uncalibrated 3-set default is strictly presentation/logging behavior; it never mutates or overwrites `log.recommendedSets`, which stores the true engine recommendation snapshot.

### DO NOT

- Do NOT edit any of the 382 exercise records in `src/utils/trainingDatabase.ts`.
- Do NOT add repetition tracking or set timers.
- Do NOT create a separate Training calibration counter or separate calibration rules.
- Do NOT redesign Recovery or modify `computeCalibration` in `src/utils/recoveryEngine.ts`.
- Do NOT alter existing training/recovery scoring formulas (`computeWeeklyTrainingSummary`, `computeRecommendedSets`, `computeRecoveryData`).
- Do NOT retroactively double or reinterpret historical dumbbell logs in storage or Firestore.
- Do NOT tighten `storageSync.ts` load validation to exercise-specific ceilings.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```text
### npm test
<paste real output>

### npm run lint
<paste real output>

### npm run build
<paste real output>

### Mutation Verification
Mutation 1: In src/utils/trainingLoadMetadata.ts, change Dumbbell equipment mapping to return 'external_load' instead of 'dumbbell'.
Expected Behaviour: Fails test verifying dumbbell unit label is 'kg (each hand)' and max load is 70 kg.
Observed Behaviour: <paste failing test output>
Business Impact: Dumbbell exercises display inaccurate 300 kg ceiling and lack single-hand clarification.

Mutation 2: In src/utils/trainingLoadMetadata.ts, classify 'Plank' as 'bodyweight_plus_load'.
Expected Behaviour: Fails test verifying 'Plank' is 'bodyweight_only'.
Observed Behaviour: <paste failing test output>
Business Impact: Users are presented with added-load slider on pure bodyweight plank exercises.

Mutation 3: In src/utils/storageSync.ts:178, change load validation ceiling from 500 to 200.
Expected Behaviour: Fails test verifying a 250 kg deadlift log passes cleanWorkoutLogs.
Observed Behaviour: <paste failing test output>
Business Impact: High-load legitimate workouts are permanently dropped from storage and sync.

Mutation 4: In src/utils/storageSync.ts:182, validate log.intensity >= 2 instead of >= 1.
Expected Behaviour: Fails test verifying intensity 1 (Very Light) is accepted.
Observed Behaviour: <paste failing test output>
Business Impact: Warmup / very light intensity workouts are dropped by storage sanitizer.

Mutation 5: In src/components/Training/WorkoutLogModal.tsx, omit intensity from onSave payload.
Expected Behaviour: Fails test verifying saved WorkoutLog contains the selected intensity rating.
Observed Behaviour: <paste failing test output>
Business Impact: User-selected effort rating is lost on save.

Mutation 6: In src/components/TrainingScreen.tsx, invert calibration check (!recoveryData?.calibrationComplete -> recoveryData?.calibrationComplete).
Expected Behaviour: Fails test verifying calibration banner is visible when calibration is incomplete.
Observed Behaviour: <paste failing test output>
Business Impact: Calibrated users see calibration warnings while uncalibrated users do not.

Mutation 7: In src/components/Training/TemplateSessionModal.tsx, omit intensity from template logs onSave payload.
Expected Behaviour: Fails test verifying template session logs preserve selected intensity.
Observed Behaviour: <paste failing test output>
Business Impact: User effort rating is lost when logging workouts via templates.

Mutation 8: In src/components/Training/WorkoutLogModal.tsx (or getMappedLoadsForCount), silently clamp historical load exceeding new ceiling (e.g. Math.min(maxLoadKg, val)).
Expected Behaviour: Fails test verifying historical 80 kg prefill on dumbbell exercise is preserved rather than clamped to 70 kg.
Observed Behaviour: <paste failing test output>
Business Impact: Historical user lift records are silently degraded and rewritten on re-logging.

### git status --short
<paste real output — only .agents/READY_TASKS.md and files in scope may appear>
Acceptance is last by repository rule. The implementation task that follows this spec must preserve these exact semantic boundaries and modular architecture.

---

### Task 45 — Continuous Integer 0–7 Workout Frequency Calorie Model, Multiplier Continuity, Accessible Slider UI, and Backward-Compatible Migration

**Status:** DONE — implemented 2026-09-12 with 0..7 integer Model 2, accessible slider UI, falsy-zero trap protection, and 100% passing tests (1048 passing across 37 test files).

### OBJECTIVE

Replace Vaelor's categorical workout-frequency calorie model (`'1–2 DAYS/WEEK'`, `'3–4 DAYS/WEEK'`, `'5 DAYS/WEEK'`, `'6–7 DAYS/WEEK'`) with a continuous, monotonic integer 0–7 day model ($M(d) = 1.250 + 0.065 \times d$) across the calculation engine, types, an accessible 8-position range slider UI (`0..7`), and training volume adjustment, eliminating artificial calorie cliffs (including the measured 340 kcal step jump between 4 and 5 days) while maintaining backward compatibility with legacy profiles and preserving Vaelor's existing 1,200 kcal product safety floor.

### FILES IN SCOPE

```text
src/types.ts
src/utils/bioCalculators.ts
src/utils/trainingEngine.ts
src/components/OnboardingFlow.tsx
src/components/ResultsDashboard.tsx
src/App.tsx
src/components/BiomechanicalSandbox.test.ts
src/utils/bioCalculators.test.ts
src/utils/trainingEngine.test.ts
src/utils/adversarialTrainingRecovery.test.ts
src/utils/protocolRiskEngine.test.ts
```

Nothing else unless measurement proves a directly required dependency; stop and document any additional file before modifying it.

### WHY

The current calculation engine implements activity multipliers using coarse categorical step bands in `src/utils/bioCalculators.ts:36-54`:

```ts
export function resolveActivityMultiplier(activityLevel: unknown): number {
  if (typeof activityLevel !== "string") return 1.45;
  const s = activityLevel.trim().toUpperCase();

  // 1. Legacy Activity Level values
  if (s === "SEDENTARY") return 1.20;
  if (s === "LIGHTLY ACTIVE" || s === "LIGHTLY") return 1.35;
  if (s === "MODERATELY ACTIVE" || s === "MODERATELY") return 1.45;
  if (s === "VERY ACTIVE") return 1.65;
  if (s === "EXTRA ACTIVE") return 1.80;

  // 2. New Workout Frequency values
  if (s === "1–2 DAYS/WEEK" || s === "1-2 DAYS/WEEK") return 1.35;
  if (s === "3–4 DAYS/WEEK" || s === "3-4 DAYS/WEEK") return 1.45;
  if (s === "5 DAYS/WEEK") return 1.65;
  if (s === "6–7 DAYS/WEEK" || s === "6-7 DAYS/WEEK") return 1.80;

  return 1.45;
}
```

This categorical model creates four distinct mathematical, architectural, and UX defects:

1. **The 340 kcal Clifftop Deficit Cliff (The 2,195 → 1,855 kcal Incident):**
   In a measured fixture (Male 75.1 kg, 178 cm, 28 yo, 18% BF, Cut, Target Weight = 68.45 kg over 12 Weeks, requiring a fixed 610 kcal/day deficit):
   - Under `5 DAYS/WEEK` ($M = 1.65$): $\text{BMR} = 1700.17$, $\text{TDEE} = 2805\text{ kcal}$, Target Calories = $2805 - 610 = 2,195\text{ kcal}$.
   - Under `3–4 DAYS/WEEK` ($M = 1.45$): $\text{BMR} = 1700.17$, $\text{TDEE} = 2465\text{ kcal}$, Target Calories = $2465 - 610 = 1,855\text{ kcal}$.
   - Transition delta from 5 days to 4 days: $-340\text{ kcal}$ ($-18.3\%$) for training 1 day less.
   - Transition delta from 4 days to 3 days: $0\text{ kcal}$ (both map to $1.45$).
   A trainee reducing frequency from 5 to 4 days encounters an abrupt 340 kcal drop, while reducing from 4 to 3 days yields zero caloric adjustment.

2. **The Falsy Zero Reset Trap in Protocol Resolution:**
   In `src/utils/bioCalculators.ts:436`:
   ```ts
   const activityLevel = answers.activityLevel || "3–4 DAYS/WEEK";
   ```
   In JavaScript, `0` is falsy. If a user selects 0 days per week (rest/recovery focus), `0 || "3–4 DAYS/WEEK"` silently overwrites `0` with the 3-day fallback, making 0 days unreachable through `resolveActiveProtocol` and `runPhysiqueCore`.

3. **Inflexible Categorical UI Buttons:**
   `OnboardingFlow.tsx:945-970` and `ResultsDashboard.tsx:1255-1269` constrain users to 4 fixed buttons (`1–2`, `3–4`, `5`, `6–7`), preventing users from selecting exact 0, 1, 2, 3, 4, 5, 6, or 7 day training splits.

4. **Type Ambiguity and Implicit Widening:**
   `types.ts:87` defines `WorkoutFrequency` as a union of strings. Without an explicit integer literal union `WorkoutFrequencyDays = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7`, handlers risk widening to general `number`, allowing unconstrained floating-point values or invalid integers.

### ENGINEERING DECISION

**Decision boundary 1 — Selected mathematical model: Model 2 (Additive Baseline + Linear Slope).**

- **Model definition:**
  $$M(d) = 1.250 + 0.065 \times d$$
  where $d \in \{0, 1, 2, 3, 4, 5, 6, 7\}$ is strictly an integer.
- **Parameters as product model parameters:**
  $1.250$ (baseline multiplier for 0 workout days) and $0.065$ (incremental slope per workout day) are defined as explicit product model parameters. They are not asserted as universally clinical laws, but as calibrated model parameters that provide a safe baseline and smooth monotonic scaling.
- **Rounding rule:**
  The multiplier is evaluated with 4-decimal precision: `Number((1.250 + 0.065 * d).toFixed(4))`.
  $\text{TDEE} = \text{Math.round}(\text{BMR} \times M(d))$.
- **Monotonic continuity:**
  Produces uniform $+95\text{ to }+110\text{ kcal}$ steps per training day across the continuum, anchoring Day 3 at $M(3) = 1.445$ (within $0.3\%$ of the legacy $1.45$ standard).

**Decision boundary 2 — Accessible 8-position compact range slider UI.**

- The UI in both `OnboardingFlow.tsx` (Step 8) and `ResultsDashboard.tsx` (Biomechanical Sandbox) must replace the 4 categorical buttons with an accessible compact range slider:
  - `min={0}`
  - `max={7}`
  - `step={1}`
  - `value={canonicalDays}` (strictly integer, no decimals permitted)
- **Accessibility & interaction contract:**
  - Standard native `<input type="range" min="0" max="7" step="1" ... />` with touch drag support.
  - Keyboard accessible: Left/Down decreases by 1 integer; Right/Up increases by 1 integer.
  - Accessible labeling: `aria-label="Workout frequency in days per week"`, `aria-valuemin={0}`, `aria-valuemax={7}`, `aria-valuenow={canonicalDays}`, `aria-valuetext={`${canonicalDays} DAYS/WEEK`}`.
- **Visual formatting contract:**
  - Primary display value above the slider rendered prominently as `"{d} DAYS/WEEK"`.
  - When $d = 0$, explicitly displays `"0 DAYS/WEEK"` (never `"—"` or empty).
  - Descriptive cadence caption below the slider updating per day:
    - 0: "Rest & recovery / sedentary focus"
    - 1: "Introductory cadence · 1 session/week"
    - 2: "Light cadence · 2 sessions/week"
    - 3: "Standard cadence · 3 sessions/week"
    - 4: "Progressive split · 4 sessions/week"
    - 5: "Dedicated split · 5 sessions/week"
    - 6: "High volume split · 6 sessions/week"
    - 7: "Daily training schedule · 7 sessions/week"
  - Active UI must contain zero legacy categorical buttons.

**Decision boundary 3 — Type migration and backward compatibility.**

- In `src/types.ts`:
  ```ts
  export type WorkoutFrequencyDays = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  export type LegacyWorkoutFrequency = '1–2 DAYS/WEEK' | '3–4 DAYS/WEEK' | '5 DAYS/WEEK' | '6–7 DAYS/WEEK';
  export type WorkoutFrequency = WorkoutFrequencyDays | LegacyWorkoutFrequency;
  export type ActivityLevel = WorkoutFrequency | 'Sedentary' | 'Lightly Active' | 'Moderately Active' | 'Very Active' | 'Extra Active';
  ```
- **Normalization mapping (`normalizeWorkoutFrequency`):**
  Exhaustive normalization returning strictly `WorkoutFrequencyDays`:
  - `1–2 DAYS/WEEK` / `1-2 DAYS/WEEK` / `Lightly Active` / `Lightly` $\to 2$
  - `3–4 DAYS/WEEK` / `3-4 DAYS/WEEK` / `Moderately Active` / `Moderately` $\to 3$
  - `5 DAYS/WEEK` / `Very Active` $\to 5$
  - `6–7 DAYS/WEEK` / `6-7 DAYS/WEEK` / `Extra Active` $\to 6$
  - `Sedentary` $\to 0$
  - Integer numbers $0..7 \to d$
  - String numbers `"0"`..`"7"` $\to$ parsed integer $0..7$
  - Numbers $< 0 \to 0$ (clamped)
  - Numbers $> 7 \to 7$ (clamped)
  - `null` / `undefined` / unknown string $\to 3$ (safe fallback)
- Existing stored profiles in localStorage and Firestore remain fully valid on read and transparently normalize to canonical integers on write.

**Decision boundary 4 — Training volume linkage in `trainingEngine.ts`.**

- `ACTIVITY_ADJUSTMENT`:
  - $d \in \{0, 1, 2, 3, 4, 5\} \implies +0\text{ sets}$
  - $d \in \{6, 7\} \implies +1\text{ set}$
- **Legacy preservation:**
  Because legacy `6–7 DAYS/WEEK` normalizes to $6$, existing users with high-frequency profiles continue receiving $+1\text{ set}$. Legacy profiles with `1–2`, `3–4`, or `5` days normalize to $2, 3, 5$ and continue receiving $+0\text{ sets}$. Exact parity with legacy volume behavior is preserved.
- Basis explanation string: `${d} days/week workout frequency`.

**Decision boundary 5 — Clarification of the 1,200 kcal safety floor.**

- Vaelor enforces a $1,200\text{ kcal/day}$ target floor in `bioCalculators.ts:159, 218, 611` (`Math.max(1200, ...)`).
- This is explicitly an existing product safety boundary designed to prevent dangerously low caloric prescriptions for small users on aggressive cuts, rather than a universal clinical constant.
- It must remain intact and functional across all 0–7 workout frequencies.

### TRAPS

- **The JavaScript Falsy Zero Trap Across the Entire Stack:**
  `0` is falsy in JavaScript. The following expressions will silently corrupt `0` into a fallback:
  - `answers.activityLevel || "3–4 DAYS/WEEK"` in `bioCalculators.ts:436`
  - `answers.activityLevel || 3`
  - `displayAnswers.activityLevel || "—"` in `ResultsDashboard.tsx:376`
  - `d.activityLevel || "3–4 DAYS/WEEK"` in `OnboardingFlow.tsx:125`
  All sites must use nullish coalescing or explicit nullish checks:
  `answers.activityLevel !== undefined && answers.activityLevel !== null ? ... : default` or `answers.activityLevel ?? default`.
- **Accidental Type Widening to `number`:**
  Do not type state as `number`. Ensure handlers and props strictly accept `WorkoutFrequency` or `WorkoutFrequencyDays`. Avoid `parseFloat` or unrounded math that could inject non-integers (e.g. `3.5`).
- **IEEE 754 Floating-Point Multipliers:**
  `1.250 + 0.065 * 3` equals `1.4450000000000003` in raw JavaScript floats. Multipliers must be formatted with `Number((1.250 + 0.065 * d).toFixed(4))` to guarantee exact comparisons and clean test assertions.
- **ResultsDashboard Display Formatting:**
  `displayAnswers.activityLevel` when stored as integer `0` must be formatted through a helper as `"0 DAYS/WEEK"`. Printing raw integers directly into UI string contexts causes raw `"0"` or `"—"` to render instead of the standard unit label.
- **Existing Test Suite Migration:**
  `bioCalculators.test.ts:408-417` explicitly tests for discontinued constants `1.35, 1.45, 1.65, 1.80`. These tests must be updated to assert Model 2 values ($1.250, 1.315, 1.380, 1.445, 1.510, 1.575, 1.640, 1.705$).

### TARGET SET

#### 1. Canonical 8-Day Target Set (Baseline Male: 80 kg, 180 cm, 30 yo, 15% BF, Fat Loss Cut, 12 Wks, No Target Weight)
$\text{LBM} = 68.0\text{ kg}$, $\text{BMR} = 370 + 21.6 \times 68.0 = 1838.8\text{ kcal}$.

| Day (d) | Multiplier M(d) | TDEE (kcal) | Target Calories (kcal) | Protein (g) | Fat (g) | Carbs (g) | Adjacent Transition Delta |
|---|---|---|---|---|---|---|---|
| **0** | **1.250** | 2299 | 1839 | 150 | 51 | 195 | Baseline |
| **1** | **1.315** | 2418 | 1934 | 150 | 54 | 213 | **+95 kcal** (0→1) |
| **2** | **1.380** | 2538 | 2030 | 150 | 56 | 231 | **+96 kcal** (1→2) |
| **3** | **1.445** | 2657 | 2126 | 150 | 59 | 249 | **+96 kcal** (2→3) |
| **4** | **1.510** | 2777 | 2222 | 150 | 62 | 267 | **+96 kcal** (3→4) |
| **5** | **1.575** | 2896 | 2317 | 150 | 64 | 285 | **+95 kcal** (4→5) |
| **6** | **1.640** | 3016 | 2413 | 150 | 67 | 303 | **+96 kcal** (5→6) |
| **7** | **1.705** | 3135 | 2508 | 150 | 70 | 320 | **+95 kcal** (6→7) |

*Measured characteristic:* Monotonic, uniform $+95\text{ to }+96\text{ kcal}$ adjustment per additional day of workout frequency across the entire continuum.

#### 2. The 2,195 → 1,855 kcal Fixture Resolution (Male 75.1 kg, 178 cm, 28 yo, 18% BF, Cut, TW=68.45 kg, 12 Wks)
$\text{LBM} = 61.582\text{ kg}$, $\text{BMR} = 1700.17\text{ kcal}$, Target Weight Deficit = $610\text{ kcal/day}$.

| Cadence | Legacy Multiplier | Legacy TDEE | Legacy Target Cals | Model 2 Multiplier | Model 2 TDEE | Model 2 Target Cals | Model 2 Delta |
|---|---|---|---|---|---|---|---|
| **3 Days** | 1.450 | 2465 kcal | 1855 kcal | **1.445** | **2457 kcal** | **1847 kcal** | Anchor ($\approx$ Legacy) |
| **4 Days** | 1.450 | 2465 kcal | 1855 kcal | **1.510** | **2567 kcal** | **1957 kcal** | **+110 kcal** |
| **5 Days** | 1.650 | 2805 kcal | 2195 kcal | **1.575** | **2678 kcal** | **2068 kcal** | **+111 kcal** |

*Measured impact:* The legacy $-340\text{ kcal}$ cliff between 5 and 4 days is completely replaced by a smooth, linear $+110\text{ kcal}$ progression per training session ($1847 \to 1957 \to 2068\text{ kcal}$).

#### 3. Comprehensive 20-Profile Multi-Demographic Validation Matrix

| ID | Profile Description | BMR (kcal) | d=0 TDEE / Cal | d=3 TDEE / Cal | d=5 TDEE / Cal | d=7 TDEE / Cal | Product Floor Clamping Behavior |
|---|---|---|---|---|---|---|---|
| **P1** | Avg Male Cut (80kg, 180cm, 30yo, 18% BF) | 1787 | 2234 / 1787 | 2582 / 2066 | 2814 / 2251 | 3047 / 2438 | Unclamped (Healthy Cut) |
| **P2** | Avg Male Bulk (75kg, 178cm, 26yo, 12% BF) | 1796 | 2245 / 2470 | 2595 / 2855 | 2828 / 3111 | 3061 / 3367 | Unclamped (Smooth Surplus) |
| **P3** | Avg Male Recomp (78kg, 176cm, 28yo, 16% BF) | 1785 | 2232 / 2232 | 2580 / 2580 | 2812 / 2812 | 3044 / 3044 | Unclamped (100% TDEE) |
| **P4** | Avg Male Athletic (82kg, 182cm, 27yo, 14% BF) | 1893 | 2367 / 2367 | 2736 / 2736 | 2982 / 2982 | 3228 / 3228 | Unclamped (High Energy) |
| **P5** | Small Female Cut (45kg, 155cm, 25yo, 24% BF) | 1109 | 1386 / **1200** | 1602 / 1282 | 1746 / 1397 | 1890 / 1512 | **Clamped at d=0 (1,200 kcal product floor)** |
| **P6** | Small Female Aggressive Cut (45kg, 4 Wks) | 1109 | 1386 / **1200** | 1602 / 1282 | 1746 / 1397 | 1890 / 1512 | **Clamped at d=0 (1,200 kcal product floor)** |
| **P7** | Small Female Custom Cut (48kg → 42kg, 8 Wks) | 1148 | 1435 / **1200** | 1658 / 1326 | 1807 / 1446 | 1957 / 1566 | **Clamped at d=0 (1,200 kcal product floor)** |
| **P8** | Small Female Lean Bulk (46kg, 156cm, 20% BF) | 1165 | 1456 / 1602 | 1683 / 1851 | 1835 / 2019 | 1986 / 2185 | Unclamped (Safe Surplus) |
| **P9** | Avg Female Cut (62kg, 165cm, 29yo, 28% BF) | 1334 | 1668 / 1334 | 1928 / 1542 | 2101 / 1681 | 2275 / 1820 | Unclamped (> 1,200 kcal) |
| **P10** | Avg Female Recomp (60kg, 164cm, 31yo, 25% BF) | 1342 | 1678 / 1678 | 1939 / 1939 | 2114 / 2114 | 2288 / 2288 | Unclamped |
| **P11** | Tall Male Cut (95kg, 195cm, 32yo, 20% BF) | 2012 | 2515 / 2012 | 2907 / 2326 | 3168 / 2534 | 3430 / 2744 | Unclamped |
| **P12** | Heavy Male Cut (115kg, 185cm, 38yo, 34% BF) | 2009 | 2512 / 2010 | 2904 / 2323 | 3165 / 2532 | 3426 / 2741 | Unclamped |
| **P13** | Heavy Male Aggressive Cut (120kg, 36% BF) | 2029 | 2536 / 2029 | 2932 / 2346 | 3195 / 2556 | 3459 / 2767 | Unclamped |
| **P14** | Lean Male Hypertrophy (72kg, 175cm, 9% BF) | 1785 | 2232 / 2455 | 2580 / 2838 | 2812 / 3093 | 3044 / 3348 | Unclamped |
| **P15** | Older Male Cut (84kg, 177cm, 55yo, 23% BF) | 1767 | 2209 / 1767 | 2553 / 2042 | 2783 / 2226 | 3013 / 2410 | Unclamped |
| **P16** | Older Female Recomp (65kg, 162cm, 52yo, 30% BF) | 1353 | 1691 / 1691 | 1955 / 1955 | 2131 / 2131 | 2307 / 2307 | Unclamped |
| **P17** | Novice Male Recomp (85kg, 178cm, 22yo, 25% BF) | 1747 | 2184 / 2184 | 2524 / 2524 | 2752 / 2752 | 2979 / 2979 | Unclamped |
| **P18** | Adv Female Athletic (58kg, 168cm, 18% BF) | 1397 | 1747 / 1747 | 2019 / 2019 | 2201 / 2201 | 2382 / 2382 | Unclamped |
| **P19** | High-BF Female Cut (90kg, 165cm, 42% BF) | 1498 | 1872 / 1498 | 2164 / 1731 | 2359 / 1887 | 2553 / 2042 | Unclamped |
| **P20** | Ultra-Lean Male Peak (74kg, 180cm, 7% BF) | 1857 | 2321 / 2553 | 2683 / 2951 | 2924 / 3216 | 3165 / 3482 | Unclamped |

#### 4. Legacy Normalization Mapping Table

| Raw Input Value | Normalized Integer Days (`normalizeWorkoutFrequency`) | Multiplier M(d) |
|---|---|---|
| `0`, `"0"`, `"0 DAYS/WEEK"`, `"SEDENTARY"` | `0` | 1.250 |
| `1`, `"1"`, `"1 DAYS/WEEK"` | `1` | 1.315 |
| `2`, `"2"`, `"2 DAYS/WEEK"`, `"1–2 DAYS/WEEK"`, `"1-2 DAYS/WEEK"`, `"LIGHTLY ACTIVE"`, `"LIGHTLY"` | `2` | 1.380 |
| `3`, `"3"`, `"3 DAYS/WEEK"`, `"3–4 DAYS/WEEK"`, `"3-4 DAYS/WEEK"`, `"MODERATELY ACTIVE"`, `"MODERATELY"` | `3` | 1.445 |
| `4`, `"4"`, `"4 DAYS/WEEK"` | `4` | 1.510 |
| `5`, `"5"`, `"5 DAYS/WEEK"`, `"VERY ACTIVE"` | `5` | 1.575 |
| `6`, `"6"`, `"6 DAYS/WEEK"`, `"6–7 DAYS/WEEK"`, `"6-7 DAYS/WEEK"`, `"EXTRA ACTIVE"` | `6` | 1.640 |
| `7`, `"7"`, `"7 DAYS/WEEK"` | `7` | 1.705 |
| Numbers `< 0` (e.g. `-1`) | `0` (clamped) | 1.250 |
| Numbers `> 7` (e.g. `9`) | `7` (clamped) | 1.705 |
| `null`, `undefined`, unknown string | `3` (default fallback) | 1.445 |

### FINDINGS

1. `src/types.ts:87-90` currently defines `WorkoutFrequency` strictly as a union of 4 strings: `'1–2 DAYS/WEEK' | '3–4 DAYS/WEEK' | '5 DAYS/WEEK' | '6–7 DAYS/WEEK'`.
2. `src/utils/bioCalculators.ts:14-29` defines `normalizeWorkoutFrequency` returning only string union members.
3. `src/utils/bioCalculators.ts:36-54` defines `resolveActivityMultiplier` with a discrete 4-step lookup: 1.35, 1.45, 1.65, 1.80.
4. `src/utils/bioCalculators.ts:436` has `const activityLevel = answers.activityLevel || "3–4 DAYS/WEEK";`, which creates a falsy-zero trap for integer `0`.
5. `src/utils/trainingEngine.ts:54-59` maps `ACTIVITY_ADJUSTMENT` using string keys `'1–2 DAYS/WEEK': 0, '3–4 DAYS/WEEK': 0, '5 DAYS/WEEK': 0, '6–7 DAYS/WEEK': 1`.
6. `src/components/OnboardingFlow.tsx:945-970` renders 4 hardcoded string buttons for step 8.
7. `src/components/ResultsDashboard.tsx:1256-1268` renders 4 hardcoded buttons in the Biomechanical Sandbox.
8. `src/App.tsx:2314` guards material profile changes with `(updates.activityLevel !== undefined && updates.activityLevel !== answers.activityLevel)`, which is already safely non-falsy.
9. `src/components/BiomechanicalSandbox.test.ts:329` mirrors the exact `App.tsx` guard.
10. Existing test suite has 1039 passing tests across 37 files. Modifying `bioCalculators.test.ts:408-417` to assert Model 2 values ($1.250\dots 1.705$) will be required.

### DO NOT

- Do NOT alter BMR formulas (Katch-McArdle or Mifflin-St Jeor).
- Do NOT alter or remove the 1,200 kcal product safety floor.
- Do NOT remove legacy string compatibility from `normalizeWorkoutFrequency` or `resolveActivityMultiplier`.
- Do NOT use non-integer days in the UI or calculators (only $d \in \{0, 1, 2, 3, 4, 5, 6, 7\}$).
- Do NOT retain legacy categorical buttons anywhere in the active UI of `OnboardingFlow` or `ResultsDashboard`.
- Do NOT change training volume experience base sets (`BASE_SETS_BY_EXPERIENCE`) or strategy sets (`STRATEGY_ADJUSTMENT`) in `trainingEngine.ts`.
- Do NOT implement application changes during this specification turn.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```text
### npm test
<paste real output>

### npm run lint
<paste real output>

### npm run build
<paste real output>

### Expanded Model 2 & Zero-Handling Test Verification
<paste test run showing assertions passing for:
 1. All 8 multipliers: resolveActivityMultiplier(0..7) matches 1.250, 1.315, 1.380, 1.445, 1.510, 1.575, 1.640, 1.705.
 2. Normalization of all 8 integers and legacy strings ('1–2'->2, '3–4'->3, '5'->5, '6–7'->6, 'Sedentary'->0).
 3. Strict target calorie monotonicity: TargetCalories(d+1) > TargetCalories(d) for all adjacent days 0->1 through 6->7.
 4. Protocol resolution zero-safety: resolveActiveProtocol({ activityLevel: 0 }) and runPhysiqueCore({ activityLevel: 0 }) produce activityLevel === 0, TDEE derived from M(0)=1.250, and do not reset to 3 or 3–4.
 5. Product safety floor: 45kg aggressive cut at d=0 clamps at 1,200 kcal.
 6. Out-of-range clamping: -1 clamps to 0; 9 clamps to 7.
 7. TrainingEngine set recommendations: computeRecommendedSets with d=0..5 yields +0 sets; d=6..7 yields +1 set.>

### Mutation Verification
Mutation 1: In src/utils/bioCalculators.ts, change baseline multiplier from 1.250 to 1.200 (M(d) = 1.200 + 0.065 * d).
Expected Behaviour: Fails test verifying Day 0 multiplier is 1.250 and baseline TDEE is 2299 kcal.
Observed Behaviour: <paste failing test output>
Business Impact: Every user's baseline TDEE is underestimated by 50–100 kcal, driving unintentional extreme deficits.

Mutation 2: In src/utils/bioCalculators.ts, change slope from 0.065 to 0.050 (M(d) = 1.250 + 0.050 * d).
Expected Behaviour: Fails test verifying Day 7 multiplier is 1.705 and adjacent transition delta is ~95–96 kcal.
Observed Behaviour: <paste failing test output>
Business Impact: Active users training 5–7 days are underfueled by 150–250 kcal/day.

Mutation 3: In src/utils/bioCalculators.ts:normalizeWorkoutFrequency, return fallback 3 instead of 0 for input 0.
Expected Behaviour: Fails test verifying normalizeWorkoutFrequency(0) === 0.
Observed Behaviour: <paste failing test output>
Business Impact: Non-training/sedentary users selecting 0 days are silently assigned 3 days frequency, inflating energy expenditure.

Mutation 4: In src/utils/bioCalculators.ts:normalizeWorkoutFrequency, map '5 DAYS/WEEK' to 4 instead of 5.
Expected Behaviour: Fails test verifying legacy profile '5 DAYS/WEEK' maps to integer 5 (M=1.575).
Observed Behaviour: <paste failing test output>
Business Impact: Migrated users with existing 5-day profiles get demoted to 4-day caloric expenditure.

Mutation 5: In src/utils/bioCalculators.ts:resolveActiveProtocol (line 436), revert to `const activityLevel = answers.activityLevel || "3–4 DAYS/WEEK"` instead of nullish check `answers.activityLevel != null ? answers.activityLevel : 3`.
Expected Behaviour: Fails test verifying resolveActiveProtocol({ activityLevel: 0 }) produces Day 0 protocol (M=1.250) instead of Day 3 protocol.
Observed Behaviour: <paste failing test output>
Business Impact: Falsy zero resets 0 days to 3 days in protocol resolution.

Mutation 6: In src/utils/trainingEngine.ts:ACTIVITY_ADJUSTMENT, trigger volume adjustment at d >= 5 instead of d >= 6.
Expected Behaviour: Fails test verifying 5-day trainees receive +0 volume adjustment and only 6–7 day trainees receive +1 volume adjustment.
Observed Behaviour: <paste failing test output>
Business Impact: 5-day trainees are prescribed excess training sets on top of high frequency, accelerating fatigue.

Mutation 7: In src/components/ResultsDashboard.tsx:376, format activity level using `displayAnswers.activityLevel || "—"` instead of `${normalizeWorkoutFrequency(displayAnswers.activityLevel)} DAYS/WEEK`.
Expected Behaviour: Fails test verifying ResultsDashboard displays "0 DAYS/WEEK" when draftAnswers.activityLevel === 0.
Observed Behaviour: <paste failing test output>
Business Impact: Users selecting 0 days see an empty "—" dash in the dashboard card due to JavaScript 0 || "—".

Mutation 8: In src/utils/bioCalculators.ts:normalizeWorkoutFrequency, clamp out-of-range number 8 to 8 instead of 7 (Math.max(0, Math.min(7, raw))).
Expected Behaviour: Fails test verifying out-of-range input 9 is clamped to 7.
Observed Behaviour: <paste failing test output>
Business Impact: Erroneous inputs produce uncurbed multipliers above the ceiling of 1.705.

### git status --short
<paste real output — for specification work, only .agents/READY_TASKS.md is permitted; for implementation work, only .agents/READY_TASKS.md and the named FILES IN SCOPE are permitted>
```

Acceptance is last by repository rule. The implementation task that follows this spec must preserve these exact semantic boundaries and modular architecture.



---

### Task 46 — Home Screen Hierarchy Redesign, Primary Logging Action, and Canonical Numerical Typography System

**Status:** DONE — implemented 2026-10-23. Verified via npm test (40 test files, 1,201 tests passing), npm run lint (0 errors), npm run build (clean production bundle), 26/26 contract tests in src/components/ResultsDashboard.test.ts passing, and Puppeteer visual QA screenshots across 390px, 1280px, and 360px in dark and light themes.

### OBJECTIVE

Redesign Vaelor's Home screen (`src/components/ResultsDashboard.tsx`) hierarchy into a high-clarity physique-intelligence dashboard featuring an obvious primary food-logging action, a dominant energy balance metric, a compact supporting-metric trio, one synthesized actionable insight, a streamlined progress pathway, and a canonical tabular numerical typography system (`src/styles/typography.ts`), while preserving 100% of existing bio-calculations, diagnostic modals, simulation tools, and Design System v2 tokens.

### FILES IN SCOPE

```text
src/styles/typography.ts
src/components/ResultsDashboard.tsx
src/components/ResultsDashboard.test.ts
.agents/READY_TASKS.md
```

Nothing else. If the change appears to require another file, stop and document it before editing. Do NOT add new dependencies, font packages, or secondary styling frameworks.

### WHY

A systematic audit of the current Home screen (`src/components/ResultsDashboard.tsx`) and typography system (`src/styles/typography.ts`) revealed four critical product and UI defects:

1. **Absence of Primary Daily Action (Cal AI Gap):**
   In `src/components/ResultsDashboard.tsx:1038-1850`, there is no primary call-to-action to log food, meals, workouts, or daily metrics. To log a meal, a user must switch to the Nutrition tab via the bottom dock (`src/components/MainAppLayout.tsx:28`), scroll past the nutrition stats (`src/components/NutritionScreen.tsx:121-178`), locate the "Food Logger" portal button (`src/components/NutritionScreen.tsx:189-219`), and tap to open `nutrition/food-logger` (`src/components/MainAppScreen.tsx:341-360`). This 4-step friction contradicts the primary daily utility of a physique tracking application.

2. **Unbalanced Metric Hierarchy & Information Inversion (WHOOP Gap):**
   The Home screen opens with a greeting (`ResultsDashboard.tsx:1047-1059`), followed immediately by a heavy "Today's Focus" hero directive (`ResultsDashboard.tsx:1062-1126`), followed by a 180-line "Nutrition Targets" card (`ResultsDashboard.tsx:1132-1312`), followed by a 4-card diagnostic bento grid (`ResultsDashboard.tsx:1315-1457`), followed by an interactive 250-line Biomechanical Sandbox tuning simulator (`ResultsDashboard.tsx:1462-1713`), followed by a "Nutrition Plan" card showing target-only macro bars (`ResultsDashboard.tsx:1716-1787`), and ending with 3 "Body Composition" narrative buttons (`ResultsDashboard.tsx:1790-1829`).
   - The user cannot see their daily status at a glance.
   - Long-term static baseline diagnostics (TDEE, FFMI, BMI, Body Fat Range) compete with live daily operational metrics (today's consumed calories vs target).
   - An interactive planning simulator (Sandbox) is placed directly in the daily monitoring feed, pushing essential daily tracking far below the fold.

3. **Competing, Redundant Narrative Insights:**
   `ResultsDashboard.tsx` renders three separate, competing text narrative systems:
   - "Today's Focus" directive with collapsible "Why?" accordion (`ResultsDashboard.tsx:1062-1126`).
   - Tappable Protocol Risk Warning advisory (`ResultsDashboard.tsx:1221-1310`).
   - Three "Body Composition" intelligence cards (`ResultsDashboard.tsx:1790-1829`) that open multi-paragraph modals (`ResultsDashboard.tsx:972-1036`) repeating static onboarding quadrant text.
   This creates cognitive overload instead of one clear, authoritative daily insight.

4. **Numerical Typography Gaps & Animated Counter Jitter:**
   - In `src/styles/typography.ts:62-82`, `TYPE.heading.display` at 44px is the only token for numeric metrics. Secondary and compact readouts currently use ad-hoc Tailwind classes (`text-3xl md:text-4xl font-semibold font-heading`, `text-2xl font-bold font-display`, `text-base font-semibold`).
   - `AnimatedCounter` (`ResultsDashboard.tsx:43-67`) renders plain `<span>` or `<motion.span>` without `tabular-nums`, resulting in visible horizontal width shifting and layout jitter as numbers tick.
   - Units (`kcal/day`, `g`, `kg/wk`, `%`) are inconsistently sized and positioned, often competing with values rather than sitting in a disciplined secondary hierarchy.

### ENGINEERING DECISION

#### Decision 1 — Prescribed 6-Zone Home Screen Hierarchy

The redesigned Home screen organizes into 6 clearly bounded zones in rendered order:

1. **Zone 1: Screen Header & Greeting** (`ResultsDashboard.tsx`)
   - Personalized greeting (`Good morning, Alex`) in `TYPE.heading.title` (24px Outfit semibold) with subtle secondary subtitle (`Your live physique & performance overview` in `TYPE.body.secondary`).
   - Integrates cleanly with `TopNavigation.tsx` (Vaelor mark left, Profile avatar right).

2. **Zone 2: Dominant Primary Hero Card (Daily Energy Balance, Calorie Bar & Primary Action)**
   - Dominant Hero Metric: Today's Consumed Calories in `NUMERIC.hero` (36px mobile, 48px desktop Outfit bold, `tabular-nums`), paired with `/ {dailyTargetCals.toLocaleString()} kcal` in `NUMERIC.denominator` and dynamic status text (`{remainingCals} kcal left`, `on target`, or `{overCals} kcal over target`).
   - Sourced from `getDailyNutritionTotals(foodLogs, currentTime).todayCalories` and `displayMetrics.targetCalories`.
   - **Calorie-Bar Contract & Edge-Case Protection:**
     - Target $\le 0$ or non-finite: If `dailyTargetCals <= 0 || !Number.isFinite(dailyTargetCals)`, bar fill width is strictly `0%`. Never divide by zero (`progressRatio = 0`). Remaining label displays `--`.
     - Consumed $< 0$ or invalid: Treated as `0` (`Math.max(0, todayConsumedCals)`). Bar fill width is `0%`.
     - Normal in-budget consumption ($0 \le \text{consumed} \le \text{target}$): Bar fill width is `(todayConsumedCals / dailyTargetCals) * 100%`. Color: default energy fill (`COLOR.success.solid`). Status displays `${remainingCals.toLocaleString()} left` (or `on target` if 0).
     - Over-target consumption ($\text{consumed} > \text{target}$): Bar fill width is clamped at `100%` (`Math.min(100, (todayConsumedCals / dailyTargetCals) * 100)%`). Never overflows card container. Bar color shifts to warning accent (`COLOR.warning.solid`). Status displays `${(todayConsumedCals - dailyTargetCals).toLocaleString()} kcal over target`.
   - **Primary Action (Cal AI Pattern):** A prominent, unmissable `+ Log Meal` button using `button("primary", "md")` (44px min-touch target, emerald background `COLOR.success.solid`, white text) that navigates directly to `${basePath}nutrition/food-logger`. Full-width on mobile. Secondary quick action: icon button for Barcode Scan or Templates.
   - **Protocol-Risk Warning Coexistence:**
     - Sourced from `displayMetrics.protocolRisk`. Active when `(protocolRisk.status !== "optimal" || protocolRisk.isCeilingClamped)`.
     - Protocol risk warnings represent long-term macro/timeline constraints (calorie floor clamp at 1,200 kcal/day, calorie ceiling clamp at 4,500 kcal/day, aggressive pace $>0.75\%$/wk, unsafe pace $>1.0\%$/wk).
     - Rendered visibly as a dedicated advisory component inside Zone 2 (Hero Card) right below the calorie bar and action, with status badge (`CALORIE FLOOR`, `CALORIE CEILING`, `UNSAFE PACE`, `AGGRESSIVE PACE`), description (`1,200 kcal/day minimum floor`, `4,500 kcal/day maximum ceiling`, or `${formattedWeeklyRatePct}%/week is too fast · ~${protocolRisk.recommendedProtocol.timelineWeeks} wks recommended`), and expandable advisory (`showRiskAdvisory`) with `Adopt ~X-Week Safe Timeline` button (`handleAdoptRecommendedTimeline(protocolRisk.recommendedProtocol.timelineWeeks)`).
     - Preserved visibly on the first screen without being hidden by `todayAction`, and without duplicating `todayAction`.

3. **Zone 3: Compact Supporting-Metric Trio (WHOOP Pattern)**
   A compact 3-column supporting metric strip (`grid grid-cols-3 gap-3`) placed immediately below the hero card:
   - **Readiness Score:**
     - *Data Contract & Calibration Gate:* Sourced from `recoveryData` (`computeRecoveryData`).
     - *Locked State (`recoveryData.isLocked === true` or `!recoveryData.calibrationComplete`):* Score percentage is strictly suppressed. Displays calibration progress `${recoveryData.calibrationProgressDays}/${recoveryData.calibrationRequiredDays}` in `NUMERIC.compact` with unit `Days` and neutral status pill `Calibrating`. Never displays a misleading score percentage while calibrating.
     - *Unlocked & Fresh State (`!recoveryData.isLocked && !recoveryData.isStale`):* Displays `${Math.round(recoveryData.finalScore)}` in `NUMERIC.compact` with unit `%` and status label (`Optimal` $\ge 70$, `Moderate` $50\text{--}69$, `Strained` $< 50$).
     - *Stale / Paused State (`!recoveryData.isLocked && recoveryData.isStale`):* Displays `--` in `NUMERIC.compact` with status pill `Paused` ("Logging paused > 14 days").
     - *Missing-Data / Error State (`!recoveryData || !recoveryData.hasData` or `isNaN(recoveryData.finalScore)`):* Displays `0/7 Days` in locked calibration, or `--` with status `Unavailable`.
     - Tap action: navigates to `${basePath}recovery`.
   - **Daily Protein Target:**
     - *Data Contract:* Sourced from `getDailyNutritionTotals(foodLogs, currentTime).todayMacros.protein` vs `displayMetrics.macros.protein.grams`.
     - Displays `Math.round(todayProtein)} / ${targetProtein}g` in `NUMERIC.compact` with grams remaining and proportional mini fill bar.
     - Empty state: When no meals logged today, displays `0 / ${targetProtein}g` (0% fill).
     - Tap action: navigates to `${basePath}nutrition`.
   - **Weekly Workout Consistency:**
     - *Data Contract:* Sourced from `validRecentWorkouts` unique adherence days over rolling 7 days (`ResultsDashboard.tsx:162-164`) vs `intendedFrequency = normalizeWorkoutFrequency(initialAnswers.activityLevel)`.
     - *Supported Activity Levels:* Handled via `normalizeWorkoutFrequency(raw)` returning integer `0..7`. Supports numeric `0..7` (clamped [0, 7]), string values `"0 DAYS/WEEK"` through `"7 DAYS/WEEK"`, and descriptive strings (`"Sedentary"` $\to 0$, `"Lightly Active"` $\to 2$, `"Moderately Active"` $\to 3$, `"Very Active"` $\to 5$, `"Extra Active"` $\to 6$, fallback $3$).
     - *Zero-Target Behavior (`intendedFrequency === 0`):* Never displays `X/0` or divides by zero. If `weeklyWorkouts === 0`, displays `Rest Schedule` (or `0 Sessions`). If `weeklyWorkouts > 0`, displays `${weeklyWorkouts} Done`. Subtitle: `Active Recovery` or `Rest Schedule`.
     - *Positive Target (`intendedFrequency > 0`):* Displays `${weeklyWorkouts} / ${intendedFrequency}` in `NUMERIC.compact` with status dot. Subtitle: `sessions this week`.
     - Empty state: Displays `0 / ${intendedFrequency}` sessions.
     - Tap action: navigates to `${basePath}training`.

4. **Zone 4: Single Actionable Daily Insight Card**
   - Replaces the 3 competing narrative cards and disjoint text blocks with **ONE synthesized Daily Insight Card**.
   - Evaluates `todayAction` (6 existing priorities from `recoveryData`, `todaySleep`, `todayWeight`, `todayFood`, `workoutLogs`).
   - Displays priority badge (`Action Needed`, `Check-in`, `Training Day`, `Nutrition`, `Rest & Rebuild`, `On Plan`) via `badge(todayAction.badgeVariant)`.
   - Title in `TYPE.subheading`, concise directive in `TYPE.body.base`, and an inline collapsible "Why?" button with `ChevronDown` showing `todayAction.why`.
   - **Explicit Non-Overlapping Rule:** Zone 4 omits the card-footer `primaryNumber`/`primaryLabel` whenever `todayAction.primaryLabel` duplicates a Zone 2 or Zone 3 metric (`"Readiness Score"`, `"Protein Remaining"`, `"Sessions Done"`, `"Calories Left"`, `"Over Target"`). For non-trio targets (such as sleep target `"Sleep Target: 8h"` on rest/training days, or morning check-in), the value is integrated into the directive or displayed cleanly without duplicating the metric trio counters. This ensures 100% clean visual separation: Zone 2 and 3 own the live numbers; Zone 4 owns the daily directive and rationale.
   - Eliminates redundant bottom modals and repeated onboarding quadrant text from the daily feed.

5. **Zone 5: Progress Pathway Card (Strava Pattern)**
   - Displays the active Target Timeline (`displayAnswers.targetTimeline || "12 Weeks"`), planned weekly scale rate (`weeklyScaleDisplay` e.g. `-0.45 kg/wk` or `Maintain ±0.25 kg`), and strategy badge.
   - Sourced from verified active protocol data (`displayMetrics.protocolRisk` and `displayMetrics.recommendedStrategy`).
   - Clear, prominent route action button: `View Full Progress & Trend Analysis` with `ChevronRight`, navigating to `${basePath}progress` where the full 7-day adherence table, calendar week charts, and 7-week weight trend already live.
   - Strictly avoids fabricating unbacked 7-day dot adherence rows or duplicate charts on Home.

6. **Zone 6: Physique Baseline Diagnostics & Plan Simulator**
   - 4 compact baseline diagnostic cards (TDEE Score, FFMI Level, BMI Reading, Target Body Fat Range) in `grid grid-cols-2 md:grid-cols-4 gap-3` using `NUMERIC.compact`.
   - Clicking any card preserves the existing detailed bottom sheet (`metricDetailModalContent`) and info sheet (`metricInfoModalContent`).
   - Target timeline modal (`ResultsDashboard.tsx:891-964`) remains accessible from the target timeline button.
   - Biomechanical Sandbox (`ResultsDashboard.tsx:1462-1713`) relocated to an on-demand collapsible panel titled "Simulate Plan & Adjust Targets" (Sliders icon), preserving 100% of simulator state (`sandboxDraft`, 0–7 slider, goal chips, experience selector, mass target mode, discard/apply).

#### Decision 2 — Canonical Numerical Typography System in `src/styles/typography.ts`
`src/styles/typography.ts` currently only exports `FONT` and `TYPE`. Add the canonical `NUMERIC` token export to DS v2 (also aliased on `TYPE.numeric` and `TYPE.metric` for ergonomic convenience). Resolves strictly through existing Inter (`font-sans`) and Outfit (`font-heading`) variables declared in `src/index.css`:

```ts
export const NUMERIC = {
  // Dominant hero metric (Today's calories, major recovery score)
  hero: "font-heading font-bold text-4xl sm:text-5xl text-[var(--text-primary)] tracking-tight leading-none tabular-nums",
  
  // Secondary prominent readouts (Macronutrient grams, weekly pace, prominent modal values)
  secondary: "font-heading font-semibold text-2xl sm:text-3xl text-[var(--text-primary)] tracking-tight leading-tight tabular-nums",
  
  // Compact card metrics (Bento diagnostics, supporting metric trio: TDEE, FFMI, BMI, %, count)
  compact: "font-heading font-semibold text-xl sm:text-2xl text-[var(--text-primary)] tracking-tight leading-none tabular-nums",
  
  // Embedded numbers in body text, sentences, or badges (stands out via weight + contrast, not color alone)
  inline: "font-sans font-bold text-[var(--text-primary)] tabular-nums",
  
  // Units (kcal, g, %, kg, kg/wk) — visually secondary, muted contrast, baseline-aligned
  unit: "font-sans text-xs sm:text-sm font-medium text-[var(--text-tertiary)] tracking-normal ml-1 select-none inline-block align-baseline",
  
  // Denominators (/ 2,400 kcal, / 4 sessions) — intermediate contrast between value and unit
  denominator: "font-sans text-sm sm:text-base font-medium text-[var(--text-secondary)] tracking-tight ml-1",
} as const;
```

#### Decision 3 — Metric-Specific Numerical Typography & Responsive Layout Rules
1. **Tabular Numerals:** All numeric elements and `AnimatedCounter` must use `tabular-nums` (`font-variant-numeric: tabular-nums`). This guarantees constant glyph bounding boxes and eliminates layout jitter during animations.
2. **Thousands Formatting:** Integers $\ge 1,000$ (e.g. calories, TDEE) must always format with `.toLocaleString()` (e.g. `2,450`, never `2450`).
3. **Metric-Specific Precision & Calculations (No Arbitrary Blanket Formatting):**
   - Calories: Rounded integer (`Math.round`), unit `kcal` or `kcal/day`.
   - Macronutrients: Rounded integer (`Math.round`), unit `g`.
   - Planned Weekly Scale Rate: Preserves exact calculation from `ResultsDashboard.tsx:591-608`:
     If `Math.abs(deltaWeight) <= 0.2` then `"Maintain ±0.25 kg"`.
     Otherwise `${protocolRisk.weeklyRateKg > 0 ? "+" : ""}${protocolRisk.weeklyRateKg.toFixed(2)} kg/wk (${protocolRisk.weeklyRateKg > 0 ? "+" : "-"}${protocolRisk.weeklyRatePct.toFixed(1)}%)`.
   - Diagnostics: TDEE integer with `.toLocaleString()`; FFMI `toFixed(1)`; BMI `toFixed(1)`; Body Fat Range `${idealBodyFatRange.min}–${idealBodyFatRange.max}%`.
4. **Signed Deltas:** Positive rates prefix `+`, negative rates prefix `−` (or hyphen `-`), neutral/maintenance displays `Maintain ±0.25 kg` or `0.00 kg/wk`.
5. **No Ellipsis on Numbers:** Numbers must never truncate with ellipsis (`...`). Containers use `whitespace-nowrap` on the value-unit group, with `min-w-0` and `truncate` reserved strictly for prose labels.
6. **Deterministic Responsive Layout:** Add `@container` to `#results-dashboard-container` so container queries work deterministically across mobile (390px) and desktop (1280px). Touch targets for all interactive cards and CTA buttons must be $\ge 44$px (`h-11`). Padding bottom must maintain `calc(5.5rem + env(safe-area-inset-bottom))` to avoid bottom dock occlusion. Minimum readable user-facing font size $\ge 12$px (`text-xs`), preserving DS v2 rule.
7. **Reduced Motion:** When `prefers-reduced-motion` is active, `AnimatedCounter` and layout transitions render final values immediately without ticking animations or layout shift.

### TRAPS

- **Trap 1: Path & Navigation Prefix in Preview Mode.** In QA/preview routes (`location.pathname.startsWith('/preview-')`), navigation must use `${basePath}nutrition/food-logger` where `basePath` is `/preview-` or `/`. Hardcoding `/nutrition/food-logger` breaks QA preview environments.
- **Trap 2: Readiness Calibration Gate.** When `recoveryData.isLocked === true`, displaying a numerical readiness score (e.g. `84%`) is a falsification of state. The card must check `recoveryData.isLocked` and render the calibration progress (`${calibrationProgressDays}/${calibrationRequiredDays} Days`) with a neutral status badge.
- **Trap 3: Workout Frequency Zero-Safety.** When `intendedFrequency === 0`, division by zero or displaying `0 / 0` must be prevented; render `Rest Schedule` or `${weeklyWorkouts} Done`.
- **Trap 4: Calorie-Bar Edge Cases.** When `dailyTargetCals <= 0 || !Number.isFinite(dailyTargetCals)`, never divide by zero; bar fill must clamp to 0%. When `todayConsumedCals > dailyTargetCals`, clamp bar fill at 100% and show warning accent without breaking container layout.
- **Trap 5: Protocol Risk Visibility.** Protocol risk warning advisory must not be buried or removed when replacing the Nutrition Targets card; it must remain visible in Zone 2 on the first screen and retain `handleAdoptRecommendedTimeline`.
- **Trap 6: Floating Dock Occlusion.** The main scroll container must keep `paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom))'` so the floating dock (`MainAppLayout.tsx:55-58`) never covers the bottom action or diagnostic cards.
- **Trap 7: Adherence Day Rollover.** The 300,000ms clock interval (`currentTime`) in `ResultsDashboard.tsx:509-514` must be retained so the day rolls over correctly at 04:30 AM without requiring an app reload.
- **Trap 8: Biomechanical Sandbox State & Handlers.** `sandboxDraft`, `handleDiscardSandbox`, `handleApplySandbox`, and `massTargetMode` must remain intact; relocating the simulator to a collapsible panel must not break draft accumulation or the `onUpdateAnswers` payload.
- **Trap 9: Modal Portals.** All modals (`metricDetailModalContent`, `metricInfoModalContent`, `timelineModalContent`, and the Sandbox modal/sheet) must render through `createPortal(..., document.getElementById("vaelor-modal-root")!)` to preserve z-index layering above the navigation dock.

### TARGET SET

#### 1. Token Additions in `src/styles/typography.ts`
Export `NUMERIC` object containing `hero`, `secondary`, `compact`, `inline`, `unit`, and `denominator`. Update `AnimatedCounter` in `ResultsDashboard.tsx` to include `tabular-nums`.

#### 2. Redesigned Screen Structure in `src/components/ResultsDashboard.tsx`

| Zone | Component / Element | File & Lines Current | Redesigned Action / Presentation |
|---|---|---|---|
| **Zone 1** | Greeting & Header | `ResultsDashboard.tsx:1047-1059` | Clean title (`Good morning, Alex`) in `TYPE.heading.title` + subtitle in `TYPE.body.secondary`. |
| **Zone 2** | Hero Energy & Calorie Card | `ResultsDashboard.tsx:1132-1312` | Dominant consumed/target calories in `NUMERIC.hero` + `NUMERIC.denominator`, edge-safe progress bar, primary `+ Log Meal` button (`button("primary", "md")`) navigating to `${basePath}nutrition/food-logger`, and active protocol-risk advisory. |
| **Zone 3** | Supporting-Metric Trio | `ResultsDashboard.tsx:1062-1126` & `1716-1787` | 3 compact cards: Readiness (`NUMERIC.compact`, calibration-guarded), Protein (`NUMERIC.compact`, consumed/target), Workouts (`NUMERIC.compact`, zero-safe completed/planned), each tapping through to respective tab. |
| **Zone 4** | Actionable Daily Insight | `ResultsDashboard.tsx:1062-1126` | One high-contrast card with priority badge, headline, concise directive, and collapsible "Why?" explanation. Omits redundant metric counter footers that duplicate Zone 2 or 3. |
| **Zone 5** | Progress Pathway Card | Consolidation of `ResultsDashboard.tsx:1197-1203` | Target timeline + planned weekly scale rate + tap-through action (`View Full Progress & Trend Analysis ->`) to `${basePath}progress`. No unbacked charts. |
| **Zone 6** | Baseline Diagnostics & Sandbox | `ResultsDashboard.tsx:1315-1457` & `1462-1713` | 4 diagnostic cards (TDEE, FFMI, BMI, BF%) using `NUMERIC.compact` with detail/info modals preserved; Biomechanical Sandbox housed in collapsible "Simulate Plan & Adjust Targets" panel. |

#### 3. Preserved Interactive Modals & Handlers
- `metricDetailModalContent`: TDEE, FFMI, BMI, Body Fat breakdown tables (`ResultsDashboard.tsx:750-830`).
- `metricInfoModalContent`: Plain-English education sheet (`ResultsDashboard.tsx:834-887`).
- `timelineModalContent`: Target timeline selector (`ResultsDashboard.tsx:891-964`).
- `protocolRisk`: Unsafe pace and clamping advisories (`ResultsDashboard.tsx:1221-1310`).
- `sandboxDraft`: Draft state, sliders, and Apply/Discard commit handlers (`ResultsDashboard.tsx:406-430`).

### FINDINGS

- **Finding 1 (Measured):** `ResultsDashboard.tsx` contains 0 links or buttons to `nutrition/food-logger`. Logging a meal requires tab navigation (`MainAppLayout.tsx:28`), scrolling through `NutritionScreen.tsx`, and tapping an auxiliary card.
- **Finding 2 (Measured):** `AnimatedCounter` (`ResultsDashboard.tsx:43-67`) renders plain `<span>` and `<motion.span>` without `tabular-nums`, resulting in visible horizontal width shifting as numbers change.
- **Finding 3 (Measured):** When `recoveryData.isLocked === true` (calibration phase), displaying a percentage readiness score is uncalibrated and invalid. The system must display calibration progress (`2/7 Days`) until 7 days are logged.
- **Finding 4 (Measured):** `ResultsDashboard.tsx:1462-1713` places a 250-line interactive Biomechanical Sandbox in the middle of the daily feed, pushing daily macronutrients and insights below the fold.
- **Finding 5 (Measured):** `src/styles/typography.ts:62-82` provides only `TYPE.heading.display` (44px) for numbers; secondary metrics hand-roll ad-hoc Tailwind font sizes (`text-3xl`, `text-2xl`).

### DO NOT

- Do NOT alter any bio-calculation formulas or outputs in `src/utils/bioCalculators.ts` (`runPhysiqueCore`, `targetCalories`, `tdee`, `ffmi`, `macros`).
- Do NOT alter `computeRecoveryData` or recovery scoring thresholds.
- Do NOT install any new npm dependencies or font packages.
- Do NOT introduce raw color literals, gradients outside tokens, or a second styling system.
- Do NOT delete the Biomechanical Sandbox, Target Timeline modal, or Diagnostic detail modals (they must remain fully functional).
- Do NOT alter bottom navigation dock behavior in `src/components/MainAppLayout.tsx`.
- Do NOT fabricate unbacked Monday–Sunday adherence dot rows or charts on Home.
- Do NOT modify application source code during this specification task.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```text
### npm test
<paste real output showing 39+ test files passing>

### npm run lint
<paste real output showing tsc --noEmit clean with 0 errors>

### npm run build
<paste real output showing vite build success>

### Component & Contract Verification
<paste test run from src/components/ResultsDashboard.test.ts showing assertions passing for:
 1. Primary Logging Action: ResultsDashboard renders a primary "+ Log Meal" button with min 44px touch target navigating to `${basePath}nutrition/food-logger`.
 2. Numerical Typography: Renders NUMERIC.hero for calorie target/consumed, NUMERIC.compact for supporting metrics, and tabular-nums on all number containers.
 3. AnimatedCounter: Verified to render with tabular-nums class and respects prefers-reduced-motion.
 4. Calibration Gate & Readiness States: Readiness Score renders "Calibrating" with calibrationProgressDays/calibrationRequiredDays when isLocked === true; renders percentage score when isLocked === false and fresh; renders "--" when isStale === true or data missing.
 5. Protein Empty State: Truthfully renders 0 / target with 0% fill when foodLogs is empty.
 6. Workout Frequency Zero-Safety: Truthfully renders Rest Schedule when activityLevel === 0 without division by zero.
 7. Calorie Bar Edge Cases: Progress bar clamps to 0% when target is 0 or invalid; clamps to 100% with warning styling when consumed exceeds target.
 8. Single Actionable Insight: Renders exactly one synthesized insight card based on todayAction priority, omitting redundant metric counter footers that duplicate Zone 2 or 3.
 9. Protocol Risk Warning: Protocol-risk advisory is rendered visibly in Zone 2 when risk status is not optimal or clamped, preserving the Adopt Timeline CTA.
 10. Progress Pathway: Renders planned timeline, weekly scale rate, and navigation link to `${basePath}progress`.
 11. Preserved Modals & Sandbox: Metric detail modal, info modal, timeline modal, and sandbox tuning panel remain fully accessible and functional.>

### Visual Inspection Protocol
<execute and report headless Chrome / Puppeteer visual verification via scratch/verify-discrepancy.mjs or preview harness:
 1. http://localhost:4173/preview-dashboard at 390x844 (Mobile) in Dark Mode: Dominant calorie metric visible above fold; primary "+ Log Meal" CTA visible without scrolling; zero horizontal overflow.
 2. http://localhost:4173/preview-dashboard at 390x844 (Mobile) in Light Mode: Contrast verified; text-primary ink legible against surface; no white-on-white artifacts.
 3. http://localhost:4173/preview-dashboard at 1280x800 (Desktop) in Dark Mode: Clean grid layout; supporting metric trio aligned; hero card balanced.
 4. Narrow screen stress test at 360x640: Large numbers wrap gracefully; no text clipping or layout destruction.
 *Note on audit-turn limitation: Because the current turn is strictly read-only for application code, no application server is running and no visual screenshots can be captured this turn. The visual inspection protocol above is strictly required for the subsequent implementation task.*>

### Mutation Verification
Mutation 1: In src/styles/typography.ts, remove `tabular-nums` from `NUMERIC.hero` and `NUMERIC.compact`.
Expected Behaviour: Fails test verifying numerical typography tokens enforce tabular-nums.
Observed Behaviour: <paste failing test output>
Business Impact: Animated counters and aligned metric tables visually jitter during value updates and animations.

Mutation 2: In src/components/ResultsDashboard.tsx, omit the primary "+ Log Meal" action button in the hero card.
Expected Behaviour: Fails test verifying primary food logging action is rendered in the first screen area.
Observed Behaviour: <paste failing test output>
Business Impact: Reintroduces multi-step navigation friction for the most critical daily user action.

Mutation 3: In src/components/ResultsDashboard.tsx, display `Math.round(recoveryData.finalScore)}%` unconditionally when `recoveryData.isLocked === true`.
Expected Behaviour: Fails test asserting Readiness Score renders "Calibrating" state while in calibration phase.
Observed Behaviour: <paste failing test output>
Business Impact: Misleads users during baseline calibration with uncalibrated, volatile scores.

Mutation 4: In src/components/ResultsDashboard.tsx, allow calorie bar width to exceed 100% or divide by zero when targetCalories is 0.
Expected Behaviour: Fails test verifying calorie bar width is clamped to 100% and handles zero target safely.
Observed Behaviour: <paste failing test output>
Business Impact: Broken layout overflow or Infinity% displayed to users when targets are resetting or invalid.

Mutation 5: In src/components/ResultsDashboard.tsx, hide or omit the protocol-risk warning advisory when status is 'unsafe'.
Expected Behaviour: Fails test asserting protocol-risk advisory is rendered visibly in Zone 2 when risk status is not optimal.
Observed Behaviour: <paste failing test output>
Business Impact: Hides critical pacing and calorie floor safety warnings from users during aggressive diet protocols.

### git status --short
<paste real output — for specification work, only .agents/READY_TASKS.md is permitted; for implementation work, only .agents/READY_TASKS.md and the named FILES IN SCOPE are permitted>
```

Acceptance is last by repository rule. The implementation task that follows this spec must preserve these exact semantic boundaries and modular architecture.


---

### Task 47 — Mobile Readiness Card Subtext Fit: Eliminate Subtext Truncation Across Recovery States

**Status:** DONE — implemented 2026-10-24. Replaced single-line nowrap ellipsis truncation with 2-line wrapping (`leading-tight line-clamp-2`) and desktop tooltip `title` attribute. Updated subtexts to concise meaning-preserving copy ("Recovery score", "Building baseline", "Paused (>14d)", "Log sleep & food"). Covered with 27 unit tests in `src/components/ResultsDashboard.test.ts` and verified via Puppeteer DOM probe at 390×844 in dark and light modes with zero horizontal clipping.

### OBJECTIVE

Eliminate mobile text truncation in Vaelor's dashboard readiness card (`src/components/ResultsDashboard.tsx:89-128, 1478-1480`) by replacing single-line nowrap ellipsis truncation with 2-line wrapping and concise, meaning-preserving subtexts across all four recovery states (`unlocked`, `calibrating`, `stale`, `missing`) on 390px viewports, while preserving recovery calculation models and contract tests.

### FILES IN SCOPE

```text
src/components/ResultsDashboard.tsx
src/components/ResultsDashboard.test.ts
.agents/READY_TASKS.md
```

Nothing else. If the change appears to require another file, stop and document it before editing. Do NOT modify styling tokens, calculation engines, or other tab components.

### WHY

A systematic source and live browser DOM audit (`DASH-B2`) on `/preview-dashboard` at 390×844 viewport identified that `computeReadinessCardState` in `src/components/ResultsDashboard.tsx:89-128` returns subtexts whose intrinsic character width exceeds the 80px usable column width of the 3-column mobile grid:

```tsx
// src/components/ResultsDashboard.tsx:89-128
export function computeReadinessCardState(recoveryData: Partial<RecoveryData> | null | undefined) {
  if (
    !recoveryData ||
    !recoveryData.hasData ||
    (recoveryData.calibrationProgressDays === 0 && !recoveryData.hasSleepData && !recoveryData.hasFoodData) ||
    typeof recoveryData.finalScore !== "number" ||
    isNaN(recoveryData.finalScore)
  ) {
    return {
      type: "missing" as const,
      value: "--",
      unit: "",
      statusPill: "Needs Data",
      subtext: "Log sleep & food to calibrate", // 29 chars (149px)
    };
  }
  if (recoveryData.isStale) {
    return {
      type: "stale" as const,
      value: "--",
      unit: "",
      statusPill: "Paused",
      subtext: "Logging paused > 14 days", // 24 chars (137px)
    };
  }
  if (recoveryData.isLocked) {
    const progress = recoveryData.calibrationProgressDays ?? 0;
    const required = recoveryData.calibrationRequiredDays ?? 7;
    return {
      type: "calibrating" as const,
      value: `${progress}/${required}`,
      unit: "Days",
      statusPill: "Calibrating",
      subtext: "Building baseline", // 17 chars (88px)
    };
  }
  const score = Math.round(recoveryData.finalScore);
  const status = score >= 70 ? "Optimal" : score >= 50 ? "Moderate" : "Strained";
  return {
    type: "unlocked" as const,
    value: `${score}`,
    unit: "%",
    statusPill: status,
    subtext: "Readiness score", // 15 chars (86px)
  };
}
```

At lines 1478-1480, this subtext renders inside a paragraph element with `truncate`:
```tsx
<p className={`text-[11px] ${TEXT.tertiary} truncate`}>
  {readinessCardState.subtext}
</p>
```

**Measured Container Geometry & DOM Computed CSS at 390×844:**
- Container: 3-column grid (`grid grid-cols-3 gap-3`) inside screen gutters (`LAYOUT.screenGutter` = `p-6` / 24px each side).
- Card Button: `cardClientWidth: 104px`, `cardPaddingLeft: 12px`, `cardPaddingRight: 12px`.
- Usable Subtext Container Width: `subtextClientWidth: 80px`.
- Computed Subtext Styles: `fontSize: 11px`, `fontFamily: Inter, ui-sans-serif, system-ui, sans-serif`, `fontWeight: 400`, `letterSpacing: normal`, `lineHeight: 16.5px`, `whiteSpace: nowrap`, `textOverflow: ellipsis`, `overflow: hidden`, `color: rgb(161, 161, 170)` (dark) / `rgb(116, 116, 127)` (light).
- Browser Probe Measurements of all four current strings inside this element at 390×844:
  1. Unlocked (`"Readiness score"`, 15 chars): `scrollWidth = 86px`, `clientWidth = 80px`, `overflowDelta = +6px` → clipped as `"Readiness Sc..."`. Furthermore, the card header at line 1452 already reads `"Readiness"`, making `"Readiness score"` redundant.
  2. Calibrating (`"Building baseline"`, 17 chars): `scrollWidth = 88px`, `clientWidth = 80px`, `overflowDelta = +8px` → clipped as `"Building ba..."`.
  3. Stale (`"Logging paused > 14 days"`, 24 chars): `scrollWidth = 137px`, `clientWidth = 80px`, `overflowDelta = +57px` → clipped as `"Logging pau..."`.
  4. Missing (`"Log sleep & food to calibrate"`, 29 chars): `scrollWidth = 149px`, `clientWidth = 80px`, `overflowDelta = +69px` → clipped as `"Log sleep &..."`.

**Why Naive Shortening is Rejected:**
- Blindly shortening missing to `"No data"` strips the actionable instruction telling the user what to log (sleep & food) to calibrate.
- Blindly shortening stale to `"Paused"` duplicates the status pill (`Paused`) and conceals the 14-day inactivity trigger.
- Blindly shortening calibrating to `"Baseline"` obscures that Vaelor is actively building/calibrating the baseline over 7 days.
- Blindly shortening unlocked to `"Daily score"` loses the physiological connection to Recovery and Readiness.

**DOM Layout Root Cause:**
The paragraph at line 1478 applies `truncate` (`white-space: nowrap`), which forces all characters onto a single line. Because Card 1 (Readiness) has no mini-bar (unlike Card 2 Protein which has a 6px bar + 6px gap), Card 1 has ample vertical space for a 2-line wrapped subtext. Replacing `truncate` with `leading-tight line-clamp-2` allows clean multi-line wrapping without clipping.

### ENGINEERING DECISION

#### Decision Boundary — 2-Line Wrapping with Meaning-Preserving Subtexts
- **Alternative 1 (Rejected):** Reducing font size below 11px (e.g. `text-[9px]`). Rejected because DS v2 establishes 11px as the absolute floor for pills/badges, and smaller text impairs legibility on physical OLED displays.
- **Alternative 2 (Rejected):** Converting the 3-column metric trio into a 2-column or 1-column layout. Rejected because the WHOOP-style 3-card trio (Readiness, Protein, Workouts) is canonical to Vaelor's dashboard and fits comfortably when copy respects column geometry.
- **Chosen Implementation:**
  1. Update line 1478 from `truncate` to `leading-tight line-clamp-2` (matching `FoodLoggerPage.tsx:393`) and add `title={readinessCardState.subtext}` for desktop hover tooltips:
     ```tsx
     <p className={`text-[11px] ${TEXT.tertiary} leading-tight line-clamp-2`} title={readinessCardState.subtext}>
       {readinessCardState.subtext}
     </p>
     ```
  2. Update `computeReadinessCardState` (`src/components/ResultsDashboard.tsx:89-128`) subtexts to preserve the full domain meaning while fitting <= 80px per line in 11px Inter:
     - **Unlocked (`:126`):** `"Recovery score"` (14 chars). Explains that the percentage is the user's recovery score without tautologically repeating `"Readiness"`. Line 1: `Recovery` (48px <= 80px), Line 2: `score` (30px <= 80px). Zero ellipsis truncation.
     - **Calibrating (`:116`):** `"Building baseline"` (17 chars). Preserved verbatim! Line 1: `Building` (48px <= 80px), Line 2: `baseline` (47px <= 80px). Zero ellipsis truncation.
     - **Stale (`:105`):** `"Paused (>14d)"` (13 chars). Preserves the 14-day inactivity reason. Line 1: `Paused` (38px <= 80px), Line 2: `(>14d)` (38px <= 80px). Zero ellipsis truncation.
     - **Missing (`:96`):** `"Log sleep & food"` (16 chars). Preserves the actionable directive telling the user what to log. Line 1: `Log sleep` (52px <= 80px), Line 2: `& food` (36px <= 80px). Zero ellipsis truncation.
  3. Update lockstep test assertions in `src/components/ResultsDashboard.test.ts:87, 109`.

### TRAPS

1. **Lockstep Test Assertions in `ResultsDashboard.test.ts`:**
   `src/components/ResultsDashboard.test.ts:87` asserts `subtext: "Log sleep & food to calibrate"`, and `:109` asserts `expect(state.subtext).toContain("14 days")`. When `computeReadinessCardState` subtexts are updated, the corresponding tests in `ResultsDashboard.test.ts` MUST be updated in lockstep to `subtext: "Log sleep & food"` and `expect(state.subtext).toContain("14d")`, otherwise `npm test` will fail.
2. **Double-word Redundancy:**
   The card header at line 1452 is `<span className={`${TYPE.label} truncate`}>Readiness</span>`. The subtext must not repeat the word "Readiness" (e.g. "Readiness score" was redundant and caused the bug).
3. **Card Alignment Parity:**
   Card 2 (Protein) contains a mini-bar + subtext. Card 1 (Readiness) has no mini-bar. Allowing Card 1's subtext to take 2 lines (`leading-tight line-clamp-2`) balances vertical card height across the trio without expanding card borders.

### TARGET SET

Measured via live Puppeteer DOM probe at 390×844 viewport in both dark and light modes:

| Recovery State | Source Line | Current Subtext (1-line) | Current scrollWidth / clientWidth | Current Status | Corrected Subtext | Line Breakdown (<= 80px / line) | Corrected Rendered Status |
|---|---|---|---|---|---|---|---|
| Unlocked | `ResultsDashboard.tsx:126` | `"Readiness score"` (15) | 86px / 80px | Truncated (`"Readiness Sc..."`) | `"Recovery score"` (14) | L1: "Recovery" (48px)<br>L2: "score" (30px) | Clean 2-line (no ellipsis) |
| Calibrating | `ResultsDashboard.tsx:116` | `"Building baseline"` (17) | 88px / 80px | Truncated (`"Building ba..."`) | `"Building baseline"` (17) | L1: "Building" (48px)<br>L2: "baseline" (47px) | Clean 2-line (no ellipsis) |
| Stale | `ResultsDashboard.tsx:105` | `"Logging paused > 14 days"` (24) | 137px / 80px | Truncated (`"Logging pau..."`) | `"Paused (>14d)"` (13) | L1: "Paused" (38px)<br>L2: "(>14d)" (38px) | Clean 2-line (no ellipsis) |
| Missing | `ResultsDashboard.tsx:96` | `"Log sleep & food to calibrate"` (29) | 149px / 80px | Truncated (`"Log sleep &..."`) | `"Log sleep & food"` (16) | L1: "Log sleep" (52px)<br>L2: "& food" (36px) | Clean 2-line (no ellipsis) |

### FINDINGS

1. `DASH-B2` is confirmed in source at `src/components/ResultsDashboard.tsx:89-128` and `1478-1480`. Usable text width in the 3-column mobile layout is strictly 80px; all 4 current subtexts exceed 80px when forced onto a single line by `truncate`.
2. Defect is caused strictly by CSS `white-space: nowrap` within `truncate` prohibiting natural wrapping in a container that has vertical space for 2 lines.

### DO NOT

- Do NOT alter any recovery score formulas or `computeRecoveryData` in `recoveryEngine.ts`.
- Do NOT alter `WeeklyReportScreen`, `NutritionScreen`, `TrainingScreen`, `ProgressScreen`, or `RecoveryScreen`.
- Do NOT change the 3-column grid structure of Zone 3 (`grid grid-cols-3 gap-3`).
- Do NOT reduce typography below 11px font size.
- Do NOT implement application changes during this specification turn.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```text
### npm test
<paste real output showing 40 test files passing>

### npm run lint
<paste real output showing tsc --noEmit clean with 0 errors>

### npm run build
<paste real output showing vite build success>

### Component & Contract Verification
<paste test run from src/components/ResultsDashboard.test.ts showing assertions passing for:
 1. Readiness Subtext Values: computeReadinessCardState returns "Recovery score" (unlocked), "Building baseline" (calibrating), "Paused (>14d)" (stale), and "Log sleep & food" (missing).
 2. Readiness Subtext Non-Redundancy: Unlocked subtext does not duplicate the card title "Readiness".
 3. Line-Clamp Layout: ResultsDashboard renders readiness subtext paragraph with "line-clamp-2" and without "truncate".
 4. Desktop Tooltip Support: Readiness subtext paragraph at line 1478 includes title attribute.>

### Rendered Layout & Visual Check
<execute headless Chrome probe on http://localhost:4173/preview-dashboard at 390x844 in dark and light modes:
 1. Readiness card subtext element clientWidth is 80px and scrollHeight is <= 36px (2 lines maximum).
 2. Zero ellipsis truncation across all 4 readiness states.
 3. Card geometry remains intact with p-3 padding and 104px card width.>

### Mutation Verification
Mutation 1: In src/components/ResultsDashboard.tsx:126, set subtext: "Readiness score" instead of "Recovery score".
Expected Behaviour: Fails test verifying readiness unlocked subtext is "Recovery score" and non-redundant.
Observed Behaviour: <paste failing test output>
Business Impact: Reintroduces tautological "Readiness Readiness score" copy on the recovery card.

Mutation 2: In src/components/ResultsDashboard.tsx:96, revert subtext: "Log sleep & food" back to "No data".
Expected Behaviour: Fails test asserting missing data subtext provides actionable "Log sleep & food" directive.
Observed Behaviour: <paste failing test output>
Business Impact: Strips actionable onboarding guidance for users who have not yet logged baseline data.

Mutation 3: In src/components/ResultsDashboard.tsx:1478, revert "line-clamp-2" back to "truncate".
Expected Behaviour: Fails test asserting subtext paragraph does not contain "truncate".
Observed Behaviour: <paste failing test output>
Business Impact: Reintroduces single-line white-space: nowrap and clips subtexts on mobile viewports.

### git status --short
<paste real output — only .agents/READY_TASKS.md, src/components/ResultsDashboard.tsx, and src/components/ResultsDashboard.test.ts are permitted>
```

---

### Task 48 — Mobile Trajectory Column Fit: Planned Pace Heading Overflow

**Status:** DONE — implemented 2026-10-24. Replaced "Planned Weekly Scale" with canonical "Planned Pace" matching `src/components/ProgressScreen.tsx:627` and removed `whitespace-nowrap`. Covered with 28 unit tests in `src/components/ResultsDashboard.test.ts` and verified via live Puppeteer DOM probe at 390×844 in dark/light themes and 1.2x/1.35x font zoom with zero column overflow.

### OBJECTIVE

Eliminate horizontal column overflow in Vaelor's dashboard Target Trajectory section (`src/components/ResultsDashboard.tsx:1667-1672`) by updating the weekly scale rate heading to canonical `"Planned Pace"` and removing single-line `whitespace-nowrap`, fitting within the 142px column width on 390px viewports while preserving the distinction between planned protocol pace and actual weigh-in progress.

### FILES IN SCOPE

```text
src/components/ResultsDashboard.tsx
src/components/ResultsDashboard.test.ts
.agents/READY_TASKS.md
```

Nothing else. If the change appears to require another file, stop and document it before editing. Do NOT modify styling tokens, calculation engines, or other tab components.

### WHY

A systematic source and live browser DOM audit (`DASH-C2`) on `/preview-dashboard` at 390×844 viewport identified that the Target Trajectory section renders a 2-column grid row where the right column heading overflows its container:

```tsx
// src/components/ResultsDashboard.tsx:1667-1672
<div className="min-w-0">
  <span className={`${TYPE.label} whitespace-nowrap block`}>Planned Weekly Scale</span>
  <span className={`text-sm sm:text-base font-semibold ${TEXT.primary} block mt-1 truncate`} title={weeklyScaleFullTitle}>
    {weeklyScaleDisplay}
  </span>
</div>
```

**Measured Container Geometry & DOM Computed CSS at 390×844:**
- Container: 2-column grid (`grid grid-cols-2 gap-4`) inside card padding (`LAYOUT.cardPadding` = `p-5` / 20px each side) and screen gutters (`LAYOUT.screenGutter` = `p-6` / 24px each side).
- Column Width: Available card width is 390 - 48 - 40 = 302px. Minus 16px gap (`gap-4`), each column has strictly `colClientWidth: 142px`.
- Computed Heading Styles: `fontSize: 12px`, `fontFamily: Inter, ui-sans-serif, system-ui, sans-serif`, `fontWeight: 500`, `letterSpacing: 0.96px` (0.08em), `textTransform: uppercase`, `whiteSpace: nowrap`, `color: rgb(161, 161, 170)` (dark) / `rgb(116, 116, 127)` (light).
- Browser Probe Measurements at 390×844:
  - Heading span (`"Planned Weekly Scale"`, 20 chars): `headingClientWidth: 142px`, `headingScrollWidth: 171px`.
  - Column container (`div.min-w-0`): `colClientWidth: 142px`, `colScrollWidth: 171px`.
  - Overflow: `overflowsColumn: true`, `overflowDelta: +29px`.
  - Sibling column (`"Target Timeline"`, 15 chars): `colClientWidth: 142px`, `headingScrollWidth: 142px`, `overflowsColumn: false`.
- Root Cause: `"PLANNED WEEKLY SCALE"` with uppercase 0.08em tracking requires 171px. Because `whitespace-nowrap` is applied, the heading cannot wrap, expanding `colScrollWidth` to 171px and overflowing the column container by 29px into card margins.

**Why Blindly Shortening to "Weekly Scale" is Rejected:**
Shortening the label to `"Weekly Scale"` strips the critical word `"Planned"`, obscuring whether the readout represents the protocol's planned pacing or the user's actual weigh-in change. In Vaelor, this exact metric is paired against actual weigh-ins in `src/components/ProgressScreen.tsx:627`, where the canonical term is **`Planned Pace`** (paired with `Actual Pace` at line 635).

### ENGINEERING DECISION

#### Decision Boundary — Canonical Terminology ("Planned Pace") & Natural Wrapping Safeguard
- **Alternative 1 (Rejected):** Forcing `truncate` with ellipsis on the heading. Rejected because `"PLANNED WEEKLY..."` clips the defining keyword, concealing metric meaning.
- **Alternative 2 (Rejected):** Stacking Target Timeline and Weekly Scale into a single vertical column on mobile. Rejected because trajectory metrics belong in a single paired overview row.
- **Chosen Implementation:** Two complementary safeguards at line 1668:
  1. Update the label from `"Planned Weekly Scale"` (20 characters, 171px) to canonical `"Planned Pace"` (12 characters, ~105px):
     - Explicitly preserves the word `"Planned"`, maintaining unambiguous distinction from actual weigh-in progress.
     - Matches `src/components/ProgressScreen.tsx:627` byte-for-byte.
     - In uppercase with 0.08em tracking, `"PLANNED PACE"` measures ~105px, fitting within the 142px column width on a single line with 37px of clearance.
  2. Remove `whitespace-nowrap` from line 1668, ensuring that if viewport constraints or user text-scaling settings require it, the text wraps to a second line rather than blowing out column `scrollWidth`.

### TRAPS

1. **`min-w-0` on Grid Children:**
   In Tailwind CSS, grid children default to `min-w-auto`. Both column wrappers at lines 1652 and 1667 have `min-w-0`. If `whitespace-nowrap` is retained, `min-w-0` causes child text to expand `scrollWidth`. Removing `whitespace-nowrap` ensures `min-w-0` correctly constrains column width.

### TARGET SET

Measured via live Puppeteer DOM probe at 390×844 viewport in both dark and light modes:

| Column Element | File & Line | Current Heading (Length) | Column Width / Heading scrollWidth (390px) | Current Overflow | Target Heading (Length) | Target Column Width / Heading scrollWidth (390px) | Target Overflow |
|---|---|---|---|---|---|---|---|
| Trajectory Right Column | `ResultsDashboard.tsx:1668` | `"Planned Weekly Scale"` (20) | 142px / 171px | +29px overflow (`overflowsColumn: true`) | `"Planned Pace"` (12) | 142px / 105px | 0px overflow (37px clearance) |
| Trajectory Left Column (Reference) | `ResultsDashboard.tsx:1653` | `"Target Timeline"` (15) | 142px / 142px | 0px overflow (`overflowsColumn: false`) | `"Target Timeline"` (15) | 142px / 142px | 0px overflow (`overflowsColumn: false`) |

### FINDINGS

1. `DASH-C2` is confirmed in source at `src/components/ResultsDashboard.tsx:1667-1672` and in rendered DOM. Column width at 390px is 142px; `"Planned Weekly Scale"` with 0.08em tracking is 171px wide and has `whitespace-nowrap`, overflowing the column container by 29px.
2. Defect is caused strictly by CSS `whitespace-nowrap` on a 20-character uppercase tracking string exceeding the 142px column, not by calculation bugs.

### DO NOT

- Do NOT alter `weeklyScaleDisplay` calculation or `protocolRiskEngine`.
- Do NOT alter Target Timeline button or `TimelineModal`.
- Do NOT convert the 2-column trajectory row into a vertical stack.
- Do NOT implement application changes during this specification turn.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```text
### npm test
<paste real output showing 40 test files passing>

### npm run lint
<paste real output showing tsc --noEmit clean with 0 errors>

### npm run build
<paste real output showing vite build success>

### Component & Contract Verification
<paste test run from src/components/ResultsDashboard.test.ts showing assertions passing for:
 1. Trajectory Heading Label: ResultsDashboard renders "Planned Pace" and does not render "Planned Weekly Scale".
 2. Whitespace Constraint: The trajectory weekly scale heading span does not contain "whitespace-nowrap".>

### Rendered Layout & Visual Check
<execute headless Chrome probe on http://localhost:4173/preview-dashboard at 390x844 in dark and light modes:
 1. Column clientWidth is 142px and colScrollWidth is <= 142px.
 2. Heading scrollWidth is <= 142px.
 3. Zero horizontal overflow beyond card padding.>

### Mutation Verification
Mutation 1: In src/components/ResultsDashboard.tsx:1668, revert "Planned Pace" back to "Planned Weekly Scale" with "whitespace-nowrap".
Expected Behaviour: Fails test verifying trajectory weekly rate heading does not contain "Planned Weekly Scale" and does not include "whitespace-nowrap".
Observed Behaviour: <paste failing test output>
Business Impact: Reintroduces 29px column overflow on mobile screens, pushing content past card borders.

### git status --short
<paste real output — only .agents/READY_TASKS.md, src/components/ResultsDashboard.tsx, and src/components/ResultsDashboard.test.ts are permitted>
```
