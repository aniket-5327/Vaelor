#!/usr/bin/env python3
"""
Deterministic, dry-run-first remediation script for Vaelor Food Database P1-P3.
Applies authoritative IFCT 2017 corrections (P3), Vaelor Native & OFF/USDA
integrity remediation (P1), and plausibility-filtered INDB 2024 additions (P2).
"""

from __future__ import annotations

import argparse
import gzip
import json
import os
import re
import sys
from collections import Counter
from typing import Dict, List, Tuple

sys.stdout.reconfigure(encoding="utf-8")

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPTS_DIR)

from food_db_checks import (
    classify_preparation_state,
    is_liquid_or_beverage_item,
    is_pure_oil_or_fat_product,
    is_sodium_valid,
)
from ingest_indian_sources import (
    IFCT_GROUP_MAP,
    build_ifct_canonical_record,
    build_indb_canonical_record,
    is_plausible_indb_cooked_dish,
    load_ifct_csv,
    load_indb_xlsx,
    parse_ifct_aliases,
)
from validate_food_database import validate_production_record

SCRATCH_DIR = r"C:\Users\anike\.gemini\antigravity\brain\e2b04149-7e4f-4e1a-9dea-8567e679821a\scratch"
IFCT_CSV_PATH = os.path.join(SCRATCH_DIR, "_ifct_raw.csv")
INDB_XLSX_PATH = os.path.join(SCRATCH_DIR, "_INDB_2024.xlsx")

CANONICAL_GZ = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl.gz")
QUARANTINE_PATH = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
ANOMALIES_PATH = os.path.join(REPO_ROOT, "docs", "data", "nutrition_anomalies.jsonl")
INDIAN_CAND_PATH = os.path.join(REPO_ROOT, "docs", "data", "indian_source_candidates.jsonl")

OFF_INDIA_RECAT_MAP = {
    "off_0000590008622": "Fruits",       # Best Farm - Banana 5 pack
    "off_0000590009543": "Fruits",       # Mango Sinduri
    "off_00015578": "Carbs",             # Supreme Harvest - Rice Flour
    "off_0004444444389": "Carbs",        # Eatrite - Ragi Squares
    "off_0004444444392": "Carbs",        # Eatrite - Corn flakes
    "off_0028400034227": "Fats & Nuts",  # Made In Nature - Sea Salted Whole Cashews
    "off_0038000198915": "Snacks",       # Kellogg's - Froot loops marshmallows
    "off_01011968": "Carbs",             # Hacendado - Cereales
    "off_0701098279094": "Snacks",       # URBAN PLATTER - Cheddar Cheeze Style Seasoning
    "off_0763846998411": "General",      # The Gourmet Jar - Classic Pizza Sauce
    "off_0946455040003": "Carbs",        # Organic Tattva - Organic Whole Wheat Flour
    "off_0962941232165": "Fats & Nuts",  # Good Life - Raw peanut
    "off_2000000148087": "Snacks",       # The Paleo Foods Co - Pecan & almond grain-free granola
    "off_3017800046067": "Vegetables",   # D'Aucy - Guisantes muy finos
    "off_3083680001663": "Protein",      # Bonduelle - Weiße Bohnen
    "off_3083680001793": "Protein",      # Bonduelle - Haricots Blancs a La Tomate
    "off_3083681080971": "Carbs",        # Bonduelle - Légumiô - Pâtes de Lentilles Corail
    "off_3154230805458": "Carbs",        # HERTA - Pâte Feuilletée
    "off_3168930007432": "Snacks",       # Lay's - Chips barbecue
    "off_3250390335962": "Carbs",        # Chabrior - Tartines craquantes blé complet
}

OFF_INDIA_JUNK_QUARANTINE = {
    "off_00001101": ("NON_FOOD_ANIMAL_FEED", "Animal feed product (Organic Goat Feed - Mash)"),
    "off_00001295": ("NON_FOOD_ANIMAL_FEED", "Animal feed product (Feed Grade Soybeans)"),
    "off_12345678": ("SYNTHETIC_DUMMY_TEST_DATA", "Synthetic garbage product entry (bfgfg - dsdsds)"),
}

