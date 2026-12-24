# Vaelor Food Database — Phase A Completion Report

> **Generated**: 2026-11-26 16:48:16  
> **Scope**: Reversible Pruning Application (205,163 exclusions) + Full OFF EOF Indian Harvest  
> **Elapsed**: 63.37s

---

## 1. Exact Record Reconciliation

| Stage / Accounting Term | Record Count | Equation / Verification |
| :--- | ---: | :--- |
| **Baseline Canonical Master (Before Phase A)** | **500,108** | Verified unique IDs (`v4` prior state) |
| **Existing Quality Quarantine (Preserved)** | **-10,779** | `nutrition_quarantine_candidates.jsonl` |
| **Baseline Pre-Phase-A Production Eligible** | **489,329** | `500,108 - 10,779` |
| **Validated Pruning Manifest Applied (Reversible)** | **-205,163** | `food_prune_exclusions_manifest.jsonl` (`0` overlap with quarantine) |
| **Post-Prune / Pre-Harvest Eligible** | **284,166** | `489,329 - 205,163` |
| **Newly Harvested Indian OFF Products (EOF Stream)** | **+12,603** | `docs/data/phase_a_indian_off_candidates.jsonl` |
| **Final Canonical Master (`canonical_food_database_v4.jsonl.gz`)** | **512,711** | `500,108 + 12,603` (`0` records destroyed) |
| **Final Active Production Eligible (`Tier 1 + Tier 2`)** | **296,769** | `284,166 + 12,603` (`Discrepancy = 0`) |

---

## 2. Final Active Runtime Census

| Runtime Output | Verified Count |
| :--- | ---: |
| **Tier 1 Core (`src/utils/niCoreDatabase.generated.ts`)** | **15,000** |
| **Tier 2 Extended (`src/utils/tier2/`)** | **281,769** (865 shards) |
| **Total Active Runtime (`Tier 1 + Tier 2`)** | **296,769** |
| **Offline Indian Barcode Index (`niBarcodeLookup.generated.ts`)** | **13,077** |
| **Total Eligible Indian-Tagged / Indian-Barcode Records** | **14,776** (was 2,173) |

---

## 3. Final Eligible Distribution

### By Source

| Source Name | Eligible Count |
| :--- | ---: |
| **Open Food Facts Bulk Stream** | 283,559 |
| **Open Food Facts** | 5,629 |
| **USDA SR Legacy** | 5,146 |
| **Vaelor Native** | 1,536 |
| **ICMR-NIN IFCT 2017** | 534 |
| **USDA Foundation** | 331 |
| **INDB 2024 (Anuvaad / NIN)** | 31 |
| **ICMR-NIN NVIF** | 3 |

### By Country / Region

| Country / Region | Eligible Count |
| :--- | ---: |
| **Europe** | 93,284 |
| **United States** | 79,995 |
| **Canada** | 57,877 |
| **Global** | 24,302 |
| **United Kingdom** | 22,584 |
| **India** | 14,775 |
| **Latin America** | 2,628 |
| **East Asia** | 577 |
| **Middle East** | 409 |
| **Oceania** | 143 |
| **Southeast Asia** | 135 |
| **Africa** | 59 |
| **IN** | 1 |