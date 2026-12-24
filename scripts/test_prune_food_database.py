#!/usr/bin/env python3
"""
scripts/test_prune_food_database.py

Automated tests for Phase A deterministic food database pruning (`scripts/prune_food_database.py`):
- Protected authoritative source preservation
- Indian record preservation (region, category, 890* barcode, brands, dishes)
- Valid international brand & regional specialty preservation
- Non-disposability guarantees (never exclude solely for non-ASCII, accents, single-SKU, short name, or foreign country tag)
- Composite multi-signal exclusion correctness
- Order-invariant determinism
- Duplicate ID / collision prevention & exact record accounting
- Live manifest & canonical parity reconciliation (when manifest exists on disk)
"""

import json
import os
import random
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from prune_food_database import (
    DEFAULT_MANIFEST_OUT,
    QUARANTINE_JSONL,
    evaluate_pruning_dataset,
    load_canonical_and_quarantine,
)


def make_rec(
    rid: str,
    food_name: str,
    *,
    source_name: str = "Open Food Facts Bulk Stream",
    country_region: str = "United States",
    category: str = "Carbs",
    calories: float = 250.0,
    protein_g: float = 8.0,
    carbohydrates_g: float = 40.0,
    fat_g: float = 6.0,
    fiber_g: float = 2.0,
    sugar_g: float = 4.0,
    sodium_mg: float = 120.0,
    serving_size: str = "1 serving (40 g)",
    serving_weight_g: float = 40.0,
    aliases=None,
) -> dict:
    return {
        "id": rid,
        "food_name": food_name,
        "aliases": aliases if aliases is not None else [food_name.lower()],
        "country_region": country_region,
        "category": category,
        "subcategory": category,
        "veg_status": "veg",
        "preparation_state": "packaged",
        "serving_size": serving_size,
        "serving_unit": "serving",
        "serving_weight_g": serving_weight_g,
        "calories": calories,
        "protein_g": protein_g,
        "carbohydrates_g": carbohydrates_g,
        "fat_g": fat_g,
        "fiber_g": fiber_g,
        "sugar_g": sugar_g,
        "sodium_mg": sodium_mg,
        "source_name": source_name,
        "source_citation": f"Test {rid}",
        "confidence": "medium",
        "notes": "Test fixture",
    }


