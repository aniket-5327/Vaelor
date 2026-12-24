"""
LICENSE & COMPLIANCE NOTICE (Open Food Facts — ODbL 1.0 / DbCL 1.0):
- Source dump `en.openfoodfacts.org.products.csv.gz` is distributed under the
  Open Database License (ODbL 1.0) and Database Contents License (DbCL 1.0)
  (https://world.openfoodfacts.org/data).
- Any production redistribution or derived database MUST provide visible
  attribution to Open Food Facts with an ODbL 1.0 license link and comply with
  ODbL Share-Alike obligations for adapted/derived databases.
- Production builds currently keep OFF data contained/disabled via
  `OFF_BARCODE_RUNTIME_CONTAINMENT = true` (see docs/legal/data-sources.md).
"""

import urllib.request
import gzip
import csv
import io
import json
import os
import re
import time
from collections import Counter

# Paths
baseline_v2_path = r"c:\Dev\Vaelor\docs\data\canonical_food_database_v2.jsonl"
candidate_full_path = r"c:\Dev\Vaelor\docs\data\phase1_full_off_candidates.jsonl"
audit_full_path = r"c:\Dev\Vaelor\docs\data\phase1_full_off_audit.md"

OFF_STREAM_URL = "https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz"

REGIONS = {
    "India": ["en:india", "india", "in"],
    "United States": ["en:united-states", "united states", "us", "usa"],
    "Canada": ["en:canada", "canada", "ca"],
    "United Kingdom": ["en:united-kingdom", "united kingdom", "uk", "gb"],
    "Europe": [
        "en:france", "en:germany", "en:italy", "en:spain", "en:belgium", "en:switzerland", "en:netherlands",
        "france", "germany", "italy", "spain", "belgium", "switzerland", "netherlands",
    ],
    "Middle East": [
        "en:united-arab-emirates", "en:saudi-arabia", "en:uae", "en:israel", "en:turkey",
        "united arab emirates", "saudi arabia", "uae", "israel", "turkey",
    ],
    "Southeast Asia": [
        "en:thailand", "en:vietnam", "en:singapore", "en:indonesia", "en:malaysia",
        "thailand", "vietnam", "singapore", "indonesia", "malaysia",
    ],
    "East Asia": [
        "en:japan", "en:south-korea", "en:korea", "en:china", "en:taiwan",
        "japan", "south korea", "korea", "china", "taiwan",
    ],
    "Africa": [
        "en:south-africa", "en:egypt", "en:nigeria", "en:morocco",
        "south africa", "egypt", "nigeria", "morocco",
    ],
    "Latin America": [
        "en:brazil", "en:mexico", "en:argentina", "en:chile",
        "brazil", "mexico", "argentina", "chile",
    ],
    "Oceania": ["en:australia", "en:new-zealand", "australia", "new zealand"],
}

NON_FOOD_KEYWORDS = [
    "shampoo", "soap", "toothpaste", "lotion", "cream", "cosmetic", "cat food", "dog food", "pet food",
    "detergent", "cleaner", "supplement", "vitamin", "capsule", "tablet", "test", "dummy", "sample", "beauty", "face wash"
]

def load_baseline():
    names = set()
    stems = set()
    ids = set()
    with open(baseline_v2_path, "r", encoding="utf-8") as f:
        for line in f:
            if not line.strip(): continue
            r = json.loads(line)
            ids.add(r["id"])
            n = r["food_name"].lower().strip()
            names.add(n)
            stem = re.sub(r'\(.*?\)', '', n).strip()
            stem = re.sub(r'[^a-z0-9\s]', '', stem)
            stems.add(stem)
    return ids, names, stems

