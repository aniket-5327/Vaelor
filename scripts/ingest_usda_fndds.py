#!/usr/bin/env python3
"""
scripts/ingest_usda_fndds.py

Reproducible, CC0 1.0-sourced ingestion pipeline for USDA FoodData Central Survey Foods
(FNDDS 2024-10-31) into Vaelor's canonical food database.

- Preserves all existing non-FNDDS canonical records, quarantine, prune, and hold manifests.
- Filters out incomplete records, alcoholic beverages, infant/baby formulas/human milk,
  ambiguous survey catch-alls (", NFS" / "NS as to"), FNDDS dairy whey-carbohydrate model
  artifacts (e.g. fdc_id 2705740 Cheese, paneer), physical plausibility failures, and
  normalized duplicates of active USDA Foundation / SR Legacy records.
- Supports idempotent --apply and deterministic --rollback (strips only usda_fndds_* records).
"""

from __future__ import annotations

import argparse
import collections
import csv
import gzip
import io
import json
import os
import re
import sys
import zipfile
from typing import Dict, Iterable, List, Optional, Set, Tuple

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPTS_DIR)
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from food_db_checks import (
    classify_preparation_state,
    extract_piece_weight_g,
    is_liquid_or_beverage_item,
    is_sodium_valid,
)

DEFAULT_CANONICAL_GZ = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl.gz")
DEFAULT_QUARANTINE_PATH = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
DEFAULT_FNDDS_URL = "https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip"
SOURCE_NAME = "USDA FNDDS"
RELEASE_TAG = "2024-10-31"
FNDDS_ID_PREFIX = "usda_fndds_"

# Nutrient codes observed in FNDDS 2024-10-31 CSV (`food_nutrient.csv` uses legacy nutrient numbers)
NUTRIENT_ENERGY_KCAL = "208"
NUTRIENT_PROTEIN = "203"
NUTRIENT_FAT = "204"
NUTRIENT_CARB = "205"
NUTRIENT_FIBER = "291"
NUTRIENT_SUGAR = "269"
NUTRIENT_SODIUM = "307"
NUTRIENT_ALCOHOL = "221"

_ALCOHOL_DESC_RE = re.compile(
    r"\b(?:beer|wine|whiskey|vodka|gin|rum|tequila|liqueur|cocktail|brandy|cognac|"
    r"champagne|ale|lager|margarita|martini|daiquiri|sangria|sake|bourbon|scotch)\b",
    re.I,
)
_INFANT_DESC_RE = re.compile(r"\b(?:infant formula|baby food|baby toddler food|milk,\s*human)\b", re.I)
_NS_NFS_RE = re.compile(r",\s*NFS\b|\bNS as to\b")
_NON_VEG_RE = re.compile(
    r"\b(?:beef|pork|chicken|turkey|duck|lamb|mutton|goat|veal|bacon|ham|sausage|frankfurter|"
    r"salami|bologna|pepperoni|prosciutto|meat|poultry|fish|salmon|tuna|cod|tilapia|trout|"
    r"catfish|halibut|sardine|anchovy|mackerel|shrimp|prawn|crab|lobster|clam|oyster|scallop|"
    r"squid|seafood|venison|bison|liver|organ meat|gelatin|lard)\b",
    re.I,
)
_EGG_RE = re.compile(r"\b(?:egg|eggs|omelet|omelette|frittata|quiche|custard|mayonnaise)\b", re.I)
_SINGLE_PIECE_UNIT_RE = re.compile(
    r"^\s*1\s+(?:item|piece|slice|patty|link|egg|muffin|cookie|cracker|bar|bagel|donut|doughnut|"
    r"biscuit|roll|bun|tortilla|taco|burrito|samosa|pakora|idli|dosa|paratha|naan|"
    r"(?:small|medium|large|mini)?\s*(?:chappatti|chapati|roti|pancake|waffle|apple|banana|orange))\b",
    re.I,
)

# Known FNDDS mathematical recipe artifacts that fail real food identity checks.
# 2705740 ("Cheese, paneer") calculates evaporated whole milk + vinegar without draining whey lactose,
# producing 22.46g carbs and 23.33g sugar per 100g (contradicting both real paneer and carb >= sugar).
EXCLUDED_FNDDS_FDC_IDS = frozenset({"2705740"})


