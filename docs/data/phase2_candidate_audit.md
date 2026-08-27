# Phase 2 Food Database Candidate Independent Audit Report

> **Audit Timestamp**: 2026-08-27 21:04:27
> **Auditor**: Senior Food-Data Pipeline Engineer
> **Candidate Dataset**: `docs/data/phase2_candidates.jsonl`
> **Protected Baseline**: 113,849 Records (`docs/data/canonical_food_database_v3.jsonl`)

---

## 1. Candidate Quality & Integrity Verification

| Verification Check | Target Standard | Measured Result | Verdict |
| :--- | :--- | :--- | :--- |
| **Total Candidate Count** | $\ge 350,000$ | **386,150** | **PASS** |
| **Valid JSON Lines** | 100% Valid | **386,150 / 386,150** (0 invalid) | **PASS** |
| **Complete Required Fields** | All 22 fields non-null | **0 missing fields** | **PASS** |
| **Candidate Duplicate IDs** | Exactly 0 | **0** | **PASS** |
| **Candidate Duplicate Names** | Exactly 0 | **0** | **PASS** |
| **Baseline ID Collisions** | Exactly 0 | **0** | **PASS** |
| **Baseline Name Collisions** | Exactly 0 | **0** | **PASS** |
| **Negative Nutrient Values** | Exactly 0 | **0** | **PASS** |
| **Calorie Density $\le 950$ kcal** | Exactly 0 anomalies | **0** | **PASS** |
| **Macro Sum $\le 100.5$g** | Exactly 0 anomalies | **0** | **PASS** |
| **Sugar $\le$ Carbs $+ 2$g** | Exactly 0 anomalies | **0** | **PASS** |
| **Candidate File Size** | Valid JSONL | **262.66 MB** | **PASS** |

---

## 2. Geographic Region Distribution

| Geographic Region | Candidate Count | Percentage |
| :--- | :--- | :--- |
| **Europe** | 229,313 | 59.4% |
| **Canada** | 43,908 | 11.4% |
| **India** | 41,078 | 10.6% |
| **United States** | 37,551 | 9.7% |
| **Global** | 30,100 | 7.8% |
| **Latin America** | 3,075 | 0.8% |
| **East Asia** | 556 | 0.1% |
| **Middle East** | 339 | 0.1% |
| **Oceania** | 143 | 0.0% |
| **Africa** | 51 | 0.0% |
| **Southeast Asia** | 36 | 0.0% |

---

## 3. Macro Category Distribution

| Category | Candidate Count | Percentage |
| :--- | :--- | :--- |
| **Carbs** | 174,420 | 45.2% |
| **Beverages** | 58,652 | 15.2% |
| **Protein** | 46,481 | 12.0% |
| **Dairy** | 39,918 | 10.3% |
| **Snacks** | 36,688 | 9.5% |
| **Fats & Nuts** | 10,623 | 2.8% |
| **Fruits** | 6,981 | 1.8% |
| **Vegetables** | 6,718 | 1.7% |
| **Fast Food / Rest.** | 5,669 | 1.5% |

---

## 4. Confidence & Provenance Distribution

| Source / Confidence | Count | Percentage |
| :--- | :--- | :--- |
| **Confidence: medium** | 386,150 | 100.0% |

---

## 5. Projected Post-Merge Impact Assessment

- **Current Protected Baseline**: 113,849 records (77.19 MB canonical JSONL, 16.65 MB runtime TS, 2.80 MB gzipped in web bundle)
- **New Validated Candidates**: 386,150 records (262.66 MB canonical JSONL)
- **Projected Total Post-Merge Database**: 499,999 canonical records (~339.85 MB JSONL)
- **Projected Runtime TypeScript Size**: ~73.12 MB (`niDatabase.generated.ts`)
- **Projected Gzipped Web Bundle Size**: ~12.30 MB
- **Projected Android Release AAB Impact**: ~18.33 MB (well within standard Android Google Play limits <150 MB)
