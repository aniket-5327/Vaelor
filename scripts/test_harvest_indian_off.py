#!/usr/bin/env python3
"""Unit tests for Phase A Indian Open Food Facts harvester and exclusion loader."""

import csv
import gzip
import json
import os
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import generate_barcode_lookup
import generate_tiered_databases
import validate_food_database
from apply_phase_a import run_apply_phase_a
from food_db_checks import load_active_exclusion_ids, load_all_exclusion_ids
from generate_provenance_hold_manifest import build_provenance_hold_manifest
from harvest_indian_off import (
    build_display_name,
    harvest_indian_off,
    is_multi_country_foreign_spam,
    normalize_indian_brand,
    parse_and_validate_indian_off_row,
)


def make_csv_row(**overrides) -> dict:
    base = {
        "code": "8901262150125",
        "url": "https://world.openfoodfacts.org/product/8901262150125",
        "product_name_en": "Taaza Toned Milk",
        "product_name": "Taaza Toned Milk",
        "brands": "amul,gcmmf",
        "countries_tags": "en:india",
        "categories_tags": "en:dairies,en:milks",
        "serving_size": "200 ml",
        "serving_quantity": "200",
        "energy-kcal_100g": "58",
        "energy_100g": "243",
        "proteins_100g": "3.0",
        "carbohydrates_100g": "4.7",
        "fat_100g": "3.0",
        "fiber_100g": "0",
        "sugars_100g": "4.7",
        "sodium_100g": "0.05",
    }
    base.update(overrides)
    return base


