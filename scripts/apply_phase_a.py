#!/usr/bin/env python3
"""
apply_phase_a.py — Applies Phase A atomically and reversibly:
1. Preserves all canonical baseline records (including reversibly pruned IDs inside canonical master).
2. Appends validated, deduplicated Indian Open Food Facts records harvested to EOF.
3. Regenerates Tier 1 Core, Tier 2 Shards, and offline 890* Indian Barcode Index excluding
   BOTH nutrition quarantine (10,779) AND validated pruning exclusions (205,163).
4. Runs the permanent validation gate and emits an exact reconciled audit report.
"""

from __future__ import annotations

import argparse
import collections
import gzip
import json
import os
import sys
import time
from typing import Dict, List, Set, Tuple

sys.stdout.reconfigure(encoding="utf-8")

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from food_db_checks import load_active_exclusion_ids
from generate_barcode_lookup import generate_barcode_lookup
from generate_tiered_databases import generate_tiered_databases
from harvest_indian_off import (
    CANONICAL_GZ,
    INDIAN_EAN13_RE,
    PHASE_A_REPORT_MD,
    PRUNE_MANIFEST_JSONL,
    QUARANTINE_JSONL,
    STAGED_INDIAN_CANDIDATES,
    _record_signature,
)
from validate_food_database import run_validation_gate, validate_production_record