def normalize_fndds_name(text: str) -> str:
    """Normalize name for deduplication against active USDA Foundation / SR Legacy entries."""
    if not text:
        return ""
    s = re.sub(r"['’‘`]", "", text.lower())
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def map_wweia_category(wweia_desc: str, food_desc: str) -> str:
    """Map an FNDDS WWEIA category description into Vaelor's canonical 9 nutrition categories."""
    w = (wweia_desc or "").lower()
    d = (food_desc or "").lower()

    if any(k in d for k in ("biryani", "naan", "chappatti", "chapati", "roti", "paratha", "idli", "dosa", "firni")):
        return "Carbs"
    if any(k in d for k in ("samosa", "pakora", "barfi", "burfi")):
        return "Snacks"
    if "ghee" in d or w in ("butter and animal fats", "margarine", "mayonnaise", "salad dressings and vegetable oils", "nuts and seeds"):
        return "Fats & Nuts"
    if any(k in w for k in ("milk", "yogurt", "cheese", "cottage/ricotta", "cream and cream substitutes", "cream cheese")) or "ice cream" in w or "pudding" in w:
        if "ice cream" in w or "shakes" in w:
            return "Snacks" if "ice cream" in w else "Beverages"
        return "Dairy"
    if any(k in w for k in ("water", "coffee", "tea", "juice", "soft drinks", "diet drinks", "sport and energy drinks", "smoothies", "nutritional beverages", "fruit drinks")):
        return "Beverages"
    if any(k in w for k in ("apple", "banana", "berr", "citrus", "grape", "mango", "melon", "peach", "pear", "pineapple", "dried fruits", "other fruits")):
        return "Fruits"
    if any(k in w for k in ("burgers", "burritos", "tacos", "mexican mixed", "pizza", "sandwiches", "nachos", "egg rolls, dumplings, sushi")):
        return "Fast Food / Rest."
    if any(k in w for k in ("meat", "poultry", "beef", "chicken", "pork", "lamb", "turkey", "bacon", "cold cuts", "frankfurters", "sausages", "liver", "fish", "seafood", "shellfish", "eggs", "protein", "soy and meat-alternative", "bean, pea, legume")):
        return "Protein"
    if any(k in w for k in ("beans, peas, legumes",)) and "dish" not in w:
        return "Protein"
    if any(k in w for k in ("broccoli", "cabbage", "carrots", "corn", "lettuce", "onions", "spinach", "tomatoes", "string beans", "potato", "coleslaw", "vegetable", "olives, pickles")):
        return "Vegetables"
    if any(k in w for k in ("cakes", "pies", "candy", "cereal bars", "nutrition bars", "cookies", "doughnuts", "chips", "popcorn", "pretzels", "crackers", "gelatins", "dips, gravies", "mustard", "soy-based condiments", "tomato-based", "jams, syrups", "sugars")):
        return "Snacks"
    return "Carbs"


def infer_veg_status(food_desc: str, category: str) -> str:
    if _NON_VEG_RE.search(food_desc):
        return "non-veg"
    if _EGG_RE.search(food_desc):
        return "egg"
    if category == "Protein" and any(k in food_desc.lower() for k in ("curry, beef", "curry, chicken", "curry, fish", "biryani with chicken", "biryani with meat")):
        return "non-veg"
    return "veg"


def select_best_portion(portions: List[dict], food_desc: str, category: str) -> Tuple[str, str, float, Optional[float]]:
    """Select the cleanest primary portion (serving_size, serving_unit, serving_weight_g, piece_weight_g)."""
    valid: List[Tuple[int, str, float]] = []
    for p in portions:
        try:
            gw = round(float(p.get("gram_weight") or 0.0), 1)
        except (TypeError, ValueError):
            continue
        if gw <= 0 or gw > 2000:
            continue
        pdesc = " ".join(str(p.get("portion_description") or "").split())
        try:
            seq = int(p.get("seq_num") or 999)
        except ValueError:
            seq = 999
        if pdesc and pdesc.lower() != "quantity not specified":
            valid.append((seq, pdesc, gw))
        elif pdesc:
            valid.append((seq + 1000, pdesc, gw))

    if not valid:
        return ("100g", "serving", 100.0, None)

    valid.sort(key=lambda item: item[0])
    _, best_desc, best_g = valid[0]

    is_bev = is_liquid_or_beverage_item(food_desc, category)
    if (
        not is_bev
        and best_desc.lower() != "quantity not specified"
        and _SINGLE_PIECE_UNIT_RE.match(best_desc)
        and 5.0 <= best_g <= 500.0
    ):
        return (f"{best_desc[:48]} ({best_g:g}g)", "piece", best_g, best_g)

    label = "1 serving" if best_desc.lower() == "quantity not specified" else best_desc[:48]
    return (f"{label} ({best_g:g}g)", "serving", best_g, None)


