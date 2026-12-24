#!/usr/bin/env python3
"""
scripts/validate_food_database.py

Permanent build-time validation gate for Vaelor's Food Database.
Enforces physical sanity, mass conservation, and quarantine exclusion.
Must be run before and during database shard generation.
"""

import os
import sys
import gzip
import json
import re
import glob
import time

sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from food_db_checks import (
    extract_piece_weight_g,
    is_sodium_valid,
    load_all_exclusion_ids,
)

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANONICAL_GZ = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl.gz")
QUARANTINE_FILE = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
PRUNE_MANIFEST_FILE = os.path.join(REPO_ROOT, "docs", "data", "food_prune_exclusions_manifest.jsonl")
PROVENANCE_HOLD_MANIFEST_FILE = os.path.join(REPO_ROOT, "docs", "data", "provenance_hold_manifest.jsonl")
CORE_TS = os.path.join(REPO_ROOT, "src", "utils", "niCoreDatabase.generated.ts")
SHARDS_DIR = os.path.join(REPO_ROOT, "src", "utils", "tier2")
LOADER_TS = os.path.join(SHARDS_DIR, "index.ts")

def unescape_template_literal(s: str) -> str:
    """Reverses JS template literal escaping for RawTuple JSON parsing."""
    return s.replace('\\$', '$').replace('\\`', '`').replace("\\'", "'").replace('\\\\', '\\')

def parse_tuples_from_ts(filepath: str, var_marker: str = "RAW") -> list:
    """Extracts and parses JSON raw tuples embedded in TypeScript source modules."""
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()
    marker_start = 'JSON.parse(' + chr(96)
    idx1 = content.find(marker_start)
    if idx1 == -1:
        raise ValueError(f"Could not find JSON.parse start marker in {filepath}")
    marker_end = chr(96) + ');'
    idx2 = content.find(marker_end, idx1)
    if idx2 == -1:
        raise ValueError(f"Could not find JSON.parse end marker in {filepath}")
    raw = content[idx1 + len(marker_start):idx2]
    unescaped = unescape_template_literal(raw)
    return json.loads(unescaped)

def validate_production_record(r: dict) -> tuple:
    """
    Validates a production-eligible food record against hard physical laws.
    Returns (is_valid, reason_codes).
    """
    reasons = []
    
    cal = float(r.get("calories", 0.0) or 0.0)
    pro = float(r.get("protein_g", 0.0) or 0.0)
    carb = float(r.get("carbohydrates_g", 0.0) or 0.0)
    fat = float(r.get("fat_g", 0.0) or 0.0)
    fiber = float(r.get("fiber_g", 0.0) or 0.0)
    sugar = float(r.get("sugar_g", 0.0) or 0.0)
    serv_wt = float(r.get("serving_weight_g", 100.0) or 100.0)

    # 1. Non-negative bounds
    if cal < 0 or pro < 0 or carb < 0 or fat < 0 or fiber < 0 or sugar < 0:
        reasons.append("NEGATIVE_MACRONUTRIENT")
        
    # 2. Serving weight positive
    if serv_wt <= 0:
        reasons.append("SERVING_WEIGHT_NON_POSITIVE")

    # 3. Thermodynamic ceiling (>950 kcal/100g is impossible for real food)
    if cal > 950.0:
        reasons.append("CALORIE_DENSITY_EXTREME")

    # 4. Mass conservation (Sum of protein + carb + fat cannot exceed 105g/100g)
    macro_sum = pro + carb + fat
    if macro_sum > 105.0:
        reasons.append("MASS_CONSERVATION_VIOLATION")

    # 5. Fiber & Sugar absolute bounds
    if fiber > 100.5:
        reasons.append("FIBER_EXCEEDS_100G")
    if sugar > 100.5:
        reasons.append("SUGAR_EXCEEDS_100G")

    # 6. Sodium physical bounds & piece weight sanity
    na_ok, na_reason = is_sodium_valid(r.get("sodium_mg", 0.0), r.get("food_name", ""))
    if not na_ok and na_reason:
        reasons.append(na_reason)
    if r.get("piece_weight_g") is not None and float(r.get("piece_weight_g") or 0.0) <= 0:
        reasons.append("PIECE_WEIGHT_NON_POSITIVE")

    return (len(reasons) == 0, reasons)

