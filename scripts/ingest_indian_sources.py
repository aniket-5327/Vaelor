"""
LICENSE & COMPLIANCE NOTICE:
- ICMR-NIN IFCT 2017 (`@ifct2017/compositions` CSV) and ANUVAAD INDB 2024
  (`ANUVAAD_INDB_2024.xlsx`) do NOT carry verified unrestricted commercial
  redistribution clearance in this repository. Verify prior written commercial
  permission (ICMR-NIN) and upstream IFCT/NVIF license dependencies before
  bundling or shipping any output of this script in production.
- Production builds currently hold all IFCT/INDB records out of search/bundles
  (see docs/legal/data-sources.md).

Reproducible ingestion and normalization utilities for Indian nutrition datasets:
1. ICMR-NIN IFCT 2017 (`@ifct2017/compositions` CSV: sodium mg/100g, taxonomy, prep states, aliases).
2. Indian Nutrient Databank (`ANUVAAD_INDB_2024.xlsx` / INDB 2024): plausibility-filtered home-cooked recipes.
"""

from __future__ import annotations

import csv
import math
import re
import xml.etree.ElementTree as ET
import zipfile
from typing import Dict, List, Optional

from food_db_checks import classify_preparation_state

NON_VEG_IFCT_GROUPS = {
    "Animal Meat": "Protein",
    "Poultry": "Protein",
    "Marine Fish": "Protein",
    "Marine Shellfish": "Protein",
    "Marine Mollusks": "Protein",
    "Fresh Water Fish and Shellfish": "Protein",
}

IFCT_GROUP_MAP = {
    "Cereals and Millets": ("Carbs", "veg"),
    "Grain Legumes": ("Protein", "veg"),
    "Green Leafy Vegetables": ("Vegetables", "veg"),
    "Other Vegetables": ("Vegetables", "veg"),
    "Roots and Tubers": ("Vegetables", "veg"),
    "Fruits": ("Fruits", "veg"),
    "Condiments and Spices": ("Vegetables", "veg"),
    "Nuts and Oil Seeds": ("Fats & Nuts", "veg"),
    "Sugars": ("Carbs", "veg"),
    "Mushrooms": ("Vegetables", "veg"),
    "Miscellaneous Foods": ("Vegetables", "veg"),
    "Milk and Milk Products": ("Dairy", "veg"),
    "Egg and Egg Products": ("Protein", "egg"),
    "Edible Oils and Fats": ("Fats & Nuts", "veg"),
    "Animal Meat": ("Protein", "non-veg"),
    "Poultry": ("Protein", "non-veg"),
    "Marine Fish": ("Protein", "non-veg"),
    "Marine Shellfish": ("Protein", "non-veg"),
    "Marine Mollusks": ("Protein", "non-veg"),
    "Fresh Water Fish and Shellfish": ("Protein", "non-veg"),
}

LANG_PREFIX_RE = re.compile(r"^[A-Za-z]+\.\s*")


def parse_ifct_aliases(raw_name: str, lang_str: str) -> List[str]:
    """Parse semi-colon delimited IFCT local-language names cleanly, stripping malformed brackets."""
    aliases: List[str] = []
    seen = set()
    base = (raw_name or "").strip().lower()
    if base:
        aliases.append(base)
        seen.add(base)

    cleaned = (lang_str or "").rstrip(".").strip()
    if not cleaned:
        return aliases

    for part in re.split(r"[;,\[]", cleaned):
        token = LANG_PREFIX_RE.sub("", part.strip()).rstrip("]. ").strip()
        if not token or len(token) < 2:
            continue
        low = token.lower()
        if low not in seen:
            aliases.append(low)
            seen.add(low)
    return aliases