class PruneFoodDatabaseTests(unittest.TestCase):
    def test_protects_all_authoritative_and_curated_sources(self):
        records = [
            make_rec("vn_1", "Chicken Breast (cooked)", source_name="Vaelor Native", country_region="Global", fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("ifct_1", "Bajra", source_name="ICMR-NIN IFCT 2017", country_region="India", fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("nvif_1", "Milk, cow", source_name="ICMR-NIN NVIF", country_region="India"),
            make_rec("indb_1", "Dal tadka", source_name="INDB 2024 (Anuvaad / NIN)", country_region="India"),
            make_rec("usda_f_1", "Apples, raw", source_name="USDA Foundation", country_region="United States"),
            make_rec("usda_s_1", "Egg, whole", source_name="USDA SR Legacy", country_region="United States"),
            make_rec("off_c_1", "Les palets de la mère Poulard", source_name="Open Food Facts", country_region="Europe", fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
        ]
        res = evaluate_pruning_dataset(records)
        self.assertEqual(res.excluded_count, 0)
        self.assertEqual(res.protected_count, len(records))
        self.assertEqual(res.protected_authoritative_count, 6)

    def test_protects_all_indian_records_regardless_of_source_or_region(self):
        records = [
            make_rec("in_reg_1", "Local Dairy Curd", country_region="India", fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("in_reg_2", "Legacy IN Tagged Item", country_region="IN", fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("in_cat_1", "Homemade Rajma", country_region="Global", category="Indian", fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("off_8901234567890", "Unknown Regional Brand Namkeen", country_region="Global", fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("in_brand_1", "Amul - Malai Paneer", country_region="Global"),
            make_rec("in_brand_2", "Pintola - All Natural Peanut Butter", country_region="Global"),
            make_rec("in_brand_3", "Haldiram's - Aloo Bhujia", country_region="Europe"),
            make_rec("in_dish_1", "Crispy Besan Chilla", country_region="United Kingdom"),
        ]
        res = evaluate_pruning_dataset(records)
        self.assertEqual(res.excluded_count, 0)
        self.assertEqual(res.protected_count, len(records))
        self.assertEqual(res.protected_indian_count, len(records))

    def test_protects_valid_international_brands_and_regional_specialties(self):
        records = [
            make_rec("intl_1", "Barilla - Spaghetti No. 5", country_region="Europe", fiber_g=3.0, sugar_g=3.5, sodium_mg=5.0),
            make_rec("intl_2", "Kerrygold - Pure Irish Butter", country_region="Europe", calories=717, protein_g=0.5, carbohydrates_g=0.1, fat_g=81.0),
            make_rec("intl_3", "Pepsi zero sugar", country_region="Global", calories=0, protein_g=0, carbohydrates_g=0, fat_g=0, fiber_g=0, sugar_g=0, sodium_mg=10, serving_size="100g", serving_weight_g=100.0),
            make_rec("intl_4", "Optimum Nutrition - Gold Standard Whey", country_region="United States", calories=375, protein_g=75.0, carbohydrates_g=9.0, fat_g=3.5),
            make_rec("intl_5", "Grana Padano DOP", country_region="Europe", calories=398, protein_g=33.0, carbohydrates_g=0.0, fat_g=29.0, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("intl_6", "Traditional Kimchi", country_region="East Asia", calories=15, protein_g=1.1, carbohydrates_g=2.4, fat_g=0.5),
            make_rec("intl_7", "Crème Brûlée", country_region="Europe", calories=290, protein_g=4.0, carbohydrates_g=26.0, fat_g=19.0),
            make_rec("intl_8", "Tic Tac Fresh Mint", country_region="Europe", calories=397, protein_g=0.1, carbohydrates_g=97.5, fat_g=0.5, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
        ]
        res = evaluate_pruning_dataset(records)
        self.assertEqual(res.excluded_count, 0)
        self.assertEqual(res.protected_count, len(records))

    def test_never_excludes_solely_on_single_feature(self):
        # Verify Instruction 5: non-ASCII, accents, single-SKU brand, short name, or foreign country tag ALONE never excludes.
        records = [
            # Non-ASCII / accented English-language product with real nutrition & serving
            make_rec("non_ascii_only", "Jalapeño Cheddar Dip", country_region="United States", calories=210, protein_g=6, carbohydrates_g=8, fat_g=17),
            # Foreign country tag + accented letter + single-SKU brand, but English text + complete metadata
            make_rec("single_sku_eu", "Nordic Roastery - Café Mocha Oat Bar", country_region="Europe", calories=380, protein_g=10, carbohydrates_g=52, fat_g=14, fiber_g=5, sugar_g=12, sodium_mg=95, serving_size="1 bar (45 g)", serving_weight_g=45.0),
            # Short name with complete nutrition and serving
            make_rec("short_name_1", "Fig", country_region="Europe", calories=74, protein_g=0.8, carbohydrates_g=19.2, fat_g=0.3, fiber_g=2.9, sugar_g=16.3, sodium_mg=1.0, serving_size="1 fig (50 g)", serving_weight_g=50.0),
            # Foreign country tag alone with valid English staple & complete metadata
            make_rec("foreign_tag_only", "Alpine Mills - Organic Rolled Oats", country_region="Europe", calories=379, protein_g=13.2, carbohydrates_g=67.7, fat_g=6.5, fiber_g=10.1, sugar_g=1.0, sodium_mg=2.0, serving_size="40 g", serving_weight_g=40.0),
        ]
        res = evaluate_pruning_dataset(records)
        self.assertEqual(res.excluded_count, 0, f"Unexpected exclusions: {res.manifest_rows}")

    def test_excludes_genuine_multi_signal_low_value_records(self):
        records = [
            # Authoritative target for duplicate check
            make_rec("usda_apple", "Apples (raw)", source_name="USDA SR Legacy", country_region="United States", calories=52, protein_g=0.3, carbohydrates_g=13.8, fat_g=0.2),
            # 1. Empty 0/0/0/0 solid/toy items vs legit 0-cal beverage/tea/pickle
            make_rec("empty_cake", "Mercadona - Biscocho", country_region="Europe", calories=0, protein_g=0, carbohydrates_g=0, fat_g=0, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("empty_toy", "Teeny Tys - Le Tigre Zack", country_region="Europe", calories=0, protein_g=0, carbohydrates_g=0, fat_g=0, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("legit_tea", "Twinings - Pure Camomile Herbal Tea", country_region="United States", calories=0, protein_g=0, carbohydrates_g=0, fat_g=0, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("legit_pickle", "Mt. Olive - Fresh Pack Kosher Dills", country_region="United States", calories=0, protein_g=0, carbohydrates_g=0, fat_g=0, fiber_g=0, sugar_g=0, sodium_mg=890, serving_size="28 g", serving_weight_g=28.0),
            # 2. Severe Atwater corruption vs high-fiber / gum exception
            make_rec("bad_atwater", "Random Co - Mystery Snack", country_region="United States", calories=600, protein_g=1, carbohydrates_g=5, fat_g=1, fiber_g=0),
            make_rec("good_fiber", "Fiber Co - Psyllium Husk", country_region="United States", calories=10, protein_g=1, carbohydrates_g=85, fat_g=0, fiber_g=80),
            # 3. Duplicate of authoritative (compatible macros) + Non-Latin script must NOT collide on empty key!
            make_rec("dup_apple", "Apples (raw)", country_region="United States", calories=52, protein_g=0.3, carbohydrates_g=13.8, fat_g=0.2),
            make_rec("cjk_food", "宴麥森林 - 高纖燕麥棒 英式伯爵茶", country_region="East Asia", calories=420, protein_g=9.0, carbohydrates_g=60.0, fat_g=15.0, serving_size="30 g", serving_weight_g=30.0),
            # 4. Stream pack-size duplicate (keeps richer ascii/non-100g row, excludes redundant row)
            make_rec("pack_1", "BrandX - Chocolate Cookies 100g", country_region="United States", calories=480, protein_g=5, carbohydrates_g=65, fat_g=22, fiber_g=2, sugar_g=30, sodium_mg=200, serving_size="30 g", serving_weight_g=30.0),
            make_rec("pack_2", "BrandX - Chocolate Cookies 250g", country_region="United States", calories=480, protein_g=5, carbohydrates_g=65, fat_g=22, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            # 5. Foreign hyperlocal private label
            make_rec("priv_eu", "Casino - Yaourt aux fraises", country_region="Europe", calories=95, protein_g=3.5, carbohydrates_g=14.0, fat_g=2.5, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            # 6. Foreign language low utility
            make_rec("lang_eu", "Charal - Aiguillettes de boeuf", country_region="Europe", calories=115, protein_g=21.0, carbohydrates_g=0.5, fat_g=3.0, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            # 7. Obscure foreign uninformative SKU
            make_rec("obscure_eu", "Abb", country_region="Europe", calories=180, protein_g=4.0, carbohydrates_g=20.0, fat_g=8.0, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
        ]

        res = evaluate_pruning_dataset(records)
        by_id = {row["id"]: row for row in res.manifest_rows}

        self.assertIn("empty_cake", by_id)
        self.assertEqual(by_id["empty_cake"]["exclusion_reason"], "EXCL_EMPTY_ZERO_MACRO_FOOD")
        self.assertIn("empty_toy", by_id)
        self.assertNotIn("legit_tea", by_id)
        self.assertNotIn("legit_pickle", by_id)

        self.assertIn("bad_atwater", by_id)
        self.assertEqual(by_id["bad_atwater"]["exclusion_reason"], "EXCL_ATWATER_CORRUPT_BULK")
        self.assertNotIn("good_fiber", by_id)

        self.assertIn("dup_apple", by_id)
        self.assertEqual(by_id["dup_apple"]["exclusion_reason"], "EXCL_DUPLICATE_OF_AUTHORITATIVE")
        self.assertNotIn("cjk_food", by_id)

        self.assertIn("pack_2", by_id)
        self.assertEqual(by_id["pack_2"]["exclusion_reason"], "EXCL_REDUNDANT_STREAM_DUPLICATE")
        self.assertNotIn("pack_1", by_id)

        self.assertIn("priv_eu", by_id)
        self.assertEqual(by_id["priv_eu"]["exclusion_reason"], "EXCL_FOREIGN_HYPERLOCAL_PRIVATE_LABEL")

        self.assertIn("lang_eu", by_id)
        self.assertEqual(by_id["lang_eu"]["exclusion_reason"], "EXCL_FOREIGN_LANGUAGE_LOW_UTILITY")

        self.assertIn("obscure_eu", by_id)
        self.assertEqual(by_id["obscure_eu"]["exclusion_reason"], "EXCL_OBSCURE_FOREIGN_UNINFORMATIVE_SKU")

        # Exact accounting invariant
        self.assertEqual(
            res.protected_count + res.excluded_count + res.uncertain_count + res.retained_count,
            len(records),
        )

    def test_determinism_and_duplicate_id_protection(self):
        records = [
            make_rec("id_b", "Casino - Pain au chocolat", country_region="Europe", fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("id_a", "Amul - Butter", country_region="India"),
            make_rec("id_c", "BrandZ - Cereal 100g", country_region="United States", calories=380, protein_g=8, carbohydrates_g=80, fat_g=2, serving_size="30 g", serving_weight_g=30.0),
            make_rec("id_d", "BrandZ - Cereal 500g", country_region="United States", calories=380, protein_g=8, carbohydrates_g=80, fat_g=2, fiber_g=0, sugar_g=0, sodium_mg=0, serving_size="100g", serving_weight_g=100.0),
            make_rec("id_e", "USDA Oats", source_name="USDA SR Legacy", country_region="United States"),
        ]
        res1 = evaluate_pruning_dataset(records, tier1_names={"USDA Oats"})
        shuffled = list(records)
        random.Random(42).shuffle(shuffled)
        res2 = evaluate_pruning_dataset(shuffled, tier1_names={"USDA Oats"})

        self.assertEqual(res1.manifest_rows, res2.manifest_rows)
        self.assertEqual(res1.excluded_by_reason, res2.excluded_by_reason)
        self.assertEqual(res1.protected_by_reason, res2.protected_by_reason)

        # Duplicate ID collision must raise explicitly instead of silently dropping/doubling
        with self.assertRaises(ValueError):
            evaluate_pruning_dataset(records + [records[0]])

    def test_live_manifest_reconciliation_if_present(self):
        if not os.path.exists(DEFAULT_MANIFEST_OUT):
            self.skipTest("Dry-run manifest not yet generated")

        manifest_ids = set()
        manifest_reasons = set()
        with open(DEFAULT_MANIFEST_OUT, "r", encoding="utf-8") as f:
            for line in f:
                if not line.strip():
                    continue
                row = json.loads(line)
                rid = row["id"]
                self.assertNotIn(rid, manifest_ids, f"Duplicate ID in manifest: {rid}")
                manifest_ids.add(rid)
                self.assertEqual(row["source_name"], "Open Food Facts Bulk Stream")
                self.assertFalse(rid.startswith("off_890"), f"Indian 890* barcode excluded: {rid}")
                self.assertNotIn(row["country_region"].strip().lower(), ("india", "in"))
                self.assertNotEqual(row["category"].strip().lower(), "indian")
                self.assertTrue(row["food_name"])
                self.assertTrue(row["exclusion_reason"])
                manifest_reasons.add(row["exclusion_reason"])

        self.assertGreaterEqual(len(manifest_ids), 100000)

        _, quarantine_ids, eligible = load_canonical_and_quarantine()
        eligible_ids = {r["id"] for r in eligible}

        self.assertEqual(len(manifest_ids & quarantine_ids), 0)
        self.assertTrue(manifest_ids.issubset(eligible_ids))
        self.assertGreater(len(manifest_reasons), 3)


if __name__ == "__main__":
    unittest.main()
