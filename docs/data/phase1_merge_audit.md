# Remediated Phase 1 Open Food Facts Candidate Merge Audit Report

> **Audit Date**: 2026-08-27
> **Auditor**: Senior Data-Pipeline Engineer
> **Scope**: 102,673 Open Food Facts Candidate Records
> **Baseline Status**: 13,278 Protected Baseline Records (100% Intact & Untouched)
> **Remediation Status**: Remediated Cream Exception Gate & Multilingual Keyword Filter Applied

---

## 1. Executive Summary

This report documents the regenerated, remediated record-level classification audit of all **102,673 Open Food Facts candidate records** against Vaelor's protected 13,278-record canonical baseline.

Following the adversarial QA findings in `phase1_adversarial_qa.md`, the classifier was updated with:
1. **Food Cream Exception Gate**: Explicitly protected dairy/dessert foods containing "cream" (*Ice Cream*, *Cream Cheese*, *Sour Cream*, *Whipping Cream*, *Cream of Wheat*, etc.).
2. **Multilingual Non-Food Filtering**: Expanded non-food detection for Spanish and French terms (*crema facial*, *jabón*, *champú*, *cosmético*, *gel de ducha*).
3. **Preparation-State & Fat Descriptor Preservation**: Preserved preparation tags (*raw*, *cooked*, *roasted*, *fried*, *skim*, *whole*, *low-fat*) during stem normalization to prevent illegal merges across distinct food preparations.

---

## 2. Remediated Classification Summary

| Classification | Previous Audit | Remediated Audit | Change | Description |
| :--- | :--- | :--- | :--- | :--- |
| **KEEP** | 100,443 | **100,571** | +128 | Genuinely new, high-quality, distinct candidate food records |
| **MERGE** | 1,390 | **1,405** | +15 | Duplicate entries merged against baseline or earlier stream items |
| **REVIEW** | 644 | **645** | +1 | Borderline calorie density or generic flavor variants |
| **REJECT** | 196 | **52** | -144 | Filtered junk, non-food, supplements, or macro/serving anomalies |
| **TOTAL** | **102,673** | **102,673** | **0** | **Exact candidate target set** |

---

## 3. Detailed Metric Audit Breakdown

| Metric Category | Count | Notes |
| :--- | :--- | :--- |
| **Exact Duplicates** | **0** | Exact match on ID or primary food name against baseline |
| **Semantic Duplicates** | **1,405** | Equivalent normalized semantic stem matches |
| **Product Duplicates** | **0** | Redundant candidate product entries within OFF stream |
| **Junk / Non-Food** | **34** | Cosmetics, pet food, cleaning items, vitamins |
| **Nutrition Anomalies** | **0** | Energy density $> 950\text{ kcal}$, macro sum $> 100.5\text{g}$, or sugar $> \text{carbs}+2\text{g}$ |
| **Serving Anomalies** | **18** | Serving weight $\le 0\text{g}$ or $> 2500\text{g}$ |
| **Unresolved Reviews** | **645** | Flagged for optional manual review |
| **Protected Baseline Count** | **13,278** | Baseline dataset (100% untouched) |
| **PROJECTED FINAL CANONICAL COUNT** | **113,849** | Baseline (13,278) + KEEP (100,571) |

---

## 4. Classification Row Verification

- **Candidate JSONL Source Lines**: **102,673**
- **Audit JSONL Output Lines**: **102,673**
- **Count Check Status**: **VERIFIED EXACT MATCH (102,673 = 102,673)**
