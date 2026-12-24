#!/usr/bin/env python3
"""
scripts/audit_cofid_ogl.py

Read-only provenance & UK Open Government Licence v3.0 (OGL) exclusion evaluator for
McCance and Widdowson's Composition of Foods Integrated Dataset (CoFID 2021).

Implements an explicit per-row gate separating Crown analytical survey citations from
external third-party literature/data citations, AND exposes the structural limitation
documented in CoFID's User Guide (prose "Main data references" only cover primary sources
"where known", with no per-row copyright boolean column). Because third-party non-OGL
fragments cannot be proven absent with certainty from the spreadsheet schema alone,
`is_cofid_safe_for_production_ingestion()` returns False by policy unless manually cleared.
"""

from __future__ import annotations

import argparse
import collections
import json
import os
import re
import xml.etree.ElementTree as ET
import zipfile
from typing import Dict, Tuple

CROWN_SURVEY_ALLOW_RE = re.compile(
    r"^(?:Reviewed \d{4}\.\s*)?(?:DH|PHE|LGC|IFR|QIB|ADAS|Aspland and James|Direct Laboratories|University of Leeds)\b",
    re.I,
)

THIRD_PARTY_OR_AMBIGUOUS_RE = re.compile(
    r"gopalan|wu leung|wharton|usda|\bsr\d+\b|sorrento|bolton-smith|haytowitz|lewis|marsh|paul|"
    r"holland|caribbean|chughtai|polacchi|posati|visser|mccarthy|cutrufelli|industry|manufacturer|"
    r"literature|personal|calculated|updated|as\s|mw[0-9]|supplement|recipe|journal|br\.?\s*j|"
    r"estimated|from\s+\d|fao|nevo|dtu",
    re.I,
)


def classify_cofid_row(main_ref: str, description: str, footnote: str = "") -> Tuple[str, str]:
    """Classify a single CoFID Proximates row into strict Crown-survey candidate vs excluded reason."""
    ref = (main_ref or "").strip()
    desc = (description or "").strip()
    foot = (footnote or "").strip()

    if not ref:
        return ("excluded", "missing_reference")
    if THIRD_PARTY_OR_AMBIGUOUS_RE.search(ref):
        return ("excluded", "third_party_or_ambiguous_ref")
    if THIRD_PARTY_OR_AMBIGUOUS_RE.search(desc):
        return ("excluded", "third_party_or_literature_desc")
    if THIRD_PARTY_OR_AMBIGUOUS_RE.search(foot):
        return ("excluded", "third_party_or_ambiguous_footnote")
    if CROWN_SURVEY_ALLOW_RE.match(ref):
        return ("strict_crown_candidate", "crown_analytical_report")
    return ("excluded", "unrecognized_reference_origin")


def audit_cofid_xlsx(xlsx_path: str) -> Dict[str, object]:
    """Audit all data rows in CoFID '1.3 Proximates' and return deterministic disposition counts."""
    ns = {
        "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    }
    with zipfile.ZipFile(xlsx_path) as z:
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rel_map = {el.attrib["Id"]: el.attrib["Target"] for el in rels}
        sheets = {
            sh.attrib["name"]: rel_map[sh.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]]
            for sh in wb.findall(".//m:sheet", ns)
        }
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", ns):
                shared.append("".join(t.text or "" for t in si.findall(".//m:t", ns)))

        root = ET.fromstring(z.read("xl/" + sheets["1.3 Proximates"].lstrip("/")))
        rows = []
        for row in root.findall(".//m:sheetData/m:row", ns):
            vals = {}
            mx = -1
            for c in row.findall("m:c", ns):
                ref = c.attrib.get("r", "")
                ci = 0
                for ch in ref:
                    if ch.isalpha():
                        ci = ci * 26 + (ord(ch.upper()) - ord("A") + 1)
                ci = (ci - 1) if ref else (mx + 1)
                mx = max(mx, ci)
                t = c.attrib.get("t", "")
                v = c.find("m:v", ns)
                val = (
                    shared[int(v.text)]
                    if (v is not None and v.text is not None and t == "s")
                    else (v.text if v is not None else "")
                )
                vals[ci] = val
            if mx >= 0:
                rows.append([vals.get(i, "") for i in range(mx + 1)])

    counts: collections.Counter = collections.Counter()
    reasons: collections.Counter = collections.Counter()
    total = 0
    for r in rows[3:]:
        if not r or not str(r[0]).strip():
            continue
        total += 1
        status, reason = classify_cofid_row(
            str(r[5]) if len(r) > 5 else "",
            str(r[2]) if len(r) > 2 else "",
            str(r[6]) if len(r) > 6 else "",
        )
        counts[status] += 1
        reasons[reason] += 1

    return {
        "total_rows": total,
        "dispositions": dict(counts),
        "reasons": dict(reasons),
        "has_per_row_license_column": False,
        "safe_for_automated_production_ingestion": False,
        "blocking_reason": (
            "CoFID 2021 lacks a machine-verifiable per-row license column; User Guide (p.5) notes "
            "Main data references reflect only the 'main data source... where known', leaving secondary "
            "nutrients, Updated recipes (510+), and external contractor/university IP boundaries requiring legal review."
        ),
    }


def main():
    parser = argparse.ArgumentParser(description="Audit CoFID 2021 XLSX OGL third-party exclusion feasibility.")
    parser.add_argument("xlsx_path")
    args = parser.parse_args()
    print(json.dumps(audit_cofid_xlsx(args.xlsx_path), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
