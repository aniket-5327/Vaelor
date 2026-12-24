#!/usr/bin/env python3
"""
generate_tiered_databases.py — Generates Tier 1 Core (15,000 foods) and Tier 2 Extended (473,335 foods)
from docs/data/canonical_food_database_v4.jsonl.gz for Vaelor's Nutritional Intelligence.
Enforces validation gate and quarantine candidate exclusion.
"""

import json
import os
import sys
import re
import gzip
import shutil
import argparse
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from food_db_checks import extract_piece_weight_g, load_all_exclusion_ids

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSONL_INPUT = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl")
QUARANTINE_INPUT = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
PRUNE_MANIFEST_INPUT = os.path.join(REPO_ROOT, "docs", "data", "food_prune_exclusions_manifest.jsonl")
PROVENANCE_HOLD_MANIFEST_INPUT = os.path.join(REPO_ROOT, "docs", "data", "provenance_hold_manifest.jsonl")
CORE_OUTPUT_TS = os.path.join(REPO_ROOT, "src", "utils", "niCoreDatabase.generated.ts")
TOKEN_SHARDS_OUTPUT_TS = os.path.join(REPO_ROOT, "src", "utils", "tier2TokenShards.generated.ts")
ALIASES_OUTPUT_TS = os.path.join(REPO_ROOT, "src", "utils", "foodAliases.generated.ts")
INDIAN_FOODS_OUTPUT_TS = os.path.join(REPO_ROOT, "src", "utils", "indianFoods.generated.ts")
SHARDS_DIR = os.path.join(REPO_ROOT, "src", "utils", "tier2")

# Staging and backup locations for genuinely atomic and failure-safe generation
STAGING_CORE_OUTPUT_TS = CORE_OUTPUT_TS + ".staging_tmp"
STAGING_TOKEN_SHARDS_OUTPUT_TS = TOKEN_SHARDS_OUTPUT_TS + ".staging_tmp"
STAGING_ALIASES_OUTPUT_TS = ALIASES_OUTPUT_TS + ".staging_tmp"
STAGING_INDIAN_FOODS_OUTPUT_TS = INDIAN_FOODS_OUTPUT_TS + ".staging_tmp"
STAGING_SHARDS_DIR = os.path.join(REPO_ROOT, "src", "utils", "tier2_staging_tmp")
BACKUP_SHARDS_DIR = os.path.join(REPO_ROOT, "src", "utils", "tier2_backup_prev")

AUTHORITATIVE_ALIAS_SOURCES = {
    "ICMR-NIN IFCT 2017",
    "ICMR-NIN NVIF",
    "INDB 2024 (Anuvaad / NIN)",
    "Vaelor Native",
}

INDEX_STOPWORDS = {
    "and", "with", "for", "the", "from", "pack", "gms", "pcs", "net", "veg", "non",
    "free", "low", "high", "pure", "fresh", "natural", "classic", "special", "mix",
    "dairy", "food", "foods", "organic", "original", "premium", "super", "gold", "rich",
    "real", "best", "fine", "good", "home", "style", "homemade", "brand", "tasty",
    "yummy", "delicious", "small", "large", "medium", "mini", "mega", "pouch", "bottle",
    "can", "box", "jar", "tin", "india", "indian", "made", "only", "plus", "extra",
}

MAX_INDEXED_SHARDS_PER_TOKEN = 16

_COLLECTION_PLACE_RE = re.compile(
    r"^(?:place of collection\b|(?:mumbai|goa|vizag|chennai|kochi|kolkata|mandapam|bengaluru|bangaluru)"
    r"(?:\s*(?:,|and)\s*(?:mumbai|goa|vizag|chennai|kochi|kolkata|mandapam|bengaluru|bangaluru))*$)"
)