def load_ifct_csv(csv_path: str) -> Dict[str, dict]:
    """Load `@ifct2017/compositions` CSV indexed by Food Code with Na converted from g/100g -> mg/100g."""
    records: Dict[str, dict] = {}
    with open(csv_path, "r", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            code = (row.get("Food Code; code") or "").strip()
            if not code:
                continue
            enerc_kj = float(row.get("Energy; enerc") or 0.0)
            kcal = round(enerc_kj / 4.184, 1) if enerc_kj > 0 else 0.0
            na_g = float(row.get("Sodium (Na); na") or 0.0)
            records[code] = {
                "code": code,
                "name": (row.get("Food Name; name") or "").strip(),
                "scie": (row.get("Scientific Name; scie") or "").strip(),
                "lang": (row.get("Local Name; lang") or "").strip(),
                "grup": (row.get("Food Group; grup") or "").strip(),
                "calories": kcal,
                "protein_g": round(float(row.get("Protein; protcnt") or 0.0), 1),
                "carbohydrates_g": round(float(row.get("Carbohydrate; choavldf") or 0.0), 1),
                "fat_g": round(float(row.get("Total Fat; fatce") or 0.0), 1),
                "fiber_g": round(float(row.get("Dietary Fiber; fibtg") or 0.0), 1),
                "sugar_g": round(float(row.get("Free Sugars; fsugar") or 0.0), 1),
                "sodium_mg": round(na_g * 1000.0, 1),
            }
    return records


def build_ifct_canonical_record(ifct_row: dict, food_name_override: Optional[str] = None) -> dict:
    """Convert a parsed IFCT CSV row into canonical v4 schema with verified provenance."""
    code = ifct_row["code"]
    grup = ifct_row["grup"]
    cat, veg = IFCT_GROUP_MAP.get(grup, ("Indian", "veg"))
    fname = food_name_override or ifct_row["name"]
    prep = classify_preparation_state(fname, cat, default="raw")
    if prep == "packaged":
        prep = "raw"
    return {
        "id": f"ifct_2017_{code}",
        "food_name": fname,
        "aliases": parse_ifct_aliases(ifct_row["name"], ifct_row["lang"]),
        "country_region": "India",
        "category": cat,
        "subcategory": grup or cat,
        "veg_status": veg,
        "preparation_state": prep,
        "serving_size": "100g",
        "serving_unit": "serving",
        "serving_weight_g": 100.0,
        "calories": ifct_row["calories"],
        "protein_g": ifct_row["protein_g"],
        "carbohydrates_g": ifct_row["carbohydrates_g"],
        "fat_g": ifct_row["fat_g"],
        "fiber_g": ifct_row["fiber_g"],
        "sugar_g": ifct_row["sugar_g"],
        "sodium_mg": ifct_row["sodium_mg"],
        "source_name": "ICMR-NIN IFCT 2017",
        "source_citation": f"ICMR-NIN IFCT 2017 Food Code {code}",
        "confidence": "high",
        "notes": f"{grup} (Scientific: {ifct_row['scie']})" if ifct_row["scie"] else grup,
    }


def _xlsx_col_to_idx(ref: str) -> int:
    idx = 0
    for ch in ref:
        if ch.isalpha():
            idx = idx * 26 + (ord(ch.upper()) - ord("A") + 1)
    return idx - 1


def load_indb_xlsx(xlsx_path: str) -> List[dict]:
    """Read Sheet 1 ('INDB') of ANUVAAD_INDB_2024.xlsx without external openpyxl dependency."""
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(xlsx_path) as z:
        shared: List[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            sroot = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in sroot.findall("m:si", ns):
                shared.append("".join(t.text or "" for t in si.findall(".//m:t", ns)))

        root = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
        rows: List[List[str]] = []
        for row in root.findall(".//m:sheetData/m:row", ns):
            vals = {}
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
                rows.append([vals.get(i, "") for i in range(mx + 1)])

    hdr = [str(h).strip() for h in rows[0]]
    return [dict(zip(hdr, r + [""] * (len(hdr) - len(r)))) for r in rows[1:]]


def is_plausible_indb_cooked_dish(row: dict) -> bool:
    """
    Reject INDB 2024 oil-absorption/pot-oil artifacts (600-839 kcal or >30g fat on non-fried dishes)
    and sodium spikes before admitting cooked recipes into Vaelor.
    """
    try:
        kcal = float(row.get("energy_kcal") or 0.0)
        pro = float(row.get("protein_g") or 0.0)
        carb = float(row.get("carb_g") or 0.0)
        fat = float(row.get("fat_g") or 0.0)
        na = float(row.get("sodium_mg") or 0.0)
    except (TypeError, ValueError):
        return False

    if not (15.0 <= kcal <= 420.0) or fat > 25.0 or (pro + carb + fat) > 95.0:
        return False
    if na < 0.0 or na > 1500.0:
        return False
    atwater = 4.0 * pro + 4.0 * carb + 9.0 * fat
    if atwater <= 0 or abs(kcal - atwater) > max(40.0, 0.25 * kcal):
        return False
    return True


def build_indb_canonical_record(
    indb_row: dict,
    canonical_id: str,
    display_name: str,
    category: str,
    veg_status: str,
    aliases: Optional[List[str]] = None,
    serving_unit_override: Optional[str] = None,
    serving_weight_override: Optional[float] = None,
    prep_state_override: Optional[str] = None,
) -> dict:
    """Build a verified canonical v4 record from an INDB 2024 cooked recipe row."""
    code = (indb_row.get("food_code") or "").strip()
    kcal = round(float(indb_row.get("energy_kcal") or 0.0), 1)
    pro = round(float(indb_row.get("protein_g") or 0.0), 1)
    carb = round(float(indb_row.get("carb_g") or 0.0), 1)
    fat = round(float(indb_row.get("fat_g") or 0.0), 1)
    fib = round(float(indb_row.get("fibre_g") or 0.0), 1)
    sug = round(float(indb_row.get("freesugar_g") or 0.0), 1)
    na = round(float(indb_row.get("sodium_mg") or 0.0), 1)

    su_raw = (indb_row.get("servings_unit") or "serving").strip().lower()
    serv_g = serving_weight_override
    if serv_g is None:
        ukcal_s = indb_row.get("unit_serving_energy_kcal")
        if ukcal_s not in ("", None) and kcal > 0:
            raw_wt = float(ukcal_s) / float(indb_row["energy_kcal"]) * 100.0
            if math.isfinite(raw_wt) and 10.0 <= raw_wt <= 600.0:
                serv_g = round(raw_wt, 1)
        if serv_g is None:
            serv_g = 100.0

    su = serving_unit_override or ("piece" if su_raw in ("parantha", "paratha", "roti", "piece", "kofta", "vada", "idli") else "serving")
    serv_size_str = f"1 {su_raw} ({serv_g:g}g)" if su_raw and su_raw != "serving" else f"{serv_g:g}g"
    prep = prep_state_override or classify_preparation_state(display_name, category, default="cooked")

    rec = {
        "id": canonical_id,
        "food_name": display_name,
        "aliases": aliases if aliases is not None else [display_name.lower()],
        "country_region": "India",
        "category": category,
        "subcategory": category,
        "veg_status": veg_status,
        "preparation_state": prep,
        "serving_size": serv_size_str,
        "serving_unit": su,
        "serving_weight_g": serv_g,
        "calories": kcal,
        "protein_g": pro,
        "carbohydrates_g": carb,
        "fat_g": fat,
        "fiber_g": fib,
        "sugar_g": sug,
        "sodium_mg": na,
        "source_name": "INDB 2024 (Anuvaad / NIN)",
        "source_citation": f"Indian Nutrient Databank (INDB 2024) Food Code {code}",
        "confidence": "high",
        "notes": f"INDB 2024 {indb_row.get('primarysource', '')} recipe ({indb_row.get('food_name', '')})",
    }
    if su == "piece":
        rec["piece_weight_g"] = serv_g
    return rec
