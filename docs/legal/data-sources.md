# Vaelor — Nutrition Data Sources & Licensing

**Last updated:** November 27, 2026

Vaelor restricts bundled nutrition reference data to sources whose commercial redistribution
and provenance terms are verified.

---

## 1. Active Reference Databases (Bundled Offline)

All bundled nutrition search items (`10,059` verified records) currently originate from:

- **USDA FoodData Central — U.S. Department of Agriculture, Agricultural Research Service**
  - **Foundation Foods** (`331` records)
  - **Standard Reference (SR) Legacy** (`5,146` active records)
  - **Food and Nutrient Database for Dietary Studies (FNDDS 2024-10-31 Survey Foods)** (`4,582` records)
  - **License:** Dedicated to the Public Domain under **Creative Commons CC0 1.0 Universal**
    ([creativecommons.org/publicdomain/zero/1.0/](https://creativecommons.org/publicdomain/zero/1.0/)).
  - **Official Source:** [fdc.nal.usda.gov](https://fdc.nal.usda.gov/)
  - **USDA Suggested Citation:** *U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, 2024. fdc.nal.usda.gov.*

Foods that fail physical plausibility checks (macro mass conservation, caloric density ceilings,
alcohol Atwater checks, or recipe-consistency filters) are excluded before release.

---

## 2. Temporarily Paused / Held Data Sources

To maintain clear licensing compliance and data reliability, the following sources are
**excluded from active search and barcode lookups** in this build:

- **Open Food Facts (`world.openfoodfacts.org`) & Barcode Lookup:** Live API barcode lookups,
  crowdsourced packaged-food entries (`ODbL 1.0` / `DbCL 1.0`), and shared `barcodeCache`
  reads/writes are disabled in the app pending licensing, attribution, and quality review.
- **ICMR-NIN IFCT 2017 & NVIF:** Held pending prior written commercial permission from the
  ICMR-National Institute of Nutrition, Hyderabad.
- **Indian Nutrient Databank (INDB 2024):** Held pending legal review of upstream IFCT/NVIF
  composition dependencies.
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