def run_validation_gate(ignore_prune_manifest: bool = False, ignore_provenance_hold: bool = False):
    t0 = time.time()
    print("=" * 60)
    print("RUNNING VAELOR FOOD DATABASE VALIDATION GATE")
    print("=" * 60)
    
    if not os.path.exists(CANONICAL_GZ):
        print(f"FATAL: Canonical database not found at {CANONICAL_GZ}")
        sys.exit(1)
        
    if not os.path.exists(QUARANTINE_FILE):
        print(f"FATAL: Quarantine candidates file not found at {QUARANTINE_FILE}")
        sys.exit(1)

    if not os.path.exists(CORE_TS):
        print(f"FATAL: Tier 1 Core Database module not found at {CORE_TS}")
        sys.exit(1)

    if not os.path.exists(LOADER_TS):
        print(f"FATAL: Tier 2 Shard Loader module not found at {LOADER_TS}")
        sys.exit(1)

    # 1. Stage 1: Quarantine + Reversible Prune + Reversible Provenance Hold Dynamic Reconciliation
    prune_path = None if ignore_prune_manifest else PRUNE_MANIFEST_FILE
    hold_path = None if ignore_provenance_hold else PROVENANCE_HOLD_MANIFEST_FILE
    quarantine_ids, prune_ids, hold_ids, all_excluded_ids = load_all_exclusion_ids(
        QUARANTINE_FILE, prune_manifest_path=prune_path, provenance_hold_path=hold_path
    )
    print(
        f"Stage 1: Exclusions verified: {len(quarantine_ids):,} quarantined + "
        f"{len(prune_ids):,} pruned + {len(hold_ids):,} provenance holds = "
        f"{len(all_excluded_ids):,} unique IDs (0 overlaps, 0 duplicates)"
    )

    # 2. Stage 2: Canonical Database & Physical Validity Dynamic Reconciliation
    canonical_ids = set()
    eligible_canonical_ids = set()
    canonical_sig_to_id = {}
    canonical_piece_by_id = {}
    total_canonical = 0
    quarantine_in_canonical = 0
    prune_in_canonical = 0
    hold_in_canonical = 0
    production_violations = 0
    production_eligible_count = 0

    with gzip.open(CANONICAL_GZ, "rt", encoding="utf-8") as f:
        for line in f:
            if not line.strip(): continue
            total_canonical += 1
            r = json.loads(line)
            doc_id = r.get("id")
            assert doc_id, f"Missing doc_id at line {total_canonical}"
            assert doc_id not in canonical_ids, f"Duplicate ID in canonical database: {doc_id}"
            canonical_ids.add(doc_id)

            if doc_id in quarantine_ids:
                quarantine_in_canonical += 1
            elif doc_id in prune_ids:
                prune_in_canonical += 1
            elif doc_id in hold_ids:
                hold_in_canonical += 1
            else:
                production_eligible_count += 1
                is_valid, reasons = validate_production_record(r)
                if not is_valid:
                    production_violations += 1
                    print(f"CRITICAL: Violation on {doc_id}: {reasons}")

                cal = round(float(r.get("calories", 0.0) or 0.0), 1)
                pro = round(float(r.get("protein_g", 0.0) or 0.0), 1)
                carb = round(float(r.get("carbohydrates_g", 0.0) or 0.0), 1)
                fat = round(float(r.get("fat_g", 0.0) or 0.0), 1)
                cat = r.get("category", "General") or "General"
                raw_serv = float(r.get("serving_weight_g", 100.0) or 100.0)
                serv_g = round(raw_serv if raw_serv > 0 else 100.0, 1)
                sig = (r.get("food_name", ""), cal, pro, carb, fat, cat, serv_g)
                canonical_sig_to_id[sig] = doc_id
                canonical_piece_by_id[doc_id] = extract_piece_weight_g(r)
                eligible_canonical_ids.add(doc_id)

    assert len(canonical_ids) == total_canonical, "Canonical duplicate ID count mismatch"
    orphan_quarantines = quarantine_ids - canonical_ids
    assert len(orphan_quarantines) == 0, f"Found {len(orphan_quarantines)} quarantine IDs not in canonical dataset"
    orphan_prunes = prune_ids - canonical_ids
    assert len(orphan_prunes) == 0, f"Found {len(orphan_prunes)} prune manifest IDs not in canonical dataset"
    orphan_holds = hold_ids - canonical_ids
    assert len(orphan_holds) == 0, f"Found {len(orphan_holds)} provenance hold IDs not in canonical dataset"
    assert quarantine_in_canonical == len(quarantine_ids), "Quarantine match count mismatch"
    assert prune_in_canonical == len(prune_ids), "Prune manifest match count mismatch"
    assert hold_in_canonical == len(hold_ids), "Provenance hold match count mismatch"
    expected_production = total_canonical - len(all_excluded_ids)
    assert production_eligible_count == expected_production, (
        f"Production count mismatch: {production_eligible_count} != {expected_production}"
    )
    assert len(canonical_sig_to_id) == production_eligible_count, "Canonical signature collision in production-eligible set"
    assert production_violations == 0, f"Found {production_violations} production violations"
    print(
        f"Stage 2: Canonical dataset verified: {total_canonical:,} records, "
        f"{quarantine_in_canonical:,} quarantined, {prune_in_canonical:,} pruned, "
        f"{hold_in_canonical:,} held, {production_eligible_count:,} production eligible "
        f"(0 violations, {len(canonical_sig_to_id):,} unique signatures)"
    )

    # 3. Stage 3: Tier 1 Core Module Verification
    t1_tuples = parse_tuples_from_ts(CORE_TS, "RAW_DATA")
    expected_tier1 = min(15000, production_eligible_count)
    assert len(t1_tuples) == expected_tier1, f"Expected {expected_tier1} Tier 1 records, got {len(t1_tuples)}"
    t1_sigs = set()
    t1_ids = set()
    t1_unexpected = []
    for t in t1_tuples:
        assert len(t) in (7, 8), f"Invalid tuple length in Tier 1: {t}"
        assert isinstance(t[0], str) and len(t[0]) > 0, "Empty food name in Tier 1"
        assert all(isinstance(t[i], (int, float)) and t[i] >= 0 for i in (1, 2, 3, 4, 6)), f"Invalid numeric in Tier 1: {t}"
        if len(t) == 8:
            assert isinstance(t[7], (int, float)) and t[7] > 0, f"Invalid piece weight in Tier 1: {t}"
        sig = (t[0], t[1], t[2], t[3], t[4], t[5], t[6])
        t1_sigs.add(sig)
        rec_id = canonical_sig_to_id.get(sig)
        if rec_id is None:
            t1_unexpected.append(sig)
        else:
            expected_piece = canonical_piece_by_id.get(rec_id)
            actual_piece = round(float(t[7]), 1) if len(t) == 8 else None
            assert actual_piece == expected_piece, (
                f"Piece weight mismatch in Tier 1 for {rec_id}: expected {expected_piece}, got {actual_piece}"
            )
            t1_ids.add(rec_id)

    assert len(t1_unexpected) == 0, f"Found {len(t1_unexpected)} unexpected/unauthorized records in Tier 1: {t1_unexpected[:3]}"
    assert len(t1_ids) == len(t1_tuples), f"Duplicate IDs within Tier 1: {len(t1_tuples) - len(t1_ids)}"
    print(f"Stage 3: Tier 1 Core verified: {len(t1_tuples):,} records ({len(t1_ids):,} unique IDs, 0 unexpected)")

    # 4. Stage 4: Tier 2 Shards & Index Verification
    disk_shards = [f for f in os.listdir(SHARDS_DIR) if f.startswith("shard_") and f.endswith(".ts")]
    with open(LOADER_TS, "r", encoding="utf-8") as f:
        loader_content = f.read()

    index_cases = re.findall(r'case\s+"([^"]+)":\s+return\s+\(await\s+import\("\./(shard_[^"]+)"\)\)\.SHARD;', loader_content)
    index_shard_files = set(f"{target}.ts" for _, target in index_cases)
    disk_shard_set = set(disk_shards)

    missing_on_disk = index_shard_files - disk_shard_set
    stale_on_disk = disk_shard_set - index_shard_files

    assert len(missing_on_disk) == 0, f"Shards referenced in index.ts but missing on disk: {missing_on_disk}"
    assert len(stale_on_disk) == 0, f"Stale shards on disk not referenced in index.ts: {stale_on_disk}"

    t2_count = 0
    t2_sigs = set()
    t2_ids = set()
    t2_unexpected = []
    for sf in disk_shards:
        fpath = os.path.join(SHARDS_DIR, sf)
        tuples = parse_tuples_from_ts(fpath, "RAW")
        assert len(tuples) > 0, f"Empty shard on disk: {sf}"
        t2_count += len(tuples)
        for t in tuples:
            assert len(t) in (7, 8), f"Invalid tuple length in {sf}: {t}"
            if len(t) == 8:
                assert isinstance(t[7], (int, float)) and t[7] > 0, f"Invalid piece weight in {sf}: {t}"
            sig = (t[0], t[1], t[2], t[3], t[4], t[5], t[6])
            t2_sigs.add(sig)
            rec_id = canonical_sig_to_id.get(sig)
            if rec_id is None:
                t2_unexpected.append(sig)
            else:
                expected_piece = canonical_piece_by_id.get(rec_id)
                actual_piece = round(float(t[7]), 1) if len(t) == 8 else None
                assert actual_piece == expected_piece, (
                    f"Piece weight mismatch in {sf} for {rec_id}: expected {expected_piece}, got {actual_piece}"
                )
                t2_ids.add(rec_id)

    assert len(t2_unexpected) == 0, f"Found {len(t2_unexpected)} unexpected/unauthorized records in Tier 2: {t2_unexpected[:3]}"
    assert len(t2_ids) == t2_count, f"Duplicate IDs within Tier 2: {t2_count - len(t2_ids)}"
    expected_tier2 = production_eligible_count - expected_tier1
    assert t2_count == expected_tier2, f"Tier 2 record count mismatch: {t2_count} != {expected_tier2}"
    print(f"Stage 4: Tier 2 Shards verified: {t2_count:,} records across {len(disk_shards)} shards ({len(t2_ids):,} unique IDs, 0 stale, 0 missing, 0 empty, 0 unexpected)")

    # 5. Stage 5: Exact ID-Set Reconciliation & Cross-Tier Invariants
    cross_tier_dupes = t1_ids.intersection(t2_ids)
    assert len(cross_tier_dupes) == 0, f"CRITICAL: Found {len(cross_tier_dupes)} cross-tier duplicate IDs: {list(cross_tier_dupes)[:5]}"

    missing_ids = eligible_canonical_ids - (t1_ids | t2_ids)
    assert len(missing_ids) == 0, f"CRITICAL: Found {len(missing_ids)} missing eligible canonical IDs: {list(missing_ids)[:5]}"

    unexpected_ids = (t1_ids | t2_ids) - eligible_canonical_ids
    assert len(unexpected_ids) == 0, f"CRITICAL: Found {len(unexpected_ids)} unexpected production IDs: {list(unexpected_ids)[:5]}"

    assert (t1_ids | t2_ids) == eligible_canonical_ids, "CRITICAL: Exact ID-set equality invariant failed!"

    print(f"Stage 5: Exact ID-Set Reconciliation verified: {len(t1_ids) + len(t2_ids):,} IDs == {len(eligible_canonical_ids):,} eligible canonical IDs (0 missing, 0 unexpected, 0 cross-tier duplicates)")

    elapsed = time.time() - t0
    print(f"\nElapsed time: {elapsed:.2f}s")
    print("[VALIDATION GATE STATUS: PASSED] Database meets all production invariants.")
    print("=" * 60)

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Validate Vaelor Canonical and Tiered Databases.")
    parser.add_argument("--ignore-prune-manifest", action="store_true", help="Ignore reversible prune manifest exclusions.")
    parser.add_argument(
        "--ignore-provenance-hold",
        action="store_true",
        help="Ignore reversible provenance hold manifest exclusions.",
    )
    args = parser.parse_args()
    run_validation_gate(
        ignore_prune_manifest=args.ignore_prune_manifest,
        ignore_provenance_hold=args.ignore_provenance_hold,
    )