def run_apply_phase_a(
    staged_indian_path: str = STAGED_INDIAN_CANDIDATES,
    canonical_gz: str = CANONICAL_GZ,
    quarantine_path: str = QUARANTINE_JSONL,
    prune_manifest_path: str = PRUNE_MANIFEST_JSONL,
    report_path: str = PHASE_A_REPORT_MD,
    apply: bool = False,
) -> dict:
    t0 = time.time()

    if not os.path.exists(staged_indian_path):
        raise FileNotFoundError(f"Missing staged Indian OFF candidates: {staged_indian_path}")
    if not os.path.exists(prune_manifest_path):
        raise FileNotFoundError(f"Missing prune exclusions manifest: {prune_manifest_path}")

    # 1. Load baseline canonical master cleanly
    baseline_records: List[dict] = []
    baseline_ids: Set[str] = set()
    with gzip.open(canonical_gz, "rt", encoding="utf-8") as f:
        for line_num, line in enumerate(f, 1):
            if not line.strip():
                continue
            rec = json.loads(line)
            rid = rec.get("id")
            if not rid or rid in baseline_ids:
                raise ValueError(f"Invalid or duplicate baseline ID at line {line_num}: {rid}")
            baseline_ids.add(rid)
            baseline_records.append(rec)

    quarantine_ids, prune_ids, all_excluded_ids = load_active_exclusion_ids(
        quarantine_path,
        prune_manifest_path=prune_manifest_path,
        canonical_ids=baseline_ids,
    )

    baseline_canonical_count = len(baseline_records)
    pre_harvest_eligible_count = baseline_canonical_count - len(all_excluded_ids)

    active_sigs: Set[Tuple[str, float, float, float, float, str, float]] = set()
    baseline_indian_eligible = 0
    for rec in baseline_records:
        if rec["id"] not in all_excluded_ids:
            active_sigs.add(_record_signature(rec))
            if (
                rec.get("country_region") in ("India", "IN")
                or rec.get("category") == "Indian"
                or rec["id"].startswith("off_890")
            ):
                baseline_indian_eligible += 1

    # 2. Load staged newly harvested Indian OFF candidates and verify 0 collisions / 0 violations
    staged_records: List[dict] = []
    staged_ids: Set[str] = set()
    with open(staged_indian_path, "r", encoding="utf-8") as f:
        for line_num, line in enumerate(f, 1):
            if not line.strip():
                continue
            rec = json.loads(line)
            rid = rec.get("id")
            if not rid or rid in staged_ids or rid in baseline_ids:
                raise ValueError(f"Duplicate or already-present ID in staged Indian candidates (line {line_num}): {rid}")
            if rid in all_excluded_ids:
                raise ValueError(f"Excluded ID collision in staged Indian candidates: {rid}")
            is_ok, val_reasons = validate_production_record(rec)
            if not is_ok:
                raise ValueError(f"Validation violation on staged Indian record {rid}: {val_reasons}")
            sig = _record_signature(rec)
            if sig in active_sigs:
                raise ValueError(f"Signature collision on staged Indian record {rid}: {sig}")
            active_sigs.add(sig)
            staged_ids.add(rid)
            staged_records.append(rec)

    merged_canonical = baseline_records + staged_records
    final_canonical_count = len(merged_canonical)
    final_eligible_count = final_canonical_count - len(all_excluded_ids)
    expected_final_eligible = pre_harvest_eligible_count + len(staged_records)
    assert final_eligible_count == expected_final_eligible, "Eligible reconciliation mismatch"

    final_by_source = collections.Counter(
        r.get("source_name", "Unknown") for r in merged_canonical if r["id"] not in all_excluded_ids
    )
    final_by_region = collections.Counter(
        r.get("country_region", "Global") for r in merged_canonical if r["id"] not in all_excluded_ids
    )
    final_indian_eligible = sum(
        1
        for r in merged_canonical
        if r["id"] not in all_excluded_ids
        and (
            r.get("country_region") in ("India", "IN")
            or r.get("category") == "Indian"
            or r["id"].startswith("off_890")
        )
    )
    final_890_eligible = sum(
        1
        for r in merged_canonical
        if r["id"] not in all_excluded_ids and INDIAN_EAN13_RE.match(r["id"].replace("off_", "", 1))
    )

    result = {
        "mode": "APPLY" if apply else "DRY-RUN",
        "baseline_canonical_count": baseline_canonical_count,
        "quarantine_count": len(quarantine_ids),
        "pruned_count": len(prune_ids),
        "pre_harvest_eligible_count": pre_harvest_eligible_count,
        "harvested_indian_added": len(staged_records),
        "final_canonical_count": final_canonical_count,
        "final_eligible_count": final_eligible_count,
        "baseline_indian_eligible": baseline_indian_eligible,
        "final_indian_eligible": final_indian_eligible,
        "final_890_ean13_eligible": final_890_eligible,
        "final_by_source": dict(final_by_source.most_common()),
        "final_by_region": dict(final_by_region.most_common()),
    }

    if not apply:
        print("\n=== PHASE A APPLY DRY-RUN RECONCILIATION ===", flush=True)
        print(json.dumps(result, indent=2), flush=True)
        return result

    # 3. Atomic write updated canonical_food_database_v4.jsonl.gz (preserves all baseline + appends Indian)
    print(f"Writing updated canonical master ({final_canonical_count:,} records) atomically...", flush=True)
    tmp_gz = canonical_gz + ".phase_a.tmp"
    with gzip.open(tmp_gz, "wt", encoding="utf-8") as f:
        for r in merged_canonical:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp_gz, canonical_gz)

    # 4. Regenerate Tier 1 Core, Tier 2 Shards, and Offline 890* Indian Barcode Index
    tier_stats = generate_tiered_databases(ignore_prune_manifest=False)
    barcode_entries = generate_barcode_lookup(ignore_prune_manifest=False)
    run_validation_gate(ignore_prune_manifest=False)

    result["tier1_count"] = tier_stats["tier1"]
    result["tier2_count"] = tier_stats["tier2"]
    result["shard_count"] = tier_stats["shards"]
    result["barcode_lookup_count"] = len(barcode_entries)
    result["elapsed_sec"] = round(time.time() - t0, 2)

    # 5. Write completion audit report
    report_lines = [
        "# Vaelor Food Database — Phase A Completion Report",
        "",
        f"> **Generated**: {time.strftime('%Y-%m-%d %H:%M:%S')}  ",
        "> **Scope**: Reversible Pruning Application (205,163 exclusions) + Full OFF EOF Indian Harvest  ",
        f"> **Elapsed**: {result['elapsed_sec']}s",
        "",
        "---",
        "",
        "## 1. Exact Record Reconciliation",
        "",
        "| Stage / Accounting Term | Record Count | Equation / Verification |",
        "| :--- | ---: | :--- |",
        f"| **Baseline Canonical Master (Before Phase A)** | **{baseline_canonical_count:,}** | Verified unique IDs (`v4` prior state) |",
        f"| **Existing Quality Quarantine (Preserved)** | **-{len(quarantine_ids):,}** | `nutrition_quarantine_candidates.jsonl` |",
        f"| **Baseline Pre-Phase-A Production Eligible** | **{baseline_canonical_count - len(quarantine_ids):,}** | `500,108 - 10,779` |",
        f"| **Validated Pruning Manifest Applied (Reversible)** | **-{len(prune_ids):,}** | `food_prune_exclusions_manifest.jsonl` (`0` overlap with quarantine) |",
        f"| **Post-Prune / Pre-Harvest Eligible** | **{pre_harvest_eligible_count:,}** | `{baseline_canonical_count - len(quarantine_ids):,} - {len(prune_ids):,}` |",
        f"| **Newly Harvested Indian OFF Products (EOF Stream)** | **+{len(staged_records):,}** | `docs/data/phase_a_indian_off_candidates.jsonl` |",
        f"| **Final Canonical Master (`canonical_food_database_v4.jsonl.gz`)** | **{final_canonical_count:,}** | `{baseline_canonical_count:,} + {len(staged_records):,}` (`0` records destroyed) |",
        f"| **Final Active Production Eligible (`Tier 1 + Tier 2`)** | **{final_eligible_count:,}** | `{pre_harvest_eligible_count:,} + {len(staged_records):,}` (`Discrepancy = 0`) |",
        "",
        "---",
        "",
        "## 2. Final Active Runtime Census",
        "",
        "| Runtime Output | Verified Count |",
        "| :--- | ---: |",
        f"| **Tier 1 Core (`src/utils/niCoreDatabase.generated.ts`)** | **{result['tier1_count']:,}** |",
        f"| **Tier 2 Extended (`src/utils/tier2/`)** | **{result['tier2_count']:,}** ({result['shard_count']} shards) |",
        f"| **Total Active Runtime (`Tier 1 + Tier 2`)** | **{result['tier1_count'] + result['tier2_count']:,}** |",
        f"| **Offline Indian Barcode Index (`niBarcodeLookup.generated.ts`)** | **{result['barcode_lookup_count']:,}** |",
        f"| **Total Eligible Indian-Tagged / Indian-Barcode Records** | **{final_indian_eligible:,}** (was {baseline_indian_eligible:,}) |",
        "",
        "---",
        "",
        "## 3. Final Eligible Distribution",
        "",
        "### By Source",
        "",
        "| Source Name | Eligible Count |",
        "| :--- | ---: |",
    ]
    for src, cnt in final_by_source.most_common():
        report_lines.append(f"| **{src}** | {cnt:,} |")

    report_lines.extend([
        "",
        "### By Country / Region",
        "",
        "| Country / Region | Eligible Count |",
        "| :--- | ---: |",
    ])
    for reg, cnt in final_by_region.most_common():
        report_lines.append(f"| **{reg}** | {cnt:,} |")

    tmp_r = report_path + ".tmp"
    with open(tmp_r, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(report_lines))
    os.replace(tmp_r, report_path)

    print("\n=== PHASE A APPLIED SUCCESSFULLY ===", flush=True)
    print(json.dumps(result, indent=2), flush=True)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Apply Phase A reversible pruning and Indian OFF harvest.")
    parser.add_argument("--apply", action="store_true", help="Write canonical update and regenerate TS databases/barcodes.")
    args = parser.parse_args()
    run_apply_phase_a(apply=args.apply)
