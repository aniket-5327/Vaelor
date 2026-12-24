# Vaelor Food Database — Phase A Dry-Run Pruning Report

> **Generated**: 2026-11-26 16:15:53  
> **Mode**: DRY-RUN ONLY (Zero mutations to canonical DB, quarantine, runtime shards, barcodes, or search)  
> **Rule Version**: `1.0.0`  
> **Reversible Exclusion Manifest**: `docs/data/food_prune_exclusions_manifest.jsonl`  
> **Execution Time**: 32.36s

---

## 1. Current Verified Baseline Census (Measured Live)

| Surface | Measured Count | Notes |
| :--- | ---: | :--- |
| **Canonical Master (`canonical_food_database_v4.jsonl.gz`)** | **500,108** | 100% unique IDs verified |
| **Existing Quarantine (`nutrition_quarantine_candidates.jsonl`)** | **10,779** | 100% unique IDs, 0 orphans |
| **Current Production-Eligible Set** | **489,329** | `canonical - quarantine` |
| **Active Tier 1 Core (`niCoreDatabase.generated.ts`)** | **15,000** | 1.07 MB |
| **Active Tier 2 Shards (`src/utils/tier2/`)** | **474,329** | 927 shards, 33.44 MB |
| **Active Total Runtime Records** | **489,329** | Matches eligible set (`489,329`) |
| **Offline Indian Barcode Index (`niBarcodeLookup.generated.ts`)** | **33** | Verified `890*` EAN-13 entries |

---

## 2. Dry-Run Pruning & Protection Summary

| Disposition | Record Count | % of Eligible | Runtime Effect (When Applied in Phase B) |
| :--- | ---: | ---: | :--- |
| **PROTECTED (Hard Safeguards)** | **85,900** | 17.55% | Guaranteed retained |
| **RETAINED (Standard Valid)** | **134,669** | 27.52% | Retained |
| **UNCERTAIN (Review Queue)** | **63,597** | 13.00% | Retained conservatively, flagged for review |
| **EXCLUDED (Eligible Pruning Candidates)** | **205,163** | 41.93% | Written to reversible manifest only |
| **TOTAL ACCOUNTED** | **489,329** | **100.00%** | `Discrepancy = 0` |

- **Protected Indian Records**: **7,090** (100% preserved across all sources)
- **Protected Authoritative Records (excl. curated OFF)**: **7,581** (100% preserved)
- **Projected Post-Prune Production Eligible Size**: **284,166** records (`58.1%` of current eligible; `- 205,163` records)
- **Projected Tier 2 Size Estimate**: **~269,166** records (**~18.97 MB** TS shards vs `33.44 MB` current; total core+shards **~20.04 MB**)

---

## 3. Protected Records Breakdown

| Protection Rule | Protected Count |
| :--- | ---: |
| `PROT_FREQUENT_INTERNATIONAL_BRAND` | 35,443 |
| `PROT_VALID_REGIONAL_SPECIALTY` | 32,262 |
| `PROT_AUTHORITATIVE_OR_CURATED_SOURCE` | 13,210 |
| `PROT_INDIAN_RECORD` | 4,982 |
| `PROT_TEST_USAGE_EVIDENCE` | 3 |

---

## 4. Exclusion Candidates Breakdown (By Reason & Source)

All exclusion candidates originate strictly from `Open Food Facts Bulk Stream` and require multiple converging signals.

| Exclusion Reason | Candidate Count | % of Exclusions | Sample Records |
| :--- | ---: | ---: | :--- |
| `EXCL_FOREIGN_LANGUAGE_LOW_UTILITY` | 109,973 | 53.60% | `Jardi - Arachides - Chocolat au lait` (Canada); `Curry de boeuf riz` (Global); `Ananas Frais` (Europe) |
| `EXCL_FOREIGN_HYPERLOCAL_PRIVATE_LABEL` | 45,924 | 22.38% | `Boni - Bouger de potiron au curry veggie` (Europe); `Hacendado - sacarina` (Europe); `Belle France - Pâte feuilletée` (Europe) |
| `EXCL_OBSCURE_FOREIGN_UNINFORMATIVE_SKU` | 42,859 | 20.89% | `Cantata` (Europe); `Le bruxellois` (Europe); `MINI MERINGUES GOURMANDES` (Europe) |
| `EXCL_REDUNDANT_STREAM_DUPLICATE` | 3,160 | 1.54% | `Marque Repère - Mais tendre` (Europe); `Sting red` (Middle East); `J.Favrichon - Muesli croustillant nature avoine et riz` (Europe) |
| `EXCL_EMPTY_ZERO_MACRO_FOOD` | 2,749 | 1.34% | `Mercadona - Biscocho` (Europe); `Teeny Tys - Le Tigre Zack` (Europe); `La diablesse` (Canada) |
| `EXCL_ATWATER_CORRUPT_BULK` | 378 | 0.18% | `M&S - Traditional Coleslaw` (United Kingdom); `simple truth organic - MANGO CHUNKS FRESHLY FROZEN MANGO` (United States); `Kroger - Traditional Alfredo Sauce` (United States) |
| `EXCL_DUPLICATE_OF_AUTHORITATIVE` | 120 | 0.06% | `Pate à Tartiner` (Europe); `M&Ms` (United Kingdom); `Mangue sechee` (Europe) |

