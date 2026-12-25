#!/usr/bin/env python3
"""
build_tier2_sqlite.py — Builds the commercial-safe offline Tier 2 SQLite database
(android/app/src/main/assets/food_db_tier2.sqlite) with Android API 24+-compatible
FTS4 (unicode61) and partial B-Tree barcode index directly from:
  1. Anuvaad INDB 2024 cooked Indian recipes (asc_manual, bfp_manual, open_source_recipes only)
  2. Health Canada Canadian Nutrient File (CNF) 2026 (OGL - Canada)
  3. USDA FoodData Central Branded Foods Oct 2026 (CC0 1.0, streamed from ZIP)
"""

from __future__ import annotations

import argparse
import collections
import csv
import datetime as dt
import hashlib
import io
import json
import os
import re
import sqlite3
import sys
import time
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from typing import Dict, List, Optional, Set, Tuple

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPTS_DIR)
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from ingest_indian_sources import is_plausible_indb_cooked_dish
DEFAULT_OUTPUT_DB = os.path.join(REPO_ROOT, "android", "app", "src", "main", "assets", "food_db_tier2.sqlite")
DEFAULT_TIER1_TS = os.path.join(REPO_ROOT, "src", "utils", "niCoreDatabase.generated.ts")
DEFAULT_INDB_XLSX = r"C:\Users\anike\.gemini\antigravity\brain\e2b04149-7e4f-4e1a-9dea-8567e679821a\scratch\_INDB_2024.xlsx"
DEFAULT_CNF_ZIP = r"C:\Dev\Vaelor_data\cnf_2026.zip"
DEFAULT_USDA_BRANDED_ZIP = r"C:\Dev\Vaelor_data\usda_branded.zip"
DEFAULT_MAX_BRANDED = 75000

SOURCE_INDB = "anuvaad_indb_2024"
SOURCE_CNF = "canada_cnf_2026"
SOURCE_USDA_BRANDED = "usda_branded_2026"

ALLOWED_INDB_PRIMARY_SOURCES = frozenset({"asc_manual", "bfp_manual", "open_source_recipes"})
EXCLUDED_INDB_PRIMARY_SOURCES = frozenset({"ifct2017", "ifct2004", "ukfct", "usda"})

PIECE_UNIT_KEYWORDS = frozenset({
    "piece", "roti", "chapati", "chappati", "paratha", "parantha", "naan", "kulcha",
    "puri", "poori", "idli", "dosa", "vada", "kofta", "samosa", "pakora", "cutlet",
    "tikki", "laddu", "ladoo", "barfi", "burfi", "gulab", "sandwich", "toast", "slice",
    "pancake", "cheela", "chilla", "dhokla", "kachori", "bhatura", "uttapam", "appam",
    "muffin", "cookie", "biscuit", "bun", "roll", "wrap", "egg", "patty", "kebab", "kabab",
})

KEEP_UPPER_TOKENS = frozenset({
    "USA", "US", "UK", "BBQ", "IPA", "XL", "XXL", "XS", "MCT", "BCAA", "EAA",
    "WPI", "WPC", "DHA", "EPA", "HDL", "LDL", "MSG", "GMO", "USDA", "B12", "D3",
    "II", "III", "IV", "OG", "PB", "GF", "NF", "LF",
})

UNIT_LOWER_TOKENS = frozenset({"OZ", "FL", "ML", "G", "KG", "LB", "LBS", "MG", "GAL", "QT", "PT", "CT", "PK", "PC", "PCS"})

_BARCODE_RE = re.compile(r"^\d{8,14}$")
_SERVING_NUM_UNIT_RE = re.compile(r"(\d+(?:\.\d+)?)\s*(g|gm|gms|gram|grams|ml|oz|fl\s*oz)\b", re.I)
_MULTI_SPACE_RE = re.compile(r"\s+")
_APOSTROPHE_RE = re.compile(r"['’‘`]")
_PUNCT_RE = re.compile(r"[-–—_.,/#!$%^&*;:{}=~()[\]]")
_TOKEN_WORD_RE = re.compile(r"[A-Za-z0-9]+")


def normalize_text(text: str) -> str:
    """Mirror src/utils/foodSearch.ts normalizeSearchText()."""
    if not text:
        return ""
    s = unicodedata.normalize("NFKD", text)
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = s.lower()
    s = _APOSTROPHE_RE.sub("", s)
    s = _PUNCT_RE.sub(" ", s)
    return _MULTI_SPACE_RE.sub(" ", s).strip()