# Curated high-demand Indian cooked dishes verified missing or underrepresented in Vaelor
# Strictly excluding oil-pot outlier recipes via is_plausible_indb_cooked_dish()
CURATED_P2_INDB_SPECS = [
    ("ASC113", "Boiled rice (Uble chawal)", "Indian", "veg", ["boiled rice", "uble chawal", "steamed rice", "chawal"]),
    ("ASC099", "Radish paratha (Mooli ka paratha)", "Indian", "veg", ["mooli paratha", "radish paratha", "mooli ka parantha"]),
    ("ASC100", "Cauliflower paratha (Phoolgobhi ka paratha)", "Indian", "veg", ["gobhi paratha", "gobi paratha", "cauliflower paratha", "phoolgobhi ka paratha"]),
    ("ASC101", "Dal paratha", "Indian", "veg", ["dal paratha", "dal parantha"]),
    ("ASC103", "Pea paratha (Matar ka paratha)", "Indian", "veg", ["matar paratha", "pea paratha", "matar ka parantha"]),
    ("ASC104", "Keema paratha", "Indian", "non-veg", ["keema paratha", "keema parantha"]),
    ("ASC115", "Mixed vegetable pulao", "Indian", "veg", ["veg pulao", "mixed vegetable pulao", "vegetable pulao"]),
    ("ASC117", "Sprouted moong pulao", "Indian", "veg", ["moong pulao", "sprouted moong pulao"]),
    ("ASC119", "Peanut pulao", "Indian", "veg", ["peanut pulao"]),
    ("ASC120", "Navratan pulao", "Indian", "veg", ["navratan pulao"]),
    ("ASC150", "Makki ki roti", "Indian", "veg", ["makki ki roti", "makke di roti", "cornmeal roti"]),
    ("ASC153", "Chana dal lauki (Ghiya chana dal)", "Indian", "veg", ["chana dal lauki", "ghiya chana dal", "channa dal with lauki"]),
    ("ASC160", "Moti mahal dal (Urad rajma mix dal)", "Indian", "veg", ["urad rajma dal", "moti mahal dal"]),
    ("ASC164", "Soyabean curry", "Indian", "veg", ["soyabean curry", "soya curry", "soya chunk curry"]),
    ("ASC174", "Carrot and fenugreek leaves (Gajar methi)", "Indian", "veg", ["gajar methi", "carrot methi"]),
    ("ASC175", "Potato fenugreek (Aloo methi)", "Indian", "veg", ["aloo methi", "potato fenugreek"]),
    ("ASC184", "Stuffed okra (Bharwa bhindi)", "Indian", "veg", ["bharwa bhindi", "stuffed bhindi", "stuffed okra"]),
    ("ASC219", "Avial", "Indian", "veg", ["avial", "aviyal"]),
    ("ASC223", "Methi malai paneer", "Indian", "veg", ["methi malai paneer"]),
    ("ASC228", "Spinach mutton (Palak mutton)", "Indian", "non-veg", ["palak mutton", "spinach mutton"]),
    ("ASC229", "Pea keema curry (Matar keema ki sabzi)", "Indian", "non-veg", ["matar keema", "keema matar", "pea keema curry"]),
    ("ASC230", "Keema kofta curry", "Indian", "non-veg", ["keema kofta curry", "meatball curry"]),
    ("ASC272", "Bottle gourd raita (Lauki / Ghiya ka raita)", "Indian", "veg", ["lauki raita", "doodhi raita", "ghiya ka raita"]),
    ("ASC467", "Puranpoli (Sweet chana dal roti)", "Indian", "veg", ["puranpoli", "puran poli"]),
    ("BFP040", "Vermicelli upma (Semiya / Seviyan upma)", "Indian", "veg", ["vermicelli upma", "semiya upma", "seviyan upma"]),
    ("BFP041", "Rice upma", "Indian", "veg", ["rice upma"]),
    ("BFP042", "Bread upma", "Indian", "veg", ["bread upma"]),
    ("BFP176", "Rasam with tamarind (Puli rasam)", "Indian", "veg", ["puli rasam", "tamarind rasam"]),
    ("BFP177", "Lemon rasam (Elumichai rasam)", "Indian", "veg", ["lemon rasam", "elumichai rasam"]),
    ("ASC044", "Pea keema toasted sandwich", "Indian", "non-veg", ["keema sandwich", "matar keema sandwich"]),
    ("OSR013", "Apple sago kheer (Sabudana kheer)", "Indian", "veg", ["sabudana kheer", "sago payasam"]),
]