_IFCT_CORRUPTED_ALIAS_RULES = (
    ("wheat flour", {"oat", "oat unno lota ghaun no lot"}),
    ("bitter gourd", {"lauki", "doodhi", "dudhi", "ghiya"}),
    ("rajmah", {"arhar dal", "toor dal", "tuar dal", "pigeon pea"}),
    ("garlic", {"ajwain", "ajwain seeds"}),
    ("ground nut", {"til", "black sesame", "gingelly"}),
    ("mustard seeds", {"til", "brown sesame", "gingelly"}),
    ("linseeds", {"til", "gingelly seeds", "white sesame"}),
    ("agathi leaves", {"spinach"}),
    ("lassi (plain, unsweetened)", {"lassi sweet"}),
    ("mayonnaise (regular)", {"mayonnaise light eggless"}),
    ("dark chocolate (70%)", {"dark chocolate 85", "dark chocolate 95"}),
    ("kathi roll (chicken breast, wheat)", {"kathi roll paneer wheat", "panner"}),
    ("spring roll (veg, fried)", {"spring roll chicken fried"}),
    ("manchow soup (veg)", {"manchow soup chicken"}),
    ("hot and sour soup (veg)", {"hot and sour soup chicken"}),
)

_AUTHORITATIVE_ALIAS_ADDITIONS = {
    "colocasia": ["arbi"],
}


def sanitize_authoritative_aliases(food_name: str, raw_aliases) -> list:
    """Clean and filter authoritative source aliases, stripping verified IFCT/USDA/Native collisions."""
    if isinstance(raw_aliases, str):
        raw_aliases = [raw_aliases]
    elif not isinstance(raw_aliases, list):
        raw_aliases = []

    fname_low = (food_name or "").strip().lower()
    nf = normalize_text(food_name)
    cf = re.sub(r"[^a-z0-9]", "", nf)
    has_collection_meta = any(
        isinstance(a, str) and "place of collection" in a.lower() for a in raw_aliases
    )

    blocked = set()
    for prefix, bad_set in _IFCT_CORRUPTED_ALIAS_RULES:
        if prefix in fname_low:
            blocked.update(bad_set)

    extra = _AUTHORITATIVE_ALIAS_ADDITIONS.get(fname_low, [])
    cleaned = []
    seen = set()
    for a in list(raw_aliases) + extra:
        if not isinstance(a, str):
            continue
        na = normalize_text(a)
        ca = re.sub(r"[^a-z0-9]", "", na)
        if len(na) < 2 or na in nf or (ca and ca in cf) or na in seen:
            continue
        if "includes foods for usdas food distribution program" in na:
            continue
        if has_collection_meta and _COLLECTION_PLACE_RE.match(na):
            continue
        if na in blocked:
            continue
        seen.add(na)
        cleaned.append(na)
    return cleaned