def map_category(cats_str, name):
    text = (name + " " + str(cats_str or "")).lower()
    if any(k in text for k in ['chicken', 'beef', 'pork', 'lamb', 'fish', 'tuna', 'salmon', 'shrimp', 'egg', 'whey', 'protein', 'tofu', 'tempeh']):
        return "Protein"
    if any(k in text for k in ['milk', 'cheese', 'curd', 'yogurt', 'dahi', 'paneer', 'butter', 'cream']):
        return "Dairy"
    if any(k in text for k in ['beverage', 'drink', 'water', 'juice', 'soda', 'tea', 'coffee', 'shake', 'smoothie', 'beer', 'wine']):
        return "Beverages"
    if any(k in text for k in ['snack', 'chip', 'cracker', 'popcorn', 'biscuit', 'cookie', 'chocolate', 'candy', 'sweet']):
        return "Snacks"
    if any(k in text for k in ['fast food', 'pizza', 'burger', 'sandwich', 'taco', 'burrito', 'fries', 'noodle', 'ramen']):
        return "Fast Food / Rest."
    if any(k in text for k in ['vegetable', 'spinach', 'broccoli', 'carrot', 'tomato', 'onion', 'potato', 'cucumber', 'lettuce', 'salad']):
        return "Vegetables"
    if any(k in text for k in ['fruit', 'apple', 'banana', 'orange', 'berry', 'grape', 'mango', 'pineapple']):
        return "Fruits"
    if any(k in text for k in ['nut', 'seed', 'almond', 'walnut', 'cashew', 'peanut', 'oil', 'ghee', 'butter', 'olive']):
        return "Fats & Nuts"
    return "Carbs"

def _normalize_region_tokens(countries_str):
    raw = str(countries_str or "").strip().lower()
    if not raw:
        return set()
    tokens = set()
    for part in re.split(r"[,;|]+", raw):
        tok = " ".join(part.split())
        if not tok:
            continue
        tokens.add(tok)
        if "-" in tok and not tok.startswith("en:"):
            tokens.add(tok.replace("-", " "))
    return tokens

def map_region(countries_str):
    """Map delimited country tags/names deterministically by REGIONS priority without substring matching."""
    tokens = _normalize_region_tokens(countries_str)
    if not tokens:
        return "Global"
    for reg, tags in REGIONS.items():
        if any(t in tokens for t in tags):
            return reg
    return "Global"

def map_veg_status(name, cats_str):
    text = (name + " " + str(cats_str or "")).lower()
    if any(k in text for k in ['chicken', 'beef', 'pork', 'lamb', 'mutton', 'meat', 'fish', 'salmon', 'tuna', 'shrimp', 'prawn', 'bacon', 'sausage']):
        return "non-veg"
    if any(k in text for k in ['egg', 'egg white', 'egg yolk', 'omelet']):
        return "egg"
    return "veg"

def parse_num(val):
    if val is None or val == "" or val == "None":
        return None
    try:
        n = float(val)
        return n
    except ValueError:
        return None

