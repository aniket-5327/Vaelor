#!/usr/bin/env python3
"""
generate_provenance_hold_manifest.py — Deterministic, reversible provenance hold manifest generator.

Identifies active eligible records whose provenance is unverified, inaccurate, or pending
commercial/ODbL clearance (Open Food Facts, Vaelor Native, ICMR-NIN IFCT 2017, ICMR-NIN NVIF,
INDB 2024) while preserving canonical_food_database_v4.jsonl.gz, quarantine, and the existing
prune exclusions manifest completely untouched.
"""

from __future__ import annotations

import argparse
import collections
import gzip
import json
import os
import sys
from typing import Dict, Optional

sys.stdout.reconfigure(encoding="utf-8")

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from food_db_checks import load_active_exclusion_ids

CANONICAL_GZ = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl.gz")
QUARANTINE_JSONL = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
PRUNE_MANIFEST_JSONL = os.path.join(REPO_ROOT, "docs", "data", "food_prune_exclusions_manifest.jsonl")
DEFAULT_HOLD_MANIFEST = os.path.join(REPO_ROOT, "docs", "data", "provenance_hold_manifest.jsonl")

ALLOWED_PRODUCTION_SOURCES = frozenset({"USDA SR Legacy", "USDA Foundation", "USDA FNDDS"})

HOLD_REASON_BY_SOURCE: Dict[str, str] = {
    "Open Food Facts Bulk Stream": "PROVENANCE_HOLD_OFF_ODBL_COMPLIANCE_PENDING",
    "Open Food Facts": "PROVENANCE_HOLD_OFF_ODBL_COMPLIANCE_PENDING",
    "Vaelor Native": "PROVENANCE_HOLD_UNVERIFIED_NATIVE_CITATION",
    "ICMR-NIN IFCT 2017": "PROVENANCE_HOLD_IFCT_PERMISSION_AND_AGPL_REVIEW",
    "ICMR-NIN NVIF": "PROVENANCE_HOLD_NVIF_PERMISSION_REVIEW",
    "INDB 2024 (Anuvaad / NIN)": "PROVENANCE_HOLD_INDB_UPSTREAM_IFCT_REVIEW",
}


def build_provenance_hold_manifest(
    canonical_gz: str = CANONICAL_GZ,
    quarantine_path: str = QUARANTINE_JSONL,
    prune_manifest_path: str = PRUNE_MANIFEST_JSONL,
    output_path: Optional[str] = DEFAULT_HOLD_MANIFEST,
    dry_run: bool = False,
) -> dict:
    """Build and optionally write the deterministic, reversible provenance hold manifest."""
    quarantine_ids, prune_ids, base_excluded = load_active_exclusion_ids(
        quarantine_path, prune_manifest_path=prune_manifest_path
    )

    canonical_ids = set()
    active_by_source: collections.Counter[str] = collections.Counter()
    held_by_source: collections.Counter[str] = collections.Counter()
    retained_by_source: collections.Counter[str] = collections.Counter()
    hold_rows = []
    total_canonical = 0

    with gzip.open(canonical_gz, "rt", encoding="utf-8") as f:
        for line_num, line in enumerate(f, 1):
            if not line.strip():
                continue
            total_canonical += 1
            rec = json.loads(line)
            rid = rec.get("id")
            if not rid:
                raise ValueError(f"Canonical record missing id at line {line_num}")
            if rid in canonical_ids:
                raise ValueError(f"Duplicate canonical id: {rid}")
            canonical_ids.add(rid)

            if rid in base_excluded:
                continue

            src = rec.get("source_name") or ""
            active_by_source[src] += 1
            if src in ALLOWED_PRODUCTION_SOURCES:
                retained_by_source[src] += 1
                continue

            reason = HOLD_REASON_BY_SOURCE.get(src)
            if not reason:
                raise ValueError(f"Unexpected unapproved source_name '{src}' on active record {rid}")

            held_by_source[src] += 1
            hold_rows.append(
                {
                    "id": rid,
                    "source_name": src,
                    "food_name": rec.get("food_name", ""),
                    "hold_reason": reason,
                }
            )

    if quarantine_ids - canonical_ids:
        raise ValueError("Orphan quarantine IDs not in canonical")
    if prune_ids - canonical_ids:
        raise ValueError("Orphan prune manifest IDs not in canonical")

    hold_rows.sort(key=lambda row: row["id"])

    if not dry_run and output_path:
        os.makedirs(os.path.dirname(output_path), exist_ok=True)
        tmp_path = output_path + ".tmp"
        with open(tmp_path, "w", encoding="utf-8", newline="\n") as out:
            for row in hold_rows:
                out.write(json.dumps(row, ensure_ascii=False) + "\n")
        os.replace(tmp_path, output_path)

    return {
        "mode": "DRY-RUN" if dry_run else "APPLIED",
        "total_canonical": total_canonical,
        "quarantine_count": len(quarantine_ids),
        "prune_manifest_count": len(prune_ids),
        "pre_hold_active_count": sum(active_by_source.values()),
        "held_count": len(hold_rows),
        "held_by_source": dict(held_by_source.most_common()),
        "retained_count": sum(retained_by_source.values()),
        "retained_by_source": dict(retained_by_source.most_common()),
        "output_path": output_path,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate reversible provenance_hold_manifest.jsonl.")
    parser.add_argument("--out", default=DEFAULT_HOLD_MANIFEST, help="Output JSONL path for hold manifest.")
    parser.add_argument("--dry-run", action="store_true", help="Compute hold manifest summary without writing.")
    args = parser.parse_args()
    summary = build_provenance_hold_manifest(output_path=args.out, dry_run=args.dry_run)
    print(json.dumps(summary, indent=2, ensure_ascii=False))
