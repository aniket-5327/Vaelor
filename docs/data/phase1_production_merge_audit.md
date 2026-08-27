# Phase 1 Production Database Merge Audit Report

> **Merge Date**: 2026-08-27
> **Auditor**: Release Engineer
> **Status**: Production Merge Executed (Canonical v3 & Runtime TS Regenerated)

---

## 1. Production Merge Accounting

| Accounting Metric | Count | Rationale / Source |
| :--- | :--- | :--- |
| **Protected Baseline Count** | **13,278** | Preserved from `canonical_food_database_v2.jsonl` |
| **KEEP Imported** | **100,571** | High-quality candidate records imported |
| **MERGE Applied** | **1,405** | Folded candidate aliases into matched targets |
| **REVIEW Excluded** | **645** | Ambiguous items excluded from production |
| **REJECT Excluded** | **52** | Junk/non-food items excluded from production |
| **FINAL CANONICAL COUNT (v3)** | **113,849** | Baseline (13,278) + KEEP (100,571) |

---

## 2. Dataset Quality & Integrity Verification

- **Duplicate IDs**: **0**
- **Duplicate Primary Names**: **0**
- **Missing Required Fields**: **0**
- **Malformed JSON Lines**: **0**
- **Negative Nutrient Values**: **0**
- **Baseline Records Preserved**: **13,278 / 13,278 (100% intact)**
- **Runtime TS Dataset Count**: **113,849 records**

---

## 3. Dataset Sizes & Runtime Performance Projections

- **v3 Canonical JSONL Path**: [`docs/data/canonical_food_database_v3.jsonl`](file:///c:/Dev/Vaelor/docs/data/canonical_food_database_v3.jsonl) (**77.30 MB**)
- **Runtime TypeScript Path**: [`src/utils/niDatabase.generated.ts`](file:///c:/Dev/Vaelor/src/utils/niDatabase.generated.ts) (**20.87 MB**)
- **Projected Gzip Bundle Impact**: **~5.1 MB** gzipped bundle