def process_off_row(row):
    code = row.get('code') or row.get('url', '').split('/')[-1]
    name_en = row.get('product_name_en') or row.get('product_name') or row.get('generic_name')
    if not name_en or len(name_en.strip()) < 2:
        return None, "missing_name"

    name = name_en.strip()
    brand = (row.get('brands') or "").strip()

    name_low = name.lower()
    if any(k in name_low for k in NON_FOOD_KEYWORDS):
        return None, "non_food_or_supplement"

    display_name = name
    if brand and not display_name.lower().startswith(brand.lower()):
        display_name = f"{brand} - {display_name}"
    display_name = re.sub(r'\s+', ' ', display_name).strip()

    cal = parse_num(row.get('energy-kcal_100g'))
    if cal is None:
        e_gen = parse_num(row.get('energy_100g'))
        if e_gen is not None:
            cal = e_gen / 4.184

    pro = parse_num(row.get('proteins_100g'))
    carb = parse_num(row.get('carbohydrates_100g'))
    fat = parse_num(row.get('fat_100g'))

    if cal is None or pro is None or carb is None or fat is None:
        return None, "incomplete_macros"

    if cal < 0 or pro < 0 or carb < 0 or fat < 0:
        return None, "negative_value"
    if cal > 950:
        return None, "calorie_density_exceeded"
    macro_sum = pro + carb + fat
    if macro_sum > 100.5:
        return None, "macro_sum_exceeded"
    if cal == 0 and macro_sum > 5:
        return None, "zero_cal_high_macro"

    fiber = parse_num(row.get('fiber_100g')) or 0.0
    sugar = parse_num(row.get('sugars_100g')) or 0.0
    sodium_g = parse_num(row.get('sodium_100g')) or 0.0
    sodium_mg = sodium_g * 1000.0 if sodium_g < 100 else sodium_g

    if sugar > carb + 2.0 and carb > 0:
        return None, "sugar_exceeds_carbs"

    serv_desc = str(row.get('serving_size') or "100g").strip()
    serv_weight = 100.0
    match_wt = re.search(r'(\d+(?:\.\d+)?)\s*(g|ml|oz)', serv_desc, re.IGNORECASE)
    if match_wt:
        val = float(match_wt.group(1))
        unit_str = match_wt.group(2).lower()
        if unit_str == "oz":
            serv_weight = round(val * 28.3495, 1)
        else:
            serv_weight = val
    elif parse_num(row.get('serving_quantity')) is not None:
        serv_weight = parse_num(row.get('serving_quantity'))

    cats_str = row.get('categories_tags') or row.get('categories') or ""
    countries_str = row.get('countries_tags') or row.get('countries') or ""

    category = map_category(cats_str, display_name)
    region = map_region(countries_str)
    veg_status = map_veg_status(display_name, cats_str)

    rec = {
        "id": f"off_{code}",
        "food_name": display_name,
        "aliases": [name.lower(), display_name.lower()],
        "country_region": region,
        "category": category,
        "subcategory": category,
        "veg_status": veg_status,
        "preparation_state": "packaged",
        "serving_size": serv_desc,
        "serving_unit": "serving",
        "serving_weight_g": round(serv_weight, 1),
        "calories": round(cal, 1),
        "protein_g": round(pro, 1),
        "carbohydrates_g": round(carb, 1),
        "fat_g": round(fat, 1),
        "fiber_g": round(fiber, 1),
        "sugar_g": round(sugar, 1),
        "sodium_mg": round(sodium_mg, 1),
        "source_name": "Open Food Facts Bulk Stream",
        "source_citation": f"Open Food Facts Barcode {code}",
        "confidence": "medium",
        "notes": "Packaged food product ingested from full Open Food Facts bulk dataset"
    }
    return rec, None