EXTRA_IFCT_ALIASES = {
    "ifct_2017_B018": ["arhar dal", "toor dal", "tuar dal", "pigeon pea"],
    "ifct_2017_D036": ["gobhi", "gobi", "phoolgobhi"],
    "ifct_2017_D005": ["lauki", "doodhi", "dudhi", "ghiya"],
    "ifct_2017_D068": ["turai", "tori", "ridge gourd"],
    "ifct_2017_G012": ["ajwain", "ajwain seeds"],
    "ifct_2017_H014": ["til", "gingelly seeds", "white sesame"],
    "ifct_2017_H012": ["til", "black sesame", "gingelly"],
    "ifct_2017_H013": ["til", "brown sesame", "gingelly"],
    "ifct_2017_C019": ["moringa leaves", "sahjan patta", "drumstick leaves"],
    "ifct_2017_C020": ["methi", "fenugreek leaves"],
    "ifct_2017_D046": ["sahjan", "moringa", "drumstick"],
    "ifct_2017_D039": ["gavar", "guar beans", "cluster beans"],
    "ifct_2017_G010": ["kadi patta", "meetha neem", "curry leaves"],
    "ifct_2017_P007": ["bombil", "bombay duck"],
}


def norm_key(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]", " ", (s or "").lower())).strip()