def smart_title_text(text: str) -> str:
    """Convert ALL-CAPS vendor strings into readable Title Case while preserving acronyms and units."""
    cleaned = _MULTI_SPACE_RE.sub(" ", (text or "").strip())
    if not cleaned:
        return ""
    letters = [ch for ch in cleaned if ch.isalpha()]
    if not letters:
        return cleaned
    upper_ratio = sum(1 for ch in letters if ch.isupper()) / len(letters)
    if upper_ratio < 0.72:
        return cleaned

    def fix_word(match: re.Match[str]) -> str:
        w = match.group(0)
        uw = w.upper()
        if uw in KEEP_UPPER_TOKENS:
            return uw
        if uw in UNIT_LOWER_TOKENS:
            return uw.lower()
        if len(w) <= 1:
            return w.lower() if match.start() > 0 else w.upper()
        if w.isdigit():
            return w
        if re.match(r"^\d+[A-Za-z]+$", w):
            return w.lower()
        return w[0].upper() + w[1:].lower()

    out = _TOKEN_WORD_RE.sub(fix_word, cleaned)
    # Restore possessive 's / contractions after apostrophe
    out = re.sub(r"(['’])([A-Z])\b", lambda m: m.group(1) + m.group(2).lower(), out)
    # Always capitalize the very first alphabetic character
    out = re.sub(r"^([^A-Za-z]*)([a-z])", lambda m: m.group(1) + m.group(2).upper(), out)
    return out


def format_branded_display_name(brand_name: str, description: str) -> str:
    """Format 'Brand Name — Product Description', avoiding duplicate brand prefixes."""
    raw_desc = _MULTI_SPACE_RE.sub(" ", (description or "").strip())
    raw_brand = _MULTI_SPACE_RE.sub(" ", (brand_name or "").strip())
    clean_desc = smart_title_text(raw_desc)
    clean_brand = smart_title_text(raw_brand)
    if not clean_brand:
        return clean_desc
    norm_brand = normalize_text(clean_brand)
    norm_desc = normalize_text(clean_desc)
    if not norm_brand:
        return clean_desc
    if norm_desc == norm_brand or norm_desc.startswith(norm_brand + " "):
        return clean_desc
    return f"{clean_brand} — {clean_desc}"


def normalize_barcode(raw: str) -> Optional[str]:
    """Validate 8-14 digits-only GTIN/UPC and strip GTIN-14 '00' padding back to UPC-A."""
    s = (raw or "").strip()
    if not _BARCODE_RE.match(s):
        return None
    if len(s) == 14 and s.startswith("00"):
        return s[2:]
    return s


def barcode_dedup_key(barcode: str) -> str:
    return barcode.lstrip("0") or barcode


def parse_float(val: object) -> Optional[float]:
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    try:
        v = float(s)
    except ValueError:
        return None
    if v != v or v in (float("inf"), float("-inf")):
        return None
    return v


def is_valid_macros(cal: Optional[float], pro: Optional[float], carb: Optional[float], fat: Optional[float], check_atwater: bool) -> bool:
    if cal is None or pro is None or carb is None or fat is None:
        return False
    if not (0.0 <= cal <= 950.0):
        return False
    if not (0.0 <= pro <= 100.0 and 0.0 <= carb <= 100.0 and 0.0 <= fat <= 100.0):
        return False
    if (pro + carb + fat) > 105.0:
        return False
    if check_atwater and cal > 0.0:
        atwater = 4.0 * pro + 4.0 * carb + 9.0 * fat
        if abs(cal - atwater) > max(80.0, 0.35 * cal):
            return False
    return True


def load_tier1_normalized_names(tier1_ts_path: str) -> Set[str]:
    """Parse normalized names from src/utils/niCoreDatabase.generated.ts for deduplication."""
    if not tier1_ts_path or not os.path.exists(tier1_ts_path):
        raise FileNotFoundError(f"Tier 1 core database file not found: {tier1_ts_path}")
    with open(tier1_ts_path, "r", encoding="utf-8") as f:
        text = f.read()
    match = re.search(r"JSON\.parse\(`(.*)`\);", text, re.S)
    if not match:
        raise ValueError(f"Could not locate RAW_DATA JSON.parse payload in {tier1_ts_path}")
    unescaped = match.group(1).replace("\\$", "$").replace("\\`", "`").replace("\\\\", "\\")
    rows = json.loads(unescaped)
    return {normalize_text(str(row[0])) for row in rows if row and row[0]}


def _xlsx_col_to_idx(ref: str) -> int:
    idx = 0
    for ch in ref:
        if ch.isalpha():
            idx = idx * 26 + (ord(ch.upper()) - ord("A") + 1)
    return idx - 1