class HarvestIndianOffTests(unittest.TestCase):
    def test_brand_normalization_and_display_naming(self):
        self.assertEqual(normalize_indian_brand("amul,gcmmf"), "Amul")
        self.assertEqual(normalize_indian_brand("itc,aashirvaad"), "Aashirvaad")
        self.assertEqual(normalize_indian_brand("haldirams"), "Haldiram's")
        self.assertEqual(normalize_indian_brand("en:tata-sampann,Tata"), "Tata Sampann")
        self.assertEqual(normalize_indian_brand("tata sampann"), "Tata Sampann")
        self.assertEqual(normalize_indian_brand("mother dairy"), "Mother Dairy")

        self.assertEqual(build_display_name("Taaza Milk", "Amul"), "Amul - Taaza Milk")
        self.assertEqual(build_display_name("Amul Taaza Milk", "Amul"), "Amul Taaza Milk")
        self.assertEqual(build_display_name("Plain Dahi", ""), "Plain Dahi")

    def test_accepts_890_or_exact_india_tag_and_rejects_spain_in_substring(self):
        rec, err, _ = parse_and_validate_indian_off_row(make_csv_row(countries_tags="en:united-states", code="8901491101837"))
        self.assertIsNone(err)
        self.assertIsNotNone(rec)
        self.assertEqual(rec["country_region"], "India")
        self.assertEqual(rec["id"], "off_8901491101837")

        # Must reject "en:spain" when non-890 barcode (no 'in' substring trap)
        rec_es, err_es, _ = parse_and_validate_indian_off_row(
            make_csv_row(code="8410000000001", countries_tags="en:spain", product_name_en="Chorizo")
        )
        self.assertIsNone(rec_es)
        self.assertEqual(err_es, "not_indian")

    def test_never_fabricates_missing_macros_and_enforces_physical_bounds(self):
        # Missing protein must be rejected, NEVER coerced to 0
        rec, err, _ = parse_and_validate_indian_off_row(make_csv_row(proteins_100g=""))
        self.assertIsNone(rec)
        self.assertEqual(err, "incomplete_macros")

        # Missing both calorie fields must be rejected, NEVER synthesized from 4P+4C+9F
        rec, err, _ = parse_and_validate_indian_off_row(make_csv_row(**{"energy-kcal_100g": "", "energy_100g": ""}))
        self.assertIsNone(rec)
        self.assertEqual(err, "incomplete_macros")

        # Corrupt Atwater / macro mass / sodium > salt ceiling / sugar > carbs rejected
        rec, err, _ = parse_and_validate_indian_off_row(make_csv_row(proteins_100g="60", carbohydrates_100g="50", fat_100g="20", **{"energy-kcal_100g": "500"}))
        self.assertEqual(err, "macro_mass_exceeded")

        rec, err, _ = parse_and_validate_indian_off_row(make_csv_row(**{"energy-kcal_100g": "600", "proteins_100g": "1", "carbohydrates_100g": "5", "fat_100g": "1"}))
        self.assertEqual(err, "atwater_mismatch")

        rec, err, _ = parse_and_validate_indian_off_row(make_csv_row(sodium_100g="55.0"))
        self.assertEqual(err, "sodium_exceeds_ceiling")

        # Zero-cal solid snack rejected, zero-cal black tea accepted
        rec, err, _ = parse_and_validate_indian_off_row(
            make_csv_row(product_name_en="Mystery Biscuits", **{"energy-kcal_100g": "0", "proteins_100g": "0", "carbohydrates_100g": "0", "fat_100g": "0", "sugars_100g": "0"})
        )
        self.assertEqual(err, "zero_cal_empty_macros")

        rec_tea, err_tea, _ = parse_and_validate_indian_off_row(
            make_csv_row(product_name_en="Assam Black Tea Bags", brands="Tata Tea", categories_tags="en:teas", **{"energy-kcal_100g": "0", "proteins_100g": "0", "carbohydrates_100g": "0", "fat_100g": "0", "sugars_100g": "0", "sodium_100g": "0"})
        )
        self.assertIsNone(err_tea)
        self.assertEqual(rec_tea["category"], "Beverages")

        # Word-boundary category & eggless veg checks (no substring traps on 'til'/'sev'/'eggless')
        rec_eggless, err_eggless, _ = parse_and_validate_indian_off_row(
            make_csv_row(
                product_name_en="Eggless Butter Cookie",
                brands="Britannia",
                categories_tags="en:biscuits",
                **{"energy-kcal_100g": "480", "proteins_100g": "6", "carbohydrates_100g": "66", "fat_100g": "21", "sugars_100g": "22", "sodium_100g": "0.3"},
            )
        )
        self.assertIsNone(err_eggless)
        self.assertEqual(rec_eggless["veg_status"], "veg")
        self.assertEqual(rec_eggless["category"], "Snacks")

        # Umbrella category tags must not override rice/chutney/protein product names
        rec_rice, err_rice, _ = parse_and_validate_indian_off_row(
            make_csv_row(
                product_name_en="Brown Rice 1 kg",
                brands="India Gate",
                categories_tags="en:plant-based-foods-and-beverages,en:vegetables",
                **{"energy-kcal_100g": "360", "proteins_100g": "7", "carbohydrates_100g": "77", "fat_100g": "2.5", "sugars_100g": "0", "sodium_100g": "0"},
            )
        )
        self.assertIsNone(err_rice)
        self.assertEqual(rec_rice["category"], "Carbs")

    def test_filters_non_food_hair_oil_cosmetics_and_animal_feed(self):
        for bad_name in ("Parachute Jasmine Hair Oil", "Organic Goat Feed - Mash", "Dove Moisturizing Soap Bar", "L'Oreal Cold Cream"):
            rec, err, _ = parse_and_validate_indian_off_row(make_csv_row(product_name_en=bad_name))
            self.assertIsNone(rec, f"Expected non-food rejection for {bad_name}")
            self.assertEqual(err, "non_food_or_personal_care")

        # Edible Parachute coconut oil MUST pass cleanly as Fats & Nuts
        rec_ok, err_ok, _ = parse_and_validate_indian_off_row(
            make_csv_row(
                product_name_en="100% Pure Coconut Oil",
                brands="Parachute",
                categories_tags="en:coconut-oils",
                **{"energy-kcal_100g": "890", "proteins_100g": "0", "carbohydrates_100g": "0", "fat_100g": "99", "sugars_100g": "0", "sodium_100g": "0"},
            )
        )
        self.assertIsNone(err_ok)
        self.assertEqual(rec_ok["category"], "Fats & Nuts")

    def test_multi_country_foreign_spam_guard(self):
        self.assertTrue(
            is_multi_country_foreign_spam(
                "en:france,en:spain,en:germany,en:india",
                is_890=False,
                display_name="Yaourt aux fraises bio sans sucre",
                cats_str="",
                norm_brand="",
            )
        )
        # Never block valid 890* barcode even with multi-country export tags
        self.assertFalse(
            is_multi_country_foreign_spam(
                "en:france,en:spain,en:united-kingdom,en:india",
                is_890=True,
                display_name="Haldiram's - Moong Dal",
                cats_str="",
                norm_brand="Haldiram's",
            )
        )

    def test_load_active_exclusion_ids_guards_overlap_and_orphans(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            q_path = os.path.join(tmpdir, "q.jsonl")
            p_path = os.path.join(tmpdir, "p.jsonl")
            with open(q_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_1"}) + "\n")
            with open(p_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_2"}) + "\n")

            q, p, combined = load_active_exclusion_ids(q_path, p_path, canonical_ids={"rec_1", "rec_2", "rec_3"})
            self.assertEqual(q, {"rec_1"})
            self.assertEqual(p, {"rec_2"})
            self.assertEqual(combined, {"rec_1", "rec_2"})

            # Overlap raises
            with open(p_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_1"}) + "\n")
            with self.assertRaises(ValueError):
                load_active_exclusion_ids(q_path, p_path)

            # Orphan raises
            with open(p_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_missing"}) + "\n")
            with self.assertRaises(ValueError):
                load_active_exclusion_ids(q_path, p_path, canonical_ids={"rec_1", "rec_2"})

    def test_end_to_end_synthetic_harvest_dedup_and_reconciliation(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            canonical_gz = os.path.join(tmpdir, "canonical.jsonl.gz")
            q_path = os.path.join(tmpdir, "quarantine.jsonl")
            p_path = os.path.join(tmpdir, "prune.jsonl")
            csv_gz = os.path.join(tmpdir, "off.csv.gz")
            staged_path = os.path.join(tmpdir, "staged.jsonl")

            canonical_recs = [
                {
                    "id": "vaelor_native_1", "food_name": "Paneer", "calories": 265, "protein_g": 18,
                    "carbohydrates_g": 2, "fat_g": 20, "fiber_g": 0, "sugar_g": 0, "sodium_mg": 18,
                    "serving_size": "100g", "serving_unit": "serving", "serving_weight_g": 100.0,
                    "country_region": "India", "category": "Dairy", "subcategory": "Dairy",
                    "veg_status": "veg", "preparation_state": "raw", "aliases": ["paneer"],
                    "source_name": "Vaelor Native", "source_citation": "Vaelor", "confidence": "high", "notes": "test",
                },
                {
                    "id": "off_existing_q", "food_name": "Bad Soda", "calories": 100, "protein_g": 0,
                    "carbohydrates_g": 25, "fat_g": 0, "fiber_g": 0, "sugar_g": 25, "sodium_mg": 99000,
                    "serving_size": "100g", "serving_unit": "serving", "serving_weight_g": 100.0,
                    "country_region": "India", "category": "Beverages", "subcategory": "Beverages",
                    "veg_status": "veg", "preparation_state": "packaged", "aliases": ["bad soda"],
                    "source_name": "Open Food Facts Bulk Stream", "source_citation": "test", "confidence": "low", "notes": "test",
                },
                {
                    "id": "off_pruned_fr", "food_name": "Yaourt fr", "calories": 90, "protein_g": 4,
                    "carbohydrates_g": 12, "fat_g": 2, "fiber_g": 0, "sugar_g": 0, "sodium_mg": 0,
                    "serving_size": "100g", "serving_unit": "serving", "serving_weight_g": 100.0,
                    "country_region": "Europe", "category": "Dairy", "subcategory": "Dairy",
                    "veg_status": "veg", "preparation_state": "packaged", "aliases": ["yaourt fr"],
                    "source_name": "Open Food Facts Bulk Stream", "source_citation": "test", "confidence": "medium", "notes": "test",
                },
            ]
            with gzip.open(canonical_gz, "wt", encoding="utf-8") as f:
                for r in canonical_recs:
                    f.write(json.dumps(r) + "\n")
            with open(q_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "off_existing_q"}) + "\n")
            with open(p_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "off_pruned_fr"}) + "\n")

            headers = ["code", "url", "product_name_en", "product_name", "brands", "countries_tags",
                       "categories_tags", "serving_size", "serving_quantity", "energy-kcal_100g",
                       "energy_100g", "proteins_100g", "carbohydrates_100g", "fat_100g", "fiber_100g",
                       "sugars_100g", "sodium_100g"]
            rows = [
                # Valid new 890* Indian product
                ["8901262150125", "", "Taaza Toned Milk", "", "amul,gcmmf", "en:india", "en:milks", "200 ml", "200", "58", "243", "3.0", "4.7", "3.0", "0", "4.7", "0.05"],
                # Duplicate of existing quarantined ID -> must be skipped cleanly
                ["existing_q", "", "Bad Soda", "", "BadCo", "en:india", "en:sodas", "100g", "100", "40", "", "0", "10", "0", "0", "10", "0.01"],
                # Non-Indian European item -> skipped
                ["3017620422003", "", "Nutella", "", "Ferrero", "en:france", "en:spreads", "15 g", "15", "539", "", "6.3", "57.5", "30.9", "0", "56.3", "0.04"],
                # Valid 890* without India country tag -> captured by 890*
                ["8901491101837", "", "Aloo Bhujia", "", "haldirams", "en:united-states", "en:snacks", "30 g", "30", "575", "", "10", "42", "41", "4", "1", "0.9"],
            ]
            with gzip.open(csv_gz, "wt", encoding="utf-8", newline="") as f:
                w = csv.writer(f, delimiter="\t")
                w.writerow(headers)
                w.writerows(rows)

            summary = harvest_indian_off(
                input_path=csv_gz,
                canonical_gz=canonical_gz,
                quarantine_path=q_path,
                prune_manifest_path=p_path,
                staged_out_path=staged_path,
                staged_barcodes_out_path=None,
            )
            self.assertEqual(summary["total_rows_examined"], 4)
            self.assertEqual(summary["harvested_new_count"], 2)
            self.assertEqual(summary["harvested_890_ean13_in_canonical"], 2)
            self.assertEqual(summary["dedup_existing_id"], 1)

            dry_res = run_apply_phase_a(
                staged_indian_path=staged_path,
                canonical_gz=canonical_gz,
                quarantine_path=q_path,
                prune_manifest_path=p_path,
                apply=False,
            )
            self.assertEqual(dry_res["baseline_canonical_count"], 3)
            self.assertEqual(dry_res["quarantine_count"], 1)
            self.assertEqual(dry_res["pruned_count"], 1)
            self.assertEqual(dry_res["pre_harvest_eligible_count"], 1)
            self.assertEqual(dry_res["harvested_indian_added"], 2)
            self.assertEqual(dry_res["final_canonical_count"], 5)
            self.assertEqual(dry_res["final_eligible_count"], 3)


class TestProvenanceHoldContainment(unittest.TestCase):
    def _make_record(self, rid: str, name: str, source_name: str, cal: float = 100.0, pro: float = 10.0, carb: float = 10.0, fat: float = 2.0) -> dict:
        return {
            "id": rid,
            "food_name": name,
            "calories": cal,
            "protein_g": pro,
            "carbohydrates_g": carb,
            "fat_g": fat,
            "fiber_g": 1.0,
            "sugar_g": 1.0,
            "sodium_mg": 20.0,
            "serving_size": "100g",
            "serving_unit": "serving",
            "serving_weight_g": 100.0,
            "country_region": "Global" if source_name.startswith("USDA") else "India",
            "category": "Protein",
            "subcategory": "Protein",
            "veg_status": "veg",
            "preparation_state": "raw",
            "aliases": [name.lower()],
            "source_name": source_name,
            "source_citation": "test",
            "confidence": "high",
            "notes": "synthetic test record",
        }

    def test_load_all_exclusion_ids_guards_overlap_and_orphans(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            q_path = os.path.join(tmpdir, "q.jsonl")
            p_path = os.path.join(tmpdir, "p.jsonl")
            h_path = os.path.join(tmpdir, "h.jsonl")
            with open(q_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_q"}) + "\n")
            with open(p_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_p"}) + "\n")
            with open(h_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_h"}) + "\n")

            q, p, h, combined = load_all_exclusion_ids(
                q_path, p_path, h_path, canonical_ids={"rec_q", "rec_p", "rec_h", "rec_usda"}
            )
            self.assertEqual(q, {"rec_q"})
            self.assertEqual(p, {"rec_p"})
            self.assertEqual(h, {"rec_h"})
            self.assertEqual(combined, {"rec_q", "rec_p", "rec_h"})

            # Hold overlapping quarantine raises ValueError
            with open(h_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_q"}) + "\n")
            with self.assertRaises(ValueError):
                load_all_exclusion_ids(q_path, p_path, h_path)

            # Hold overlapping prune raises ValueError
            with open(h_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_p"}) + "\n")
            with self.assertRaises(ValueError):
                load_all_exclusion_ids(q_path, p_path, h_path)

            # Orphan hold ID raises ValueError
            with open(h_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "rec_missing"}) + "\n")
            with self.assertRaises(ValueError):
                load_all_exclusion_ids(q_path, p_path, h_path, canonical_ids={"rec_q", "rec_p"})

    def test_build_provenance_hold_manifest_and_fail_loud_unknown_source(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            canonical_gz = os.path.join(tmpdir, "canonical.jsonl.gz")
            q_path = os.path.join(tmpdir, "q.jsonl")
            p_path = os.path.join(tmpdir, "p.jsonl")
            h_path = os.path.join(tmpdir, "provenance_hold_manifest.jsonl")

            recs = [
                self._make_record("usda_sr_1", "Lentils dry", "USDA SR Legacy", 352.0, 24.6, 63.4, 1.1),
                self._make_record("usda_fn_1", "Oats raw", "USDA Foundation", 379.0, 13.2, 67.7, 6.5),
                self._make_record("vn_1", "Dal Tadka", "Vaelor Native"),
                self._make_record("ifct_1", "Paneer, IFCT", "ICMR-NIN IFCT 2017"),
                self._make_record("nvif_1", "Amaranth NVIF", "ICMR-NIN NVIF"),
                self._make_record("indb_1", "Ghee Rice", "INDB 2024 (Anuvaad / NIN)"),
                self._make_record("off_1", "Amul Butter", "Open Food Facts"),
                self._make_record("off_bulk_1", "Pintola Peanut Butter", "Open Food Facts Bulk Stream"),
                self._make_record("off_q", "Bad Soda", "Open Food Facts Bulk Stream"),
                self._make_record("off_p", "Yaourt fr", "Open Food Facts Bulk Stream"),
            ]
            with gzip.open(canonical_gz, "wt", encoding="utf-8") as f:
                for r in recs:
                    f.write(json.dumps(r) + "\n")
            with open(q_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "off_q"}) + "\n")
            with open(p_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "off_p"}) + "\n")

            summary = build_provenance_hold_manifest(
                canonical_gz=canonical_gz,
                quarantine_path=q_path,
                prune_manifest_path=p_path,
                output_path=h_path,
            )
            self.assertEqual(summary["total_canonical"], 10)
            self.assertEqual(summary["pre_hold_active_count"], 8)
            self.assertEqual(summary["held_count"], 6)
            self.assertEqual(summary["retained_count"], 2)
            self.assertEqual(summary["retained_by_source"], {"USDA SR Legacy": 1, "USDA Foundation": 1})

            with open(h_path, "r", encoding="utf-8") as f:
                hold_rows = [json.loads(line) for line in f if line.strip()]
            hold_ids = {row["id"] for row in hold_rows}
            self.assertEqual(hold_ids, {"vn_1", "ifct_1", "nvif_1", "indb_1", "off_1", "off_bulk_1"})

            # Unknown active source must fail loudly
            recs.append(self._make_record("unknown_1", "Mystery Item", "Unlisted External DB"))
            with gzip.open(canonical_gz, "wt", encoding="utf-8") as f:
                for r in recs:
                    f.write(json.dumps(r) + "\n")
            with self.assertRaises(ValueError):
                build_provenance_hold_manifest(
                    canonical_gz=canonical_gz,
                    quarantine_path=q_path,
                    prune_manifest_path=p_path,
                    output_path=h_path,
                )

    def test_provenance_hold_reversibility_in_generators_and_validator(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            canonical_gz = os.path.join(tmpdir, "canonical.jsonl.gz")
            q_path = os.path.join(tmpdir, "q.jsonl")
            p_path = os.path.join(tmpdir, "p.jsonl")
            h_path = os.path.join(tmpdir, "hold.jsonl")
            overlay_path = os.path.join(tmpdir, "overlay_890.jsonl")
            core_ts = os.path.join(tmpdir, "niCoreDatabase.generated.ts")
            token_ts = os.path.join(tmpdir, "tier2TokenShards.generated.ts")
            alias_ts = os.path.join(tmpdir, "foodAliases.generated.ts")
            indian_ts = os.path.join(tmpdir, "indianFoods.generated.ts")
            shards_dir = os.path.join(tmpdir, "tier2")
            loader_ts = os.path.join(shards_dir, "index.ts")
            backup_dir = os.path.join(tmpdir, "tier2_backup_prev")
            barcode_ts = os.path.join(tmpdir, "niBarcodeLookup.generated.ts")

            recs = [
                self._make_record("usda_sr_1", "Peaches yellow (raw)", "USDA SR Legacy", 42.0, 0.9, 9.5, 0.3),
                self._make_record("usda_fn_1", "Kiwifruit green (raw)", "USDA Foundation", 61.0, 1.1, 14.7, 0.5),
                self._make_record("vn_1", "Dal Makhani", "Vaelor Native", 150.0, 6.0, 18.0, 6.0),
                self._make_record("ifct_1", "Paneer, IFCT", "ICMR-NIN IFCT 2017", 258.0, 18.8, 12.4, 14.8),
                self._make_record("off_8901262150125", "Amul Taaza Toned Milk", "Open Food Facts", 58.0, 3.0, 4.7, 3.0),
                self._make_record("off_q", "Bad Soda", "Open Food Facts"),
                self._make_record("off_p", "Yaourt fr", "Open Food Facts"),
            ]
            with gzip.open(canonical_gz, "wt", encoding="utf-8") as f:
                for r in recs:
                    f.write(json.dumps(r) + "\n")
            with open(q_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "off_q"}) + "\n")
            with open(p_path, "w", encoding="utf-8") as f:
                f.write(json.dumps({"id": "off_p"}) + "\n")
            with open(overlay_path, "w", encoding="utf-8") as f:
                overlay_rec = self._make_record(
                    "off_8901491101837", "Haldiram Aloo Bhujia", "Open Food Facts", 575.0, 10.0, 42.0, 41.0
                )
                f.write(json.dumps(overlay_rec) + "\n")

            hold_summary = build_provenance_hold_manifest(
                canonical_gz=canonical_gz,
                quarantine_path=q_path,
                prune_manifest_path=p_path,
                output_path=h_path,
            )
            self.assertEqual(hold_summary["held_count"], 3)
            self.assertEqual(hold_summary["retained_count"], 2)

            gen_patches = patch.multiple(
                generate_tiered_databases,
                JSONL_INPUT=canonical_gz[:-3],
                QUARANTINE_INPUT=q_path,
                PRUNE_MANIFEST_INPUT=p_path,
                PROVENANCE_HOLD_MANIFEST_INPUT=h_path,
                CORE_OUTPUT_TS=core_ts,
                TOKEN_SHARDS_OUTPUT_TS=token_ts,
                ALIASES_OUTPUT_TS=alias_ts,
                INDIAN_FOODS_OUTPUT_TS=indian_ts,
                SHARDS_DIR=shards_dir,
                STAGING_CORE_OUTPUT_TS=core_ts + ".staging_tmp",
                STAGING_TOKEN_SHARDS_OUTPUT_TS=token_ts + ".staging_tmp",
                STAGING_ALIASES_OUTPUT_TS=alias_ts + ".staging_tmp",
                STAGING_INDIAN_FOODS_OUTPUT_TS=indian_ts + ".staging_tmp",
                STAGING_SHARDS_DIR=shards_dir + "_staging_tmp",
                BACKUP_SHARDS_DIR=backup_dir,
            )
            bc_patches = patch.multiple(
                generate_barcode_lookup,
                CANONICAL_PATH=canonical_gz,
                QUARANTINE_PATH=q_path,
                PRUNE_MANIFEST_PATH=p_path,
                PROVENANCE_HOLD_PATH=h_path,
                BARCODE_OVERLAY_PATH=overlay_path,
                OUT_PATH=barcode_ts,
            )
            val_patches = patch.multiple(
                validate_food_database,
                CANONICAL_GZ=canonical_gz,
                QUARANTINE_FILE=q_path,
                PRUNE_MANIFEST_FILE=p_path,
                PROVENANCE_HOLD_MANIFEST_FILE=h_path,
                CORE_TS=core_ts,
                SHARDS_DIR=shards_dir,
                LOADER_TS=loader_ts,
            )

            with gen_patches, bc_patches, val_patches:
                held_gen = generate_tiered_databases.generate_tiered_databases(ignore_provenance_hold=False)
                self.assertEqual(held_gen["held"], 3)
                self.assertEqual(held_gen["tier1"], 2)
                self.assertEqual(held_gen["tier2"], 0)
                self.assertEqual(held_gen["shards"], 0)

                held_barcodes = generate_barcode_lookup.generate_barcode_lookup(ignore_provenance_hold=False)
                self.assertEqual(held_barcodes, {})

                validate_food_database.run_validation_gate(ignore_provenance_hold=False)

                # Reversibility check: ignoring provenance hold restores held records without re-ingestion
                restored_gen = generate_tiered_databases.generate_tiered_databases(ignore_provenance_hold=True)
                self.assertEqual(restored_gen["held"], 0)
                self.assertEqual(restored_gen["tier1"], 5)
                self.assertEqual(restored_gen["tier2"], 0)

                restored_barcodes = generate_barcode_lookup.generate_barcode_lookup(ignore_provenance_hold=True)
                self.assertEqual(sorted(restored_barcodes.keys()), ["8901262150125", "8901491101837"])

                validate_food_database.run_validation_gate(ignore_provenance_hold=True)


if __name__ == "__main__":
    unittest.main()
