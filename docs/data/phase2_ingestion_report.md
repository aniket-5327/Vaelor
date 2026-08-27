# Phase 2 Food Database Candidate Ingestion Report

> **Execution Date**: 2026-08-27 20:54:32
> **Baseline Status**: 113,849 Protected Baseline Records (100% Intact & Untouched)
> **Output Candidate Dataset**: `docs/data/phase2_candidates.jsonl`

---

## 1. Pipeline Summary Statistics

| Metric | Count |
| :--- | :--- |
| **Total Source Rows Examined** | **1,801,780** |
| **Total Valid Rows** | **661,000** |
| **Total Rejected Rows** | **1,140,780** |
| **Baseline Collisions / Duplicates** | **151,240** |
| **Internal Stream Duplicates** | **123,609** |
| **Final Genuinely-New Candidates** | **386,151** |
| **Candidate File Size** | **262.63 MB** |
| **Total Ingestion Duration** | **351.1s** |

---

## 2. Row Rejection Reasons Breakdown

| Rejection Reason | Count | Description |
| :--- | :--- | :--- |
| `incomplete_macros` | 1,023,205 | Filtered by nutrition quality or non-food classifier |
| `missing_name` | 105,216 | Filtered by nutrition quality or non-food classifier |
| `non_food_or_supplement` | 7,642 | Filtered by nutrition quality or non-food classifier |
| `macro_sum_exceeded` | 1,770 | Filtered by nutrition quality or non-food classifier |
| `zero_cal_high_macro` | 1,571 | Filtered by nutrition quality or non-food classifier |
| `calorie_density_exceeded` | 1,135 | Filtered by nutrition quality or non-food classifier |
| `sugar_exceeds_carbs` | 240 | Filtered by nutrition quality or non-food classifier |
| `negative_value` | 1 | Filtered by nutrition quality or non-food classifier |

---

## 3. Geographic Region Distribution

| Geographic Region | Candidate Count | Percentage |
| :--- | :--- | :--- |
| **Europe** | 229,314 | 59.4% |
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

## 4. Macro Category Distribution

| Category | Candidate Count | Percentage |
| :--- | :--- | :--- |
| **Carbs** | 175,990 | 45.6% |
| **Beverages** | 60,589 | 15.7% |
| **Protein** | 47,463 | 12.3% |
| **Dairy** | 40,108 | 10.4% |
| **Snacks** | 36,817 | 9.5% |
| **Fruits** | 6,995 | 1.8% |
| **Vegetables** | 6,824 | 1.8% |
| **Fast Food / Rest.** | 5,721 | 1.5% |
| **Fats & Nuts** | 5,644 | 1.5% |

---

## 5. Confidence Distribution

| Confidence Level | Candidate Count | Percentage |
| :--- | :--- | :--- |
| **medium** | 386,151 | 100.0% |