def should_skip_fndds_food(
    fdc_id: str,
    desc: str,
    wweia_desc: str,
    nutrients: Dict[str, float],
    existing_usda_norms: Set[str],
) -> Optional[str]:
    """Return an exclusion reason string if an FNDDS food must not be ingested, else None."""
    if fdc_id in EXCLUDED_FNDDS_FDC_IDS:
        return "paneer_lactose_artifact"
    if not all(k in nutrients for k in (NUTRIENT_ENERGY_KCAL, NUTRIENT_PROTEIN, NUTRIENT_FAT, NUTRIENT_CARB)):
        return "incomplete_macros"
    if (
        nutrients.get(NUTRIENT_ALCOHOL, 0.0) > 0.0
        or wweia_desc in ("Beer", "Wine", "Liquor and cocktails")
        or _ALCOHOL_DESC_RE.search(desc)
    ):
        return "alcohol"
    if (
        wweia_desc.startswith("Baby")
        or wweia_desc in ("Human milk", "Formula, prepared from powder", "Formula, ready-to-feed")
        or _INFANT_DESC_RE.search(desc)
    ):
        return "infant_or_baby"
    if _NS_NFS_RE.search(desc):
        return "ambiguous_survey_catchall"

    cal = nutrients[NUTRIENT_ENERGY_KCAL]
    pro = nutrients[NUTRIENT_PROTEIN]
    carb = nutrients[NUTRIENT_CARB]
    fat = nutrients[NUTRIENT_FAT]
    sugar = nutrients.get(NUTRIENT_SUGAR, 0.0)
    fiber = nutrients.get(NUTRIENT_FIBER, 0.0)
    sodium = nutrients.get(NUTRIENT_SODIUM, 0.0)

    if sugar > carb + 0.5:
        return "sugar_exceeds_carb"
    if cal < 0 or pro < 0 or carb < 0 or fat < 0 or fiber < 0 or sugar < 0:
        return "negative_nutrient"
    if cal > 950.0 or (pro + carb + fat) > 105.0 or fiber > 100.5 or sugar > 100.5:
        return "physical_bounds_violation"
    na_ok, _ = is_sodium_valid(sodium, desc)
    if not na_ok:
        return "sodium_violation"
    if normalize_fndds_name(desc) in existing_usda_norms:
        return "duplicate_of_existing_usda"
    return None


def build_fndds_canonical_record(
    fdc_id: str,
    food_desc: str,
    wweia_desc: str,
    nutrients: Dict[str, float],
    portions: List[dict],
) -> dict:
    """Build a canonical v4 record from a validated USDA FNDDS Survey Food row."""
    clean_name = " ".join(food_desc.strip().split())
    category = map_wweia_category(wweia_desc, clean_name)
    veg_status = infer_veg_status(clean_name, category)
    prep = classify_preparation_state(clean_name, category, default="cooked")
    serving_size, serving_unit, serving_weight_g, piece_weight_g = select_best_portion(
        portions, clean_name, category
    )

    norm_alias = re.sub(r"\s+", " ", re.sub(r"[,]", " ", clean_name.lower())).strip()
    aliases = [clean_name.lower()]
    if norm_alias and norm_alias != clean_name.lower():
        aliases.append(norm_alias)

    rec = {
        "id": f"{FNDDS_ID_PREFIX}{fdc_id}",
        "food_name": clean_name,
        "aliases": aliases,
        "country_region": "United States",
        "category": category,
        "subcategory": wweia_desc or category,
        "veg_status": veg_status,
        "preparation_state": prep,
        "serving_size": serving_size,
        "serving_unit": serving_unit,
        "serving_weight_g": round(serving_weight_g, 1),
        "calories": round(float(nutrients[NUTRIENT_ENERGY_KCAL]), 1),
        "protein_g": round(float(nutrients[NUTRIENT_PROTEIN]), 1),
        "carbohydrates_g": round(float(nutrients[NUTRIENT_CARB]), 1),
        "fat_g": round(float(nutrients[NUTRIENT_FAT]), 1),
        "fiber_g": round(float(nutrients.get(NUTRIENT_FIBER, 0.0) or 0.0), 1),
        "sugar_g": round(float(nutrients.get(NUTRIENT_SUGAR, 0.0) or 0.0), 1),
        "sodium_mg": round(float(nutrients.get(NUTRIENT_SODIUM, 0.0) or 0.0), 1),
        "source_name": SOURCE_NAME,
        "source_citation": f"USDA-ARS FoodData Central FNDDS {RELEASE_TAG} (FDC ID {fdc_id}, CC0 1.0)",
        "confidence": "high",
        "notes": f"USDA FoodData Central Survey Foods (FNDDS {RELEASE_TAG}) — {wweia_desc or 'General'}",
    }
    if piece_weight_g is not None:
        rec["piece_weight_g"] = round(float(piece_weight_g), 1)
        # Ensure canonical record agrees with Tier 1 / validate_food_database projection
        assert extract_piece_weight_g(rec) == rec["piece_weight_g"]
    return rec