def fnv1a_32(text: str) -> int:
    h = 0x811C9DC5
    for b in text.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h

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
    text = re.sub(r"['’‘`]", "", text)
    text = re.sub(r"[-–—_.,/#!$%^&*;:{}=~()[\]]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text

def is_high_value_staple(food_name, category):
    name_lower = food_name.lower()
    words = re.findall(r'[a-z0-9]+', name_lower)
    return any(w in COMMON_STAPLE_KEYWORDS for w in words)

def generate_tiered_databases(
    simulate_failure: str = None,
    limit: int = None,
    ignore_prune_manifest: bool = False,
    indexes_only: bool = False,
    ignore_provenance_hold: bool = False,
):
    # 0. Clean any stale staging/backup artifacts from prior runs
    for tmp_path in (
        STAGING_CORE_OUTPUT_TS,
        STAGING_TOKEN_SHARDS_OUTPUT_TS,
        STAGING_ALIASES_OUTPUT_TS,
        STAGING_INDIAN_FOODS_OUTPUT_TS,
    ):
        if os.path.exists(tmp_path):
            try: os.remove(tmp_path)
            except Exception: pass
    if os.path.exists(STAGING_SHARDS_DIR):
        try: shutil.rmtree(STAGING_SHARDS_DIR, ignore_errors=True)
        except Exception: pass
    if os.path.exists(BACKUP_SHARDS_DIR):
        try: shutil.rmtree(BACKUP_SHARDS_DIR, ignore_errors=True)
        except Exception: pass

    # 1. Load quarantine, reversible prune, and reversible provenance-hold exclusion IDs dynamically
    prune_path = None if ignore_prune_manifest else PRUNE_MANIFEST_INPUT
    hold_path = None if ignore_provenance_hold else PROVENANCE_HOLD_MANIFEST_INPUT
    quarantine_ids, prune_ids, hold_ids, all_excluded_ids = load_all_exclusion_ids(
        QUARANTINE_INPUT, prune_manifest_path=prune_path, provenance_hold_path=hold_path
    )
    print(
        f"Loaded {len(quarantine_ids):,} quarantine IDs + {len(prune_ids):,} prune exclusions + "
        f"{len(hold_ids):,} provenance holds ({len(all_excluded_ids):,} total excluded)"
    )

    # 2. Determine input path and load canonical records
    gz_path = JSONL_INPUT + ".gz" if not os.path.exists(JSONL_INPUT) else JSONL_INPUT
    if gz_path.endswith(".gz"):
        open_fn = lambda: gzip.open(gz_path, "rt", encoding="utf-8")
    else:
        open_fn = lambda: open(gz_path, "r", encoding="utf-8")

    print(f"Reading {gz_path}...")
    
    canonical_ids = set()
    tier1_records = []
    tier2_records = []
    tier1_ids = set()
    tier2_ids = set()
    all_records = []
    quarantined_filtered = 0
    pruned_filtered = 0
    held_filtered = 0
    total_canonical = 0

    with open_fn() as f:
        for line in f:
            if line.strip():
                total_canonical += 1
                r = json.loads(line)
                doc_id = r.get("id")
                assert doc_id, f"Missing id in record at line {total_canonical}"
                assert doc_id not in canonical_ids, f"Duplicate ID in canonical database: {doc_id}"
                canonical_ids.add(doc_id)

                if doc_id in quarantine_ids:
                    quarantined_filtered += 1
                    continue
                if doc_id in prune_ids:
                    pruned_filtered += 1
                    continue
                if doc_id in hold_ids:
                    held_filtered += 1
                    continue
                all_records.append(r)
                if limit and len(all_records) >= limit:
                    break
                
    total_count = len(all_records)
    print(f"Total Canonical Records : {total_canonical:,}")
    print(f"Quarantined Excluded    : {quarantined_filtered:,}")
    print(f"Prune Manifest Excluded : {pruned_filtered:,}")
    print(f"Provenance Hold Excluded: {held_filtered:,}")
    print(f"Production Eligible     : {total_count:,}")

    if not limit:
        assert quarantined_filtered == len(quarantine_ids), (
            f"Quarantine set discrepancy: {len(quarantine_ids)} IDs in quarantine file, but only {quarantined_filtered} matched in canonical"
        )
        assert pruned_filtered == len(prune_ids), (
            f"Prune manifest discrepancy: {len(prune_ids)} IDs in manifest, but only {pruned_filtered} matched in canonical"
        )
        assert held_filtered == len(hold_ids), (
            f"Provenance hold discrepancy: {len(hold_ids)} IDs in hold manifest, but only {held_filtered} matched in canonical"
        )
        assert total_count == (total_canonical - len(all_excluded_ids)), (
            f"Production count mismatch: {total_count} != {total_canonical} - {len(all_excluded_ids)}"
        )
    
    # 1. Mandatory Tier 1 Sources (Vaelor Native, ICMR-NIN, USDA Foundation, USDA SR Legacy)
    tier1_cap = (total_count // 2) if limit else TIER1_TARGET_SIZE
    for item in all_records:
        src = item.get("source_name", "")
        cat = item.get("category", "")
        doc_id = item.get("id", "")
        
        is_core_source = src in [
            "Vaelor Native",
            "ICMR-NIN IFCT 2017",
            "ICMR-NIN NVIF",
            "USDA Foundation",
            "USDA SR Legacy",
            "USDA FNDDS"
        ] or cat.lower() == "indian"
        
        if is_core_source and doc_id not in tier1_ids and len(tier1_records) < tier1_cap:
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
        
        if len(tier1_records) < tier1_cap:
            if is_high_value_staple(name, cat):
                tier1_records.append(item)
                tier1_ids.add(doc_id)
                
    # 3. If still under target, fill with high-confidence Open Food Facts curated foods
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id in tier1_ids:
            continue
            
        if len(tier1_records) < tier1_cap:
            if item.get("source_name") == "Open Food Facts":
                tier1_records.append(item)
                tier1_ids.add(doc_id)

    # 4. Assign all remaining to Tier 2
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id not in tier1_ids:
            tier2_records.append(item)
            tier2_ids.add(doc_id)
            
    print(f"Final Tier 1 (Core) record count    : {len(tier1_records):,}")
    print(f"Final Tier 2 (Extended) record count: {len(tier2_records):,}")
    print(f"Sum verified: {len(tier1_records) + len(tier2_records):,} == {total_count:,}")
    
    expected_tier1 = min(tier1_cap, total_count)
    expected_tier2 = total_count - expected_tier1

    assert len(tier1_records) == expected_tier1, f"Expected {expected_tier1} Tier 1 records, got {len(tier1_records)}"
    assert len(tier2_records) == expected_tier2, f"Expected {expected_tier2} Tier 2 records, got {len(tier2_records)}"
    assert len(tier1_records) + len(tier2_records) == total_count, "Record count mismatch!"
    assert tier1_ids.isdisjoint(tier2_ids), "CRITICAL: Cross-tier duplicate IDs detected!"

    try:
        if not indexes_only:
            # 5. Write Tier 1 Core Database module to staging
            print(f"\nStaging Tier 1 Core TypeScript module at {STAGING_CORE_OUTPUT_TS}...")
        tier1_tuples = []
        for r in tier1_records:
            name = r.get("food_name", "")
            cal = round(float(r.get("calories", 0.0)), 1)
            pro = round(float(r.get("protein_g", 0.0)), 1)
            carb = round(float(r.get("carbohydrates_g", 0.0)), 1)
            fat = round(float(r.get("fat_g", 0.0)), 1)
            cat = r.get("category", "General")
            raw_serv = float(r.get("serving_weight_g", 100.0) or 100.0)
            serv_g = round(raw_serv if raw_serv > 0 else 100.0, 1)
            piece_g = extract_piece_weight_g(r)
            if piece_g is not None:
                tier1_tuples.append([name, cal, pro, carb, fat, cat, serv_g, piece_g])
            else:
                tier1_tuples.append([name, cal, pro, carb, fat, cat, serv_g])
            
        tier1_json = json.dumps(tier1_tuples, separators=(',', ':'), ensure_ascii=False)
        tier1_escaped = tier1_json.replace('\\', '\\\\').replace('`', '\\`').replace('$', '\\$')
        
        tier1_ts = f"""// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY.
// Generated from canonical_food_database_v4.jsonl.gz (Filtered for quarantine exclusions).
// Total records: {len(tier1_records):,}

import {{ NIFood }} from "../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW_DATA: RawTuple[] = JSON.parse(`{tier1_escaped}`);

export const NI_CORE_DATABASE_GENERATED: NIFood[] = RAW_DATA.map((t) => {{
  const food: NIFood = {{
    name: t[0],
    cal: t[1],
    pro: t[2],
    carb: t[3],
    fat: t[4],
    category: t[5],
    gramsPerServing: t[6]
  }};
  if (t[7] !== undefined && t[7] > 0) {{
    food.gramsPerPiece = t[7];
  }}
  return food;
}});
"""
        if not indexes_only:
            with open(STAGING_CORE_OUTPUT_TS, "w", encoding="utf-8") as f:
                f.write(tier1_ts)
            
        if not indexes_only:
            size_mb = os.path.getsize(STAGING_CORE_OUTPUT_TS) / (1024 * 1024)
            print(f"Staged Tier 1 at {STAGING_CORE_OUTPUT_TS} ({size_mb:.2f} MB)")

            # 6. Generate Tier 2 Shards & Index in staging directory
            print(f"\nPartitioning Tier 2 into prefix shards in staging directory {STAGING_SHARDS_DIR}...")
            os.makedirs(STAGING_SHARDS_DIR, exist_ok=True)
        
        primary_shards = defaultdict(list)
        token_shard_weights = defaultdict(lambda: defaultdict(int))
        for r in tier2_records:
            name = r.get("food_name", "")
            norm = normalize_text(name)
            clean_norm = re.sub(r'[^a-z0-9]', '', norm)
            p = clean_norm[:2] if len(clean_norm) >= 2 else (clean_norm if clean_norm else "_other")

            # Index India Tier 2 product/brand tokens for cross-shard noun routing
            if r.get("country_region") in ("India", "IN") and p != "_other":
                prod_norm = normalize_text(name.split(" - ", 1)[1]) if " - " in name else norm
                prod_tokens = set(re.findall(r"[a-z0-9]+", prod_norm))
                for tok in set(re.findall(r"[a-z0-9]+", norm)):
                    if len(tok) < 3 or tok.isdigit() or tok in INDEX_STOPWORDS:
                        continue
                    weight = 3 if (tok in prod_tokens and tok[:2] != p) else 1
                    token_shard_weights[tok][p] += weight

            if indexes_only:
                continue
            
            cal = round(float(r.get("calories", 0.0)), 1)
            pro = round(float(r.get("protein_g", 0.0)), 1)
            carb = round(float(r.get("carbohydrates_g", 0.0)), 1)
            fat = round(float(r.get("fat_g", 0.0)), 1)
            cat = r.get("category", "General")
            raw_serv = float(r.get("serving_weight_g", 100.0) or 100.0)
            serv_g = round(raw_serv if raw_serv > 0 else 100.0, 1)
            piece_g = extract_piece_weight_g(r)
            if piece_g is not None:
                primary_shards[p].append([name, cal, pro, carb, fat, cat, serv_g, piece_g])
            else:
                primary_shards[p].append([name, cal, pro, carb, fat, cat, serv_g])

        shard_registry = {}
        total_shard_records = 0
        shards_written = 0

        if not indexes_only:
            for p, tuples in primary_shards.items():
                assert len(tuples) > 0, f"Empty shard generated for prefix '{p}'"
                safe_p = re.sub(r'[^a-zA-Z0-9_]', '_', p)
                filename = f"shard_{safe_p}.ts"
                filepath = os.path.join(STAGING_SHARDS_DIR, filename)
                
                json_str = json.dumps(tuples, separators=(',', ':'), ensure_ascii=False)
                escaped_json = json_str.replace('\\', '\\\\').replace('`', '\\`').replace('$', '\\$')
                
                ts_code = f"""import {{ NIFood }} from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`{escaped_json}`);

export const SHARD: NIFood[] = RAW.map(t => {{
  const food: NIFood = {{
    name: t[0],
    cal: t[1],
    pro: t[2],
    carb: t[3],
    fat: t[4],
    category: t[5],
    gramsPerServing: t[6]
  }};
  if (t[7] !== undefined && t[7] > 0) {{
    food.gramsPerPiece = t[7];
  }}
  return food;
}});
"""
                with open(filepath, "w", encoding="utf-8") as f:
                    f.write(ts_code)
                    
                shard_registry[p] = safe_p
                total_shard_records += len(tuples)
                shards_written += 1

                if simulate_failure == "staging" and shards_written >= (2 if limit else 50):
                    raise RuntimeError(f"Simulated failure during shard generation staging phase after writing {shards_written} shards.")

            assert total_shard_records == len(tier2_records), (
                f"Shard record count mismatch: {total_shard_records} != {len(tier2_records)}"
            )

            # Write loader index to staging (src/utils/tier2_staging_tmp/index.ts)
            loader_filepath = os.path.join(STAGING_SHARDS_DIR, "index.ts")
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

        # 6b. Stage compact search side-indexes (India token->shard routing, authoritative aliases, India origin hashes)
        token_shard_map = {}
        for tok, shard_counts in sorted(token_shard_weights.items()):
            ranked = sorted(shard_counts.items(), key=lambda kv: (-kv[1], kv[0]))
            shards_top = [s for s, _ in ranked[:MAX_INDEXED_SHARDS_PER_TOKEN]]
            if len(shards_top) == 1 and shards_top[0] == tok[:2]:
                continue
            token_shard_map[tok] = shards_top

        token_shards_json = json.dumps(token_shard_map, separators=(",", ":"), ensure_ascii=False)
        token_shards_ts = f"""// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY.
// India Tier 2 token-to-shard inverted index ({len(token_shard_map):,} tokens, max {MAX_INDEXED_SHARDS_PER_TOKEN} shards/token).
export const TIER2_TOKEN_SHARDS: Record<string, string[]> = {token_shards_json};
"""
        with open(STAGING_TOKEN_SHARDS_OUTPUT_TS, "w", encoding="utf-8") as f:
            f.write(token_shards_ts)

        authoritative_aliases = {}
        for r in all_records:
            if r.get("source_name", "") not in AUTHORITATIVE_ALIAS_SOURCES:
                continue
            fname = r.get("food_name", "")
            cleaned = sanitize_authoritative_aliases(fname, r.get("aliases") or [])
            if cleaned:
                authoritative_aliases[fname] = cleaned

        aliases_json = json.dumps(authoritative_aliases, separators=(",", ":"), ensure_ascii=False)
        aliases_ts = f"""// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY.
// Authoritative runtime aliases ({len(authoritative_aliases):,} IFCT/INDB/Vaelor Native records; excludes OFF bulk noise).
export const FOOD_ALIASES_MAP: Record<string, string[]> = {aliases_json};
"""
        with open(STAGING_ALIASES_OUTPUT_TS, "w", encoding="utf-8") as f:
            f.write(aliases_ts)

        indian_hashes = sorted({
            fnv1a_32(normalize_text(r.get("food_name", "")))
            for r in all_records
            if r.get("country_region") in ("India", "IN") and normalize_text(r.get("food_name", ""))
        })
        indian_hashes_json = json.dumps(indian_hashes, separators=(",", ":"))
        indian_foods_ts = f"""// AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY.
// FNV-1a 32-bit hashes of normalized India-eligible food names ({len(indian_hashes):,} unique hashes).
export const INDIAN_FOOD_HASHES = new Set<number>({indian_hashes_json});
"""
        with open(STAGING_INDIAN_FOODS_OUTPUT_TS, "w", encoding="utf-8") as f:
            f.write(indian_foods_ts)

        # 7. In-Staging Pre-Commit Validation (Verify staged artifacts BEFORE touching live files)
        print("\nRunning in-staging pre-commit validation...")
        expected_staged = [
            STAGING_TOKEN_SHARDS_OUTPUT_TS,
            STAGING_ALIASES_OUTPUT_TS,
            STAGING_INDIAN_FOODS_OUTPUT_TS,
        ]
        if not indexes_only:
            expected_staged.insert(0, STAGING_CORE_OUTPUT_TS)

        for staged_file in expected_staged:
            assert os.path.exists(staged_file), f"Staged module missing: {staged_file}"
            assert os.path.getsize(staged_file) > 0, f"Staged module is empty: {staged_file}"

        if not indexes_only:
            staged_shards = set(f for f in os.listdir(STAGING_SHARDS_DIR) if f.startswith("shard_") and f.endswith(".ts"))
            expected_staged_files = set(f"shard_{safe_p}.ts" for safe_p in shard_registry.values())
            assert staged_shards == expected_staged_files, "Discrepancy between staged shards and registry!"
            assert os.path.exists(loader_filepath), "Staged loader index.ts missing!"

        if simulate_failure == "validation":
            raise RuntimeError("Simulated failure during in-staging pre-commit validation phase.")

        # 8. Genuinely Atomic Swap & Failure-Safe Rollback
        print("In-staging validation passed. Performing atomic swap into production...")
        # Atomic swap for Tier 1 Core & compact side-indexes
        if not indexes_only:
            os.replace(STAGING_CORE_OUTPUT_TS, CORE_OUTPUT_TS)
        os.replace(STAGING_TOKEN_SHARDS_OUTPUT_TS, TOKEN_SHARDS_OUTPUT_TS)
        os.replace(STAGING_ALIASES_OUTPUT_TS, ALIASES_OUTPUT_TS)
        os.replace(STAGING_INDIAN_FOODS_OUTPUT_TS, INDIAN_FOODS_OUTPUT_TS)

        if not indexes_only:
            # Atomic swap for Tier 2 Shards directory (Windows & POSIX safe)
            if os.path.exists(SHARDS_DIR):
                os.replace(SHARDS_DIR, BACKUP_SHARDS_DIR)
                try:
                    os.replace(STAGING_SHARDS_DIR, SHARDS_DIR)
                except Exception as swap_err:
                    if os.path.exists(BACKUP_SHARDS_DIR) and not os.path.exists(SHARDS_DIR):
                        os.replace(BACKUP_SHARDS_DIR, SHARDS_DIR)
                    raise RuntimeError(f"Atomic directory swap failed; restored from backup: {swap_err}") from swap_err
                shutil.rmtree(BACKUP_SHARDS_DIR, ignore_errors=True)
            else:
                os.replace(STAGING_SHARDS_DIR, SHARDS_DIR)

        print(f"Generated {len(shard_registry)} shards and loader at {os.path.join(SHARDS_DIR, 'index.ts')}")
        print(f"Tier 2 records written: {total_shard_records:,}")
        print(f"Cross-tier duplicate check passed: 0 cross-tier duplicates.")
        print("=" * 60)
        print("DATABASE GENERATION COMPLETED SUCCESSFULLY (TIER 1 & TIER 2 ATOMICALLY COMMITTED)")
        print("=" * 60 + "\n")

        return {
            "canonical": total_canonical,
            "quarantine": len(quarantine_ids),
            "pruned": len(prune_ids),
            "held": len(hold_ids),
            "production": total_count,
            "tier1": len(tier1_records),
            "tier2": len(tier2_records),
            "shards": len(shard_registry)
        }
    except Exception as err:
        print(f"\n[GENERATOR ERROR] Generation failed or aborted: {err}")
        # Clean up temporary staging artifacts so no partial or corrupted files linger
        for tmp_path in (
            STAGING_CORE_OUTPUT_TS,
            STAGING_TOKEN_SHARDS_OUTPUT_TS,
            STAGING_ALIASES_OUTPUT_TS,
            STAGING_INDIAN_FOODS_OUTPUT_TS,
        ):
            if os.path.exists(tmp_path):
                try: os.remove(tmp_path)
                except Exception: pass
        if os.path.exists(STAGING_SHARDS_DIR):
            try: shutil.rmtree(STAGING_SHARDS_DIR, ignore_errors=True)
            except Exception: pass
        if os.path.exists(BACKUP_SHARDS_DIR) and not os.path.exists(SHARDS_DIR):
            try: os.replace(BACKUP_SHARDS_DIR, SHARDS_DIR)
            except Exception: pass
        raise

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate Vaelor Tier 1 Core and Tier 2 Extended Databases.")
    parser.add_argument("--simulate-failure", choices=["staging", "validation"], default=None,
                        help="Simulate a generation failure at specified phase for failure-safety testing.")
    parser.add_argument("--limit", type=int, default=None,
                        help="Limit number of production records loaded (for fast failure-safety testing).")
    parser.add_argument("--ignore-prune-manifest", action="store_true",
                        help="Ignore reversible prune manifest exclusions (revert pruning).")
    parser.add_argument("--ignore-provenance-hold", action="store_true",
                        help="Ignore reversible provenance hold exclusions (restore held sources).")
    parser.add_argument("--indexes-only", action="store_true",
                        help="Generate only the compact search side-indexes without rewriting Tier 1/Tier 2 shards.")
    args = parser.parse_args()
    generate_tiered_databases(
        simulate_failure=args.simulate_failure,
        limit=args.limit,
        ignore_prune_manifest=args.ignore_prune_manifest,
        indexes_only=args.indexes_only,
        ignore_provenance_hold=args.ignore_provenance_hold,
    )