def load_data():
    records: List[dict] = []
    with gzip.open(CANONICAL_GZ, "rt", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                records.append(json.loads(line))

    quar_rows: Dict[str, dict] = {}
    with open(QUARANTINE_PATH, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                obj = json.loads(line)
                quar_rows[obj["id"]] = obj

    anom_rows: Dict[str, dict] = {}
    with open(ANOMALIES_PATH, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                obj = json.loads(line)
                anom_rows[obj["id"]] = obj

    return records, quar_rows, anom_rows


def make_quarantine_entry(rec: dict, reasons: List[str], notes: List[str]) -> dict:
    cal = float(rec.get("calories", 0.0) or 0.0)
    pro = float(rec.get("protein_g", 0.0) or 0.0)
    carb = float(rec.get("carbohydrates_g", 0.0) or 0.0)
    fat = float(rec.get("fat_g", 0.0) or 0.0)
    atw = round(4.0 * pro + 4.0 * carb + 9.0 * fat, 1)
    diff = round(abs(cal - atw), 1)
    pct = round((diff / max(1.0, cal)) * 100.0, 1)
    return {
        "id": rec["id"],
        "food_name": rec.get("food_name", ""),
        "source_name": rec.get("source_name", ""),
        "source_citation": rec.get("source_citation", ""),
        "category": rec.get("category", "General"),
        "calories": cal,
        "protein_g": pro,
        "carbohydrates_g": carb,
        "fat_g": fat,
        "fiber_g": float(rec.get("fiber_g", 0.0) or 0.0),
        "sugar_g": float(rec.get("sugar_g", 0.0) or 0.0),
        "serving_weight_g": float(rec.get("serving_weight_g", 100.0) or 100.0),
        "status": "invalid",
        "severity": "HIGH",
        "reason_codes": reasons,
        "validation_notes": notes,
        "atwater_calculated": atw,
        "atwater_diff": diff,
        "atwater_diff_pct": pct,
        "audit_confidence": "HIGH",
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="Write changes to disk; omit for dry-run.")
    args = parser.parse_args()

    print("Loading canonical database, quarantine, IFCT CSV, and INDB XLSX...", flush=True)
    records, quar_rows, anom_rows = load_data()
    by_id: Dict[str, dict] = {r["id"]: r for r in records}
    ifct_csv = load_ifct_csv(IFCT_CSV_PATH)
    indb_rows = {r["food_code"]: r for r in load_indb_xlsx(INDB_XLSX_PATH) if r.get("food_code")}

    stats = Counter()
    prod_norm_names = {norm_key(r["food_name"]): r["id"] for r in records if r["id"] not in quar_rows}

    # ---------------- P3: IFCT 2017 AUTHORITATIVE REMEDIATION ----------------
    indian_cands = []
    with open(INDIAN_CAND_PATH, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                indian_cands.append(json.loads(line))
    t010_cand = next((c for c in indian_cands if c.get("id") == "ifct_2017_T010"), None)

    for rec in records:
        rid = rec["id"]
        if not rid.startswith("ifct_2017_"):
            continue
        code = rid.replace("ifct_2017_", "")
        csv_row = ifct_csv.get(code)
        if csv_row:
            new_na = csv_row["sodium_mg"]
            if rec.get("sodium_mg") != new_na:
                rec["sodium_mg"] = new_na
                stats["p3_ifct_sodium_updated"] += 1

            parsed_aliases = parse_ifct_aliases(csv_row["name"], csv_row["lang"])
            for ex in EXTRA_IFCT_ALIASES.get(rid, []):
                if ex not in parsed_aliases:
                    parsed_aliases.append(ex)
            if rec.get("aliases") != parsed_aliases:
                rec["aliases"] = parsed_aliases
                stats["p3_ifct_aliases_cleaned"] += 1

            grup = csv_row["grup"]
            if grup in IFCT_GROUP_MAP and code.startswith("R"):
                exp_cat, exp_veg = IFCT_GROUP_MAP[grup]
                if rec.get("category") != exp_cat or rec.get("veg_status") != exp_veg:
                    rec["category"] = exp_cat
                    rec["subcategory"] = grup
                    rec["veg_status"] = exp_veg
                    stats["p3_ifct_r_taxonomy_fixed"] += 1

        if code == "A014" and rec.get("preparation_state") != "raw":
            rec["preparation_state"] = "raw"
            stats["p3_ifct_prep_fixed"] += 1
        elif code == "A024" and rec.get("preparation_state") != "roasted":
            rec["preparation_state"] = "roasted"
            stats["p3_ifct_prep_fixed"] += 1
        elif code in ("M007", "M010", "M013") and rec.get("preparation_state") != "cooked":
            rec["preparation_state"] = "cooked"
            stats["p3_ifct_prep_fixed"] += 1

    # Un-quarantine C014 (false collard->lard match); keep N001 quarantined (1605 kJ NIN erratum)
    if "ifct_2017_C014" in quar_rows:
        quar_rows.pop("ifct_2017_C014")
        anom_rows.pop("ifct_2017_C014", None)
        stats["p3_ifct_c014_unquarantined"] += 1
        prod_norm_names[norm_key(by_id["ifct_2017_C014"]["food_name"])] = "ifct_2017_C014"

    # Restore T010 from indian_source_candidates / CSV
    if "ifct_2017_T010" not in by_id and t010_cand is not None:
        t010_rec = dict(t010_cand)
        t010_rec["sodium_mg"] = 0.0
        t010_rec["preparation_state"] = "raw"
        t010_rec["aliases"] = parse_ifct_aliases(t010_rec["food_name"], "")
        if norm_key(t010_rec["food_name"]) in prod_norm_names:
            t010_rec["food_name"] = f"{t010_rec['food_name']}, IFCT"
        records.append(t010_rec)
        by_id[t010_rec["id"]] = t010_rec
        prod_norm_names[norm_key(t010_rec["food_name"])] = t010_rec["id"]
        stats["p3_ifct_t010_restored"] += 1

    # Add missing 44 non-oil IFCT codes (skip zero-kcal T001, T005-T008, T012, T013 -> UNRESOLVED)
    existing_ifct_codes = {rid.replace("ifct_2017_", "") for rid in by_id if rid.startswith("ifct_2017_")}
    for code in sorted(set(ifct_csv.keys()) - existing_ifct_codes):
        row = ifct_csv[code]
        if code.startswith("T") and row["calories"] == 0.0:
            stats["p3_ifct_zero_kcal_oils_unresolved"] += 1
            continue
        base_name = row["name"]
        fname = base_name
        if norm_key(fname) in prod_norm_names:
            if code == "Q001":
                fname = "Crab, Marine, IFCT"
            elif code == "S007":
                fname = "Crab, Freshwater, IFCT"
            elif code == "S001":
                fname = "Cat fish, Freshwater, IFCT"
            else:
                fname = f"{base_name}, IFCT"
        new_rec = build_ifct_canonical_record(row, food_name_override=fname)
        for ex in EXTRA_IFCT_ALIASES.get(new_rec["id"], []):
            if ex not in new_rec["aliases"]:
                new_rec["aliases"].append(ex)
        is_ok, reasons = validate_production_record(new_rec)
        assert is_ok, f"New IFCT record {new_rec['id']} failed validation: {reasons}"
        records.append(new_rec)
        by_id[new_rec["id"]] = new_rec
        prod_norm_names[norm_key(new_rec["food_name"])] = new_rec["id"]
        stats["p3_ifct_missing_added"] += 1

    # ---------------- P1: VAELOR NATIVE & OFF/USDA INTEGRITY ----------------
    piece_mismatch_samples = []
    prep_change_samples = []
    for rec in records:
        if rec.get("source_name") != "Vaelor Native":
            continue
        rid = rec["id"]
        fname = rec.get("food_name", "")
        cat = rec.get("category", "")
        old_prep = rec.get("preparation_state", "cooked")

        # Only reclassify prep when old_prep is 'raw' OR an inherently non-cooked/packaged item tagged 'cooked'
        new_prep = classify_preparation_state(fname, cat, default=old_prep)
        if old_prep == "raw" and new_prep != "raw":
            rec["preparation_state"] = new_prep
            stats["p1_vn_wrong_raw_fixed"] += 1
            prep_change_samples.append((rid, fname, old_prep, new_prep))
        elif old_prep == "cooked" and new_prep in ("raw", "packaged", "roasted", "fried", "boiled"):
            rec["preparation_state"] = new_prep
            stats["p1_vn_wrong_cooked_fixed"] += 1
            prep_change_samples.append((rid, fname, old_prep, new_prep))

        # Serving unit & piece_weight_g normalization
        if rec.get("serving_unit") == "piece":
            if is_liquid_or_beverage_item(fname, cat):
                rec["serving_unit"] = "serving"
                rec.pop("piece_weight_g", None)
                stats["p1_vn_liquid_piece_to_serving"] += 1
            else:
                sw = float(rec.get("serving_weight_g", 0.0) or 0.0)
                m = re.search(r"(\d+(?:\.\d+)?)\s*g\b", rec.get("serving_size", ""), re.I)
                parsed_g = float(m.group(1)) if m else None
                if parsed_g and abs(parsed_g - sw) > 0.11 and sw > 0:
                    # Preserve single-piece weight as piece_weight_g, align serving_weight_g to serving_size label
                    rec["piece_weight_g"] = round(sw, 1)
                    rec["serving_weight_g"] = round(parsed_g, 1)
                    stats["p1_vn_piece_vs_serving_split"] += 1
                    piece_mismatch_samples.append((rid, fname, rec["serving_size"], sw, parsed_g))
                elif sw > 0:
                    rec["piece_weight_g"] = round(sw, 1)
                    stats["p1_vn_piece_weight_explicit"] += 1

        # Paneer (raw) authoritative IFCT sodium (L003 -> 18.0 mg/100g) so Paneer (low-sodium) 0.0 mg is distinct
        if rid == "vaelor_native_0034" and rec.get("sodium_mg") == 0.0:
            l003 = ifct_csv.get("L003")
            if l003:
                rec["sodium_mg"] = l003["sodium_mg"]
                stats["p1_vn_paneer_sodium_aligned"] += 1

    # Un-quarantine UNIT_SCALE_ERROR_FAT-only false positives (non-OFF + OFF composite/false substrings)
    ufo_unquarantined_by_source = Counter()
    ufo_kept_true_oil = 0
    for qid in list(quar_rows.keys()):
        qobj = quar_rows[qid]
        if qobj.get("reason_codes") != ["UNIT_SCALE_ERROR_FAT"]:
            continue
        rec = by_id.get(qid)
        if not rec:
            continue
        is_off = "Open Food Facts" in (rec.get("source_name") or "")
        # Keep genuine pure cooking oil/fat unit-scale errors quarantined
        if is_off and is_pure_oil_or_fat_product(rec.get("food_name", ""), rec.get("category", "")):
            ufo_kept_true_oil += 1
            continue
        # Only release from quarantine if it passes ALL hard validation bounds
        is_ok, fail_reasons = validate_production_record(rec)
        if is_ok:
            quar_rows.pop(qid)
            anom_rows.pop(qid, None)
            ufo_unquarantined_by_source[rec.get("source_name") or "Unknown"] += 1
            stats["p1_ufo_false_quarantine_released"] += 1
            prod_norm_names[norm_key(rec["food_name"])] = qid
        else:
            # Update reason codes to actual failure reasons if non-oil failed another bound (e.g. sodium)
            qobj["reason_codes"] = fail_reasons
            stats["p1_ufo_retained_other_violation"] += 1

    # Quarantine physically impossible sodium records in production + animal feeds & synthetic junk
    for rec in records:
        rid = rec["id"]
        if rid in quar_rows:
            continue
        na_ok, na_reason = is_sodium_valid(rec.get("sodium_mg", 0.0), rec.get("food_name", ""))
        if not na_ok and na_reason:
            q_entry = make_quarantine_entry(
                rec,
                [na_reason],
                [f"Sodium density {rec.get('sodium_mg')} mg/100g exceeds physical ceiling for '{rec.get('food_name')}'"],
            )
            quar_rows[rid] = q_entry
            anom_rows[rid] = q_entry
            stats["p1_sodium_corrupt_quarantined"] += 1
            prod_norm_names.pop(norm_key(rec["food_name"]), None)
            continue

        if rid in OFF_INDIA_JUNK_QUARANTINE:
            reason_code, note = OFF_INDIA_JUNK_QUARANTINE[rid]
            q_entry = make_quarantine_entry(rec, [reason_code], [note])
            quar_rows[rid] = q_entry
            anom_rows[rid] = q_entry
            stats["p1_off_india_junk_feed_quarantined"] += 1
            prod_norm_names.pop(norm_key(rec["food_name"]), None)
            continue

        if rid in OFF_INDIA_RECAT_MAP:
            new_cat = OFF_INDIA_RECAT_MAP[rid]
            if rec.get("category") != new_cat:
                rec["category"] = new_cat
                rec["subcategory"] = new_cat
                stats["p1_off_india_solid_bev_recat"] += 1

    # ---------------- P2: CURATED PLAUSIBLE INDB 2024 COOKED DISHES ----------------
    for idx_num, (code, disp_name, cat, veg, aliases) in enumerate(CURATED_P2_INDB_SPECS, 1):
        row = indb_rows.get(code)
        assert row is not None, f"INDB code {code} missing from ANUVAAD_INDB_2024.xlsx"
        assert is_plausible_indb_cooked_dish(row), f"INDB code {code} ({disp_name}) failed plausibility filter!"
        cid = f"indb_2024_{code}"
        if cid in by_id:
            continue
        fname = disp_name if norm_key(disp_name) not in prod_norm_names else f"{disp_name} (INDB)"
        new_rec = build_indb_canonical_record(
            row,
            canonical_id=cid,
            display_name=fname,
            category=cat,
            veg_status=veg,
            aliases=aliases,
        )
        is_ok, fail_reasons = validate_production_record(new_rec)
        assert is_ok, f"New INDB record {cid} failed validation: {fail_reasons}"
        records.append(new_rec)
        by_id[cid] = new_rec
        prod_norm_names[norm_key(fname)] = cid
        stats["p2_indb_cooked_added"] += 1

    # Final pre-write check across ALL production records
    sig_seen = {}
    prod_count = 0
    for rec in records:
        rid = rec["id"]
        if rid in quar_rows:
            continue
        prod_count += 1
        is_ok, fail_reasons = validate_production_record(rec)
        assert is_ok, f"Post-remediation production violation on {rid}: {fail_reasons}"
        cal = round(float(rec.get("calories", 0.0) or 0.0), 1)
        pro = round(float(rec.get("protein_g", 0.0) or 0.0), 1)
        carb = round(float(rec.get("carbohydrates_g", 0.0) or 0.0), 1)
        fat = round(float(rec.get("fat_g", 0.0) or 0.0), 1)
        cat = rec.get("category", "General") or "General"
        raw_serv = float(rec.get("serving_weight_g", 100.0) or 100.0)
        serv_g = round(raw_serv if raw_serv > 0 else 100.0, 1)
        sig = (rec.get("food_name", ""), cal, pro, carb, fat, cat, serv_g)
        assert sig not in sig_seen, f"Signature collision: {sig} between {sig_seen[sig]} and {rid}"
        sig_seen[sig] = rid

    print("\n=== REMEDIATION SUMMARY ===")
    for k, v in sorted(stats.items()):
        print(f"  {k}: {v}")
    print(f"  ufo_unquarantined_by_source: {dict(ufo_unquarantined_by_source)}")
    print(f"  ufo_kept_true_oil: {ufo_kept_true_oil}")
    print(f"  Totals -> canonical={len(records):,}, quarantine={len(quar_rows):,}, production={prod_count:,}")
    print(f"  Sample VN prep fixes ({len(prep_change_samples)}): {prep_change_samples[:10]}")
    print(f"  Sample VN piece/serving splits ({len(piece_mismatch_samples)}): {piece_mismatch_samples[:8]}")

    if not args.apply:
        print("\n[DRY-RUN COMPLETE] No files modified.")
        return

    # Sync indian_source_candidates.jsonl safely (preserve NVIF rows, update IFCT rows + T010 + added IFCT)
    updated_indian_cands = []
    seen_ind_ids = set()
    for c in indian_cands:
        cid = c.get("id")
        if cid in by_id:
            updated_indian_cands.append(by_id[cid])
            seen_ind_ids.add(cid)
        else:
            updated_indian_cands.append(c)
            seen_ind_ids.add(cid)
    for rec in records:
        if rec["id"].startswith("ifct_2017_") and rec["id"] not in seen_ind_ids:
            updated_indian_cands.append(rec)
            seen_ind_ids.add(rec["id"])

    # Atomic staged writes (.tmp -> os.replace)
    tmp_gz = CANONICAL_GZ + ".tmp"
    with gzip.open(tmp_gz, "wt", encoding="utf-8") as f:
        for r in records:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp_gz, CANONICAL_GZ)

    tmp_q = QUARANTINE_PATH + ".tmp"
    with open(tmp_q, "w", encoding="utf-8") as f:
        for r in quar_rows.values():
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp_q, QUARANTINE_PATH)

    tmp_a = ANOMALIES_PATH + ".tmp"
    with open(tmp_a, "w", encoding="utf-8") as f:
        for r in anom_rows.values():
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp_a, ANOMALIES_PATH)

    tmp_ind = INDIAN_CAND_PATH + ".tmp"
    with open(tmp_ind, "w", encoding="utf-8") as f:
        for r in updated_indian_cands:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp_ind, INDIAN_CAND_PATH)

    print("\n[APPLIED] Canonical, quarantine, anomalies, and indian_source_candidates updated atomically.")


if __name__ == "__main__":
    main()
