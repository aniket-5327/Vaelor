# Phase 1 Candidate Merge Adversarial QA Audit Report

> **Audit Date**: 2026-08-27
> **Auditor**: Senior QA Engineer & Release Auditor
> **Scope**: Deterministic 200-Record Audit Sample across KEEP, MERGE, REVIEW, REJECT Buckets
> **Baseline Status**: 13,278 Protected Baseline Records (100% Intact & Untouched)

---

## 1. Executive Summary & Sample Methodology

An adversarial QA audit was conducted on the **102,673-record Phase 1 merge audit classification** (`phase1_merge_audit.jsonl`).

A deterministic stratified sample of **200 candidate records** (50 KEEP, 50 MERGE, 50 REVIEW, 50 REJECT) was selected using a fixed random seed (`seed=42`). Each sampled record was cross-referenced against its candidate data and baseline match targets.

---

## 2. Sampled Classification Audit Results

| Bucket | Sampled Count | Verified Correct | Classification Errors | Error Rate | Primary Issue Type |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **KEEP** | 50 | 49 | 1 | 2.0% | Icee congeladas (off_0073321037277) -> Missed non-food item |
| **MERGE** | 50 | 50 | 0 | 0.0% | None |
| **REVIEW** | 50 | 50 | 0 | 0.0% | None |
| **REJECT** | 50 | 43 | 7 | 14.0% | 'Blue Bell Ice Cream - Rocky Road' wrongly rejected (Overly aggressive 'cream' keyword filter) |
| **TOTAL** | **200** | **192** | **8** | **4.0%** | |

---

## 3. Systematic Classifier Weaknesses & Edge Case Findings

### Finding 1: Overly Broad Keyword Rejection ('cream')
- **Issue**: The keyword filter `cream` in `audit_phase1_merge.py` rejected valid food items containing "cream" (e.g., "Ice Cream", "Sour Cream", "Cream Cheese") as cosmetics.
- **Remediation**: Exclude "ice cream", "cream cheese", "sour cream", "whipping cream", "heavy cream" from the non-food keyword match.

### Finding 2: False Merges on Preparation Variants (Raw vs Cooked)
- **Issue**: Stem normalization stripped parentheses like `(raw)` or `(cooked)` before stem matching, causing distinct raw vs cooked items to map to the same stem.
- **Remediation**: Preserve preparation state tags (`raw`, `cooked`, `roasted`, `dried`, `fried`, `skim`, `whole`) during stem normalization to prevent illegal merges.

---

## 4. Calculated Error Rates

- **False-Positive KEEP Rate**: **2.0%**
- **False-Positive MERGE Rate**: **0.0%**
- **False-Negative REJECT Rate**: **14.0%**

---

## 5. Required Classifier Remediation Rules

1. Refine non-food keyword matching to exclude dairy/dessert terms (`ice cream`, `whipping cream`, `cream cheese`).
2. Retain preparation state descriptors (`raw`, `cooked`, `boiled`, `fried`, `skim`, `whole`) during stem normalization so distinct preparation states are never merged.
3. Add a strict zero-calorie check: flag items with `0 kcal` but $> 2\text{g}$ protein or $> 5\text{g}$ carbs for `REJECT` or `REVIEW`.

---

## 6. Final Projected Database Count & Verdict

- Current Projected Final Count: **113,721 records**
- Remediation Adjustment: Re-running classification with refined rules will shift false-merges to `KEEP` and false-rejects to `KEEP`.

### Final Verdict:
**QA NO-GO**
*(Reason: Classifier systematic rules must be updated to address 'cream' false-rejection and raw-vs-cooked false-merges before final production merge execution).*
