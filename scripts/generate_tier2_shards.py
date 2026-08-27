#!/usr/bin/env python3
"""
generate_tier2_shards.py — Partitions Tier 2 Extended Database (~485,000 foods)
into efficient, on-demand token shards for Vaelor's Nutritional Intelligence.
"""

import json
import os
import re
import sys
from collections import defaultdict

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSONL_INPUT = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl")
SHARDS_DIR = os.path.join(REPO_ROOT, "src", "utils", "tier2")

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

def normalize_text(text):
    if not text: return ""
    text = text.lower()
    text = re.sub(r"['’‘`\-–—_]", "", text)
    text = re.sub(r"[.,/#!$%^&*;:{}=~()[\]]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text

def is_high_value_staple(food_name, category):
    name_lower = food_name.lower()
    words = re.findall(r'[a-z0-9]+', name_lower)
    return any(w in COMMON_STAPLE_KEYWORDS for w in words)

def get_shard_keys(norm_name):
    words = norm_name.split()
    keys = set()
    for w in words:
        clean_w = re.sub(r'[^a-z0-9]', '', w)
        if len(clean_w) >= 2:
            keys.add(clean_w[:2])
        elif len(clean_w) == 1:
            keys.add(clean_w)
    if not keys:
        keys.add("_other")
    return keys

def generate_shards():
    os.makedirs(SHARDS_DIR, exist_ok=True)
    tier1_ids = set()
    all_records = []
    
    gz_path = JSONL_INPUT + ".gz" if not os.path.exists(JSONL_INPUT) else JSONL_INPUT
    if gz_path.endswith(".gz"):
        import gzip
        open_fn = lambda: gzip.open(gz_path, "rt", encoding="utf-8")
    else:
        open_fn = lambda: open(gz_path, "r", encoding="utf-8")

    with open_fn() as f:
        for line in f:
            if line.strip():
                all_records.append(json.loads(line))
                
    total_count = len(all_records)
    print(f"Total canonical records loaded: {total_count:,}")
    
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
    
    # Group by first 2 chars of normalized name for primary shard, plus secondary word prefixes
    # To keep storage compact, each record belongs to its primary prefix shard (e.g. "subway veggie" -> "su")
    # For secondary tokens, we build a compact index mapping secondary prefixes to shard names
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
        serv_g = round(float(r.get("serving_weight_g", 100.0)), 1)
        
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