def _record_signature(rec: dict) -> Tuple[str, float, float, float, float, str, float]:
    serv_raw = float(rec.get("serving_weight_g", 100.0) or 100.0)
    serv_g = round(serv_raw if serv_raw > 0 else 100.0, 1)
    return (
        rec.get("food_name", ""),
        round(float(rec.get("calories", 0.0) or 0.0), 1),
        round(float(rec.get("protein_g", 0.0) or 0.0), 1),
        round(float(rec.get("carbohydrates_g", 0.0) or 0.0), 1),
        round(float(rec.get("fat_g", 0.0) or 0.0), 1),
        rec.get("category", "General") or "General",
        serv_g,
    )


def load_fndds_records(zip_path: str, canonical_records: Iterable[dict], quarantine_ids: Set[str]) -> Tuple[List[dict], dict]:
    """Parse FNDDS CSV zip, filter, deduplicate against active USDA records, and return validated records + stats."""
    existing_usda_norms: Set[str] = set()
    existing_sigs: Set[tuple] = set()
    existing_ids: Set[str] = set()

    for rec in canonical_records:
        rid = rec.get("id", "")
        if rid.startswith(FNDDS_ID_PREFIX):
            continue
        existing_ids.add(rid)
        if rec.get("source_name") in ("USDA Foundation", "USDA SR Legacy") and rid not in quarantine_ids:
            existing_usda_norms.add(normalize_fndds_name(rec.get("food_name", "")))
            existing_sigs.add(_record_signature(rec))

    with zipfile.ZipFile(zip_path) as z:
        food_candidates = [n for n in z.namelist() if n.endswith("/food.csv") or n == "food.csv"]
        if not food_candidates:
            raise FileNotFoundError(f"food.csv not found inside {zip_path}")
        prefix = food_candidates[0].rsplit("food.csv", 1)[0]

        foods = list(csv.DictReader(io.TextIOWrapper(z.open(prefix + "food.csv"), encoding="utf-8", errors="replace")))
        wweia_map = {
            r["wweia_food_category"]: r["wweia_food_category_description"]
            for r in csv.DictReader(io.TextIOWrapper(z.open(prefix + "wweia_food_category.csv"), encoding="utf-8", errors="replace"))
        }
        meta_by_fdc = {
            r["fdc_id"]: r
            for r in csv.DictReader(io.TextIOWrapper(z.open(prefix + "survey_fndds_food.csv"), encoding="utf-8", errors="replace"))
        }

        nut_by_fdc: Dict[str, Dict[str, float]] = collections.defaultdict(dict)
        wanted_nids = {
            NUTRIENT_ENERGY_KCAL, NUTRIENT_PROTEIN, NUTRIENT_FAT, NUTRIENT_CARB,
            NUTRIENT_FIBER, NUTRIENT_SUGAR, NUTRIENT_SODIUM, NUTRIENT_ALCOHOL,
        }
        for row in csv.DictReader(io.TextIOWrapper(z.open(prefix + "food_nutrient.csv"), encoding="utf-8", errors="replace")):
            nid = row.get("nutrient_id", "")
            if nid in wanted_nids:
                try:
                    nut_by_fdc[row["fdc_id"]][nid] = float(row["amount"])
                except (TypeError, ValueError):
                    pass

        portions_by_fdc: Dict[str, List[dict]] = collections.defaultdict(list)
        for row in csv.DictReader(io.TextIOWrapper(z.open(prefix + "food_portion.csv"), encoding="utf-8", errors="replace")):
            portions_by_fdc[row["fdc_id"]].append(row)

    skipped: collections.Counter = collections.Counter()
    ingested: List[dict] = []
    seen_new_norms: Set[str] = set()

    for row in foods:
        fid = (row.get("fdc_id") or "").strip()
        desc = " ".join((row.get("description") or "").strip().split())
        if not fid or not desc:
            skipped["empty_metadata"] += 1
            continue

        wcat_num = meta_by_fdc.get(fid, {}).get("wweia_category_number", "")
        wweia_desc = wweia_map.get(wcat_num, "")
        nutrients = nut_by_fdc.get(fid, {})

        reason = should_skip_fndds_food(fid, desc, wweia_desc, nutrients, existing_usda_norms)
        if reason:
            skipped[reason] += 1
            continue

        norm = normalize_fndds_name(desc)
        if norm in seen_new_norms:
            skipped["intra_fndds_duplicate"] += 1
            continue

        rec = build_fndds_canonical_record(fid, desc, wweia_desc, nutrients, portions_by_fdc.get(fid, []))
        sig = _record_signature(rec)
        if rec["id"] in existing_ids or sig in existing_sigs:
            skipped["signature_collision"] += 1
            continue

        seen_new_norms.add(norm)
        existing_sigs.add(sig)
        ingested.append(rec)

    stats = {
        "total_fndds_rows": len(foods),
        "ingested_count": len(ingested),
        "skipped_by_reason": dict(skipped),
    }
    return ingested, stats


