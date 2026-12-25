# Vaelor — Nutrition Data Sources & Licensing

**Last updated:** December 25, 2026

Vaelor restricts bundled nutrition reference data to sources whose commercial redistribution
and provenance terms are verified.

---

## 1. Active Reference Databases (Bundled Offline)

All bundled nutrition records (**`91,246` total** across Tier 1 core in-memory search and the
Tier 2 offline Android SQLite database) originate from the following verified sources:

| Dataset | Tier | Records | License / Terms |
| :--- | :--- | ---: | :--- |
| **USDA FoodData Central — Foundation Foods** | Tier 1 (Web & Android) | `331` | CC0 1.0 Universal (Public Domain) |
| **USDA FoodData Central — SR Legacy** | Tier 1 (Web & Android) | `5,146` | CC0 1.0 Universal (Public Domain) |
| **USDA FoodData Central — FNDDS (2024-10-31 Survey Foods)** | Tier 1 (Web & Android) | `4,582` | CC0 1.0 Universal (Public Domain) |
| **USDA FoodData Central — Branded Foods (Oct 2026)** | Tier 2 (Android SQLite) | `75,000` | CC0 1.0 Universal (Public Domain) |
| **Health Canada — Canadian Nutrient File (CNF) 2026** | Tier 2 (Android SQLite) | `5,412` | Open Government Licence – Canada |
| **Anuvaad Indian Nutrient Databank (INDB) 2024 (cooked recipes only)** | Tier 2 (Android SQLite) | `775` | CC BY 4.0 |
| **Total Bundled Offline** | Tier 1 (`10,059`) + Tier 2 (`81,187`) | **`91,246`** | |

### Source Attribution Notices

- **USDA FoodData Central — U.S. Department of Agriculture, Agricultural Research Service**
  - Covers **Foundation Foods** (`331`), **SR Legacy** (`5,146`), **FNDDS 2024-10-31 Survey Foods** (`4,582`), and **Branded Foods 2026-10-29** (`75,000` active barcoded items; `75,000` total barcodes).
  - **License:** Dedicated to the Public Domain under **Creative Commons CC0 1.0 Universal**
    ([creativecommons.org/publicdomain/zero/1.0/](https://creativecommons.org/publicdomain/zero/1.0/)).
  - **Official Source:** [fdc.nal.usda.gov](https://fdc.nal.usda.gov/)
  - **USDA Suggested Citation:** *U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2024–2026. fdc.nal.usda.gov.*

- **Health Canada — Canadian Nutrient File (CNF) 2026**
  - `5,412` deduplicated records bundled offline in Tier 2 Android SQLite (`canada_cnf_2026`).
  - Contains information licensed under the Open Government Licence – Canada.
  - **License:** Open Government Licence – Canada (`ca-ogl-lgo`, [open.canada.ca/en/open-government-licence-canada](https://open.canada.ca/en/open-government-licence-canada)).
  - **Official Source:** [open.canada.ca](https://open.canada.ca/data/en/dataset/1b6139bd-ed7e-4043-bc28-ff00e10f3109)

- **Anuvaad Indian Nutrient Databank (INDB) 2024 — Cooked Indian Recipes Only**
  - `775` plausibility-filtered cooked Indian recipes (`anuvaad_indb_2024`) drawn strictly from `asc_manual`, `bfp_manual`, and `open_source_recipes` entries (excluding all `ifct2017`, `ifct2004`, `ukfct`, and `usda` raw rows, as well as outlier recipes failing macro/calorie plausibility bounds).
  - **License:** Creative Commons Attribution 4.0 International (**CC BY 4.0**, [creativecommons.org/licenses/by/4.0/](https://creativecommons.org/licenses/by/4.0/)).
  - **Citation:** *Vijayakumar A. et al., Current Developments in Nutrition, 2024, DOI:10.1016/j.cdnut.2024.103790.*

Foods that fail physical plausibility checks (macro mass conservation, caloric density ceilings,
Atwater checks, alcohol checks, or recipe-consistency filters) are excluded before release.

---

## 2. Temporarily Paused / Held Data Sources

To maintain clear licensing compliance and data reliability, the following sources are
**excluded from active search and barcode lookups** in this build:

- **Open Food Facts (`world.openfoodfacts.org`) & Live Barcode API:** Live API barcode lookups,
  crowdsourced packaged-food entries (`ODbL 1.0` / `DbCL 1.0`), and shared `barcodeCache`
  reads/writes remain disabled in the app pending licensing, attribution, and quality review.
  (Offline barcode scanning on Android uses only verified **USDA Branded Foods Oct 2026** CC0 records.)
- **ICMR-NIN IFCT 2017 & NVIF:** Held pending prior written commercial permission from the
  ICMR-National Institute of Nutrition, Hyderabad.
- **Anuvaad INDB 2024 raw composition rows (`ifct2017`, `ifct2004`, `ukfct`, `usda`) and legacy held Tier 1 INDB entries (`31` records):** Excluded pending upstream composition review; only the `775` standalone cooked Indian recipes listed in Section 1 are included in Tier 2.
- **UK Composition of Foods Integrated Dataset (CoFID 2021):** Evaluated under the UK Open
  Government Licence v3.0 (`OGL v3.0`), and excluded from production at this stage because
  CoFID mixes Crown analytical surveys with third-party literature sources in prose
  references without per-row copyright flags.

---

## 3. Personal Logs, Recent Foods & Meal Templates

Food logs, recently used quick-add entries (`vaelor_recent_foods`), and custom Meal
Templates you save or enter manually store personal nutritional snapshots inside your own
device storage and account. They remain preserved for your history and are never published
to other users.

---

## 4. Verification & Limitations

Public reference tables reflect analytical or survey averages (usually per `100g` before
portion scaling) and may differ from specific restaurants, packaged brands, or home recipes.
When a dish or packaged item is missing, use **Manual Nutritional Entry** inside the Food
Logger to enter exact label or custom values.
