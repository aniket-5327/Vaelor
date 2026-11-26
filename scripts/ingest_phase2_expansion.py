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
baseline_v3_path = r"c:\Dev\Vaelor\docs\data\canonical_food_database_v3.jsonl"
candidate_phase2_path = r"c:\Dev\Vaelor\docs\data\phase2_candidates.jsonl"
report_phase2_path = r"c:\Dev\Vaelor\docs\data\phase2_ingestion_report.md"

OFF_STREAM_URL = "https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz"
TARGET_NEW_CANDIDATES = 386151  # 113,849 baseline + 386,151 candidates = 500,000 total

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

NON_FOOD_EXPLICIT_KEYWORDS = [
    "shampoo", "soap", "toothpaste", "lotion", "cosmetic", "cat food", "dog food", "pet food",
    "detergent", "cleaner", "supplement", "vitamin", "capsule", "tablet", "test", "dummy", "sample", "beauty", "face wash",
    "crema facial", "jabón", "jabon", "champú", "champu", "cosmético", "cosmetico", "gel de ducha",
    "suplemento", "vitamina", "shampooing", "savon", "dentifrice", "lotion corporelle", "body wash", "face cream", "hand cream",
    "zahnpasta", "duschgel", "seife"
]

FOOD_CREAM_EXCEPTIONS = [
    "ice cream", "cream cheese", "sour cream", "whipping cream", "heavy cream", "cream of wheat",
    "cream soda", "cream of mushroom", "cream of chicken", "cream of celery", "cream pie", "cream puff",
    "creme", "crème", "cream sauce", "creamy", "sour cream & onion", "sour cream and onion", "ice cream sandwich", "ice cream bar"
]

PREP_FAT_DESCRIPTORS = [
    "raw", "cooked", "roasted", "fried", "baked", "steamed", "grilled", "dried", "fermented",
    "whole", "skim", "low fat", "low-fat", "non fat", "non-fat", "reduced fat", "fat free", "fat-free",
    "skinless", "boneless", "bone in", "bone-in"
]

def normalize_stem(text):
    text = text.lower().strip()
    prep_found = []
    for p in PREP_FAT_DESCRIPTORS:
        if re.search(r'\b' + re.escape(p) + r'\b', text):
            prep_found.append(p.replace(" ", "_"))

    text_no_parentheses = re.sub(r'\(.*?\)', '', text).strip()
    clean_stem = re.sub(r'[^a-z0-9\s]', '', text_no_parentheses)
    clean_stem = re.sub(r'\s+', ' ', clean_stem).strip()

    if prep_found:
        clean_stem = clean_stem + " " + " ".join(sorted(set(prep_found)))
    return clean_stem

def is_non_food(name_low):
    for kw in NON_FOOD_EXPLICIT_KEYWORDS:
        if kw in name_low:
            return True
    if "cream" in name_low:
        if not any(exc in name_low for exc in FOOD_CREAM_EXCEPTIONS):
            if any(k in name_low for k in ["body", "hand", "face", "night", "sun", "skin", "eye", "wrinkle", "moisturizer"]):
                return True
    return False

def load_baseline():
    names = set()
    stems = set()
    ids = set()
    with open(baseline_v3_path, "r", encoding="utf-8") as f:
        for line in f:
            if not line.strip(): continue
            r = json.loads(line)
            ids.add(r["id"])
            n = r["food_name"].lower().strip()
            names.add(n)
            stem = normalize_stem(r["food_name"])
            if stem and len(stem) > 2:
                stems.add(stem)
    return ids, names, stems

def map_category(cats_str, name):
    text = (name + " " + str(cats_str or "")).lower()
    if any(k in text for k in ['huile', 'olio', 'olijfolie', 'aceite', 'pflanzenöl', 'pflanzenoel', ' oil', 'oil ', 'butter', 'ghee', 'lard', 'tallow', 'nut', 'seed', 'almond', 'walnut', 'cashew', 'peanut', 'olive']):
        return "Fats & Nuts"
    if any(k in text for k in ['chicken', 'beef', 'pork', 'lamb', 'fish', 'tuna', 'salmon', 'shrimp', 'egg', 'whey', 'protein', 'tofu', 'tempeh']):
        return "Protein"
    if any(k in text for k in ['milk', 'cheese', 'curd', 'yogurt', 'dahi', 'paneer', 'cream']):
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
        return float(val)
    except ValueError:
        return None

