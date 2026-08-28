#!/usr/bin/env python3
"""
generate_tier2_shards.py — Partitions Tier 2 Extended Database (473,335 foods)
into efficient, on-demand token shards for Vaelor's Nutritional Intelligence.
Enforces validation gate and quarantine candidate exclusion.
"""

import json
import os
import re
import sys
import gzip
from collections import defaultdict

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSONL_INPUT = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl")
QUARANTINE_INPUT = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
SHARDS_DIR = os.path.join(REPO_ROOT, "src", "utils", "tier2")

TIER1_TARGET_SIZE = 15000
EXPECTED_QUARANTINE_COUNT = 11664
EXPECTED_PRODUCTION_COUNT = 488335
EXPECTED_TIER2_COUNT = 473335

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

def normalize_text(text):
    if not text: return ""
    text = text.lower()
    text = re.sub(r"['’‘`]", "", text)
    text = re.sub(r"[-–—_.,/#!$%^&*;:{}=~()[\]]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text

def is_high_value_staple(food_name, category):
    name_lower = food_name.lower()
    words = re.findall(r'[a-z0-9]+', name_lower)
    return any(w in COMMON_STAPLE_KEYWORDS for w in words)

def generate_shards():
    os.makedirs(SHARDS_DIR, exist_ok=True)
    
    # 1. Load quarantine IDs
    quarantine_ids = set()
    if os.path.exists(QUARANTINE_INPUT):
        with open(QUARANTINE_INPUT, "r", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    quarantine_ids.add(json.loads(line)["id"])
        print(f"Loaded {len(quarantine_ids):,} quarantine IDs from {QUARANTINE_INPUT}")
    else:
        print(f"WARNING: Quarantine input not found at {QUARANTINE_INPUT}")

    assert len(quarantine_ids) == EXPECTED_QUARANTINE_COUNT, f"Expected {EXPECTED_QUARANTINE_COUNT} quarantine IDs, got {len(quarantine_ids)}"

    tier1_ids = set()
    all_records = []
    quarantined_filtered = 0
    
    gz_path = JSONL_INPUT + ".gz" if not os.path.exists(JSONL_INPUT) else JSONL_INPUT
    if gz_path.endswith(".gz"):
        open_fn = lambda: gzip.open(gz_path, "rt", encoding="utf-8")
    else:
        open_fn = lambda: open(gz_path, "r", encoding="utf-8")

    with open_fn() as f:
        for line in f:
            if line.strip():
                r = json.loads(line)
                doc_id = r.get("id")
                if doc_id in quarantine_ids:
                    quarantined_filtered += 1
                    continue
                all_records.append(r)
                
    total_count = len(all_records)
    print(f"Total production-eligible records loaded: {total_count:,} (Quarantined filtered: {quarantined_filtered:,})")
    assert quarantined_filtered == EXPECTED_QUARANTINE_COUNT, f"Expected {EXPECTED_QUARANTINE_COUNT} filtered, got {quarantined_filtered}"
    assert total_count == EXPECTED_PRODUCTION_COUNT, f"Expected {EXPECTED_PRODUCTION_COUNT} production records, got {total_count}"
    
    # 1. Mandatory Tier 1 Sources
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
            tier1_ids.add(doc_id)
            
    # 2. Add high-value staples to Tier 1
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id in tier1_ids: continue
        name = item.get("food_name", "")
        cat = item.get("category", "")
        if len(tier1_ids) < TIER1_TARGET_SIZE and is_high_value_staple(name, cat):
            tier1_ids.add(doc_id)
            
    # 3. Add OFF curated to Tier 1
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id in tier1_ids: continue
        if len(tier1_ids) < TIER1_TARGET_SIZE and item.get("source_name") == "Open Food Facts":
            tier1_ids.add(doc_id)
            
    tier2_records = [item for item in all_records if item.get("id", "") not in tier1_ids]
    print(f"Tier 1 core records: {len(tier1_ids):,}")
    print(f"Tier 2 extended records to shard: {len(tier2_records):,}")
    assert len(tier1_ids) == TIER1_TARGET_SIZE, f"Expected {TIER1_TARGET_SIZE} Tier 1 records, got {len(tier1_ids)}"
    assert len(tier2_records) == EXPECTED_TIER2_COUNT, f"Expected {EXPECTED_TIER2_COUNT} Tier 2 records, got {len(tier2_records)}"
    
    primary_shards = defaultdict(list)
    
    for r in tier2_records:
        name = r.get("food_name", "")
        norm = normalize_text(name)
        clean_norm = re.sub(r'[^a-z0-9]', '', norm)
        p = clean_norm[:2] if len(clean_norm) >= 2 else (clean_norm if clean_norm else "_other")
        
        cal = round(float(r.get("calories", 0.0)), 1)
        pro = round(float(r.get("protein_g", 0.0)), 1)
        carb = round(float(r.get("carbohydrates_g", 0.0)), 1)
        fat = round(float(r.get("fat_g", 0.0)), 1)
        cat = r.get("category", "General")
        raw_serv = float(r.get("serving_weight_g", 100.0) or 100.0)
        serv_g = round(raw_serv if raw_serv > 0 else 100.0, 1)
        
        # Tuple format: [name, cal, pro, carb, fat, category, serving_g]
        primary_shards[p].append([name, cal, pro, carb, fat, cat, serv_g])
        
    print(f"Created {len(primary_shards)} primary prefix shards.")
    
    # Write shard files
    shard_registry = {}
    
    # Clean old shards in dir
    for f in os.listdir(SHARDS_DIR):
        if f.endswith(".ts"):
            os.remove(os.path.join(SHARDS_DIR, f))
            
    for p, tuples in primary_shards.items():
        safe_p = re.sub(r'[^a-zA-Z0-9_]', '_', p)
        filename = f"shard_{safe_p}.ts"
        filepath = os.path.join(SHARDS_DIR, filename)
        
        json_str = json.dumps(tuples, separators=(',', ':'), ensure_ascii=False)
        escaped_json = json_str.replace('\\', '\\\\').replace('`', '\\`').replace('$', '\\$')
        
        ts_code = f"""import {{ NIFood }} from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`{escaped_json}`);

export const SHARD: NIFood[] = RAW.map(t => ({{
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}}));
"""
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(ts_code)
            
        shard_registry[p] = safe_p
        
    # Write index / loader module `src/utils/tier2/index.ts`
    loader_filepath = os.path.join(SHARDS_DIR, "index.ts")
    
    # Create static lazy dynamic import map for all shards
    import_branches = []
    for p, safe_p in sorted(shard_registry.items()):
        import_branches.append(f'    case "{p}": return (await import("./shard_{safe_p}")).SHARD;')
        
    loader_ts = f"""// AUTO-GENERATED TIER 2 ON-DEMAND DISK SHARD LOADER
// Total shards: {len(shard_registry)}
import {{ NIFood }} from "../../types";

const SHARD_CACHE = new Map<string, NIFood[]>();

export async function loadTier2Shard(prefix: string): Promise<NIFood[]> {{
  const key = prefix.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 2);
  if (!key) return [];
  
  if (SHARD_CACHE.has(key)) {{
    return SHARD_CACHE.get(key)!;
  }}
  
  let foods: NIFood[] = [];
  try {{
    foods = await loadShardByPrefix(key);
    SHARD_CACHE.set(key, foods);
  }} catch (err) {{
    console.warn("Could not load Tier 2 shard for prefix:", key);
  }}
  
  return foods;
}}

async function loadShardByPrefix(prefix: string): Promise<NIFood[]> {{
  switch (prefix) {{
{chr(10).join(import_branches)}
    default:
      return [];
  }}
}}
"""
    with open(loader_filepath, "w", encoding="utf-8") as f:
        f.write(loader_ts)
        
    print(f"Generated {len(shard_registry)} shards and loader at {loader_filepath}!")

if __name__ == "__main__":
    generate_shards()
