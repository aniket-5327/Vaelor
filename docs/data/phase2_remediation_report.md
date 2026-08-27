# Phase 2 Candidate Dataset Remediation Report

> **Execution Timestamp**: 2026-08-27 21:04:01
> **Target Baseline**: 113,849 Protected Records (`docs/data/canonical_food_database_v3.jsonl`)
> **Remediated Output**: `docs/data/phase2_candidates.jsonl`

---

## 1. Remediation Summary

| Metric | Before Remediation | After Remediation | Delta |
| :--- | :--- | :--- | :--- |
| **Total Candidates** | 386,151 | **386,150** | -1 (Toothpaste removed) |
| **Non-Food Contaminants** | 1 (`todaydent Zahnpasta`) | **0** | -1 (100% Clean) |
| **Culinary Oils in `Fats & Nuts`** | 5,644 | **10,623** | +4,979 recategorized |
| **Combined Projected Total** | 500,000 | **499,999** | Final Valid Production Target |

---

## 2. Removed Non-Food Records

| ID | Product Name | Rejection Reason |
| :--- | :--- | :--- |
| `off_20093181` | `todaydent Zahnpasta` | Explicit non-food ID exclusion (todaydent Zahnpasta) |

---

## 3. Updated Category Distribution

| Category | Count Before | Count After | Net Change |
| :--- | :--- | :--- | :--- |
| **Beverages** | 60,589 | 58,652 | -1,937 |
| **Carbs** | 175,990 | 174,420 | -1,570 |
| **Dairy** | 40,108 | 39,918 | -190 |
| **Fast Food / Rest.** | 5,721 | 5,669 | -52 |
| **Fats & Nuts** | 5,644 | 10,623 | +4,979 |
| **Fruits** | 6,995 | 6,981 | -14 |
| **Protein** | 47,463 | 46,481 | -982 |
| **Snacks** | 36,817 | 36,688 | -129 |
| **Vegetables** | 6,824 | 6,718 | -106 |

---

## 4. Production Merge Target Confirmation

$$\begin{aligned}
\text{Protected Baseline v3 Database} &= 113,849 \text{ canonical records} \\
+ \text{Remediated Phase 2 Candidates} &= 386,150 \text{ validated records} \\
\hline
\mathbf{\text{FINAL REMEDIATED CANONICAL DATABASE}} &= \mathbf{499,999 \text{ CANONICAL FOOD RECORDS}}
\end{aligned}$$