def load_indb_cooked_recipes(xlsx_path: str) -> Tuple[List[tuple], dict]:
    """
    Load strictly cooked Indian recipes from Anuvaad INDB 2024 XLSX sheet 'INDB'.
    Includes ONLY primarysource in {'asc_manual', 'bfp_manual', 'open_source_recipes'}.
    """
    if not os.path.exists(xlsx_path):
        raise FileNotFoundError(f"INDB 2024 workbook not found: {xlsx_path}")

    ns = {
        "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
        "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
    }
    with zipfile.ZipFile(xlsx_path, "r") as z:
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        rel_map = {el.attrib["Id"]: el.attrib["Target"] for el in rels}
        sheet_target = None
        for sh in wb.findall(".//m:sheet", ns):
            if sh.attrib.get("name") == "INDB":
                rid = sh.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
                target = rel_map[rid].lstrip("/")
                sheet_target = target if target.startswith("xl/") else f"xl/{target}"
                break
        if not sheet_target:
            raise ValueError("Sheet 'INDB' not found in INDB 2024 workbook.")

        shared: List[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            sroot = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in sroot.findall("m:si", ns):
                shared.append("".join(t.text or "" for t in si.findall(".//m:t", ns)))

        sroot = ET.fromstring(z.read(sheet_target))
        raw_rows: List[List[str]] = []
        for row in sroot.findall(".//m:sheetData/m:row", ns):
            vals: Dict[int, str] = {}
            mx = -1
            for c in row.findall("m:c", ns):
                ref = c.attrib.get("r", "")
                ci = _xlsx_col_to_idx(ref) if ref else (mx + 1)
                mx = max(mx, ci)
                t = c.attrib.get("t", "")
                v = c.find("m:v", ns)
                if v is not None and v.text is not None:
                    val = shared[int(v.text)] if t == "s" else v.text
                else:
                    isel = c.find("m:is/m:t", ns)
                    val = isel.text if isel is not None else ""
                vals[ci] = val
            if mx >= 0:
                raw_rows.append([vals.get(i, "") for i in range(mx + 1)])

    header = [str(h).strip() for h in raw_rows[0]]
    skipped: collections.Counter[str] = collections.Counter()
    seen_norms: Set[str] = set()
    rows_out: List[tuple] = []

    for raw in raw_rows[1:]:
        d = dict(zip(header, raw + [""] * (len(header) - len(raw))))
        code = (d.get("food_code") or "").strip()
        if not code:
            continue
        primary = (d.get("primarysource") or "").strip().lower()
        if primary in EXCLUDED_INDB_PRIMARY_SOURCES:
            skipped[f"excluded_source:{primary}"] += 1
            continue
        if primary not in ALLOWED_INDB_PRIMARY_SOURCES:
            skipped[f"unlisted_source:{primary or 'empty'}"] += 1
            continue

        name = _MULTI_SPACE_RE.sub(" ", (d.get("food_name") or "").strip())
        norm = normalize_text(name)
        if not name or not norm:
            skipped["empty_name"] += 1
            continue
        if norm in seen_norms:
            skipped["duplicate_norm_name"] += 1
            continue

        cal = parse_float(d.get("energy_kcal"))
        pro = parse_float(d.get("protein_g"))
        carb = parse_float(d.get("carb_g"))
        fat = parse_float(d.get("fat_g"))
        if not is_valid_macros(cal, pro, carb, fat, check_atwater=False):
            skipped["invalid_macros"] += 1
            continue
        if not is_plausible_indb_cooked_dish(d):
            skipped["implausible_indb_cooked_dish"] += 1
            continue
        assert cal is not None and pro is not None and carb is not None and fat is not None

        unit_cal = parse_float(d.get("unit_serving_energy_kcal"))
        if unit_cal is not None and unit_cal > 0.0 and cal > 0.0:
            raw_serv = (unit_cal / cal) * 100.0
            serving_g = round(max(10.0, min(1000.0, raw_serv)), 1)
        else:
            serving_g = 150.0

        serv_unit = _MULTI_SPACE_RE.sub(" ", (d.get("servings_unit") or "").strip())
        if serv_unit:
            serving_display = f"1 {serv_unit} ({serving_g:g}g)"
        else:
            serving_display = f"1 serving ({serving_g:g}g)"

        unit_tokens = set(re.findall(r"[a-z]+", serv_unit.lower()))
        grams_per_piece: Optional[float] = serving_g if (unit_tokens & PIECE_UNIT_KEYWORDS) else None

        category = _MULTI_SPACE_RE.sub(" ", (d.get("food_group_nin") or "").strip()) or "Indian"

        seen_norms.add(norm)
        rows_out.append((
            name,
            norm,
            round(cal, 1),
            round(pro, 1),
            round(carb, 1),
            round(fat, 1),
            category,
            serving_g,
            grams_per_piece,
            serving_display,
            None,
            SOURCE_INDB,
        ))

    return rows_out, {
        "rows_emitted": len(rows_out),
        "skipped": dict(skipped),
    }


def _resolve_cnf_macro_codes(z: zipfile.ZipFile) -> Dict[str, str]:
    resolved: Dict[str, str] = {}
    with z.open("Nutrient_Name.csv", "r") as fh:
        reader = csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace"))
        for row in reader:
            code = (row.get("Nutrient_Code") or "").strip()
            tag = (row.get("Tagname") or "").strip().upper()
            sym = (row.get("Nutrient_Symbol") or "").strip().upper()
            name_en = (row.get("Nutrient_Name_EN") or "").strip().lower()
            unit = (row.get("Nutrient_Unit") or "").strip().lower()
            if (tag == "ENERC_KCAL" or sym == "KCAL" or ("energy" in name_en and "kilocalorie" in unit)) and "kcal" not in resolved:
                resolved["kcal"] = code
            elif (tag == "PROCNT" or sym == "PROT" or name_en == "protein") and "pro" not in resolved:
                resolved["pro"] = code
            elif (tag == "CHOCDF" or sym == "CARB" or name_en.startswith("carbohydrate, total")) and "carb" not in resolved:
                resolved["carb"] = code
            elif (tag == "FAT" or sym == "FAT" or name_en == "fat (total lipids)") and "fat" not in resolved:
                resolved["fat"] = code
    missing = [k for k in ("kcal", "pro", "carb", "fat") if k not in resolved]
    if missing:
        raise ValueError(f"Failed to resolve CNF macro nutrient codes: missing {missing}")
    return resolved


def load_cnf_2026(zip_path: str, tier1_norms: Set[str]) -> Tuple[List[tuple], dict]:
    """Stream Health Canada CNF 2026 directly from ZIP and skip exact Tier 1 duplicates."""
    if not os.path.exists(zip_path):
        raise FileNotFoundError(f"CNF 2026 ZIP not found: {zip_path}")

    skipped: collections.Counter[str] = collections.Counter()
    rows_out: List[tuple] = []

    with zipfile.ZipFile(zip_path, "r") as z:
        macro_codes = _resolve_cnf_macro_codes(z)
        code_to_key = {v: k for k, v in macro_codes.items()}

        groups: Dict[str, str] = {}
        with z.open("CNF_Food_Group.csv", "r") as fh:
            for row in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace")):
                gc = (row.get("CNF_Food_Group_Code") or "").strip()
                gd = _MULTI_SPACE_RE.sub(" ", (row.get("CNF_Food_Group_Description_EN") or "").strip())
                if gc and gd:
                    groups[gc] = gd

        measure_names: Dict[str, str] = {}
        with z.open("Measure_Name.csv", "r") as fh:
            for row in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace")):
                mc = (row.get("Measure_Code") or "").strip()
                md = _MULTI_SPACE_RE.sub(" ", (row.get("Measure_Description_and_Unit_EN") or "").strip())
                if mc and md:
                    measure_names[mc] = md

        # Measure_Type_Code '6' = User-defined serving measures (exclude '3' Refuse and '9' Yield).
        # In CNF 2026, Measure_Weight_Conversion is the gram weight of that measure.
        best_serving: Dict[str, Tuple[int, float, str]] = {}
        with z.open("Measure_Weight_Conversion.csv", "r") as fh:
            for row in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace")):
                if (row.get("Measure_Type_Code") or "").strip() != "6":
                    continue
                fc = (row.get("Food_Code") or "").strip()
                mc = (row.get("Measure_Code") or "").strip()
                wt = parse_float(row.get("Measure_Weight_Conversion"))
                if not fc or wt is None or not (5.0 <= wt <= 2000.0):
                    continue
                desc = measure_names.get(mc, "")
                # Prefer natural serving descriptors over generic 100 ml / 125 ml entries
                low_d = desc.lower()
                if low_d in ("100 ml", "100 g"):
                    rank = 3
                elif re.match(r"^(?:1|one)\s+", low_d):
                    rank = 0
                elif re.match(r"^\d+\s*(?:ml|g)\b", low_d):
                    rank = 2
                else:
                    rank = 1
                prev = best_serving.get(fc)
                if prev is None or rank < prev[0] or (rank == prev[0] and abs(wt - 100.0) < abs(prev[1] - 100.0)):
                    best_serving[fc] = (rank, round(wt, 1), desc)

        nutrients_by_food: Dict[str, Dict[str, float]] = collections.defaultdict(dict)
        with z.open("Nutrient_Amount.csv", "r") as fh:
            for row in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace")):
                nc = (row.get("Nutrient_Code") or "").strip()
                key = code_to_key.get(nc)
                if key is None:
                    continue
                fc = (row.get("Food_Code") or "").strip()
                val = parse_float(row.get("Nutrient_Amount"))
                if fc and val is not None:
                    nutrients_by_food[fc][key] = val

        seen_norms: Set[str] = set()
        with z.open("Food_Name.csv", "r") as fh:
            for row in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace")):
                fc = (row.get("Food_Code") or "").strip()
                name = _MULTI_SPACE_RE.sub(" ", (row.get("Food_Description_EN") or "").strip())
                if not fc or not name:
                    skipped["empty_metadata"] += 1
                    continue
                norm = normalize_text(name)
                if not norm:
                    skipped["empty_norm"] += 1
                    continue
                if norm in tier1_norms:
                    skipped["duplicate_of_tier1"] += 1
                    continue
                if norm in seen_norms:
                    skipped["intra_cnf_duplicate"] += 1
                    continue

                nuts = nutrients_by_food.get(fc)
                if not nuts:
                    skipped["missing_nutrients"] += 1
                    continue
                cal = nuts.get("kcal")
                pro = nuts.get("pro")
                carb = nuts.get("carb")
                fat = nuts.get("fat")
                if not is_valid_macros(cal, pro, carb, fat, check_atwater=False):
                    skipped["invalid_macros"] += 1
                    continue
                assert cal is not None and pro is not None and carb is not None and fat is not None

                gc = (row.get("CNF_Food_Group_Code") or "").strip()
                category = groups.get(gc, "General")
                serv = best_serving.get(fc)
                if serv is not None:
                    _, serving_g, m_desc = serv
                    serving_display = f"{m_desc} ({serving_g:g}g)" if m_desc else f"{serving_g:g}g"
                else:
                    serving_g = 100.0
                    serving_display = "100g"

                seen_norms.add(norm)
                rows_out.append((
                    name,
                    norm,
                    round(cal, 1),
                    round(pro, 1),
                    round(carb, 1),
                    round(fat, 1),
                    category,
                    serving_g,
                    None,
                    serving_display,
                    None,
                    SOURCE_CNF,
                ))

    return rows_out, {
        "resolved_macro_codes": macro_codes,
        "rows_emitted": len(rows_out),
        "skipped": dict(skipped),
    }


def _resolve_usda_macro_ids(z: zipfile.ZipFile, prefix: str) -> Dict[str, str]:
    resolved: Dict[str, str] = {}
    with z.open(prefix + "nutrient.csv", "r") as fh:
        for row in csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace")):
            nid = (row.get("id") or "").strip()
            name = (row.get("name") or "").strip().lower()
            unit = (row.get("unit_name") or "").strip().upper()
            if name == "energy" and unit == "KCAL":
                resolved["kcal"] = nid
            elif name == "energy (atwater general factors)" and unit == "KCAL":
                resolved["kcal_atwater_gen"] = nid
            elif name == "energy (atwater specific factors)" and unit == "KCAL":
                resolved["kcal_atwater_spec"] = nid
            elif name == "protein" and unit == "G":
                resolved["pro"] = nid
            elif name == "carbohydrate, by difference" and unit == "G":
                resolved["carb"] = nid
            elif name == "total lipid (fat)" and unit == "G":
                resolved["fat"] = nid
    required = ("kcal", "pro", "carb", "fat")
    missing = [k for k in required if k not in resolved]
    if missing:
        raise ValueError(f"Failed to resolve USDA Branded macro IDs: missing {missing}")
    return resolved


def _parse_usda_serving_grams(serving_size_raw: str, unit_raw: str, household_raw: str) -> Tuple[float, str]:
    ss = parse_float(serving_size_raw)
    unit = (unit_raw or "").strip().lower()
    hh = _MULTI_SPACE_RE.sub(" ", (household_raw or "").strip())

    serving_g = 100.0
    if ss is not None and 0.5 <= ss <= 5000.0:
        if unit in ("g", "gm", "gms", "grm", "gram", "grams", "ml"):
            serving_g = round(ss, 1)
        elif unit == "oz":
            serving_g = round(ss * 28.3495, 1)
        elif hh:
            m = _SERVING_NUM_UNIT_RE.search(hh)
            if m:
                val = float(m.group(1))
                u = m.group(2).lower().replace(" ", "")
                if u in ("oz", "floz"):
                    serving_g = round(val * 28.3495, 1)
                else:
                    serving_g = round(val, 1)
    elif hh:
        m = _SERVING_NUM_UNIT_RE.search(hh)
        if m:
            val = float(m.group(1))
            u = m.group(2).lower().replace(" ", "")
            cand = val * 28.3495 if u in ("oz", "floz") else val
            if 0.5 <= cand <= 5000.0:
                serving_g = round(cand, 1)

    if hh and hh.lower() not in ("amount per serving", "on label", "n/a"):
        display = hh[:80]
    elif ss is not None and ss > 0 and unit:
        display = f"{ss:g} {unit}"
    else:
        display = f"{serving_g:g}g"
    return serving_g, display


def load_usda_branded_2026(zip_path: str, max_branded: int) -> Tuple[List[tuple], dict]:
    """Stream USDA FoodData Central Branded Foods Oct 2026 directly from ZIP without extracting."""
    if not os.path.exists(zip_path):
        raise FileNotFoundError(f"USDA Branded ZIP not found: {zip_path}")

    skipped: collections.Counter[str] = collections.Counter()
    t0 = time.perf_counter()

    with zipfile.ZipFile(zip_path, "r") as z:
        food_candidates = [n for n in z.namelist() if n.endswith("/food.csv") or n == "food.csv"]
        if not food_candidates:
            raise FileNotFoundError(f"food.csv not found inside {zip_path}")
        prefix = food_candidates[0].rsplit("food.csv", 1)[0]

        macro_ids = _resolve_usda_macro_ids(z, prefix)
        print(f"  USDA macro IDs resolved: {macro_ids}", flush=True)

        # Pass 1: Stream branded_food.csv, filter non-discontinued + valid digits-only gtin_upc,
        # deduplicate by normalized barcode keeping newest (modified_date, available_date, fdc_id_int).
        best_by_barcode: Dict[str, tuple] = {}
        bf_examined = 0
        with z.open(prefix + "branded_food.csv", "r") as fh:
            reader = csv.reader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace"))
            hdr = next(reader)
            col = {name: i for i, name in enumerate(hdr)}
            i_fdc = col["fdc_id"]
            i_brand = col["brand_name"]
            i_gtin = col["gtin_upc"]
            i_ss = col["serving_size"]
            i_ssu = col["serving_size_unit"]
            i_hh = col["household_serving_fulltext"]
            i_cat = col["branded_food_category"]
            i_mod = col["modified_date"]
            i_avail = col["available_date"]
            i_disc = col["discontinued_date"]

            for row in reader:
                bf_examined += 1
                if len(row) <= i_disc:
                    skipped["bf_short_row"] += 1
                    continue
                if row[i_disc].strip():
                    skipped["discontinued"] += 1
                    continue
                barcode = normalize_barcode(row[i_gtin])
                if barcode is None:
                    skipped["invalid_gtin_upc"] += 1
                    continue
                fdc_id = row[i_fdc].strip()
                if not fdc_id:
                    skipped["empty_fdc_id"] += 1
                    continue
                mod_date = row[i_mod].strip()
                avail_date = row[i_avail].strip()
                try:
                    fdc_int = int(fdc_id)
                except ValueError:
                    fdc_int = 0
                rank_key = (mod_date, avail_date, fdc_int)
                dedup_k = barcode_dedup_key(barcode)
                prev = best_by_barcode.get(dedup_k)
                if prev is not None and prev[0] >= rank_key:
                    skipped["duplicate_barcode_older"] += 1
                    continue
                if prev is not None:
                    skipped["duplicate_barcode_replaced"] += 1
                best_by_barcode[dedup_k] = (
                    rank_key,
                    fdc_id,
                    barcode,
                    row[i_brand],
                    row[i_ss],
                    row[i_ssu],
                    row[i_hh],
                    row[i_cat],
                )
                if bf_examined % 500000 == 0:
                    print(f"  [USDA Pass 1 branded_food.csv] {bf_examined:,} rows | unique barcodes: {len(best_by_barcode):,} ({time.perf_counter() - t0:.1f}s)", flush=True)

        fdc_meta: Dict[str, tuple] = {}
        for item in best_by_barcode.values():
            rank_key, fdc_id, barcode, brand, ss, ssu, hh, cat = item
            fdc_meta[fdc_id] = (rank_key, barcode, brand, ss, ssu, hh, cat)
        del best_by_barcode
        print(f"  [USDA Pass 1 done] examined={bf_examined:,} | unique active barcodes={len(fdc_meta):,} ({time.perf_counter() - t0:.1f}s)", flush=True)

        # Pass 2: Stream food.csv to attach descriptions only for surviving fdc_ids.
        fdc_desc: Dict[str, str] = {}
        food_examined = 0
        with z.open(prefix + "food.csv", "r") as fh:
            reader = csv.reader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace"))
            hdr = next(reader)
            col = {name: i for i, name in enumerate(hdr)}
            i_fdc = col["fdc_id"]
            i_desc = col["description"]
            for row in reader:
                food_examined += 1
                if len(row) <= i_desc:
                    continue
                fid = row[i_fdc].strip()
                if fid in fdc_meta:
                    desc = row[i_desc].strip()
                    if desc:
                        fdc_desc[fid] = desc
                if food_examined % 500000 == 0:
                    print(f"  [USDA Pass 2 food.csv] {food_examined:,} rows | matched descriptions: {len(fdc_desc):,} ({time.perf_counter() - t0:.1f}s)", flush=True)
        print(f"  [USDA Pass 2 done] examined={food_examined:,} | matched={len(fdc_desc):,} ({time.perf_counter() - t0:.1f}s)", flush=True)

        # Pass 3: Stream food_nutrient.csv keeping only resolved macro IDs for surviving fdc_ids.
        nid_kcal = macro_ids["kcal"]
        nid_atw_gen = macro_ids.get("kcal_atwater_gen")
        nid_atw_spec = macro_ids.get("kcal_atwater_spec")
        nid_pro = macro_ids["pro"]
        nid_carb = macro_ids["carb"]
        nid_fat = macro_ids["fat"]
        nid_slot = {
            nid_kcal: 0,
            nid_pro: 1,
            nid_carb: 2,
            nid_fat: 3,
        }
        if nid_atw_gen:
            nid_slot[nid_atw_gen] = 4
        if nid_atw_spec:
            nid_slot[nid_atw_spec] = 5

        # [kcal, pro, carb, fat, atw_gen, atw_spec]
        fdc_macros: Dict[str, List[Optional[float]]] = {}
        fn_examined = 0
        with z.open(prefix + "food_nutrient.csv", "r") as fh:
            reader = csv.reader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace"))
            hdr = next(reader)
            col = {name: i for i, name in enumerate(hdr)}
            i_fdc = col["fdc_id"]
            i_nid = col["nutrient_id"]
            i_amt = col["amount"]
            for row in reader:
                fn_examined += 1
                if len(row) <= i_amt:
                    continue
                slot = nid_slot.get(row[i_nid].strip())
                if slot is None:
                    continue
                fid = row[i_fdc].strip()
                if fid not in fdc_desc:
                    continue
                amt = parse_float(row[i_amt])
                if amt is None:
                    continue
                arr = fdc_macros.get(fid)
                if arr is None:
                    arr = [None, None, None, None, None, None]
                    fdc_macros[fid] = arr
                arr[slot] = amt
                if fn_examined % 5000000 == 0:
                    print(f"  [USDA Pass 3 food_nutrient.csv] {fn_examined:,} rows | foods w/ macros: {len(fdc_macros):,} ({time.perf_counter() - t0:.1f}s)", flush=True)
        print(f"  [USDA Pass 3 done] examined={fn_examined:,} | foods w/ macro rows={len(fdc_macros):,} ({time.perf_counter() - t0:.1f}s)", flush=True)

    # Filter, format, deduplicate by normalized display name (keeping newest/cleanest), and cap to max_branded.
    # Value: (selection_key, row_tuple)
    best_by_name: Dict[str, Tuple[tuple, tuple]] = {}
    for fid, arr in fdc_macros.items():
        kcal = arr[0] if arr[0] is not None else (arr[4] if arr[4] is not None else arr[5])
        pro = arr[1]
        carb = arr[2]
        fat = arr[3]
        if not is_valid_macros(kcal, pro, carb, fat, check_atwater=True):
            skipped["invalid_macros_or_atwater"] += 1
            continue
        assert kcal is not None and pro is not None and carb is not None and fat is not None

        rank_key, barcode, brand, ss, ssu, hh, cat = fdc_meta[fid]
        desc = fdc_desc[fid]
        display_name = format_branded_display_name(brand, desc)
        norm = normalize_text(display_name)
        if len(norm) < 2:
            skipped["empty_display_name"] += 1
            continue

        serving_g, serving_display = _parse_usda_serving_grams(ss, ssu, hh)
        has_good_serving = 1 if (hh.strip() and hh.strip().lower() not in ("amount per serving", "on label", "n/a")) else 0
        has_brand = 1 if brand.strip() else 0
        has_clean_len = 1 if (4 <= len(display_name) <= 120) else 0
        # Sort priority: has brand & serving & clean length, then newest modified_date/available_date/fdc_id
        sel_key = (has_brand, has_good_serving, has_clean_len, rank_key[0], rank_key[1], rank_key[2])

        prev = best_by_name.get(norm)
        if prev is not None:
            skipped["duplicate_norm_name"] += 1
            if prev[0] >= sel_key:
                continue

        category = _MULTI_SPACE_RE.sub(" ", (cat or "").strip()) or "Branded"
        row_tuple = (
            display_name,
            norm,
            round(kcal, 1),
            round(pro, 1),
            round(carb, 1),
            round(fat, 1),
            category,
            serving_g,
            None,
            serving_display,
            barcode,
            SOURCE_USDA_BRANDED,
        )
        best_by_name[norm] = (sel_key, row_tuple)

    del fdc_macros, fdc_desc, fdc_meta
    ranked_items = sorted(best_by_name.values(), key=lambda kv: kv[0], reverse=True)
    total_eligible = len(ranked_items)
    selected = [kv[1] for kv in ranked_items[:max_branded]]
    print(f"  [USDA Filter done] eligible_unique_names={total_eligible:,} | selected={len(selected):,} ({time.perf_counter() - t0:.1f}s)", flush=True)

    return selected, {
        "resolved_macro_ids": macro_ids,
        "branded_food_rows_examined": bf_examined,
        "eligible_unique_names": total_eligible,
        "rows_emitted": len(selected),
        "skipped": dict(skipped),
    }


def compute_db_version(source_counts: Dict[str, int], total_rows: int, barcode_rows: int) -> str:
    ts = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    payload = json.dumps(
        {"source_counts": source_counts, "total_rows": total_rows, "barcode_rows": barcode_rows},
        sort_keys=True,
        separators=(",", ":"),
    ).encode("utf-8")
    digest = hashlib.sha256(payload).hexdigest()[:8]
    return f"{ts}-{digest}"


def write_sqlite_atomic(output_db: str, all_rows: List[tuple], source_counts: Dict[str, int]) -> dict:
    os.makedirs(os.path.dirname(os.path.abspath(output_db)), exist_ok=True)
    tmp_db = output_db + ".tmp"
    if os.path.exists(tmp_db):
        os.remove(tmp_db)

    total_rows = len(all_rows)
    barcode_rows = sum(1 for r in all_rows if r[10] is not None)
    db_version = compute_db_version(source_counts, total_rows, barcode_rows)

    print(f"\nWriting SQLite staging database: {tmp_db} ({total_rows:,} rows, {barcode_rows:,} barcodes)...", flush=True)
    t0 = time.perf_counter()
    conn = sqlite3.connect(tmp_db)
    try:
        cur = conn.cursor()
        cur.execute("PRAGMA journal_mode = OFF;")
        cur.execute("PRAGMA synchronous = OFF;")
        cur.execute("PRAGMA page_size = 4096;")

        cur.execute("""
            CREATE TABLE db_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
        """)
        cur.execute("""
            CREATE TABLE foods (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                norm_name TEXT NOT NULL,
                cal REAL NOT NULL,
                pro REAL NOT NULL,
                carb REAL NOT NULL,
                fat REAL NOT NULL,
                category TEXT NOT NULL,
                serving_g REAL NOT NULL,
                grams_per_piece REAL,
                serving_display TEXT,
                barcode TEXT,
                source_id TEXT NOT NULL
            );
        """)
        cur.execute(
            "CREATE VIRTUAL TABLE foods_fts USING fts4(content='foods', name, tokenize=unicode61);"
        )

        cur.executemany(
            """
            INSERT INTO foods (
                name, norm_name, cal, pro, carb, fat,
                category, serving_g, grams_per_piece, serving_display, barcode, source_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            all_rows,
        )

        cur.execute("INSERT INTO foods_fts(docid, name) SELECT id, name FROM foods;")
        cur.execute("INSERT INTO foods_fts(foods_fts) VALUES('optimize');")

        cur.execute("CREATE INDEX idx_foods_barcode ON foods(barcode) WHERE barcode IS NOT NULL;")
        cur.execute("CREATE INDEX idx_foods_norm_name ON foods(norm_name);")

        meta_rows = [
            ("db_version", db_version),
            ("total_rows", str(total_rows)),
            ("barcode_rows", str(barcode_rows)),
            ("source_counts_json", json.dumps(source_counts, sort_keys=True, separators=(",", ":"))),
        ]
        cur.executemany("INSERT INTO db_meta (key, value) VALUES (?, ?);", meta_rows)

        conn.commit()
        cur.execute("VACUUM;")
        conn.commit()

        # Quick sanity assertions before swapping into place
        check_total = cur.execute("SELECT COUNT(*) FROM foods;").fetchone()[0]
        check_bc = cur.execute("SELECT COUNT(*) FROM foods WHERE barcode IS NOT NULL;").fetchone()[0]
        assert check_total == total_rows, f"Row count mismatch: {check_total} != {total_rows}"
        assert check_bc == barcode_rows, f"Barcode count mismatch: {check_bc} != {barcode_rows}"
        assert cur.execute("PRAGMA integrity_check;").fetchone()[0] == "ok", "SQLite integrity_check failed"
    except Exception:
        conn.close()
        if os.path.exists(tmp_db):
            os.remove(tmp_db)
        raise

    conn.close()
    os.replace(tmp_db, output_db)
    size_bytes = os.path.getsize(output_db)
    print(f"Atomically committed {output_db} ({size_bytes / (1024 * 1024):.2f} MB) in {time.perf_counter() - t0:.1f}s", flush=True)
    return {
        "output_db": output_db,
        "db_version": db_version,
        "size_bytes": size_bytes,
        "size_mb": round(size_bytes / (1024 * 1024), 2),
        "total_rows": total_rows,
        "barcode_rows": barcode_rows,
        "source_counts": source_counts,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Build Vaelor commercial-safe offline Tier 2 SQLite DB (FTS4).")
    parser.add_argument("--indb-xlsx", default=DEFAULT_INDB_XLSX)
    parser.add_argument("--cnf-zip", default=DEFAULT_CNF_ZIP)
    parser.add_argument("--usda-branded-zip", default=DEFAULT_USDA_BRANDED_ZIP)
    parser.add_argument("--tier1-ts", default=DEFAULT_TIER1_TS)
    parser.add_argument("--output", default=DEFAULT_OUTPUT_DB)
    parser.add_argument("--max-branded", type=int, default=DEFAULT_MAX_BRANDED)
    args = parser.parse_args()

    t_start = time.perf_counter()
    tier1_norms = load_tier1_normalized_names(args.tier1_ts)
    print(f"Loaded {len(tier1_norms):,} unique normalized Tier 1 names for CNF deduplication.", flush=True)

    print(f"\n[1/3] Loading Anuvaad INDB 2024 cooked recipes from {args.indb_xlsx}...", flush=True)
    indb_rows, indb_stats = load_indb_cooked_recipes(args.indb_xlsx)
    print(f"  INDB cooked recipes emitted: {len(indb_rows):,} | skipped: {indb_stats['skipped']}", flush=True)

    print(f"\n[2/3] Streaming Health Canada CNF 2026 from {args.cnf_zip}...", flush=True)
    cnf_rows, cnf_stats = load_cnf_2026(args.cnf_zip, tier1_norms)
    print(f"  CNF 2026 emitted: {len(cnf_rows):,} | skipped: {cnf_stats['skipped']}", flush=True)

    print(f"\n[3/3] Streaming USDA Branded Foods Oct 2026 from {args.usda_branded_zip} (max {args.max_branded:,})...", flush=True)
    usda_rows, usda_stats = load_usda_branded_2026(args.usda_branded_zip, args.max_branded)
    print(f"  USDA Branded emitted: {len(usda_rows):,} | skipped: {usda_stats['skipped']}", flush=True)

    all_rows = indb_rows + cnf_rows + usda_rows
    source_counts = {
        SOURCE_INDB: len(indb_rows),
        SOURCE_CNF: len(cnf_rows),
        SOURCE_USDA_BRANDED: len(usda_rows),
    }

    summary = write_sqlite_atomic(args.output, all_rows, source_counts)
    summary["elapsed_s"] = round(time.perf_counter() - t_start, 1)
    summary["source_stats"] = {
        SOURCE_INDB: indb_stats,
        SOURCE_CNF: cnf_stats,
        SOURCE_USDA_BRANDED: usda_stats,
    }
    print("\n=== BUILD SUMMARY ===")
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
