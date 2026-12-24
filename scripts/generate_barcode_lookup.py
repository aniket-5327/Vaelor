#!/usr/bin/env python3
"""
Generate a compact, bounded offline barcode lookup index for verified Indian EAN-13 (890...)
products from the canonical Vaelor food database.

Usage:
    python scripts/generate_barcode_lookup.py
"""

import datetime
import gzip
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from food_db_checks import load_all_exclusion_ids

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CANONICAL_PATH = os.path.join(ROOT_DIR, "docs", "data", "canonical_food_database_v4.jsonl.gz")
QUARANTINE_PATH = os.path.join(ROOT_DIR, "docs", "data", "nutrition_quarantine_candidates.jsonl")
PRUNE_MANIFEST_PATH = os.path.join(ROOT_DIR, "docs", "data", "food_prune_exclusions_manifest.jsonl")
PROVENANCE_HOLD_PATH = os.path.join(ROOT_DIR, "docs", "data", "provenance_hold_manifest.jsonl")
BARCODE_OVERLAY_PATH = os.path.join(ROOT_DIR, "docs", "data", "phase_a_indian_barcodes_890.jsonl")
OUT_PATH = os.path.join(ROOT_DIR, "src", "utils", "niBarcodeLookup.generated.ts")

INDIAN_EAN13_RE = re.compile(r"^off_(890\d{10})$")


def _build_entry(r: dict) -> dict | None:
    name = str(r.get("food_name") or "").strip()
    if not name:
        return None
    cal = r.get("calories")
    pro = r.get("protein_g")
    carb = r.get("carbohydrates_g")
    fat = r.get("fat_g")
    if cal is None or pro is None or carb is None or fat is None:
        return None
    sw = r.get("serving_weight_g")
    has_serving = isinstance(sw, (int, float)) and sw > 0
    serving_grams = round(float(sw), 1) if has_serving else 100.0
    raw_display = str(r.get("serving_size") or "").strip()
    serving_display = raw_display[:64] if raw_display else f"{int(serving_grams) if serving_grams == int(serving_grams) else serving_grams}g"
    return {
        "name": name,
        "calories": round(float(cal)),
        "protein": round(float(pro), 1),
        "carbs": round(float(carb), 1),
        "fat": round(float(fat), 1),
        "servingSizeGrams": serving_grams,
        "servingSizeDisplay": serving_display,
        "hasServingSize": has_serving,
        "sourceName": str(r.get("source_name") or "Open Food Facts"),
    }


def _load_held_sources(hold_manifest_path: str) -> set[str]:
    """Loads distinct source_name values currently held by provenance_hold_manifest.jsonl."""
    sources: set[str] = set()
    if not hold_manifest_path or not os.path.exists(hold_manifest_path):
        return sources
    with open(hold_manifest_path, "r", encoding="utf-8") as f:
        for line in f:
            line_s = line.strip()
            if not line_s:
                continue
            rec = json.loads(line_s)
            src = rec.get("source_name")
            if isinstance(src, str) and src:
                sources.add(src)
    return sources


def generate_barcode_lookup(
    ignore_prune_manifest: bool = False,
    ignore_provenance_hold: bool = False,
) -> dict[str, dict]:
    prune_path = None if ignore_prune_manifest else PRUNE_MANIFEST_PATH
    hold_path = None if ignore_provenance_hold else PROVENANCE_HOLD_PATH
    _, _, _, excluded_ids = load_all_exclusion_ids(
        QUARANTINE_PATH,
        prune_manifest_path=prune_path,
        provenance_hold_path=hold_path,
    )
    held_sources = set() if ignore_provenance_hold else _load_held_sources(PROVENANCE_HOLD_PATH)
    entries: dict[str, dict] = {}

    with gzip.open(CANONICAL_PATH, "rt", encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            rid = r.get("id") or ""
            if not rid or rid in excluded_ids:
                continue
            if str(r.get("source_name") or "") in held_sources:
                continue
            m = INDIAN_EAN13_RE.match(rid)
            if not m:
                continue
            barcode = m.group(1)
            if barcode in entries:
                continue
            entry = _build_entry(r)
            if entry is not None:
                entries[barcode] = entry

    # Include valid deduplicated 890* pack-size barcodes from Phase A Indian EOF harvest
    if not ignore_prune_manifest and os.path.exists(BARCODE_OVERLAY_PATH):
        with open(BARCODE_OVERLAY_PATH, "r", encoding="utf-8") as bf:
            for line in bf:
                if not line.strip():
                    continue
                r = json.loads(line)
                rid = r.get("id") or ""
                if not rid or rid in excluded_ids:
                    continue
                if str(r.get("source_name") or "Open Food Facts") in held_sources:
                    continue
                m = INDIAN_EAN13_RE.match(rid)
                if not m:
                    continue
                barcode = m.group(1)
                if barcode in entries:
                    continue
                entry = _build_entry(r)
                if entry is not None:
                    entries[barcode] = entry

    sorted_entries = dict(sorted(entries.items(), key=lambda kv: kv[0]))
    today = datetime.date.today().isoformat()

    compact_json = json.dumps(sorted_entries, separators=(",", ":"), ensure_ascii=False)
    lines = [
        "// AUTO-GENERATED BY scripts/generate_barcode_lookup.py — DO NOT EDIT MANUALLY.",
        f"// Snapshot: {today} | Source: docs/data/canonical_food_database_v4.jsonl.gz",
        f"// Scope: Verified non-excluded Indian EAN-13 (off_890*) records ({len(sorted_entries)} entries)",
        "",
        "export interface BundledBarcodeEntry {",
        "  name: string;",
        "  calories: number;",
        "  protein: number;",
        "  carbs: number;",
        "  fat: number;",
        "  servingSizeGrams: number;",
        "  servingSizeDisplay: string;",
        "  hasServingSize: boolean;",
        "  sourceName: string;",
        "}",
        "",
        f"export const NI_BARCODE_LOOKUP: Record<string, BundledBarcodeEntry> = {compact_json};",
        "",
    ]

    with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as out:
        out.write("\n".join(lines))

    return sorted_entries


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Generate compact offline 890* Indian barcode lookup.")
    parser.add_argument("--ignore-prune-manifest", action="store_true", help="Ignore prune manifest exclusions.")
    parser.add_argument(
        "--ignore-provenance-hold",
        action="store_true",
        help="Ignore provenance hold manifest exclusions.",
    )
    args = parser.parse_args()
    result = generate_barcode_lookup(
        ignore_prune_manifest=args.ignore_prune_manifest,
        ignore_provenance_hold=args.ignore_provenance_hold,
    )
    size_bytes = os.path.getsize(OUT_PATH)
    print(f"Generated {OUT_PATH}")
    print(f"Entries: {len(result)} | Size: {size_bytes} bytes")
    for k in list(result.keys())[:5]:
        print(f"  {k}: {result[k]['name']} ({result[k]['calories']} kcal, {result[k]['servingSizeDisplay']})")
