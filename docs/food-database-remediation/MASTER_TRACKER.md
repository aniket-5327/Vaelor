# Vaelor Food Database Remediation & Indian Expansion — Master Tracker

> Canonical tracking record for nutrition database quality remediation (`P0`) and the Indian coverage expansion roadmap (`P1–P5`).
> Keep entries strictly aligned with verified repository measurements.

---

## Baseline & Prior Completed Remediation

- **Database Baseline (verified `validate_food_database.py`):**
  - Canonical dataset ([`docs/data/canonical_food_database_v4.jsonl.gz`](file:///c:/Dev/Vaelor/docs/data/canonical_food_database_v4.jsonl.gz)): `500,032` records (`11,665` quarantined, `488,367` production eligible).
  - Runtime Tiers: `15,000` Tier 1 Core (`src/utils/niCoreDatabase.generated.ts`, `1.07 MB`) + `473,367` Tier 2 Extended (`src/utils/tier2/shard_*.ts`, `927` shards, `33.21 MB`).
- **Completed Pre-P0 Quality & Search Remediation:**
  - Remediated `694` verified category defects (`295` solid Basmati Rice records `Beverages -> Carbs`, `59` fast-food pizzas/cheeseburgers `Dairy -> Fast Food / Rest.`, `276` solid USDA fruits `Beverages -> Fruits`, `18` Dutch `gepaneerd` items, `9` Swiss Miss cocoa mixes, etc.) and `7` confirmed naming typos.
  - Added `33` barcode-verified `off_890...` Indian brand SKUs (`Pintola`, `Mother Dairy`, `Nandini`, `Tata Sampann`, `Yoga Bar`, `The Whole Truth`, `Bikaji`, `iD Fresh`).
  - Hardened [`src/utils/foodSearch.ts`](file:///c:/Dev/Vaelor/src/utils/foodSearch.ts) against short-token substring leaks (`matchesShortOrSubstringTerm`) and multi-token/initial-letter fuzzy contamination while preserving Tier 1 priority and fast paths (`<50ms`).

---

## P0 — India Region-Tagging Defect Remediation

### P0 Audit Findings (Verified)
- **Root Cause:** Three ingestion scripts ([`scripts/ingest_phase1_expansion.py`](file:///c:/Dev/Vaelor/scripts/ingest_phase1_expansion.py), [`scripts/ingest_phase1_full_off.py`](file:///c:/Dev/Vaelor/scripts/ingest_phase1_full_off.py), [`scripts/ingest_phase2_expansion.py`](file:///c:/Dev/Vaelor/scripts/ingest_phase2_expansion.py)) defined `"India": ["en:india", "india", "in"]` first in `REGIONS` and ran unanchored substring checks (`t in c_low`) in `map_region()`.
- **Measured Canonical Impact (`v3` & `v4`):**
  - `54,578` canonical `v4` records (`52,632` production, `1,946` quarantined) were tagged `"India"`, of which `52,668` are Open Food Facts records (`51,683` `Open Food Facts Bulk Stream` = `10,605` from `v3` + `41,078` from Phase 2; `985` `Open Food Facts` = `952` from `v3` + `33` `off_890...`).
  - Only `33` of those `52,668` OFF records carry Indian GS1 `890...` barcodes (`0` in Bulk Stream); `11,841` contain UK cues, `6,494` Spanish cues, `1,001` French cues, and `0` records in `v3`/`v4` have `country_region == "United Kingdom"` because `"in"` matched `"en:united-kingdom"`.
  - Live OFF API v2 verification confirmed `"in"` substring false matches on `en:united-kingdom`, `en:spain`, `en:philippines`, and `en:dominican-republic`.
- **Downstream Impact:** Tier 1 selection (`generate_tiered_databases.py`), `map_category()`, runtime TypeScript generation (`RawTuple`), `NIFood`, `foodSearch.ts`, and `NISearchBox.tsx` do not consume `country_region` and are unaffected.

### P0-A — Classifier & Regression Fix (**DONE**)
- **Scope:** Replace substring matching in `REGIONS` and `map_region()` across all three ingestion scripts (`ingest_phase2_expansion.py`, `ingest_phase1_expansion.py`, `ingest_phase1_full_off.py`) with discrete delimiter-split exact token matching and deterministic `REGIONS` precedence.
- **Verification:** Regression tests added in [`scripts/test_region_mapping.py`](file:///c:/Dev/Vaelor/scripts/test_region_mapping.py) covering `en:india`, `India`, exact `IN`, `United Kingdom`, `Spain`, `Philippines`, `Dominican Republic`, `China`, `Argentina`, `Singapore`, `Indonesia`, ambiguous substrings (`Indiana`, `Austria`, `Cameroon`, `Ukraine`, `in-house`), and multi-country inputs. No canonical data or generated runtime DB files modified in `P0-A`.

### P0-B — Historical Canonical Dataset Re-Tagging (**DONE**)
- **Scope Executed:** Streamed `en.openfoodfacts.org.products.csv.gz` (`4,929,745` rows) and evaluated all `50,695` production-eligible non-`890` OFF `India`-tagged canonical records in [`docs/data/canonical_food_database_v4.jsonl.gz`](file:///c:/Dev/Vaelor/docs/data/canonical_food_database_v4.jsonl.gz) using P0-A `map_region()`, while leaving all `1,940` quarantined target rows, all `1,943` genuine India rows (`1,417` Native, `490` IFCT, `3` NVIF, `33` `off_890`), macros, IDs, Tier 1, and Tier 2 untouched.
- **Measured Outcome ([`P0B_REGION_REMEDIATION_REPORT.md`](file:///c:/Dev/Vaelor/docs/food-database-remediation/P0B_REGION_REMEDIATION_REPORT.md)):**
  - `50,673` matched with usable OFF country tags: **`50,583` updated** (`Europe`: `26,451`, `United Kingdom`: `22,684`, `United States`: `743`, `Global`: `493`, `Southeast Asia`: `98`, `Latin America`: `64`, `Canada`: `47`, `East Asia`: `3`) and **`90` unchanged** (explicitly confirmed `en:india` by OFF tags).
  - **`22` unresolved** (`20` absent from OFF bulk CSV + `2` empty OFF tags) preserved at `"India"`.
  - Production-eligible `"India"` total refined from `52,632` -> `2,049`; `"United Kingdom"` canonical total rose from `0` -> `22,684`.

---

## P1–P3 — Completed Post-P0 Data Integrity, IFCT & Indian Cooked-Meal Remediation (**DONE**)

> **Evidence Note:** No separate standalone `P1–P3` Markdown report file exists under `docs/`; completion counts below reflect prior P1–P3 verification checks (`16/16` Python unit tests, `1,286/1,286` Vitest tests, `npm run lint`, `npm run build` — not re-executed in this read-only `P4–P5` audit), with post-`P1–P3` canonical `v4`, Tier 1 (`15,000`), and Tier 2 (`474,329` / `927` shards) census directly re-verified on disk during `P4–P5`.

- **Reconciled Post-P1–P3 Database Census:**
  - Canonical dataset ([`docs/data/canonical_food_database_v4.jsonl.gz`](file:///c:/Dev/Vaelor/docs/data/canonical_food_database_v4.jsonl.gz)): `500,108` records (`10,779` quarantined, `489,329` production eligible).
  - Runtime Tiers: `15,000` Tier 1 Core (`src/utils/niCoreDatabase.generated.ts`, `1.07 MB`) + `474,329` Tier 2 Extended (`src/utils/tier2/shard_*.ts`, `927` shards).
- **Completed Scope:**
  - **Shared Pipeline Hardening:** Replaced substring preparation/oil checks in [`scripts/food_db_checks.py`](file:///c:/Dev/Vaelor/scripts/food_db_checks.py), [`scripts/remediate_phase2_candidates.py`](file:///c:/Dev/Vaelor/scripts/remediate_phase2_candidates.py), and [`scripts/validate_food_database.py`](file:///c:/Dev/Vaelor/scripts/validate_food_database.py); enforced sodium ceiling (`<= 39,500 mg` non-salt / `<= 40,000 mg` pure salt) and `gramsPerPiece` 8th-tuple projection in [`scripts/generate_tiered_databases.py`](file:///c:/Dev/Vaelor/scripts/generate_tiered_databases.py).
  - **P1 (Sodium, Prep State, Piece Weights & False Quarantines):** Fixed `15` wrong `"raw"` and `218` wrong `"cooked"` `Vaelor Native` prep states; split `147` piece-vs-serving mismatches and projected `piece_weight_g`; released `992` non-IFCT `UNIT_SCALE_ERROR_FAT`-only false quarantines (retaining `411` true oils/fats); quarantined `104` impossible high-sodium OFF records + `3` feed/dummy records; recategorized `20` solid OFF India items out of `Beverages`.
  - **P2 (Indian Cooked Meals & Search Aliases):** Added vernacular search synonyms in [`src/utils/foodSearch.ts`](file:///c:/Dev/Vaelor/src/utils/foodSearch.ts) and `31` plausibility-filtered cooked recipes from `ANUVAAD_INDB_2024.xlsx` (`5` missing dishes and `2` oil-artifact dishes left unresolved).
  - **P3 (IFCT 2017 Completion):** Restored true `mg/100g` sodium (`484` updated), stripped `]` bracket aliases (`389` cleaned), fixed `R001–R007` taxonomy (`6` fixed + `R003` added), un-quarantined `C014`, restored `T010` (`Safflower oil (blended)` — note `country_region` remained `"IN"`), and added `44` missing non-oil IFCT foods (`7` zero-kcal `T*` oils and `N001` energy left unresolved).

---

## P4–P5 — Indian Packaged Foods & QSR/Café Coverage (**CURRENT AUDIT SCOPE**)

| Track | Scope & Target Segment | Current Verified Coverage | Status |
|---|---|---|---|
| **P4** | Indian packaged foods, FMCG staples, dairy, biscuits, snacks, noodles, condiments, supplements & `890...` barcode / scanner pipeline | Only `33` `off_890*` SKUs (`0` in Tier 1, `33` in Tier 2) + `86` branded `Vaelor Native` items (`0` linked barcodes; all `Na=0`, `source_citation` mis-attributed to IFCT) + `155` non-`890` `India`-tagged OFF prod items (with `43` UK/EU retailer/product leaks & `226` `off_0890*` 13-digit zero-padded UPC-A records distinct from `890*` Indian EAN-13); scanner lacks offline DB fallback & mismatches `900` vs `950 kcal` cache cap | **AUDITED (Ready for Implementation Spec)** |
| **P5** | Indian & India-localized QSR, café, mithai & cloud-kitchen menus (`McDonald's`, `Domino's`, `Pizza Hut`, `KFC`, `Subway`, `Burger King`, `Starbucks`, `CCD`, `Chaayos`, `Chai Point`, `Haldiram's`, `Bikanervala`, `Barbeque Nation`, `Rebel Foods`, `Wow! Momo`, etc.) | Only `48` `India`-tagged production items in `Fast Food / Rest.`; all `Vaelor Native` QSR/branded entries mis-cite `"ICMR-NIN IFCT 2017 & Vaelor Curated Database"` with `Na = 0`; contains `McDonald's Big Mac India` inaccuracy, `McAloo Tikki` duplicate (`0228`/`1433`), whole-pizza serving weights (`913g–1003g`), `0` Indian café/chai/cloud-kitchen chains, and Tier-1 `>= 15` search gate shadowing US vs India QSRs | **AUDITED (Ready for Implementation Spec)** |
| **Post-P4/P5** | Long-tail `890...` barcode crowdsourcing & APK bundle size hygiene | On-demand runtime [`src/utils/offParser.ts`](file:///c:/Dev/Vaelor/src/utils/offParser.ts) + Firestore `barcodeCache` | **DEFERRED / ONGOING** |