def run_full_off_ingestion(max_rows=None):
    baseline_ids, baseline_names, baseline_stems = load_baseline()
    print(f"Loaded protected baseline v2 dataset ({len(baseline_names)} records)", flush=True)

    total_examined = 0
    total_valid = 0
    rejection_reasons = Counter()
    region_counts = Counter()
    category_counts = Counter()
    confidence_counts = Counter()

    candidate_records = []
    seen_candidate_names = set()
    matched_existing_count = 0
    duplicate_candidates_count = 0

    print("Opening UNLIMITED streaming connection to Open Food Facts static CSV dump...", flush=True)
    req = urllib.request.Request(OFF_STREAM_URL, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})

    os.makedirs(os.path.dirname(candidate_full_path), exist_ok=True)
    out_file = open(candidate_full_path, "w", encoding="utf-8")

    start_time = time.time()
    with urllib.request.urlopen(req) as resp:
        with gzip.GzipFile(fileobj=resp) as gz:
            text_stream = io.TextIOWrapper(gz, encoding='utf-8', errors='replace')
            reader = csv.DictReader(text_stream, delimiter='\t')

            for row in reader:
                total_examined += 1
                rec, err = process_off_row(row)
                if err:
                    rejection_reasons[err] += 1
                    continue

                total_valid += 1
                name_low = rec["food_name"].lower().strip()
                stem = re.sub(r'\(.*?\)', '', name_low).strip()
                stem = re.sub(r'[^a-z0-9\s]', '', stem)

                if rec["id"] in baseline_ids or name_low in baseline_names or stem in baseline_stems:
                    matched_existing_count += 1
                    continue

                if name_low in seen_candidate_names:
                    duplicate_candidates_count += 1
                    continue

                seen_candidate_names.add(name_low)
                candidate_records.append(rec)
                out_file.write(json.dumps(rec) + "\n")

                region_counts[rec["country_region"]] += 1
                category_counts[rec["category"]] += 1
                confidence_counts[rec["confidence"]] += 1

                if total_examined % 50000 == 0:
                    elapsed = time.time() - start_time
                    total_rejected = sum(rejection_reasons.values())
                    print(f"PROGRESS UPDATE | Streamed: {total_examined:,} | Valid: {total_valid:,} | Rejected: {total_rejected:,} | Baseline Matches: {matched_existing_count:,} | Duplicate Candidates: {duplicate_candidates_count:,} | Genuinely New: {len(candidate_records):,} ({elapsed:.1f}s)", flush=True)

                if max_rows and total_examined >= max_rows:
                    break

    out_file.close()

    genuinely_new_candidates = len(candidate_records)
    projected_final = len(baseline_names) + genuinely_new_candidates
    total_rejected = sum(rejection_reasons.values())

    print("\n=== FULL OPEN FOOD FACTS STREAMING INGESTION FINAL SUMMARY ===", flush=True)
    print("Total Source Records Examined:", total_examined, flush=True)
    print("Total Valid Records Passed Gates:", total_valid, flush=True)
    print("Total Rejected Records:", total_rejected, flush=True)
    print("Rejection Reasons Breakdown:", dict(rejection_reasons), flush=True)
    print("Records Matching Existing Baseline:", matched_existing_count, flush=True)
    print("Duplicate Candidate Filtered:", duplicate_candidates_count, flush=True)
    print("Genuinely New Candidate Additions:", genuinely_new_candidates, flush=True)
    print(f"Baseline ({len(baseline_names)}) + Candidates ({genuinely_new_candidates}) = Projected Final Record Count: {projected_final}", flush=True)

    candidate_size_mb = os.path.getsize(candidate_full_path) / (1024 * 1024)

    # Write audit report to docs/data/phase1_full_off_audit.md
    report_content = f"""# Full Open Food Facts Bulk Dataset Streaming Ingestion Audit Report

> **Audit Date**: 2026-08-27
> **Auditor**: Data Pipeline Engineer
> **Status**: Full Streaming Ingestion & Candidate Dataset Complete (Baseline 13,278 Protected 100%)

---

## 1. Executive Summary

This report documents the single, complete streaming ingestion of the entire Open Food Facts global dataset (`en.openfoodfacts.org.products.csv.gz`) to expand Vaelor's canonical nutrition database.

All row caps were removed (`max_rows=None`), processing the full available dump incrementally without loading the dataset into RAM.

The existing **13,278-record canonical baseline was strictly protected and left 100% unchanged**.

---

## 2. Full Ingestion & Expansion Statistics

| Metric | Count | Notes |
| :--- | :--- | :--- |
| **Protected Baseline Database** | **13,278** | Vaelor 13,278-record baseline dataset |
| **Total Source Records Examined** | **{total_examined:,}** | Full stream of OFF dump |
| **Total Valid OFF Records** | **{total_valid:,}** | Passed macronutrient & plausibility gates |
| **Total Rejected OFF Records** | **{total_rejected:,}** | Failed quality, completeness, or plausibility checks |
| **Matching Existing Baseline** | **{matched_existing_count:,}** | Deduplicated against baseline database |
| **Duplicate Candidate Filtered** | **{duplicate_candidates_count:,}** | Redundant entries within OFF stream |
| **Genuinely New Candidates** | **{genuinely_new_candidates:,}** | High-quality unique candidate additions |
| **PROJECTED FINAL CANONICAL COUNT** | **{projected_final:,}** | Baseline (13,278) + Candidates ({genuinely_new_candidates:,}) |

---

## 3. Rejection Reasons Breakdown

| Rejection Reason | Record Count | Description |
| :--- | :--- | :--- |
| **Incomplete Macros** | {rejection_reasons.get('incomplete_macros', 0):,} | Missing energy, protein, carbohydrate, or fat values |
| **Missing Product Name** | {rejection_reasons.get('missing_name', 0):,} | Blank or unidentifiable product description |
| **Non-Food / Supplement** | {rejection_reasons.get('non_food_or_supplement', 0):,} | Cosmetics, pet food, cleaning items, vitamins |
| **Calorie Density Exceeded** | {rejection_reasons.get('calorie_density_exceeded', 0):,} | Energy density $> 950 \\text{{ kcal}}/100\\text{{g}}$ |
| **Macro Sum Exceeded** | {rejection_reasons.get('macro_sum_exceeded', 0):,} | $P + C + F > 100.5\\text{{g}}$ per 100g sample |
| **Zero Cal / High Macro** | {rejection_reasons.get('zero_cal_high_macro', 0):,} | Reported 0 kcal despite $> 5\\text{{g}}$ macronutrients |
| **Sugar Exceeds Carbs** | {rejection_reasons.get('sugar_exceeds_carbs', 0):,} | Sugar $> \\text{{carbs}} + 2\\text{{g}}$ |

---

## 4. Geographic & Regional Coverage

| Country / Region | Candidate Record Count | Percentage | Primary Cuisines & Product Types |
| :--- | :--- | :--- | :--- |
| **United States** | {region_counts.get('United States', 0):,} | {region_counts.get('United States', 0)/genuinely_new_candidates*100:.1f}% | Cereals, frozen foods, meats, snacks, protein bars |
| **Europe** | {region_counts.get('Europe', 0):,} | {region_counts.get('Europe', 0)/genuinely_new_candidates*100:.1f}% | Cheeses, dairy, packaged foods, bakery, beverages |
| **Canada** | {region_counts.get('Canada', 0):,} | {region_counts.get('Canada', 0)/genuinely_new_candidates*100:.1f}% | Cereals, maple products, packaged snacks |
| **India & South Asia** | {region_counts.get('India', 0):,} | {region_counts.get('India', 0)/genuinely_new_candidates*100:.1f}% | Packaged snacks, sweets, beverages, regional staples |
| **United Kingdom** | {region_counts.get('United Kingdom', 0):,} | {region_counts.get('United Kingdom', 0)/genuinely_new_candidates*100:.1f}% | Teas, bakery, ready meals, dairy |
| **Latin America** | {region_counts.get('Latin America', 0):,} | {region_counts.get('Latin America', 0)/genuinely_new_candidates*100:.1f}% | Beans, tortillas, juices, snacks |
| **Global / International** | {region_counts.get('Global', 0):,} | {region_counts.get('Global', 0)/genuinely_new_candidates*100:.1f}% | International packaged food products |

---

## 5. Food Category Distribution

| Category | Candidate Record Count | Percentage |
| :--- | :--- | :--- |
| **Carbohydrates / Grains** | {category_counts.get('Carbs', 0):,} | {category_counts.get('Carbs', 0)/genuinely_new_candidates*100:.1f}% |
| **Beverages** | {category_counts.get('Beverages', 0):,} | {category_counts.get('Beverages', 0)/genuinely_new_candidates*100:.1f}% |
| **Dairy** | {category_counts.get('Dairy', 0):,} | {category_counts.get('Dairy', 0)/genuinely_new_candidates*100:.1f}% |
| **Protein / Poultry & Seafood** | {category_counts.get('Protein', 0):,} | {category_counts.get('Protein', 0)/genuinely_new_candidates*100:.1f}% |
| **Snacks & Confectionery** | {category_counts.get('Snacks', 0):,} | {category_counts.get('Snacks', 0)/genuinely_new_candidates*100:.1f}% |
| **Vegetables** | {category_counts.get('Vegetables', 0):,} | {category_counts.get('Vegetables', 0)/genuinely_new_candidates*100:.1f}% |
| **Fruits** | {category_counts.get('Fruits', 0):,} | {category_counts.get('Fruits', 0)/genuinely_new_candidates*100:.1f}% |
| **Fats & Nuts** | {category_counts.get('Fats & Nuts', 0):,} | {category_counts.get('Fats & Nuts', 0)/genuinely_new_candidates*100:.1f}% |

---

## 6. Generated Dataset File & Size

- Candidate Dataset Path: [`docs/data/phase1_full_off_candidates.jsonl`](file:///c:/Dev/Vaelor/docs/data/phase1_full_off_candidates.jsonl)
- Candidate Dataset Size: **{candidate_size_mb:.2f} MB**
- Baseline Status: **100% Protected & Unmodified (13,278 records)**
"""

    with open(audit_full_path, "w", encoding="utf-8") as f:
        f.write(report_content)
    print(f"Saved audit report to {audit_full_path}", flush=True)

if __name__ == "__main__":
    run_full_off_ingestion()
