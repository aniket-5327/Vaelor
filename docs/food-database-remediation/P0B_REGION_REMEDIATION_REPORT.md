# P0-B Historical Region-Tag Remediation Report

> **Source Dataset:** `https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz` (`4,929,745` rows streamed in `510.8s`)
> **Target Canonical Store:** [`docs/data/canonical_food_database_v4.jsonl.gz`](file:///c:/Dev/Vaelor/docs/data/canonical_food_database_v4.jsonl.gz)
> **Classifier Used:** [`map_region()`](file:///c:/Dev/Vaelor/scripts/ingest_phase2_expansion.py#L145-L151) (P0-A exact discrete token matching)

---

## 1. Pre-Modification Count Reconciliation

Reconciliation across prior snapshots and reports prior to P0-B execution:

| Slice | Count | Breakdown / Provenance |
|---|---:|---|
| Canonical `v4` records tagged `India` (before P0-B) | `54,578` | `52,632` production-eligible + `1,946` quarantined |
| Genuine non-target `India` records (preserved untouched) | `1,943` | `1,417` `Vaelor Native` (`4` quar) + `490` `ICMR-NIN IFCT 2017` (`2` quar) + `3` `ICMR-NIN NVIF` + `33` `off_890...` |
| Non-`890` OFF `India`-tagged canonical pool | `52,635` | `41,078` from `phase2_candidates.jsonl.gz` + `11,557` from `canonical_food_database_v3.jsonl` (`51,683` `Open Food Facts Bulk Stream` + `952` `Open Food Facts`) |
| Quarantined records inside `52,635` pool (preserved unmodified) | `1,940` | `1,911` `Open Food Facts Bulk Stream` + `29` `Open Food Facts` |
| **Eligible target records (`not in quarantine_ids`)** | **`50,695`** | Active production-eligible non-`890` OFF records carrying `country_region == "India"` |

---

## 2. Execution Summary (`50,695` Eligible Target Records)

| Category | Count | Disposition |
|---|---:|---|
| **Matched with usable country data** | **`50,673`** | Evaluated via P0-A `map_region(countries_tags \|\| countries)` (`99.96%` of eligible targets) |
| — **Updated `country_region`** | **`50,583`** | Re-assigned cleanly from recovered upstream OFF country tags |
| — **Unchanged (`India` confirmed)** | **`90`** | Upstream OFF tags explicitly include `en:india` |
| **Unresolved (preserved at `India`)** | **`22`** | Never guessed or assigned `Global`; preserved verbatim (`20` unmatched + `2` empty tags) |
| **Quarantined targets (preserved unmodified)** | **`1,940`** | Left completely unmodified per scope (`1,939` matched in stream + `1` unmatched) |

### Breakdown of `50,583` Updated `country_region` Values

| New `country_region` | Records Updated |
|---|---:|
| `Europe` | `26,451` |
| `United Kingdom` | `22,684` |
| `United States` | `743` |
| `Global` *(valid OFF countries outside `REGIONS`, e.g. `en:finland`, `en:philippines`, `en:ukraine`, `en:dominican-republic`)* | `493` |
| `Southeast Asia` | `98` |
| `Latin America` | `64` |
| `Canada` | `47` |
| `East Asia` | `3` |
| **Total Updated** | **`50,583`** |

---

## 3. Global Canonical Region Distribution (Before vs. After)

| `country_region` | Before P0-B | After P0-B | Delta |
|---|---:|---:|---:|
| `Europe` | `245,659` | `272,110` | `+26,451` |
| `United States` | `81,397` | `82,140` | `+743` |
| `Canada` | `79,719` | `79,766` | `+47` |
| `Global` | `33,368` | `33,861` | `+493` |
| `United Kingdom` | `0` | `22,684` | `+22,684` |
| `Latin America` | `4,050` | `4,114` | `+64` |
| `India` *(incl. `1,940` untouched quar + `1,943` genuine + `90` OFF + `22` unresolved)* | `54,578` | `3,995` | `-50,583` |
| `East Asia` | `583` | `586` | `+3` |
| `Middle East` | `420` | `420` | `0` |
| `Oceania` | `153` | `153` | `0` |
| `Southeast Asia` | `41` | `139` | `+98` |
| `Africa` | `64` | `64` | `0` |
| **Total Canonical** | **`500,032`** | **`500,032`** | **`0`** |

*(Production-eligible `India` records dropped from `52,632` to `2,049`: `1,413` `Vaelor Native` + `488` `IFCT 2017` + `3` `NVIF` + `33` `off_890` + `90` OFF `en:india` + `22` unresolved.)*

---

## 4. Complete List of `22` Unresolved Eligible Target Records (Preserved at `"India"`)

| Record ID | Source | Reason | Product Name |
|---|---|---|---|
| `off_0001459700701` | `Open Food Facts` | `UNMATCHED_IN_OFF_BULK_CSV` | Bramwells - Lighter Than Light Mayonnaise |
| `off_00020029` | `Open Food Facts` | `UNMATCHED_IN_OFF_BULK_CSV` | Kefir natural |
| `off_00805308` | `Open Food Facts Bulk Stream` | `EMPTY_OFF_COUNTRY_TAGS` | Trader Joe's - Margherita Pizza |
| `off_01011968` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Hacendado - Cereales |
| `off_0080687500949` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | The Beauty Chef - Cleanse |
| `off_14248938` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Reina - Yogur de proteínas 0% |
| `off_14250118` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Sándwich envasado |
| `off_14365768` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Peanut dark chocolate |
| `off_14370168` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Sarita - Caprichos Santiago |
| `off_16811207` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | TOBLERONE - petit déjeuner miel et pépites de chocolat |
| `off_17001233` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Nestlé - Eau pure life |
| `off_2000000157839` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Anand - Jolliz Namkeen Masala Chips |
| `off_2963469003990` | `Open Food Facts Bulk Stream` | `EMPTY_OFF_COUNTRY_TAGS` | Embutidos la Encina - Chorizo Ex. Picante |
| `off_30002432` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Elle & Vire - Млечна сметана за готварски цели 35% масленост |
| `off_30028777` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Elle & Vire,Savencia, Elle&Vire International - La Crème Entière 35% MG |
| `off_3017800046067` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | D'Aucy - Guisantes muy finos |
| `off_3083680001663` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Bonduelle - Weiße Bohnen |
| `off_3083680001793` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Bonduelle - Haricots Blancs a La Tomate |
| `off_3083680674652` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | bonduelle, Bonduelle restauration - Mélange Préfrit Mediterranea |
| `off_3083681080971` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Bonduelle - Légumiô - Pâtes de Lentilles Corail et Carottes |
| `off_3161911393210` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Elle&Vire International, elle et vire - Le Beurre Demi-Sel Sel |
| `off_3250390335962` | `Open Food Facts Bulk Stream` | `UNMATCHED_IN_OFF_BULK_CSV` | Chabrior, Intermarché - Tartines craquantes blé complet |

---

## 5. Invariants Verified

- Zero fields other than `country_region` changed on the `50,583` updated records.
- Zero changes to any of the other `449,449` canonical lines (`1,940` quarantined target records + `1,943` genuine India records + `445,566` other canonical rows).
- Zero changes to `src/utils/niCoreDatabase.generated.ts`, `src/utils/tier2/shard_*.ts`, or `docs/data/nutrition_quarantine_candidates.jsonl`.