def apply_or_rollback(canonical_gz: str, quarantine_path: str, fndds_zip: Optional[str], apply: bool, rollback: bool) -> dict:
    if apply and rollback:
        raise ValueError("Specify at most one of --apply or --rollback")

    quarantine_ids: Set[str] = set()
    if os.path.exists(quarantine_path):
        with open(quarantine_path, "r", encoding="utf-8") as qf:
            for line in qf:
                if line.strip():
                    quarantine_ids.add(json.loads(line)["id"])

    base_lines: List[str] = []
    base_records: List[dict] = []
    removed_fndds = 0
    with gzip.open(canonical_gz, "rt", encoding="utf-8") as gf:
        for line in gf:
            raw = line.strip()
            if not raw:
                continue
            obj = json.loads(raw)
            if str(obj.get("id") or "").startswith(FNDDS_ID_PREFIX):
                removed_fndds += 1
                continue
            base_lines.append(raw)
            base_records.append(obj)

    if rollback:
        tmp_gz = canonical_gz + ".rollback_tmp"
        with gzip.open(tmp_gz, "wt", encoding="utf-8", compresslevel=6) as out:
            for raw in base_lines:
                out.write(raw + "\n")
        os.replace(tmp_gz, canonical_gz)
        return {
            "mode": "ROLLBACK",
            "canonical_remaining": len(base_lines),
            "fndds_removed": removed_fndds,
        }

    if not fndds_zip or not os.path.exists(fndds_zip):
        raise FileNotFoundError(f"FNDDS zip file not found: {fndds_zip}")

    ingested, stats = load_fndds_records(fndds_zip, base_records, quarantine_ids)
    summary = {
        "mode": "APPLIED" if apply else "DRY_RUN",
        "base_canonical_count": len(base_lines),
        "prior_fndds_replaced": removed_fndds,
        "new_canonical_total": len(base_lines) + len(ingested),
        **stats,
    }

    if apply:
        tmp_gz = canonical_gz + ".fndds_tmp"
        with gzip.open(tmp_gz, "wt", encoding="utf-8", compresslevel=6) as out:
            for raw in base_lines:
                out.write(raw + "\n")
            for rec in ingested:
                out.write(json.dumps(rec, ensure_ascii=False) + "\n")
        os.replace(tmp_gz, canonical_gz)

    return summary


def main():
    parser = argparse.ArgumentParser(description="Ingest or roll back USDA FNDDS 2024-10-31 CC0 records.")
    parser.add_argument("--fndds-zip", help="Path to FoodData_Central_survey_food_csv_2024-10-31.zip")
    parser.add_argument("--canonical", default=DEFAULT_CANONICAL_GZ)
    parser.add_argument("--quarantine", default=DEFAULT_QUARANTINE_PATH)
    parser.add_argument("--apply", action="store_true", help="Write FNDDS records into canonical gzip")
    parser.add_argument("--rollback", action="store_true", help="Remove all usda_fndds_* records from canonical gzip")
    args = parser.parse_args()

    result = apply_or_rollback(args.canonical, args.quarantine, args.fndds_zip, args.apply, args.rollback)
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