---

## 5. Uncertain Candidates Breakdown (Kept Conservatively)

| Uncertain Category | Count | Sample Records |
| :--- | ---: | :--- |
| `UNCERTAIN_FOREIGN_ASCII_LOW_METADATA` | 62,167 | `Ben's Sugar Shack, Jeff de Bruges - Ben's Pure Maple Cream` (Europe); `kazidomi - Organic walnut cream` (Europe); `Nocciolife Cream` (Europe) |
| `UNCERTAIN_MODERATE_ATWATER_VARIANCE` | 967 | `Tuna with Mayonnaise` (United States); `The Kroger Co., Kroger - Carbmaster Wheat Bread` (United States); `Kroger - White Enriched Bread` (United States) |
| `UNCERTAIN_LOW_INFO_SINGLE_SKU` | 391 | `LFE Water,Hydration LLC - Life Wtr pH balanced` (United States); `1-2-3 100% canola oil` (United States); `bongurt bonlac` (United States) |
| `UNCERTAIN_TIER1_FOREIGN_TEXT` | 72 | `True Source - True Whey chocolate com avelã` (Global); `Jafaden - Jus d'orange sans pulpe pur jus` (Europe); `Proteina whey sabor chocolate blanco` (Europe) |

---

## 6. Projected Database Distribution (Before vs After Pruning)

### By Source

| Source Name | Before (Eligible) | Projected After | Excluded |
| :--- | ---: | ---: | ---: |
| **Open Food Facts Bulk Stream** | 476,119 | 270,956 | 205,163 |
| **Open Food Facts** | 5,629 | 5,629 | 0 |
| **USDA SR Legacy** | 5,146 | 5,146 | 0 |
| **Vaelor Native** | 1,536 | 1,536 | 0 |
| **ICMR-NIN IFCT 2017** | 534 | 534 | 0 |
| **USDA Foundation** | 331 | 331 | 0 |
| **INDB 2024 (Anuvaad / NIN)** | 31 | 31 | 0 |
| **ICMR-NIN NVIF** | 3 | 3 | 0 |

### By Country / Region

| Region | Before (Eligible) | Projected After | Excluded | Retention % |
| :--- | ---: | ---: | ---: | ---: |
| **Europe** | 266,435 | 93,284 | 173,151 | 35.0% |
| **United States** | 80,571 | 79,995 | 576 | 99.3% |
| **Canada** | 78,574 | 57,877 | 20,697 | 73.7% |
| **Global** | 33,510 | 24,302 | 9,208 | 72.5% |
| **United Kingdom** | 22,675 | 22,584 | 91 | 99.6% |
| **Latin America** | 4,047 | 2,628 | 1,419 | 64.9% |
| **India** | 2,172 | 2,172 | 0 | 100.0% |
| **East Asia** | 584 | 577 | 7 | 98.8% |
| **Middle East** | 414 | 409 | 5 | 98.8% |
| **Oceania** | 147 | 143 | 4 | 97.3% |
| **Southeast Asia** | 138 | 135 | 3 | 97.8% |
| **Africa** | 61 | 59 | 2 | 96.7% |
| **IN** | 1 | 1 | 0 | 100.0% |

---

## 7. Production Safety Confirmation

- `docs/data/canonical_food_database_v4.jsonl.gz`: **UNCHANGED**
- `docs/data/nutrition_quarantine_candidates.jsonl`: **UNCHANGED**
- `src/utils/niCoreDatabase.generated.ts`: **UNCHANGED**
- `src/utils/tier2/*`: **UNCHANGED**
- `src/utils/niBarcodeLookup.generated.ts`: **UNCHANGED**
- `src/utils/foodSearch.ts`: **UNCHANGED**
