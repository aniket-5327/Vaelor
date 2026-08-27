#!/usr/bin/env python3
"""
generate_tiered_databases.py — Generates Tier 1 Core (~15,000 foods) and Tier 2 Extended (~485,000 foods)
from docs/data/canonical_food_database_v4.jsonl for Vaelor's Nutritional Intelligence.
"""

import json
import os
import sys
import re

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSONL_INPUT = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl")
CORE_OUTPUT_TS = os.path.join(REPO_ROOT, "src", "utils", "niCoreDatabase.generated.ts")
EXTENDED_OUTPUT_TS = os.path.join(REPO_ROOT, "src", "utils", "niExtendedDatabase.generated.ts")

TIER1_TARGET_SIZE = 15000

COMMON_STAPLE_KEYWORDS = {
    "rice", "bread", "milk", "egg", "chicken", "beef", "pork", "salmon", "tuna", "fish",
    "oats", "oatmeal", "whey", "protein", "banana", "apple", "potato", "tomato", "onion",
    "spinach", "cheese", "yogurt", "curd", "dahi", "paneer", "pasta", "spaghetti", "oil",
    "olive oil", "butter", "ghee", "peanut butter", "almond", "lentil", "dal", "beans",
    "tofu", "broccoli", "avocado", "turkey", "steak", "burger", "pizza", "coffee", "tea",
    "orange", "strawberry", "blueberry", "carrot", "cucumber", "lettuce", "garlic", "ginger",
    "honey", "protein bar", "chickpeas", "chana", "flour", "roti", "chapati", "paratha",
    "biryani", "noodles", "corn", "peas", "mushroom", "cottage cheese", "greek yogurt"
}

def is_high_value_staple(food_name, category):
    name_lower = food_name.lower()
    words = re.findall(r'[a-z0-9]+', name_lower)
    return any(w in COMMON_STAPLE_KEYWORDS for w in words)

def generate_tiered_databases():
    print(f"Reading {JSONL_INPUT}...")
    
    tier1_records = []
    tier2_records = []
    
    tier1_ids = set()
    
    all_records = []
    with open(JSONL_INPUT, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                all_records.append(json.loads(line))
                
    total_count = len(all_records)
    print(f"Total canonical records loaded: {total_count:,}")
    
    # 1. Mandatory Tier 1 Sources (Vaelor Native, ICMR-NIN, USDA Foundation, USDA SR Legacy)
    for item in all_records:
        src = item.get("source_name", "")
        cat = item.get("category", "")
        doc_id = item.get("id", "")
        
        is_core_source = src in [
            "Vaelor Native",
            "ICMR-NIN IFCT 2017",
            "ICMR-NIN NVIF",
            "USDA Foundation",
            "USDA SR Legacy"
        ] or cat.lower() == "indian"
        
        if is_core_source and doc_id not in tier1_ids:
            tier1_records.append(item)
            tier1_ids.add(doc_id)
            
    print(f"Tier 1 baseline core source records: {len(tier1_records):,}")
    
    # 2. Add high-value common whole foods and fitness staples from remaining records
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id in tier1_ids:
            continue
            
        name = item.get("food_name", "")
        cat = item.get("category", "")
        
        # Only add clean high-value foods
        if len(tier1_records) < TIER1_TARGET_SIZE:
            if is_high_value_staple(name, cat):
                tier1_records.append(item)
                tier1_ids.add(doc_id)
                
    # 3. If still under target, fill with high-confidence Open Food Facts curated foods
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id in tier1_ids:
            continue
            
        if len(tier1_records) < TIER1_TARGET_SIZE:
            if item.get("source_name") == "Open Food Facts":
                tier1_records.append(item)
                tier1_ids.add(doc_id)

    # 4. Assign all remaining to Tier 2
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id not in tier1_ids:
            tier2_records.append(item)
            
    print(f"Final Tier 1 (Core) record count: {len(tier1_records):,}")
    print(f"Final Tier 2 (Extended) record count: {len(tier2_records):,}")
    print(f"Sum verified: {len(tier1_records) + len(tier2_records):,} == {total_count:,}")
    
    assert len(tier1_records) + len(tier2_records) == total_count, "Record count mismatch!"
    
    def write_ts_database(records, out_path, const_name):
        print(f"Generating optimized compact TypeScript module for {const_name} ({len(records):,} records) at {out_path}...")
        tuples = []
        for r in records:
            name = r.get("food_name", "")
            cal = round(float(r.get("calories", 0.0)), 1)
            pro = round(float(r.get("protein_g", 0.0)), 1)
            carb = round(float(r.get("carbohydrates_g", 0.0)), 1)
            fat = round(float(r.get("fat_g", 0.0)), 1)
            cat = r.get("category", "General")
            serv_g = round(float(r.get("serving_weight_g", 100.0)), 1)
            
            # Format: [name, cal, pro, carb, fat, category, gramsPerServing]
            tuples.append([name, cal, pro, carb, fat, cat, serv_g])
            
        json_str = json.dumps(tuples, separators=(',', ':'), ensure_ascii=False)
        escaped_json = json_str.replace('\\', '\\\\').replace('`', '\\`').replace('$', '\\$')
        
        ts_code = f"""// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY.
// Generated from canonical_food_database_v4.jsonl.
// Total records: {len(records):,}

import {{ NIFood }} from "../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW_DATA: RawTuple[] = JSON.parse(`{escaped_json}`);

export const {const_name}: NIFood[] = RAW_DATA.map((t) => ({{
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}}));
"""
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(ts_code)
            
        size_mb = os.path.getsize(out_path) / (1024 * 1024)
        print(f"Generated {out_path} ({size_mb:.2f} MB)")

    write_ts_database(tier1_records, CORE_OUTPUT_TS, "NI_CORE_DATABASE_GENERATED")
    write_ts_database(tier2_records, EXTENDED_OUTPUT_TS, "NI_EXTENDED_DATABASE_GENERATED")
    print("Tiered database generation completed successfully!\n")

if __name__ == "__main__":
    generate_tiered_databases()