def process_off_row(row):
    code = (row.get('code') or row.get('url', '').split('/')[-1] or "").strip()
    if not code:
        return None, "missing_code"

    name_en = row.get('product_name_en') or row.get('product_name') or row.get('generic_name')
    if not name_en or len(name_en.strip()) < 2:
        return None, "missing_name"

    name = name_en.strip()
    brand = (row.get('brands') or "").strip()
    name_low = name.lower()

    if is_non_food(name_low):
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
    if fiber < 0: fiber = 0.0
    sugar = parse_num(row.get('sugars_100g')) or 0.0
    if sugar < 0: sugar = 0.0
    sodium_g = parse_num(row.get('sodium_100g')) or 0.0
    if sodium_g < 0: sodium_g = 0.0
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

    if serv_weight <= 0 or serv_weight > 2500:
        serv_weight = 100.0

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

def run_phase2_ingestion():
    print(f"Loading protected baseline v3 dataset from: {baseline_v3_path}", flush=True)
    baseline_ids, baseline_names, baseline_stems = load_baseline()
    print(f"Loaded {len(baseline_ids):,} protected baseline records (100% untouched)", flush=True)

    total_examined = 0
    total_valid = 0
    rejection_reasons = Counter()
    region_counts = Counter()
    category_counts = Counter()
    confidence_counts = Counter()

    candidate_ids = set()
    candidate_names = set()
    candidate_stems = set()
    matched_baseline_count = 0
    internal_duplicate_count = 0
    candidate_count = 0

    print(f"Targeting up to {TARGET_NEW_CANDIDATES:,} new candidates...", flush=True)
    print("Opening streaming connection to Open Food Facts bulk CSV dump...", flush=True)
    req = urllib.request.Request(OFF_STREAM_URL, headers={'User-Agent': 'Vaelor-FoodPipeline/2.0 (food-database-expansion@vaelor.app)'})

    os.makedirs(os.path.dirname(candidate_phase2_path), exist_ok=True)
    out_file = open(candidate_phase2_path, "w", encoding="utf-8")

    start_time = time.time()
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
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
                    cid = rec["id"]
                    cname_low = rec["food_name"].lower().strip()
                    cstem = normalize_stem(rec["food_name"])

                    # Check baseline collision
                    if cid in baseline_ids or cname_low in baseline_names or (cstem and cstem in baseline_stems and len(cstem) > 4):
                        matched_baseline_count += 1
                        continue

                    # Check internal candidate pool duplication
                    if cid in candidate_ids or cname_low in candidate_names or (cstem and cstem in candidate_stems and len(cstem) > 4):
                        internal_duplicate_count += 1
                        continue

                    # Accept candidate
                    candidate_ids.add(cid)
                    candidate_names.add(cname_low)
                    if cstem:
                        candidate_stems.add(cstem)

                    out_file.write(json.dumps(rec) + "\n")
                    candidate_count += 1

                    region_counts[rec["country_region"]] += 1
                    category_counts[rec["category"]] += 1
                    confidence_counts[rec["confidence"]] += 1

                    if candidate_count >= TARGET_NEW_CANDIDATES:
                        print(f"\n[TARGET REACHED] Reached target {TARGET_NEW_CANDIDATES:,} candidates!", flush=True)
                        break

                    if total_examined % 50000 == 0:
                        elapsed = time.time() - start_time
                        total_rejected = sum(rejection_reasons.values())
                        rate = total_examined / max(1, elapsed)
                        print(f"Examined: {total_examined:,} | Valid: {total_valid:,} | Rejected: {total_rejected:,} | Baseline Dupes: {matched_baseline_count:,} | Internal Dupes: {internal_duplicate_count:,} | New Candidates: {candidate_count:,} ({rate:.0f} rows/s)", flush=True)

    except Exception as e:
        print(f"\n[STREAM ERROR / EOF] Stream stopped: {e}", flush=True)
    finally:
        out_file.close()

    elapsed = time.time() - start_time
    file_size_bytes = os.path.getsize(candidate_phase2_path) if os.path.exists(candidate_phase2_path) else 0
    file_size_mb = file_size_bytes / (1024 * 1024)

    print("\n=== PHASE 2 CANDIDATE INGESTION COMPLETE ===", flush=True)
    print(f"Total Source Rows Examined: {total_examined:,}", flush=True)
    print(f"Total Valid Nutrition Records: {total_valid:,}", flush=True)
    print(f"Total Rejected Rows: {sum(rejection_reasons.values()):,}", flush=True)
    print(f"Baseline Collisions / Duplicates: {matched_baseline_count:,}", flush=True)
    print(f"Internal Candidate Duplicates: {internal_duplicate_count:,}", flush=True)
    print(f"Final New Candidates Generated: {candidate_count:,}", flush=True)
    print(f"Candidate File Size: {file_size_mb:.2f} MB ({file_size_bytes:,} bytes)", flush=True)
    print(f"Total Ingestion Time: {elapsed:.1f}s", flush=True)

    # Write Markdown Report
    with open(report_phase2_path, "w", encoding="utf-8") as f:
        f.write(f"""# Phase 2 Food Database Candidate Ingestion Report

> **Execution Date**: {time.strftime('%Y-%m-%d %H:%M:%S')}
> **Baseline Status**: 113,849 Protected Baseline Records (100% Intact & Untouched)
> **Output Candidate Dataset**: `docs/data/phase2_candidates.jsonl`

---

## 1. Pipeline Summary Statistics

| Metric | Count |
| :--- | :--- |
| **Total Source Rows Examined** | **{total_examined:,}** |
| **Total Valid Rows** | **{total_valid:,}** |
| **Total Rejected Rows** | **{sum(rejection_reasons.values()):,}** |
| **Baseline Collisions / Duplicates** | **{matched_baseline_count:,}** |
| **Internal Stream Duplicates** | **{internal_duplicate_count:,}** |
| **Final Genuinely-New Candidates** | **{candidate_count:,}** |
| **Candidate File Size** | **{file_size_mb:.2f} MB** |
| **Total Ingestion Duration** | **{elapsed:.1f}s** |

---

## 2. Row Rejection Reasons Breakdown

| Rejection Reason | Count | Description |
| :--- | :--- | :--- |
""")
        for reason, count in rejection_reasons.most_common():
            f.write(f"| `{reason}` | {count:,} | Filtered by nutrition quality or non-food classifier |\n")

        f.write(f"""
---

## 3. Geographic Region Distribution

| Geographic Region | Candidate Count | Percentage |
| :--- | :--- | :--- |
""")
        for reg, count in region_counts.most_common():
            pct = (count / max(1, candidate_count)) * 100
            f.write(f"| **{reg}** | {count:,} | {pct:.1f}% |\n")

        f.write(f"""
---

## 4. Macro Category Distribution

| Category | Candidate Count | Percentage |
| :--- | :--- | :--- |
""")
        for cat, count in category_counts.most_common():
            pct = (count / max(1, candidate_count)) * 100
            f.write(f"| **{cat}** | {count:,} | {pct:.1f}% |\n")

        f.write(f"""
---

## 5. Confidence Distribution

| Confidence Level | Candidate Count | Percentage |
| :--- | :--- | :--- |
""")
        for conf, count in confidence_counts.most_common():
            pct = (count / max(1, candidate_count)) * 100
            f.write(f"| **{conf}** | {count:,} | {pct:.1f}% |\n")

    print(f"Generated report at: {report_phase2_path}", flush=True)

if __name__ == "__main__":
    run_phase2_ingestion()
