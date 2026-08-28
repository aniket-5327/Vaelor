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

sys.stdout.reconfigure(encoding='utf-8')

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANONICAL_GZ = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl.gz")
QUARANTINE_FILE = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")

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

    return (len(reasons) == 0, reasons)

def run_validation_gate():
    print("=" * 60)
    print("RUNNING VAELOR FOOD DATABASE VALIDATION GATE")
    print("=" * 60)
    
    if not os.path.exists(CANONICAL_GZ):
        print(f"FATAL: Canonical database not found at {CANONICAL_GZ}")
        sys.exit(1)
        
    if not os.path.exists(QUARANTINE_FILE):
        print(f"FATAL: Quarantine candidates file not found at {QUARANTINE_FILE}")
        sys.exit(1)

    # 1. Load quarantine set
    quarantine_ids = set()
    with open(QUARANTINE_FILE, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                quarantine_ids.add(json.loads(line)["id"])
                
    print(f"Loaded {len(quarantine_ids):,} quarantine IDs from {QUARANTINE_FILE}.")
    
    total_canonical = 0
    production_eligible = 0
    quarantine_in_canonical = 0
    production_violations = 0

    with gzip.open(CANONICAL_GZ, "rt", encoding="utf-8") as f:
        for line in f:
            if not line.strip(): continue
            total_canonical += 1
            r = json.loads(line)
            doc_id = r["id"]
            
            if doc_id in quarantine_ids:
                quarantine_in_canonical += 1
            else:
                production_eligible += 1
                is_valid, reasons = validate_production_record(r)
                if not is_valid:
                    production_violations += 1
                    print(f"CRITICAL: Production record violation on {doc_id}: {reasons}")

    print(f"\nTotal Canonical Records   : {total_canonical:,}")
    print(f"Quarantined Records Matched: {quarantine_in_canonical:,}")
    print(f"Production Eligible Count : {production_eligible:,}")
    print(f"Production Violations     : {production_violations}")
    
    # Universal Conservation & Boundary Assertions
    assert total_canonical == 499999, f"Expected 499,999 records, found {total_canonical}"
    assert len(quarantine_ids) == 11664, f"Expected 11,664 quarantine IDs, found {len(quarantine_ids)}"
    assert quarantine_in_canonical == 11664, f"Expected 11,664 matched quarantine IDs, found {quarantine_in_canonical}"
    assert production_eligible == 488335, f"Expected 488,335 production eligible, found {production_eligible}"
    assert production_violations == 0, f"Found {production_violations} production violations"

    print("\n[VALIDATION GATE STATUS: PASSED] Database meets all production invariants.")
    print("=" * 60)

if __name__ == "__main__":
    run_validation_gate()
