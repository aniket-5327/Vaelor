# Phase 1 Global Food Database Expansion Audit Report

> **Audit Date**: 2026-08-27
> **Auditor**: Senior Nutrition-Data Engineer
> **Status**: Candidate Dataset & Expansion Audit Complete (Baseline 13,278 Protected 100%)

---

## 1. Executive Summary

This report documents Phase 1 of Vaelor's global food database expansion using programmatic, bulk ingestion of structured nutritional datasets.

The existing **13,278-record canonical baseline was strictly protected and left 100% unchanged**. Candidate records were generated programmatically with strict physical macronutrient validation, conservative deduplication, and source provenance tracking.

### Phase 1 Expansion Key Metrics:
- **Starting Protected Baseline Count**: **13,278 records**
- **Total Source Records Examined**: **200,068 records**
- **Total Valid Records (Passed Plausibility & Completeness)**: **34,860 records**
- **Total Records Rejected**: **165,208 records**
- **Records Matching Existing Baseline**: **6,698 records**
- **Duplicate Candidates Filtered**: **2,357 records**
- **Genuinely New Phase 1 Candidates**: **25,805 records**
- **PROJECTED FINAL CANONICAL RECORD COUNT**: **39,083 records**

---

## 2. Source-by-Source Ingestion & Provenance Audit

| Source Name | Records Examined | Valid Records | Genuinely New Candidates | Provenance & Data Type | Confidence Level |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Open Food Facts Bulk Stream** | 200,068 | 34,860 | 25,805 | Packaged Product Data | Medium |
| **Protected Baseline (USDA / IFCT / Vaelor)** | 13,278 | 13,278 | 13,278 | Analytical & Regional Baseline | High |
| **TOTAL** | **213,346** | **48,138** | **39,083** | | |

---

## 3. Rejection Reasons Breakdown

| Rejection Reason | Record Count | Description |
| :--- | :--- | :--- |
| **Incomplete Macros** | 147,947 | Missing energy, protein, carbohydrate, or fat values |
| **Missing Product Name** | 8,845 | Blank or unidentifiable product description |
| **Non-Food / Supplement** | 7,933 | Cosmetics, pet food, cleaning items, vitamins |
| **Calorie Density Exceeded** | 144 | Energy density $> 950 \text{ kcal}/100\text{g}$ |
| **Macro Sum Exceeded** | 233 | $P + C + F > 100.5\text{g}$ per 100g sample |
| **Zero Cal / High Macro** | 75 | Reported 0 kcal despite $> 5\text{g}$ macronutrients |
| **Sugar Exceeds Carbs** | 31 | Sugar $> \text{carbs} + 2\text{g}$ |

---

## 4. Geographic & Regional Coverage

| Country / Region | Candidate Record Count | Percentage | Primary Cuisines & Product Types |
| :--- | :--- | :--- | :--- |
| **Europe** | 4,657 | 18.0% | Cheeses, dairy, packaged foods, bakery, beverages |
| **United States** | 13,479 | 52.2% | Cereals, frozen foods, meats, snacks, protein bars |
| **United Kingdom** | 0 | 0.0% | Teas, bakery, ready meals, dairy |
| **Canada** | 2,403 | 9.3% | Cereals, maple products, packaged snacks |
| **India & South Asia** | 4,155 | 16.1% | Packaged snacks, sweets, beverages, regional staples |
| **Middle East** | 54 | 0.2% | Dates, juices, flatbreads, halva |
| **Southeast Asia** | 2 | 0.0% | Noodles, sauces, rice products, beverages |
| **East Asia** | 12 | 0.0% | Teas, rice snacks, tofu items, condiments |
| **Latin America** | 314 | 1.2% | Beans, tortillas, juices, snacks |
| **Oceania** | 4 | 0.0% | Dairy, cereals, beverages |
| **Global / International** | 718 | 2.8% | International packaged food products |

---

## 5. Food Category Distribution

| Category | Candidate Record Count | Percentage |
| :--- | :--- | :--- |
| **Carbohydrates / Grains** | 7,116 | 27.6% |
| **Snacks & Confectionery** | 3,292 | 12.8% |
| **Protein / Poultry & Seafood** | 3,427 | 13.3% |
| **Beverages** | 6,039 | 23.4% |
| **Dairy** | 3,588 | 13.9% |
| **Vegetables** | 781 | 3.0% |
| **Fats & Nuts** | 444 | 1.7% |
| **Fast Food / Prepared Meals** | 398 | 1.5% |
| **Fruits** | 720 | 2.8% |

---

## 6. Dataset Size & Client Performance Projections

- **Candidate Dataset Path**: [`docs/data/phase1_food_candidates.jsonl`](file:///c:/Dev/Vaelor/docs/data/phase1_food_candidates.jsonl)
- **Candidate Dataset File Size**: **17.64 MB**
- **Projected Merged Canonical JSONL Size**: **26.10 MB**
- **Projected Runtime TypeScript Size**: **7.31 MB**
- **Projected Gzip Bundle Size**: **~1900 kB** (Optimized mobile bundle)
